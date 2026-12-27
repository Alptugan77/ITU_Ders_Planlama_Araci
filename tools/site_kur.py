#!/usr/bin/env python3
"""Statik site üretici — GitHub Pages için.

    python tools/site_kur.py            # site/ klasörünü kurar
    python -m http.server -d site 8000  # yerelde dene

## Neden Pyodide

Motorun tamamı **standart kütüphane** kullanıyor (`sqlite3`, `re`, `tomllib`,
`dataclasses`). Tarama modülleri (`httpx`, `selectolax`) motorda değil,
`sources/` altında. Bu yüzden motor JavaScript'e ÇEVRİLMEDEN tarayıcıda
çalışabiliyor: Pyodide, CPython'un WebAssembly derlemesi.

Çevirmek yerine taşımanın karşılığı somut:

* **Tek kod tabanı.** Önşart ayrıştırıcısı, puanlama, mevzuat kuralları tek
  yerde. JS'e çevirseydik iki motor olurdu ve bir kural birinde düzelip
  öbüründe düzelmezdi — üstelik hangisinin doğru olduğunu kimse bilmezdi.
* **Aynı testler.** 439 test web sürümünü de kapsıyor, çünkü aynı kod.
* **Bakım.** Mevzuat değişince `config/kurallar.toml` değişiyor; iki dilde
  iki kez uygulanmıyor.

Bedeli ~2.5s'lik ilk yükleme (Pyodide) — dönemde birkaç kez açılan bir araç
için kabul edilebilir.

## Gizlilik — sitenin varlık sebebi

★ Bu site **sunucusuz**. Ziyaretçinin notları:

* tarayıcısında hesaplanır (Pyodide sanal dosya sisteminde bir SQLite),
* tarayıcısında saklanır (IndexedDB),
* **hiçbir kişisel veri ya da ders tercihi dışarı gönderilmez** — kendi
  uygulama sunucumuz yok, kullanıcı veritabanı yok. Sitede yalnız herkese
  açık canlı kontenjan dosyası (`raw.githubusercontent.com/itu-helper/data`),
  isteğe bağlı tarayıcı içi Pyodide ve çerezsiz Cloudflare Web Analytics
  (`static.cloudflareinsights.com`) ağa çıkar; Pyodide paketlendiğinde dış
  CDN isteği atılmaz ve öğrenci verisi asla tarayıcı dışına çıkmaz.

Yayınlanan tek veri herkese açık ders kataloğu. Bu yüzden site tutulacak
kişisel veri üretmiyor: sızdıracak bir veritabanı yok.
"""
from __future__ import annotations

import gzip
import io
import json
import re
import shutil
import sqlite3
import struct
import subprocess
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # ilk_durum, js_kucult

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
PUBLIC_URL = "https://alptugan77.github.io/ITU_Ders_Planlama_Araci/"

# ★★ PYODIDE SÜRÜMÜ — TEK KAYNAK.
#
# 22.08.2026'da site yayında `ModuleNotFoundError: No module named 'sqlite3'`
# ile açılmadı. Sebep sürüm karışıklığıydı: yerelde `pyodide@latest` (314.x)
# ile test etmiştim, `app.js` ise CDN'de **0.28.3**'ü işaret ediyordu. İki
# ayrı çalışma ortamı:
#
#   0.28.3  → sqlite3 stdlib'de YOK, ayrı bir wheel olarak yükleniyor
#   314.x   → sqlite3 stdlib'e VENDOR EDİLMİŞ (python_stdlib.zip içinde)
#
# Motor `import sqlite3` ile ayakta; ilk sürümde açılış anında patlıyordu.
#
# Ders: **test edilen sürüm, yayınlanan sürüm olmalı.** Sürüm artık burada
# tek yerde duruyor; `app.js` onu manifest'ten okuyor, GitHub Actions da
# buradan alıyor. `tests/test_site.py` üçünün aynı kaldığını kilitliyor.
#
# Bu sürüm sqlite3'ü vendor ettiği için ek bir paket indirmeye gerek yok —
# çalışma anında CDN'e istek atmamak da gizlilik sözümüzün parçası.
PYODIDE_VERSION = "314.0.5"

# Tarayıcıya giden motor modülleri. Tarama (`sources/`, `pipeline`, `http`) ve
# masaüstüne özgü olanlar (`watch` — masaüstü bildirimi) DIŞARIDA: hem gereksiz
# hem bağımlılık taşıyorlar.
ENGINE = ["__init__", "aktarim", "basvuru", "bos_derslik", "canli_kontenjan", "ceviri", "changes", "config", "db", "declared",
          "ders_arama", "discover", "ders_katalog", "finaller", "gecmis_hoca", "gno_kurtarma", "intibak", "istek",
          "kayit_denetimi", "konu_arama", "konu_tema", "mezuniyet", "normalize",
          "not_sonrasi", "notlar", "pdf_transkript", "plans",
          "policy", "prereq", "progress", "recommend", "rules", "sequence", "server",
          "simge_sekli", "sinif", "student", "takvim_kapsami", "tasarim", "ui", "yatay_tahmin", "yaz_okulu", "yolharitasi"]
SCHEMA = ["schema.sql", "schema_user.sql"]
# Herkese ait yapılandırma. `settings.toml` ve `denklikler.toml` KİŞİSEL —
# siteye girmiyor; ziyaretçininki tarayıcısında oluşuyor.
CONFIG = ["kurallar.toml", "katalog-duzeltmeleri.toml", "akademik-takvim.toml"]


def _gereken_planlar(con: sqlite3.Connection) -> set[int]:
    """Her (anadal × ÇAP/yandal programı) çifti için yerel aracın "otomatik"
    seçeceği plan — `plans.ikinci_plan`in KENDİSİYLE hesaplanıyor ki site ile
    yerel araç ayrışamasın (17 bin çağrı, ~1 sn)."""
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import plans as PL

    eski, con.row_factory = con.row_factory, sqlite3.Row
    try:
        anadallar = [r[0] for r in con.execute(
            "SELECT DISTINCT program_code FROM plan WHERE plan_type='lisans'")]
        out: set[int] = set()
        for tip in ("cap", "yandal"):
            hedefler = [r[0] for r in con.execute(
                "SELECT DISTINCT program_code FROM plan WHERE plan_type=?", (tip,))]
            for h in hedefler:
                for a in anadallar:
                    p = PL.ikinci_plan(con, h, tip, a)
                    if p is not None:
                        out.add(p)
        return out
    finally:
        con.row_factory = eski


def prune(src: Path, dst: Path) -> dict:
    """Katalogdan tarayıcıya gerekmeyeni atar.

    ★ En büyük kazanç eski plan iterasyonları: OBS aynı program için yıl
    aralığı başına ayrı plan tutuyor ve yürürlükte olan yalnız biri.
    Hepsini indirmek ziyaretçiye kullanmayacağı veriyi ödetirdi.
    """
    shutil.copy(src, dst)
    con = sqlite3.connect(dst)
    stats = {}

    # ★★ Gruplama anahtarına HOST DAHİL — 22.08.2026'da eksik ÇAP programı
    # şikâyetinin sebebi buydu.
    #
    # ÇAP planları (anadal, hedef) ÇİFTİNE göre tanımlı: `TUMMUH_BLG`,
    # `INS_BLG`, `MAK_BLG`… Hepsi `program_code='BLG'`. Anahtar yalnız
    # (program, tip) olunca 27 farklı çift tek plana iniyordu: İnşaat
    # öğrencisi kendi `INS_BLG` planını sitede HİÇ bulamıyordu.
    #
    # Gerçek veride etkisi: 527 çift → 63. Planların %88'i siteye girmiyordu.
    # İterasyon seçimi hâlâ doğru (aynı çiftin yıl aralıkları arasından
    # yürürlükte olanı) ama artık ÇİFT BAŞINA yapılıyor.
    rows = con.execute(
        "SELECT id,program_code,plan_type,iteration,host_program_code FROM plan"
    ).fetchall()
    groups: dict[tuple, list] = {}
    for pid, prog, ptype, it, host in rows:
        groups.setdefault((host or "", prog, ptype), []).append((pid, it or ""))

    def rank(x):
        pid, it = x
        m = re.search(r"(\d{4})\s*-\s*\d{4}", it)
        # 'Sonrası' = açık uçlu, yürürlükte olan. Yoksa en yeni yıl aralığı.
        return (1 if "Sonras" in it else 0, int(m.group(1)) if m else 0, pid > 0, pid)

    keep = {max(items, key=rank)[0] for items in groups.values()}
    # ★★ FAZ 54 — otomatik seçimin İHTİYAÇ DUYDUĞU planlar da kalıyor.
    # Çift başına "yürürlükteki iterasyon" yetmiyor: aynı çiftin YENİ
    # iterasyonunun bağlı programlar listesi bazen bir anadalı DÜŞÜRÜYOR
    # (ör. `TUMMUH_MAD` 2023: ELE yok, 2018: ELE var). Yeni olanı tutup eskiyi
    # atınca o anadalın öğrencisi sitede başka bölümün planına düşüyordu —
    # yerel araçla site FARKLI plan seçiyordu (ölçüm: bu düzeltme olmadan
    # 5437 çiftin 272'si). Yerelin seçeceği her planı tutmak, ikisini
    # birebir aynı yapıyor.
    keep |= _gereken_planlar(con)
    con.executemany("DELETE FROM plan WHERE id=?",
                    [(r[0],) for r in rows if r[0] not in keep])
    con.execute("DELETE FROM plan_slot WHERE plan_id NOT IN (SELECT id FROM plan)")
    con.execute("DELETE FROM pool_option WHERE slot_id NOT IN (SELECT id FROM plan_slot)")
    stats["plan"] = f"{len(rows)} → {len(keep)}"
    stats["cift"] = len(groups)

    # Tarama geçmişi ve kalite raporları tarayıcıda kullanılmıyor.
    # ★ Faz 148 — `ingest_run`dan yalnız her adımın SON koşusu ve son BAŞARISI
    # kalıyor (kaynak durumu şeridi için); hata metni silinir (yerel yol ya da
    # sunucu ayrıntısı taşıyabilir).
    try:
        con.execute("""DELETE FROM ingest_run WHERE id NOT IN (
                         SELECT MAX(id) FROM ingest_run GROUP BY step
                         UNION SELECT MAX(id) FROM ingest_run WHERE status='ok' GROUP BY step)""")
        con.execute("UPDATE ingest_run SET message=NULL")
    except sqlite3.OperationalError:
        pass
    for t in ("lesson_snapshot", "snapshot_run", "quality_finding",
              "prereq_unparsed", "prereq_repair", "obs_program_ref"):
        try:
            con.execute(f"DELETE FROM {t}")
        except sqlite3.OperationalError:
            pass
    # ★★★ FAZ 54 — `plan_host_program` SİLİNİYORDU, ama motor onu KULLANIYOR.
    #
    # `plans.ikinci_plan` "otomatik" ÇAP/yandal planını öğrencinin ANADALINA
    # uygun planlar arasından seçiyor (ilk kullanıcı incelemesi A3) ve bunu
    # bu tablodan okuyor. Tablo boşken süzgeç hiçbir şey bulamıyor, kural
    # gereği süzmeden devam ediyor ve EN YENİ planı seçiyordu — hangi bölüm
    # için olursa olsun. Ölçüldü (23.09.2026): anadalına uygun planı olan
    # 5437 (anadal × ikinci program) çiftinin **1802'sinde (%33)** site başka
    # bölümün planını seçiyordu; HTAE + BLG → `ROS_BLG` (doğrusu `TUMMUH_BLG`).
    # A3 düzeltmesi yerelde çalışıyor, yayınlanan sitede HİÇ çalışmamıştı.
    # Yalnız kalan planların satırları tutuluyor (~5,5 bin satır).
    try:
        con.execute("DELETE FROM plan_host_program WHERE plan_id NOT IN (SELECT id FROM plan)")
    except sqlite3.OperationalError:
        pass

    # ★★ KİŞİSEL VERİ — `reference.sqlite3` "herkese açık katalog" diye
    # tasarlandı ama `declared.apply()` kullanıcının KENDİ denklik beyanlarını
    # buraya yazıyor (`confidence='user_declared'`). Yerelde sorun değil;
    # yayınlanınca "bu kişi GEO 220E aldı ve MAT 210E yerine saydırıyor"
    # demek olur — hangi dersleri aldığını ve ne talep ettiğini açık eder.
    #
    # İlk kurulumda gözden kaçtı ve sitede göründü. `.gitignore` bunu
    # yakalayamazdı: sızıntı dosya adında değil, dosyanın İÇİNDE.
    # Bu yüzden `tools/gizlilik_denetimi.py` artık kurulan siteyi de tarıyor.
    n = con.execute(
        "SELECT COUNT(*) FROM equivalence WHERE confidence='user_declared'"
    ).fetchone()[0]
    con.execute("""DELETE FROM equivalence_source WHERE equivalence_id IN
                     (SELECT id FROM equivalence WHERE confidence='user_declared')""")
    con.execute("DELETE FROM equivalence WHERE confidence='user_declared'")
    stats["kisisel_denklik_silindi"] = n

    # `source_url` yerel dosya yollarını taşıyor (/home/kullanici/...) —
    # kullanıcı adını sızdırır. Yayında gereksiz.
    try:
        con.execute("UPDATE equivalence SET source_url=NULL WHERE source_url LIKE '/%'")
    except sqlite3.OperationalError:
        pass
    sys.path.insert(0, str(ROOT / "src"))
    from itucap.normalize import ders_adlarini_duzelt
    stats["ders_adi_duzeltildi"] = ders_adlarini_duzelt(con)                # Faz 261
    con.commit()
    con.execute("VACUUM")
    # ★ Faz 38 — not dağılımı yayınlanan katalogu BÜYÜTÜYOR. 176 ders ~0,5 MB
    # ekledi; bütün katalog (`--hepsi`) çekilirse büyüme onlarca kat olur.
    # Sessiz büyüme, bir gün "site neden 30 MB" sorusuna cevapsız bırakırdı.
    try:
        stats["notdagilimi"] = con.execute(
            "SELECT COUNT(DISTINCT course_key) FROM grade_distribution").fetchone()[0]
    except sqlite3.OperationalError:
        stats["notdagilimi"] = 0
    # ★ Faz 150 — final takvimi: kaç şubenin sınavı katalogda.
    try:
        stats["final"] = con.execute(
            "SELECT COUNT(DISTINCT crn) FROM final_exam").fetchone()[0]
    except sqlite3.OperationalError:
        stats["final"] = 0
    # ★ Faz 147 — öbür mevsimin geçen yılki şubeleri (yol haritası saati).
    try:
        stats["onceki_donem"] = con.execute(
            "SELECT term || ' (' || COUNT(*) || ' şube)' FROM ref_lesson GROUP BY term"
        ).fetchone()
        stats["onceki_donem"] = stats["onceki_donem"][0] if stats["onceki_donem"] else "yok"
    except sqlite3.OperationalError:
        stats["onceki_donem"] = "yok"
    stats["ders"] = con.execute("SELECT COUNT(*) FROM course").fetchone()[0]
    stats["sube"] = con.execute("SELECT COUNT(*) FROM lesson").fetchone()[0]
    damga = (con.execute(
        "SELECT term FROM lesson WHERE term IS NOT NULL LIMIT 1").fetchone()
        or ("?",))[0]
    # ★ Faz 64 — uygulama "bu dönem"i şubelerin ÇEKİLDİĞİ günden alıyor
    # (ui._aktif_donem); günlük de aynısını yazsın. Damga farklıysa o da görünsün.
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import config as _config
    cekim = con.execute("SELECT MAX(updated_at) FROM lesson").fetchone()[0]
    gercek = _config.katalog_donemi(damga if len(damga) == 6 else "", cekim) or damga
    stats["donem"] = gercek + (f" (katalog damgası {damga})" if gercek != damga else "")
    con.close()
    return stats


def _check_pyodide(d: Path) -> None:
    """Paketlenen Pyodide beklediğimiz sürüm mü ve sqlite3 içeriyor mu?

    ★ İkinci kontrol, yayını bir kez düşüren hatanın kendisi. `import sqlite3`
    motorun her modülünde var; stdlib'de yoksa site açılış anında ölüyor ve
    bunu ancak tarayıcıda fark ediyoruz. Kurulum sırasında bakmak bedava.
    """
    import zipfile

    meta = d / "package.json"
    if meta.exists():
        v = json.loads(meta.read_text(encoding="utf-8")).get("version")
        if v != PYODIDE_VERSION:
            raise SystemExit(
                f"❌ pyodide sürümü uyuşmuyor: paket {v}, beklenen "
                f"{PYODIDE_VERSION}.\n"
                f"   Test edilen sürüm ile yayınlanan sürüm aynı olmalı.\n"
                f"   npm install pyodide@{PYODIDE_VERSION}")
    stdlib = d / "python_stdlib.zip"
    if stdlib.exists():
        with zipfile.ZipFile(stdlib) as z:
            if not any(n.startswith("sqlite3/") for n in z.namelist()):
                raise SystemExit(
                    f"❌ pyodide {PYODIDE_VERSION} sqlite3'ü vendor etmiyor.\n"
                    "   Motor `import sqlite3` ile ayakta; site açılmaz.\n"
                    "   sqlite3'ü vendor eden bir sürüm seç ya da wheel'i "
                    "pakete ekle.")


def _ui_sablonunu_soy(kaynak: str) -> str:
    """Statik sitede Pyodide'a giden `ui.py`'den `_TEMPLATE` gövdesini çıkarır.

    `index.html` kurulum sırasında zaten üretildi; tarayıcıdaki Python yalnız
    `UI.collect()`i çağırıyor, `UI.render()`ı asla çağırmıyor. ~728 KB'lık
    HTML/CSS/JS dizgesini `site/itucap/ui.py` içinde ikinci kez indirip WASM
    belleğinde tutmaya gerek yok.
    """
    isaret = '\n_TEMPLATE = r"""'
    bas = kaynak.find(isaret)
    if bas == -1:
        return kaynak
    son = kaynak.rfind('"""')
    if son <= bas + len(isaret):
        return kaynak
    return (kaynak[:bas]
            + '\n# Statik sitede index.html önden üretildi; şablon Pyodide paketine girmiyor.\n'
            + '_TEMPLATE = ""'
            + kaynak[son + 3:])


def _ceviri_soy() -> str:
    """Statik sitede Pyodide'a giden `ceviri.py`'yi hafifletir.

    İngilizce arayüz sözlüğü derleme sırasında `index.html` içine zaten
    gömüldü; tarayıcıdaki Python `UI.collect()` sırasında bu sözlüğü hiç
    okumuyor (~128 KB daha hafif açılış paketi).
    """
    return (
        '"""Statik site paketi — sözlük index.html içine gömülüdür."""\n'
        "from __future__ import annotations\n\n"
        "GUNLER: dict[str, str] = {}\n"
        "AYLAR: dict[str, str] = {}\n"
        "TAM: dict[str, str] = {}\n"
        "KALIPLAR: list[tuple[str, str]] = []\n"
        "SOZCUK: dict[str, str] = {}\n"
        "PARCA: list[tuple[str, str]] = []\n\n"
        "def paket() -> dict:\n"
        '    return {"tam": {}, "kaliplar": [], "parca": [], '
        '"gunler": {}, "aylar": {}, "sozcuk": {}}\n\n'
        "def paket_json() -> str:\n"
        '    return "{}"\n'
    )


def _font_yukle(boyut: int):
    from PIL import ImageFont
    for yol in (
        ROOT / "src" / "itucap" / "fonts" / "Geist-Variable.woff2",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ):
        if yol.exists():
            try:
                return ImageFont.truetype(str(yol), boyut)
            except OSError:
                continue
    return ImageFont.load_default()


def _duz_png_bayt(w: int, h: int, rgba: tuple[int, int, int, int]) -> bytes:
    """Pillow yoksa 1200×630 geçerli PNG üreten saf Python yedeği."""
    satir = b"\x00" + bytes(rgba) * w
    ham = zlib.compress(satir * h, 6)

    def _parca(tip: bytes, veri: bytes) -> bytes:
        crc = zlib.crc32(tip + veri) & 0xFFFFFFFF
        return struct.pack(">I", len(veri)) + tip + veri + struct.pack(">I", crc)

    return (
        b"\x89PNG\r\n\x1a\n"
        + _parca(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
        + _parca(b"IDAT", ham)
        + _parca(b"IEND", b"")
    )


def og_karti_uret(hedef: Path) -> Path:
    """Sosyal paylaşım (OpenGraph / Twitter) için 1200×630 tanıtım kartı üretir."""
    W, H = 1200, 630
    hedef.parent.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        hedef.write_bytes(_duz_png_bayt(W, H, (30, 30, 34, 255)))
        return hedef

    sys.path.insert(0, str(ROOT / "tools"))
    try:
        import simge_uret as SU
    finally:
        sys.path.pop(0)

    kart = Image.new("RGBA", (W, H), "#1E1E22")
    draw = ImageDraw.Draw(kart)

    # Hafif mimari ızgara arka plan
    for gx in range(48, W, 64):
        draw.line([(gx, 0), (gx, H)], fill="#25252B", width=1)
    for gy in range(48, H, 64):
        draw.line([(0, gy), (W, gy)], fill="#25252B", width=1)

    # Dış çerçeve kartı
    draw.rounded_rectangle([36, 36, W - 36, H - 36], radius=24, fill="#24242A", outline="#3B3B44", width=2)
    draw.rectangle([36, 112, 44, H - 112], fill="#9EBBF2")

    # Sol tarafa uygulama simgesi; çizimi üreteçle aynı (Faz 275).
    simge_248 = Image.open(io.BytesIO(SU.png(248))).convert("RGBA")
    kart.alpha_composite(simge_248, (94, (H - 248) // 2))

    # Sağ tipografi alanı
    tx = 394
    f_eyebrow = _font_yukle(22)
    f_title = _font_yukle(68)
    f_sub = _font_yukle(30)
    f_sub2 = _font_yukle(23)
    f_pill = _font_yukle(22)
    f_foot = _font_yukle(20)

    draw.text((tx, 108), "İSTANBUL TEKNİK ÜNİVERSİTESİ", font=f_eyebrow, fill="#9EBBF2")
    draw.text((tx, 148), "İTÜ DEPAR", font=f_title, fill="#F2F2F4")
    draw.text((tx, 238), "Ders Planlama & Mezuniyet Yol Haritası", font=f_sub, fill="#CFCFD6")
    draw.text((tx, 282), "Conflict-Free Scheduler & Degree Roadmap", font=f_sub2, fill="#9D9DA9")

    # Anadal / ÇAP / Yandal rozetleri
    px = tx
    py = 360
    for etiket, ton in (("Anadal · Major", "#6FCDB3"), ("ÇAP · Double Major", "#E3AE6C"), ("Yandal · Minor", "#C1ABED")):
        bbox = draw.textbbox((0, 0), etiket, font=f_pill)
        pw = (bbox[2] - bbox[0]) + 34
        draw.rounded_rectangle([px, py, px + pw, py + 44], radius=10, fill="#2E2E36", outline=ton, width=2)
        draw.text((px + 17, py + 9), etiket, font=f_pill, fill="#F2F2F4")
        px += pw + 14

    draw.line([(tx, 464), (W - 92, 464)], fill="#3B3B44", width=2)
    draw.text((tx, 488), "%100 Tarayıcıda · Sunucusuz · Kayıt Günü Çevrimdışı Hazır", font=f_foot, fill="#B5B5BF")

    kart.convert("RGB").save(hedef, format="PNG", optimize=True)
    return hedef


def build(pyodide_dir: Path | None = None) -> Path:
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import ui as UI

    ref = ROOT / "data" / "reference.sqlite3"
    if not ref.exists():
        raise SystemExit(f"❌ katalog yok: {ref}\n   Önce `make refresh` çalıştır.")

    if SITE.exists():
        shutil.rmtree(SITE)
    (SITE / "itucap").mkdir(parents=True)
    (SITE / "config").mkdir()

    for name in ENGINE:
        src_py = ROOT / "src" / "itucap" / f"{name}.py"
        dst_py = SITE / "itucap" / f"{name}.py"
        if name == "ui":
            dst_py.write_text(_ui_sablonunu_soy(src_py.read_text(encoding="utf-8")),
                              encoding="utf-8")
        elif name == "ceviri":
            dst_py.write_text(_ceviri_soy(), encoding="utf-8")
        else:
            shutil.copy(src_py, dst_py)
    for name in SCHEMA:
        shutil.copy(ROOT / "src" / "itucap" / name, SITE / "itucap" / name)
    for name in CONFIG:
        shutil.copy(ROOT / "config" / name, SITE / "config" / name)

    tmp = SITE / "_katalog.sqlite3"
    stats = prune(ref, tmp)
    stats["ders_icerik"] = ders_icerigini_ayir(tmp, SITE / DERS_ICERIK_DIZIN)
    stats["gecmis_hoca"] = gecmis_hocalari_ayir(tmp, SITE / GECMIS_HOCA_DIZIN)
    stats["kontenjan_gecmis"] = kontenjan_gecmisi_yaz(tmp, ROOT / "data" / "kontenjan-arsivi",
                                                      SITE / KONTENJAN_GECMIS_DOSYASI)
    raw = tmp.stat().st_size
    (SITE / "katalog.sqlite3.gz").write_bytes(
        # Damgasız: aynı katalog her kurulumda aynı bayt (Faz 251 — özeti
        # değişmesin; öğrencinin sayfası boşuna yeniden hesaplanmasın).
        gzip.compress(tmp.read_bytes(), 9, mtime=0))
    tmp.unlink()
    gz = (SITE / "katalog.sqlite3.gz").stat().st_size

    ilk_durum_yaz(SITE)
    (SITE / "index.html").write_text(
        surum_yaz(kabuk(UI), *surum_ozetleri(SITE)), encoding="utf-8")
    from js_kucult import yorumsuz
    for ad in ("app.js", "motor.js"):         # Faz 250 — motor.js: arka plan motoru
        (SITE / ad).write_text(yorumsuz((ROOT / "web" / ad).read_text(encoding="utf-8")),
                               encoding="utf-8")
    # Faz 130 — ana ekran simgesi ve tanımı (sayfanın yanında; `<head>`
    # göreli yolla istiyor). Çevrimdışı katman bunları da önbelleğe alıyor.
    for ad in UI.SIMGELER:
        shutil.copy(UI.SIMGE_DIZINI / ad, SITE / ad)
    # ★ Faz 271 — yazı tipleri ayrı dosya: yalnız kullanılan yüz iniyor. Lisans
    # metinleri (SIL OFL) yanlarında.
    (SITE / "fonts").mkdir()
    for yol in sorted(UI.font_dizini().iterdir()):
        if yol.suffix in (".woff2", ".txt"):
            shutil.copy(yol, SITE / "fonts" / yol.name)
    og_karti_uret(SITE / "og-card.png")
    (SITE / UI.WEB_MANIFEST).write_text(
        json.dumps(UI.web_manifest(), ensure_ascii=False, indent=2), encoding="utf-8")

    (SITE / "manifest.json").write_text(json.dumps({
        "engine": ENGINE, "config": CONFIG, "schema": SCHEMA,
        "pyodide": {"version": PYODIDE_VERSION,
                    "local": bool(pyodide_dir and pyodide_dir.exists())},
        "catalog": {"file": "katalog.sqlite3.gz", "bytes": gz, "raw": raw,
                    **{k: str(v) for k, v in stats.items()}},
        # ★★ FAZ 52 — İLERLEME ÇUBUĞU GERÇEK BAYTA BAĞLI. Eskiden adım
        # sayıyordu (6 adım, her biri %16,7); ölçüldü: yavaş bağlantıda
        # çubuk **68 saniye %16,7'de donuk** kaldı, sonra **%100'deyken
        # 4,7 sn** daha çalıştı. Adımlar eşit değil, çubuk da yalan
        # söylüyordu. Artık yükleyici hangi dosyadan kaç bayt beklediğini
        # buradan biliyor.
        "yuk": _beklenen_baytlar(pyodide_dir, SITE),
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    # GitHub Pages Jekyll'i atlasın (alt çizgiyle başlayan dosyaları yer).
    (SITE / ".nojekyll").write_text("", encoding="utf-8")

    if pyodide_dir and pyodide_dir.exists():
        _check_pyodide(pyodide_dir)
        shutil.copytree(pyodide_dir, SITE / "pyodide")
        print(f"   pyodide {PYODIDE_VERSION} pakete alındı (CDN'e istek yok)")
    else:
        print(f"   ⚠️  pyodide paketlenmedi — çalışma anında CDN'den "
              f"({PYODIDE_VERSION}) indirilecek.")
        print("      Yayında bunu yapma: her ziyaretçi üçüncü tarafa istek atar.")
    surumle(SITE)
    # Faz 60 — çevrimdışı katman EN SONDA: dosya listesi ve sürüm özeti
    # sitede gerçekten olanlardan (Pyodide dahil) çıkarılıyor.
    cevrimdisi_katman(SITE)

    print(f"✅ {SITE}")
    print(f"   katalog {raw/1e6:.1f} MB → gzip {gz/1e6:.1f} MB · "
          f"{stats['ders']} ders · {stats['sube']} şube · dönem {stats['donem']}")
    print(f"   plan {stats['plan']} (yürürlükteki iterasyon + otomatik seçimin gerektirdikleri)")
    print(f"   not dağılımı {stats.get('notdagilimi', 0)} ders "
          f"(`make notdagilimi` ile artar; katalog boyutunu büyütür)")
    print(f"   ders içeriği {stats.get('ders_icerik', 0)} ders "
          f"(`pipeline ders-icerik`; {DERS_ICERIK_DIZIN}/BRANŞ.json, istenince iner)")
    print(f"   geçmiş hocalar {stats.get('gecmis_hoca', 0)} ders "
          f"(`pipeline gecmis-hocalar`; {GECMIS_HOCA_DIZIN}/BRANŞ.json, istenince iner)")
    print(f"   final takvimi {stats.get('final', 0)} şube "
          f"(`make finaller`; yoksa programda final bölümü görünmez)")
    print(f"   dene: python -m http.server -d {SITE} 8000")
    return SITE


ILK_DURUM = "ilk-durum.json"


def ilk_durum_yaz(site: Path) -> bool:
    """★ Faz 251 — bölüm seçmemiş ziyaretçinin durumu (`tools/ilk_durum.py`).

    AYRI SÜREÇTE: hesap `config` yollarını değiştiriyor. Düşerse site yine
    kuruluyor; ilk ziyaret eski yoldan, yükleme ekranıyla açılır."""
    r = subprocess.run([sys.executable, str(Path(__file__).with_name("ilk_durum.py")),
                        str(site), str(site / ILK_DURUM)], capture_output=True, text=True)
    if r.returncode:
        print(f"   ⚠️  {ILK_DURUM} hesaplanamadı; ilk ziyaret yükleme ekranıyla "
              f"açılacak:\n{(r.stderr or r.stdout)[-600:]}")
        return False
    print(f"   {ILK_DURUM} {(site / ILK_DURUM).stat().st_size / 1e3:.0f} KB (ilk ziyaret hemen açılır)")
    return True


def surum_ozetleri(site: Path) -> tuple[str, str]:
    """(kod, katalog) özetleri. Biri değişince tarayıcıdaki kayıtlı durum
    gösterilip arkada yenileniyor (Faz 264; eskiden `kod` değişince atılıyor,
    her yayından sonra yükleme ekranı çıkıyordu). Arayüz (JS/CSS) bilerek dışarıda: durumu
    üreten motor değişmedikçe kayıt geçerli."""
    import hashlib
    kod = hashlib.sha256()
    for alt in ("itucap", "config"):
        for p in sorted((site / alt).glob("*")):
            if p.is_file():
                kod.update(f"{alt}/{p.name}".encode() + b"\0" + p.read_bytes())
    katalog = hashlib.sha256((site / "katalog.sqlite3.gz").read_bytes())
    return kod.hexdigest()[:12], katalog.hexdigest()[:12]


def surum_yaz(html: str, kod: str, katalog: str) -> str:
    """app.js ağ beklemeden okusun diye sayfanın içinde (manifest.json değil)."""
    im = '<meta charset="utf-8">'
    if not 0 <= html.find(im) < html.index("<style>"):
        raise SystemExit("❌ sayfanın başında charset satırı yok; sürüm yazılamadı")
    return html.replace(im, f'{im}\n<meta name="itucap-surum" content="{kod}.{katalog}">', 1)


def icerik_ozeti(bayt: bytes) -> str:
    """Dosyanın sürümlü adresindeki özet (`?v=`); `web/sw.js` aynısını hesaplıyor."""
    import hashlib
    return hashlib.sha256(bayt).hexdigest()[:16]


def surumle(site: Path) -> None:
    """★ Faz 268 — yayından yayına DEĞİŞMEYEN dosya yeniden inmesin.

    GitHub Pages'in ETag'i dosyanın içeriğine değil yayın anına bağlı: tek
    satırlık bir düzeltmeden sonra tarayıcı motoru, kataloğu ve Pyodide'i baştan
    indiriyordu. Artık adres içeriği söylüyor (`katalog.sqlite3.gz?v=…`).

    Zincir sayfadan başlıyor: `index.html` → `app.js?v=` → içine gömülü
    manifest → motor, katalog. Ağdan bir tek sayfa taze isteniyor.
    `yayin`: bütün sitenin özeti; açık sayfa kendi yayınını onunla tanıyor."""
    yol = site / "manifest.json"
    m = json.loads(yol.read_text(encoding="utf-8"))
    m["ozet"] = {p: icerik_ozeti((site / p).read_bytes()) for p in (
        m["catalog"]["file"], "motor.js", *(f"itucap/{f}.py" for f in m["engine"]),
        *(f"itucap/{f}" for f in m["schema"]), *(f"config/{f}" for f in m["config"]))}
    m["yayin"] = icerik_ozeti("".join(
        f"{p.relative_to(site).as_posix()}\0{icerik_ozeti(p.read_bytes())}\n"
        for p in sorted(site.rglob("*"))
        if p.is_file() and p.name not in ("sw.js", "manifest.json") and "pyodide" not in p.parts
    ).encode() + m["pyodide"]["version"].encode())
    yol.write_text(json.dumps(m, ensure_ascii=False, indent=2), encoding="utf-8")

    app, bos = site / "app.js", "const GOMULU = null;"
    metin = app.read_text(encoding="utf-8")
    sayfa = (site / "index.html").read_text(encoding="utf-8")
    etiket = '<script src="./app.js" async></script>'
    if metin.count(bos) != 1 or sayfa.count(etiket) != 1:
        raise SystemExit("❌ app.js ya da sayfadaki etiketi beklenen biçimde değil; site sürümlenemedi")
    app.write_text(metin.replace(bos, f"const GOMULU = {json.dumps(m, ensure_ascii=False, separators=(',', ':'))};"),
                   encoding="utf-8")
    (site / "index.html").write_text(
        sayfa.replace(etiket, etiket.replace("app.js", f"app.js?v={icerik_ozeti(app.read_bytes())}")), encoding="utf-8")


DERS_ICERIK_DIZIN = "ders-icerik"
GECMIS_HOCA_DIZIN = "gecmis-hoca"
KONTENJAN_GECMIS_DOSYASI = "kontenjan-gecmis.json"


def kontenjan_gecmisi_yaz(katalog: Path, arsiv: Path, hedef: Path) -> int:
    """★ Faz 211 — kayıt haftası kontenjan arşivinden (Faz 198, `kontenjan-arsivi`
    dalı; akış `data/kontenjan-arsivi`ye açıyor) bu dönemin ve geçen yılın aynı
    döneminin doluş geçmişi. Arşiv yoksa dosya da yok; sayfa sessiz kalıyor.
    Dönen: yazılan dönem sayısı."""
    if not arsiv.is_dir():
        return 0
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import donem_izleyici, kontenjan_arsivi
    con = sqlite3.connect(katalog)
    try:
        donem = donem_izleyici.katalog_donemi(con)
    finally:
        con.close()
    g = kontenjan_arsivi.gecmis(arsiv, donem)
    if not g["donemler"]:
        return 0
    hedef.write_text(json.dumps(g, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(g["donemler"])


def ders_icerigini_ayir(katalog: Path, hedef: Path) -> int:
    """★ Faz 196 — OBS ders katalog formlarını katalogdan çıkarıp branş başına
    JSON'a yazar (`ders-icerik/BLG.json`). Katalog dosyası her açılışta
    indiriliyor; ~2000 formun (~9 MB) oraya girmesi Faz 185'in telefon
    kazancını geri alırdı. Dönen: yazılan ders sayısı."""
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import ders_katalog
    con = sqlite3.connect(katalog)
    try:
        dosyalar = ders_katalog.brans_dosyalari(con)
        con.execute("DROP TABLE IF EXISTS ders_icerik")
        con.commit()
        con.execute("VACUUM")
    finally:
        con.close()
    n = 0
    if dosyalar:
        hedef.mkdir(parents=True, exist_ok=True)
    for brans, dersler in sorted(dosyalar.items()):
        (hedef / f"{brans}.json").write_text(
            json.dumps(dersler, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        n += len(dersler)
    if dosyalar:
        # ★ Faz 209 — konuya göre arama dizini; yalnız arama açılınca iner.
        from itucap import konu_arama
        (hedef / konu_arama.DIZIN_DOSYASI).write_text(
            json.dumps(konu_arama.dizin_kur(dosyalar), ensure_ascii=False,
                       separators=(",", ":")), encoding="utf-8")
        # ★ Faz 221 — seçmeli temaları (aday listesinde havuz seçilince iner).
        from itucap import konu_tema
        (hedef / konu_tema.TEMA_DOSYASI).write_text(
            json.dumps(konu_tema.temalar_kur(konu_arama.dizin_kur(dosyalar)), ensure_ascii=False,
                       separators=(",", ":")), encoding="utf-8")
    return n


def gecmis_hocalari_ayir(katalog: Path, hedef: Path) -> int:
    """★ Faz 222 — `gecmis_hoca` tablosunu katalogdan çıkarıp branş başına
    JSON'a yazar (`gecmis-hoca/BLG.json`, ~630 KB toplam); katalog her
    açılışta iniyor. Dönen: yazılan ders sayısı."""
    sys.path.insert(0, str(ROOT / "src"))
    from itucap import gecmis_hoca
    con = sqlite3.connect(katalog)
    try:
        dosyalar = gecmis_hoca.brans_dosyalari(con)
        con.execute("DROP TABLE IF EXISTS gecmis_hoca")
        con.commit()
        con.execute("VACUUM")
    finally:
        con.close()
    if dosyalar:
        hedef.mkdir(parents=True, exist_ok=True)
    for brans, dersler in sorted(dosyalar.items()):
        (hedef / f"{brans}.json").write_text(
            json.dumps(dersler, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return sum(len(d) for d in dosyalar.values())


def varsayilan_yuzler() -> set[str]:
    """Faz 271 — varsayılan temanın yazı tipi dosyaları. Çevrimdışı katman
    yalnız bunları baştan indiriyor; öteki temaların yüzü, tema seçilince
    `agOnce` ile önbelleğe giriyor."""
    from itucap import tasarim as T
    from itucap import ui as UI
    ortak = T.TASARIMLAR[T.TASARIM_VARSAYILAN]["ortak"]
    aileler = {d.split('"')[1] for a, d in ortak.items() if a.startswith("font-")}
    return {y[0] for y in UI._FONT_YUZLERI if y[1] in aileler}


def cevrimdisi_katman(site: Path) -> Path:
    """Faz 60 — `web/sw.js`i siteye yazar (fikirler Y.8, kayıt günü çevrimdışı).

    * `__SURUM__`: sitedeki dosyaların (Pyodide hariç) içerik özeti. Katalog ya
      da motor değişince önbellek adı değişiyor, eski kopya siliniyor — eski
      kataloğu yeni sürüm sanmak olmasın.
    * `__PYODIDE__`: sürüm; Pyodide önbelleği ancak sürüm değişince yenileniyor.
    * `__DOSYALAR__`: önbelleğe alınacak dosyalar — sitede GERÇEKTEN olanlar;
      sürümlenmişler (`surumle`) sürümlü adresiyle.
    * `__SAYFA_IZI__`: bu sürümün sayfasındaki app.js adresi. Kurulum, başka bir
      yayının sayfasını bu sürümün dosyalarıyla eşleştirmesin.
    """
    import hashlib
    metin = (ROOT / "web" / "sw.js").read_text(encoding="utf-8")
    dosyalar, ozetler, ozet = ["./"], {}, hashlib.sha256(metin.encode())
    tanim, sayfa = site / "manifest.json", site / "index.html"
    surumler = json.loads(tanim.read_text(encoding="utf-8")).get("ozet", {}) if tanim.exists() else {}
    iz = re.search(r"app\.js\?v=([0-9a-f]{16})", sayfa.read_text(encoding="utf-8")) if sayfa.exists() else None
    if iz:
        surumler["app.js"] = iz[1]
    for yol in sorted(p for p in site.rglob("*") if p.is_file()):
        goreli = yol.relative_to(site).as_posix()
        if goreli in ("sw.js", ".nojekyll"):
            continue
        # ★ Faz 196 / Faz 232 — isteğe bağlı yüklenen JSON dosyaları ilk
        # kurulumda topluca indirilmez (`ders-icerik/`, `gecmis-hoca/`,
        # `kontenjan-gecmis.json`); telefon yalnız açtığı dersi ister.
        # Faz 268 — sayfa "./" olarak zaten listede (iki kez iniyordu); kart
        # yalnız paylaşım önizlemesinde görünüyor.
        if not goreli.startswith(DERS_ICERIK_DIZIN + "/") and goreli not in ("index.html", "og-card.png") and not (
                goreli.startswith(GECMIS_HOCA_DIZIN + "/")
                or goreli == KONTENJAN_GECMIS_DOSYASI
                or (goreli.startswith("fonts/") and goreli[6:] not in varsayilan_yuzler())):
            dosyalar.append(goreli + (f"?v={surumler[goreli]}" if goreli in surumler else ""))
            if goreli not in surumler and not goreli.startswith(("pyodide/", "fonts/")):
                ozetler[goreli] = icerik_ozeti(yol.read_bytes())
        if not goreli.startswith("pyodide/"):
            ozet.update(goreli.encode() + b"\0" + yol.read_bytes())
    metin = (metin.replace("__SURUM__", ozet.hexdigest()[:12])
                  .replace("__PYODIDE__", PYODIDE_VERSION)
                  .replace("__SAYFA_IZI__", iz[0] if iz else "")
                  .replace("__OZETLER__", json.dumps(ozetler, ensure_ascii=False))
                  .replace("__DOSYALAR__", json.dumps(dosyalar, ensure_ascii=False)))
    hedef = site / "sw.js"
    hedef.write_text(metin, encoding="utf-8")
    return hedef


def _css_yorumsuz(html: str) -> str:
    """★ FAZ 155 — sitede `<head>` CSS'inin yorumları atılıyor.

    Yükleyiciden önceki baytın ~55 KB'ı (üçte biri) CSS yorumuydu: tasarım
    gerekçeleri kaynakta (`ui.py`) duruyor, ziyaretçiye inmesi gerekmiyor.
    Yalnız İLK `<style>` (sonda gömülü yazı tipleri dokunulmuyor). CSS'te
    yorum iç içe olamaz ve hiçbir dizgede `/*` geçmiyor (test bakıyor), yani
    en kısa eşleşme güvenli.
    """
    a = html.index("<style>") + len("<style>")
    b = html.index("</style>", a)
    return html[:a] + _css_kucult(html[a:b]) + html[b:]


def _css_kucult(css: str) -> str:
    """Yorumlar, yorumdan kalan boş satırlar ve ★ FAZ 179 — satır başı girintisi.

    Faz 176–178'den sonra yükleyiciden önceki bayt 150 KB sınırını 151 KB ile
    aştı (main kırmızıydı). Satır başındaki boşluk CSS'te hiçbir şey ifade
    etmiyor (dizge satır aşamaz); ~2 KB kazandırıyor. Yükleyicinin kendi
    `<style>`'ı (`_LOADER_CSS`) da artık yorumsuz iniyor (~1 KB).
    """
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"(?m)^[ \t]+", "", css)               # satır başı girintisi
    css = re.sub(r"\n[ \t]*(?=\n)", "", css)          # yorumdan kalan boş satırlar
    return css


def _betik_kucult(html: str) -> str:
    """★ Faz 251 — sayfanın içindeki betikler yorumsuz ve girintisiz iner
    (bkz. `js_kucult`). Yalnız niteliksiz `<script>`: app.js ayrı dosya."""
    from js_kucult import yorumsuz
    return re.sub(r"(<script>)(.*?)(</script>)", lambda m: m[1] + yorumsuz(m[2]) + m[3],
                  html, flags=re.S)


CSS_ERTELE_SINIRI = "#cssErteleSiniri{--ertele:1}"


def _css_ertele(html: str) -> tuple[str, str]:
    """★★ Faz 201 — `stil.css`'te sınırdan sonraki kuralları <head>'den alır.

    Yükleyiciden önce inen bayt (Faz 52 bütçesi 150 KB) her yeni özelliğin
    stiliyle büyüyordu: 09.12.2026'da ana dal 149,1 KB'tı, açık beş PR'ın
    stilleri birlikte ~3 KB ekliyordu. Sınırdan sonrası (yalnız pencere ve
    araç stilleri) yükleyicinin ARKASINDA ayrı bir <style> olarak geliyor:
    gövdedeki <style> kendinden sonraki içerikten önce işlendiği için arayüz
    stilsiz görünmüyor, kuralların sırası (öncelik) da aynı kalıyor.
    Döner: (sınırsız html, '<style>…</style>' ya da '')."""
    i = html.find(CSS_ERTELE_SINIRI)
    if i < 0:
        return html, ""
    son = html.find("</style>", i)
    if son < 0 or html.find("<style", i, son) >= 0:
        raise SystemExit("❌ CSS erteleme sınırı bir <style> bloğunun içinde değil.")
    return html[:i] + html[son:], f'<style id="ertelenmisStil">{html[i + len(CSS_ERTELE_SINIRI):son]}</style>'


STATIC_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' "
    "https://cdn.jsdelivr.net https://static.cloudflareinsights.com; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; "
    "font-src 'self' data:; "
    "connect-src 'self' blob: https://raw.githubusercontent.com "
    "https://cdn.jsdelivr.net https://cloudflareinsights.com; "
    "worker-src 'self' blob:; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'none'"
)


def kabuk(UI) -> str:
    """Statik sitenin `index.html`i: AYNI şablon, verisi sonradan yükleniyor.

    ★★ FAZ 52 — iki sıra değişti, ikisi de ölçümden:
      · yazı tipleri SONDA (bkz. `UI.render` fontlar_sonda): ~200 KB/s'de
        yükleyiciden önce 571 KB iniyordu → 3 sn beyaz sayfa;
      · `app.js` yükleyicinin HEMEN ARKASINDA ve `async`: eskiden sayfanın en
        sonundaydı, yani Pyodide indirmesi 835 KB'lık HTML bitmeden
        BAŞLAMIYORDU. `async` betik indikçe çalışıyor; arayüzü beslemeden önce
        DOM'un bitmesini kendisi bekliyor (`domHazir`).
    Ayrı bir işlev, çünkü test bu sırayı `build()` çalıştırmadan doğruluyor.
    """
    shell = _betik_kucult(_css_yorumsuz(UI.render({}, deferred=True, fontlar_sonda=True)))
    shell = shell.replace(
        '<meta charset="utf-8">',
        f'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="{STATIC_CSP}">',
        1,
    )
    og_eski = (
        '<meta property="og:image" content="icon-512.png">\n'
        '<meta name="twitter:card" content="summary">'
    )
    og_yeni = (
        f'<meta property="og:url" content="{PUBLIC_URL}">\n'
        f'<meta property="og:image" content="{PUBLIC_URL}og-card.png">\n'
        '<meta property="og:image:width" content="1200">\n'
        '<meta property="og:image:height" content="630">\n'
        '<meta property="og:image:alt" content="İTÜ DEPAR — Ders Planlama Aracı">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        f'<meta name="twitter:image" content="{PUBLIC_URL}og-card.png">'
    )
    if og_eski in shell:
        shell = shell.replace(og_eski, og_yeni, 1)
    # ★★ 24.09.2026 — SİTE YARI BOŞ AÇILDI. Eskiden `str.replace("<body>", …, 1)`
    # İLK "<body>" METNİNE yazıyordu; Faz 61'de bir CSS yorumu "<body>'ye"
    # diyordu ve yükleyici + app.js <style>'ın İÇİNE girdi — tarayıcı onları
    # metin saydı, app.js hiç istenmedi, veri hiç gelmedi. Artık GERÇEK etiket
    # hedefleniyor: `</head>` ile `<body>` yan yana, ve tam bir kez bulunmalı.
    bag = "</head>\n<body>"
    if shell.count(bag) != 1:
        raise SystemExit(f"❌ şablonda '</head><body>' sınırı tek değil ({shell.count(bag)}) "
                         "— yükleyici yanlış yere girerdi.")
    shell, ertelenen = _css_ertele(shell)
    # ★ Faz 271 — temaların tamamı yükleyicinin arkasında; yükleme ekranı yine
    # seçili temanın renginde açılsın diye yalnız kullandığı renkler önde.
    renkler = UI.TASARIM.css_tasarimlar(UI.TASARIM.YUKLEYICI_JETONLARI)
    yukleyici_css = _css_kucult(_LOADER_CSS.replace("<style>", f"<style>\n{renkler}", 1))
    out = shell.replace(bag, f'{yukleyici_css}</head>\n<body>{_loader_html(UI)}'
                             f'<script src="./app.js" async></script>{ertelenen}', 1)
    # ★ Cloudflare Web Analytics (çerezsiz, anonim ziyaretçi sayısı — yalnız yayınlanan statik sitede).
    cf_beacon = (
        '<!-- Cloudflare Web Analytics -->'
        '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" '
        'data-cf-beacon=\'{"token": "4c7ab1dbc0844ac285c1d1f328f354fa"}\'></script>'
        '<!-- End Cloudflare Web Analytics -->'
    )
    son = "</body>\n</html>"
    if out.count(son) == 1:
        out = out.replace(son, f"{cf_beacon}\n{son}", 1)
    elif "</body>" in out:
        idx = out.rfind("</body>")
        out = out[:idx] + f"{cf_beacon}\n" + out[idx:]
    return out


# Pyodide'ın açılışta çektiği dosyalar (314.0.5 için ölçüldü, 21.09.2026):
# `pyodide.mjs` ve `pyodide.asm.mjs` `import()` ile, gerisi `fetch` ile geliyor.
# Faz 250: `pyodide.js` değil `.mjs` — modül Worker'ı klasik betik açamıyor.
PYODIDE_DOSYALARI = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm",
                     "python_stdlib.zip", "pyodide-lock.json"]


def _beklenen_baytlar(pyodide_dir: Path | None, site: Path) -> dict:
    """Yükleyicinin indireceği her dosyanın boyu — çubuğun paydası.

    ⚠️ Anahtar, istek yolunun SONU: Pyodide pakete alınmadıysa CDN'den
    geliyor ve yolu farklı (`/pyodide/v314.0.5/full/…`); o yüzden Pyodide
    dosyaları yalnız ADIYLA tutuluyor. Pyodide bilinmiyorsa (paketlenmemiş
    ve yerelde yok) o dosyalar listede yok — yükleyici o bölümde adım
    kipine düşüyor, uydurma bir sayı göstermiyor.
    """
    dosyalar: dict[str, int] = {}
    if pyodide_dir and pyodide_dir.exists():
        for ad in PYODIDE_DOSYALARI:
            p = pyodide_dir / ad
            if p.exists():
                dosyalar[ad] = p.stat().st_size
    for alt in ("itucap", "config"):
        for p in sorted((site / alt).glob("*")):
            if p.is_file():
                dosyalar[f"{alt}/{p.name}"] = p.stat().st_size
    katalog = site / "katalog.sqlite3.gz"
    if katalog.exists():
        dosyalar[katalog.name] = katalog.stat().st_size
    return {"dosyalar": dosyalar, "toplam": sum(dosyalar.values())}


_LOADER_CSS = """
<style>
/* ★★ FAZ 52 — YÜKLEME EKRANI (kullanıcı 21.09.2026: "açılış ekranını
   güncelleyip yazıları büyütebilirsin — açılış ekranı dediğim yüklenme
   ekranı"). Ölçüm (önce):
     · izlenen tek satır (hangi adımda olduğu) 12px, GRİ, eş aralıklı,
     · çubuk 3px,
     · adımlar SAYILIYORDU, işler değil: yavaş bağlantıda çubuk 68 sn
       %16,7'de durdu, sonra %100'deyken 4,7 sn daha çalıştı.
   Şimdi: durum 19px ve koyu, çubuk 8px ve bayta bağlı, bayt + süre satırı,
   beş adımlık liste, hata olursa "Yeniden dene".
   ★ Faz 264 (kullanıcının iPhone'undan): ortalama `align-items` ile değil
   `margin:auto` ile — içerik ekrandan uzunsa `align-items:center` üstü
   kaydırılamayan bölgeye itiyor, uygulamanın adı ve durum satırı görünmüyordu.
   Kutular seçili temanın köşesi ve zemininde (`levha`, `hucre`). */
#yukleniyor{position:fixed;inset:0;z-index:99;display:flex;
  background:var(--ground);color:var(--ink);overflow:auto;
  padding:calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom))}
#yukleniyor .kutu{width:100%;max-width:560px;margin:auto}
#yukleniyor .yukBaslik{display:flex;align-items:center;gap:14px;margin-bottom:28px}
#yukleniyor .yukSimge{width:54px;height:54px;flex:none;border-radius:12px;overflow:hidden;
  box-shadow:0 2px 10px rgba(0,0,0,.18);display:block}
#yukleniyor .yukSimge svg{width:100%;height:100%;display:block}
#yukleniyor .yukAd{font-size:clamp(40px,9vw,56px);margin:0;line-height:1;
  font-family:var(--font-display);font-weight:700;
  letter-spacing:-.01em}
#yukleniyor .yukAd .kurum{color:var(--ink-3)}
#yukleniyor .acilim{font-size:14px;margin:8px 0 0}
/* Durum: izlenen asıl şey — büyük, koyu, canlı bölge. */
#yukleniyor .yukAdim{font-size:19px;font-weight:600;line-height:1.35;
  color:var(--ink);min-height:26px}
#yukleniyor .cubuk{height:10px;background:var(--surface-2);margin-top:14px;
  overflow:hidden;position:relative;border:1px solid var(--border);border-radius:var(--r-sm)}
/* Faz 280 — onda birlik bölmeler: çubuk bir cetvel, yüzde yazmadan okunuyor. */
#yukleniyor .cubuk::before{content:"";position:absolute;inset:0;z-index:1;
  background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),var(--ground) calc(10% - 1px) 10%)}
#yukleniyor .cubuk i{display:block;height:100%;width:0;background:var(--seal);
  transition:width .35s ease}
/* Bayt akmıyor ama iş sürüyor (derleme, hesap): kayan şerit — çubuk
   donmuş görünmesin. İndirme sırasında YOK: orada hareket bayttan geliyor,
   sahte hareket takılmayı gizlerdi. */
#yukleniyor .cubuk.calisiyor::after{content:"";position:absolute;inset:0;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),transparent);
  animation:yukKay 1.4s linear infinite}
@keyframes yukKay{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
#yukleniyor .yukSayi{font-family:var(--font-mono);font-size:14px;
  color:var(--ink-2);margin-top:9px;min-height:20px;
  font-variant-numeric:tabular-nums}
#yukleniyor .yukUyari{font-size:15px;line-height:1.5;color:var(--warn-ink);
  margin-top:8px}
/* ★ Faz 280 — kontrol listesi: kutu, iş, noktalı çizgi, sağda ölçü. Sağdaki sayı
   işin KENDİ sayısı: beklerken boyu, inerken inen / toplam, bitince süresi.
   İşaretler yazı değil çizim: eş aralıklı tiplerin bir kısmında "✓" yok, yedek
   yazı tipi onu "√" gibi çiziyordu. */
#yukleniyor .yukListe{list-style:none;margin:24px 0 0;padding:16px 0 0;
  border-top:1px solid var(--border);display:grid;gap:9px}
#yukleniyor .yukListe li{font-size:15px;color:var(--ink-2);display:flex;
  gap:8px;align-items:center}
#yukleniyor .yukListe li::before{content:"";width:17px;height:17px;flex:none;box-sizing:border-box;
  margin-right:3px;border:1.5px solid var(--ink-3);border-radius:min(var(--r-sm),5px)}
#yukleniyor .yukListe .sure{flex:1;display:flex;align-items:center;gap:8px;white-space:nowrap;
  font-weight:400;font-size:13px;color:var(--ink-2);font-family:var(--font-mono);
  font-variant-numeric:tabular-nums}
#yukleniyor .yukListe .sure::before{content:"";flex:1;min-width:14px;height:0;
  border-bottom:1.5px dotted var(--border-strong,var(--border))}
#yukleniyor .yukListe li[data-durum="simdi"]{color:var(--ink);font-weight:600}
#yukleniyor .yukListe li[data-durum="simdi"]::before{border-color:var(--seal);
  background:linear-gradient(var(--seal),var(--seal)) center/7px 7px no-repeat}
#yukleniyor .yukListe li[data-durum="simdi"] .sure{color:var(--ink)}
#yukleniyor .yukListe li[data-durum="bitti"]{color:var(--ink)}
#yukleniyor .yukListe li[data-durum="bitti"]::before{border:0;background:var(--anadal);
  -webkit-mask:var(--yuk-tik) center/100% no-repeat;mask:var(--yuk-tik) center/100% no-repeat}
#yukleniyor .yukListe li[data-durum="hata"]{color:var(--danger);font-weight:600}
#yukleniyor .yukListe li[data-durum="hata"]::before{border-color:var(--danger);
  background:linear-gradient(45deg,transparent 45%,var(--danger) 45% 55%,transparent 55%),
    linear-gradient(-45deg,transparent 45%,var(--danger) 45% 55%,transparent 55%)}
#yukleniyor{--yuk-tik:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 17 17'%3E%3Cpath fill-rule='evenodd' d='M3 0h11a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3zm4.2 12.9 6.4-6.9-1.6-1.5-4.9 5.3-2.2-2.1-1.5 1.6z'/%3E%3C/svg%3E")}
#yukKabin{margin:20px 0 0;padding:14px 16px;background:var(--hucre);
  border:1px solid var(--border);border-radius:var(--r-lg)}
#yukKabinBas{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;
  gap:2px 10px;margin-bottom:10px}
#yukKabinBas strong{font-size:13.5px;color:var(--ink)}
#yukKabinBas span{font-size:12px;color:var(--ink-2)}
#yukKabinListe{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.yukCip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;
  background:var(--ground);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12.5px}
.yukCip b{color:var(--ink);font-weight:600}
.yukCip code{font-family:var(--font-mono);color:var(--seal);font-size:12px}
#yukKabinKopya{font:inherit;font-size:14px;font-weight:600;min-height:44px;
  padding:0 16px;background:var(--seal);color:var(--on-seal);border:0;border-radius:var(--r);cursor:pointer}
/* Faz 251 — sayfa Python'u beklemeden açılacaksa yalnız ad görünsün. */
#yukleniyor.hemen .kutu>:not(.yukBaslik){visibility:hidden}
#yukleniyor #yukSonEkran:not([hidden]){display:block;margin:18px 0 0;padding:14px 16px;background:var(--levha);
  color:var(--levha-ink);border:1px solid color-mix(in oklab,var(--levha-ink) 14%,transparent);
  border-radius:var(--r-lg)}
#yukSonEkran .sonBas{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:8px}
#yukSonEkran .sonBas strong{font-size:18px}
#yukSonEkran .sonBas span{font-size:13px}
#yukSonEkran .sonListe{list-style:none;margin:0;padding:0;display:grid;gap:6px}
#yukSonEkran li{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;font-size:15px}
#yukSonEkran .sonSaat{font-family:var(--font-mono);font-size:14px}
#yukSonEkran .sonYer{font-size:14px}
@media (max-width:480px){
  #yukleniyor .yukSimge{width:46px;height:46px}}
#yukleniyor .gizlilik{font-size:16px;line-height:1.6;color:var(--ink-2);
  margin:26px 0 0}
#yukleniyor .gizlilik b{color:var(--anadal)}
#yukleniyor .yukHata{margin-top:20px;padding-top:14px;
  border-top:3px solid var(--danger)}
#yukleniyor .yukHata h2{font-size:21px;color:var(--danger);margin:0 0 6px}
#yukleniyor .yukHata p{font-size:15px;line-height:1.55;color:var(--ink-2);
  margin:0 0 12px}
#yukleniyor .yukHata code{font-family:var(--font-mono);
  font-size:13.5px;display:block;white-space:pre-wrap;word-break:break-word;
  color:var(--ink);background:var(--surface-2);border-radius:var(--r-sm);padding:8px 10px;margin:0 0 14px}
#yukleniyor .yukHata button{font:inherit;font-size:16px;font-weight:600;
  min-height:48px;padding:0 22px;background:var(--seal);color:var(--on-seal);
  border:0;border-radius:var(--r);cursor:pointer}
@media (prefers-reduced-motion:reduce){
  #yukleniyor .cubuk i{transition:none}
  #yukleniyor .cubuk.calisiyor::after{animation:none}}
/* Zorlanmış renk (Faz 51 dersi): dolu kısım ile kanal aynı renge düşmesin. */
@media (forced-colors:active){
  #yukleniyor .cubuk{border-color:CanvasText;background:Canvas}
  #yukleniyor .cubuk i{background:Highlight}
  #yukleniyor .cubuk::before,#yukleniyor .cubuk.calisiyor::after{display:none}
  #yukleniyor .yukListe li::before{forced-color-adjust:none}}
</style>
"""

# Adım adları app.js'teki `ASAMALAR` ile AYNI sırada — test ikisini eşliyor.
YUK_ASAMALARI = [("python", "Python çalışma ortamı"),
                 ("motor", "Motor dosyaları"),
                 ("katalog", "Ders kataloğu"),
                 ("veri", "Kayıtlı veriler"),
                 ("hesap", "Program hesaplanıyor")]


def _loader_html(UI) -> str:
    """Yükleme ekranı — ad TEK KAYNAKTAN (ui.AD_*). Eskiden "İTÜ ÇAP · YANDAL /
    Ders planlama" elle yazılıydı ve ad değişince (İTÜ DEPAR) burada eski
    kalıyordu. Artık uygulama başlığıyla aynı: kurum + kısaltma + vurgulu açılım.

    ★ Faz 52: ekran okuyucu için `role="status"` (adım değişince okunuyor)
    ve gerçek bir `role="progressbar"` (değeri app.js güncelliyor). Eskiden
    ikisi de yoktu — görmeyen kullanıcı 90 sn'lik bekleyişte hiçbir şey
    duymuyordu. Bayt satırı `aria-hidden`: saniyede iki kez değişiyor,
    okunsaydı gürültü olurdu.
    """
    adimlar = "".join(
        f'<li data-a="{a}" data-durum="bekliyor">{ad}<span class="sure"></span></li>'
        for a, ad in YUK_ASAMALARI)
    return f"""
<div id="yukleniyor" aria-busy="true"><div class="kutu">
  <div class="yukBaslik">
    <span class="yukSimge" aria-hidden="true">{UI.simge_svg_inline()}</span>
    <div>
      <h1 class="yukAd"><span class="kurum">{UI.AD_KURUM}</span> {UI.AD_KISA}</h1>
      <div class="acilim">{UI.acilim_html()}</div>
    </div>
  </div>
  <div class="yukAdim" id="yukAdim" role="status" aria-live="polite">Başlıyor…</div>
  <div class="cubuk" id="yukCubukKap" role="progressbar"
       aria-label="Yükleme ilerlemesi" aria-valuemin="0" aria-valuemax="100"
       aria-valuenow="0"><i id="yukCubuk"></i></div>
  <div class="yukSayi" id="yukSayi" aria-hidden="true"></div>
  <div class="yukUyari" id="yukUyari" hidden></div>
  <!-- Hata, durumun HEMEN ALTINDA: gizlilik notunun arkasında kalsaydı
       telefonda "Yeniden dene" ilk ekrandan taşabilirdi. -->
  <div class="yukHata" id="yukHata" hidden></div>
  <!-- Faz 214: programın son hâli, Python inmeden (app.js sonEkranGoster). -->
  <section id="yukSonEkran" class="bgsimdi" hidden aria-label="Son programınız"></section>
  <ol class="yukListe" id="yukListe">{adimlar}</ol>
  <aside id="yukKabin" hidden></aside>
  <p class="gizlilik"><b>Notlarınız tarayıcınızın dışına çıkmaz.</b>
     Bu sitenin bir sunucusu bulunmamaktadır: hesaplamalar cihazınızda yapılır,
     girilen notlar yalnızca bu tarayıcıda saklanır. Yayımlanan tek veri,
     herkese açık ders kataloğudur.</p>
</div></div>
"""


if __name__ == "__main__":
    pyo = None
    if len(sys.argv) > 1:
        pyo = Path(sys.argv[1])
    build(pyo)
