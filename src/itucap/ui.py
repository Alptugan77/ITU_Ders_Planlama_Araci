"""FAZ 6–7 — Tek dosyalık arayüz.

`make ui` -> `data/itucap.html`. Sunucu gerekmez, çift tıkla açılır.

⚠️ Bu dosya KİŞİSEL VERİ içerir (notların, ilerlemen). `data/` altında durur,
`.gitignore` kapsamındadır ve hiçbir yere gönderilmez. Paylaşma.

Tasarım notu: kayıt **kurum belgesi**. Okunmuyor, taranıyor; ama bir uygulama
panosu gibi değil, bir rapor gibi duruyor — serif başlık, lacivert cetvel,
gölgesiz yüzey, her yerde tabular rakam. İki renk sistemi ayrı tutuluyor:

* **lacivert (--seal)** = YAPI. Cetveller, başlıklar, sekmeler, tablo başları.
* **yeşil / kehribar** = VERİ. Anadal / ikinci program (ÇAP ya da yandal).

Bir renk asla öbürünün işini yapmıyor; yani lacivert bir şey hiçbir zaman
"anadal" anlamına gelmiyor.

Sayfa üç şeyi aynı anda gösteriyor: **neredesin** (ilerleme panelleri),
**bu dönem ne yaparsan ne olur** (taralı projeksiyon katmanı), **neyi neden
yapamıyorsun** (kredi eşiği + darboğaz).
"""
from __future__ import annotations

import html as _html
import json
import sqlite3
import re
from pathlib import Path

from . import ceviri as CEVIRI
from . import config
from . import simge_sekli as SIMGE
from . import policy as POL
from . import prereq as PRQ
from . import recommend as REC
from . import rules as R
from . import sequence as SEQ
from . import sinif as SN
from . import student as S
from . import takvim_kapsami as TAKVIM
from . import tasarim as TASARIM
from . import yolharitasi as YH
# ★★ Faz 38 — not dağılımı yalnız OKUNUYOR. İlk yazımda bu satır
# `from .sources import obs_notdagilimi` idi ve YAYINLANAN SİTE AÇILMADI:
# `site_kur.py` tarayıcıya `sources/` kopyalamıyor (scraper bağımlılıkları).
# Okuma tarafı `notlar.py`de ve `ENGINE` listesinde.
from . import notlar as ND
# ★★ Faz 150 — final sınav takvimi (yalnız okuma; çekme `sources/obs_final`).
from . import finaller as FIN
from . import changes as CH


def _dil_esi(code: str) -> list[str]:
    """Dersin dil eşi dahil kod kümesi: 'MAT 210' -> ['MAT 210','MAT 210E'].

    ★ OBS denklik sayfası kodları TABAN (E'siz) yazıyor ("MAT 210"), plan ise
    E'li ("MAT 210E"). Eşleşmezsek denklik sessizce görünmez. Körlemesine E
    ekliyoruz AMA türetilen kodu asla OLUMLAMIYORUZ — yalnız arama anahtarı:
    kullanılması için gerçekten gereken'de olması ya da şubesi olması gerekiyor.
    (normalize.merge_language_variants'taki uyarı: kör son-harf atma yanlış
    programa yönlendirir — burada CHECK'e bağladığımız için güvenli.)
    """
    code = (code or "").strip()
    if not code:
        return []
    alt = code[:-1] if code.endswith("E") else code + "E"
    return [code, alt] if alt != code else [code]


def _acik_denklikler(con, equivalences, expanded, gereken, allowed,
                     names, section_json, kendi_program: str | None = None,
                     kazanilan_kredi: float | None = None) -> list[dict]:
    """Almam gereken bir dersin DENKLİĞİ bu dönem açıksa, onu bilgileriyle
    listeler (kullanıcı isteği 27.08.2026; resmi OBS denklikleri 28.08.2026).

    Denklik yönü: `kaynak → hedef`. Kaynağı alınca hedef sağlanmış sayılıyor.
    Yani planında gereken 'hedef' yerine, bu dönem AÇIK olan 'kaynak' dersi
    (çoğu zaman başka bölümden — dilekçeyle) alabilirsin. Örnek: BLG 202E
    gerekiyor, resmi denkliği MAT 202 bu dönem açık — MAT 202'yi al, sayılır.

    İki kaynak, iki dil:
      · **Resmi** (OBS DersPlanDenklikleri): hedefe göre GRUPLANIR, kaynaklar
        birbirinin ALTERNATİFİ (`mode="or"`, herhangi biri yeter). Yalnız hedef
        gerçekten gereken bir plan dersiyse gösterilir (yoksa gürültü).
      · **Beyan** (user_declared): kullanıcının kendi bildirdiği; her zaman
        gösterilir. Çok kaynaklıysa AND (`mode="and"`, hepsi gerekli).

    Dil eşi: OBS "MAT 202" ↔ katalog "MAT 202E" (bkz. `_dil_esi`). Hedefi
    gereken'e, kaynağı şubelere eşle; iki varyant da açıksa şubeleri birleştir.

    ★★ Faz 111 — DİLEKÇESİZ (kullanıcı 28.09.2026: *"denk derslerde bölümümün
    kodu alabilir gözüküyorsa dilekçesiz de alabiliyorum"*). Şubenin OBS'deki
    "alabilir" listesinde ANADAL kodu (`kendi_program`) açıkça yazıyorsa
    kaynak `dilekcesiz` işaretleniyor ve o şubeler `dilekcesizCrn`'de.
    Listesi boş ya da "-" olan şube bu iddiaya GİRMİYOR: bilinmeyen, bilinen
    gibi gösterilmez.
    """
    # ★ Faz 115 — bölümün iki dil programı aynı bölüm (kullanıcı 28.09.2026:
    # anadal BLGE, şube "BLG_LS"/BLG'ye açık, kart yine "dilekçeyle" diyordu).
    # ★ Faz 115 — ÇAP/yandal programı da "kendi" programın (kullanıcı: "çap
    # kodumdan bahsediyorum ve blg kodum"). Kural `normalize`da (Faz 117:
    # öneri motoru da aynısını kullanıyor).
    from .normalize import kendi_program_kodlari
    kendi = kendi_program_kodlari(
        [kendi_program] if isinstance(kendi_program, (str, type(None))) else kendi_program)

    def passed(code):
        return any(R.passed(expanded.get(s)) for s in _dil_esi(code))

    # ★★ Faz 124 — BU DÖNEM ALINABİLİR Mİ (kullanıcının verisinde ölçüldü,
    # 29.09.2026). Kart BBF 302E'yi "açık, dilekçe gerekmez" diye gösteriyordu;
    # önşartı BLG 252E geçilmemişti. Engel paneli (Faz 120) aynı dersi "önşart
    # eksik" sayıyordu — iki ekran çelişiyordu. Aynı kartta BLG 492 (bitirme
    # çalışması, en az 95 kredi; öğrencinin 85'i var) da alınabilir görünüyordu.
    # ⚠️ Denetim ŞUBESİ AÇIK olan yazımla: OBS listesi taban kod yazıyor
    # ("BBF 302"), katalogda o kod yok — ona bakmak "önşart yok" sanıyordu.
    _agaclar = PRQ.parsed_trees(con)
    _onsart_notlari = R.prereq_view(expanded)
    _okunamayan = {r[0] for r in con.execute("SELECT course_code FROM prereq_unparsed")}
    _kurallar, _katalog_kurali = POL.load_rules(), POL.load_catalog_rule()
    # ⚠️ Kredi HAM transkriptten (çağıran veriyor): genişletilmiş notlarla
    # denklikten "kazanılan" dersler de sayılıyordu — kullanıcıda 85 → 329.
    _kredi = kazanilan_kredi
    _katalog: set = set()

    def alinamaz(kodlar: list[str]) -> str:
        """Şubesi açık yazımların HİÇBİRİ alınamıyorsa sebebi; biri alınabiliyorsa ''."""
        sebepler = []
        for s in kodlar:
            row = con.execute("SELECT name, class_restriction FROM course WHERE code=?",
                              (s,)).fetchone()
            ad, sinif = (row[0] or "", row[1]) if row else ("", None)
            if s not in _okunamayan:
                karar = R.can_take_tree(_agaclar.get(s), _onsart_notlari)
                if karar.status is R.Status.BLOCKED:
                    if not _katalog:
                        _katalog.update(r[0] for r in con.execute("SELECT code FROM course"))
                    metin, _ = REC._onsart_ayikla({m[0] for m in karar.missing}, _katalog)
                    sebepler.append(f"önşart eksik: {metin}")
                    continue
            kk = (POL.check(s, _kredi, _kurallar, ad, sinif, _katalog_kurali)
                  if _kredi is not None else None)
            if kk is not None and not kk.ok:
                sebepler.append(
                    f"en az {kk.rule.min_credits:g} kredi gerekir, tamamlanan {kk.have:g}"
                    if kk.rule else "kredi eşiği sağlanmamaktadır")
                continue
            return ""
        return sebepler[0] if sebepler else ""

    def name_of(code):
        for s in _dil_esi(code):
            if names.get(s):
                return names[s]
        return names.get(code, "")

    def kaynak_json(code, min_not):
        secs, crn = [], set()
        for s in _dil_esi(code):                    # iki dil varyantının şubeleri
            for sec in REC.load_sections(con, s, allowed):
                if sec.crn not in crn:
                    crn.add(sec.crn)
                    secs.append(sec)
        acik_yazim = [s for s in _dil_esi(code) if REC.load_sections(con, s, allowed)]
        dilekcesiz = [sec.crn for sec in secs if any(
            str(r[0]).strip().upper() in kendi for r in con.execute(
                "SELECT program_code FROM lesson_allowed_program WHERE crn=?", (sec.crn,)))]
        return {"code": code, "name": name_of(code), "minGrade": min_not,
                "passed": passed(code), "open": bool(secs),
                "notTakable": alinamaz(acik_yazim) if secs and not passed(code) else "",
                "dilekcesiz": bool(dilekcesiz), "dilekcesizCrn": dilekcesiz,
                "sections": [section_json(s) for s in secs]}

    def gereken_kodu(target):
        return next((s for s in _dil_esi(target) if s in gereken), None)

    # Resmi denklikleri hedef-tabanına göre grupla (OR alternatifleri birleşsin).
    resmi: dict[str, dict] = {}
    beyanlar: list = []
    for e in equivalences:
        if passed(e.target):
            continue
        if e.confidence == "user_declared":
            beyanlar.append(e)
            continue
        hk = gereken_kodu(e.target)
        if hk is None:                              # resmi ama gereken değil
            continue
        base = hk[:-1] if hk.endswith("E") else hk
        g = resmi.setdefault(base, {"target": hk, "sources": {}, "conf": "official",
                                    "note": e.note or ""})
        for code, min_not in e.sources:
            # ★ Faz 124 — "Yabancı Öğr. İçin Türk Dili" (TUR 111/112) yalnız
            # yabancı uyruklu öğrenci içindir (Faz 117'deki öneri kuralıyla aynı).
            if "yabancı öğr" in name_of(code).lower():
                continue
            g["sources"].setdefault(code, min_not)
        if e.confidence == "requires_approval":
            g["conf"] = "requires_approval"

    out: list[dict] = []
    for g in resmi.values():                        # --- resmi: OR alternatif ---
        kaynaklar = [kaynak_json(code, mn) for code, mn in g["sources"].items()]
        if not any(k["open"] and not k["passed"] for k in kaynaklar):
            continue
        kaynaklar.sort(key=lambda k: (not (k["open"] and not k["passed"]), k["code"]))
        out.append({
            "target": g["target"], "targetName": name_of(g["target"]),
            "needed": True, "declared": False, "confidence": g["conf"],
            "note": g["note"], "mode": "or", "sources": kaynaklar,
            "allReady": True,                       # OR: bir açık kaynak yeter
        })

    gorulen: set = set()
    for e in beyanlar:                              # --- beyan: AND (çok kaynak) ---
        kaynaklar = [kaynak_json(code, mn) for code, mn in e.sources]
        if not any(k["open"] and not k["passed"] for k in kaynaklar):
            continue
        base = e.target[:-1] if e.target.endswith("E") else e.target
        anahtar = (frozenset(k["code"] for k in kaynaklar), base)
        if anahtar in gorulen:
            continue
        gorulen.add(anahtar)
        out.append({
            "target": e.target, "targetName": name_of(e.target),
            "needed": gereken_kodu(e.target) is not None, "declared": True,
            "confidence": e.confidence, "note": e.note or "",
            "mode": "and" if len(kaynaklar) > 1 else "one", "sources": kaynaklar,
            "allReady": all(k["open"] or k["passed"] for k in kaynaklar),
        })
    # Faz 124 — bu dönem gerçekten alınabilenler önce.
    out.sort(key=lambda x: (not x["needed"],
                            all(k["notTakable"] for k in x["sources"]
                                if k["open"] and not k["passed"]),
                            x["target"]))
    return out


def _busy_info(declared) -> list[dict]:
    """Meşgul saatleri arayüze taşır — ham metniyle birlikte.

    ★ `raw` şart: silme işlemi metnin kendisiyle yapılıyor. İndeksle
    silseydik, iki sekme açıkken listeler kayar ve kullanıcı yanlış aralığı
    silerdi.

    Anlaşılmayan satır DÜŞMÜYOR, `ok=False` ile geliyor: sessizce yok saymak,
    kullanıcının koyduğunu sandığı bir kısıtın uygulanmadığını gizlerdi.
    """
    from .normalize import parse_busy

    out = []
    for raw in declared or ():
        raw = str(raw)
        b = parse_busy(raw)
        if b is None:
            out.append({"raw": raw, "ok": False})
            continue
        out.append({**b, "raw": raw, "ok": True})
    return out


def _kilit_satirlari(declared) -> list[dict]:
    """Ayardaki `kilitli` satırlarını OLDUĞU GİBİ çözer — bozukları da.

    Her satır: `{"satir", "course", "deger", "tur"}`; `tur` ∈ `"sube"` (CRN,
    Faz 45) · `"aralik"` (`SS:DD-SS:DD`, Faz 53) · `"bozuk"`.

    ★ Aynı derse iki satır varsa (elle yazılmış) motor SONUNCUSUNU uyguluyor
    (sözlük); öncekiler `"golge"` olarak işaretleniyor ki arayüz "bu satır
    uygulanmıyor" diyebilsin.
    """
    out: list[dict] = []
    for raw in declared or ():
        satir = str(raw).strip()
        if not satir:
            continue
        ders, _, deger = satir.partition("@")
        ders, deger = ders.strip().upper(), deger.strip()
        tur = REC.kilit_bicimi(deger) if ders else "bozuk"
        if tur == "aralik":
            deger = REC.aralik_yazi(*REC.kilit_araligi(deger))
        out.append({"satir": satir, "course": ders, "deger": deger, "tur": tur})
    son = {s["course"]: i for i, s in enumerate(out) if s["tur"] != "bozuk"}
    for i, s in enumerate(out):
        if s["tur"] != "bozuk" and son[s["course"]] != i:
            s["tur"] = "golge"
    return out


def _kilit_ayikla(declared) -> dict[str, str]:
    """`["GEO 315E@13601", "BLG 351E@00:00-12:30"]` →
    `{"GEO 315E": "13601", "BLG 351E": "00:00-12:30"}` — motorun gördüğü.

    Biçimi bozuk satır motora GİRMİYOR ama sessizce de düşmüyor:
    `_kilit_bilgisi` onu arayüze "okunamadı" diye taşıyor. ⚠️ Faz 53'e kadar
    bu docstring aynı şeyi söylüyordu ama `_kilit_bilgisi` yalnız BU
    sözlüğü okuyordu — bozuk satır hiçbir yerde görünmüyordu.
    """
    return {s["course"]: s["deger"] for s in _kilit_satirlari(declared)
            if s["tur"] in ("sube", "aralik")}


def _kilit_bilgisi(declared, havuz: dict) -> list[dict]:
    """Kilitleri arayüze taşır — ve her birinin GERÇEKTEN TUTUP tutmadığını.

    `havuz`: `{DERS: {CRN: [{"day":…,"start":…,"end":…}, …]}}` — aday havuzu.

    ★★ `ok=False` olan kilit, dönem değişip CRN kaybolduğunda (ya da ders
    havuzdan çıktığında) çıkıyor. O satırı listeden düşürmek en kolayı
    olurdu ama kullanıcı "dersim kilitliydi, saati neden kaydı?" diye
    sorardı. Kilit duruyor, yanında neden tutmadığı yazıyor.

    ★ Faz 53 — aralık kilidinde `ok`, dersin o aralığa BÜTÜNÜYLE uyan en az
    bir şubesi olması; `uyan` o şubelerin listesi (arayüz sayısını yazıyor).
    """
    out = []
    for s in _kilit_satirlari(declared):
        ders, deger, tur = s["course"], s["deger"], s["tur"]
        kayit = {"course": ders, "satir": s["satir"], "tur": tur, "crn": "",
                 "aralik": "", "ok": False, "neden": "", "meetings": [],
                 "uyan": []}
        if tur in ("bozuk", "golge"):
            # Motor bu satırı UYGULAMIYOR — arayüz bunu söylemek zorunda.
            kayit["neden"] = "bicim" if tur == "bozuk" else "golge"
            out.append(kayit)
            continue
        subeler = havuz.get(ders) or {}
        if tur == "aralik":
            lo, hi = REC.kilit_araligi(deger)
            uyan = sorted(crn for crn, ms in subeler.items()
                          if ms and all(lo <= m["start"] and m["end"] <= hi
                                        for m in ms))
            kayit.update(aralik=deger, lo=lo, hi=hi, uyan=uyan, ok=bool(uyan),
                         # Ders havuzda ama aralığa uyan şubesi yok → ayrı cümle.
                         neden="" if uyan else ("aralik" if subeler else "ders"))
        else:
            kayit.update(crn=deger, ok=deger in subeler,
                         meetings=subeler.get(deger) or [],
                         # Ders havuzda ama CRN yok → "şube kapandı"; ders de
                         # yok → "bu ders artık aday değil". İkisi farklı cümle.
                         neden=("" if deger in subeler
                                else ("sube" if subeler else "ders")))
        out.append(kayit)
    return sorted(out, key=lambda x: (x["course"], x["tur"] == "golge"))


def _basvuru_info(con: sqlite3.Connection, ucon: sqlite3.Connection,
                  student_id: int, settings, donem: int = 0) -> dict | None:
    """Başvurulabilirlik taraması — iki tür için de (ÇAP ve yandal).

    Kullanıcı ÇAP yapıyor olsa da yandal sorusu ayrı bir soru; ikisini de
    hesaplayıp arayüze veriyoruz, seçim kullanıcıda.
    """
    from . import basvuru as B

    try:
        # İki ikinci program da hariç: zaten kayıtlı olduğun programı
        # "başvurabilirsin" diye listelemek anlamsız.
        exclude = {settings.anadal_program, *(s[3] for s in settings.seconds)}
        old, con.row_factory = con.row_factory, sqlite3.Row
        try:
            return {k: B.to_json(B.survey(con, ucon, student_id, k,
                                          exclude=exclude,
                                          anadal=settings.anadal_program, donem=donem))
                    for k in ("cap", "yandal")}
        finally:
            con.row_factory = old
    except Exception:                                          # noqa: BLE001
        # Tarama arayüzün ana işini engellememeli: veri eksikse bölüm gizlenir.
        return None


def _yatay_gecis_info(con: sqlite3.Connection, ucon: sqlite3.Connection,
                      student_id: int, settings, donem: int = 0,
                      current_term_credits: float = 18.0) -> dict | None:
    """Kurum içi yatay geçiş başvuru ve ders saydırma simülatörü verisi (Faz 177)."""
    from . import basvuru as B

    try:
        exclude = {settings.anadal_program, *(s[3] for s in settings.seconds)}
        old, con.row_factory = con.row_factory, sqlite3.Row
        try:
            return B.yatay_survey(
                con, ucon, student_id,
                exclude=exclude,
                anadal=settings.anadal_program,
                donem=int(donem or 0),
                current_term_credits=float(current_term_credits or 18.0),
            )
        finally:
            con.row_factory = old
    except Exception:                                          # noqa: BLE001
        return None


def _threshold_info(con: sqlite3.Connection, ucon: sqlite3.Connection,
                    student_id: int, gpa, seconds: list[dict]) -> list[dict]:
    """GNO eşiklerini öğrencinin GERÇEK durumuna göre değerlendirir.

    Üç incelik, üçü de yanlış cevap üretmemek için:

    1. **Kapsam.** Yandal eşikleri ÇAP öğrencisine uygulanmaz. Yönergede
       ikisi ayrı maddelerde ve farklı sayılarla duruyor; hepsini birden
       göstermek, uygulanmayan bir kuralda "kaldın" demek olurdu.

    2. **Doğru sayı.** "ÇAP mezuniyeti — ikinci anadal ortalaması ≥ 2.00"
       genel GNO'yu değil, **ikinci anadal programının kendi ortalamasını**
       sorar (Madde 18). Genel GNO ile karşılaştırmak farklı bir soruya
       cevap vermek olurdu; ikinci anadal ortalaması ÇAP planındaki
       derslerden ayrıca hesaplanıyor.

    3. **Hesaplanamıyorsa iddia yok.** ÇAP planında notlu ders yoksa
       ortalama hesaplanamaz; eşik `ok=None` ile "henüz belli değil" olarak
       döner — ✗ göstermek "kaldın" demek olurdu, oysa daha başlamamış.
    """
    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    kapsamlar = ([(s["kind"], s["label"], s.get("planId")) for s in seconds]
                 or [("genel", "", None)])

    # ★ 4. incelik (23.08.2026): ÇAP ve yandal AYNI ANDA olabiliyor ve
    # eşikleri FARKLI maddelerden geliyor (Madde 18 / Madde 22). Tek kapsamla
    # hesaplasaydık biri öbürünün kuralıyla değerlendirilirdi — bu araçtaki
    # en pahalı hata türü, çünkü ekranda doğru görünür.
    out: list[dict] = []
    gorulen: dict[str, dict] = {}
    for scope, scope_label, plan_id in kapsamlar:
        # İkinci anadalın KENDİ ortalaması — yalnız O PLANIN dersleri.
        second_gpa = None
        if plan_id:
            # ★ Faz 92: dil eşi de — slotu dolduran ders ortalamaya da girer.
            subset = {c: g for c, g in graded.items()
                      if c in R.plan_codes(con, plan_id, esler=True)}
            if subset:
                g2 = POL.gpa(con, subset, uncertain)
                if g2.counted:
                    second_gpa = g2

        for t in POL.load_thresholds(program=scope):
            # ★★ Faz 79 — İKİNCİ PROGRAMI OLMAYAN öğrenci. "genel" kapsam
            # `applies_to` ile BÜTÜN eşikleri alıyordu: gerçek sitede ÇAP'sız
            # 7. yarıyıl öğrencisi "ÇAP'a devam ≥ 2.50 ✗", "ÇAP mezuniyeti ✗"
            # görüyor, danışman özeti ona dört ÇAP sorusu yazıyordu. Kayıtlı
            # olmadığı programın DEVAM ve MEZUNİYET eşiği ona uygulanmaz;
            # BAŞVURU eşiği ise bir seçenek olarak kalıyor.
            if scope == "genel" and t.program not in ("genel", "") and t.kind != "basvuru":
                continue
            if t.key in gorulen:
                # İki kapsamda da çıkan eşik GENEL bir kuraldır (ör. mezuniyet
                # GNO 2.00). İki kez göstermek, iki ayrı şart varmış izlenimi
                # verirdi.
                gorulen[t.key]["scope"] = "genel"
                gorulen[t.key]["scopeLabel"] = ""
                continue
            against, basis = gpa.value, "genel"
            item = {"key": t.key, "label": t.label, "min": t.minimum,
                    "verified": t.verified, "note": t.note,
                    "kind": t.kind, "source": t.source,
                    "scope": scope, "scopeLabel": scope_label}
            if t.key != "cap_mezuniyet_ikinci" and not gpa.counted:
                # ★ Faz 68 — harf notu yoksa GNO ölçülmedi: ✗ değil "—".
                item.update({"basis": "genel", "ok": None,
                             "why": "Harf notu girilmiş ders bulunmadığından GNO "
                                    "bilinmemektedir."})
                out.append(item)
                gorulen[t.key] = item
                continue
            if t.key == "cap_mezuniyet_ikinci":
                if second_gpa is None:
                    item.update({"basis": "ikinci anadal", "ok": None,
                                 "why": "ÇAP planında harf notlu ders "
                                        "bulunmadığından ikinci anadal "
                                        "ortalaması henüz hesaplanamamaktadır."})
                    out.append(item)
                    gorulen[t.key] = item
                    continue
                against, basis = second_gpa.value, "ikinci anadal"
            item.update({"basis": basis, "value": against,
                         "tolerance": t.tolerance,
                         "ok": against + 1e-9 >= t.minimum})
            out.append(item)
            gorulen[t.key] = item
    return out


def _tekrar_notlari(con: sqlite3.Connection, graded: dict[str, str],
                    havuz: set[str]) -> dict[str, dict]:
    """Faz 57 — bu dönem TEKRAR alınabilecek derslerin ortalamadaki payı.

    GNO hedefi ("2.50'de kalmak için bu dönem kaç ortalama gerekir") tekrar
    alınan dersi YENİ ders gibi sayarsa yanlış çıkar: İTÜ'de son alınan not
    geçerli (Faz 9), eski notun puanı ve kredisi ortalamadan ÇIKIYOR. FF'yi
    tekrar eden öğrenci için fark büyük — FF'nin sıfırı gidiyor.
    Yalnız GNO'ya giren notlar (`POL.gpa` ile aynı süzgeç).
    """
    out = {}
    for code in sorted(havuz & set(graded)):
        g = str(graded[code] or "").upper()
        if g in POL.GPA_EXCLUDED or g not in PRQ.GRADE_POINTS:
            continue
        row = con.execute("SELECT credits FROM course WHERE code=?", (code,)).fetchone()
        kredi = float((row[0] if row else 0) or 0)
        if kredi > 0:
            out[code] = {"grade": g, "credits": kredi,
                         "points": round(PRQ.GRADE_POINTS[g] * kredi, 4)}
    return out


def _yukseltilebilir_notlar(con: sqlite3.Connection, graded: dict[str, str],
                            names: dict[str, str]) -> list[dict]:
    """Faz 162 — transkriptteki AA altındaki tüm notlu dersler (GNO simülatörü için).

    Öğrencinin 'geçmişte DD/DC/CC aldığım bir dersi tekrar alıp yükseltirsem GNO
    ne olur' sorusunu anında yanıtlamak için en düşük not + en yüksek kredi sırayla."""
    out = []
    for code, raw_g in graded.items():
        g = str(raw_g or "").upper()
        if g in POL.GPA_EXCLUDED or g not in PRQ.GRADE_POINTS:
            continue
        p = PRQ.GRADE_POINTS[g]
        if p >= 4.0 - 1e-9:
            continue
        row = con.execute("SELECT credits FROM course WHERE code=?", (code,)).fetchone()
        kredi = float((row[0] if row else 0) or 0)
        if kredi > 0:
            out.append({
                "course": code,
                "name": names.get(code, ""),
                "grade": g,
                "credits": kredi,
                "points": round(p * kredi, 4),
            })
    out.sort(key=lambda x: (PRQ.GRADE_POINTS[x["grade"]], -x["credits"], x["course"]))
    return out


def _ikinci_gno_tabani(con: sqlite3.Connection, ucon: sqlite3.Connection,
                       student_id: int, seconds: list[dict]) -> list[dict]:
    """Faz 58 — ÇAP'ın KENDİ ortalamasının hedef hesabı için tabanı.

    "ÇAP mezuniyeti — ikinci anadal ortalaması ≥ 2.00" genel GNO'yu değil,
    yalnız ÇAP planındaki derslerin ortalamasını soruyor (`_threshold_info`,
    2. incelik). Faz 57'nin GNO hedefi bu eşiği dışarıda bırakıp "burada
    yok" diyordu. Aynı alt küme (`R.plan_codes`, dil eşi dahil) ve aynı
    `POL.gpa`; arayüz bu dönemki programdan yalnız bu kodları sayıyor.
    Yalnız ÇAP — yandalın böyle bir eşiği yok (Faz 23.08.2026 notu).
    """
    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    out = []
    for s2 in seconds:
        if s2.get("kind") != "cap" or not s2.get("planId"):
            continue
        kodlar = R.plan_codes(con, s2["planId"], esler=True)
        g2 = POL.gpa(con, {c: g for c, g in graded.items() if c in kodlar}, uncertain)
        out.append({"label": s2["label"], "program": s2["program"],
                    "points": g2.points, "credits": g2.credits,
                    "codes": sorted(kodlar)})
    return out


def _kalan_gno_tabani(con: sqlite3.Connection, ucon: sqlite3.Connection,
                      student_id: int, grades, equivalences, anadal_id,
                      seconds: list[dict]) -> dict | None:
    """Faz 69 — mezuniyete kadar KALAN BÜTÜN derslerin ortalama tabanı.

    Kullanıcı 24.09.2026: *"eşikler için gereken dönem ortalamasının dışında
    kalan bütün derslerden gereken dönem ortalamasını da hesaplayıp
    gösterir misin"*. "Bu dönem yeterli değil" diyen bir eşiğin asıl sorusu:
    kalan derslerin HEPSİNDE hangi ortalama yeter?

    Kalan dersler yol haritasıyla AYNI kaynaktan (`YH._birimler`): anadal ve
    ÇAP'ta ortak ders tek sayılıyor, havuz slotu kendi kredisiyle. Bu dönemin
    programı da kalan derslerin içinde. Kalan derslerden daha önce notu olup
    geçilmemiş olanlar (FF/VF) TEKRAR sayılıyor: eski notun kredisi ve puanı
    ortalamadan düşüyor (İTÜ'de son not geçerli; `_tekrar_notlari` ile aynı).
    """
    if not anadal_id:
        return None
    planlar = [{"planId": anadal_id, "role": "ANADAL"}] + [
        {"planId": s2["planId"], "role": s2["role"]} for s2 in seconds if s2.get("planId")]
    birimler = YH._birimler(con, planlar, grades, equivalences, {})
    graded = S.graded(ucon, student_id)

    def taban(bs):
        kredili = [b for b in bs if b.kredi > 0]
        kodlar = {k for b in kredili if b.ders for k in b.kodlar}
        tekrar = _tekrar_notlari(con, graded, kodlar)
        return {"credits": round(sum(b.kredi for b in kredili), 1),
                "courses": len(kredili),
                "pools": sum(1 for b in kredili if not b.ders),
                "poolAssumed": sum(1 for b in kredili
                                   if getattr(b, "_kredi_varsayildi", False)),
                "retakeCredits": round(sum(r["credits"] for r in tekrar.values()), 1),
                "retakePoints": round(sum(r["points"] for r in tekrar.values()), 4),
                "retake": sorted(tekrar)}

    out = {"genel": taban(birimler)}
    if any(s2.get("kind") == "cap" and s2.get("planId") for s2 in seconds):
        out["ikinci"] = taban([b for b in birimler if "CAP" in b.roller])
    return out


def second_programs(settings: config.Settings, cap_id: int | None,
                    yandal_id: int | None) -> list[dict]:
    """Etkin ikinci programlar: [{kind, role, label, program, planId}, …].

    ★ ÇAP ve yandal AYNI ANDA alınabiliyor (kullanıcı teyidi 23.08.2026).

    ⚠️ İki çağrı biçimi var ve ikisini de bozmadan taşımak gerekiyordu:
      * `collect(..., cap_id)` — TEK ikinci program; hangi tür olduğunu
        `settings.second_kind` söylüyor. Eski çağrılar (testler, `make ui`)
        böyle. `cap_id` adı tarihsel; içi yandal planı da olabilir.
      * `collect(..., cap_id, yandal_id=…)` — ikisi birden.
    """
    if yandal_id is None:
        kinds = settings.second_kinds
        if not kinds or cap_id is None:
            return []
        kind = kinds[0]
        rol, etiket, _ = config.SECOND_KINDS[kind]
        return [{"kind": kind, "role": rol, "label": etiket,
                 "program": settings.program_of(kind), "planId": cap_id}]
    out = []
    for kind, pid in (("cap", cap_id), ("yandal", yandal_id)):
        if pid is None:
            continue
        rol, etiket, _ = config.SECOND_KINDS[kind]
        out.append({"kind": kind, "role": rol, "label": etiket,
                    "program": settings.program_of(kind), "planId": pid})
    return out



def _sube_onbellekli(f):
    """★★ Faz 91 — isteğin tamamı boyunca önbellek (bkz. `istek`): bir istekte
    aynı şubeler, ders adları ve önşart ağaçları bir kez okunur."""
    import functools
    from . import istek as IST

    @functools.wraps(f)
    def sar(*a, **k):
        with IST.istek():
            return f(*a, **k)
    return sar


def _panel_donemleri(con: sqlite3.Connection, plan_id: int, open_slots) -> dict:
    """İlerleme kartı için planın DÖNEM DÖNEM durumu ve açık yuvaları.

    ★★ Faz 99 (kullanıcı 25.09.2026: "ilerleme durumu kısmı biraz boş
    kaldı"). Kart yüzde ve sayı veriyordu ama HANGİ derslerin kaldığını ve
    planın neresinde olunduğunu söylemiyordu: "%62 · kalan zorunlu 14"
    okunup geçiliyordu. Bu veri planda zaten var (`term_no`).

    `terms` yalnız her yuvanın dönemi belliyse dolu: ÇAP/yandal planlarında
    `term_no` NULL (şema notu) — dönem uydurmuyoruz, o kartta yalnız açık
    yuva listesi çıkıyor.
    """
    acik = set(open_slots)
    rows = con.execute(
        """SELECT ps.id, ps.term_no, ps.slot_kind, ps.course_code,
                  ps.pool_label_raw, ps.pool_category, c.name
             FROM plan_slot ps LEFT JOIN course c ON c.code = ps.course_code
            WHERE ps.plan_id=? ORDER BY ps.term_no IS NULL, ps.term_no, ps.position""",
        (plan_id,)).fetchall()
    donemli = bool(rows) and all(r["term_no"] is not None for r in rows)
    terms: dict[int, list[int]] = {}
    acik_liste = []
    for r in rows:
        if donemli:
            t = terms.setdefault(int(r["term_no"]), [0, 0])
            t[1] += 1
            if r["id"] not in acik:
                t[0] += 1
        if r["id"] in acik:
            zorunlu = r["slot_kind"] == "REQUIRED"
            acik_liste.append({
                "code": r["course_code"] if zorunlu else None,
                "label": (r["course_code"] if zorunlu
                          else (r["pool_label_raw"] or r["pool_category"] or "Seçmeli")),
                "name": r["name"] or "",
                "term": r["term_no"],
                "required": zorunlu,
            })
    return {"terms": [{"term": k, "done": v[0], "total": v[1]}
                      for k, v in sorted(terms.items())],
            "open": acik_liste}


@_sube_onbellekli
def collect(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
            settings: config.Settings, anadal_id: int | None, cap_id: int | None,
            max_load: float | None = None, n_schedules: int = 3,
            donem: int | None = None, yandal_id: int | None = None,
            seconds: list[dict] | None = None, yol_etkisi: bool = True) -> dict:
    """`seconds` verilirse ikinci programlar DOĞRUDAN oradan gelir.

    ★ Sunucu bunu kullanıyor. `cap_id` konumsal argümanı tarihsel bir
    isim — içinde yandal planı da olabiliyordu ve "hangi tür" sorusunun
    cevabı `settings.second_kind`'daydı. İki program birden gelince bu
    belirsizlik hataya döndü (yandal seçiliyken rol CAP çıkıyordu), o yüzden
    çağıran taraf artık listeyi açıkça verebiliyor.
    """
    # ★ Faz 64 — "bu dönem" tek yerden: ayar, yoksa şubelerin çekildiği gün.
    aktif_donem = _aktif_donem(con, settings)
    grades = S.grades(ucon, student_id)
    # ★★ Faz 254 — önceki dönemin notu açıklanmamış dersleri planlamada geçilmiş
    # sayılıyor; GNO, ilerleme ve mezuniyet denetimi `grades`ten okuyor.
    varsayim = varsayim_ozeti(con, ucon, student_id, settings, aktif_donem)
    sonucsuz = _sonucsuz(varsayim)
    plan_notlari = REC.varsayilan_notlar(grades, sonucsuz)
    equivalences = R.load_equivalences(con, ucon=ucon)
    if seconds is None:
        seconds = second_programs(settings, cap_id, yandal_id)
    # ★★ PLANSIZ İKİNCİ PROGRAM SESSİZCE SİLİNİYORDU.
    # `resolve_seconds` planı bulunamayan türü BİLEREK listede bırakıyor
    # ("yandalım var ama araç göstermiyor" ile "yandal planı çekilmemiş"
    # ayrı şeyler). Burası bir satır sonra o ayrımı çöpe atıyordu: ekranda
    # yandal HİÇ görünmüyor, kullanıcı seçimi kaydolmamış sanıyordu.
    # Aynı soruya iki kaynağın farklı cevap vermesi — bu projedeki ikinci
    # klasik hata sınıfı.
    #
    # Plan gerektiren her yer (paneller, ilerleme, taban) filtrelenmiş
    # listeyi kullanmaya devam ediyor; `plansiz` yalnızca GÖSTERİLİYOR.
    plansiz = [s for s in seconds if not s.get("planId")]
    seconds = [s for s in seconds if s.get("planId")]
    # Tekil değerler eski davranış için: İLK ikinci program.
    second_role = (seconds[0]["role"] if seconds else "") or "CAP"
    second_label = (seconds[0]["label"] if seconds else "") or "ÇAP"
    # ★ Yarıyıl tabanı ve ÇAP mezuniyet ortalaması YALNIZ ÇAP'a ait
    # (Yönerge Madde 18 / MADDE 17). Yandal planını ÇAP kurallarıyla
    # değerlendirmek, uygulanmayan bir kuralda "kaldın" demek olurdu.
    cap_plan_id = next((s["planId"] for s in seconds if s["kind"] == "cap"), None)

    # ★ "Açık denkliği olan gereken dersler" için: bütün planların DOLMAMIŞ
    # slot dersleri (kullanıcı isteği 27.08.2026). `_open_slot_courses`
    # havuz seçeneklerini de kapsıyor ve sağlanmış slotu atlıyor.
    from .discover import _open_slot_courses as _dolmamis
    gereken_dersler: set[str] = set()

    panels = []
    dolu_yuva: dict[int, dict[int, str]] = {}          # Faz 295: plan → {yuva: ders}
    for plan_id, role in ((anadal_id, "ANADAL"),
                          *((s["planId"], s["role"]) for s in seconds)):
        if plan_id is None:
            continue
        plan = con.execute("SELECT * FROM plan WHERE id=?", (plan_id,)).fetchone()
        if plan is None:
            continue                     # plan silinmiş/çekilmemiş -> panelsiz devam
        gereken_dersler |= _dolmamis(con, plan_id, plan_notlari, equivalences)
        stats = R.plan_progress(con, plan_id, grades, equivalences)
        dolu_yuva[plan_id] = stats["slot_courses"]
        open_codes = [r[0] for r in con.execute(
            """SELECT course_code FROM plan_slot WHERE id IN (%s)
               AND course_code IS NOT NULL ORDER BY term_no IS NULL, term_no, position"""
            % ",".join("?" * len(stats["open_slots"])), stats["open_slots"])] \
            if stats["open_slots"] else []
        panels.append({
            "role": role,
            "planId": plan_id,
            "program": plan["program_code"],
            "title": plan["title"],
            # ★ Faz 67 — OBS'den çekilen planın resmî sayfası (itu-helper
            # kaynaklı planların OBS'de karşılığı yok → None, link çizilmez).
            "url": (plan["source_url"] if str(plan["source_url"] or "")
                    .startswith(config.OBS + "/public/DersPlan/DersPlanDetay/") else None),
            "source": plan["source"],
            "percent": stats["percent"],
            "percentBasis": stats["percent_basis"],                      # Faz 123
            "slotsDone": stats["slots_done"], "slotsTotal": stats["slots_total"],
            "openRequired": stats["open_required"],
            "ectsDone": stats["ects_done"], "ectsTotal": stats["ects_total"],
            "creditsDone": stats["credits_done"], "creditsTotal": stats["credits_total"],
            "byCategory": [{"key": k, "done": v[0], "total": v[1]}
                           for k, v in stats["by_category"].items()],
            "remaining": open_codes,
            "estimated": stats["estimated"],                             # Faz 257
            "surplus": stats["surplus"],                                 # Faz 256
            "englishRatio": POL.ingilizce_kredi_durumu(
                con, plan_id, plan["program_code"], grades, equivalences
            ),
            **_panel_donemleri(con, plan_id, stats["open_slots"]),
        })

    # ★ Bulunduğun dönem: açık beyan > settings > tahmin. Hangisi olduğu
    # arayüzde yazıyor — sessiz tahmin yanlış listeye yol açardı.
    term_source = "beyan"
    if donem is None:
        donem = settings.donem or 0
    if not donem:
        donem = R.infer_term(con, anadal_id, grades, equivalences)
        term_source = "tahmin"
    # ★ Faz 258 — sınıf: anadal planında tamamlanan kredi (MADDE 15/1).
    sinif = SN.ogrenci_sinifi(con, S.graded(ucon, student_id), settings, donem,
                              next((p["creditsDone"] for p in panels if p["role"] == "ANADAL"), None))
    # ★ Kredi tavanı GNO'dan (MADDE 17/2-a) — kullanıcı isteği 23.08.2026.
    # Elle yazılan tavan GNO değiştiğinde eskiyor ve kimse güncellemiyor;
    # motor da kayıtta reddedilecek bir program öneriyordu.
    #
    # ⚠️ Üç emniyet:
    #   * Açık çağrıdaki `max_load` her zaman kazanır (testler, `--max-load`).
    #   * `max_load_auto = false` ile elle ayar geri gelir.
    #   * Tavan YALNIZ birim 'kredi' iken otomatik — yönetmelik krediden
    #     konuşuyor, AKTS tavanı diye bir madde yok; AKTS'ye çevirmek
    #     uydurma olurdu.
    limit = settings.max_load if max_load is None else max_load
    limit_source = "ayar" if max_load is None else "çağrı"
    if max_load is None and settings.max_load_auto and settings.unit == "kredi":
        _gpa_now = POL.gpa(con, S.graded(ucon, student_id),
                           S.uncertain_grades(ucon, student_id))
        # ★ MADDE 17/1 muafiyeti ÇAP öğrencisine ait. İki program birden
        # varsa muafiyet yine geçerli — belirleyici olan ÇAP'ın varlığı.
        _gz = POL.gozetim_durumu(_gpa_now.value, _gpa_now.counted, donem,   # Faz 166
                                 sinif_no=(sinif or {}).get("no"))
        _rule = POL.load_limit(_gpa_now.value,
                               second_kind=("cap" if "cap" in settings.second_kinds
                                            else settings.second_kind),
                               gozetim=bool(_gz and _gz["gozetim"]),
                               gozetim_max=(_gz or {}).get("maxKredi") or 0)
        if _rule and _rule.maximum:
            limit, limit_source = _rule.maximum, "yönetmelik"
    limit_credits = limit if settings.unit == "kredi" else 0.0
    yuk_adi: dict[int, str] = {}          # Faz 312

    def build(max_term):
        cs = REC.candidates(con, ucon, student_id, anadal_id,
                            seconds[0]["planId"] if seconds else None,
                            settings.anadal_program, settings.second_program,
                            settings.allowed_programs, settings.unit,
                            second_role=second_role, max_term=max_term,
                            second_plans=[(s["role"], s["planId"]) for s in seconds],
                            term=aktif_donem,                             # Faz 253
                            sonucsuz=sonucsuz,                            # Faz 254
                            oncelik=settings.yol_onceligi)                # Faz 122
        # ★ Meşgul saatler `fixed` olarak giriyor: motor onları "zaten dolu"
        # sayıyor ve çakışan şubeyi hiç önermiyor. Ayrı bir çakışma yolu
        # yazmak iki tanım demek olurdu (bkz. REC.busy_sections).
        # ★★ Faz 45 — `locked` motora SERT kısıt olarak giriyor: kilitli
        # dersin yalnız o şubesi deneniyor, program onun etrafında kuruluyor.
        if limit_source == "yönetmelik":                                  # Faz 312
            iki = bool(seconds)
            ciftler = REC.yuk_programlari(
                cs, limit, n_schedules, iki_program=iki, planlanan=min(float(settings.yol_yuk or 0), limit),
                alt_sinir=0.0 if iki else float(POL.load_bands()[1].get("min_kredi") or 0),
                fixed=busy, floors=floors, prefs=prefs, locked=locked)
            yuk_adi.update({id(p): ad for ad, p in ciftler})
            return cs, [p for _, p in ciftler]
        return cs, REC.build_schedules(cs, max_load=limit, limit=n_schedules,
                                       fixed=busy, floors=floors, prefs=prefs,
                                       locked=locked)

    # ★ Faz 27 — yumuşak tercihler. SIRALAMAYA giriyor, eleme YAPMIYOR.
    prefs = settings.preferences()
    busy = REC.busy_sections(settings.mesgul)
    # ★★ Faz 45 — saate kilit. `build()` bunu okuyor (kapanış değişkeni).
    locked = _kilit_ayikla(settings.kilitli)
    # ★ Yarıyıl kredi tabanı artık motora GİRİYOR (yapılacaklar 1.4).
    # Faz 13'ten beri yalnız bir uyarıydı; gerçek veride önerilen program
    # ikinci anadaldan 4 kredi içeriyordu, taban 9'du.
    #
    # ⚠️ İNDİRİMLİ değil İLAN EDİLEN taban kullanılıyor: yönerge indirimi
    # "düşürülebilir" diyor (talep + koordinatör + FYK). Otomatik uygulamak,
    # alınmamış bir kararı alınmış saymak olurdu.
    _floor = POL.second_floor(settings.cap_baslangic_yariyili) if cap_plan_id else None
    floors = {"CAP": _floor.minimum} if _floor else None
    cands, schedules = build(None)
    # ★ İkinci kip: dönemlik + alttan. Ayrı bir aday havuzu ve ayrı programlar.
    term_cands, term_scheds = build(donem) if donem else ([], [])

    # ★★ Faz 150 — final takvimi CRN'e bağlı; şube değişince sınav da değişir
    # (aynı dersin iki şubesinin sınavı farklı gün olabiliyor). Tablo yoksa
    # (eski katalog) boş — arayüz final bölümünü hiç göstermiyor.
    _finaller = FIN.by_crn(con, aktif_donem)
    _hiz = CH.fill_velocity(con)

    def section_json(sec: REC.Section) -> dict:
        return {
            "finals": _finaller.get(sec.crn, []),
            "velocity": _hiz.get(sec.crn),
            "crn": sec.crn, "capacity": sec.capacity, "enrolled": sec.enrolled,
            "free": sec.free,
            # ★ 24.08.2026 — öğretim üyesi motorda taşınıyordu ama arayüze hiç
            # çıkmıyordu. Şube seçerken bakılan iki şeyden biri (öbürü saat).
            #
            # ⚠️ OBS ilan edilmemiş hocayı "-" yazıyor (3417 şubenin 887'si).
            # Onu ad diye basmak, "hocası tire" demek olurdu; boş dönüyor ve
            # arayüz o satırı hiç yazmıyor — bilinmeyen, bilinmeyen kalıyor.
            "instructor": _hoca(sec.instructor),
            # ★ Çevrimiçi şube (24.08.2026). `teaching_method` OBS'de 3417
            # şubenin hepsinde dolu, 139'u "Virtual (Online)" — arayüze hiç
            # çıkmıyordu. Kampüse gitmeyen ders, seçimi doğrudan etkiliyor.
            "online": sec.online,
            # ★ Faz 93 — DERSLİK. Veride vardı (`lesson_meeting.room`, gerçek
            # katalogda 3900 buluşmanın 1725'i) ama arayüze hiç çıkmıyordu:
            # öğrenci programa bakıp "MED" görüyor, hangi sınıfa gideceğini
            # OBS'de ayrıca arıyordu. İlan edilmemiş derslik ("--") BOŞ döner.
            "meetings": [{"day": m.day, "start": m.start, "end": m.end,
                          "building": _building(m.building), "room": _derslik(m.room),
                          "campus": m.campus}
                         for m in sec.meetings],
        }

    names = {r[0]: r[1] for r in con.execute("SELECT code, name FROM course")}

    # ★ Türkçe arama (24.08.2026). Katalogda İngilizce programın dersi
    # İngilizce adla duruyor: "MAT 271E — Probability". Türkçe düşünen
    # öğrenci "olasılık" arayınca hiçbir şey bulamıyordu.
    #
    # ⚠️ Ad UYDURULMUYOR: yalnız katalogda GERÇEKTEN var olan eş kodun
    # (MAT 271E → MAT 271) adı kullanılıyor ve yalnız farklıysa. Program
    # kodlarında körlemesine son harfi atmak var olmayan bir programa
    # yönlendiriyordu (bkz. HTAE/HTA, Faz 20); burada varlık kontrolü şart.
    def _dil_esi(code: str) -> str:
        """Katalogda GERÇEKTEN var olan öbür dildeki kod; yoksa boş."""
        es = code[:-1] if code.endswith("E") else code + "E"
        return es if es in names else ""

    def _diger_dil(code: str) -> str:
        es = _dil_esi(code)
        ad = names.get(es) if es else None
        return ad if ad and ad != names.get(code) else ""

    def schedules_json(scheds, pool):
        out = []
        for sched in scheds:
            alts = REC.alternatives(sched, pool)
            _yuva = dict(zip((p.candidate.course for p in sched.picks),
                             _yuvalar_ata([p.candidate for p in sched.picks]), strict=False))
            _pick_courses = {p.candidate.course for p in sched.picks}
            _coreq_pairs = [
                [p.candidate.course, r]
                for p in sorted(sched.picks, key=lambda x: -x.candidate.score)
                for r in getattr(p.candidate, "coreq_requires", ())
                if r in _pick_courses
            ]
            _final_crunch = FIN.final_yogunluk_analizi([
                {
                    "course": p.candidate.course,
                    "ects": p.candidate.ects,
                    "finals": _finaller.get(p.section.crn, []),
                }
                for p in sched.picks
            ])
            out.append({
                "ects": sched.ects, "credits": sched.credits, "load": sched.load,
                "yuk": yuk_adi.get(id(sched), ""),
                "score": sched.score,
                # ★ Motorun kendi puanı ile tercih farkı AYRI taşınıyor:
                # "puan 22.5" tek başına, tercihin ne kadar etkilediğini
                # gizliyordu. Arayüz ikisini de yazıyor.
                "baseScore": sched.base_score,
                "prefDelta": sched.pref_delta,
                "prefReasons": sched.pref_reasons(),
                # ★ Faz 37 (fikirler §3.5): tercih karşılanamıyorsa NEYİ
                # bırakınca karşılanacağını da söyle — tek adımlık öneri.
                "prefRelief": sched.pref_relief(),
                "campusChanges": sched.campus_changes(),
                # Faz 94: arada < 60 dk olan yerleşke değişimi.
                "tightTransfers": sched.sikisik_gecisler(),
                # Yan yana karşılaştırma için (Faz 27): programın "şekli".
                "shape": _program_sekli(sched),
                # ★ Taban eksiği program BAŞINA raporlanıyor: motor tabanı
                # karşılayamıyorsa bunu SÖYLÜYOR, sessizce en iyi görünen
                # programı sunmuyor (yapılacaklar 1.4).
                "floorGaps": [{"role": rol, "missing": eksik}
                              for rol, eksik in sched.floor_gaps(floors).items()],
                "creditsByRole": [{"role": rol, "credits": kr}
                                  for rol, kr in sched.credits_by_role().items()],
                "coreqPairs": _coreq_pairs,
                "coreqWarnings": list(getattr(sched, "coreq_warnings", ())),
                "finalCrunch": _final_crunch,
                "picks": [{
                    "course": p.candidate.course,
                    "name": names.get(p.candidate.course, ""),
                    "role": p.candidate.role,
                    "ects": p.candidate.ects, "credits": p.candidate.credits,
                    "score": p.candidate.score,
                    "reasons": p.candidate.reasons,
                    "slotId": _yuva.get(p.candidate.course, p.candidate.slot_id),
                    "pool": p.candidate.pool_label,
                    "section": section_json(p.section),
                    "alternatives": alts.get(p.candidate.course, []),
                } for p in sorted(sched.picks, key=lambda x: -x.candidate.score)],
            })
        return out

    # ★ "119 dersin önşartı" diyorduk ama HANGİLERİ olduğunu söylemiyorduk.
    # Sayı ikna edici değil, liste ikna edici. Yalnız SENİN planındaki ve
    # HENÜZ GEÇMEDİĞİN dersler yazılıyor — katalogdaki 119 dersin çoğu
    # başka bölümlerin dersi ve senin için bir anlam taşımıyor.
    _trees = PRQ.parsed_trees(con)
    _unlock_map = PRQ.unlock_map(_trees)
    _plan_codes: set[str] = set()
    _my_plan_ids = [pid for pid in ([anadal_id] + [s["planId"] for s in seconds])
                    if pid]
    if _my_plan_ids:
        _isaret = ",".join("?" * len(_my_plan_ids))
        _plan_codes = {r[0] for r in con.execute(
            f"""SELECT DISTINCT course_code FROM plan_slot
                WHERE plan_id IN ({_isaret}) AND course_code IS NOT NULL""",
            _my_plan_ids)}
        _plan_codes |= {r[0] for r in con.execute(
            f"""SELECT DISTINCT po.course_code FROM pool_option po
                JOIN plan_slot ps ON ps.id = po.slot_id
                WHERE ps.plan_id IN ({_isaret})""", _my_plan_ids)}
        # ★ İki dilli kod. Türkçe BLG planı zorunlu dersi 'BLG 355' yazıyor,
        # önşart ağacı 'BLG 355E' diyor: ilk ölçümde 119 dersin KESİŞİMİ SIFIR
        # çıktı. `plan_slot.alt_course_codes` bu eşi taşıyor ama 41480 slotun
        # yalnız 667'sinde dolu — tek başına yetmiyor.
        #
        # ⚠️ Eş körlemesine türetilmiyor: katalogda GERÇEKTEN var olması
        # gerekiyor. Ölçüm (24.08.2026): 2809 E/TR çiftinin 2807'sinde kredi
        # ve AKTS birebir aynı — aynı dersin iki dili olduklarının kanıtı.
        # Kalan 2'si de aynı ders (adları yer değiştirmiş kayıt hatası).
        _plan_codes |= {c for c in (r[0] for r in con.execute(
            f"""SELECT DISTINCT alt_course_codes FROM plan_slot
                WHERE plan_id IN ({_isaret})
                  AND TRIM(COALESCE(alt_course_codes,'')) <> ''""", _my_plan_ids))
            for c in c.split(",") if c}
    _plan_own = set(_plan_codes)            # planda BİREBİR yazan kodlar
    _plan_codes |= {c for c in map(_dil_esi, _plan_codes) if c}
    _passed = {c for c, g in plan_notlari.items() if R.passed(g)}
    # Geçilen dersin öbür dildeki kodu da geçilmiş sayılır — yoksa
    # "BLG 351E'yi açar" derken öğrencinin BLG 351'i geçtiğini kaçırırdık.
    _passed |= {c for c in map(_dil_esi, _passed) if c}

    def _acilanlar(code: str) -> list[str]:
        """`code` alınırsa SENİN planında açılacak dersler.

        ⚠️ Dil çifti TEKLEŞTİRİLİYOR: önşart ağacı 'MAT 201' ve 'MAT 201E'yi
        ayrı düğüm olarak taşıyor, ikisini birden yazmak "iki ders açılıyor"
        demek olurdu. Planda birebir yazan varyant tercih ediliyor.
        """
        secili: dict[str, str] = {}
        # ★ Faz 116 — dersin takma adlarını (yeni kod, dil eşi, denklik) anan
        # dersler de: BBF 203E alınınca, önşartı "BLG 252E" diyen BBF 301E açılır.
        adlar = R.takma_adlar(con, code, equivalences)
        for k in sorted(R.acilan_hedefler(_unlock_map, adlar)):
            if k not in _plan_codes or k in _passed:
                continue
            if k == code or k == _dil_esi(code):
                continue
            anahtar = k[:-1] if (k.endswith("E") and _dil_esi(k)) else k
            onceki = secili.get(anahtar)
            if onceki is None or (k in _plan_own and onceki not in _plan_own):
                secili[anahtar] = k
        return sorted(secili.values())

    # ★ Faz 38 — not dağılımı. Aday başına tek sorgu yerine tek seferde
    # okuyup önbelleğe alıyoruz; `candidates_json` iki kez çağrılıyor.
    _nd_cache: dict[str, dict | None] = {}

    def _not_dagilimi(code: str):
        if code not in _nd_cache:
            try:
                _nd_cache[code] = ND.distribution(con, code, aktif_donem)
            except Exception:                     # noqa: BLE001
                # Dağılım bir SÜS; okunamazsa aracın geri kalanı çalışmalı.
                _nd_cache[code] = None
        d = _nd_cache[code]
        if not d:
            return None
        # ★★ Faz 85/87 — tahmini zorluk (10 üzerinden, iki alt puan).
        try:
            _zorluk = ND.zorluk(con, code)
        except Exception:                         # noqa: BLE001
            _zorluk = None
        # ★ Faz 38b — BÜTÜN dönemler taşınıyor, yalnız seçili olan değil:
        # arayüzde dönem değiştirmek yeni bir istek gerektirmesin. Ders
        # başına 1-3 dönem × 9 kova; sayfa boyutuna etkisi ihmal edilebilir.
        return {
            "codes": d["codes"],
            "selected": d["selected"]["term"],
            "wantedSeason": d["wantedSeason"],
            # ⚠️ Üç değerli (True/False/None) — "istenen yarıyıl bilinmiyor"
            # ile "uyuşmuyor" ayrı şeyler.
            "seasonMismatch": d["seasonMismatch"],
            "difficulty": _zorluk,
            "terms": [{
                "term": t["term"], "termName": t["termName"],
                "yearName": t["yearName"], "season": t["season"],
                "counts": t["counts"],
                "buckets": ND.bucketise(t["counts"]),
                # ★ Faz 67 — verinin okunduğu OBS sayfasının kendisi.
                "url": config.notdagilimi_url(code, config.term_year(t["term"]) or 0),
                **t["summary"],
            } for t in d["terms"]],
        }

    def candidates_json(pool):
        return [{
            "course": c.course, "name": c.name, "altName": _diger_dil(c.course),
            "role": c.role, "ects": c.ects,
            "credits": c.credits, "slotId": c.slot_id, "planId": c.plan_id,
            "slotIds": list(c.yuvalar),                       # Faz 81
            "termNo": c.term_no, "pool": c.pool_label,
            "score": c.score, "unlocks": c.unlocks, "critical": c.critical,
            "prereqUnknown": c.prereq_unknown, "prereqMissing": c.prereq_missing,
            # ★ Puanın kırılımı — "neden bu ders önde" sorusunun cevabı.
            "parts": c.parts,
            # `unlocks` katalogdaki toplam, `opens` SENİN planındaki liste.
            # İkisi ayrı sayı; birini öbürünün yerine yazmak yanlış olurdu.
            "opens": _acilanlar(c.course),
            "assumes": c.assumes, "planDisi": c.plan_disi,
            "required": c.required, "reasons": c.reasons,
            # Faz 117 plandaki dersin denkliği, 320 İngilizce şubesi.
            "denkOf": c.denk_of, "esOf": c.es_of,
            "coreqRequires": list(getattr(c, "coreq_requires", ())),
            # ★ Faz 38 — geçmiş dönemlerin not dağılımı (OBS yayınlıyor).
            # ⚠️ PUANA GİRMİYOR. Dağılımı puanlamaya sokmak aracı "kolay ders
            # bulucu"ya çevirirdi; hangi dersi almanın değdiği öğrencinin
            # değer yargısı, motorun değil.
            "grades": _not_dagilimi(c.course),
            "sections": [section_json(s) for s in c.sections],
        } for c in pool]

    schedule_json = schedules_json(schedules, cands)

    # ★ Darboğaz HER ikinci program için ayrı hesaplanıyor ve hangisine ait
    # olduğu satırda yazıyor — iki programın engellerini tek listede
    # ayrımsız göstermek "hangi program yüzünden takıldım" sorusunu
    # cevapsız bırakırdı.
    # ★★ İnceleme C6 — "bu dersi neden alamıyorum" sorusu ANADAL için de
    # cevaplanıyor artık. Darboğaz yalnız ikinci program için hesaplanıyordu
    # ("İkinci programda neden alamıyorsun"); tek programlı öğrenci — yani
    # aracın kullanıcılarının çoğu — bu cevabı HİÇ görmüyordu.
    blockers = []
    # Faz 120 — dilekçesiz denk (`candidates` ile aynı "kendi program" kümesi).
    kendi_programlar = [settings.anadal_program, *(s["program"] for s in seconds)]
    if anadal_id:
        blockers += [{"course": b.course, "reason": b.reason, "detail": b.detail,
                      "name": names.get(b.course, ""),
                      "role": "ANADAL", "label": "anadal",
                      "program": settings.anadal_program}
                     for b in REC.cap_blockers(con, ucon, student_id, anadal_id,
                                               settings.anadal_program,
                                               settings.allowed_programs,
                                               max_term=donem or None,
                                               kendi_programlar=kendi_programlar,
                                               plan_ids=[s["planId"] for s in seconds],
                                               sonucsuz=sonucsuz)]
    for s in seconds:
        blockers += [{"course": b.course, "reason": b.reason, "detail": b.detail,
                      "name": names.get(b.course, ""),
                      "role": s["role"], "label": s["label"],
                      "program": s["program"]}
                     for b in REC.cap_blockers(con, ucon, student_id, s["planId"],
                                               s["program"],
                                               settings.allowed_programs,
                                               kendi_programlar=kendi_programlar,
                                               sonucsuz=sonucsuz)]

    # ★ Kredi eşiği (bitirme çalışması) — kaç kredin var, eşik ne, NEYİ tutuyor.
    # Son madde önemli: kural sessizce eleseydi kullanıcı 'GEO 4901E neden
    # kayboldu' diye soracaktı. Eleyen kural kendini göstermek zorunda.
    rules = POL.load_rules()
    have_credits = POL.earned_credits(con, grades)
    # Faz 254 — "eşik yüzünden önerilmeyenler" adaylarla aynı krediye bakıyor.
    plan_kredi = POL.earned_credits(con, plan_notlari)
    plan_courses = R.plan_codes(con, anadal_id, *(s["planId"] for s in seconds))
    # ★ GNO — transkriptten TAHMİN. Kesinmiş gibi göstermemek için eksiklik
    # kaynakları ayrıca taşınıyor; eşikler doğrulanma durumuyla birlikte.
    gpa = POL.gpa(con, S.graded(ucon, student_id), S.uncertain_grades(ucon, student_id))
    gpa_info = {
        "value": gpa.value, "credits": gpa.credits, "counted": gpa.counted,
        "partial": gpa.partial,
        "noCredit": gpa.skipped_no_credit, "notGraded": gpa.skipped_not_graded,
        "uncertain": gpa.uncertain, "conditional": gpa.conditional,
        # Faz 79 — planı bulunamayan ama BEYAN edilen ikinci program da kapsam:
        # ÇAP öğrencisinin ÇAP eşikleri planı çekilmemiş diye kaybolmasın.
        "thresholds": _threshold_info(con, ucon, student_id, gpa, seconds + plansiz),
        "points": gpa.points,
        "retake": _tekrar_notlari(con, S.graded(ucon, student_id),
                                  {c.course for c in [*cands, *term_cands]}),
        "improvable": _yukseltilebilir_notlar(con, S.graded(ucon, student_id), names),
        "secondGpa": _ikinci_gno_tabani(con, ucon, student_id, seconds),
        # ★ Faz 69 — mezuniyete kadar kalan bütün dersler.
        "remaining": _kalan_gno_tabani(con, ucon, student_id, grades, equivalences,
                                       anadal_id, seconds),
    }
    # ★ Şartlı başarı (MADDE 20/2-b + MADDE 31/1). Faz 11'de "şart bilinmiyor"
    # deniyordu; 22.08.2026'da yönetmelikten bulundu: şart, mezuniyet anındaki
    # genel ortalamanın en az 2.00 olması. Ders TAMAMLANMIŞ sayılır.
    _cond = POL.load_conditional()
    gpa_info["conditionalRule"] = {
        "passes": _cond.passes, "minGpa": _cond.graduation_min_gpa,
        "verified": _cond.verified, "source": _cond.source,
        "ok": None if _cond.graduation_min_gpa is None
              else gpa.value + 1e-9 >= _cond.graduation_min_gpa,
    }

    # ★ Yönetmelik MADDE 17 — dönem kredi yükü. Beyan edilen tavan ile
    # yönetmelik hesabı ÇELİŞEBİLİR; sessizce ezmiyoruz, ikisini de gösteriyoruz.
    # ★ Faz 166 — akademik durum (gözetim listesi, MADDE 21).
    gozetim = POL.gozetim_durumu(gpa.value, gpa.counted, donem,
                                 sinif_no=(sinif or {}).get("no"))
    # ★ Faz 258 — 13 kredilik alt sınırın iki muafı daha (MADDE 17/1): birinci
    # yarıyıl ve son sınıf. Kural Faz 13'ten beri okunuyordu, hiçbir çağıran
    # bu iki bilgiyi geçirmiyordu.
    load_rule = POL.load_limit(gpa.value, gno_var=bool(gpa.counted),
                               second_kind=("cap" if "cap" in settings.second_kinds
                                            else settings.second_kind),
                               first_term=donem == 1,
                               final_year=bool(sinif and sinif["no"] == 4),
                               gozetim=bool(gozetim and gozetim["gozetim"]),
                               gozetim_max=(gozetim or {}).get("maxKredi") or 0)
    load_info = None
    if load_rule:
        load_info = {
            "min": load_rule.minimum, "max": load_rule.maximum,
            "exempt": load_rule.exempt_from_minimum,
            "reasons": load_rule.reasons, "verified": load_rule.verified,
            "source": load_rule.source, "declared": limit_credits,
            # ★ Transkript yokken GNO 0.00 bir ÖLÇÜM değil, veri yokluğu.
            # Tavanı "GNO'ndan hesaplandı" diye sunmak yanlış olurdu:
            # en düşük bandı VARSAYIYORUZ ve bunu yazıyoruz.
            # ⚠️ Faz 68: "transkript yok" (hiç ders girilmemiş) ile "not yok"
            # (dersler var, hiçbirinin harf notu yok) AYRI. İlkinde ilerleme de
            # bilinmiyor; ikincisinde yalnız GNO — ilerleme panelleri bu bayrağa
            # bakıyor, karıştırılırsa "İlerleme bilinmiyor" yanlış çıkardı.
            "noTranscript": not S.graded(ucon, student_id),
            "noGrades": bool(S.graded(ucon, student_id)) and not gpa.counted,
            # Tavan nereden geldi: 'yönetmelik' (GNO'dan otomatik) | 'ayar' | 'çağrı'.
            # Türetilmiş bir sayıyı beyan edilmiş gibi göstermemek için.
            "limitSource": limit_source,
            "conflict": bool(load_rule.maximum
                             and limit_credits > load_rule.maximum + 1e-9),
            "next": ({"max": load_rule.next_band.max_credits,
                      "minGpa": load_rule.next_band.min_gpa}
                     if load_rule.next_band else None),
            # ★ Faz 71 — bantların tamamı: not senaryosu gelecek dönemin
            # sınırını AYNI kurallardan (kurallar.toml) hesaplıyor.
            "bands": [{"label": b.label, "minGpa": b.min_gpa, "max": b.max_credits}
                      for b in POL.load_bands()[0]],
        }

    # ★ İkinci anadaldan asgari yarıyıl kredisi — MADDE 17'den AYRI kural.
    #   MADDE 17/1 → toplam yük bandı, ÇAP öğrencisi MUAF.
    #   bu kural   → yalnız ikinci anadaldan alınacak TABAN.
    # ÇAP öğrencisinin toplam alt sınırı yok ama ikinci anadal tarafında
    # tabanı var; "muaf" diye bunu da atlamak ilişik kesilmesine götürebilirdi.
    # ★ 23.08.2026: bu kural YALNIZ ÇAP'a ait. Yönerge "İkinci anadala N.
    # yarıyılda başlayan öğrenci…" diyor; "ikinci anadal" = ÇAP. Yandalın
    # kendi maddeleri var (Madde 22+) ve orada böyle bir taban bulamadık.
    # Eskiden ikisine de uygulanıyordu — yandal öğrencisine var olmayan bir
    # kuralla "az aldın" demek olurdu.
    floor_info = None
    if cap_plan_id:
        floor = POL.second_floor(settings.cap_baslangic_yariyili)
        if floor:
            relief = floor.relief
            floor_info = {
                "min": floor.minimum, "startTerm": floor.start_term,
                "verified": floor.verified, "source": floor.source,
                "relief": ({"min": floor.relieved_minimum,
                            "conditions": list(relief.conditions),
                            "deadline": relief.deadline,
                            # ⚠️ Otomatik DEĞİL. Yönerge "düşürülebilir" diyor;
                            # şartı (talep + koordinatör + FYK) ve süresi var.
                            "automatic": relief.automatic}
                           if relief else None),
            }
        elif not settings.cap_baslangic_yariyili:
            # Beyan yok → taban İDDİA EDİLMİYOR, ama sessiz de kalınmıyor:
            # kullanıcı böyle bir kuralın varlığından haberdar olmalı.
            floor_info = {"undeclared": True, "setting": "cap_baslangic_yariyili"}

    # ★★ FAZ 37 — katalogda ders ders ilan edilmiş kredi tabanı.
    #
    # Beyan edilmiş kural (yukarıdaki `rules`) katalogda tabanı olan 498
    # dersin yalnız 173'ünü tanıyordu. Kalan 325'i motorun kör noktasındaydı.
    # Artık motor onları da eliyor — ve eleme GÖRÜNÜR olmak zorunda: burada
    # yalnız SENİN planlarındaki, henüz geçmediğin ve tabanı tutmayan
    # dersler listeleniyor. (Katalogda tabanı olup tabanı zaten dolduran
    # dersi yazmak gürültü olurdu: onlar zaten alınabiliyor.)
    #
    # ⚠️ TRANSKRİPT YOKKEN LİSTELEMİYORUZ (Faz 24/26'nın dersi). 0 kredi bir
    # ÖLÇÜM değil, veri yokluğu; "bu 12 dersi tutmuyorsun" demek daha
    # girilmemiş bir transkript üzerinden iddia üretmek olurdu. Kuralın
    # varlığı yine söyleniyor — sessiz kalmak da doğru olmazdı.
    catalog_rule = POL.load_catalog_rule()
    catalog_blocked = []
    if catalog_rule.enabled and grades:
        # ⚠️ `pools=True` şart: katalog tabanı taşıyan derslerin çoğu SEÇMELİ
        # HAVUZDA (CEV/BIO/ELK seçmelileri). Havuzları dışarıda bırakmak,
        # elenen dersin sebebini tam da en çok elenen yerde gizlerdi.
        for code in sorted(R.plan_codes(con, anadal_id,
                                        *(s["planId"] for s in seconds),
                                        pools=True)):
            row = con.execute(
                "SELECT name, class_restriction FROM course WHERE code=?",
                (code,)).fetchone()
            if row is None or R.passed(plan_notlari.get(code)):
                continue
            floor = POL.parse_catalog_floor(row["class_restriction"])
            if floor is None or plan_kredi + 1e-9 >= floor:
                continue
            # Beyan edilmiş kural zaten aynı dersi (aynı ya da daha katı
            # eşikle) tutuyorsa iki kez yazma — kullanıcı için tek engel.
            covered = any(r.matches(code, row["name"] or "")
                          and r.min_credits + 1e-9 >= floor for r in rules)
            if covered:
                continue
            catalog_blocked.append({
                "course": code, "name": row["name"] or "", "min": floor,
                "missing": round(max(0.0, floor - plan_kredi), 1),
            })

    credit_info = {
        "earned": have_credits,
        "unknown": POL.unknown_credit_courses(con, grades),
        "rules": [{
            "name": r.name, "min": r.min_credits, "note": r.note,
            "ok": have_credits + 1e-9 >= r.min_credits,
            "missing": round(max(0.0, r.min_credits - have_credits), 1),
            "holding": sorted(c for c in plan_courses
                              if r.matches(c) and not R.passed(plan_notlari.get(c))
                              and not POL.check(c, plan_kredi, [r])),
        } for r in rules],
        "catalog": {
            "enabled": catalog_rule.enabled,
            "verified": catalog_rule.verified,
            "source": catalog_rule.source,
            "blocked": catalog_blocked,
            # Transkript yokken liste ÜRETİLMEDİ — "hiç engel yok" ile
            # "henüz bakamıyoruz" farklı şeyler.
            "noTranscript": not grades,
        },
        "englishRatio": next((p.get("englishRatio") for p in panels if p.get("role") == "ANADAL"), None),
        "milestones": POL.staj_bitirme_ozeti(con, grades, plan_courses, have_credits),
    }

    # ★ Kademeler arasındaki ÖNŞART BAĞLARI (kullanıcı isteği 22.08.2026).
    # `blockers` = bu dersin plan İÇİNDEKİ önşartları; tersini de veriyoruz ki
    # arayüz "bu dersi geçmezsem neler kilitli kalır" sorusunu da çizebilsin.
    # Plan DIŞI önşartlar (`external`) ayrı duruyor: onlar anadalda alınmış
    # olabilir, kademeyi belirlemezler — ikisini karıştırmak yanıltıcı olurdu.
    #
    # ★ 23.08.2026: her ikinci program KENDİ kademelerini alıyor. Tek listede
    # birleştirseydik iki ayrı programın zincirleri birbirine bağlıymış gibi
    # görünürdü — oysa aralarında önşart ilişkisi yok.
    #
    # ★ Faz 294: ANADAL da (kullanıcı 26.12.2026: "show the main major's courses
    # in a connected way too"). Anadalda "plan dışı önşart" listesi çoğu derste
    # yanıltıcı olurdu: MAT 104E'nin önşart metni MAT 103E'nin yanında eski
    # kodları da sayıyor, öğrenciye yeni bir ders gerekmiyor. Planın kendi
    # dersleri koşulu sağlıyorsa liste boş.
    onsart_agaci = PRQ.parsed_trees(con)

    def _plan_yetiyor(kod, planda):
        agac = onsart_agaci.get(kod)
        return agac is None or agac.satisfied(planda)

    def _tiers_of(plan_id, anadal=False):
        steps = (SEQ.plan_sequence(con, plan_id, plan_notlari, equivalences)     # Faz 131
                 if plan_id else [])
        # Faz 254 — notla değil varsayımla tamam görünen dersler işaretli.
        kesin = ({st.course for st in SEQ.plan_sequence(con, plan_id, grades, equivalences)
                  if st.status == "DONE"} if plan_id and sonucsuz
                 else {st.course for st in steps})
        opens: dict[str, list[str]] = {}
        for st in steps:
            for dep in st.blockers:
                opens.setdefault(dep, []).append(st.course)
        tiers: dict[int, list] = {}
        planda = R.prereq_view(dict.fromkeys(R.plan_codes(con, plan_id, esler=True), "AA")) if anadal else {}
        yuva = {r[0]: (r[1], r[2]) for r in con.execute(                    # Faz 295
            "SELECT course_code, id, term_no FROM plan_slot WHERE plan_id=? AND slot_kind='REQUIRED'",
            (plan_id,))} if plan_id else {}
        for st in steps:
            tiers.setdefault(st.tier, []).append(
                {"course": st.course, "name": names.get(st.course, ""),
                 "ects": st.ects or 0, "credits": st.credits or 0,
                 "status": st.status, "unlocks": st.unlocks,
                 "assumed": st.status == "DONE" and st.course not in kesin,
                 "needs": st.blockers, "opens": sorted(opens.get(st.course, [])),
                 "slot": yuva.get(st.course, (0, None))[0],
                 "term": yuva.get(st.course, (0, None))[1],
                 "outside": [] if anadal and _plan_yetiyor(st.course, planda)
                 else st.external[:6]})
        return [{"tier": k, "courses": v} for k, v in sorted(tiers.items())]

    def _secmeliler(plan_id):
        """Faz 295 — dönem dönem dizide planın seçmeli yuvaları da duruyor."""
        dolu = dolu_yuva.get(plan_id, {})
        return [{"id": r[0], "label": r[1] or r[2] or "Seçmeli", "term": r[3], "credits": r[4] or 0,
                 "done": r[0] in dolu, "course": dolu.get(r[0], ""), "name": names.get(dolu.get(r[0], ""), "")}
                for r in con.execute(
                    """SELECT id, pool_label_raw, pool_category, term_no, credits FROM plan_slot
                       WHERE plan_id=? AND slot_kind='ELECTIVE_POOL'
                       ORDER BY term_no IS NULL, term_no, position""", (plan_id,))]

    tier_groups = [{"role": "ANADAL", "label": "Anadal", "program": settings.anadal_program,
                    "planId": anadal_id, "tiers": _tiers_of(anadal_id, anadal=True)}]
    tier_groups += [{"role": s["role"], "label": s["label"],
                     "program": s["program"], "planId": s["planId"],
                     "tiers": _tiers_of(s["planId"])} for s in seconds]
    tier_groups = [{**g, "electives": _secmeliler(g["planId"])} for g in tier_groups if g["tiers"]]

    yol_haritasi = _yol_haritasi(con, ucon, student_id, settings, anadal_id, seconds,
                                 grades, equivalences, donem, limit_credits, load_rule,
                                 _floor, [*cands, *term_cands],
                                 term_scheds if term_scheds else schedules,
                                 yol_etkisi=yol_etkisi,                  # Faz 185
                                 plan_notlari=plan_notlari,              # Faz 254
                                 olagan=REC.olagan_kredi(bool(seconds))
                                 if limit_source == "yönetmelik" or not limit_credits else 0.0)

    return {
        # ★★ İLK ZİYARET (23.08.2026). Program seçilmemişse araç RAPOR
        # ÜRETMİYOR, karşılama ekranı gösteriyor.
        #
        # Eskiden varsayılan program kodları geliştiricinin kendi bölümleriydi
        # ve `settings.toml` siteye girmediği için YAYINLANAN SİTEYE İLK GİREN
        # HERKES o bölümlerin dolu bir raporunu görüyordu: haftalık program,
        # "%0 tamamlandı, 54 ders kaldı"… hiç seçmediği bir bölüm için.
        # Seçilmemiş bir şeyi seçilmiş gibi göstermek, bu araçtaki en temel
        # yanlış — hem de ilk saniyede.
        "onboarding": _onboarding(con, ucon, student_id, settings, anadal_id, seconds),
        "generatedAt": __import__("datetime").datetime.now().strftime("%d.%m.%Y %H:%M"),
        # ★ Faz 25/D3 — VERİNİN YAŞI. `generatedAt` sayfanın üretildiği an;
        # kontenjan ve şube bilgisi ise SON TAZELEMEye ait. İkisi günlerce
        # ayrışabilir: bugün açılan sayfa üç gün önceki kontenjanı gösterir.
        # Tek tarih yazmak, eski sayıyı bugünkü gibi gösteriyordu.
        "dataAge": _veri_yasi(con),
        "dataSources": _kaynak_durumu(con),                                  # Faz 148
        "finalOzet": FIN.ozet(con, aktif_donem),            # Faz 150
        # ★ C3 — bina kodu ("TMB") tek başına bir yer değil. Tam ad ipucunda.
        "buildings": _bina_adlari(con),
        # ★ Aday ders sıfırsa GERÇEK sebep (inceleme A5). Boş dize = ölçülen
        # bir sebep yok; arayüz o zaman genel mesajı yazıyor.
        "emptyReason": (_bos_havuz_sebebi(con, anadal_id, settings.allowed_programs)
                        if not cands else ""),
        # Beyan edilen anadal planı bulunamadıysa (inceleme A4).
        "planWarning": _plan_uyarisi(con, settings),
        # ★ Faz 25/D1 — bozuk ayar dosyası. Sessizce varsayılana düşmek,
        # kullanıcıya başka bir bölümün raporunu doğru sandırırdı.
        "settingsError": settings.load_error,
        # ★ Faz 53 — okunan tabloların dışında kalan ayar satırları.
        "settingsWarnings": settings.load_uyarilari,
        # ★ Faz 64 — sitede `term` ayarı yok: başlık da haritayla AYNI dönemi
        # (şubelerin çekildiği gün) yazıyor.
        "term": aktif_donem,
        # ★ B3 — başlıkta ham `202610` yazıyordu. Çözülemezse BOŞ; arayüz
        # o zaman ham kodu yazmaya devam ediyor, isim UYDURMUYOR.
        "termLabel": config.donem_adi(aktif_donem),
        # ★★ Faz 38 — planladığın dönemin notları AÇIKLANMIŞ mı?
        # Takvimden tahmin etmiyoruz, kaynağa soruyoruz: o dönem için
        # kaç dersin dağılımı yayınlanmış. Sıfırdan büyükse dönem geçmişte
        # kalmış demektir ve `settings.term` büyük ihtimalle yanlış.
        # ⚠️ 0 "gelecekte" DEMEK DEĞİL — hiç çekilmemiş de olabilir; arayüz
        # bu ikisini `gradeCoverage.courses` ile ayırıyor.
        "termGraded": ND.term_already_graded(con, aktif_donem),
        # ★ Faz 140 — yeni dönem kartı: geçen dönemin notları ve dönem numarası.
        "yeniDonem": yeni_donem_ozeti(con, ucon, student_id, settings, aktif_donem),
        # ★★ Faz 254 — notu açıklanmadan geçilmiş sayılan dersler.
        "varsayim": varsayim,
        # ★★ Faz 253 — bir önceki dönemin kaydedilen programı ve sınavları.
        "oncekiKayit": onceki_kayit(con, ucon, student_id, aktif_donem),
        "gradeCoverage": ND.coverage(con),
        "unit": settings.unit, "unitLabel": settings.unit_label,
        "maxLoad": limit,
        "anadal": settings.anadal_program,
        "cap": settings.second_program,
        "secondRole": second_role,
        "secondLabel": second_label,
        # ★ Etkin ikinci programların TAMAMI (ÇAP ve/veya yandal).
        # Tekil `cap`/`secondRole` alanları ilkini gösteriyor ve eski
        # çağrı yerleri için duruyor.
        "seconds": seconds,
        # ★ Seçili ama PLANI BULUNAMAYAN ikinci programlar. Bunlar için
        # ilerleme/taban hesaplanamıyor ama SEÇİM DURUYOR — arayüz
        # "yandalın yok" değil "yandalın var, planı katalogda yok" diyor.
        "secondsMissing": plansiz,
        "donem": donem,
        "donemSource": term_source,
        "credits": credit_info,
        "gpa": gpa_info,
        "standing": gozetim,                                         # Faz 166
        "sinif": sinif,                                              # Faz 258
        "load": load_info,
        "secondFloor": floor_info,
        # Ders konulamayacak saatler — ızgarada gösteriliyor ve motor
        # bunlarla çakışan şubeyi hiç önermiyor.
        "busy": _busy_info(settings.mesgul),
        # ★★ Faz 45 — SAATE KİLİTLİ dersler. Motor bunları sert kısıt olarak
        # uyguluyor; buradaki liste arayüzün kilit rozetini basması ve bir
        # kilidin tutmadığını SÖYLEYEBİLMESİ için.
        "locked": _kilit_bilgisi(
            settings.kilitli,
            {c.course: {s.crn: [{"day": m.day, "start": m.start, "end": m.end}
                                for m in s.meetings]
                        for s in c.sections}
             for c in [*cands, *term_cands]}),
        "taking": sorted(S.in_progress(ucon, student_id)),
        "panels": panels,
        "links": config.DIS_BAGLANTILAR,
        "candidates": candidates_json(cands),
        "schedules": schedule_json,
        # ★ Dönemlik + alttan kipi: ayrı aday havuzu, ayrı programlar.
        # Sıra ÖNEMLİ — ilk kip açılışta gösterilen kip.
        "modes": _modes(
            # ★ "Tüm adaylar" → "DEPAR" (kullanıcı isteği 27.08.2026): aracın
            # adıyla aynı, plandaki tüm açık dersleri değerlendiren tam kip.
            {"key": "all", "label": AD_KISA,
             "note": f"{len(cands)} aday · plandaki tüm açık dersler",
             "candidates": candidates_json(cands), "schedules": schedule_json},
            {"key": "term", "label": f"{donem}. dönem + alttan",
             "note": _term_note(term_cands, donem,
                                ("ikinci program" if len(seconds) > 1
                                 else (second_label if seconds else ""))),
             "candidates": candidates_json(term_cands),
             "schedules": schedules_json(term_scheds, term_cands)},
        ) if donem else [],
        "blockers": blockers,
        # ★ FAZ 12 — "başvurabilir miyim" (yapılacaklar 1.3).
        "basvuru": _basvuru_info(con, ucon, student_id, settings, donem or 0),
        "yatayGecis": _yatay_gecis_info(
            con, ucon, student_id, settings,
            donem=donem,
            current_term_credits=float(limit_credits or 18.0),
        ),
        # ★ Almam gereken bir dersin DENKLİĞİ bu dönem açıksa (kullanıcı
        # isteği 27.08.2026). Aday listesinden ayrı: burada gösterilen ders
        # planımda olmayabilir ama denklikle bir gereksinimi karşılıyor.
        "openEquivalents": _acik_denklikler(
            con, equivalences,
            R.expand_with_equivalences(plan_notlari, equivalences)[0],
            gereken_dersler, settings.allowed_programs, names, section_json,
            [settings.anadal_program, *(x[3] for x in settings.seconds)],
            kazanilan_kredi=plan_kredi),                                   # Faz 124
        # Her ikinci programın KENDİ kademe zinciri.
        "tierGroups": tier_groups,
        # ★★ Faz 57 — mezuniyet yol haritası (çok dönemli plan, §2.1).
        "roadmap": yol_haritasi,
        "lessonCount": con.execute("SELECT COUNT(*) FROM lesson").fetchone()[0],
        "uncertain": S.uncertain_grades(ucon, student_id),
    }


# ============================================================ ARACIN ADI
# ★ Kullanıcı kararı 27.08.2026. Kısaltma UYDURMA DEĞİL, açılımın kendisi:
#
#       DErs Planlama ARacı  →  DEPAR
#
# "Depar" gerçek bir Türkçe kelime (ani hızlanma) ve kayıt haftasının işi
# tam olarak o: plan önceden kurulur, kayıt anı depar olur.
#
# ⚠️ Ad TEK YERDE. Sekme başlığı, sayfa başlığı ve README ayrı ayrı yazılsaydı
# biri değişip öbürü kalırdı — bu projede aynı soruya iki kaynağın farklı
# cevap vermesi tekrar eden hata sınıfı.
AD_KISA = "DEPAR"
AD_KURUM = "İTÜ"
AD_TAM = f"{AD_KURUM} {AD_KISA}"
AD_ACILIM = "Ders Planlama Aracı"

# ⚠️ Takvim dosyası (ICS) PRODID alanı ASCII olmak zorunda; "İTÜ" oraya
# olduğu gibi yazılamaz. Katlama TEK YERDE, yoksa ad değişince biri kalırdı.
_ASCII = str.maketrans({"İ": "I", "ı": "i", "Ü": "U", "ü": "u", "Ö": "O",
                        "ö": "o", "Ş": "S", "ş": "s", "Ğ": "G", "ğ": "g",
                        "Ç": "C", "ç": "c"})


# ★★ Faz 130 — UYGULAMA SİMGESİ ve ana ekrana ekleme (kullanıcı 07.10.2026:
# "can you add an app icon for when adding it to homescreen"). Simge
# `tools/simge_uret.py` ile üretiliyor; dosyalar paketin içinde, çünkü hem
# yerel sunucu hem site kurulumu (`tools/site_kur.py`) aynı yerden okuyor.
# Yollar GÖRELİ (sayfanın yanında): site bir alt dizinde yayınlanıyor.
SIMGE_DIZINI = Path(__file__).resolve().parent / "simge"
SIMGELER = {
    "favicon.svg": "image/svg+xml",
    "favicon-32.png": "image/png",
    "icon-192.png": "image/png",
    "icon-512.png": "image/png",
    "icon-maskable-512.png": "image/png",
    "apple-touch-icon.png": "image/png",
}
WEB_MANIFEST = "app.webmanifest"


def tema_renkleri(tasarim: str = TASARIM.TASARIM_VARSAYILAN) -> dict[str, str]:
    """Tarayıcı çubuğunun rengi = üst çubuğun zemini (jeton `ust`), gündüz ve
    gece. Çubuk sayfayla birleşiyor; ayrı bir renk uydurulmuyor. Faz 271'den
    beri temaya bağlı: sayfa varsayılanla açılır, `temaRenginiUygula` seçileni
    yazar."""
    return {t: TASARIM.palet(t, tasarim)["ust"] for t in ("gece", "gunduz")}


# ★ Faz 135/154 — program resminin köşesindeki küçük simge, uygulama
# simgesinin AYNI geometrisi; tek kaynak `simge_sekli` (üreteç de oradan).
SIMGE_SEKILLER = SIMGE.sekiller()


def simge_renkleri() -> dict[str, str]:
    """Uygulama simgesinin renkleri — temadan bağımsız (simge her yerde aynı)."""
    return SIMGE.renkler()


def simge_svg_inline(ad: str = "ari") -> str:
    """Tek-kaynak gömülü SVG simge (`make ui` dahil dış dosya gerektirmez).
    Sınıfı adı: üst çubuk görünüme göre birini gösteriyor (stil.css `.adsimge`)."""
    renk = SIMGE.renkler(ad)
    parca = [f'<rect width="512" height="512" rx="102.4" fill="{renk["zemin"]}"/>']
    for s in SIMGE.sekiller(ad=ad):
        if s[0] == "rect":
            _, x, y, g, h, k, r = s
            parca.append(f'<rect x="{x:g}" y="{y:g}" width="{g:g}" height="{h:g}" '
                         f'rx="{k:g}" fill="{renk[r]}"/>')
        elif s[0] == "poly":
            nok = " ".join(f"{x:g},{y:g}" for x, y in s[1])
            parca.append(f'<polygon points="{nok}" fill="{renk[s[2]]}"/>')
        elif s[0] == "cizgi":
            nok = " ".join(f"{x:g},{y:g}" for x, y in s[1])
            parca.append(f'<polyline points="{nok}" fill="none" stroke="{renk[s[3]]}" '
                         f'stroke-width="{s[2]:g}" stroke-linecap="round" stroke-linejoin="round"/>')
        else:
            parca.append(f'<circle cx="{s[1]:g}" cy="{s[2]:g}" r="{s[3]:g}" fill="{renk[s[4]]}"/>')
    return f'<svg viewBox="0 0 512 512" class="s-{ad}" aria-hidden="true">' + "".join(parca) + "</svg>"


def web_manifest() -> dict:
    """Ana ekrana eklenince tarayıcının okuduğu tanım (W3C Web App Manifest).

    `display: standalone` — adres çubuğu olmadan, uygulama gibi açılır.
    `start_url`/`scope` göreli: hem yerel sunucuda (`/`) hem sitenin alt
    dizininde doğru. Simge iki kez: `any` (tam kare) ve `maskable` (Android
    daire/damla kırpması için güvenli bölgede, `tools/simge_uret.py`)."""
    renk = tema_renkleri()
    return {
        "name": f"{AD_TAM} — {AD_ACILIM}",
        "short_name": AD_KISA,
        "description": "İTÜ öğrencileri için ders planlama aracı: anadal, ÇAP ve yandal.",
        "lang": "tr",
        "dir": "ltr",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "background_color": TASARIM.palet("gunduz", TASARIM.TASARIM_VARSAYILAN)["ground"],
        "theme_color": renk["gunduz"],
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png",
             "purpose": "maskable"},
            {"src": "favicon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"},
        ],
        # ★ Faz 218 — simgeye basılı tutunca. `?ac=` arayüzde `kisayolAc`.
        "shortcuts": [
            {"name": "Bugünkü dersler", "short_name": "Bugün", "url": "./?ac=bugun",
             "description": "Bugünün dersleri, saat ve derslikleriyle",
             "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}]},
            {"name": "Hızlı arama", "short_name": "Ara", "url": "./?ac=ara",
             "description": "Ders, araç ya da ayar ara",
             "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}]},
            {"name": "Kayıt günü CRN listesi", "short_name": "Kayıt günü", "url": "./?ac=kayit",
             "description": "Kepler'e girilecek CRN'ler, çevrimdışı da",
             "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}]},
        ],
    }


def ad_ascii() -> str:
    """`İTÜ DEPAR — Ders Planlama Aracı` → ASCII karşılığı."""
    return f"{AD_TAM} {AD_ACILIM}".translate(_ASCII)


def _tr_upper(s: str) -> str:
    """Türkçe'ye saygılı büyük harf: i→İ, ı→I."""
    return s.replace("i", "İ").replace("ı", "I").upper()


def acilim_html(acilim: str | None = None, kisaltma: str | None = None) -> str:
    """Açılımı, kısaltmayı OLUŞTURDUĞU harfler vurgulu olarak döndürür.

    `Ders Planlama Aracı` + `DEPAR` → `<b>DE</b>rs <b>P</b>lanlama <b>AR</b>acı`

    ★ Elle boyamak yerine TÜRETİYORUZ: ikisi ayrışamaz. Ad değişirse ya
    doğru vurgu çıkar ya da hiç çıkmaz — yanlış vurgu çıkamaz.

    ⚠️ Kısaltma açılımdan çıkmıyorsa `ValueError`. Sessizce vurgusuz metin
    döndürmek, "kısaltma açılımdan geliyor" iddiasını ekranda yalanlamadan
    ölü bırakırdı; ad değiştiren kişi bunu fark etmeli.
    """
    # ⚠️ Sabitler VARSAYILAN DEĞER OLARAK yazılmıyor: Python varsayılanları
    # işlev tanımlanırken bir kez hesaplar, yani `AD_ACILIM`'in o anki
    # KOPYASI donar. Sabit sonradan değişse imza eski değeri kullanmaya
    # devam ederdi — aynı soruya iki kaynak, bu projedeki klasik hata.
    # (Testte yakalandı: adı değiştirip sayfayı çizince eski açılım çıktı.)
    acilim = AD_ACILIM if acilim is None else acilim
    kisaltma = AD_KISA if kisaltma is None else kisaltma
    kalan = list(_tr_upper(kisaltma))
    parcalar: list[str] = []
    for i, kelime in enumerate(acilim.split(" ")):
        if i:
            parcalar.append(" ")
        # Bu kelimenin başından kaç harf kısaltmaya gidiyor?
        n = 0
        while n < len(kelime) and kalan and _tr_upper(kelime[n]) == kalan[0]:
            kalan.pop(0)
            n += 1
        kacir = _html.escape
        parcalar.append(f"<b>{kacir(kelime[:n])}</b>" + kacir(kelime[n:]) if n
                        else kacir(kelime))
    if kalan:
        raise ValueError(
            f"kısaltma açılımdan çıkmıyor: {kisaltma!r} ⊄ {acilim!r} "
            f"(artan harfler: {''.join(kalan)})")
    return "".join(parcalar)


# ★ Örnek ayar dosyasındaki yer tutucular. Bunlar SEÇİM değil; kurulumu
# tamamlanmış saymak, hiç seçim yapmamış kullanıcıya "tamam" demek olurdu.
YER_TUTUCU_KOD = {"XXX", "YYY", "ZZZ", "KOD", "-"}


def _gercek_program(kod: str | None) -> bool:
    temiz = (kod or "").strip().upper()
    return bool(temiz) and temiz not in YER_TUTUCU_KOD


def _onboarding(con, ucon, student_id, settings, anadal_id, seconds) -> dict | None:
    """Kurulum durumu — eksikse arayüz rapor yerine "buradan başla" gösterir.

    ★★ Faz 26 (24.08.2026) — kullanıcı isteği: "siteye ilk girdiğimde hâlâ
    nasıl yapacağımı anlayamayabilirim." Haklıydı; üç sebebi vardı:

    1. **Üç adım da ZORUNLU görünüyordu.** Oysa yalnız BÖLÜM zorunlu: bölüm
       seçilince araç zaten çalışıyor, öbür ikisi öneriyi İYİLEŞTİRİYOR.
       "Üç adımda kur" demek, ekranın arkasında bir duvar varmış hissi
       veriyordu.
    2. **Yedi düğme üç iş yapıyordu.** Karşılamada üç "Aç" + kurulum
       çubuğunda dört düğme; hangisinin birincil olduğu belli değildi.
    3. **"Aç" bir eylem adı değil.** Neyi açtığı yazmıyordu.

    Artık: tek bir birincil eylem ve adı ne yaptığını söylüyor; zorunlu adım
    ile isteğe bağlı iyileştirmeler AYRI; sırası gelmemiş adım KAPALI.
    """
    adimlar = [
        {"key": "program", "label": "Bölüm seçimi",
         "cta": "Bölümünüzü seçin",
         "detail": "Anadal programınız. Çift anadal veya yandal programına "
                   "kayıtlı değilseniz \u201cYok\u201d seçeneğini bırakın.",
         "sure": "10 saniye", "required": True,
         # ⚠️ YER TUTUCU "yapıldı" sayılmıyor (inceleme B2): örnek ayar
         # dosyası `anadal_program = "XXX"` yazıyor ve kart bunu ✓ TAMAM diye
         # gösteriyordu — kurulum bitmiş sanılıyordu.
         "done": _gercek_program(settings.anadal_program), "action": "program"},
        # ★★ FAZ 47 — DÖNEM, TRANSKRİPTTEN ÖNCE (kullanıcı 18.09.2026:
        # *"ilk önce dönem seçtir; 1. dönem olan birisinin geçtiği ders
        # yoktur veya 5. dönem olan birisi geçtiği dersleri işaretlemek
        # için otomatik tik attırabilir"*).
        #
        # Sıra keyfî değil, BAĞIMLILIK: dönem biliniyorsa "Plandan işaretle"
        # penceresi 1..N-1. dönemin zorunlularını ÖNERİ olarak tikleyebiliyor
        # ve iş bir dakikadan on saniyeye iniyor. Tersi sırada o öneri
        # yapılamıyor, çünkü hangi döneme kadar tikleneceği bilinmiyor.
        {"key": "donem", "label": "Yarıyıl bilgisi",
         "cta": "Yarıyılınızı seçin",
         "detail": "Kaçıncı yarıyılda olduğunuzu tek tıklamayla belirtin.",
         "sure": "5 saniye", "required": False,
         "done": bool(settings.donem), "action": "donem"},
        {"key": "transkript", "label": "Başarılan dersler",
         "cta": "Geçtiğiniz dersleri girin",
         "detail": ("Önceki yarıyılların zorunlu dersleri işaretli olarak gelir; "
                    "yalnızca düzeltme yapmanız yeterlidir."
                    if settings.donem else
                    "Transkriptinizi olduğu gibi yapıştırabilir veya dersleri "
                    "plan üzerinden işaretleyebilirsiniz."),
         "sure": "1 dakika", "required": False,
         "done": bool(S.grades(ucon, student_id)), "action": "plan"},
        # ⚠️ TERCİHLER BURAYA EKLENMEDİ — ve bu bilinçli. Denendi: dördüncü
        # bir "kurulum adımı" yapılınca karşılama kartı HİÇ kaybolmuyor,
        # çünkü tercih çoğu kullanıcıda hep boş kalıyor. Faz 26'nın tam da
        # kaldırdığı "ekranın arkasında duvar var" hissi geri geliyordu
        # (üç test bunu yakaladı). Tercihler kurulum değil, İNCE AYAR:
        # kurulum bitince çıkan "şimdi ne yapabilirsin" şeridinde duruyor.
    ]
    eksik = [a for a in adimlar if not a["done"]]
    if not eksik:
        return None
    return {
        # ★ Program yoksa rapor GÖSTERİLMİYOR; sonraki adımlar eksikse rapor
        # duruyor ama üstte ne yapılacağı yazıyor. İkisi farklı: birinde
        # gösterilecek doğru bir şey yok, öbüründe var ama eksik.
        "blocking": not _gercek_program(settings.anadal_program),
        "steps": adimlar,
        # ⚠️ BÖLÜM sayısı, plan sayısı değil. `plan` tablosunda her bölümün
        # birden çok sürümü var (445 satır / 127 bölüm); satırı saymak
        # "445 bölüm seçebilirsin" gibi okunuyordu — seçim kutusunda 127 var.
        "planCount": con.execute(
            "SELECT COUNT(DISTINCT program_code) FROM plan "
            "WHERE plan_type='lisans'").fetchone()[0],
        "lessonCount": con.execute("SELECT COUNT(*) FROM lesson").fetchone()[0],
    }


def _donem_sirasi(kod: str) -> int | None:
    """Güz/Bahar sırası: 202710 → 2·2027, 202720 → 2·2027+1. Yaz (30) Bahar'la
    aynı sırada sayılıyor — yaz okulu bulunulan dönemi ilerletmiyor."""
    k = str(kod or "")
    if len(k) != 6 or not k.isdigit() or k[4:] not in ("10", "20", "30"):
        return None
    return int(k[:4]) * 2 + (0 if k[4:] == "10" else 1)


def _sonucsuz_dersler(con: sqlite3.Connection, ucon: sqlite3.Connection,
                      student_id: int, aktif: str) -> tuple[dict | None, list[dict]]:
    """(önceki dönemin kaydedilen programı, sonucu girilmemiş dersleri)."""
    onceki = S.onceki_program(ucon, student_id, aktif) if aktif else None
    if not onceki or not onceki["courses"]:
        return onceki, []
    notlu = set(S.graded(ucon, student_id)) | set(S.grades(ucon, student_id))
    devam = S.in_progress(ucon, student_id)
    yer = ",".join("?" * len(onceki["courses"]))
    adlar = {r[0]: r[1] for r in con.execute(
        f"SELECT code, name FROM course WHERE code IN ({yer})", onceki["courses"])}
    kredi = {r[0]: r[1] or 0 for r in con.execute(
        f"SELECT code, credits FROM course WHERE code IN ({yer})", onceki["courses"])}
    return onceki, [{"course": kod, "title": adlar.get(kod) or "", "inProgress": kod in devam,
                     "credits": kredi.get(kod, 0)}
                    for kod in onceki["courses"] if kod not in notlu or kod in devam]


def varsayim_ozeti(con: sqlite3.Connection, ucon: sqlite3.Connection,
                   student_id: int, settings, aktif: str) -> dict | None:
    """★★ FAZ 254 — NOTLAR AÇIKLANMADAN PLANLAMA.

    Bahar programı 4 Ocak'ta ilan ediliyor, kayıt 26 Ocak'ta; güz notları
    arada açıklanıyor. O üç haftada güz dersleri "alınmamış" sayıldığından
    araç aynı dersleri yeniden öneriyor, onlara bağlı bahar derslerini de
    önşart eksik diye kapatıyordu. Artık geçilmiş varsayılıyorlar; öğrenci
    kalabileceğini ayırıyor (`gecmez_say`), not girilince varsayım kalkıyor.
    Kart kapatılsa da (`yeni_donem_kapali`) geçerli ve ekranda yazılı."""
    onceki, dersler = _sonucsuz_dersler(con, ucon, student_id, aktif)
    if not onceki or not dersler:
        return None
    kalan = set(settings.gecmez_say or [])
    return {"term": onceki["term"],
            "label": config.donem_adi(onceki["term"]) or onceki["term"],
            "courses": [{"course": d["course"], "title": d["title"], "credits": d["credits"],
                         "gecer": f"{d['course']}@{onceki['term']}" not in kalan}
                        for d in dersler]}


def _sonucsuz(varsayim: dict | None) -> dict[str, bool]:
    return {d["course"]: d["gecer"] for d in varsayim["courses"]} if varsayim else {}


def yeni_donem_ozeti(con: sqlite3.Connection, ucon: sqlite3.Connection,
                     student_id: int, settings, aktif: str) -> dict | None:
    """★★ FAZ 140 — YENİ DÖNEM KARTI.

    Dönem değişince iki şey sessizce eskiyordu:

    * **Geçen dönemin dersleri.** Notu girilmeyen ders "alınmamış" sayılıyor
      ve Bahar'da yeniden öneriliyordu; "devam ediyor" işaretli ders ise
      hiç önerilmiyor ve hiç sayılmıyordu — ikisi de sonsuza kadar.
      (Faz 254'ten beri planlamada geçilmiş varsayılıyor: `varsayim_ozeti`.)
    * **Bulunulan dönem.** Bir kez beyan ediliyor, kendiliğinden ilerlemiyor;
      "dönemlik + alttan" kipi ve ÇAP yarıyıl tabanı bir dönem geride kalıyordu.

    Kaynak tahmin değil, kullanıcının kendi kaydı: geçen dönem için
    KAYDETTİĞİ program ve `donem` beyanının yapıldığı dönem. İkisi de yoksa
    kart çıkmıyor. Hiçbir şey kendiliğinden değiştirilmiyor; kart yalnız
    önerir, karar kullanıcının tıkıdır.
    """
    if not aktif or str(settings.yeni_donem_kapali or "") == aktif:
        return None
    onceki, eksik = _sonucsuz_dersler(con, ucon, student_id, aktif)
    donem_onerisi = None
    beyan = int(settings.donem or 0)
    referans = str(settings.donem_donemi or "") or (onceki or {}).get("term", "")
    a, r = _donem_sirasi(aktif), _donem_sirasi(referans)
    if beyan and a is not None and r is not None and a > r:
        donem_onerisi = {"simdi": beyan, "oneri": min(16, beyan + (a - r)),
                         "beyanDonemi": referans,
                         "beyanDonemiAdi": config.donem_adi(referans) or referans}
    if not eksik and not donem_onerisi:
        return None
    return {
        "term": aktif, "termLabel": config.donem_adi(aktif) or aktif,
        "onceki": ({"term": onceki["term"],
                    "label": config.donem_adi(onceki["term"]) or onceki["term"],
                    "courses": len(onceki["courses"])} if onceki else None),
        "eksik": eksik,
        "donem": donem_onerisi,
    }


def onceki_kayit(con: sqlite3.Connection, ucon: sqlite3.Connection,
                 student_id: int, aktif: str) -> dict | None:
    """★★ FAZ 253 — ÖNCEKİ DÖNEMİN KAYDEDİLEN PROGRAMI, SINAVLARIYLA.

    Bahar programı 4 Ocak'ta ilan ediliyor, güz finalleri 17 Ocak'a kadar
    sürüyor. Katalog bahara geçtiği gün öğrencinin sınav günleri, yerleri ve
    çalışma planı ekrandan kalkıyordu: hepsi yalnız aktif döneme bakıyordu.
    Şubeler yeni katalogda yok ama ders kodu ve CRN öğrencinin kendi
    kaydında; sınav CRN'ye bağlı. Ne zamana kadar gösterileceğine tarayıcı
    karar veriyor (`oncekiDersler`)."""
    o = S.onceki_program(ucon, student_id, aktif) if aktif else None
    if not o or TAKVIM.final_araligi(o["term"]) is None:
        return None
    sinav = FIN.by_crn(con, o["term"])
    oz = FIN.ozet(con, o["term"])
    yer = ",".join("?" * len(o["courses"]))
    bilgi = {r[0]: r[1:] for r in con.execute(
        f"SELECT code, name, credits, ects FROM course WHERE code IN ({yer})", o["courses"])}
    saat = {}                       # Faz 303: katalog erken değiştiyse son haftaların dersleri
    for crn, gun, bas, son, bina, derslik in con.execute(
            f"SELECT crn, day_of_week, start_min, end_min, building, room FROM ref_meeting"
            f" WHERE term=? AND crn IN ({yer}) ORDER BY day_of_week, start_min",
            (o["term"], *[crn for _, crn in o["picks"]])):
        saat.setdefault(crn, []).append({"day": gun, "start": bas, "end": son,
                                         "building": _building(bina), "room": _derslik(derslik), "campus": None})
    dersler = []
    for kod, crn in o["picks"]:
        ad, kredi, akts = bilgi.get(kod) or ("", 0, 0)
        dersler.append({"course": kod, "crn": crn, "name": ad or "",
                        "credits": float(kredi or 0), "ects": float(akts or 0),
                        "finals": sinav.get(crn, []), "meetings": saat.get(crn, [])})
    return {"term": o["term"], "label": config.donem_adi(o["term"]) or o["term"],
            "fetched": (oz or {}).get("fetched") or "", "picks": dersler}


def kayit_donemi(con: sqlite3.Connection, settings) -> str:
    """★ Faz 140 — kaydedilen programın (ve alternatiflerin) dönem anahtarı.
    "Bu dönem" ile AYNI kaynak: ikisi ayrışırsa Bahar'da Güz programı
    açılırdı."""
    return _aktif_donem(con, settings)


def _aktif_donem(con: sqlite3.Connection, settings) -> str:
    """Yol haritasının "bu dönem"i: ayardaki dönem, yoksa KATALOĞUN dönemi.

    ★ 24.09.2026 — statik sitede kimse `term` ayarı girmiyor; harita (ve ÇAP
    seçeneklerinin bitişi, senaryolar) bu yüzden sitede HİÇ görünmüyordu,
    yalnız yerel uygulamada. Şubelerin hepsi tek bir döneme aitse o dönem
    "bu dönem"dir — tahmin değil, katalogun kendisi. Birden çok dönem varsa
    ya da hiç yoksa boş: uydurmuyoruz.
    """
    term = str(settings.term or "")
    if len(term) == 6:
        return term
    try:
        # ★★ Faz 64 — önce şubelerin ÇEKİLDİĞİ gün: yayındaki katalogda şubeler
        # 20.09.2026'da çekilmiş ama örnek ayardan kalma `202610` (2025-2026
        # Güz) basılmıştı; site bir yıl geride başlıyordu. Basılı dönem yalnız
        # tarih bir geçiş ayına düşüyorsa kullanılıyor.
        cekim = con.execute("SELECT MAX(updated_at) FROM lesson").fetchone()[0]
        donemler = [str(r[0]) for r in con.execute(
            "SELECT DISTINCT term FROM lesson WHERE term IS NOT NULL AND term != ''")]
    except sqlite3.Error:
        return ""
    damga = donemler[0] if len(donemler) == 1 and len(donemler[0]) == 6 else ""
    return config.katalog_donemi(damga, cekim)            # Faz 303: erken ilan edilen dönem


def _yuvalar_ata(adaylar) -> list[int]:
    """Faz 81 — her adaya AYRI bir slot (eşleştirme); olmuyorsa birincil slot.
    `None` (plan dışı ders) için 0. Yol haritası bu dönem doldurulan yuvaları
    böyle öğreniyor: iki Functional-MT dersi iki ayrı yuvayı dolduruyor."""
    gercek = [(i, a) for i, a in enumerate(adaylar) if a is not None]
    atama = REC.yuva_ata([a for _, a in gercek]) or {}
    out = [0] * len(adaylar)
    for k, (i, a) in enumerate(gercek):
        out[i] = atama.get(k, a.slot_id)
    return out


def _yol_haritasi(con, ucon, student_id, settings, anadal_id, seconds, grades,
                  equivalences, donem, limit_credits, load_rule, taban, havuz,
                  acilis_programlari, yol_etkisi: bool = True,
                  plan_notlari: dict | None = None, olagan: float = 0.0) -> dict | None:
    """Faz 57 — mezuniyet yol haritası (`yolharitasi.kur`).

    "Bu dönem" ne sayılıyor: KAYDEDİLEN program varsa o (kayıt haftasında
    gerçekten alacağın şey), yoksa açılışta gösterilen kipin 1. önerisi.
    Hangisinin kullanıldığı haritanın üstünde YAZIYOR.

    ⚠️ Kredi sınırı KREDİ cinsinden olmalı: birim AKTS ise yönetmelik
    tavanına (MADDE 17) bakılıyor, o da yoksa harita KURULMUYOR — AKTS'yi
    krediye çevirmek uydurma olurdu.
    """
    term = _aktif_donem(con, settings)
    if not anadal_id or not term:
        return None
    sinir = limit_credits or (load_rule.maximum if load_rule else 0)
    if not sinir:
        return None
    ders = {c.course: c for c in havuz}
    kredi = {r[0]: r[1] for r in con.execute("SELECT code, credits FROM course")}
    kayitli = S.load_picks(ucon, student_id, kayit_donemi(con, settings)).get("picks") or []
    if kayitli:
        yuva = _yuvalar_ata([ders.get(p["course"]) for p in kayitli])
        bu = [{"course": p["course"],
               "credits": (ders[p["course"]].credits if p["course"] in ders
                           else float(kredi.get(p["course"]) or 0)),
               "slotId": yuva[k],
               "role": ders[p["course"]].role if p["course"] in ders else "PLAN_DISI"}
              for k, p in enumerate(kayitli)]
        kaynak = f"kaydedilen program ({len(bu)} ders)"
    elif acilis_programlari:
        secim = acilis_programlari[0].picks
        yuva = _yuvalar_ata([pk.candidate for pk in secim])
        bu = [{"course": pk.candidate.course, "credits": pk.candidate.credits,
               "slotId": yuva[k], "role": pk.candidate.role}
              for k, pk in enumerate(secim)]
        kaynak = f"açılıştaki ilk öneri ({len(bu)} ders)"
    else:
        bu, kaynak = [], "hiçbir ders (program boş)"
    planlar = [{"planId": anadal_id, "role": "ANADAL", "label": "anadal",
                "program": settings.anadal_program}]
    planlar += [{"planId": s["planId"], "role": s["role"], "label": s["label"],
                 "program": s["program"]} for s in seconds if s.get("planId")]
    # ★★ Faz 121 — PLANLAMA YÜKÜ. Gelecek dönemler yönetmelik sınırıyla değil,
    # öğrencinin kaydettiği yükle (sınırı aşmadan) kuruluyor. "Bu dönem"
    # yük aşımı (`overLoad`) yine yönetmelik sınırına göre.
    planlama, yuk_notu = REC.planlama_yuku(settings.yol_yuk, sinir, olagan)    # Faz 313

    # ★★ Faz 146 — kaydedilen boş dönemler (Erasmus/staj) haritaya giriyor.
    bos_kayitli = YH.bos_siralari(term, settings.bos_donemler)
    sabit_kayitli = YH.sabit_siralari(term, settings.yol_sabit)            # Faz 149
    degisim_kayitli = YH.degisim_siralari(term, settings.degisim_dersleri,  # Faz 169
                                          settings.bos_donemler)

    def kur(bu_donem, yaz=None):
        return YH.kur(con, plan_notlari or grades, planlar, term=term, donem=donem or 0,
                      max_load=planlama, yuk_notu=yuk_notu, bos=bos_kayitli,
                      sabit=sabit_kayitli, degisim=degisim_kayitli,
                      bu_donem=bu_donem, bu_donem_kaynagi=kaynak,
                      equivalences=equivalences, taban=taban, yaz=yaz,
                      mesgul=REC.busy_sections(settings.mesgul),          # Faz 82
                      oncelik=settings.yol_onceligi)                      # Faz 118

    def bitisler(h):
        return {p["role"]: (p["finish"] or {}).get("index") for p in h["programs"]}

    def kazanc_olc(once: dict, yeni: dict) -> list[dict]:
        out = []
        for p in yeni["programs"]:
            a, b = once.get(p["role"]), (p["finish"] or {}).get("index")
            if a is not None and b is not None and b < a:
                out.append({"role": p["role"], "label": p["label"],
                            "terms": a - b, "finish": p["finish"]})
        return out

    # ★★ FAZ 63 — TRANSKRİPT YOKKEN HARİTA YOK (gerçek katalogda ölçüldü).
    # 2+. yarıyılda olduğunu söyleyip geçtiğin dersleri girmediysen harita
    # planın TAMAMINI kalan sayıyordu: "13. yarıyılda bitersin, azami süreyi
    # aşıyorsun" — hakkında hiçbir şey bilmediğimiz kişiye yanlış ve korkutucu
    # bir cevap. İlerleme panelleri bunu Faz 26'da düzeltmişti ("İlerleme
    # bilinmiyor"); harita da aynı kuralı izliyor. 1. yarıyılda boş
    # transkript doğru — harita kuruluyor.
    if _transkript_eksik(donem, grades):
        return {"noTranscript": True, "donem": donem}
    try:
        sonuc = kur(bu)
        # ★ "BU DÖNEM ŞUNU ALIRSAN" — haritanın asıl işe yarayan cevabı.
        # Bu dönem aday havuzunda olup programda OLMAYAN, arkasından zincir
        # gelen dersler için harita yeniden kuruluyor ve bitiş dönemi
        # karşılaştırılıyor. Yalnız ölçülen kazanç yazılıyor; saat çakışması
        # ve yük sınırı burada ÇÖZÜLMÜYOR, ekranda söyleniyor.
        # ⚠️ En çok 5 aday: statik sitede her kurulum Pyodide'da çalışıyor.

        # ★★ Faz 185 — "BU DÖNEM ALIRSAN" VE YAZ OKULU HESAPLARI AYRI.
        # Ana harita bir kurulum; bu iki soru 18 kurulum daha (her aday ve
        # her yaz dersi için harita baştan). Telefonda, ÇAP+yandal ile
        # açılışın 15 sn'sinin çoğu buydu ve sonuç yalnız Yol haritası
        # görünümünde okunuyor. `yol_etkisi=False` (statik site) iken sonuç
        # boş dönüyor, `whatIfPending` işaretleniyor ve hesap `_etkiler`
        # olarak bırakılıyor: sunucu onu saklıyor, görünüm açılınca
        # `/api/yoletki` çağırıyor. Masaüstü sunucusu eskisi gibi hepsini
        # bir kerede kuruyor.
        def etkileri_kur() -> dict:
            cikti: dict = {}
            simdiki = bitisler(sonuc)
            yuk = sum(float(x["credits"] or 0) for x in bu)
            # ★ Faz 122 — zincir başının yanında haritada SAAT ÇAKIŞMASIYLA
            # ertelenen ders de aday (GEO 307E: zinciri yok ama GEO 227E ile aynı
            # saatte olduğu için bir yıl kayıyor, bitişi o belirliyor).
            saatle = {k for t in sonuc.get("terms", []) for k in t.get("timeDeferred") or ()}
            adaylar = [h for h in sonuc.get("heads", [])
                       if h["course"] in ders and ders[h["course"]].sections
                       and (h["chain"] >= 2 or h["course"] in saatle)][:5]
            etki = []
            for h in adaylar:
                c = ders[h["course"]]
                # Faz 81 — eklenen ders, bu dönemin dersleriyle çakışmayan yuvaya.
                yuva = _yuvalar_ata([ders.get(x["course"]) for x in bu] + [c])[-1]
                bas = {"course": c.course, "credits": c.credits,
                       "slotId": yuva, "role": c.role}
                yeni = kur([*bu, bas])
                kazanc = kazanc_olc(simdiki, yeni)
                if kazanc:
                    etki.append({"course": c.course, "name": c.name, "credits": c.credits,
                                 "role": c.role, "gains": kazanc,
                                 "overLoad": yuk + c.credits > float(sinir) + 1e-9,
                                 "_bas": bas, "_yeni": bitisler(yeni)})
            # ★★ Faz 58 — YÜK AŞILIYORSA HANGİ DERS ÇIKSIN. "Bir dersi çıkarman
            # gerekir" deyip bırakmak, kararı en zor yerinde kullanıcıya
            # bırakıyordu. Programdaki her ders tek tek çıkarılıp harita yeniden
            # kuruluyor; kazancı KORUYAN ve yükü sınıra indiren çıkarma öneriliyor.
            # Kazancı tam koruyan yoksa en az kaybettiren — kayıp YAZIYOR.
            # ⚠️ En çok 2 aday × programdaki ders sayısı kurulum (Pyodide).
            # ⚠️ ÇAP yarıyıl tabanını bu dönem BOZAN çıkarma önerilmiyor — yük
            # sınırını tutturmak için yönetmelik ihlali önermek olurdu.
            def cap_kredi(liste):
                return sum(float(y["credits"] or 0) for y in liste if y.get("role") == "CAP")
            for e in [x for x in etki if x["overLoad"]][:2]:
                fazla = yuk + e["credits"] - float(sinir)
                en_iyi = None
                for x in bu:
                    if float(x["credits"] or 0) + 1e-9 < fazla:
                        continue                    # tek başına yetmiyor
                    sonra = [y for y in bu if y is not x] + [e["_bas"]]
                    if taban and cap_kredi(sonra) + 1e-9 < taban.minimum <= cap_kredi(bu) + 1e-9:
                        continue
                    dene = bitisler(kur(sonra))
                    kayip = sum((dene.get(r) if dene.get(r) is not None else 99) - v
                                for r, v in e["_yeni"].items() if v is not None)
                    anahtar = (max(0, kayip), x["role"] == "ANADAL", x["course"])
                    if en_iyi is None or anahtar < en_iyi[0]:
                        en_iyi = (anahtar, x, max(0, kayip))
                if en_iyi:
                    _, x, kayip = en_iyi
                    ad = (ders[x["course"]].name if x["course"] in ders else
                          (con.execute("SELECT name FROM course WHERE code=?",
                                       (x["course"],)).fetchone() or [""])[0])
                    e["drop"] = {"course": x["course"], "name": ad, "lossTerms": kayip}
            # ★★ Faz 126 — SAAT TAKASI (kullanıcı 28.09.2026: "anadala öncelik
            # verince BLG 223E yerine GEO 307E'yi neden almıyor"). Kazanç, dersin
            # programa EKLENDİĞİ varsayımıyla ölçülüyordu; oysa GEO 307E'nin tek
            # şubesi programdaki BLG 223E ile aynı saatte — ikisi birlikte
            # alınamaz, "anadal 1 dönem erken" yarım bir cevaptı. Programda bütün
            # şubeleri adayla çakışan ders varsa takas da kuruluyor ve HER
            # programın net etkisi yazılıyor (kazanç da kayıp da).
            def zorunlu_cakisma(a, b) -> bool:
                sa = [x for x in a.sections if x.meetings]
                sb = [x for x in b.sections if x.meetings]
                return bool(sa and sb) and all(REC.section_conflict(x, y) for x in sa for y in sb)
            for e in etki:
                c = ders[e["course"]]
                rakip = [x for x in bu if x["course"] in ders
                         and zorunlu_cakisma(c, ders[x["course"]])]
                if not rakip:
                    continue
                sonra = [y for y in bu if y not in rakip] + [e["_bas"]]
                yeni = kur(sonra)
                etkiler = []
                for p in yeni["programs"]:
                    a, b = simdiki.get(p["role"]), (p["finish"] or {}).get("index")
                    etkiler.append({"role": p["role"], "label": p["label"],
                                    "terms": (a - b) if a is not None and b is not None else None,
                                    "finish": p["finish"]})
                # Çıkarma önerisiyle AYNI iki denetim: yük ve ÇAP yarıyıl tabanı.
                yeni_yuk = sum(float(y["credits"] or 0) for y in sonra)
                e["swap"] = {"replaces": [x["course"] for x in rakip], "effects": etkiler,
                             "overLoad": yeni_yuk > float(sinir) + 1e-9,
                             "floorBreak": bool(taban and cap_kredi(sonra) + 1e-9 < taban.minimum
                                                <= cap_kredi(bu) + 1e-9)}
            for e in etki:
                e.pop("_bas", None), e.pop("_yeni", None)
            cikti["takeNow"] = etki
            # ★★ Faz 58 — YAZ OKULU. Geçmişte yazın gerçekten açılmış (not
            # dağılımı, en az `YH.GECMIS_TABAN` öğrenci) ders ilk yazda alınırsa
            # bitiş değişiyor mu? Yalnız değişenler yazılıyor.
            yazlar = []
            for a in sonuc.get("summerCandidates", [])[:8]:
                yeni = kur(bu, yaz=a["course"])
                if not (yeni.get("summer") or {}).get("placed"):
                    continue
                kazanc = kazanc_olc(simdiki, yeni)
                if kazanc:
                    yazlar.append({"course": a["course"], "name": a["name"],
                                   "credits": a["credits"], "history": a["history"],
                                   "term": yeni["summer"]["label"], "gains": kazanc})
            cikti["summerGains"] = yazlar
            return cikti

        if yol_etkisi:
            sonuc.update(etkileri_kur())
        else:
            sonuc["takeNow"], sonuc["summerGains"] = [], []
            sonuc["whatIfPending"] = True

            def _etkiler() -> dict:
                from . import istek as IST
                try:
                    with IST.istek():
                        return etkileri_kur()
                except Exception as exc:                # noqa: BLE001
                    return {"takeNow": [], "summerGains": [],
                            "error": f"hesaplanamadı: {exc}"}
            sonuc["_etkiler"] = _etkiler
        # Faz 59 — azami öğrenim süresi (beyan edilmişse; doğrulanma durumuyla).
        az = POL.load_max_duration()
        sonuc["maxDuration"] = ({"semesters": az.semesters, "verified": az.verified,
                                 "source": az.source, "note": az.note} if az else None)
        # Faz 121 — arayüz planlama yükünü yönetmelik sınırından ayırıyor.
        sonuc["loadLimit"] = float(sinir)
        sonuc["emptyTerms"] = {"saved": list(settings.bos_donemler or []),     # Faz 146
                               "applied": bos_kayitli}
        sonuc["pins"] = {"saved": list(settings.yol_sabit or []),              # Faz 149
                         "applied": sabit_kayitli}
        sonuc["planLoad"] = {"saved": float(settings.yol_yuk or 0), "applied": planlama,
                             "clamped": bool(settings.yol_yuk
                                             and settings.yol_yuk > float(sinir) + 1e-9)}
        return sonuc
    except Exception as exc:                            # noqa: BLE001
        # Harita yardımcı bir görünüm: kurulamazsa sayfanın geri kalanı
        # açılmalı — ama sessiz değil, sebebi görünümde yazıyor.
        return {"error": f"{type(exc).__name__}: {exc}"}


def _transkript_eksik(donem, grades) -> bool:
    """Faz 63 — 2+. yarıyılda ama geçilmiş TEK ders yok: harita kurulmaz.

    Sayfadaki harita ve istek üzerine kurulanlar (ÇAP seçenekleri,
    senaryolar) AYNI kuralı buradan alıyor."""
    return (donem or 0) >= 2 and not any(R.passed(g) for g in (grades or {}).values())


def _harita_girdisi(con, ucon, student_id: int, settings, bu_donem, max_load) -> dict:
    """İstek üzerine kurulan haritaların (ÇAP seçenekleri, senaryolar) ORTAK
    girdisi ve doğrulaması — ikisi ayrışırsa aynı öğrenci için iki farklı
    harita çıkardı."""
    from .plans import anadal_plan
    anadal_id = anadal_plan(con, settings)
    term = _aktif_donem(con, settings)
    if not anadal_id or len(term) != 6:
        raise ValueError("anadal planı ya da dönem bilinmiyor")
    try:
        max_load = float(max_load)
    except (TypeError, ValueError):
        raise ValueError("kredi sınırı geçersiz") from None
    if not 1 <= max_load <= 60:
        raise ValueError("kredi sınırı geçersiz")
    grades = S.grades(ucon, student_id)
    if _transkript_eksik(int(settings.donem or 0), grades):
        raise ValueError("başarılan dersler girilmediği için bitiş tahmini yapılamıyor")

    def _slot(x):
        # ★★ Faz 79 — seçmeli dersin doldurduğu HAVUZ YUVASI. Eskiden 0'a
        # sabitti: sayfadaki harita yuvayı biliyordu (`_yol_haritasi`), istek
        # üzerine kurulanlar bilmiyordu → bu dönem alınan seçmelinin yuvası
        # BOŞ sayılıp ileri bir döneme bir ders daha konuyordu. Gerçek sitede
        # (ENDE, 3 seçmeli): kalma riskinin tabanı 2027-2028 Bahar, sayfadaki
        # harita 2027-2028 Güz — aynı program için iki bitiş.
        try:
            return max(0, int(x.get("slotId") or 0))
        except (TypeError, ValueError):
            return 0
    return {
        "anadal_id": anadal_id, "term": term, "max_load": max_load,
        "grades": REC.varsayilan_notlar(grades, _sonucsuz(                 # Faz 254
            varsayim_ozeti(con, ucon, student_id, settings, term))),
        "equivalences": R.load_equivalences(con, ucon=ucon),
        "donem": int(settings.donem or 0),
        "bu": [{"course": str(x.get("course") or ""), "credits": float(x.get("credits") or 0),
                "slotId": _slot(x), "role": str(x.get("role") or "")}
               for x in (bu_donem or [])[:20] if x.get("course")],
        "anadal": {"planId": anadal_id, "role": "ANADAL", "label": "anadal",
                   "program": settings.anadal_program},
    }


def _senaryo_planlari(con, settings, g: dict) -> tuple[list[dict], object]:
    """Senaryo haritalarının plan listesi ve ÇAP tabanı — `collect` ile AYNI
    kaynaktan (`resolve_seconds`, `cap_baslangic_yariyili`)."""
    from .plans import resolve_seconds
    ikinci = resolve_seconds(con, settings)
    cap = next((x for x in ikinci if x.get("kind") == "cap" and x.get("planId")), None)
    taban = POL.second_floor(settings.cap_baslangic_yariyili) if cap else None
    planlar = [g["anadal"]] + [{"planId": x["planId"], "role": x["role"], "label": x["label"],
                                "program": x["program"]} for x in ikinci if x.get("planId")]
    return planlar, taban


@_sube_onbellekli
def olasi_program(con: sqlite3.Connection, settings, kod: str, dersler) -> dict:
    """★★ Faz 158 — yol haritasındaki bir dönemin olası haftalık programı
    (`YH.olasi_program`). Şubeler, öğrencinin programlarına açık olanlar;
    meşgul saatler sayılıyor. Salt okunur."""
    term = _aktif_donem(con, settings)
    kod = str(kod or "")
    if not term or not re.fullmatch(r"\d{4}(10|20)", kod) or kod <= term:
        raise ValueError("dönem geçersiz")
    if not isinstance(dersler, list) or not 1 <= len(dersler) <= 15:
        raise ValueError("ders listesi geçersiz")
    from .plans import resolve_seconds
    izinli = {str(settings.anadal_program or "").upper()} | {
        str(x.get("program") or "").upper() for x in resolve_seconds(con, settings)}
    izinli.discard("")
    # ★ Faz 160 — saati bilinmeyen dersin yerine resmî, tek kaynaklı denki
    # (recommend.py'deki "denk ders açık" ile aynı ölçüt; dil korunuyor).
    from . import rules as R
    denkler: dict[str, list[str]] = {}
    for e in R.load_equivalences(con):
        if e.confidence == "official" and len(e.sources) == 1:
            for hedef, kaynaklar in R._dil_yazimlari(e):
                denkler.setdefault(hedef, []).append(kaynaklar[0][0])
    sonuc = YH.olasi_program(con, term, kod, [str(d).strip().upper() for d in dersler],
                             izinli, REC.busy_sections(settings.mesgul), denkler)
    sonuc["term"], sonuc["label"] = kod, config.donem_adi(kod) or kod
    sonuc["refLabel"] = config.donem_adi(sonuc["refTerm"]) if sonuc["refTerm"] else ""
    return sonuc


@_sube_onbellekli
def kalma_riski(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
                settings, bu_donem: list[dict], max_load) -> dict:
    """★★ Faz 75 — "Bu dersten kalırsam mezuniyetim ne kadar gecikir?"

    Öğrencinin dönem boyunca en çok sorduğu şeylerden biri; cevabı ancak
    haritayı yeniden kurarak ölçülebiliyor. Taban: bu dönemin programı
    (`bu_donem`) geçilmiş varsayılarak kurulan harita. Her ders için: o ders
    ÇIKARILARAK (kalınmış = hâlâ alınacak) yeniden kuruluyor; her programın
    bitiş yarıyılı tabanla karşılaştırılıyor. Önşart zinciri, açıldığı
    yarıyıl ve dönem kredi sınırı haritanın kendi kuralları — ayrı bir hesap
    yok. Salt okunur; hiçbir şey kaydedilmiyor.

    Bitişi bilinmeyen program (UOLP, yerleşemeyen ders) için gecikme `None`:
    "0 dönem" demek uydurma olurdu.
    """
    g = _harita_girdisi(con, ucon, student_id, settings, bu_donem, max_load)
    planlar, taban = _senaryo_planlari(con, settings, g)

    def kur(bu):
        return YH.kur(con, g["grades"], planlar, term=g["term"], donem=g["donem"],
                      max_load=g["max_load"], bu_donem=bu, bu_donem_kaynagi="senaryo",
                      equivalences=g["equivalences"], taban=taban,
                      bos=YH.bos_siralari(g["term"], settings.bos_donemler),   # Faz 146
                      sabit=YH.sabit_siralari(g["term"], settings.yol_sabit),  # Faz 149
                      degisim=YH.degisim_siralari(g["term"], settings.degisim_dersleri,
                                                  settings.bos_donemler),     # Faz 169
                      mesgul=REC.busy_sections(settings.mesgul),
                      oncelik=settings.yol_onceligi)                      # Faz 118

    def bitisler(h):
        return {p["role"]: p for p in h.get("programs") or []}

    taban_h = bitisler(kur(g["bu"]))
    dersler = []
    for x in g["bu"]:
        h = bitisler(kur([y for y in g["bu"] if y["course"] != x["course"]]))
        programlar = []
        for rol, b in taban_h.items():
            k = h.get(rol) or {}
            once, sonra = b.get("finishSemester"), k.get("finishSemester")
            programlar.append({
                "role": rol, "label": b.get("label") or rol, "program": b.get("program", ""),
                "finish": k.get("finish"), "finishSemester": sonra,
                "delay": (sonra - once) if once is not None and sonra is not None else None,
            })
        dersler.append({"course": x["course"], "credits": x["credits"], "programs": programlar})
    return {"base": [{"role": r, "label": b.get("label") or r, "program": b.get("program", ""),
                      "finish": b.get("finish"), "finishSemester": b.get("finishSemester")}
                     for r, b in taban_h.items()],
            "courses": dersler, "maxLoad": g["max_load"]}


@_sube_onbellekli
def yol_senaryosu(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
                  settings, bu_donem: list[dict], max_load, bos, zor=None,
                  yaz_donemleri=None, yaz_yuk=9.0) -> dict:
    """Faz 61 / 161 — yol haritası SENARYOSU: dönem yükü, boş dönemler, zor sınır ve planlı yaz okulu.

    "Çalışıyorum, dönemde en çok 18 kredi alabilirim", "3. dönem Erasmus'a
    gidiyorum", "2027 yaz okuluna gidersem ne zaman biterim" — hepsi haritayı
    YENİDEN kurarak ölçülüyor. Kaydedilmiyor (salt okunur `/api/yolharitasi`);
    arayüz sonucu bugünkü haritayla karşılaştırıyor.
    Programlar ve ÇAP tabanı `collect` ile AYNI kaynaktan (`resolve_seconds`,
    `cap_baslangic_yariyili`).
    """
    g = _harita_girdisi(con, ucon, student_id, settings, bu_donem, max_load)
    try:
        bos = sorted({int(x) for x in (bos or [])})
    except (TypeError, ValueError):
        raise ValueError("boş dönem geçersiz") from None
    if any(not 1 <= x <= YH.UFUK for x in bos) or len(bos) > 6:
        raise ValueError("boş dönem geçersiz")
    # ★ Faz 89 — dönem başına en çok N zor ders (1–5); yok/0 → sınır yok.
    try:
        zor = int(zor) if zor not in (None, "", 0, "0") else None
    except (TypeError, ValueError):
        raise ValueError("zor ders sınırı geçersiz") from None
    if zor is not None and not 1 <= zor <= 5:
        raise ValueError("zor ders sınırı geçersiz")
    # ★ Faz 161 — planlı yaz okulları (örn. ["202730"]) ve yaz kredi sınırı.
    yaz_kod = sorted({str(x).strip() for x in (yaz_donemleri or []) if str(x).strip()})
    if any(not (len(k) == 6 and k.isdigit() and k.endswith("30")) for k in yaz_kod) or len(yaz_kod) > 6:
        raise ValueError("yaz okulu dönemi geçersiz")
    try:
        yyuk = float(yaz_yuk) if yaz_yuk not in (None, "", 0, "0") else 9.0
    except (TypeError, ValueError):
        raise ValueError("yaz okulu kredi sınırı geçersiz") from None
    if not 1.0 <= yyuk <= 12.0:
        raise ValueError("yaz okulu kredi sınırı 1 ile 12 arasında olmalıdır")
    planlar, taban = _senaryo_planlari(con, settings, g)
    h = YH.kur(con, g["grades"], planlar, term=g["term"], donem=g["donem"],
               max_load=g["max_load"], bu_donem=g["bu"],
               bu_donem_kaynagi="senaryo", equivalences=g["equivalences"],
               taban=taban, bos=bos, mesgul=REC.busy_sections(settings.mesgul),
               zor_siniri=zor, oncelik=settings.yol_onceligi,             # Faz 118
               sabit=YH.sabit_siralari(g["term"], settings.yol_sabit),    # Faz 149
               degisim=YH.degisim_siralari(g["term"], settings.degisim_dersleri,
                                           None),                         # Faz 169
               yaz_donemleri=yaz_kod, yaz_yuk=yyuk)                       # Faz 161
    az = POL.load_max_duration()
    h["maxDuration"] = ({"semesters": az.semesters, "verified": az.verified,
                         "source": az.source, "note": az.note} if az else None)
    h["scenario"] = {"maxLoad": g["max_load"], "empty": bos, "hardMax": zor,
                     "plannedSummers": yaz_kod, "summerLoad": yyuk,
                     "loadBand": yuk_basamagi(g["max_load"])}             # Faz 119
    return h


def yuk_basamagi(kredi: float) -> dict | None:
    """★ Faz 119 — bu dönem yükü yönetmelikte hangi GNO ile alınabiliyor
    (MADDE 17/2 basamakları, `kurallar.toml` [[kredi_yuku]]).

    Senaryoya artık serbest değer giriliyor; mevcut sınırın ÜSTÜNDE bir yük
    ancak GNO şartıyla alınabilir ve arayüz bunu söylüyor. En yüksek
    basamağın da üstündeyse `aboveMax` — yönetmelik bu yükü hiç tanımıyor.
    Basamak beyan edilmemişse `None` (şart uydurulmuyor)."""
    bantlar, _ = POL.load_bands()
    if not bantlar:
        return None
    uyan = [b for b in bantlar if b.max_credits + 1e-9 >= kredi]
    if not uyan:
        en_ust = max(bantlar, key=lambda b: b.max_credits)
        return {"aboveMax": True, "max": en_ust.max_credits, "minGpa": None, "label": ""}
    b = min(uyan, key=lambda b: (b.min_gpa, b.max_credits))
    return {"aboveMax": False, "max": b.max_credits, "minGpa": b.min_gpa, "label": b.label}


@_sube_onbellekli
def cap_bitisleri(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
                  settings, plan_ids: list, bu_donem: list[dict],
                  max_load: float) -> dict:
    """Faz 59 — "Ya ÇAP'ı şu bölümde yapsaydım?" (fikirler Y.1).

    Başvuru penceresi her ÇAP programı için "sende sayılan ders" sayısını
    veriyordu; asıl soruyu — **ne zaman biterim** — cevaplamıyordu. Yol
    haritası motoru herhangi bir plan listesiyle çalışıyor: anadal + aday
    ÇAP planı birlikte kuruluyor.

    Varsayımlar (arayüz yazıyor): ÇAP'a **bir sonraki yarıyıl** başlanıyor
    (yarıyıl tabanı ona göre); bu dönem yol haritasındaki dersler alınıyor;
    başvurunun kabulü, kontenjan ve sıralama şartı bu hesapta YOK. Şu anki
    ÇAP/yandal plana girmiyor — soru "onun yerine bu olsaydı".

    ⚠️ Salt okunur ve istek üzerine (`/api/capbitis`): 60 programı sayfa
    açılırken kurmak statik sitede (Pyodide) saniyeler sürerdi.
    """
    g = _harita_girdisi(con, ucon, student_id, settings, bu_donem, max_load)
    term, max_load = g["term"], g["max_load"]
    grades, equivalences, donem, bu = g["grades"], g["equivalences"], g["donem"], g["bu"]
    taban = POL.second_floor(donem + 1) if donem else None
    anadal = g["anadal"]

    def kur(planlar):
        return YH.kur(con, grades, planlar, term=term, donem=donem, max_load=max_load,
                      bu_donem=bu, equivalences=equivalences, taban=taban,
                      bos=YH.bos_siralari(term, settings.bos_donemler),        # Faz 146
                      sabit=YH.sabit_siralari(term, settings.yol_sabit),       # Faz 149
                      degisim=YH.degisim_siralari(term, settings.degisim_dersleri,
                                                  settings.bos_donemler),     # Faz 169
                      mesgul=REC.busy_sections(settings.mesgul),
                      oncelik=settings.yol_onceligi)                      # Faz 118

    def bitis(h, rol):
        p = next((p for p in h["programs"] if p["role"] == rol), None)
        return p, ((p or {}).get("finish") or {}).get("index")

    _, yalniz = bitis(kur([anadal]), "ANADAL")
    sonuc = {}
    for pid in list(plan_ids or [])[:60]:
        try:
            pid = int(pid)
        except (TypeError, ValueError):
            continue
        row = con.execute("SELECT program_code FROM plan WHERE id=? AND plan_type='cap'",
                          (pid,)).fetchone()
        if not row:
            continue
        h = kur([anadal, {"planId": pid, "role": "CAP", "label": "ÇAP",
                          "program": row[0]}])
        cap, cap_i = bitis(h, "CAP")
        _, ana_i = bitis(h, "ANADAL")
        sonuc[str(pid)] = {
            "finish": cap["finish"] if cap else None,
            "finishSemester": cap.get("finishSemester") if cap else None,
            "remaining": cap["remaining"] if cap else 0,
            # ⚠️ Kalan KREDİ bilerek yok: başvuru penceresi onu göstermiyor
            # (22.08.2026 — havuz slotlarının kredisi programdan programa farklı).
            "unplaced": cap["unplaced"] if cap else 0,
            # ÇAP anadalı geciktiriyor mu — yalnız anadalla kurulan haritaya göre.
            "anadalDelay": (ana_i - yalniz if ana_i is not None and yalniz is not None
                            else None),
            "floorShort": sum(1 for t in h["terms"] if t.get("floorGap")),
            "unknownSeason": h["unknownSeason"],
        }
    return {"startTerm": donem + 1 if donem else None,
            "floor": taban.minimum if taban else None,
            "anadalAlone": yalniz, "results": sonuc}


def _plan_uyarisi(con, settings) -> str:
    """Beyan edilen anadal planı katalogda yoksa (inceleme A4)."""
    try:
        from .plans import plan_uyarisi
        return plan_uyarisi(con, settings)
    except Exception:                                          # noqa: BLE001
        return ""


def _bos_havuz_sebebi(con, anadal_id, allowed) -> str:
    """Aday ders SIFIRSA gerçek sebebi bul (ilk kullanıcı incelemesi A5).

    ★★ Eskiden tek bir cümle vardı: *"ders programı henüz yayınlanmamış
    olabilir (make refresh)"*. Ölçülen gerçek sebep bambaşkaydı:
    `program_codes` örnek dosyadaki yer tutucuda (`XXX`, `YYY`) kalmıştı ve
    hiçbir şube o kodlara açık olmadığı için HER ŞEY eleniyordu. Kullanıcı
    `make refresh` çalıştırıp saatini harcıyor, sonuç değişmiyordu.

    ⚠️ Sebep UYDURULMUYOR: hangi durumu ölçtüysek onu söylüyoruz, ölçemediysek
    "sebep bulunamadı" diyoruz.
    """
    try:
        toplam_sube = con.execute("SELECT COUNT(*) FROM lesson").fetchone()[0]
    except sqlite3.Error:
        return ""
    if not toplam_sube:
        return ("Katalogda açık şube bulunmamaktadır; ders programı henüz "
                "yayımlanmamış olabilir (make refresh).")
    if not anadal_id:
        return "Anadal planı bulunamadı. Lütfen bölüm seçiminizi kontrol edin."
    kodlar = {str(c).upper() for c in (allowed or []) if str(c).strip()}
    if not kodlar:
        return ""
    # Bu program kodlarına açık KAÇ şube var?
    isaret = ",".join("?" * len(kodlar))
    acik = con.execute(
        f"""SELECT COUNT(DISTINCT crn) FROM lesson_allowed_program
             WHERE upper(program_code) IN ({isaret})""", sorted(kodlar)).fetchone()[0]
    if acik:
        return ""
    return (f"{toplam_sube} şubenin hiçbiri şu program kodlarına açık değildir: "
            + ", ".join(sorted(kodlar))
            + ". Program penceresindeki “Gelişmiş → Kayıt yapılabilen program "
              "kodları” alanı boşaltıldığında kodlar seçilen bölümlerden türetilir.")


def _program_sekli(sched) -> dict:
    """Bir programın karşılaştırılabilir "şekli" (Faz 27).

    "Öneri 1 / 2 / 3" arasında geçiş vardı ama farkı görmek için ızgarayı
    iki kez ezberlemek gerekiyordu. Karşılaştırma ekranının ihtiyacı olan
    şey ders listesi değil, ŞEKİL: hangi günler dolu, en erken saat, kaç
    boş gün, kaç çevrimiçi.
    """
    gunler: dict[int, list[tuple[int, int]]] = {}
    online = 0
    for p in sched.picks:
        if p.section.online:
            online += 1
        for m in p.section.meetings:
            gunler.setdefault(m.day, []).append((m.start, m.end))
    # ⚠️ Saati ilan edilmemiş ders hiçbir güne düşmüyor; "boş gün" sayısı
    # onu boşluk sanmasın diye ayrıca raporlanıyor.
    saatsiz = sum(1 for p in sched.picks if not p.section.meetings)
    ilk = min((s for gun in gunler.values() for s, _ in gun), default=None)
    son = max((e for gun in gunler.values() for _, e in gun), default=None)
    return {
        "days": sorted(gunler),
        "freeDays": [g for g in range(1, 6) if g not in gunler],
        "earliest": ilk, "latest": son,
        "online": online, "timeless": saatsiz,
        # Günlük "boşluk" (ders arası bekleme) toplamı — dakika.
        "gaps": sum(
            max(0, b - a)
            for gun in gunler.values()
            for (_, a), (b, _) in zip(sorted(gun), sorted(gun)[1:], strict=False)),
    }


def _veri_yasi(con: sqlite3.Connection) -> dict | None:
    """Şube/kontenjan verisi ne zaman tazelendi.

    ★ Sayfanın üretildiği an (`generatedAt`) ile verinin tazelendiği an
    AYRI şeyler ve günlerce ayrışabiliyor: bugün açılan bir sayfa üç gün
    önceki kontenjanı gösterir. Tek tarih yazmak, eski sayıyı bugünkü gibi
    gösteriyordu.

    ⚠️ Damga yoksa `None` — "bugün" varsaymıyoruz. Bilmemek, taze sanmaktan
    iyidir.
    """
    try:
        ham = con.execute("SELECT MAX(updated_at) FROM lesson").fetchone()[0]
    except sqlite3.Error:
        return None
    if not ham:
        return None
    import datetime as _dt

    try:
        t = _dt.datetime.fromisoformat(str(ham))
    except ValueError:
        return {"raw": str(ham), "days": None, "stale": None}
    if t.tzinfo:
        # ★ Faz 186 — damga UTC; ekranda Türkiye saati (UTC+3, yaz saati
        # yok). Tarayıcıdaki Python'un saat dilimi UTC: canlı kontenjan
        # alındığında şerit "08:53", yanındaki not "11:53" diyordu.
        tr = _dt.timezone(_dt.timedelta(hours=3))
        t = t.astimezone(tr)
        simdi = _dt.datetime.now(tr)
    else:
        simdi = _dt.datetime.now()
    gun = (simdi - t).total_seconds() / 86400
    # ⚠️ "bugün / dün" TAKVİM GÜNÜ demek, "24 saat" değil. Dün 12:50'de
    # tazelenen veri 13 saat sonra hâlâ "bugün" görünüyordu.
    takvim = (simdi.date() - t.date()).days
    return {
        "raw": t.strftime("%d.%m.%Y %H:%M"),
        "days": round(gun, 1),
        "calendarDays": takvim,
        # 2 gün: kayıt haftasında kontenjan bundan çok daha hızlı değişiyor.
        "stale": gun > 2,
    }


def _kaynak_durumu(con: sqlite3.Connection) -> list[dict]:
    """★★ Faz 148 — son tazelemede alınamayan kaynaklar (denetim I8). Hata
    METNİ gönderilmiyor: yerel yol ya da sunucu ayrıntısı taşıyabilir; ayrıntı
    `make refresh`in adım raporunda."""
    from . import db as _db
    out = []
    for k in _db.kaynak_durumu(con):
        out.append({"key": k["key"], "label": k["label"], "status": k["status"],
                    "lastOk": tarih_gun(k["lastOk"]), "lastTry": tarih_gun(k["lastTry"])})
    return out


def tarih_gun(ham) -> str | None:
    """'2026-10-05T22:57:03+00:00' → '05.10.2026'."""
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(ham or ""))
    return f"{m[3]}.{m[2]}.{m[1]}" if m else None


_HOCA_YOK = {"", "-", "--", "---", "tba", "tbd", "belirsiz"}


def _hoca(ad: str | None) -> str:
    """İlan edilmemiş öğretim üyesi BOŞ döner, "-" değil.

    OBS ilan edilmemiş hocayı `-` yazıyor: 3417 şubenin 887'si böyle.
    Onu ad diye basmak "hocası tire" demek olurdu; arayüz boş gelen satırı
    hiç yazmıyor, böylece bilinmeyen bilinmeyen kalıyor.
    """
    temiz = (ad or "").strip()
    return "" if temiz.lower() in _HOCA_YOK else temiz


# OBS'nin "yer bildirilmedi" için kullandığı değerler.
_BINA_YOK = {"", "-", "--", "undeclared", "tba", "tbd"}


def _building(code: str | None) -> str:
    """İlan edilmemiş yer BOŞ döner — "belirsiz" DEĞİL (inceleme C3).

    ★ Eski hâli `undeclared`'ı "belirsiz" diye yazıyordu ve ızgarada bina
    kodunun durduğu yerde duruyordu: okuyan kişi bunu bir BİNA ADI sanıyordu.
    Ölçüldü: 3630 buluşmanın 1542'si (%42) böyle — yani ızgaranın neredeyse
    yarısı uydurma bir yer adı taşıyordu.

    ⚠️ `_hoca` ile aynı ilke: bilinmeyen bilinmeyen kalıyor. Arayüz boş
    gelen yerde "yer bildirilmemiş" yazıyor, bina kodu yazmıyor.
    """
    temiz = (code or "").strip()
    return "" if temiz.lower() in _BINA_YOK else temiz


def _derslik(room: str | None) -> str:
    """Faz 93 — derslik; ilan edilmemişse ("--") BOŞ. `_building` ile aynı
    ilke: "--" bir sınıf adı değil, boş gelen yeri arayüz söylüyor."""
    temiz = (room or "").strip()
    return "" if temiz.lower() in _BINA_YOK else temiz


def _bina_adlari(con: sqlite3.Connection) -> dict:
    """`{'TMB': 'Temel Bilimler Binası', …}` — kod tek başına bir yer değil."""
    try:
        return {r[0]: r[1] for r in con.execute(
            "SELECT code, name FROM building WHERE name IS NOT NULL AND name<>''")
            if r[0] and r[1] and r[1].strip().upper() != r[0].strip().upper()}
    except sqlite3.Error:
        return {}


def _modes(hepsi: dict, donemlik: dict) -> list[dict]:
    """Kip sırası. İLK sıradaki kip açılışta gösterilir.

    ★ Kullanıcı isteği 22.08.2026: varsayılan "N. dönem + alttan" olsun.
    Kayıt haftasında bakılan şey bu; "tüm adaylar" bir keşif kipi, başlangıç
    noktası değil.

    ⚠️ Ama BOŞ kipe düşürmüyoruz. Dönemlik havuz çakışmasız bir program
    üretemediyse (alttan çok ders, arz yok, saatler çakışıyor) kullanıcı
    açılışta bomboş bir ızgara görür ve bunu "araç bozuk" diye okur.
    O durumda 'Tüm adaylar' önde kalıyor — dolu bir ekran, doğru ama boş bir
    varsayılandan iyidir.
    """
    return [donemlik, hepsi] if donemlik.get("schedules") else [hepsi, donemlik]


def _term_note(cands: list[REC.Candidate], donem: int, second_label: str) -> str:
    """Kip başlığının altındaki açıklama — kaç ders nereden geliyor.

    Sayıyı dökmezsek '76 aday' ile '78 aday' arasındaki farkın ne olduğu
    anlaşılmıyor ve kip işe yaramıyor gibi duruyor."""
    now = sum(1 for c in cands if c.term_no == donem)
    below = sum(1 for c in cands if c.term_no is not None and c.term_no < donem)
    free = sum(1 for c in cands if c.term_no is None)
    parts = [f"{now} dönemlik ({donem}. dönem)"]
    # ★ Faz 84 — 1. dönemde "alttan" diye bir şey yok: gerçek sitede
    # "0 alttan (1–0. dönem)" yazıyordu.
    if donem > 1:
        parts.append(f"{below} alttan (1–{donem - 1}. dönem)")
    if free:
        parts.append(f"{free} {second_label or 'ikinci program'} (planda dönem bilgisi yok; tüm dersler dahil)")
    return " · ".join(parts)


def _gomulu_json(data: dict) -> str:
    """JSON'u `<script>` içine GÜVENLE gömer (penetrasyon testi 27.08.2026).

    ★★ AÇIK — DOĞRULANMIŞ, TARAYICIDA ÇALIŞAN XSS. `json.dumps` `</script>`
    dizisini kaçırmıyor: `/` olduğu gibi kalıyor. Sayfa DATA'yı doğrudan
    `<script>const DATA = …;</script>` içine gömdüğü için, kullanıcının
    yazdığı serbest metin (meşgul saat etiketi, denklik notu) `</script>`
    taşırsa tarayıcı script'i ERKEN KAPATIYOR ve kalanı HTML olarak
    işliyor. Kanıt: `mesgul` etiketine `</script><script>…</script>` konup
    sayfa açıldığında enjekte script gerçekten çalıştı ve `document.domain`
    okudu.

    Tehdit yüzeyi bugün dar (yerelde çoğunlukla kişi kendine; paylaşım
    bağlantısı yalnız rakam kabul ediyor) ama:
      · `settings.toml` paylaşılabilir/içe aktarılabilir bir dosya,
      · yarın serbest metin taşıyan bir içe aktarma eklense anında sömürülür,
      · ve gömülü JSON'dan script kaçışı, tek başına kapatılması gereken bir
        kusur — "şu an ulaşılmıyor" bir savunma değil.

    Kaçış: `<`, `>`, `&`, U+2028, U+2029 → `\\uXXXX`. Bu karakterler JSON'da
    YALNIZ string değerlerinin İÇİNDE geçebilir (yapısal sözdiziminde asla),
    o yüzden `\\u` kaçışı çözümlenen değeri DEĞİŞTİRMİYOR — `JSON.parse`
    aynı nesneyi veriyor. Standart ve kayıpsız.
    """
    ham = json.dumps(data, ensure_ascii=False)
    return (ham.replace("<", "\\u003c").replace(">", "\\u003e")
            .replace("&", "\\u0026")
            .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def render(data: dict, *, deferred: bool = False,
           fontlar_sonda: bool = False) -> str:
    """Tek dosyalık arayüz.

    `deferred=True` → veriyi SONRA yükleyen bir kabuk üretir. Statik site
    (GitHub Pages) için: sayfa açılır, Pyodide yüklenir, motor tarayıcıda
    çalışır, sonuç `window.__ITUCAP_APPLY__(data)` ile içeri verilir.

    `fontlar_sonda=True` → gömülü yazı tipleri `<head>` yerine sayfanın
    SONUNA konuyor. ★★ Faz 52 ölçümü: statik sitede yükleme ekranından ÖNCE
    571 KB iniyordu ve bunun **486 KB'ı yazı tipiydi**; ~200 KB/s'lik bir
    bağlantıda ziyaretçi **3 saniye bembeyaz** sayfaya bakıyordu. Yazı
    tipleri sona alınınca yükleyiciden önce yalnız ~86 KB kalıyor. Bedeli:
    yükleyici ilk anda sistem yazı tipiyle çiziliyor (`font-display:swap`),
    yazı tipi gelince değişiyor. Uygulamanın kendisi saniyeler sonra
    çizildiği için onu hiç etkilemiyor.
    ★ Faz 271: sitede yazı tipleri gömülü de değil, `fonts/` altında ayrı dosya
    (bkz. `_font_yuzleri`): tarayıcı yalnız SEÇİLİ temanın yüzlerini indiriyor.
    ⚠️ Yalnız statik site için: `make app` ve `make ui` yerelden açılıyor,
    orada bekleme yok ve sıra değişmiyor.

    ★ Şablon kopyalanmıyor — aynı CSS ve aynı JS. İki sürüm çıkarsaydı
    tasarım düzeltmesi birinde yapılır, öbüründe unutulurdu.
    """
    html = _TEMPLATE.replace("__DATA__", _gomulu_json(data))
    # ★ Faz 56 — palet ve ölçekler tek kaynaktan (`tasarim.py`).
    html = (html.replace("__JETONLAR__", TASARIM.css_jetonlari())
            .replace("__TASARIM_JETONLARI__", TASARIM.css_tasarimlar())
            .replace("__JETONLAR_KAGIT__", TASARIM.css_kagit()))
    if fontlar_sonda:
        html = html.replace(
            "__FONTLAR__", "/* yazı tipleri sayfanın sonunda (Faz 52) */")
        # ⚠️ SON `</body>`: şablonun ortasında (bir JS dizgesinde, bir
        # yorumda) aynı dizge geçerse ilkini değiştirmek yazı tiplerini
        # oraya gömerdi. Bugün tek tane var; yarın olmayabilir.
        bas, _, son = html.rpartition("</body>")
        html = (bas + f'<style id="gomuluFontlar">\n{_font_yuzleri(ayri=True)}\n</style>\n'
                + "</body>" + son)
    else:
        html = html.replace("__FONTLAR__", _font_yuzleri())
    # ★ Ad TEK KAYNAKTAN. Şablona üç ayrı yere elle yazılsaydı biri değişip
    # öbürü kalırdı; `acilim_html` de vurguyu kısaltmadan türetiyor.
    # ★ Faz 162 — sözlük ÖNCE gömülüyor: içindeki `__AD_*__` yer tutucuları
    # (kılavuz cümlesi, danışman özeti) da adla değişsin.
    ak_takvim, kayit_takvimi = TAKVIM.yukle()
    html = (html.replace("__CEVIRI__", _gomulu_json(CEVIRI.paket()))
                .replace("__AKADEMIK_TAKVIM__", _gomulu_json(ak_takvim))
                .replace("__KAYIT_TAKVIMI__", _gomulu_json(kayit_takvimi))
                .replace("__DIGER_TAKVIM__", _gomulu_json(TAKVIM.diger_tarihler())))
    for anahtar, deger in (("__AD_TAM__", AD_TAM), ("__AD_KURUM__", AD_KURUM),
                           ("__AD_KISA__", AD_KISA),
                           ("__AD_ACILIM_DUZ__", AD_ACILIM),
                           ("__AD_ASCII__", ad_ascii()),
                           ("__AD_ACILIM__", acilim_html()),
                           ("__TEMA_GUNDUZ__", tema_renkleri()["gunduz"]),
                           ("__TEMA_GECE__", tema_renkleri()["gece"]),
                           ("__TASARIMLAR__", json.dumps(TASARIM.tasarim_ozeti(), ensure_ascii=False)),
                           ("__TASARIM_ADLARI__", "|".join(TASARIM.TASARIMLAR)),
                           ("__TASARIM_VARSAYILAN__", TASARIM.TASARIM_VARSAYILAN),
                           ("__SIMGE_BLOK__", json.dumps(SIMGE_SEKILLER)),
                           ("__SIMGE_RENK__", json.dumps(simge_renkleri())),
                           ("__SIMGE_ZEMIN__", simge_renkleri()["zemin"]),
                           ("__SIMGE_SVG__", "".join(map(simge_svg_inline, SIMGE.ADLAR))),
                           ("__DERS_AILELERI__", json.dumps(
                               {k: {"ad": ad, "n": len(t)} for k, (ad, t)
                                in TASARIM.DERS_AILELERI.items()}, ensure_ascii=False)),
                           ("__DERS_AILE_VARSAYILAN__", json.dumps(TASARIM.DERS_AILE_VARSAYILAN))):
        html = html.replace(anahtar, deger)
    if deferred:
        html = html.replace("\nboot();\n", "\nwindow.__ITUCAP_APPLY__ = applyState;\n")
    return html


# ★★ FAZ 43 — YAZI TİPLERİ ARTIK GOOGLE'DAN GELMİYOR.
#
# Ölçüm (17.09.2026, tarayıcıda): sayfa her açılışta `fonts.googleapis.com`a
# **1 istek** atıyordu. Oysa README şunu söylüyor: *"Pyodide bile CDN'den değil
# siteden geliyor — açılışta üçüncü bir tarafa haber verilmiyor."* İki cümle
# aynı anda doğru olamaz: Google Fonts isteği ziyaretçinin IP'sini ve
# tarayıcı imzasını üçüncü bir tarafa veriyordu. Pyodide için verilen karar
# neyse (pakete al), yazı tipi için de o.
#
# Dosyalar `src/itucap/fonts/` altında, SIL OFL 1.1 ile (lisans metinleri
# yanlarında). Chivo dosyaları Latin + Latin Genişletilmiş-A (Türkçe) alt
# kümesi; IBM Plex dosyaları IBM'in dağıttığı hâliyle **değiştirilmedi** —
# "Plex" OFL'de ayrılmış bir yazı tipi adı, alt kümeye indirmek onu
# "Modified Version" yapardı.
#
# ⚠️ NEDEN GÖMÜLÜ (base64), ayrı dosya değil: aracın üç çıktısı var —
# `make app` (sunucu), `make ui` (çift tıklanan TEK dosya), `make site`.
# Ayrı dosya `make ui`'yi bozardı; sunucuya da statik dosya yolu eklemek
# gerekirdi. Tek mekanizma, üç çıktıda aynı davranış. Bedeli ölçüldü:
# 355 KB woff2 → 473 KB base64. Sitenin toplam yükünün yanında (Pyodide ~10
# MB) küçük.
#
# ★ Faz 271 — sitede artık AYRI dosya (yukarıdaki gerekçe yerel çıktılar için
# geçerli; site zaten bir klasör).
#
# ⚠️ Dosyalar İMPORT ANINDA değil, RENDER SIRASINDA okunuyor. `ui` modülü
# Pyodide paketine giriyor (`site_kur.ENGINE`) ama `fonts/` girmiyor —
# import anında okusaydık site açılmazdı (Faz 38'de `sources/` yüzünden tam
# olarak bu oldu). Dosya yoksa sistem yazı tipine düşüyor; Google'a
# DÜŞMÜYOR. Gerçekten gömüldüğünü test kontrol ediyor.
_LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2190-2199,U+2212"
_LATIN_EK = "U+0100-0130,U+0132-0151,U+0154-02AF"
_FONT_YUZLERI = (
    # (dosya, aile, ağırlık, harf aralığı) — Faz 133: iki DEĞİŞKEN yüz; ağırlık bir ARALIK.
    # Faz 271: temaların yüzleri. Dördüncü alan `unicode-range`: latin-ext
    # dosyası (ğ, ş, İ…) ayrı; sayfada o harf yoksa inmiyor.
    ("Geist-Variable.woff2", "Geist", "100 900", ""),
    ("GeistMono-Variable.woff2", "Geist Mono", "100 900", ""),
    ("Gabarito-latin.woff2", "Gabarito", "400 900", _LATIN),
    ("Gabarito-latin-ext.woff2", "Gabarito", "400 900", _LATIN_EK),
    ("Figtree-latin.woff2", "Figtree", "300 900", _LATIN),
    ("Figtree-latin-ext.woff2", "Figtree", "300 900", _LATIN_EK),
    # Overpass'ta "·" (U+00B7) çift aralığı iki yanındaki boşluğu yutuyor:
    # o harf sistem yazı tipinden geliyor.
    ("Overpass-latin.woff2", "Overpass", "100 900", _LATIN.replace("U+0000-00FF", "U+0000-00B6,U+00B8-00FF")),
    ("Overpass-latin-ext.woff2", "Overpass", "100 900", _LATIN_EK),
    # Okul el yazısı; "TR" sürümü yok, PL bütün Türkçe harfleri taşıyor.
    ("PlaywritePL.woff2", "Playwrite PL", "100 400", ""),
    # ★ Faz 276 — kod, CRN, derslik ve saat eş aralıklı. Arı'da Red Hat Mono
    # (Figtree ile aynı geometri, çizgili sıfır), Hat'ta Overpass'ın kendi eşi.
    ("RedHatMono-latin.woff2", "Red Hat Mono", "300 700", _LATIN),
    ("RedHatMono-latin-ext.woff2", "Red Hat Mono", "300 700", _LATIN_EK),
    ("OverpassMono-latin.woff2", "Overpass Mono", "300 700", _LATIN),
    ("OverpassMono-latin-ext.woff2", "Overpass Mono", "300 700", _LATIN_EK),
    # Faz 282 — Teknik teması.
    ("Archivo-latin.woff2", "Archivo", "100 900", _LATIN),
    ("Archivo-latin-ext.woff2", "Archivo", "100 900", _LATIN_EK),
    ("JetBrainsMono-latin.woff2", "JetBrains Mono", "100 800", _LATIN),
    ("JetBrainsMono-latin-ext.woff2", "JetBrains Mono", "100 800", _LATIN_EK),
)


def font_dizini() -> Path:
    return Path(__file__).resolve().parent / "fonts"


def _font_yuzleri(ayri: bool = False) -> str:
    """`@font-face` blokları. Dosya yoksa BOŞ döner (sistem yazı tipi).

    `ayri=False` → dosyalar base64 gömülü: `make app` ve `make ui` tek dosya.
    ★ `ayri=True` (site, Faz 271) → `fonts/<dosya>` adresi. Dört temanın yüzleri
    gömülseydi herkes hepsini indirirdi; adres olunca tarayıcı yalnız sayfada
    KULLANILAN yüzü istiyor. Dosyaları siteye `site_kur.build` koyuyor."""
    import base64

    kok = font_dizini()
    parcalar = []
    for dosya, aile, agirlik, aralik in _FONT_YUZLERI:
        yol = kok / dosya
        try:
            ham = yol.read_bytes()
        except OSError:
            continue
        kaynak = (f"fonts/{dosya}" if ayri else
                  "data:font/woff2;base64," + base64.b64encode(ham).decode("ascii"))
        parcalar.append(
            f"@font-face{{font-family:\"{aile}\";font-style:normal;"
            f"font-weight:{agirlik};font-display:swap;"
            + (f"unicode-range:{aralik};" if aralik else "")
            + f"src:url({kaynak}) format(\"woff2\")}}")
    if not parcalar:
        return ("/* ⚠️ Yazı tipi dosyaları bulunamadı — sistem yazı tipine\n"
                "   düşülüyor. Google Fonts'a DÜŞÜLMÜYOR (gizlilik). */")
    return "\n".join(parcalar)


def write(data: dict, dest: Path | None = None) -> Path:
    dest = dest or config.DATA_DIR / "itucap.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(render(data), encoding="utf-8")
    return dest


# ★★ FAZ 187 — ARAYÜZ DOSYALARI. Sayfanın CSS'i ve JS'i 22 bin satırlık bu
# dosyanın içinde bir Python dizgesiydi: editör renklendirmesi, JS/CSS
# denetçileri ve okunur bir fark yoktu. Artık `arayuz/stil.css` ve
# `arayuz/uygulama.js` gerçek dosyalar; `_TEMPLATE` yer tutucularıyla
# (`__STIL_CSS__`, `__UYGULAMA_JS__`) kalıyor ve modül yüklenirken
# dolduruluyor. Üretilen HTML BAYTI BAYTINA eskisiyle aynı.
ARAYUZ_DIZINI = Path(__file__).with_name("arayuz")
# ★ Faz 200 — JS de 16 bin satırlık tek dosyaydı: `arayuz/js/NN-konu.js`
# parçalarına bölündü (`tools/js_bol.py`). Sayfada yine TEK `<script>`:
# parçalar adlarının sırasıyla birleşiyor, işlevler genel kapsamda kalıyor.
JS_DIZINI = ARAYUZ_DIZINI / "js"


def js_parcalari() -> list[Path]:
    return sorted(JS_DIZINI.glob("*.js"))


def uygulama_js() -> str:
    """Sayfanın bütün JS'i (parçalar sırayla). Bölünmemiş eski bir dalda
    `arayuz/uygulama.js` de okunur (birleştirmeden sonra `js_bol.py` dağıtır)."""
    metin = "".join(p.read_text(encoding="utf-8") for p in js_parcalari())
    tek = ARAYUZ_DIZINI / "uygulama.js"
    return metin + (tek.read_text(encoding="utf-8") if tek.is_file() else "")


# ★ Faz 271 — temaların CSS'i: `arayuz/tema/ortak.css` (üç yeni temanın ortak
# kuralları), ardından tema başına bir dosya. Sıra önemli: ortak ÖNCE.
TEMA_DIZINI = ARAYUZ_DIZINI / "tema"


def tema_css() -> str:
    dosyalar = [TEMA_DIZINI / "ortak.css"] + [
        TEMA_DIZINI / f"{ad}.css" for ad in TASARIM.TASARIMLAR if ad != "klasik"]
    return "".join(p.read_text(encoding="utf-8") for p in dosyalar)


def _arayuz_metni(ad: str) -> str:
    return (uygulama_js() if ad == "uygulama.js" else tema_css() if ad == "tema.css"
            else (ARAYUZ_DIZINI / ad).read_text(encoding="utf-8"))


_ARAYUZ_YERLERI = (("__STIL_CSS__", "stil.css"), ("__TEMA_CSS__", "tema.css"),
                   ("__UYGULAMA_JS__", "uygulama.js"))


def kaynak() -> str:
    """Arayüzün TAM kaynağı: `ui.py` + CSS + JS, eski tek dosya düzeninde.

    Testler ve ölçüm araçları sayfanın kaynağını tek metin olarak okuyor
    (bir işlevin `</script>`ten önce, bir kuralın katmanda olması gibi
    sıralama denetimleri dahil). Bu, bölünmeden önceki `ui.py` metninin
    aynısı."""
    metin = Path(__file__).read_text(encoding="utf-8")
    bas = metin.index('\n_TEMPLATE = r"' + '""')     # yer tutucular şablonda
    govde = metin[bas:]
    for yer, ad in _ARAYUZ_YERLERI:
        govde = govde.replace(yer, _arayuz_metni(ad), 1)
    return metin[:bas] + govde


_TEMPLATE = r"""<!doctype html>
<html lang="tr" data-tasarim="__TASARIM_VARSAYILAN__">
<head>
<meta charset="utf-8">
<!-- Faz 130: viewport-fit=cover — ana ekrandan açılınca (iPhone) alt çubuk
     ev göstergesinin altına girmesin diye güvenli bölge payı CSS'te. -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="__TEMA_GUNDUZ__" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="__TEMA_GECE__" media="(prefers-color-scheme: dark)">
<meta name="application-name" content="__AD_TAM__">
<meta name="description" content="İTÜ öğrencileri için çakışmasız haftalık ders programı ve mezuniyet yol haritası aracı (anadal, ÇAP ve yandal destekli).">
<meta property="og:type" content="website">
<meta property="og:title" content="__AD_TAM__ — __AD_ACILIM_DUZ__">
<meta property="og:description" content="İTÜ öğrencileri için çakışmasız haftalık ders programı ve mezuniyet yol haritası aracı (anadal, ÇAP ve yandal destekli).">
<meta property="og:image" content="icon-512.png">
<meta name="twitter:card" content="summary">
<meta name="apple-mobile-web-app-title" content="__AD_KISA__">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<title>__AD_TAM__ — __AD_ACILIM_DUZ__</title>
<!-- ★ Kayıtlı tema BOYAMADAN ÖNCE uygulanıyor: yoksa sayfa önce sistem
     temasında çizilip sonra kullanıcının seçtiğine atlıyordu (yükleme
     ekranında bile). try/catch — localStorage bazı bağlamlarda kapalı. -->
<!-- Faz 271: renk düzeni (açık/koyu) `data-theme`, tema `data-tasarim`. -->
<script>try{var k=document.documentElement,t=localStorage.getItem("itucap.tema"),g=localStorage.getItem("itucap.tasarim");if(t==="dark"||t==="light")k.setAttribute("data-theme",t);if(/^(__TASARIM_ADLARI__)$/.test(g))k.setAttribute("data-tasarim",g);}catch(e){}</script>
<style>
__STIL_CSS____TEMA_CSS__</style>
</head>
<body>
<!-- ★ FAZ 56 — İÇERİĞE ATLA. Faz 51 `<main>` yer işaretini ekledi ama klavye
     kullanıcısı hâlâ her görünüm değişiminde üst çubuktaki ve raydaki
     ~13 durağı geçmek zorundaydı. Yalnız odaklanınca görünüyor. -->
<a class="atla" href="#icerik">İçeriğe atla</a>
<div class="wrap">
<header>
  <div class="masthead">
    <div>
      <div class="eyebrow" id="eyebrow"></div>
      <!-- ★ Kısaltma UYDURMA değil, açılımın kendisi: DErs Planlama ARacı.
           Vurgulu harfler `ui.acilim_html()` ile TÜRETİLİYOR — elle
           boyansaydı ad değişince ikisi ayrışırdı. -->
      <div class="adkutu">
        <span class="adsimge" aria-hidden="true">__SIMGE_SVG__</span>
        <h1 id="doctitle"><span class="kurum">__AD_KURUM__</span> __AD_KISA__</h1>
      </div>
      <div class="acilim">__AD_ACILIM__</div>
    </div>
    <div class="basdugme">
      <!-- Faz 162: hızlı arama komut paleti (Ctrl+K / ⌘K). -->
      <!-- Faz 216 (axe, WCAG 2.5.3): erişilebilir ad görünen yazıyla
           başlamalı; açıklama `title`da. -->
      <!-- ★ Faz 238 — telefonda üst çubuk: Ara ve Kılavuz simge, Tema ve dil
           "⋯" menüsünde. Yazı ekran okuyucuda kalıyor (WCAG 2.5.3). Simgeler
           Phosphor (MIT, bkz. RAY_SIMGE). -->
      <!-- ★ Faz 279 — masaüstünde geniş alan; `#araSoru` bulunulan sayfaya
           uyan örnek soru (`araSorusuYaz`). Kendi kendine dönmüyor (WCAG 2.2.2). -->
      <button class="ghost" id="hizliAraBtn" type="button"
        title="Hızlı arama (Ctrl+K)"><svg class="ustsimge" viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></svg><span class="ustyazi">Ara</span> <span class="arasoru" id="araSoru" data-cevirme></span> <kbd class="kisayol">⌘K</kbd></button>
      <!-- ★ Faz 233 — yenilikler şerit değil, noktalı düğme; yalnız
           görülmemiş giriş varken. -->
      <button class="ghost yenilikbtn" id="yenilikBtn" type="button" hidden
        title="Son ziyaretinizden bu yana eklenen araçlar"><span class="ynnokta" aria-hidden="true"></span><span class="ynad">Yenilikler</span
        > <span class="ynsayi mono"></span></button>
      <!-- Faz 96: kılavuz ilk gelen öğrencinin ilk sorusu; rayda en altta
           (telefonda "Daha" içinde) kaybolmasın. -->
      <button class="ghost" id="kilavuzBtn" type="button"><svg class="ustsimge" viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path d="M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z"/></svg><span class="ustyazi">Kılavuz</span></button>
      <!-- ★ Faz 271 — artık pencere açıyor: tema seçimi ve açık/koyu/sistem. -->
      <button class="ghost" id="theme" type="button" aria-haspopup="dialog">Tema</button>
      <!-- ★ Faz 159 — arayüz dili (N4). Düğme HEDEF dili yazıyor. -->
      <button class="ghost" id="dilBtn" type="button" lang="en"
        aria-label="EN: switch the interface to English"
        title="Arayüz dili: Türkçe. İngilizceye geçmek için tıklayınız">EN</button>
      <button class="ghost" id="ustMenuBtn" type="button" aria-expanded="false"
        title="Tema ve dil"><svg class="ustsimge" viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path d="M140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128Zm56-12a12,12,0,1,0,12,12A12,12,0,0,0,196,116ZM60,116a12,12,0,1,0,12,12A12,12,0,0,0,60,116Z"/></svg><span class="ustyazi">Daha</span></button>
    </div>
  </div>
  <!-- ★ Faz 234 — iki durum satırı (açık şube, yük sınırı, dönem; veri
       yaşı) kurulumdan sonra tek çipte: "Veri: bugün 10:59". Tıklayınca
       satırlar açılıyor. Kurulumda kap ve panel `display:contents`: düzen
       eskisi gibi. -->
  <div class="veriozet" id="veriOzet">
    <button type="button" class="ghost vericip" id="veriCip" aria-expanded="false"
      aria-controls="veriPanel" title="Veri tarihi, açık şube sayısı ve dönem yükü sınırı"
      ><span class="vcuyari" aria-hidden="true" hidden>⚠</span><span class="vcyazi" id="veriCipYazi"></span
      ><span class="vcok" aria-hidden="true">▾</span></button>
    <div class="veripanel" id="veriPanel">
  <div class="sub" id="subtitle"></div>
  <!-- D3: verinin yaşı. Kontenjan sayıları buna ait, sayfanın üretildiği
       ana değil; ikisi günlerce ayrışabiliyor. -->
  <div class="sub veriyasi" id="veriYasi"></div>
    </div>
  </div>
</header>

<!-- D1: bozuk ayar dosyası. Sayfa açılıyor ama ne olduğu yazıyor. -->
<div class="note ayarhata" id="ayarHatasi" hidden></div>
<!-- Faz 61: danışman özetinin baskı kabı — yalnız "Yazdır"da doluyor. -->
<div id="ozetBaski" hidden></div>
<!-- Faz 60: çevrimdışı ya da cihazdaki kopyadan açıldı — veri canlı değil. -->
<div class="note cevrimdisi" id="cevrimdisiNot" role="status" hidden></div>

<!-- ★ İLK ZİYARET. Program seçilmemişken rapor GÖSTERİLMİYOR: seçilmemiş
     bir bölümün dolu haftalık programı, aracın söyleyebileceği en yanlış şey. -->
<section class="card pad hero" id="hero" hidden></section>

<!-- Faz 26: kurulum bitince "şimdi ne yapabilirsin". Bir kerelik. -->
<section class="note bildirimserit sonraki" id="sonraki" aria-label="Sıradaki adımlar" hidden></section>
<!-- ★ Faz 140 — yeni dönem: geçen dönemin notları ve bulunulan dönem. -->
<section class="note bildirimserit isli notsonrasi" id="notSonrasi" aria-labelledby="nsBaslik" hidden></section>
<section class="note bildirimserit isli yenidonem" id="yeniDonem" aria-labelledby="ydBaslik" hidden></section>
<!-- ★ Faz 254 — notu açıklanmamış derslerin geçilmiş sayıldığı ve değiştirme yeri. -->
<section class="note varsayim" id="varsayim" aria-label="Önerilerin dayandığı varsayım" hidden></section>
<!-- ★ Faz 163 — kaydedilen programda veri tazelenince değişen dersler. -->
<section class="note bildirimserit isli kayitdenetim" id="kayitDenetim" aria-labelledby="kdBaslik" hidden></section>
<!-- ★ Faz 194 — son ziyaretten bu yana eklenen araçlar. Faz 233: şerit
     değil, üst çubukta noktalı "Yenilikler" düğmesi (#yenilikBtn). -->
<!-- ★ Faz 208 — sitede yedek hatırlatıcı (yedek yoksa / eskiyse). -->
<section class="note bildirimserit yenilikler yedekhatir" id="yedekHatir" aria-labelledby="yhBaslik" hidden></section>

<!-- ★★ FAZ 46 — KABUK (kullanıcı isteği 18.09.2026: "bütün düzeltmeleri ve
     yeni tasarımı uygular mısın").
     Ölçüm: haftalık programın tepesi masaüstünde y=1825px, telefonda
     y=3354px'ti; sayfa 11 bölüm yığını hâlinde 7,3 / 16,4 ekrandı. Bölüm
     çubuğu bir ÇAPAYDI — tıklamak sayfayı kaydırıyor, kısaltmıyordu.
     Artık: solda ray (telefonda alt sekme çubuğu), sağında TEK görünüm.
     ⚠️ Bölümler DOM'dan silinmiyor, yalnız etkin olmayan görünüm
     kapanıyor; veri yokluğundan `hidden` olanlar ayrı bir şey ve ray'de
     hiç görünmüyor (tıklayınca boş açılan bir sekme, olmayan sekmeden
     kötüdür). -->
<div class="govde">
<nav class="ray" id="secnav" aria-label="Bölümler"></nav>
<!-- ★ FAZ 51 — `<main>` yer işareti. Ölçüldü: sayfada `banner` (header),
     `navigation` (ray) ve `contentinfo` (footer) vardı ama **`main` YOKTU**;
     ekran okuyucu kullanıcısı "asıl içeriğe atla" yapamıyordu. Etiket
     değişti, sınıf aynı — bütün CSS `.icerik` üzerinden. -->
<main class="icerik" id="icerik">

<!-- ★★ Faz 243 — BUGÜN: "şimdi ne yapmalıyım". İçerik `renderBugun`. -->
<section class="card pad bugun" id="bugunSection" aria-labelledby="bugunBaslik">
  <div class="bgbas"><h2 id="bugunBaslik">Bugün</h2><span id="bugunTarih"></span>
    <span class="bgevre" id="bugunEvre"></span></div>
  <div id="bugunBody"></div>
</section>

<section class="setupbar" id="setupbar"></section>

<!-- ★★ Faz 202 — ARAÇLAR. Görünümlerin içine dağılmış araçların (yaz okulu,
     intibak, W simülatörü, şifreli aktarım…) tek listesi; içerik `ARACLAR`
     kaydından çiziliyor (⌘K paleti de aynı kaydı okuyor). -->
<section class="card pad araclar" id="araclarSection" aria-labelledby="araclarBaslik">
  <div class="sechead"><div class="eyebrow">Araçlar</div><div class="rule"></div></div>
  <h2 id="araclarBaslik">Bütün araçlar</h2>
  <!-- ★ Faz 240 — 27 kart için süzgeç ve "son kullandıklarınız". -->
  <input type="search" id="aracAra" class="aracara" autocomplete="off"
    placeholder="Araç ara: yaz okulu, takvim, dilekçe…" aria-label="Araçlarda ara"
    aria-controls="araclarBody">
  <div id="araclarBody" aria-live="polite"></div>
</section>

<!-- ★★ Faz 96 — KULLANIM KILAVUZU (kullanıcı isteği 25.09.2026: "aracın
     kullanım alanlarını, yapabildiklerini ve nasıl kullanılacağını anlatan bir
     yardım bölümü"). Özellikler 95 fazda eklendi ve çoğu bir düğmenin ya da
     bir görünümün içinde; yeni gelen öğrenci neyin var olduğunu bilmiyordu.
     Her madde ilgili görünüme GÖTÜREN bir düğme taşıyor — anlatmak yetmiyor,
     yeri göstermek gerekiyor. Sınırlar da burada: "bilinmeyen, bilinen gibi
     gösterilmez" ilkesi kullanıcıya da söylenmeli. -->
<section class="card pad yardim" id="yardimSection">
  <div class="sechead"><div class="eyebrow">Yardım</div><div class="rule"></div></div>
  <h2>Kullanım kılavuzu</h2>
  <p class="aciklama">__AD_KISA__, __AD_KURUM__ öğrencileri için bir ders programı ve mezuniyet
    planlama aracıdır. Anadal, çift anadal (ÇAP) ve yandal programlarını birlikte
    ele alır. Kayıt yapmaz; ders kaydı Kepler'de sizin tarafınızdan yapılır.</p>
  <p class="yardimsor">Aradığınızı bulmanın kısa yolu: sorunuzu kendi sözlerinizle yazın.
    <button type="button" class="ghost mini" data-ac="sor">Soru sorun</button></p>

  <details class="yardimkatli" data-kilavuz="basla" open>
  <summary><h3>Başlarken</h3></summary>
  <ol class="yardimadim">
    <li><b>Bölümünüzü ve yarıyılınızı seçiniz.</b> Varsa ÇAP ya da yandal
      programınızı da ekleyiniz. <button type="button" class="ghost mini" data-git="setupbar">Ayarlara git</button></li>
    <li><b>Aldığınız dersleri plandan işaretleyiniz.</b> "Plandan işaretle"
      penceresi bölümünüzün ders planını yarıyıl yarıyıl listeler; geçtiğiniz
      dersleri işaretlemeniz yeterlidir. Yarıyılınızı seçtiyseniz önceki
      yarıyılların zorunlu dersleri işaretli gelir — bu bir öneridir, lütfen
      kontrol ediniz. Notunu seçmediğiniz ders DD sayılır; GNO ve kredi yükü
      sınırı gerçek notlardan hesaplanacaksa aynı pencereden
      "Transkript yapıştır" ile notlarınızı da girebilirsiniz.
      <button type="button" class="ghost mini" data-ac="plan">Plandan işaretle</button></li>
    <li><b>Önerilen programı inceleyiniz.</b> Araç açılışta size uyan birkaç
      haftalık program önerir. <button type="button" class="ghost mini" data-git="schedSection">Haftalık programa git</button></li>
  </ol>
  </details>

  <h3>Neler yapabilirsiniz</h3>
  <div class="yardimliste">
    <details class="yardimkart" open>
      <summary><h4>Her gün</h4></summary>
      <ul>
        <li><b>Bugün</b>: sıradaki ders ve dersliği, yoklama işareti, yapılacaklar,
          yaklaşan sınav, teslim ve kayıt günleri. Programınızı kaydettiğinizde
          site bu ekranla açılır.</li>
        <li><b>Soru sorma</b>: arama kutusuna (Ctrl+K) “finallerim ne zaman”,
          “BLG 223E bırakılırsa ne olur” ya da “kaç kredi alabilirim” yazın. Cevap
          sizin verinizden hesaplanır; soru hiçbir yere gönderilmez. Ardından “peki
          cuma?” demeniz yeterlidir.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="bugunSection">Bugün</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>Kayıt haftası</h4></summary>
      <ul>
        <li>Önkoşulları, kredi yükü sınırını ve kontenjanı gözeten, çakışmasız
          program önerileri; farklı seçenekleri yan yana <b>karşılaştırma</b>.</li>
        <li>Bir dersi ya da şubesini <b>kilitleme</b> ve <b>meşgul saat</b>
          (iş, staj) ekleme. <b>Program tercihleri</b> ile boş gün, sabah dersi,
          kampüs değişimi ve öğretim üyesi tercihlerinizi belirtebilirsiniz.</li>
        <li>Dolu şube yerine tek dokunuşla boş şubeye geçiş; kontenjanı dolan
          ders için yedek CRN'ler.</li>
        <li><b>Kayıt günü listesi</b>: Kepler'e girilecek CRN'ler, çevrimdışı da
          açılır. <b>Takvime aktar</b>, <b>Resim (PNG)</b>, <b>Yazdır</b>.</li>
        <li><b>Programı kaydet</b> ve <b>Alternatif olarak kaydet</b> ile
          Plan A / B / C saklama; kayıtlı olduğunuz dersleri <b>Bu dönem aldığınız
          dersler</b> penceresinden kod ya da CRN ile girme.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="schedSection">Haftalık program</button>
      <button type="button" class="ghost mini" data-git="savedSection">Kaydedilen program</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>Ders seçimi</h4></summary>
      <ul>
        <li><b>Alınabilecek dersler</b>: şubeleri, saatleri, derslikleri ve
          doluluğuyla. Planınızın dışındaki bir dersi de <b>Ders ekle</b> ile
          programa koyabilirsiniz.</li>
        <li>Geçmiş dönemlerin not dağılımından <b>tahmini zorluk</b> (geçme ve
          yüksek not alma zorluğu, 10 üzerinden) ve bir dersin hangi dersleri
          açtığı.</li>
        <li><b>Alınamayan dersler</b>: neden alınamadığı (önşart, bu dönem
          açılmamış, şubeler başka programlara ayrılmış, kredi eşiği).</li>
      </ul>
      <button type="button" class="ghost mini" data-git="candSection">Alınabilecek dersler</button>
      <button type="button" class="ghost mini" data-git="blockSection">Alınamayan dersler</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>İlerleme ve mezuniyet</h4></summary>
      <ul>
        <li><b>İlerleme durumu</b>: anadal ve ikinci programda tamamlanan ve
          kalan dersler, ayrı ayrı.</li>
        <li><b>Yol haritası</b>: kalan derslerin dönemlere dağıtılmış hâli ve
          tahmini mezuniyet dönemi. Daha hafif yük, boş dönem (staj, Erasmus),
          yaz okulu ve dönem başına zor ders sınırı ile denenebilir.</li>
        <li><b>Kalma riski</b>: bir dersten kalınırsa mezuniyetin kaç dönem
          gecikeceği.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="panels">İlerleme durumu</button>
      <button type="button" class="ghost mini" data-git="roadmapSection">Yol haritası</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>Not ortalaması ve eşikler</h4></summary>
      <ul>
        <li>Tahmini GNO, ÇAP'ın kendi ortalaması ve yönetmelikteki eşiklere
          (kredi yükü, ÇAP'a devam, mezuniyet) göre durumunuz.</li>
        <li><b>GNO hedefi</b>: bir eşiğe ulaşmak için bu dönem gereken ortalama.</li>
        <li><b>Not senaryosu</b>: bu dönemin derslerine not yazıp dönem sonu
          GNO'nuzu görme.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="creditSection">Kredi ve not eşikleri</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>ÇAP ve yandal</h4></summary>
      <ul>
        <li><b>Başvuru</b>: yönergedeki şartların sizin durumunuzla
          karşılaştırması; her programda şimdiden sayılan dersleriniz ve
          tahmini bitiş dönemi.</li>
        <li><b>Denk dersler</b> ve <b>sayılabilecek dersler</b>: resmî
          denklikler ile aldığınız bir dersin başka bir gereksinimi karşılayıp
          karşılamadığı.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="basvuruSection">Başvuru</button>
    </details>
    <details class="yardimkart" open>
      <summary><h4>Danışman görüşmesi ve günlük kullanım</h4></summary>
      <ul>
        <li><b>Danışman özeti</b>: programınız, ilerlemeniz ve danışmana
          sorulacaklar tek sayfada, yazdırılabilir.</li>
        <li>Telefonda gün listesi: her dersin saati, binası ve dersliği;
          listenin başında <b>sıradaki ders</b>.</li>
        <li><b>Son değişiklikler</b>: son veri tazelemesinden bu yana açılan,
          kapanan ya da dolan şubeler.</li>
        <li><b>Devam takibi</b>: dönem boyunca her derse gelip gelmediğinizi
          işaretleyin; devam oranı ve kalan devamsızlık hakkı (%70 teorik, %80
          uygulama) hesaplanır.</li>
        <li><b>Haftalık çalışma</b>: kaydedilen derslerinize hafta bazlı görsel,
          tahta fotoğrafı, PDF, kod ve çalışma notları ekleyin.</li>
        <li><b>Vize ve teslim takvimi</b>: vize, ödev, proje, lab ve quiz
          tarihlerinizi GG/AA/YYYY biçiminde aylık takvimde takip edin, finaller ve
          akademik takvimle birlikte <code>.ics</code> dosyasına aktarın.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="changeSection">Son değişiklikler</button>
      <button type="button" class="ghost mini" data-git="devamSection">Devam takibi</button>
      <button type="button" class="ghost mini" data-git="calismaSection">Haftalık çalışma</button>
      <button type="button" class="ghost mini" data-git="takvimSection">Vize ve teslim takvimi</button>
    </details>
    <!-- ★ Faz 206 — kılavuz Araçlar sayfasını ve ilgili araç satırını anlatıyor
         (Faz 202, 205); tek tek araç saymak yerine yerini gösteriyor. -->
    <details class="yardimkart" open>
      <summary><h4>Daha fazla araç</h4></summary>
      <ul>
        <li><b>Araçlar</b>: yaz okulu planlayıcı, yatay geçiş ve DGS intibakı, dersten
          çekilme (W) simülatörü, boş derslik, dilekçe taslağı, şifreli cihaz aktarımı
          ve diğerleri; ne zaman işe yaradıklarına göre gruplanmış.</li>
        <li>Her görünümün sonunda o konudaki ilgili araçlar listelenir; hepsi üstteki
          Ara (⌘K) ile adından da bulunur.</li>
      </ul>
      <button type="button" class="ghost mini" data-git="araclarSection">Bütün araçlar</button>
    </details>
  </div>

  <details class="yardimkatli" open>
  <summary><h3>İşaretler</h3></summary>
  <dl class="yardimisaret">
    <dt><span class="yerdurum dolu">dolu</span> <span class="yerdurum az">son 2</span></dt>
    <dd>Şubenin kontenjanı dolu ya da azalmış (veri tarihine göre; güncel
      doluluk OBS'dedir).</dd>
    <dt><span class="yerdurum az">⚠ Maçka → Ayazağa · 1 dk</span></dt>
    <dd>Arka arkaya iki ders farklı yerleşkede; arada az zaman var.</dd>
    <dt>INB D01</dt>
    <dd>Bina ve derslik. "yer bildirilmedi" ise OBS yer ilan etmemiştir.</dd>
    <dt>çevrimiçi ⌂</dt>
    <dd>Uzaktan yürütülen şube; kampüse gitmeyi gerektirmez.</dd>
    <dt>kolay · orta · zor</dt>
    <dd>Geçmiş not dağılımından tahmini zorluk; kişisel bir tahmin değildir.</dd>
  </dl>
  </details>

  <details class="yardimkatli" open>
  <summary><h3>Bilmeniz gerekenler</h3></summary>
  <ul class="yardimsinir">
    <li><b>Hesaplar tahmindir; esas olan OBS, Kepler ve yönetmeliktir.</b> Kayıt ve
      başvuru kararlarınızı danışmanınızla birlikte veriniz.</li>
    <li>Kontenjan ve şube bilgisi son tazeleme tarihindedir (sayfanın üstünde
      yazar); kayıt anında değişmiş olabilir.</li>
    <li>Akademik takvim yalnızca girilmiş dönemler için bilinir (şu an 2026-2027
      güz ve bahar); telafi dersleri ve sonradan yapılan değişiklikler için resmî
      akademik takvim esastır.</li>
    <li>Bir bilgi veride yoksa araç onu tahmin etmez, "bildirilmemiş" ya da
      "bilinmiyor" yazar.</li>
    <li>Notlarınız ve ayarlarınız yalnızca kendi bilgisayarınızda ya da
      tarayıcınızda saklanır; başka bir yere gönderilmez.</li>
    <li>Yayınlanan sitede yalnızca çerezsiz, anonim ziyaretçi sayacı (Cloudflare
      Web Analytics) çalışır; notlarınız, transkriptiniz veya ders seçimleriniz
      hiçbir yere iletilmez.</li>
    <li>Site, final yerleri gibi her gün değişen bilgileri GitHub'daki herkese açık
      bir dosyadan okur; bu istekte size ait bilgi bulunmaz.</li>
  </ul>
  </details>
</section>

<!-- ★ KAYDEDİLEN PROGRAM en üstte (kullanıcı isteği 23.08.2026).
     Kayıt haftasında araca dönmenin sebebi bu: "ben ne kaydetmiştim".
     Aşağıdaki ızgara bir ÇALIŞMA alanı ve düzenlendikçe değişiyor; kayıtlı
     program ise sabit bir kayıt. İkisini aynı yerde göstermek, hangisinin
     hangisi olduğunu belirsizleştiriyordu. -->
<section class="card pad" id="savedSection" hidden>
  <div class="sechead"><div class="eyebrow">Kayıtlı</div><div class="rule"></div></div>
  <div class="savedhead">
    <div><h2>Kaydedilen program</h2>
      <div class="summary" id="savedWhen"></div></div>
    <div class="toolbar" id="savedActions"></div>
  </div>
  <div id="savedList"></div>
  <div id="altList"></div>
</section>

<!-- ★★ FAZ 170 — DEVAM TAKİBİ (kullanıcı 03.12.2026: "can you also add a
     section for manually keeping course attendance and what their percentages
     are"). Kaydedilen programın (yoksa haftalık programın) her dersi için
     oturumlar akademik takvimden çıkarılıyor; öğrenci geldiğini, gelmediğini
     ya da dersin yapılmadığını işaretliyor. Kayıt yalnız bu tarayıcıda. -->
<section class="card pad" id="devamSection" hidden>
  <div class="sechead"><div class="eyebrow">Bu dönem</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Devam takibi</h2>
    <button type="button" class="ibtn" data-ibilgi="devamBilgi" aria-expanded="false"
      aria-controls="devamBilgi" aria-label="Devam kuralları ve açıklama" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="devamBilgi" hidden>
    <p class="aciklama">Derse girip girmediğinizi işaretleyiniz; araç her dersin devam
      oranını ve kalan devamsızlık hakkınızı hesaplar.</p>
    <p class="devamnot">İTÜ lisans yönetmeliğine göre derslerin %70'ine, laboratuvar ve
      atölye gibi uygulamalı derslerin %80'ine devam zorunludur; devam koşulunu
      sağlamayan öğrenci finale giremez ve VF notu alır. Öğretim üyesi dönem başında
      farklı bir koşul ilan edebilir; dersin izlencesini kontrol ediniz.</p>
    <p class="devamnot">Toplam ders sayısı akademik takvimden, tatiller düşülerek
      hesaplanır. Yapılmayan ya da iptal edilen dersleri “yapılmadı” olarak
      işaretleyiniz. Kayıtlar yalnızca bu tarayıcıda saklanır.</p>
  </div>
  <div id="devamKaynak" class="devamkaynak"></div>
  <div id="devamBugun"></div>
  <div id="devamBody" class="devamliste"></div>
</section>

<!-- ★★ FAZ 178 — HAFTALIK ÇALIŞMA VE MATERYALLER (kaydedilen derslere hafta bazlı görsel & dosya). -->
<section class="card pad" id="calismaSection" hidden>
  <div class="sechead"><div class="eyebrow">Bu dönem</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Haftalık çalışma</h2>
    <button type="button" class="ibtn" data-ibilgi="calismaBilgi" aria-expanded="false"
      aria-controls="calismaBilgi" aria-label="Haftalık çalışma açıklaması" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="calismaBilgi" hidden>
    <p class="aciklama">Kaydedilen derslerinize hafta bazlı tahta fotoğrafı, ders notu,
      PDF, sunum ve çalışma kodu ekleyebilirsiniz. Görselleri doğrudan bir haftaya
      sürükleyebilir veya panodan yapıştırabilirsiniz (Ctrl+V).</p>
    <p class="devamnot">Dosyalar ve görseller yalnızca bu cihazda (tarayıcı deposunda;
      yerel uygulamada ise bilgisayarınızdaki kullanıcı veritabanında) saklanır ve
      hiçbir sunucuya gönderilmez.</p>
  </div>
  <div id="calismaKaynak" class="calismakaynak"></div>
  <div id="calismaDersSec" class="calismadersbar" role="group" aria-label="Çalışılacak dersi seçiniz"></div>
  <div id="calismaBody"></div>
</section>

<!-- ★★ FAZ 171 — VİZE, ÖDEV, PROJE VE SINAV TAKVİMİ (GG/AA/YYYY). -->
<section class="card pad" id="takvimSection">
  <div class="sechead"><div class="eyebrow">Bu dönem</div><div class="rule"></div></div>
  <div id="takvimBody"></div>
</section>

<section class="panels" id="panels"></section>

<section class="card pad" id="schedSection">
  <div class="sechead"><div class="eyebrow">Bu dönem</div><div class="rule"></div></div>
  <!-- ★★ FAZ 46 — başlık, kip ve öneri sekmeleri TEK satırda (eskiden iki
       blok, 145px). Kip notu ("79 aday · plandaki tüm açık dersler") altta
       kalıyor: tek satır ve kipin ne demek olduğunu söyleyen tek yer. -->
  <div class="prgbaslik">
    <h2>Haftalık program</h2>
    <button type="button" class="ibtn" data-ibilgi="schedBilgi" aria-expanded="false"
      aria-controls="schedBilgi" aria-label="Kullanım ipuçları" title="Açıklamayı göster">i</button>
    <div class="modes" id="modes"></div>
    <div class="tabs" id="tabs">
      <!-- Faz 27: önerileri yan yana karşılaştır. -->
    </div>
  </div>
  <div class="ikutu" id="schedBilgi" hidden>
    <p>Öneriler üç yüktedir: olağan en çok 22 kredi (ikinci programla 25), hafif en çok 15 (ikinci programla 18), yoğun not ortalamanızın izin verdiği sınıra kadar. Yol haritasına kaydettiğiniz yük olağanın yerine geçer.</p>
    <p>Bir derse tıklayarak şube değiştirebilir, başka dersle takas edebilir veya programdan çıkarabilirsiniz. Boş bir saat hücresine tıklayarak o saate uyan dersleri görebilirsiniz.</p>
    <p>Renk, dersin ait olduğu programı; ton ise dersi ayırt eder. Dersin tam adı üzerine gelindiğinde görüntülenir.</p>
  </div>
  <div class="modenote" id="modeNote"></div>
  <!-- ★★ FAZ 46 — PROGRAM ORTADA, BAĞLAM SAĞDA.
       Ölçüm (17.09.2026): ızgaranın ÜSTÜNDE 8 blokta 313 kelime vardı —
       özet, arz uyarısı, kilit şeridi, araç çubuğu ve iki ipucu satırı.
       Hepsi tek tek doğru ama hepsi birden ızgarayı ekrandan itiyordu.
       Artık sağ sütunda: aynı bilgi, aynı yerde, programın yanında.
       ⚠️ Hiçbiri GİZLENMİYOR — yalnız yer değiştiriyor. Dar ekranda
       (≤1100px) sütun ızgaranın ALTINA düşüyor, üstüne değil. -->
  <div class="prgduzen">
  <div class="prgorta">
  <div id="kontenjanFark" class="kontfark" hidden></div>
  <div class="gridwrap"><table class="grid" id="grid"></table></div>
  <div id="gridAralik" class="gridaralik"></div>
  <!-- Dar ekranda ızgaranın yerini alır. Aynı veriden kuruluyor; ızgara
       yana kaydırma istediği için telefonda kullanışsızdı (yapılacaklar 4.1). -->
  <div class="daylist" id="daylist"></div>
  <!-- ★★ FAZ 150 — FİNAL SINAVLARI (kullanıcı 02.12.2026: "the finals are
       announced publicly and they never crash so just implement a finals
       schedule too"). İTÜ final programını OBS'de CRN bazında yayınlıyor;
       sınavlar çakışmayacak biçimde yerleştiriliyor, o yüzden burada çakışma
       denetimi YOK. İş: programdaki şubelerin sınav günü, saati ve yeri tek
       listede, tarih sırasıyla. Veri yoksa (eski katalog) bölüm hiç görünmez. -->
  <section class="finaller" id="finalBody" aria-labelledby="finalBaslik" hidden></section>
  <section class="yaklasan" id="yaklasanTarihler" aria-labelledby="yaklasanBaslik" hidden></section>
  <section class="devamrisk" id="devamRiskSerit" aria-label="Devam durumu ve bugünkü dersler" hidden></section>
  <div id="notime" style="margin-top:14px"></div>
  <!-- ★ Yazdırınca ızgaranın altına basılan CRN listesi (Faz 27).
       Ekranda gizli: orada CRN'ler zaten "Kayıt günü" penceresinde. -->
  <div id="printCrn"></div>
  <!-- ★★ FAZ 47 — LEJANT IZGARANIN ALTINDA (kullanıcı 18.09.2026:
       *"ders programı hakkındaki lejant gibi bilgileri ders programının
       altında tutabilirsin"*). Faz 46'da sağ sütuna almıştım; orada dar
       sütunu şişiriyordu ve anlattığı şeyin — ızgaranın — yanında değil
       üstündeydi. ⚠️ Yine KATLI: Faz 40'ın dersi gereği silinmiyor. -->
  <details class="ipucu">
    <summary>Kullanım ve renk açıklamaları</summary>
    <div class="hint">Bir derse tıklandığında şube değiştirilebilir, ders başka bir
      dersle değiştirilebilir veya programdan çıkarılabilir. Boş bir hücreye
      tıklandığında o saate uyan dersler listelenir.</div>
    <div class="hint" id="tonNot">Renk, dersin ait olduğu programı; ton ise dersi
      gösterir (aynı ton, aynı ders). 9'dan fazla derste tonlar tekrarlanır;
      ders adı, üzerine gelindiğinde görüntülenir.</div>
  </details>
  </div><!-- /prgorta -->

  <aside class="prgyan">
    <div class="summary" id="schedSummary"></div>
    <div class="toolbar">
      <span id="editState" class="chip edited" hidden>değiştirildi</span>
      <button class="ghost primary" id="savePicks" hidden>Programı kaydet</button>
      <!-- ★ Faz 77 — Plan B, Plan C… -->
      <button class="ghost" id="altKaydet" hidden>Alternatif olarak kaydet</button>
      <!-- D2: tek adım geri. "Öneriye dön" her şeyi siliyordu. -->
      <button class="ghost" id="undo" hidden>Geri al</button>
      <button class="ghost" id="reset" hidden>Öneriye dön</button>
      <!-- ★★ FAZ 132 — kaydetme ile kayıt/paylaşım AYRI grup. Dokuz düğme
           aynı ağırlıkta alt alta duruyordu; birincil eylem kalabalıkta
           kayboluyordu. Kayıt günü ile Derslerimi gir yan yana: ikisi de
           OBS kaydına dair. -->
      <span class="aracbaslik" aria-hidden="true">Kayıt ve paylaşım</span>
      <button class="ghost" id="crnBtn">Kayıt günü</button>
      <button class="ghost" id="oneriGoster" hidden>Önerileri göster</button>
      <!-- ★★ FAZ 236 — yedi eşit düğme ikiye indi: kayıt günü (en çok basılan)
           görünür, gerisi "Diğer işlemler" menüsünde. Kimlikler aynı;
           işleyiciler ve ⌘K paleti değişmedi. -->
      <details class="aracmenu" id="paylasMenu">
        <summary class="aracmenubas">Diğer işlemler</summary>
        <div class="aracmenuliste">
      <button class="ghost" id="crnLoad">Derslerimi gir</button>
      <button class="ghost" id="icsBtn">Takvime aktar</button>
      <button class="ghost" id="pngBtn">Resim (PNG)</button>
      <button class="ghost" id="danismanBtn">Danışman özeti</button>
      <button class="ghost" id="shareBtn">Bağlantı</button>
      <!-- ★ Faz 189 — o saatte programlı dersi olmayan derslikler. -->
      <button class="ghost" id="bosDerslikBtn">Boş derslik</button>
        </div>
      </details>
      <span id="savedMark" class="chip" style="color:var(--ok)" hidden></span>
    </div>
    <!-- C3: arz uyarısı — kayıt gününden ÖNCE bilinmesi gereken şey. -->
    <div class="note arz" id="arzUyari" hidden></div>
    <!-- ★★ FAZ 45 — SAATE KİLİT ŞERİDİ. Kilit görünmez bir kısıt olamaz:
         motor onun etrafında program kuruyor. -->
    <div class="note kilit" id="kilitNot" hidden></div>
    <!-- ★★ FAZ 41 — DÖNEM BİLİNMİYORSA PROGRAM BUNU SÖYLEMELİ. -->
    <div class="note donemsiz" id="donemUyari" hidden></div>
  </aside>
  </div><!-- /prgduzen -->
</section>


<section class="card pad" id="creditSection" hidden>
  <div class="sechead"><div class="eyebrow">Mezuniyet</div><div class="rule"></div></div>
  <h2 style="margin-bottom:14px">Kredi ve not eşikleri</h2>
  <!-- ★★ Faz 298 — önce GNO ile beklenen notlar; bilgisayarda kurallar yanda. -->
  <div class="notduzen">
    <div>
      <div id="gpaBody"></div>
      <div id="notSenaryoBody"></div>
      <div id="donemPuanBody"></div>
    </div>
    <div>
      <div id="gnoHedefBody"></div>
      <h3 class="kuralbas">Sınırlar ve mezuniyet koşulları</h3>
      <div id="loadBody"></div>
      <div id="floorBody"></div>
      <div id="creditBody"></div>
    </div>
  </div>
</section>

<section class="card pad" id="suggestSection" hidden>
  <div class="sechead"><div class="eyebrow">Denklik</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Daha önce alınmış olabilecek dersler</h2>
    <button type="button" class="ibtn" data-ibilgi="suggestBilgi" aria-expanded="false"
      aria-controls="suggestBilgi" aria-label="Açıklamayı göster" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="suggestBilgi" hidden>
    <div class="aciklama">Transkriptteki dersler ile planların <b>doldurulmamış</b>
      slotları arasında ad eşleşmesi aranmıştır. Eşleşmeler yalnızca onayınızla
      uygulanır; hatalı bir denklik, tamamlanmamış bir şartı tamamlanmış
      gösterebilir.</div>
  </div>
  <div id="suggestBody" style="margin-top:12px"></div>
</section>

<!-- ★ Almam gereken bir dersin denkliği bu dönem açıksa (kullanıcı isteği
     27.08.2026). Aday listesinden ayrı: burada gösterilen ders planımda
     olmayabilir ama denklikle bir gereksinimi karşılıyor. -->
<section class="card pad" id="denklikSection" hidden>
  <div class="sechead"><div class="eyebrow">Denklik</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Bu dönem açılan denk dersler</h2>
    <button type="button" class="ibtn" data-ibilgi="denklikBilgi" aria-expanded="false"
      aria-controls="denklikBilgi" aria-label="Açıklamayı göster" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="denklikBilgi" hidden>
    <div class="aciklama">Alınması gereken bir dersin <b>denk</b> dersi bu dönem
      açılmışsa burada listelenir. Denk ders alındığında gereken ders yerine
      sayılabilir; bu genellikle <b>başka bir bölümün</b> dersidir ve
      <b>dilekçe</b> ile saydırılır. Kaynak: OBS'de ilan edilen resmî denklikler
      ve kullanıcı beyanları. Saydırma işlemi için danışmanınıza ve fakülte
      yönetim kuruluna başvurunuz.</div>
  </div>
  <div id="denklikBody" style="margin-top:12px"></div>
</section>

<section class="card pad" id="changeSection" hidden>
  <div class="sechead"><div class="eyebrow">Son tazelemeden beri</div><div class="rule"></div></div>
  <div style="display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;
              align-items:flex-end">
    <div><h2>Ne değişti</h2><div class="modenote" id="changeWhen"></div></div>
    <button class="ghost" id="refreshBtn" hidden>Veriyi tazele</button>
  </div>
  <div id="changeBody" style="margin-top:12px"></div>
</section>

<section class="card pad" id="candSection">
  <div class="sechead"><div class="eyebrow">Sıralama</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Aday dersler</h2>
    <button type="button" class="ibtn" data-ibilgi="candBilgi" aria-expanded="false"
      aria-controls="candBilgi" aria-label="Puanlama ve kısayollar" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="candBilgi" hidden>
    <div class="aciklama">Puan; kritik yol, dersin önşartı olduğu ders sayısı,
      zorunluluk, kontenjan ve kademe dikkate alınarak hesaplanır. Bir satıra
      tıklanarak ders programa eklenebilir.</div>
    <p>Klavye kısayolları: <span class="mono">↑↓</span> gez · <span class="mono">Enter</span> ekle · <span class="mono">/</span> ara.</p>
  </div>
  <!-- ★ 24.08.2026 — liste ilk 30 ile kesiliyordu ve arama yoktu: aklındaki
       dersi arayan kişi onu bulamıyor, "bu araç benim dersimi bilmiyor"
       diye çıkıyordu. Süzgeç kesme sınırını da kaldırıyor. -->
  <div class="candbar">
    <!-- ★ FAZ 51 — YER TUTUCU ETİKET DEĞİLDİR. Ölçüldü: bu kutunun
         `<label>`ı, `aria-label`ı ve `aria-labelledby`si yoktu; ekran
         okuyucu "arama" diyip geçiyordu. Üstelik yer tutucu yazmaya
         başlayınca kayboluyor — neyin arandığını hatırlatan tek şeydi. -->
    <input type="search" id="candQ" aria-label="Aday derslerde ara"
      placeholder="Ders arama — kod, ad veya öğretim üyesi (örn. MAT 103E, olasılık)">
    <!-- ★ Faz 270 — yalnız telefonda: rol, sıralama, hoca, havuz ve katalog. -->
    <button type="button" class="ghost filtreac" id="candFiltreBtn" aria-expanded="false">Filtreler</button>
    <div class="radios" id="candRole"></div>
    <!-- ★ Faz 139 — iki onay kutusu düz metin satırıydı; telefonda her biri
         ayrı bir satır kaplıyor, süzgeç alanı ekranın üçte birini yiyordu.
         Artık rol düğmeleriyle aynı aileden iki süzgeç düğmesi: kutu yerinde
         (ekran okuyucu için hâlâ onay kutusu), seçilince düğme doluyor. -->
    <label class="tickbox secim"><input type="checkbox" id="candFree"> kontenjanı olan</label>
    <!-- ★ Faz 74 — "programıma daha ne sığar?" -->
    <label class="tickbox secim"><input type="checkbox" id="candFit"> programa sığan</label>
    <!-- ★ Faz 161 — çevrimiçi süzgeci ve tek tıkla "Seçmeli bul" -->
    <label class="tickbox secim"><input type="checkbox" id="candOnline"> çevrimiçi</label>
    <!-- ★ Faz 175 (#10) — seçmeli istek listesi süzgeci -->
    <label class="tickbox secim" id="candIstekWrap" hidden><input type="checkbox" id="candIstek"> ★ istek listem</label>
    <button type="button" class="ghost" id="secmeliBul"
      title="Boş kontenjanlı ve programına çakışmasız sığan seçmeli dersleri geçmiş not ortalamasına göre sıralar"
      >Seçmeli bul</button>
    <!-- ★ Faz 76 — sıralama yalnız GÖRÜNTÜ; öneri puanı değişmiyor. -->
    <label class="tickbox">Sıralama <select id="candSort" aria-label="Aday dersleri sırala">
      <option value="">öneri puanı</option>
      <option value="ort">geçmiş not ortalaması</option>
      <option value="zor">tahmini zorluk (kolaydan zora)</option>
      <option value="bos">boş kontenjan</option></select></label>
    <!-- ★ Faz 172 — öğretim üyesi süzgeci -->
    <label class="tickbox" id="candHocaWrap" hidden>Hoca <select id="candHoca" aria-label="Öğretim üyesine göre süz">
      <option value="">Tüm hocalar</option></select></label>
    <!-- ★ Faz 25/B1 — planında OLMAYAN dersi de aramak/eklemek için. -->
    <button class="ghost" id="katalogBtn">Katalogda ara</button>
    <div class="secmelibar" id="candPoolWrap" hidden><span class="meta">Havuz:</span><div class="radios" id="candPool"></div></div>
    <!-- ★ Faz 221 — havuz seçilince, derslerin haftalık konularından tema. -->
    <div class="secmelibar" id="candTemaWrap" hidden><span class="meta">Tema:</span><div class="radios" id="candTema"></div></div>
    <span class="candcount" id="candCount"></span>
  </div>
  <!-- ★ Faz 46: 390px'te tablo 418px — kutusunun içinde yana kayıyor ama
       kaydırılabildiğine dair hiçbir işaret yoktu (ölçüldü). Kenar solması
       "burada devamı var" diyor; tamamen kaydırınca kayboluyor ki yanlış
       ipucu vermesin. -->
  <div class="listwrap" id="candWrap" style="margin-top:12px">
    <table class="list" id="cands">
      <thead><tr><th>Puan</th><th>Ders</th><th>Plan</th><th>Kredi</th><th>AKTS</th>
        <th>Şube</th></tr></thead>
      <tbody></tbody>
    </table>
  </div>
</section>

<section class="card pad" id="blockSection">
  <div class="sechead"><div class="eyebrow">Darboğaz</div><div class="rule"></div></div>
  <h2 id="blockTitle">İkinci programda alınamayan dersler</h2>
  <div id="blockers"></div>
</section>

<!-- FAZ 12 — "başvurabilir miyim" (yapılacaklar 1.3) -->
<section class="card pad" id="basvuruSection" hidden>
  <div class="sechead"><div class="eyebrow">Başvuru</div><div class="rule"></div></div>
  <h2>Başvuru koşulları</h2>
  <!-- ★ 22.08.2026: bölüm iki satıra indi, ayrıntı pencereye taşındı.
       Şartlar + program tablosu sayfanın en uzun bölümüydü ve her açılışta
       oradaydı; oysa dönemde birkaç kez bakılan bir şey. -->
  <div class="basvuruline" id="basvuruSummary"></div>
  <div class="basvuruline" id="yataySummary"></div>
</section>

<!-- ★ Faz 155 — ders renkleri ayarı. -->
<dialog id="renkDlg"><div class="pad">
  <h2 style="margin-bottom:4px">Ders renkleri</h2>
  <div class="aciklama">Her ders kendi renginde gösterilir; rengin ailesi dersin
    hangi programdan olduğunu söyler. İsterseniz eski görünüme (program başına tek
    renk, derse göre açıklık) dönebilirsiniz.</div>
  <div class="radios" id="renkKip" role="group" aria-label="Renklendirme" style="margin-top:12px">
    <button type="button" data-kip="ders">Her derse ayrı renk</button>
    <button type="button" data-kip="program">Program başına tek renk</button>
  </div>
  <div id="renkAileler"></div>
  <p class="hint renknot">İki program aynı aileyi alamaz: seçtiğiniz aile başka bir
    programdaysa iki program ailelerini değiştirir. Seçim bu tarayıcıda saklanır.</p>
  <div class="toolbar" style="margin-top:16px">
    <button class="ghost" id="renkSifirla" type="button">Varsayılana dön</button>
    <button class="ghost" data-close type="button">Kapat</button>
  </div>
</div><button type="button" class="dlgx" data-close aria-label="Pencereyi kapat">×</button></dialog>

<!-- ★ Faz 271 — tema penceresi. Kartları `10g-tema.js` çiziyor. -->
<dialog id="temaDlg"><div class="pad">
  <h2 id="temaDlgBaslik">Tema</h2>
  <div class="aciklama">Renkleri, yazı tipini ve çizimleri değiştirir. Dersleriniz ve
    sayfaların düzeni aynı kalır.</div>
  <div class="temakartlar" id="temaKartlar" role="group" aria-labelledby="temaDlgBaslik"></div>
  <h3 class="temaduzen" id="temaDuzenBaslik">Açık ya da koyu</h3>
  <div class="radios" id="temaDuzen" role="group" aria-labelledby="temaDuzenBaslik">
    <button type="button" data-duzen="">Otomatik</button>
    <button type="button" data-duzen="light">Açık</button>
    <button type="button" data-duzen="dark">Koyu</button>
  </div>
  <p class="aciklama temanot">Otomatik, telefonunuzun ya da bilgisayarınızın ayarını izler.
    Seçim hemen uygulanır ve bu tarayıcıda saklanır.</p>
  <div class="toolbar" style="margin-top:16px">
    <button class="ghost" id="temaRenkler" type="button">Ders renkleri</button>
    <button class="ghost primary" data-close type="button">Tamam</button>
  </div>
</div><button type="button" class="dlgx" data-close aria-label="Pencereyi kapat">×</button></dialog>

<dialog id="basvuruDlg" class="wide"><div class="pad">
  <h2 id="basvuruDlgTitle" style="margin-bottom:4px">ÇAP planları</h2>
  <div class="aciklama">Yönergedeki şartlar mevcut durumunuzla karşılaştırılmaktadır.
    Başvuru kararı ilgili bölüme aittir; bu ekran yalnızca hazırlık amaçlıdır.</div>
  <div class="tabs" id="basvuruTabs" role="tablist" style="margin-top:12px"></div>
  <div id="basvuruBody"></div>
  <div class="toolbar" style="margin-top:16px">
    <button class="ghost" data-close>Kapat</button>
  </div>
</div><button type="button" class="dlgx" data-close aria-label="Pencereyi kapat">×</button></dialog>

<!-- ★★ FAZ 57 — MEZUNİYET YOL HARİTASI (yol haritası §2.1). Kademeler
     "en az kaç dönem" diyordu; burada kalan dersler dönem dönem yerleşiyor
     ve her programın tahmini bitişi yazıyor. Varsayımlar planın ÜSTÜNDE. -->
<section class="card pad" id="roadmapSection" hidden>
  <div class="sechead"><div class="eyebrow">Mezuniyet</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2>Yol haritası</h2>
    <button type="button" class="ibtn" data-ibilgi="roadmapBilgi" aria-expanded="false"
      aria-controls="roadmapBilgi" aria-label="Açıklamayı göster" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="roadmapBilgi" hidden>
    <div class="aciklama">Kalan dersler; önşart sırası, dönemlik kredi sınırı ve
      dersin açıldığı yarıyıl dikkate alınarak dönemlere yerleştirilmiştir.
      Hesaplamanın dayandığı varsayımlar aşağıda listelenmiştir.</div>
  </div>
  <div id="roadmapBody"></div>
</section>

<section class="card pad" id="tierSection">
  <div class="sechead"><div class="eyebrow">Önşart zinciri</div><div class="rule"></div></div>
  <div class="basliksatir">
    <h2 id="tierTitle">Kademeler</h2>
    <button type="button" class="ibtn" data-ibilgi="tierBilgi" aria-expanded="false"
      aria-controls="tierBilgi" aria-label="Açıklamayı göster" title="Açıklamayı göster">i</button>
  </div>
  <div class="ikutu" id="tierBilgi" hidden>
    <div class="aciklama">Her kademe en az bir dönem sürer; kademe sayısı
      programın tamamlanabileceği en kısa süreyi gösterir. <b>Çizgiler önşart
      bağlarını</b> gösterir: yukarıdaki ders geçilmeden aşağıdaki alınamaz. Bir
      derse basıldığında yalnızca o dersin zinciri kalır, ikinci basışta hepsi
      geri gelir. Zincirin zaten gösterdiği dolaylı önşartlar için ayrıca çizgi
      çizilmez. <b>Dönemler</b> seçilince aynı dersler ders planındaki yarıyıllara
      göre, seçmelilerle birlikte dizilir.</div>
  </div>
  <div class="tierlegend" aria-hidden="true">
    <span><i class="durak" data-s="DONE"></i> alınmış</span>
    <span><i class="durak" data-s="READY"></i> bu dönem alınabilir</span>
    <span><i class="durak" data-s="READY_KAPALI"></i> önşartı tamam, bu dönem alınamaz</span>
    <span><i class="durak" data-s="BLOCKED"></i> önşartı bekliyor</span>
    <span><i class="hatornek"></i> önşart bağı</span>
  </div>
  <!-- Her programın KENDİ zinciri (Faz 294: anadal da). -->
  <div id="zincirEtki" class="zinciretki" hidden></div>
  <div id="tierGroups" style="margin-top:14px"></div>
</section>

</main><!-- /icerik -->
</div><!-- /govde -->

<footer>
  Bu araç yalnızca bilgilendirme amaçlıdır; ders kaydına ilişkin kararlar için
  danışmanınıza ve OBS'ye başvurunuz.
  Şube ve kontenjan verisi <span id="gen" class="mono"></span> itibarıyla.
  <!-- ★ "Bu dosya notlarını içerir" YALNIZ gerçekten içeriyorsa yazılıyor:
       transkript girmemiş kişiye söylenince, girmediği bir veriyi sızdırdığını
       sanıyor. Uyarı her yerde tekrarlanınca da okunmaz oluyor. -->
  <span id="gizlilik"></span>
  <div id="kaynaklar" class="kaynaklar"></div>
  <!-- ★ Faz 193 — hata bildir / öneri gönder (GitHub issue, güvenli teşhisle). -->
  <div class="geribildirim"><button type="button" class="ghost mini" id="geriBildirimBtn">Hata bildir / öneri gönder</button></div>
</footer>
</div>

<dialog id="detail"><div class="pad" id="detailBody"></div><button type="button" class="dlgx" data-close aria-label="Pencereyi kapat">×</button></dialog>
<dialog id="setup"><div class="pad" id="setupBody"></div><button type="button" class="dlgx" data-close aria-label="Pencereyi kapat">×</button></dialog>

<script>
__UYGULAMA_JS__</script>
</body>
</html>
"""

# Faz 187 — CSS ve JS yerine konuyor. Statik sitede (`tools/site_kur.py`)
# şablon boş geliyor ve `arayuz/` pakete girmiyor: yer tutucu ya da dizin
# yoksa dokunma (tarayıcıdaki Python `render()`ı hiç çağırmıyor).
if "__UYGULAMA_JS__" in _TEMPLATE and ARAYUZ_DIZINI.is_dir():
    for _yer, _ad in _ARAYUZ_YERLERI:
        _TEMPLATE = _TEMPLATE.replace(_yer, _arayuz_metni(_ad), 1)
