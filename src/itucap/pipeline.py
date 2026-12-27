"""WP1.7 — Pipeline orchestrator.

Tek komut: `python -m itucap.pipeline refresh`
Idempotent: iki kez çalıştırınca aynı sonuç, duplicate yok.

NOT: obs.itu.edu.tr'ye erişim gerektiren adımlar (plans/equivalence) İTÜ ağından
veya normal bir internet bağlantısından çalışır. Sadece itu-helper verisiyle
çalışmak için: `python -m itucap.pipeline refresh --skip-obs`
"""
from __future__ import annotations

import argparse
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

from . import changes, config, db, declared, donem_izleyici, explore_prereq, finaller, notlar, prereq, quality, verify
from .plans import resolve_plans as _resolve_plans
from .plans import watch_codes as _watch_codes
from .http import ObsClient
from .sources import ituhelper, obs_equivalence, obs_final, obs_notdagilimi, obs_plan


# --------------------------------------------------------------------- adımlar
def havuz_eksikleri(con) -> list[str]:
    """Seçeneklerinden en az biri `course`ta olmayan havuzların OBS grup id'leri."""
    return [r[0] for r in con.execute(
        """SELECT DISTINCT s.pool_group_id FROM pool_option o
           JOIN plan_slot s ON s.id = o.slot_id
           LEFT JOIN course c ON c.code = o.course_code
           WHERE c.code IS NULL AND s.pool_group_id IS NOT NULL
           ORDER BY s.pool_group_id""")]


def step_havuz_dersleri(con, settings, client=None) -> dict:
    """★★ FAZ 168 — katalogda olmayan havuz derslerinin adı ve kredisi.

    Havuz sayfası (`_DersGrupSearch`) her seçeneğin adını, dilini, kredisini
    ve AKTS'sini yazıyor; plan taraması eskiden yalnız kodu alıyordu. Bu adım
    yalnız EKSİK dersi olan havuzları (katalog-20261006: 249 grup) yeniden
    okuyor — bütün planları yeniden taramaktan çok daha hafif.
    ⚠️ Bir grubun hatası ötekileri durdurmuyor; hata SAYILIYOR.
    """
    from selectolax.lexbor import LexborHTMLParser as HTMLParser
    kendi = client is None
    client = client or ObsClient(settings)
    st = {"grup": 0, "eklenen": 0, "hata": 0}
    try:
        gruplar = havuz_eksikleri(con)
        print(f"▶  havuz dersleri: {len(gruplar)} grup "
              f"(istek arası {settings.request_delay_s:g} sn)")
        for gid in gruplar:
            try:
                tree = HTMLParser(client.get(config.EP["pool_group"], {"grupId": gid}))
            except Exception as exc:            # noqa: BLE001
                st["hata"] += 1
                print(f"   ⚠️  grup {gid}: {type(exc).__name__}: {exc}")
                continue
            st["grup"] += 1
            st["eklenen"] += obs_plan.havuz_derslerini_yaz(con, obs_plan.havuz_ders_bilgisi(tree))
        con.commit()
    finally:
        if kendi:
            client.close()
    st["kalan"] = con.execute(
        """SELECT COUNT(DISTINCT o.course_code) FROM pool_option o
           LEFT JOIN course c ON c.code = o.course_code WHERE c.code IS NULL""").fetchone()[0]
    return st


def step_finaller(con, settings, hepsi: bool = False, verbose: bool = False) -> dict:
    """★★ FAZ 150 — final sınav takvimini OBS'den çek.

    Varsayılan kapsam: katalogda AÇIK ŞUBESİ olan branşlar (öğrencinin
    programına girebilecek her ders). `hepsi` → OBS'nin listelediği 422
    branşın hepsi (lisansüstü dahil, ~7 dk).
    ⚠️ Bir branşın hatası ötekileri durdurmuyor; hata SAYILIYOR ve yazılıyor.
    """
    client = ObsClient(settings)
    st = {"ok": 0, "yok": 0, "hata": 0, "satir": 0}
    try:
        liste = obs_final.branches(client)
        if not hepsi:
            acik = {(r[0] or "").split(" ")[0] for r in con.execute(
                "SELECT DISTINCT course_code FROM lesson WHERE course_code IS NOT NULL")}
            if acik - {""}:
                liste = [(i, k) for i, k in liste if k in acik]
        print(f"▶  final takvimi: {len(liste)} branş "
              f"(istek arası {settings.request_delay_s:g} sn)")
        for n, (bid, kod) in enumerate(liste, 1):
            try:
                rows = obs_final.fetch(client, bid)
            except finaller.NotPublished:
                finaller.store(con, kod, [], status="yayinlanmamis")
                st["yok"] += 1
            except Exception as exc:            # noqa: BLE001
                st["hata"] += 1
                print(f"   ⚠️  {kod}: {type(exc).__name__}: {exc}")
            else:
                finaller.store(con, kod, rows)
                st["ok"] += 1
                st["satir"] += len(rows)
            if verbose or n % 50 == 0:
                print(f"   {n}/{len(liste)} · ✔{st['ok']} · yayınlanmamış {st['yok']}"
                      f" · hata {st['hata']}")
    except Exception as exc:
        db.adim_kaydet(con, "obs.finaller", "fail", 0, f"{type(exc).__name__}: {exc}")
        raise
    finally:
        client.close()
    _finaller_kaydi(con, st)
    return st


def step_ituhelper(con, settings, offline: bool = False, term: str = "") -> None:
    src = config.DATA_DIR / "ituhelper"
    with db.run_step(con, "ituhelper.fetch") as box:
        if not offline:
            ituhelper.fetch_all(settings, src)
        box["rows"] = len(ituhelper.FILES)
    with db.run_step(con, "ituhelper.programs") as box:
        box["rows"] = ituhelper.load_programs(con, src)
    with db.run_step(con, "ituhelper.buildings") as box:
        box["rows"] = ituhelper.load_buildings(con, src)
    with db.run_step(con, "ituhelper.courses") as box:
        box["rows"] = ituhelper.load_courses(con, src)
    with db.run_step(con, "ituhelper.lessons") as box:
        # ★ Faz 64 — şubelerin dönemi çekildikleri günden; ayar yalnız geçiş
        # aylarında (bkz. config.donem_kodu_tarihten).
        # ★ Faz 144 — `--term` (yeni dönem izleyicisi) tarihten ÖNCE gelir:
        # bahar şubeleri Ocak'ta ilan ediliyor ve tarih o ay için boş.
        box["rows"] = ituhelper.load_lessons(
            con, src, term or config.donem_kodu_tarihten(db.now()) or settings.term)
    with db.run_step(con, "ituhelper.course_plans") as box:
        box["rows"] = ituhelper.load_course_plans(con, src)


def step_obs_plans(con, settings) -> None:
    """Anadal + ÇAP planlarını OBS'den çeker.

    ★ ÇAP planları (anadal, çap) çiftine göre tanımlı olduğundan, ÇAP programının
    TÜM ÇAP planlarını çekip `plan_host_program` üzerinden anadala göre filtreliyoruz.
    """
    client = ObsClient(settings)
    try:
        with db.run_step(con, "obs.plans.anadal") as box:
            metas = obs_plan.list_plans(client, "lisans", f"{settings.anadal_program}_LS")
            n = 0
            for meta in metas:
                n += obs_plan.scrape_plan(client, con, meta)
            box["rows"] = n
            box["message"] = f"{len(metas)} anadal planı"

        # ★★ Faz 110 — `make all-plans` kum havuzunda denendi (27.09.2026):
        #   * İkinci program SEÇİLMEMİŞKEN (`second_kind = "yok"`) boş kodla
        #     `programKodu=_LS` isteniyor → 500 → istisna, sonraki itu-helper
        #     kopyası temizliği (`step_dedupe_plans`) de ATLANIYORDU.
        #   * Yalnız İLK ikinci program çekiliyordu (ÇAP + yandal birlikte
        #     seçilebiliyor — `settings.seconds`).
        #   * Yandal kodu zaten OBS biçiminde ("ECN_YD"); sonuna "_LS"
        #     eklenince OBS 500 veriyor (canlı ölçüldü; ÇAP "EHB_LS" doğru).
        for kind, _rol, etiket, kod, _pid in settings.seconds:
            obs_kod = kod if "_" in kod else f"{kod}_LS"
            with db.run_step(con, f"obs.plans.{kind}") as box:
                metas = obs_plan.list_plans(client, config.plan_type_of(kind), obs_kod)
                n = 0
                for meta in metas:
                    n += obs_plan.scrape_plan(client, con, meta)
                box["rows"] = n
                box["message"] = f"{len(metas)} {etiket} planı"
    finally:
        client.close()


def step_all_second_plans(con, settings, plan_types=("cap", "yandal"),
                          only: list[str] | None = None) -> dict:
    """FAZ 10 — HER programın ÇAP ve yandal planlarını çeker.

    ★★ PROGRAM KODLARI ARTIK TAHMİN EDİLMİYOR, OBS'YE SORULUYOR (Faz 16).

    Eskiden `f"{program_kodu}_LS"` varsayılıyordu. ÇAP'ta çalışıyor çünkü ÇAP
    planları hedef lisans programına bağlı. **Yandalda çalışmıyor**: yandal
    programları lisans bölümlerinden bağımsız, fakülte düzeyinde tanımlı ve
    kodları farklı (`ECN_YD`, `BHB_YD`, `SUS_YD`). `BLG_LS` diye sormak yanlış
    soruydu; OBS de doğru cevap veriyordu — "bu programda plan yok".

    Doğrusu kademeli menü: fakülte → o fakültenin O PLAN TİPİNDEKİ programları.
    Belgede "atlanabilir" diye işaretliydi (ÇAP için doğru), bu yüzden yıllarca
    hiç çağrılmadı ve içindeki yanlış parametre adı (`akademikBirimId`, doğrusu
    `birimId`) ortaya çıkmadı.

    ⚠️ Keşif boş dönerse ESKİ YÖNTEME düşülüyor. ÇAP tarafı 1081 planla
    çalışıyordu; yeni yolu zorlamak, çalışan bir şeyi kırma riski demekti.
    Hangi yolun kullanıldığı raporda yazıyor.
    """
    client = ObsClient(settings)
    # ★ İki ayrı sayaç: `programs` FARKLI program kodu, `lookups` (kod, tip)
    # sorgusu. Tek sayaç tutmak, iki plan tipi gezildiği için program sayısını
    # iki katına çıkarıyordu — ilerleme çıktısı yanıltıcı olurdu.
    stats = {"programs": 0, "lookups": 0, "plans": 0, "slots": 0, "errors": 0}
    gorulen_kod: set[str] = set()
    per: dict[str, dict[str, int]] = {t: {"plans": 0, "errors": 0, "empty": 0,
                                          "kodlar": 0}
                                      for t in plan_types}
    ilk_hata: dict[str, str] = {}
    yontem: dict[str, str] = {}
    try:
        fakulteler = []
        if not only:
            try:
                fakulteler = obs_plan.list_faculties(client)
            except Exception as exc:                           # noqa: BLE001
                print(f"   ⚠️  Fakülte listesi alınamadı: {str(exc)[:70]}")

        for plan_type in plan_types:
            # 1) Keşif: fakülte fakülte, gerçek program kodları.
            kodlar: list[tuple[str, str]] = []
            if fakulteler:
                for fid, _ad in fakulteler:
                    try:
                        kodlar.extend(
                            obs_plan.list_programs_named(client, fid, plan_type))
                    except Exception as exc:                   # noqa: BLE001
                        ilk_hata.setdefault(plan_type, f"birim {fid}: {exc}")
            kodlar = sorted({k: a for k, a in kodlar}.items())
            if kodlar:
                yontem[plan_type] = "keşif"
                # Lisans programı OLMAYANLARI (yandal gibi) kaydet ki arayüz
                # adlarını gösterebilsin.
                if plan_type != "cap":
                    obs_plan.save_programs(
                        con, [(k, a) for k, a in kodlar
                              if not k.upper().endswith("_LS")], "YD")
            else:
                # 2) Düşüş: eski tahmin. ÇAP'ta çalışıyor, kırmayalım.
                yontem[plan_type] = "tahmin (_LS)"
                base = only or [r[0] for r in con.execute(
                    "SELECT code FROM program WHERE level='LS' ORDER BY code")]
                kodlar = [(f"{c}_LS", c) for c in base]
            per[plan_type]["kodlar"] = len(kodlar)
            # ★ Faz 110 — tam tarama bir saati aşabiliyor (kum havuzunda 20
            # kod ≈ 19 dk); toplam baştan ve ilerleme "i/toplam" yazılıyor.
            print(f"   {plan_type}: {len(kodlar)} program kodu taranacak "
                  f"({yontem[plan_type]})", flush=True)

            # 3) Her kod için plan listesi + detay
            for sira, (kod, _ad) in enumerate(kodlar, 1):
                stats["lookups"] += 1
                gorulen_kod.add(kod)
                try:
                    metas = obs_plan.list_plans(client, plan_type, kod)
                except Exception as exc:                       # noqa: BLE001
                    stats["errors"] += 1
                    per[plan_type]["errors"] += 1
                    ilk_hata.setdefault(plan_type, f"{kod}: {exc}")
                    continue
                if not metas:
                    per[plan_type]["empty"] += 1
                for meta in metas:
                    try:
                        stats["slots"] += obs_plan.scrape_plan(client, con, meta)
                        stats["plans"] += 1
                        per[plan_type]["plans"] += 1
                    except Exception as exc:                   # noqa: BLE001
                        stats["errors"] += 1
                        per[plan_type]["errors"] += 1
                        ilk_hata.setdefault(plan_type, f"{kod}: {exc}")
                if sira % 10 == 0:
                    print(f"   … {plan_type} {sira}/{len(kodlar)} kod, "
                          f"toplam {stats['plans']} plan", flush=True)
    finally:
        client.close()

    stats["programs"] = len(gorulen_kod)
    stats["per_type"] = per
    # ★ TİP BAŞINA rapor. Toplam sayı, bir tipin hiç gelmediğini gizliyordu.
    for t, d in per.items():
        durum = "✅" if d["plans"] else "⚠️ "
        print(f"   {durum} {t}: {d['plans']} plan · {d['kodlar']} program kodu "
              f"({yontem.get(t, '?')}) · {d['errors']} hata · "
              f"{d['empty']} kodda liste boş")
        if not d["plans"]:
            print(f"      → '{t}' tipinde HİÇ plan gelmedi. "
                  f"Tanı: make kesif T={t}")
            if t in ilk_hata:
                print(f"      → ilk hata: {ilk_hata[t][:160]}")
    return stats


def step_dedupe_plans(con) -> int:
    """OBS'den gerçek plan çekilen programlarda itu-helper'ın sentetik planını düşür.

    Aynı programın planı iki kaynaktan da gelebiliyor (itu-helper id<0, OBS id>0).
    İterasyon metinleri farklı dilde olduğu için metin eşleştirmesi güvenilmez;
    kural basit: bir (program, plan_tipi) için OBS planı varsa itu-helper kopyası gider.
    """
    cur = con.execute(
        """DELETE FROM plan
            WHERE id < 0
              AND EXISTS (SELECT 1 FROM plan o
                          WHERE o.id > 0
                            AND o.program_code = plan.program_code
                            AND o.plan_type   = plan.plan_type)"""
    )
    con.commit()
    return cur.rowcount


_RESMI = "confidence!='user_declared'"


def _resmi_denklik_yedegi(con) -> tuple[list, list]:
    esler = [tuple(r) for r in con.execute(
        f"""SELECT id, target_course, target_plan_id, applies_to_cap, confidence,
                   note_raw, source_url, scraped_at FROM equivalence WHERE {_RESMI}""")]
    kaynaklar = [tuple(r) for r in con.execute(
        f"""SELECT equivalence_id, course_code, min_grade FROM equivalence_source
             WHERE equivalence_id IN (SELECT id FROM equivalence WHERE {_RESMI})""")]
    return esler, kaynaklar


def _program_kapsami(program_ids) -> list[str]:
    """Satırın hangi programın sayfasından geldiği `source_url`de yazıyor
    (`…DersPlanDenklikleri?ProgramId=153&PlanTipiId=…`)."""
    return [f"%?ProgramId={int(p)}&%" for p in program_ids]


def _resmi_denklik_sil(con, kapsam: list[str] | None = None) -> int:
    """Resmî denklikleri siler; `kapsam` verilirse yalnız o programlarınkini."""
    kosul, param = _RESMI, []
    if kapsam is not None:
        if not kapsam:
            return 0
        kosul += " AND (" + " OR ".join(["source_url LIKE ?"] * len(kapsam)) + ")"
        param = list(kapsam)
    con.execute(f"""DELETE FROM equivalence_source WHERE equivalence_id IN
                    (SELECT id FROM equivalence WHERE {kosul})""", param)
    return con.execute(f"DELETE FROM equivalence WHERE {kosul}", param).rowcount


def _resmi_denklik_geri_yukle(con, yedek: tuple[list, list]) -> None:
    _resmi_denklik_sil(con)            # yarım (commit edilmemiş) sayfa dahil
    con.executemany("""INSERT INTO equivalence(id, target_course, target_plan_id, applies_to_cap,
                           confidence, note_raw, source_url, scraped_at)
                       VALUES (?,?,?,?,?,?,?,?)""", yedek[0])
    con.executemany("INSERT INTO equivalence_source(equivalence_id, course_code, min_grade)"
                    " VALUES (?,?,?)", yedek[1])
    con.commit()


def denklik_korunmali(eski: int, yeni: int, hatali_program: int) -> str | None:
    """Yeni tarama ESKİ tablonun yerine geçmeli mi? Geçmemeliyse gerekçe.

    ★★ Faz 110 — tarama eski resmî denklikleri SİLİP sayfa sayfa commit
    ediyor (26 dk, ~1200 istek). Faz 109'daki gibi sessizce kırılan bir
    kazıyıcı (0 denklik), yarıda kesilen ağ ya da birkaç programın hatası
    yayınlanan kataloğu boş/eksik bırakırdı; kalite raporu yalnız TAMAMEN
    boşken uyarıyordu. Eski tablo boşsa her sonuç kabul (kaybedilecek yok)."""
    if not eski:
        return None
    if yeni == 0:
        return "tarama hiç denklik getirmedi"
    if hatali_program and yeni < eski:
        return f"{hatali_program} program taranamadı ve yeni tablo ({yeni}) öncekinden küçük"
    if yeni * 2 < eski:
        return f"yeni tablo ({yeni}) öncekinin ({eski}) yarısından küçük"
    return None


def step_equivalence(con, settings, program_ids: list[int], all_programs: bool = False) -> None:
    client = ObsClient(settings)
    try:
        with db.run_step(con, "obs.equivalence") as box:
            # ★ Önce eski RESMÎ denklikleri sil — tazelemede tekrar taranıyor,
            # yoksa her koşuda çoğalırlardı. Kullanıcı BEYANLARI (user_declared)
            # bu tabloda DEĞİL (Faz 28'de ucon'a taşındı) ama garanti olsun diye
            # yalnız official/requires_approval siliniyor.
            # ★★ Faz 110 — silmeden önce YEDEK; tarama kesilir (Ctrl-C dahil),
            # boş döner ya da hatalarla küçülürse eski tablo geri yükleniyor.
            # ★★ Faz 110 — KISMİ tarama (`eq_program_ids`) yalnız KENDİ
            # programlarının satırlarını yeniler. Eskiden tam taramadan sonra
            # "hızlı tazeleme" (Faz 34'ün önerdiği akış) 3183 satırlık tabloyu
            # tek programın ~270 satırıyla eziyordu; koruma da onu her seferinde
            # reddederdi. Diğer programların satırları `seen`e konuyor ki aynı
            # denklik ikinci kez yazılmasın.
            yedek = _resmi_denklik_yedegi(con)
            kapsam = None if all_programs else _program_kapsami(program_ids)
            eski = _resmi_denklik_sil(con, kapsam)
            kalan = len(yedek[0]) - eski
            hatalar: list = []
            try:
                if all_programs:
                    nprog, tried, found = obs_equivalence.sweep_all(
                        client, con, progress=print, hatalar=hatalar)
                else:
                    nprog = len(program_ids)
                    tried = found = 0
                    # programlar arası tekilleştirme; kapsam dışı satırlar dahil
                    seen: set = {tuple(r) for r in con.execute(
                        f"""SELECT e.target_course, s.course_code FROM equivalence e
                              JOIN equivalence_source s ON s.equivalence_id = e.id
                             WHERE e.{_RESMI}""")}
                    for pid in program_ids:
                        t, f = obs_equivalence.sweep_program(client, con, pid, seen=seen)
                        tried += t
                        found += f
            except BaseException:
                if yedek[0]:
                    _resmi_denklik_geri_yukle(con, yedek)
                    print(f"⚠️  Denklik taraması yarıda kaldı — önceki {len(yedek[0])} "
                          "resmî denklik geri yüklendi.", file=sys.stderr)
                raise
            con.commit()
            yeni = con.execute(f"SELECT COUNT(*) FROM equivalence WHERE {_RESMI}").fetchone()[0] - kalan
            gerekce = denklik_korunmali(eski, yeni, len(hatalar))
            mesaj = (f"{nprog} program{' (tümü)' if all_programs else ''}, "
                     f"{tried} kombinasyon denendi, {found} denklik bulundu"
                     + (f", {len(hatalar)} program taranamadı" if hatalar else "")
                     + (f"; diğer programların {kalan} denkliği korundu" if kalan else ""))
            if gerekce:
                _resmi_denklik_geri_yukle(con, yedek)
                mesaj += f" — YENİ TABLO REDDEDİLDİ ({gerekce}), önceki {len(yedek[0])} korundu"
                print(f"⚠️  Denklik: {gerekce}. Önceki {len(yedek[0])} resmî denklik "
                      "korundu; ağ düzelince yeniden deneyiniz.", file=sys.stderr)
                found = eski
            box["rows"] = found
            box["message"] = mesaj
    finally:
        client.close()


def step_prereq(con) -> dict:
    """FAZ 2 — ham önşart metinlerini AND/OR ağacına çevirip prereq_node'a yazar."""
    with db.run_step(con, "prereq.parse") as box:
        stats = prereq.parse_all(con)
        box["rows"] = stats["nodes"]
        box["message"] = (f"{stats['parsed']}/{stats['with_prereq']} parse edildi, "
                          f"{stats['failed']} çözülemedi, {stats['repaired']} onarıldı")
    return stats


def step_reports(con) -> Path:
    return explore_prereq.write_report(con, config.ROOT / "docs" / "prereq-patterns.md")


def step_quality(con, settings=None) -> list[quality.Finding]:
    """Kalite kontrolleri. Kullanıcının kendi planları ayrıca geçiliyor:
    kendi planındaki bozukluk `error`, başka bölümünki `warn`."""
    mine: tuple = ()
    if settings is not None:
        try:
            mine = tuple(x for x in _resolve_plans(con, settings) if x)
        except Exception:                                  # noqa: BLE001
            mine = ()
    return quality.run(con, mine)


# ------------------------------------------------------------------------ cli
def cmd_refresh(args) -> int:
    settings = config.Settings.load()
    con = db.reference_db()
    db.user_db().close()  # kullanıcı DB'sini de oluştur (ayrı dosya, WP1.9)

    yeni_kod = getattr(args, "term", "") or ""
    onceki_kod = donem_izleyici.katalog_donemi(con)
    baslangic = db.now()                     # Faz 148 — adım raporu bu andan
    gecis = bool(yeni_kod and onceki_kod and yeni_kod != onceki_kod)
    from .sources import onceki_donem
    biten = onceki_donem.katalogdaki(con, onceki_kod) if gecis else ("", [])      # Faz 303
    try:
        step_ituhelper(con, settings, offline=args.offline, term=yeni_kod)
    except Exception as exc:  # noqa: BLE001
        # ★ Faz 148 — eskiden tazeleme burada TÜMÜYLE düşüyordu; öbür kaynaklar
        # (planlar, final takvimi) da tazelenmiyordu. Şube adımı geri alındı
        # (`db.run_step`), eski şubeler duruyor; rapor sonda söylüyor.
        print(f"⚠️  İTÜ Helper adımı başarısız: {exc}", file=sys.stderr)
    gecis = gecis and donem_izleyici.katalog_donemi(con) == yeni_kod     # adım düştüyse katalog eski dönemde
    if gecis and onceki_donem.arsivlenir(onceki_kod):
        with db.run_step(con, "onceki_donem") as box:
            box["rows"] = onceki_donem.arsivle(con, onceki_kod, *biten)
        print(f"↺ dönem {onceki_kod} → {yeni_kod}: {onceki_kod} şubelerinin saatleri saklandı "
              f"({box['rows']} şube)")
    if gecis:
        # ★ Faz 144 — final takvimi CRN'ye bağlı ve CRN'ler her dönem yeniden
        # dağıtılıyor: eski dönemin finalleri yeni dönemin şubelerine
        # yapışmasın. Yeni dönemin takvimi ilan edilince yeniden çekilir.
        # ★ Faz 253 — eski dönemin finalleri hâlâ sürüyorsa kalıyor: arayüz
        # sınavı tarihinden hangi döneme ait olduğuna göre süzüyor.
        from datetime import date

        from . import gunluk_veri
        if gunluk_veri.final_zamani(onceki_kod, date.today()):
            print(f"↺ dönem {onceki_kod} → {yeni_kod}: {onceki_kod} finalleri sürüyor, final takvimi duruyor")
        else:
            n = donem_izleyici.eski_donem_finallerini_sil(con)
            print(f"↺ dönem {onceki_kod} → {yeni_kod}: eski final takvimi silindi ({n} satır)")
    if not args.skip_obs:
        try:
            step_obs_plans(con, settings)
        except Exception as exc:  # noqa: BLE001
            print(f"⚠️  OBS plan adımı başarısız: {exc}", file=sys.stderr)
            print("    Eski veri korundu. --skip-obs ile devam edebilirsin.", file=sys.stderr)
        if getattr(args, "all_programs", False):
            try:
                stats = step_all_second_plans(con, settings)
                print(f"🌍 Tüm programlar: {stats['plans']} ÇAP/yandal planı, "
                      f"{stats['slots']} slot ({stats['errors']} hata)")
                # ★ Ayrıştırılamayan satırlar SESSİZCE geçilmiyor. 22.08.2026'da
                # ELK planlarında 435 satır böyle kaybolmuştu ve hiçbir yerde
                # yazmıyordu; plan "5 ders" görünüyordu.
                if obs_plan.dropped_rows:
                    planlar = {p for p, _ in obs_plan.dropped_rows}
                    print(f"⚠️  {len(obs_plan.dropped_rows)} satır ayrıştırılamadı "
                          f"({len(planlar)} planda) — örnek: "
                          f"{obs_plan.dropped_rows[0][1][:3]}", file=sys.stderr)
            except Exception as exc:                           # noqa: BLE001
                print(f"⚠️  Tüm program taraması başarısız: {exc}", file=sys.stderr)
        # ★ Resmî ders denklikleri (OBS DersPlanDenklikleri). Program id'leri
        # önce CLI (--equivalence-program-id), yoksa ayardaki `eq_program_ids`.
        # `--all-equivalences` ya da ayardaki `eq_all_programs` → TÜM lisans
        # programları (kullanıcı isteği 28.08.2026: "diğer programlar için de
        # baksın"). Böylece bir kez ayara yazınca her `make refresh` çekiyor.
        # ★ Faz 150 — final takvimi her tazelemede. İlan edilmemişse branş
        # 'yayinlanmamis' kaydediliyor; adım düşerse eski takvim korunuyor.
        try:
            st = step_finaller(con, settings)
            print(f"🗓  final takvimi: {st['satir']} sınav ({st['yok']} branş "
                  f"yayınlanmamış, {st['hata']} hata)")
        except Exception as exc:  # noqa: BLE001
            print(f"⚠️  Final takvimi adımı başarısız: {exc}", file=sys.stderr)
        # ★★ Faz 147 — öbür mevsimin geçen yılki şube saatleri (yol haritası).
        try:
            st = step_onceki_donem(con, settings)
            print(f"🕘 öbür mevsim saatleri: {st['donem'] or 'yok'} "
                  f"({st['sube']} şube, arşiv {st['tarih'] or '-'})")
        except Exception as exc:  # noqa: BLE001
            print(f"⚠️  Öbür mevsim saatleri adımı başarısız: {exc}", file=sys.stderr)
        eq_all = getattr(args, "all_equivalences", False) or settings.eq_all_programs
        eq_ids = args.equivalence_program_id or settings.eq_program_ids
        if eq_all or eq_ids:
            try:
                step_equivalence(con, settings, eq_ids, all_programs=eq_all)
            except Exception as exc:  # noqa: BLE001
                print(f"⚠️  Denklik adımı başarısız: {exc}", file=sys.stderr)

    # ★★ Faz 110 — itu-helper kopyası temizliği HER koşuda, OBS adımlarından
    # BAĞIMSIZ. `step_ituhelper` sentetik planları her seferinde yeniden
    # yazıyor; temizlik OBS plan adımıyla aynı `try` içindeyken o adım
    # düşünce (ya da --skip-obs'ta) atlanıyordu ve önceki koşulardan kalan
    # OBS planlarının yanında kopyalar kalıyordu. Kum havuzundaki
    # `make all-plans` denemesinde BLGE'de 5 OBS + 5 itu-helper planı.
    dropped = step_dedupe_plans(con)
    if dropped:
        print(f"↺ {dropped} itu-helper planı OBS sürümüyle değiştirildi")

    with db.run_step(con, "declared.equivalences") as box:
        # ★★ Faz 28 — beyanlar KULLANICI DB'sine yazılıyor (kişisel veri).
        # `temizle_referans` göç: eski sürümde katalogda kalmış satırları
        # siliyor; o dosya yayınlanan sitenin içine giriyor.
        declared.temizle_referans(con)
        box["rows"] = declared.apply(db.user_db())
    if box["rows"]:
        print(f"🔁 {box['rows']} beyan edilmiş denklik uygulandı "
              f"(config/denklikler.toml)")

    stats = step_prereq(con)
    print(f"\n🌳 Önşart ağacı: {stats['parsed']}/{stats['with_prereq']} ders parse edildi "
          f"({stats['nodes']} düğüm), {stats['repaired']} onarıldı, "
          f"{stats['failed']} çözülemedi")

    # ★ Anlık görüntü: bir sonraki tazelemede "ne değişti" diyebilmek için.
    changes.take(con)
    diff = changes.compare(con)
    if not diff.empty:
        print(f"\n🔔 Son tazelemeden bu yana {diff.count()} değişiklik "
              f"— ayrıntı: make changes")

    report = step_reports(con)
    findings = step_quality(con, settings)
    print(f"📄 {report.relative_to(config.ROOT)} yazıldı")
    print("\n=== Kalite raporu ===")
    print(quality.format_report(findings))
    print(f"\n🗄  Referans DB: {config.REF_DB}")
    print(f"🔒 Kullanıcı DB: {config.USER_DB} (kişisel veri, repoya commit edilmez)")
    errors = [f for f in findings if f.severity == "error"]
    # ★ Kapanış satırı açık olsun: uyarılar tazelemeyi başarısız yapmaz.
    # Önceden 1081 planın birindeki anomali `make: *** Error 1` veriyordu ve
    # tarama başarılı olmasına rağmen başarısız görünüyordu (21.08.2026).
    dusen = adim_raporu(con, baslangic)
    if errors:
        print(f"\n❌ Tazeleme bitti ama {len(errors)} HATA var — yukarı bak.")
    elif dusen:
        print(f"\n⚠️  Tazeleme KISMEN başarılı: {len(dusen)} adım düştü; o kaynakların "
              "eski verisi kullanılıyor (yukarıdaki adım raporu).")
    else:
        print("\n✅ Tazeleme başarılı. (Uyarılar bilgi amaçlı, veri kullanılabilir.)")
    return 1 if errors or dusen else 0


def adim_raporu(con, baslangic: str) -> list[str]:
    """★★ FAZ 148 — bu tazelemede çalışan her adım: ✅/❌, satır, süre.
    Düşen adımın kaynağı için son başarılı tazeleme tarihi (eski veri).
    Düşen adım adlarını döner."""
    satirlar = con.execute(
        "SELECT step, status, rows, message, started_at, ended_at FROM ingest_run"
        " WHERE started_at >= ? ORDER BY id", (baslangic,)).fetchall()
    if not satirlar:
        return []
    print("\n=== Adım raporu ===")
    dusen = []
    for step, st, rows, msg, _bas, _bit in satirlar:
        if st == "ok":
            print(f"  ✅ {step:<26} {rows or 0:>7} satır")
        elif st == "skip":
            print(f"  ⏭  {step:<26} atlandı")
        else:
            dusen.append(step)
            print(f"  ❌ {step:<26} {msg or st}")
    if dusen:
        for k in db.kaynak_durumu(con):
            if k["status"] == "fail":
                eski = k["lastOk"][:10] if k["lastOk"] else "hiç alınmadı"
                print(f"     → {k['label']}: eski veri ({eski})")
    return dusen


def cmd_plans(args) -> int:
    """Bir program için mevcut planları listeler (keşif aracı).

    ★ BOŞ SONUÇ SESSİZ KALMAZ. Eskiden hiçbir şey basmıyordu; `yandal`
    planlarının neden gelmediğini anlamak için kodu okumak gerekti
    (22.08.2026). Sorulan adresi ve dönen satır sayısını yazmak, "bir şey
    yok" ile "bir şey soruldu ve boş döndü" arasındaki farkı görünür kılıyor.
    """
    settings = config.Settings.load()
    client = ObsClient(settings, archive=False)
    try:
        if getattr(args, "tara", False):
            # Lisansüstü tipleri dışarıda: bu araç lisans öğrencisi için ve
            # her tip bir OBS isteği demek ("OBS'yi yorma" kuralı).
            # Liste AÇIK yazılıyor — "lisans geçmeyenler" gibi bir filtre
            # 'doktora'yı içeri alıyordu.
            LISANS_TIPLERI = ("lisans", "cap", "yandal", "uolp", "on-lisans",
                              "muhendislik-tamamlama", "bilimsel-hazirlik")
            tipler = [t for t in config.PLAN_TYPES if t in LISANS_TIPLERI]
            print(f"'{args.program}' için plan tipleri deneniyor "
                  f"({len(tipler)} istek, aralarda "
                  f"{settings.request_delay_s:g}s bekleme)…\n")
            bulunan = []
            for tip in tipler:
                try:
                    metas = obs_plan.list_plans(client, tip, args.program)
                    isaret = "✅" if metas else "—"
                    print(f"  {isaret} {tip:<24} {len(metas):>3} plan")
                    if metas:
                        bulunan.append(tip)
                        for m in metas[:2]:
                            print(f"       {m['plan_id']:>6}  {(m['title'] or '')[:56]}")
                except Exception as exc:                       # noqa: BLE001
                    print(f"  ❌ {tip:<24} hata: {str(exc)[:70]}")
            print()
            if bulunan:
                print(f"Plan DÖNEN tipler: {', '.join(bulunan)}")
            else:
                print("Hiçbir tipte plan yok — program kodu yanlış olabilir.")
                print(f"Denenen kod: {args.program!r} "
                      f"(genelde 'BLG_LS' gibi, sonda _LS)")
            return 0

        metas = obs_plan.list_plans(client, args.plan_type, args.program)
        print(f"{config.EP['plan_list']}"
              f"?PlanTipiKodu={args.plan_type}&programKodu={args.program}")
        print(f"→ {len(metas)} plan\n")
        for meta in metas:
            host = meta["host_program_code"] or "-"
            print(f"{meta['plan_id']:>6}  host={host:<8} {meta['title']}")
        if not metas:
            print("Bu (tip, program) çifti için OBS plan döndürmedi.")
            print("Hangi tiplerde plan var, görmek için:")
            print(f"  make plans P={args.program} ARGS=--tara")
    finally:
        client.close()
    return 0


def cmd_kesif(args) -> int:
    """OBS'ye program kodlarını SOR — tahmin etme.

    Tarayıcı `f"{program}_LS"` varsayıyordu; ÇAP'ta doğru ama yandalda değil:
    yandal programları lisans bölümlerinden bağımsız, FAKÜLTE düzeyinde
    yayınlanıyor. Bu komut kademeli menüyü kullanıp gerçek kodları çıkarıyor.
    """
    settings = config.Settings.load()
    client = ObsClient(settings, archive=False)
    tip = args.plan_type
    try:
        fakulteler = obs_plan.list_faculties(client)
        if not fakulteler:
            print("❌ Fakülte listesi okunamadı — sayfa yapısı değişmiş olabilir.")
            print(f"   Elle bak: {config.EP['plan_page']}")
            return 1
        # ★★ KONTROL İSTEĞİ — sıfır sonucu yorumlanabilir kılan şey bu.
        #
        # 22.08.2026: 23 fakültenin hepsinde 'yandal' 0 program döndü ve
        # bundan "OBS yayınlamıyor" sonucunu çıkardım. Yanlıştı: kullanıcı
        # İşletme'de 3 yandal olduğunu söyledi. Sıfır, "veri yok" da olabilir
        # "cevabı anlayamadım" da — kontrol isteği olmadan ayırt edilemez.
        #
        # Bilinen-dolu bir çiftle (fakülte 28 + cap → BLG_LS…) aynı kod
        # yolunu çalıştırıyoruz. O da 0 dönerse sorun BİZDE.
        kontrol_ham, kontrol = obs_plan.list_programs_debug(client, "28", "cap")
        print(f"kontrol isteği (fakülte 28 + cap): {len(kontrol)} program"
              + (f"  {', '.join(kontrol[:4])}" if kontrol else ""))
        if not kontrol:
            print("  ❌ Kontrol isteği de boş — ayrıştırma ya da uç sorunu, "
                  "veri yokluğu değil.")
            print("  Ham cevap (ilk 400 karakter):\n    "
                  + repr(kontrol_ham)[:400])
            print("\n  Bu çıktıyı paylaş; cevabın biçimine göre ayrıştırıcı "
                  "düzeltilecek.")
            return 1
        print()

        print(f"{len(fakulteler)} akademik birim, '{tip}' programları "
              f"(aralarda {settings.request_delay_s:g}s)…\n")
        toplam: list[tuple[str, str, str]] = []
        for fid, ad in fakulteler:
            try:
                ham, kodlar = obs_plan.list_programs_debug(client, fid, tip)
            except Exception as exc:                           # noqa: BLE001
                print(f"  ❌ [{fid:>3}] {ad[:38]:<40} hata: {str(exc)[:50]}")
                continue
            # Cevap DOLU ama kod çıkaramadıysak bunu göster — sessiz sıfır yok.
            if not kodlar and ham not in ([], {}, None, ""):
                print(f"  ⁇ [{fid:>3}] {ad[:38]:<40} cevap var, kod "
                      f"çıkarılamadı: {repr(ham)[:90]}")
                continue
            isaret = "✅" if kodlar else "— "
            print(f"  {isaret} [{fid:>3}] {ad[:38]:<40} {len(kodlar):>3} program"
                  + (f"  {', '.join(kodlar[:4])}" if kodlar else ""))
            toplam.extend((fid, ad, k) for k in kodlar)
        print()
        if not toplam:
            print(f"'{tip}' tipinde hiçbir fakültede program dönmedi.")
            print("Kontrol isteği çalıştığı için bu, ayrıştırma hatası DEĞİL —")
            print("OBS bu tipi bu uçtan yayınlamıyor görünüyor. Yine de tek")
            print(f"programda doğrula:  make plans P=BLG_LS T={tip}")
            return 0
        print(f"Toplam {len(toplam)} program kodu.")
        if args.planlar:
            print(f"\nHer kod için plan listesi ({len(toplam)} istek daha)…\n")
            planli = 0
            for _fid, _ad, kod in toplam:
                try:
                    metas = obs_plan.list_plans(client, tip, kod)
                except Exception as exc:                       # noqa: BLE001
                    print(f"  ❌ {kod:<16} hata: {str(exc)[:50]}")
                    continue
                if metas:
                    planli += 1
                    print(f"  ✅ {kod:<16} {len(metas):>3} plan   "
                          f"{(metas[0]['title'] or '')[:44]}")
            print(f"\n{planli}/{len(toplam)} kodda plan var.")
        else:
            print("Plan listesini de görmek için: --planlar")
    finally:
        client.close()
    return 0


def cmd_sequence(args) -> int:
    """ÇAP planını önşart kademelerine ayırıp yazdırır."""
    from . import sequence

    settings = config.Settings.load()
    con = db.reference_db()
    plan_id = args.plan_id or settings.second_plan_id
    if plan_id is None:
        row = con.execute(
            "SELECT id FROM plan WHERE program_code=? AND plan_type='cap' LIMIT 1",
            (settings.second_program,)).fetchone()
        plan_id = row[0] if row else None
    if plan_id is None:
        print("Plan bulunamadı. config/settings.toml içindeki cap_plan_id'yi doldur.",
              file=sys.stderr)
        return 1
    title = con.execute("SELECT title FROM plan WHERE id=?", (plan_id,)).fetchone()
    steps = sequence.plan_sequence(con, plan_id)
    print(sequence.format_sequence(steps, title[0] if title else f"plan {plan_id}"))

    anadal = con.execute(
        """SELECT id FROM plan WHERE program_code=? AND plan_type='lisans'
            ORDER BY (source='obs') DESC, id DESC LIMIT 1""",
        (settings.anadal_program,)).fetchone()
    hidden = sequence.hidden_prerequisites(con, plan_id, anadal[0] if anadal else None)
    print(sequence.format_hidden(hidden, con))
    return 0




def cmd_programs(args) -> int:
    """İkinci program adaylarını listeler: hangi plan id'sini yazacağını gösterir."""
    settings = config.Settings.load()
    con = db.reference_db()
    plan_type = args.tur or config.plan_type_of(settings.second_kind)
    rows = con.execute(
        """SELECT id, program_code, host_program_code, title, source
           FROM plan WHERE plan_type=? ORDER BY program_code, id DESC""",
        (plan_type,)).fetchall()
    if args.ara:
        needle = args.ara.upper()
        rows = [r for r in rows
                if needle in ((r["program_code"] or "") + " " + (r["title"] or "")).upper()]
    if not rows:
        print(f"'{plan_type}' tipinde plan yok. `make refresh` gerekebilir "
              f"(config/settings.toml -> second_kind = \"{plan_type}\").", file=sys.stderr)
        return 1
    print(f"{plan_type.upper()} PLANLARI ({len(rows)})\n")
    for r in rows:
        n = con.execute("SELECT COUNT(*) FROM plan_slot WHERE plan_id=?", (r["id"],)).fetchone()[0]
        host = f" · anahtar: {r['host_program_code']}" if r["host_program_code"] else ""
        print(f"  {r['id']:>6}  {r['program_code'] or '?':<8} {n:>3} slot{host}")
        print(f"          {(r['title'] or '')[:88]}")
    print(f"\nSeçtiğini config/settings.toml içine yaz:\n"
          f'  second_kind    = "{plan_type}"\n'
          f'  {plan_type}_program = "..."\n'
          f"  {plan_type}_plan_id = <id>")
    return 0


def cmd_basvuru(args) -> int:
    """FAZ 12 — hangi programlara başvurabilirim, nerede ne kadar iş kalır."""
    from . import basvuru as B

    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    sid = args.student or 1
    kind = args.tur or (settings.second_kind
                        if settings.second_kind in ("cap", "yandal") else "cap")
    con.row_factory = __import__("sqlite3").Row
    s = B.survey(con, ucon, sid, kind, anadal=settings.anadal_program,
                 exclude={settings.anadal_program, settings.second_program})
    print(B.describe(s))
    return 0


def cmd_student(args) -> int:
    """Öğrenci kaydını kurar: anadal + ÇAP planlarına bağlar."""
    from . import student as S

    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    anadal_id, cap_id = _resolve_plans(con, settings)
    if anadal_id is None or cap_id is None:
        print("Planlar bulunamadı — önce `make refresh` çalıştır.", file=sys.stderr)
        return 1

    student_id = S.ensure_student(ucon, args.label)
    S.enroll(ucon, student_id, anadal_id, "ANADAL", settings.anadal_program)
    S.enroll(ucon, student_id, cap_id, settings.second_role or "CAP",
             settings.second_program)
    print(f"✅ Öğrenci #{student_id} ({args.label})")
    for row in S.enrollments(ucon, student_id):
        plan = con.execute("SELECT title FROM plan WHERE id=?", (row["plan_id"],)).fetchone()
        print(f"   {row['role']:<7} {row['program_code']:<6} plan {row['plan_id']}  "
              f"{(plan[0] if plan else '')[:48]}")

    dest = S.write_template(con, [anadal_id, cap_id], args.template, args.overwrite)
    print(f"\n📝 Transkript şablonu: {dest}")
    if dest.name.endswith("-yeni.txt"):
        print("   (mevcut transkript.txt korundu — üzerine yazmak için --overwrite)")
    print("   Aldığın derslerin başındaki '# ' işaretini sil, notunu yaz.")
    print(f"   Sonra:  make transcript FILE={dest.name}")
    return 0


def cmd_transcript(args) -> int:
    from . import student as S

    con = db.reference_db()
    ucon = db.user_db()
    student_id = S.ensure_student(ucon, args.label)

    if args.action == "clear":
        print(f"🗑  {S.clear(ucon, student_id)} kayıt silindi")
        return 0

    if args.action == "list":
        rows = ucon.execute(
            """SELECT course_code, grade, status, source FROM earned_course
               WHERE student_id=? ORDER BY course_code""", (student_id,)).fetchall()
        for row in rows:
            mark = "?" if row["source"] == "manual-nograde" else " "
            print(f"  {row['course_code']:<11} {row['grade'] or '--':<3}{mark} {row['status']}")
        print(f"\n{len(rows)} kayıt")
        return 0

    # add
    if args.file:
        text = Path(args.file).read_text(encoding="utf-8")
    else:
        print("Ders kodlarını yapıştır, bitince Ctrl-D:", file=sys.stderr)
        text = sys.stdin.read()
    entries, bad = S.parse_text(text)
    known = {r[0] for r in con.execute("SELECT code FROM course")}
    unknown = [e.course_code for e in entries if e.course_code not in known]

    # ★ Silici yazmadan ÖNCE yedek. Sunucu tarafında (Faz 9) vardı, komut
    # satırında YOKTU — aynı tehlikeli işlem nereden çağrıldığına göre farklı
    # davranıyordu. `--replace` ile yanlış dosya vermek transkripti siliyordu
    # (22.08.2026, bu oldu).
    if args.replace:
        saved = S.backup(ucon, student_id)
        S.prune_backups()
        if saved:
            print(f"💾 Yedek: {saved}")
    n = S.add_entries(ucon, student_id, entries, args.term, replace=args.replace)
    if args.replace and not entries:
        print("⚠️  Dosyada hiç ders yoktu — transkript BOŞALDI. "
              "Geri almak için yukarıdaki yedeği yükle:", file=sys.stderr)
        print(f"    make transcript FILE={saved}" if saved else "", file=sys.stderr)
    n_nograde = sum(1 for e in entries if e.status == "PASSED" and not e.grade_known)
    n_running = sum(1 for e in entries if e.status == "IN_PROGRESS")
    n_failed = sum(1 for e in entries if e.status == "FAILED")
    print(f"✅ {n} ders kaydedildi — {n_nograde} notsuz, {n_running} devam ediyor, "
          f"{n_failed} başarısız")
    if unknown:
        print(f"⚠️  {len(unknown)} ders kataloğda yok (kod hatası olabilir): "
              f"{', '.join(unknown[:10])}")
    if bad:
        print(f"⚠️  {len(bad)} satır çözülemedi: {bad[:5]}")

    settings = config.Settings.load()
    anadal_id, cap_id = _resolve_plans(con, settings)
    plans = [p for p in (anadal_id, cap_id) if p]
    if plans:
        from . import progress as PR
        written = PR.rebuild_fulfillment(con, ucon, student_id,
                                         plans, S.grades(ucon, student_id))
        print(f"🔗 {written} slot eşlendi")
    return 0


def cmd_progress(args) -> int:
    from . import progress as PR
    from . import student as S

    con = db.reference_db()
    ucon = db.user_db()
    student_id = S.ensure_student(ucon, args.label)
    settings = config.Settings.load()
    _, cap_id = _resolve_plans(con, settings)
    print(PR.report(con, ucon, student_id, cap_id))
    return 0


def cmd_recommend(args) -> int:
    """FAZ 5 — bu döneme çakışmasız ders programı önerileri."""
    from . import recommend as REC
    from . import student as S

    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    student_id = S.ensure_student(ucon, args.label)
    anadal_id, cap_id = _resolve_plans(con, settings)

    cands = REC.candidates(con, ucon, student_id, anadal_id, cap_id,
                           settings.anadal_program, settings.second_program,
                           settings.allowed_programs, settings.unit)
    if not cands:
        print("Bu dönem alabileceğin aday ders bulunamadı.\n"
              "  · ders programı henüz yayınlanmamış olabilir (make refresh)\n"
              "  · ya da tüm slotların dolu")
        return 0

    only = (args.only or "").upper()
    if only in ("CAP", "ANADAL"):
        cands = [c for c in cands if c.role == only]
    print(REC.format_candidates(cands, args.top))

    max_load = args.limit if args.limit is not None else settings.max_load
    schedules = REC.build_schedules(cands, max_load=max_load, limit=args.count,
                                    pinned=args.pin or [])
    if not schedules:
        print(f"\nÇakışmasız kombinasyon üretilemedi. --limit {max_load:g} "
              f"{settings.unit_label} sınırını artırmayı dene.")
        return 0
    for i, schedule in enumerate(schedules, 1):
        print(REC.format_schedule(schedule, cands, i))

    if cap_id:
        blockers = REC.cap_blockers(
            con, ucon, student_id, cap_id, settings.second_program,
            settings.allowed_programs, dil_esi=True)
        n_lessons = con.execute("SELECT COUNT(*) FROM lesson").fetchone()[0]
        text = REC.format_blockers(blockers, n_lessons)
        if text:
            print(text)
    print("\n⚠️  Bu araç bilgilendirme amaçlıdır. Ders kayıt kararların için "
          "danışmanına ve OBS'ye danış.")
    return 0


def cmd_equivalence(args) -> int:
    """Elle denklik beyanı ekler (config/denklikler.toml).

    ★★ Faz 28: BEYANLAR ARTIK KULLANICI DB'SİNDE. Liste iki dosyayı da
    okuyor — resmî denklikler katalogda, beyanlar `user.sqlite3`'te —
    yoksa kendi eklediğin beyan listede görünmezdi.
    """
    from . import declared

    con = db.reference_db()
    ucon = db.user_db()
    if args.action == "list":
        rows = []
        for kaynak, baglanti in (("katalog", con), ("beyan", ucon)):
            try:
                rows += [(kaynak, baglanti, r) for r in baglanti.execute(
                    """SELECT e.id, e.target_course, e.confidence, e.note_raw
                       FROM equivalence e
                       ORDER BY e.confidence, e.target_course""").fetchall()]
            except sqlite3.Error:
                continue
        for _kaynak, baglanti, row in rows:
            srcs = [r[0] for r in baglanti.execute(
                "SELECT course_code FROM equivalence_source WHERE equivalence_id=?", (row[0],))]
            print(f"  [{row['confidence']:<17}] {' + '.join(srcs)} -> {row['target_course']}")
        print(f"\n{len(rows)} denklik")
        return 0
    path = declared.append(args.target, args.sources, args.min_grade, args.note)
    declared.temizle_referans(con)
    n = declared.apply(ucon)
    print(f"✅ {path} güncellendi, {n} beyan uygulandı")
    print("   ⚠️  Bu SENİN beyanın. Ders saydırma için Fakülte Yönetim Kurulu "
          "kararı gerekebilir — danışmanına doğrulat.")
    return 0


def cmd_ui(args) -> int:
    """FAZ 6 — tek dosyalık arayüz üretir (kişisel veri içerir, paylaşma)."""
    from . import student as S
    from . import ui as UI

    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    student_id = S.ensure_student(ucon, args.label)
    anadal_id, cap_id = _resolve_plans(con, settings)
    data = UI.collect(con, ucon, student_id, settings, anadal_id, cap_id,
                      max_load=args.limit, n_schedules=args.count,
                      donem=args.donem)
    dest = UI.write(data, args.out)
    print(f"✅ {dest}")
    print(f"   {len(data['candidates'])} aday · {len(data['schedules'])} program · "
          f"{len(data['blockers'])} engel")
    print("   Tarayıcıda aç:  open " + str(dest))
    print("   ⚠️  Bu dosya notlarını içerir. Paylaşma, bir yere yükleme.")
    return 0




def cmd_watch(args) -> int:
    """FAZ 11 / Faz 232 — kontenjan nöbeti."""
    from . import watch

    return watch.run(every=args.every, once=args.once,
                     only_good=args.only_good, skip_obs=args.skip_obs,
                     kayit=args.kayit, webhook=args.webhook)


def cmd_nobet(args) -> int:
    """FAZ 53 / Faz 232 — nöbeti arka planda (launchd / systemd / schtasks) kur / kaldır / durum."""
    from . import nobet_servisi as NS

    if args.eylem == "kur":
        return NS.kur(every=args.every, only_good=args.only_good)
    if args.eylem == "kaldir":
        return NS.kaldir()
    return NS.durum()


def cmd_plan_info(args) -> int:
    """Tek bir planın ham durumu — 'bu plan neden boş' sorusu için."""
    con = db.reference_db()
    plan = con.execute("SELECT * FROM plan WHERE id=?", (args.plan_id,)).fetchone()
    if plan is None:
        print(f"Plan {args.plan_id} veritabanında yok.", file=sys.stderr)
        return 1
    for key in plan.keys():
        print(f"  {key:<20} {plan[key]}")
    kinds = con.execute(
        """SELECT slot_kind, COUNT(*) FROM plan_slot WHERE plan_id=?
           GROUP BY slot_kind""", (args.plan_id,)).fetchall()
    print(f"\n  slotlar: {dict(kinds) or 'YOK'}")
    hosts = [r[0] for r in con.execute(
        "SELECT program_code FROM plan_host_program WHERE plan_id=?", (args.plan_id,))]
    print(f"  geçerli olduğu anadal programları: {len(hosts)}"
          + (f" ({', '.join(hosts[:8])}…)" if hosts else ""))
    for row in con.execute(
        """SELECT slot_kind, course_code, pool_label_raw, credits FROM plan_slot
           WHERE plan_id=? ORDER BY position LIMIT 15""", (args.plan_id,)
    ):
        print(f"    {row[0]:<14} {row[1] or row[2] or '?':<28} {row[3] or ''}")
    if plan["source_url"]:
        print(f"\n  Tarayıcıda aç:  {plan['source_url']}")
    if not kinds and plan["has_course_table"]:
        print("\n  ⚠️  Sayfada ders tablosu VAR ama slot üretilmemiş.")
        print("      Bu plan senin planın değilse seni etkilemez.")
    return 0


def cmd_suggest(args) -> int:
    """FAZ 10 — aday denklikleri listeler (uygulamaz)."""
    from . import discover
    from . import student as S

    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    student_id = S.ensure_student(ucon, args.label)
    anadal_id, second_id = _resolve_plans(con, settings)
    items = discover.suggest(con, ucon, student_id,
                             [(anadal_id, "ANADAL"),
                              (second_id, settings.second_role or "CAP")])
    print(discover.format_suggestions(items))
    return 0


def cmd_changes(args) -> int:
    """FAZ 9 — iki tazeleme arası ne değişti."""
    settings = config.Settings.load()
    con = db.reference_db()
    ucon = db.user_db()
    watch = None if args.all else _watch_codes(con, ucon, settings)
    diff = changes.compare(con, since=args.since, until=args.until, watch=watch)
    print(changes.format_diff(diff, watching=len(watch or ())))
    have = changes.stamps(con)
    if len(have) < 2:
        print(f"\n(şu an {len(have)} anlık görüntü var; "
              f"`make refresh` çalıştırdıkça birikiyor)")
    return 0


def cmd_app(args) -> int:
    """FAZ 8 — yerel uygulama: arayüzden program/dönem/transkript düzenlenir."""
    from . import server

    return server.serve(port=args.port, label=args.label, n_schedules=args.count,
                        max_load=args.limit, open_browser=not args.no_browser)


def cmd_notdagilimi(args) -> int:
    """FAZ 38 — ders not dağılımlarını OBS'den çek.

    ★★ FAZ 38b — VARSAYILAN KAPSAM GENİŞLETİLDİ (kullanıcı: "daha çok
    dersin not dağılımı olması lazım").

    Eski varsayılan yalnız **plandaki** derslerdi (251 ders). Ama araç
    plan dışı ders de ekletiyor (Faz 25/B1): katalog aramasından çıkan her
    ders programa girebiliyor ve orada dağılım YOKTU. Yeni varsayılan
    "bu dönem gerçekten alabileceğin her ders": plan dersleri **+ açık
    şubesi olan dersler**. Ölçüm: 1793 tekil ders, ~30 dk.

    ⚠️ Yine de bütün katalog DEĞİL. 10792 dersin çoğunun bu dönem şubesi
    yok; kimsenin bakamayacağı 3600 ders için İTÜ sunucusunu yarım saat
    daha yormak ölçüsüz olurdu. İsteyen `--hepsi` diyebilir (~1,5 saat).
    `--plan` eski dar kapsamı geri getirir.
    """
    con = db.reference_db()
    settings = config.Settings.load()
    year = args.yil or config.term_year(settings.term)
    if not year:
        print("❌ yıl çıkarılamadı; --yil ver (örn. --yil 2026)", file=sys.stderr)
        return 1

    if args.ders:
        kodlar = [k.strip().upper() for k in args.ders if k.strip()]
    elif args.hepsi:
        kodlar = [r[0] for r in con.execute("SELECT code FROM course ORDER BY code")]
    elif getattr(args, "guncelle", False):
        # ★ Faz 212 — `yeni-veri` akışı: kişisel plan yok; dağılımı bilinen
        # her ders + bu dönem açık olanlar.
        from . import yeni_veri
        kodlar = yeni_veri.guncellenecek_dersler(con)
    else:
        # ⚠️ `resolve_plans` yalnız İLK ikinci programı verir; ÇAP + yandal
        # birlikteyken yandalın dersleri sessizce dışarıda kalırdı.
        from .plans import anadal_plan as _anadal_plan
        from .plans import resolve_seconds as _resolve_seconds

        plan_ids = [p for p in [_anadal_plan(con, settings),
                                *(s["planId"] for s in _resolve_seconds(con, settings))]
                    if p]
        if not plan_ids:
            print("❌ plan bulunamadı; önce `make refresh`", file=sys.stderr)
            return 1
        marks = ",".join("?" * len(plan_ids))
        kodlar = sorted({r[0] for r in con.execute(
            f"""SELECT course_code FROM plan_slot
                WHERE plan_id IN ({marks}) AND course_code IS NOT NULL
                UNION
                SELECT po.course_code FROM pool_option po
                  JOIN plan_slot ps ON ps.id = po.slot_id
                 WHERE ps.plan_id IN ({marks})""",
            plan_ids + plan_ids) if r[0]})
        if not args.plan:
            # ★ Faz 38b — açık şubesi olan her ders. Plan dışı ekleme
            # (Faz 25/B1) bunları programa sokabiliyor; dağılımsız
            # bırakmak, aracın en çok kullanılan arama yolunu kör bırakırdı.
            kodlar = sorted(set(kodlar) | {r[0] for r in con.execute(
                "SELECT DISTINCT course_code FROM lesson "
                "WHERE course_code IS NOT NULL") if r[0]})

    # ★ TR/EN çiftini İKİ KEZ sormuyoruz: kaynak zaten ikisini birleştirip
    # dönüyor. Zaten bilinen bir takma adı olan kodu atlıyoruz.
    kalan, gorulen = [], set()
    for kod in kodlar:
        key = notlar.lookup(con, kod)
        if key and key in gorulen:
            continue
        kalan.append(kod)
    kodlar = kalan

    print(f"▶  {len(kodlar)} ders · yıl {year} "
          f"(istek arası {settings.request_delay_s:g} sn)")
    client = ObsClient(settings)
    ok = yok = hata = 0
    try:
        for i, kod in enumerate(kodlar, 1):
            if notlar.lookup(con, kod) in gorulen:
                continue
            try:
                dist = obs_notdagilimi.fetch(client, kod, year)
            except notlar.NotFound:
                notlar.store_missing(con, kod, year)
                yok += 1
            except Exception as exc:            # noqa: BLE001
                hata += 1
                print(f"   ⚠️  {kod}: {type(exc).__name__}: {exc}")
            else:
                notlar.store(con, dist, year)
                gorulen.add(dist.key)
                ok += 1
            if args.verbose or i % 25 == 0:
                print(f"   {i}/{len(kodlar)} · ✔{ok} ·  yayınlanmamış {yok}"
                      f" · hata {hata}")
    except KeyboardInterrupt:
        print("\n⏹  durduruldu — o ana kadar çekilenler KAYITLI.")
    finally:
        client.close()
    print(f"✅ {ok} ders dağılımı · {yok} yayınlanmamış · {hata} hata")
    if hata:
        print("   ⚠️  Hatalı dersler tekrar denenebilir; kayıtlılar korunuyor.")
    return 0


def cmd_yeni_veri(args) -> int:
    """★ FAZ 212 — yılda bir gelen veri geldi mi? (`yeni-veri.yml` her gün)

    * Not dağılımı: katalogdaki dönemden önceki düzenli dönemin dağılımı
      katalogda yoksa OBS'ye bir-iki ders sorulur; o dönem görünüyorsa
      `yeni_not=true` (akış `notdagilimi --guncelle` ile hepsini çeker).
    * Takvim: İTÜ takvim sayfasında araçta olmayan bir akademik yıl varsa
      `yeni_takvim=2027-2028`.
    Çıkış kodu 0; sonuç JSON ve `GITHUB_OUTPUT`."""
    import json
    import os

    import httpx

    from . import takvim_kapsami, yeni_veri
    from .http import ascii_header

    settings = config.Settings.load()
    sonuc: dict = {"yeni_not": False, "not_donemi": "", "not_yili": "", "yeni_takvim": [],
                   "takvim_hata": "", "neden": []}
    if args.sadece in (None, "not"):
        con = db.reference_db()
        hedef = yeni_veri.son_biten_donem(donem_izleyici.katalog_donemi(con))
        sonuc["not_donemi"] = hedef
        yil = config.term_year(hedef) if hedef else None
        sonuc["not_yili"] = str(yil or "")
        if not hedef or not yil:
            sonuc["neden"].append("katalog dönemi çözülemedi")
        elif yeni_veri.notlar_var_mi(con, hedef):
            sonuc["neden"].append(f"{hedef} dağılımları katalogda zaten var")
        else:
            client = ObsClient(settings, archive=False)
            try:
                for kod in yeni_veri.YOKLAMA_DERSLERI:
                    try:
                        d = obs_notdagilimi.fetch(client, kod, yil)
                    except notlar.NotFound:
                        continue
                    if any(t.term == hedef for t in d.terms):
                        sonuc["yeni_not"] = True
                        break
            except Exception as e:              # noqa: BLE001 — karar "yok"
                sonuc["neden"].append(f"OBS yoklaması düştü: {type(e).__name__}")
            finally:
                client.close()
            sonuc["neden"].append(f"{hedef} dağılımı OBS'de "
                                  + ("yayınlanmış" if sonuc["yeni_not"] else "henüz yok"))
    if args.sadece in (None, "takvim"):
        try:
            r = httpx.get(config.TAKVIM_TABLO,
                          headers={"User-Agent": ascii_header(settings.user_agent)},
                          timeout=60, follow_redirects=True)
            r.raise_for_status()
            yillar = yeni_veri.takvim_yillari(r.text)
            if not yillar:
                raise ValueError("sayfada akademik yıl yok")
            sonuc["yeni_takvim"] = yeni_veri.takvim_yeni_yillar(
                yillar, takvim_kapsami.takvim_donemleri())
        except Exception as e:                  # noqa: BLE001
            # ★ Faz 245 — "yeni takvim yok" ile "bakamadım" aynı görünmesin:
            # adres 404'e düşünce akış aylarca yeşil kalıp "yok" diyebilirdi.
            sonuc["takvim_hata"] = f"{type(e).__name__}: {e}"[:200].replace("\n", " ")
            sonuc["neden"].append(f"takvim sayfası okunamadı: {type(e).__name__}")
    print(json.dumps(sonuc, ensure_ascii=False))
    cikti = os.environ.get("GITHUB_OUTPUT")
    if cikti:
        with open(cikti, "a", encoding="utf-8") as fh:
            fh.write(f"yeni_not={'true' if sonuc['yeni_not'] else 'false'}\n")
            fh.write(f"not_donemi={sonuc['not_donemi']}\n")
            fh.write(f"not_yili={sonuc['not_yili']}\n")
            fh.write(f"yeni_takvim={' '.join(sonuc['yeni_takvim'])}\n")
            fh.write(f"takvim_hata={sonuc['takvim_hata']}\n")
    return 0


def cmd_ders_icerik(args) -> int:
    """★ FAZ 196 — OBS Ders Katalog Formu: haftalık konular, tanım, kaynaklar.

    Varsayılan kapsam: bu dönem açık şubesi olan dersler (~2100 form, istek
    arası beklemeyle ~45 dk). TR ve E şube aynı formu paylaştığı için anahtar
    E'siz koddur; aynı form iki kez sorulmaz. Son `--gun` gün içinde çekilen
    (ya da "formu yok" diye kaydedilen) dersler atlanır.
    """
    from datetime import datetime, timedelta, timezone

    from . import ders_katalog
    from .sources import obs_ders_katalog

    con = db.reference_db()
    settings = config.Settings.load()
    if args.ders:
        kodlar = [k.strip().upper() for k in args.ders if k.strip()]
    elif args.hepsi:
        kodlar = [r[0] for r in con.execute("SELECT code FROM course ORDER BY code")]
    else:
        kodlar = [r[0] for r in con.execute(
            "SELECT DISTINCT course_code FROM lesson WHERE course_code IS NOT NULL "
            "ORDER BY course_code")]
    anahtarlar = sorted({a for a in map(ders_katalog.anahtar, kodlar) if a})
    if not args.ders and not args.yenile:
        sinir = (datetime.now(timezone.utc) - timedelta(days=args.gun)).isoformat()
        taze = ders_katalog.cekilenler(con, sinir)
        anahtarlar = [a for a in anahtarlar if a not in taze]
    if args.en_cok:
        anahtarlar = anahtarlar[:args.en_cok]
    print(f"▶  {len(anahtarlar)} ders formu (istek arası {settings.request_delay_s:g} sn)")
    if args.kuru:
        print("   (kuru koşu: istek atılmadı)")
        return 0
    client = ObsClient(settings, archive=False)
    ok = bos = yok = hata = 0
    try:
        for i, a in enumerate(anahtarlar, 1):
            try:
                v = obs_ders_katalog.fetch(client, a)
            except ders_katalog.Bulunamadi:
                ders_katalog.yok_kaydet(con, a)
                yok += 1
            except Exception as exc:            # noqa: BLE001
                hata += 1
                print(f"   ⚠️  {a}: {type(exc).__name__}: {exc}")
            else:
                ders_katalog.kaydet(con, v)
                ok += 1
                bos += 0 if v["dolu"] else 1
            if args.verbose or i % 50 == 0:
                print(f"   {i}/{len(anahtarlar)} · ✔{ok} (iskelet {bos}) · formu yok {yok} · hata {hata}")
    except KeyboardInterrupt:
        print("\n⏹  durduruldu — o ana kadar çekilenler KAYITLI.")
    finally:
        client.close()
    db.adim_kaydet(con, "obs.ders_icerik", "fail" if hata and not ok else "ok", ok,
                   f"{ok} form ({bos} iskelet), {yok} formu yok, {hata} hata")
    k = ders_katalog.kapsam(con)
    print(f"✅ {ok} form ({ok - bos} içerikli, {bos} iskelet) · {yok} formu yok · {hata} hata"
          f" · katalogda toplam {k['ok']} form")
    return 0


def cmd_kontenjan_arsivle(args) -> int:
    """★ FAZ 198 — kayıt penceresinde itu-helper `lessons.psv`'den bir
    kontenjan görüntüsü arşive (dizin: `--kok`). Pencere dışında hiçbir şey
    yapmaz (`--donem` ile zorlanabilir: deneme).

    ★ Faz 315 — akış yarım saatte bir çalışıyor; kaynak o an yanıt vermiyorsa
    15, 45 ve 90 sn sonra yeniden denenir. Yine olmazsa koşu uyarıyla biter:
    bir okuma eksik kalır, sonraki yarım saat sonra alınır."""
    import tempfile

    import httpx

    from . import http
    from . import kontenjan_arsivi as KA
    from .canli_kontenjan import KAYNAK_URL

    kok = Path(args.kok)
    if args.ozet:
        for d in sorted(p for p in kok.iterdir() if p.is_dir() and p.name.isdigit()):
            o = KA.ozetle(d)
            print(f"✅ {d.name}: {o['toplam']} şube · pencerede dolan {o['dolan']}"
                  f" · arşiv başlarken dolu {o['bastaDolu']}")
        return 0
    if not args.donem and not KA.pencere(datetime.now(timezone.utc)):
        print("⏸  kayıt penceresinde değiliz; arşivlenmedi")
        return 0
    with tempfile.TemporaryDirectory() as gecici:
        try:
            dosya = http.download(KAYNAK_URL, Path(gecici) / "lessons.psv",
                                  config.Settings.load().user_agent, bekleme=(15, 45, 90))
        except httpx.HTTPError as e:
            print(f"::warning title=Kontenjan arşivi::okuma alınamadı: {type(e).__name__}: {str(e)[:200]}")
            return 0
        sonuc = KA.arsivle(kok, dosya.read_text(encoding="utf-8"), donem=args.donem)
    if sonuc["durum"] == "bos":
        print("::warning title=Kontenjan arşivi::dosyada kontenjan yok; arşivlenmedi")
        return 0
    print(f"✅ {sonuc['durum']}: dönem {sonuc['donem']} · {sonuc['satir']} satır · {sonuc['dosya']}")
    return 0


def _finaller_kaydi(con, st: dict) -> None:
    """★ Faz 148 — final takvimi adımının sonucu kaynak durumuna."""
    db.adim_kaydet(con, "obs.finaller", "fail" if st["hata"] and not st["ok"] else "ok",
                   st["satir"], f"{st['ok']} branş, {st['yok']} yayınlanmamış, {st['hata']} hata")


def step_onceki_donem(con, settings) -> dict:
    """FAZ 147 — katalogdaki dönemin ÖBÜR mevsiminin geçen yılki şubeleri."""
    from .sources import onceki_donem
    satir = con.execute("SELECT term FROM lesson WHERE term IS NOT NULL LIMIT 1").fetchone()
    term = (satir[0] if satir else "") or settings.term
    try:
        return onceki_donem.fetch_and_store(con, settings, term)
    except Exception as exc:
        # ★ Faz 148 — indirme `run_step`ten önce düşerse de kaynak durumu bilsin.
        db.adim_kaydet(con, "onceki_donem", "fail", 0, f"{type(exc).__name__}: {exc}")
        raise


def cmd_gecmis_hocalar(args) -> int:
    """FAZ 222 — `python -m itucap.pipeline gecmis-hocalar`."""
    from .sources import gecmis_hoca
    con = db.reference_db()
    satir = con.execute("SELECT term FROM lesson WHERE term IS NOT NULL LIMIT 1").fetchone()
    term = (satir[0] if satir else "") or config.Settings.load().term
    st = gecmis_hoca.fetch_and_store(con, config.Settings.load(), term)
    print(f"✅ geçmiş hocalar: {st['satir']} satır; {', '.join(st['donemler']) or 'uygun görüntü yok'}")
    return 0


def cmd_onceki_donem(args) -> int:
    """FAZ 147 — `python -m itucap.pipeline onceki-donem`."""
    st = step_onceki_donem(db.reference_db(), config.Settings.load())
    print(f"✅ {st['donem'] or 'uygun görüntü yok'}: {st['sube']} şube, "
          f"{st['brans']} branş (arşiv {st['tarih'] or '-'})")
    return 0


def cmd_finaller(args) -> int:
    """FAZ 150 — final sınav takvimi (OBS, herkese açık)."""
    from datetime import date

    from . import gunluk_veri
    con = db.reference_db()
    # ★ Faz 253 — katalog yeni döneme geçmişken sürenler ESKİ dönemin
    # finalleri: yeni katalogda şubesi olmayan branşlar da gerekiyor.
    suren = gunluk_veri.final_donemi(date.today())
    st = step_finaller(con, config.Settings.load(),
                       hepsi=args.hepsi or bool(suren and suren != donem_izleyici.katalog_donemi(con)),
                       verbose=args.verbose)
    print(f"✅ {st['satir']} sınav satırı · {st['ok']} branş · "
          f"{st['yok']} yayınlanmamış · {st['hata']} hata")
    return 1 if st["hata"] and not st["ok"] else 0


def cmd_gunluk_veri(args) -> int:
    """★ FAZ 245 — sitenin yeniden yayınlanmadan okuduğu günlük dosyalar.

    Bir parçanın düşmesi ötekini durdurmuyor; düşen parçanın dosyası olduğu
    gibi kalıyor (eski ama doğru). Çıkış kodu yalnız her şey düşerse 1."""
    import json
    from datetime import datetime, timezone
    from pathlib import Path

    from . import gunluk_veri as GV
    kok, settings = Path(args.kok), config.Settings.load()
    bugun = datetime.now(timezone.utc).date()
    iyi = kotu = 0

    def parca(ad, isle):
        nonlocal iyi, kotu
        if args.sadece and ad not in args.sadece:
            return
        try:
            print(f"{ad}: {isle()}")
            iyi += 1
        except Exception as e:                  # noqa: BLE001 — parça düştü, dosyası kalıyor
            print(f"::warning title=Günlük veri: {ad}::{type(e).__name__}: {' '.join(str(e).split())[:600]}")
            kotu += 1

    def finaller_():
        con = db.reference_db()
        katalog = donem_izleyici.katalog_donemi(con)
        term = GV.final_donemi(bugun)            # Faz 253: kataloğun dönemi değil
        if not term:
            return f"{katalog} için final zamanı değil"
        step_finaller(con, settings, hepsi=term != katalog)
        veri, neden = GV.finaller_json(con, term, bugun)
        if veri is None:
            raise RuntimeError(neden)
        GV.yaz(kok / "finaller.json", veri)
        return f"{term}: {len(veri['finaller'])} şube"

    import httpx

    from . import sertifika
    from .http import ascii_header
    ayar = {"headers": {"User-Agent": ascii_header(settings.user_agent)},
            "timeout": 30, "follow_redirects": True}
    istemci = httpx.Client(**ayar)

    def al(url, params=None):
        try:
            r = istemci.get(url, params=params)
        except httpx.ConnectError as e:         # Faz 248: sunucu ara sertifikasını göndermiyor
            if not sertifika.eksik_zincir_mi(e):
                raise
            u = httpx.URL(url)
            with httpx.Client(**ayar, verify=sertifika.tamamlanmis_baglam(u.host, u.port or 443)) as tam:
                r = tam.get(url, params=params)
        r.raise_for_status()
        return r

    def menu_():                                # Faz 246
        yol = kok / "gunluk.json"
        v = GV.menu_topla(lambda p: json.loads(al(GV.MENU_URL, p).text), bugun, GV.oku(yol).get("menu"))
        GV.parca_yaz(yol, "menu", v)
        return f"{len(v['gun'])} gün"

    def duyurular_():                           # Faz 246
        liste = GV.duyurular_oku(al(GV.DUYURU_URL).text, bugun)
        GV.parca_yaz(kok / "gunluk.json", "duyurular", {"zaman": GV._simdi(), "liste": liste})
        return f"{len(liste)} duyuru"

    parca("menu", menu_)
    parca("duyurular", duyurular_)
    parca("finaller", finaller_)
    istemci.close()
    return 1 if kotu and not iyi else 0


def cmd_havuz_dersleri(args) -> int:
    """FAZ 168 — katalogda olmayan havuz derslerini OBS havuz sayfasından ekle."""
    st = step_havuz_dersleri(db.reference_db(), config.Settings.load())
    print(f"✅ {st['eklenen']} ders eklendi · {st['grup']} grup okundu · "
          f"{st['hata']} hata · hâlâ eksik {st['kalan']} kod")
    return 1 if st["hata"] and not st["grup"] else 0


def cmd_kaynak_denetle(args) -> int:
    """FAZ 192 — her veri kaynağına küçük bir canlı yoklama; bozulan varsa 1."""
    from pathlib import Path

    from . import kaynak_denetimi as KD
    sonuc = KD.denetle(sadece=set(args.sadece) if args.sadece else None)
    md = KD.markdown(sonuc)
    print(md)
    if args.md:
        Path(args.md).write_text(md + "\n", encoding="utf-8")
    if args.json:
        KD.json_yaz(sonuc, Path(args.json))
    return 0 if all(y.ok for y in sonuc) else 1


def cmd_donem_izle(args) -> int:
    """FAZ 144 — itu-helper'da yeni dönemin şubeleri var mı?

    Çıkış kodu her durumda 0 (bir izleyicinin "yok" demesi hata değil);
    sonuç JSON olarak yazılır, GitHub Actions'ta `GITHUB_OUTPUT`a da.
    """
    import datetime as _dt
    import json
    import os
    settings = config.Settings.load()
    src = config.DATA_DIR / "ituhelper"
    if not args.offline:
        ituhelper.fetch_all(settings, src)
    con = db.reference_db()
    bugun = _dt.date.fromisoformat(args.bugun) if getattr(args, "bugun", "") else _dt.date.today()
    k = donem_izleyici.karar_ver(donem_izleyici.psv_ciftleri(src / "lessons.psv"),
                                 donem_izleyici.katalog_ciftleri(con),
                                 donem_izleyici.katalog_donemi(con), bugun)
    sonuc = k.sozluk()
    # ★ Faz 180 — aynı dönemse: değişenler yeniden yayınlansın mı?
    g = None
    if k.ayni and k.katalog_donemi:
        g = donem_izleyici.guncelleme_karari(donem_izleyici.psv_imzalari(src / "lessons.psv"),
                                            donem_izleyici.katalog_imzalari(con), bugun)
        sonuc["guncelleme"] = g.sozluk()
    # ★ Faz 303 — yayın yok ama biri bakmalı: akışın sayfasında uyarı olarak dursun.
    uyari = k.neden if k.uyari else (g.neden if g and g.uyari else "")
    if uyari:
        print(("::warning::" if os.environ.get("GITHUB_ACTIONS") else "⚠️  ")
              + f"katalog yayınlanmadı: {uyari}")
    print(json.dumps(sonuc, ensure_ascii=False))
    cikti = os.environ.get("GITHUB_OUTPUT")
    if cikti:
        with open(cikti, "a", encoding="utf-8") as fh:
            fh.write(f"yeni_donem={'true' if k.yeni_donem else 'false'}\n")
            fh.write(f"yeni_kod={k.yeni_kod}\n")
            fh.write(f"neden={k.neden}\n")
            fh.write(f"katalog_kodu={k.katalog_donemi}\n")
            fh.write(f"guncelle={'true' if g and g.guncelle else 'false'}\n")
            fh.write(f"guncelleme_nedeni={g.neden if g else ''}\n")
    return 0


def cmd_takvim_denetle(args) -> int:
    """★ Faz 184 — katalogun dönemi ya da sonraki dönem akademik takvimde yoksa
    uyarır (GitHub Actions'ta `::warning::`). Çıkış kodu 0: uyarı, hata değil."""
    import os
    from . import takvim_kapsami
    kod = args.donem or donem_izleyici.katalog_donemi(db.reference_db())
    eksik = takvim_kapsami.eksik_donemler(kod)
    if not eksik:
        print(f"✅ akademik takvim {kod} ve sonrasını kapsıyor")
        return 0
    adlar = ", ".join(config.donem_adi(k) or k for k in eksik)
    mesaj = (f"akademik takvimde yok: {adlar}. ui.py AKADEMIK_TAKVIM / KAYIT_TAKVIMI'ne "
             "takvim.sis.itu.edu.tr'deki tablodan eklenmeli")
    print(("::warning::" if os.environ.get("GITHUB_ACTIONS") else "⚠️  ") + mesaj)
    return 0


def cmd_verify(args) -> int:
    """Faz 1 bitiş kriterlerini raporlar (OBS ile gözle karşılaştırmak için)."""
    con = db.reference_db()
    text, passed = verify.report(con, config.Settings.load())
    print(text)
    return 0 if passed else 1


def cmd_fixture(args) -> int:
    """Bir plan detay sayfasını test fixture'ı olarak kaydeder (ağsız parser testi)."""
    settings = config.Settings.load()
    client = ObsClient(settings, archive=False)
    try:
        html = client.get(f"{config.EP['plan_detail']}/{args.plan_id}")
    finally:
        client.close()
    dest = config.ROOT / "tests" / "fixtures" / f"cap_plan_{args.plan_id}.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")
    print(f"✅ {dest} ({len(html)} bayt)")
    return 0


def cmd_status(args) -> int:
    con = db.reference_db()
    q = lambda s: con.execute(s).fetchone()[0]  # noqa: E731
    print(f"course              : {q('SELECT COUNT(*) FROM course')}")
    print(f"program             : {q('SELECT COUNT(*) FROM program')}")
    print(f"plan (toplam)       : {q('SELECT COUNT(*) FROM plan')}")
    n_cap = q("SELECT COUNT(*) FROM plan WHERE plan_type='cap'")
    print(f"plan (ÇAP)          : {n_cap}")
    print(f"plan_slot           : {q('SELECT COUNT(*) FROM plan_slot')}")
    print(f"pool_option         : {q('SELECT COUNT(*) FROM pool_option')}")
    print(f"equivalence         : {q('SELECT COUNT(*) FROM equivalence')}")
    print(f"lesson              : {q('SELECT COUNT(*) FROM lesson')}")
    print(f"lesson_meeting      : {q('SELECT COUNT(*) FROM lesson_meeting')}")
    return 0


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="itucap", description="İTÜ ÇAP ders planı veri pipeline'ı")
    sub = p.add_subparsers(dest="cmd", required=True)

    r = sub.add_parser("refresh", help="tüm veriyi tazele")
    r.add_argument("--skip-obs", action="store_true", help="sadece itu-helper verisi")
    r.add_argument("--offline", action="store_true", help="indirme yapma, diskteki dosyaları kullan")
    r.add_argument("--equivalence-program-id", type=int, nargs="*", default=[],
                   help="denklik taraması yapılacak OBS ProgramId'leri")
    r.add_argument("--all-equivalences", action="store_true",
                   help="TÜM lisans programlarının denkliklerini tara (yavaş; OBS gerekir)")
    r.add_argument("--all-programs", action="store_true",
                   help="HER programın ÇAP/yandal planını çek (yavaş; OBS gerekir)")
    r.add_argument("--term", default="",
                   help="şubelerin dönem kodu (ör. 202720); verilmezse çekim tarihinden")
    r.set_defaults(func=cmd_refresh)

    di = sub.add_parser("donem-izle",
                        help="itu-helper'da yeni dönemin şubeleri var mı (Faz 144)")
    di.add_argument("--offline", action="store_true",
                    help="indirme yapma, data/ituhelper'daki dosyayı kullan")
    di.add_argument("--bugun", default="",
                    help="karar günü (YYYY-AA-GG; deneme için), verilmezse bugün")
    di.set_defaults(func=cmd_donem_izle)

    kd = sub.add_parser("kaynak-denetle",
                        help="veri kaynaklarına küçük canlı yoklama (Faz 192)")
    kd.add_argument("--md", help="Markdown raporunu bu dosyaya da yaz")
    kd.add_argument("--json", help="JSON raporunu bu dosyaya yaz")
    kd.add_argument("--sadece", nargs="*", help="yalnız bu yoklamalar (ör. ituhelper obs_plan)")
    kd.set_defaults(func=cmd_kaynak_denetle)
    td = sub.add_parser("takvim-denetle",
                        help="akademik takvim katalogun dönemini ve sonrakini kapsıyor mu (Faz 184)")
    td.add_argument("--donem", default="", help="dönem kodu; verilmezse katalogun dönemi")
    td.set_defaults(func=cmd_takvim_denetle)

    pl = sub.add_parser("plans", help="bir program için OBS planlarını listele")
    pl.add_argument("program", help="OBS program kodu, ör. BLG_LS")
    pl.add_argument("--plan-type", default="cap", choices=config.PLAN_TYPES)
    pl.add_argument("--tara", action="store_true",
                    help="tüm plan tiplerini dene — hangisinde plan var?")
    pl.set_defaults(func=cmd_plans)

    k = sub.add_parser("kesif",
                       help="OBS'ye sor: bu plan tipinde hangi programlar var")
    k.add_argument("--plan-type", default="yandal", choices=config.PLAN_TYPES)
    k.add_argument("--planlar", action="store_true",
                   help="bulunan her program için plan listesini de çek")
    k.set_defaults(func=cmd_kesif)

    v = sub.add_parser("verify", help="Faz 1 bitiş kriterleri raporu")
    v.set_defaults(func=cmd_verify)

    q = sub.add_parser("sequence", help="ÇAP planını önşart kademelerine ayır")
    q.add_argument("--plan-id", type=int, default=None)
    q.set_defaults(func=cmd_sequence)

    st = sub.add_parser("student", help="öğrenci kaydı + transkript şablonu üret")
    st.add_argument("--label", default="ben")
    st.add_argument("--template", type=Path, default=None)
    st.add_argument("--overwrite", action="store_true",
                    help="mevcut transkript dosyasının üzerine yaz (dikkat: veri kaybı)")
    st.set_defaults(func=cmd_student)

    tr = sub.add_parser("transcript", help="geçilen dersleri gir / listele / sil")
    tr.add_argument("action", choices=["add", "list", "clear"])
    tr.add_argument("--file", default=None, help="ders listesi dosyası (yoksa stdin)")
    tr.add_argument("--term", default="", help="dönem etiketi (isteğe bağlı)")
    tr.add_argument("--replace", action="store_true", help="eskileri silip baştan yaz")
    tr.add_argument("--label", default="ben")
    tr.set_defaults(func=cmd_transcript)

    pg = sub.add_parser("progress", help="anadal + ÇAP ilerleme paneli")
    pg.add_argument("--label", default="ben")
    pg.set_defaults(func=cmd_progress)

    rc = sub.add_parser("recommend", help="çakışmasız ders programı önerileri")
    rc.add_argument("--limit", type=float, default=None,
                    help="dönem yük üst sınırı (birim config/settings.toml'da)")
    rc.add_argument("--ects", type=float, dest="limit", help=argparse.SUPPRESS)
    rc.add_argument("--count", type=int, default=3, help="kaç alternatif program")
    rc.add_argument("--top", type=int, default=12, help="listelenecek aday sayısı")
    rc.add_argument("--only", default=None, choices=["cap", "anadal", "CAP", "ANADAL"])
    rc.add_argument("--pin", action="append", help="bu ders mutlaka olsun (tekrarlanabilir)")
    rc.add_argument("--label", default="ben")
    rc.set_defaults(func=cmd_recommend)

    ui = sub.add_parser("ui", help="tek dosyalık arayüz üret")
    ui.add_argument("--limit", type=float, default=None)
    ui.add_argument("--ects", type=float, dest="limit", help=argparse.SUPPRESS)
    ui.add_argument("--count", type=int, default=3)
    ui.add_argument("--donem", type=int, default=None,
                    help="bulunduğun dönem (1..8); yazmazsan settings/otomatik")
    ui.add_argument("--out", type=Path, default=None)
    ui.add_argument("--label", default="ben")
    ui.set_defaults(func=cmd_ui)

    app = sub.add_parser("app", help="yerel uygulama: sayfadan düzenlenebilir arayüz")
    app.add_argument("--port", type=int, default=8770)
    app.add_argument("--limit", type=float, default=None)
    app.add_argument("--count", type=int, default=3)
    app.add_argument("--label", default="ben")
    app.add_argument("--no-browser", action="store_true")
    app.set_defaults(func=cmd_app)

    w = sub.add_parser("watch", help="kontenjan nöbeti: değişince haber ver")
    w.add_argument("--every", type=int, default=600, help="saniye (en az 300)")
    w.add_argument("--once", action="store_true", help="tek tur çalış ve çık")
    w.add_argument("--only-good", action="store_true",
                   help="yalnız FIRSAT bildir (yer açıldı / ders açıldı)")
    w.add_argument("--skip-obs", action="store_true")
    # ★ Kayıt günü kipi: 1 dk aralık, 2 saat sonra kendiliğinden durur.
    # AÇIKÇA istenmesi gerekiyor — sınırı topluca düşürmek İTÜ sunucularını
    # gereksiz yormak olurdu.
    w.add_argument("--kayit", action="store_true",
                   help="kayıt günü kipi: 1 dk aralık, 2 saat sonra durur")
    w.add_argument("--webhook", default=None,
                   help="isteğe bağlı bildirim webhook adresi (ntfy.sh, Discord, Telegram)")
    w.set_defaults(func=cmd_watch)

    # ★ Faz 53 — arka plan nöbeti (yapılacaklar 4.2). `--kayit` BİLEREK yok:
    # 1 dk'lık kip arka planda unutulup günlerce dönmemeli.
    nb = sub.add_parser("nobet", help="nöbeti arka planda çalıştır (macOS / Linux / Windows)")
    nb.add_argument("eylem", choices=["kur", "kaldir", "durum"])
    nb.add_argument("--every", type=int, default=600, help="saniye (en az 300)")
    nb.add_argument("--only-good", action="store_true",
                    help="yalnız FIRSAT bildir (yer açıldı / ders açıldı)")
    nb.set_defaults(func=cmd_nobet)

    nd = sub.add_parser("notdagilimi",
                        help="ders not dağılımlarını OBS'den çek (Faz 38)")
    nd.add_argument("--yil", type=int, default=None,
                    help="akademik yılın BİTİŞ yılı (202610 → 2026)")
    nd.add_argument("--hepsi", action="store_true",
                    help="BÜTÜN katalog (~5400 istek, ~1,5 saat)")
    nd.add_argument("--plan", action="store_true",
                    help="yalnız planındaki dersler (dar kapsam, ~4 dk)")
    nd.add_argument("--ders", action="append",
                    help="yalnız bu ders (tekrarlanabilir)")
    nd.add_argument("--guncelle", action="store_true",
                    help="planı olmadan: dağılımı bilinen + açık şubeli dersler (Faz 212)")
    nd.add_argument("--verbose", action="store_true")
    nd.set_defaults(func=cmd_notdagilimi)

    yv = sub.add_parser("yeni-veri",
                        help="yeni not dağılımı / akademik takvim ilan edildi mi (Faz 212)")
    yv.add_argument("--sadece", choices=["not", "takvim"], default=None)
    yv.set_defaults(func=cmd_yeni_veri)

    gv = sub.add_parser("gunluk-veri", help="sitenin her gün okuduğu dosyalar: finaller, menü, duyurular (Faz 245, 246)")
    gv.add_argument("--kok", default="gunluk", help="çıktı dizini (`gunluk-veri` dalı)")
    gv.add_argument("--sadece", action="append", choices=["menu", "duyurular", "finaller"], help="yalnız bu parça")
    gv.set_defaults(func=cmd_gunluk_veri)

    di_ = sub.add_parser("ders-icerik",
                         help="OBS ders katalog formları: haftalık konular, tanım (Faz 196)")
    di_.add_argument("--ders", action="append", help="yalnız bu ders (tekrarlanabilir)")
    di_.add_argument("--hepsi", action="store_true", help="bütün katalog (~5400 form)")
    di_.add_argument("--gun", type=int, default=120,
                     help="bu kadar gün içinde çekilenleri atla (varsayılan 120)")
    di_.add_argument("--yenile", action="store_true", help="tazeleri de yeniden çek")
    di_.add_argument("--en-cok", type=int, default=0, help="en çok bu kadar ders")
    di_.add_argument("--kuru", action="store_true", help="yalnız say, istek atma")
    di_.add_argument("--verbose", action="store_true")
    di_.set_defaults(func=cmd_ders_icerik)
    ka = sub.add_parser("kontenjan-arsivle",
                        help="kayıt penceresinde kontenjan görüntüsünü arşive ekle (Faz 198)")
    ka.add_argument("--kok", default="kontenjan-arsivi", help="arşiv dizini (dal kökü)")
    ka.add_argument("--donem", default=None, help="pencere dışında da yaz: bu dönem koduna")
    ka.add_argument("--ozet", action="store_true", help="yalnız ozet.json'ları yeniden üret")
    ka.set_defaults(func=cmd_kontenjan_arsivle)

    fn = sub.add_parser("finaller",
                        help="final sınav takvimini OBS'den çek (Faz 150)")
    fn.add_argument("--hepsi", action="store_true",
                    help="OBS'nin listelediği bütün branşlar (lisansüstü dahil)")
    fn.add_argument("--verbose", action="store_true")
    fn.set_defaults(func=cmd_finaller)

    hd = sub.add_parser("havuz-dersleri",
                        help="katalogda olmayan havuz derslerini OBS'den ekle (Faz 168)")
    hd.set_defaults(func=cmd_havuz_dersleri)

    gh = sub.add_parser("gecmis-hocalar",
                        help="dersi geçmiş dönemlerde veren hocalar (Faz 222)")
    gh.set_defaults(func=cmd_gecmis_hocalar)

    od = sub.add_parser("onceki-donem",
                        help="öbür mevsimin geçen yılki şube saatleri (Faz 147)")
    od.set_defaults(func=cmd_onceki_donem)

    pi = sub.add_parser("plan-info", help="bir planın ham durumu (neden boş?)")
    pi.add_argument("plan_id", type=int)
    pi.set_defaults(func=cmd_plan_info)

    sg = sub.add_parser("suggest", help="aday denklikleri bul (aldığın ders = plandaki ders)")
    sg.add_argument("--label", default="ben")
    sg.set_defaults(func=cmd_suggest)

    ch = sub.add_parser("changes", help="son iki tazeleme arasında ne değişti")
    ch.add_argument("--all", action="store_true",
                    help="yalnız kendi derslerin değil, HER ders")
    ch.add_argument("--since", default=None, help="anlık görüntü damgası")
    ch.add_argument("--until", default=None)
    ch.set_defaults(func=cmd_changes)

    pr = sub.add_parser("programs", help="ikinci program (ÇAP/yandal) planlarını listele")
    pr.add_argument("--tur", choices=["cap", "yandal"], default=None,
                    help="plan tipi; yazmazsan settings.second_kind")
    pr.add_argument("--ara", default=None, help="program kodu ya da başlıkta ara")
    pr.set_defaults(func=cmd_programs)

    bv = sub.add_parser("basvuru", help="hangi ÇAP/yandal programlarına başvurabilirim")
    bv.add_argument("--tur", choices=["cap", "yandal"], default=None,
                    help="plan tipi; yazmazsan settings.second_kind")
    bv.add_argument("--student", type=int, default=None)
    bv.set_defaults(func=cmd_basvuru)

    eq = sub.add_parser("equivalence", help="elle denklik beyanı")
    eq.add_argument("action", choices=["add", "list"])
    eq.add_argument("--target", help="yerine sayılacak ders, ör. MAT 210E")
    eq.add_argument("--sources", nargs="*", default=[], help="elindeki ders(ler)")
    eq.add_argument("--min-grade", default="DD")
    eq.add_argument("--note", default="")
    eq.set_defaults(func=cmd_equivalence)

    f = sub.add_parser("fixture", help="plan detay HTML'ini test fixture'ı olarak kaydet")
    f.add_argument("plan_id", type=int)
    f.set_defaults(func=cmd_fixture)

    s = sub.add_parser("status", help="veritabanı özeti")
    s.set_defaults(func=cmd_status)

    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
