"""Faz 178 — Kaydedilen dersler için hafta bazlı görsel, dosya ve çalışma alanı.

Test kapsamı:
- `schema_user.sql` `course_material` tablosu ve `student.py` CRUD + doğrulama
- `server.py` `/api/materyal/*` yönlendirmesi ve hızlı `dispatch` (snapshot yok)
- `YEREL_ANAHTARLAR` / `YEDEK_YEREL_ANAHTARLAR` birebir eşleşmesi (`haftalikCalisma`)
- `#calismaSection`, `SECTIONS`, `RAY_SIMGE`, `renderSaved`, `courseDialog`, `paletVerisi`
- Node.js birim testleri (akademik takvim haftaları, dosya türleri, arama/süzme)
- Playwright canlı vitrin: görsel + kod dosyası ekleme, kalıcılık (IndexedDB), önizleme, silme ve İngilizce/mobil
"""

from __future__ import annotations

import base64
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import ceviri, config, db, declared, policy as POL, server, student as ST, ui as UI

ROOT = Path(__file__).resolve().parents[1]
_HTML = UI.kaynak()

# Geçerli 1x1 RGB PNG baytları
_PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


@pytest.fixture(autouse=True)
def no_real_waivers(monkeypatch, tmp_path):
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")


def _blok(bas: str, son_fn: str) -> str:
    i = _HTML.index(bas)
    j = _HTML.index(son_fn, i)
    return _HTML[i:j]


def _node(kod: str) -> dict:
    out = subprocess.check_output(["node", "-e", kod], text=True, timeout=120)
    return json.loads(out.strip().splitlines()[-1])


# ===================================================== Backend SQLite & API
def test_schema_ve_allowlist_eslesmesi():
    sql = (ROOT / "src" / "itucap" / "schema_user.sql").read_text(encoding="utf-8")
    assert "CREATE TABLE IF NOT EXISTS course_material" in sql
    assert "ix_material_lookup" in sql

    app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")
    k_ui = re.findall(r'"([^"]+)"', re.search(
        r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", _HTML).group(1))
    k_app = re.findall(r'"([^"]+)"', re.search(
        r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", app_js).group(1))
    assert tuple(k_ui) == ST.YEREL_ANAHTARLAR
    assert k_ui == k_app and "haftalikCalisma" in k_ui


def test_student_material_crud_ve_guvenlik(tmp_path):
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    sid = ST.ensure_student(ucon, "ben")
    try:
        png_b64 = base64.b64encode(_PNG_1X1).decode("ascii")
        meta = ST.save_material(
            ucon, sid,
            mat_id="mat_tahta_01",
            term="202710",
            course_code="blg223e",
            week_no=3,
            file_name="../../gizli/tahta.png",
            mime_type="image/png",
            data_b64="data:image/png;base64," + png_b64,
        )
        assert meta["id"] == "mat_tahta_01"
        assert meta["course"] == "BLG 223E"
        assert meta["week"] == 3
        assert meta["name"] == "tahta.png"                  # path traversal temizlendi
        assert meta["size"] == len(_PNG_1X1)

        okunan = ST.load_material(ucon, sid, "mat_tahta_01")
        assert okunan is not None
        assert okunan["name"] == "tahta.png"
        assert base64.b64decode(okunan["dataB64"]) == _PNG_1X1

        liste = ST.list_materials(ucon, sid, "202710")
        assert len(liste) == 1 and "dataB64" not in liste[0]

        # Hatalı girdiler reddedilir
        with pytest.raises(ValueError):
            ST.save_material(ucon, sid, mat_id="../bad", term="202710",
                             course_code="BLG 223E", week_no=1,
                             file_name="x.png", mime_type="image/png", data_b64=png_b64)
        with pytest.raises(ValueError):
            ST.save_material(ucon, sid, mat_id="mat_99", term="202710",
                             course_code="BLG 223E", week_no=17,
                             file_name="x.png", mime_type="image/png", data_b64=png_b64)
        dev_b64 = base64.b64encode(b"x" * (ST.MATERYAL_MAX_BAYT + 1)).decode("ascii")
        with pytest.raises(ValueError):
            ST.save_material(ucon, sid, mat_id="mat_big", term="202710",
                             course_code="BLG 223E", week_no=1,
                             file_name="big.bin", mime_type="application/octet-stream",
                             data_b64=dev_b64)

        assert ST.delete_material(ucon, sid, "mat_tahta_01") is True
        assert ST.load_material(ucon, sid, "mat_tahta_01") is None
        assert ST.delete_material(ucon, sid, "mat_tahta_01") is False
    finally:
        ucon.close()


def test_server_materyal_dispatch_ve_salt_okunur(tmp_path, monkeypatch):
    (tmp_path / "config").mkdir()
    (tmp_path / "config" / "settings.toml").write_text(
        '[student]\nanadal_program = "BLG"\nsecond_kind = "yok"\nprogram_codes = ["BLG"]\ndonem = 3\n',
        encoding="utf-8",
    )
    shutil.copy(ROOT / "config" / "kurallar.toml", tmp_path / "config" / "kurallar.toml")
    monkeypatch.setattr(config, "ROOT", tmp_path)
    monkeypatch.setattr(config, "REF_DB", tmp_path / "ref.sqlite3")
    monkeypatch.setattr(config, "USER_DB", tmp_path / "user.sqlite3")
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(POL, "DEFAULT_PATH", tmp_path / "config" / "kurallar.toml")

    rcon = db.connect(config.REF_DB, "schema.sql")
    rcon.close()
    ucon = db.connect(config.USER_DB, "schema_user.sql")
    ST.ensure_student(ucon, "ben")
    ucon.close()

    assert "/api/materyal/oku" in server.READ_ONLY_PATHS
    assert "/api/materyal/liste" in server.READ_ONLY_PATHS
    assert "/api/materyal/kaydet" not in server.READ_ONLY_PATHS
    assert "/api/materyal/sil" not in server.READ_ONLY_PATHS

    st = server.State(label="ben")
    try:
        monkeypatch.setattr(
            st, "snapshot",
            lambda: (_ for _ in ()).throw(AssertionError("snapshot çağrılmamalı")),
        )
        pdf_b64 = base64.b64encode(b"%PDF-1.4\n%test\n").decode("ascii")
        res = st.dispatch("/api/materyal/kaydet", {
            "mat_id": "m_srv_01",
            "term": "202710",
            "course_code": "BLG 223E",
            "week_no": 1,
            "file_name": "hafta1_not.pdf",
            "mime_type": "application/pdf",
            "data_b64": pdf_b64,
        })
        assert set(res) == {"materyal"}
        assert res["materyal"]["name"] == "hafta1_not.pdf"

        liste = st.dispatch("/api/materyal/liste", {"term": "202710"})
        assert len(liste["items"]) == 1 and liste["items"][0]["id"] == "m_srv_01"

        okunan = st.dispatch("/api/materyal/oku", {"mat_id": "m_srv_01"})
        assert okunan["materyal"]["dataB64"] == pdf_b64

        sil = st.dispatch("/api/materyal/sil", {"mat_id": "m_srv_01"})
        assert sil == {"deleted": True}
        assert st.dispatch("/api/materyal/liste", {"term": "202710"}) == {"items": []}
    finally:
        st.con.close()
        st.ucon.close()


# ============================================== HTML, gezinme, çeviri
def test_arayuz_baglantilari_ve_ceviri():
    for isaret in (
        '<section class="card pad" id="calismaSection" hidden>',
        '["calismaSection", "Haftalık çalışma", "BU DÖNEM", "Çalışma", true]',
        'calismaSection: "M',
        'data-git="calismaSection"',
        'id="savedCalisma"',
        'id="calismaAcBtn"',
        'body.kurulum #calismaSection',
        '#calismaSection',
        'calismaToplamDosyaSayisi()',
    ):
        assert isaret in _HTML, f"Eksik bağlantı: {isaret}"

    pak = ceviri.paket()
    for tr in (
        "Haftalık çalışma",
        "Genel / İzlence",
        "Vize hazırlık",
        "Final hazırlık",
        "Ders notu",
        "Tahta / Slayt",
        "Görsel / dosya ekle",
        "Büyük görselleri küçült (>1.5 MB)",
        "Arşiv indir",
        "Arşiv yükle…",
        "Çalışıldı ✓",
        "Tekrar edilecek",
    ):
        assert tr in pak["tam"], f"ceviri.py eksik: {tr}"


# ===================================================== Node.js birim testleri
def test_js_haftalar_dosya_turu_ve_suzgecte():
    from itucap import takvim_kapsami as TK
    ak, kt = TK.yukle()
    takvim = _blok("const AKADEMIK_TAKVIM =", "\n/** Bugün")
    calisma = _blok("/* ★★ FAZ 178 — HAFTALIK ÇALIŞMA", "\nconst CALISMA_IDB_ADI")
    calisma += _blok("function hosgorKatla(", "\n/** Optimal string alignment")          # Faz 284
    onek = (
        f"const __AKADEMIK_TAKVIM__ = {json.dumps(ak, ensure_ascii=False)};\n"
        f"const __KAYIT_TAKVIMI__ = {json.dumps(kt, ensure_ascii=False)};\nconst __DIGER_TAKVIM__ = [];\n"
    )
    senaryo = r"""
    const DATA = {term: "202710"};
    const oncekiDersler = () => [];
    const depo = {};
    const localStorage_get = k => depo[k] || null;
    const localStorage_set = (k, v) => { depo[k] = String(v); };

    const g10 = calismaHaftaAraliklari("202710");
    const bil = calismaHaftaAraliklari("209999");

    const turler = {
      png: dosyaTuruBelirle("tahta.PNG", "image/png"),
      jpg: dosyaTuruBelirle("slayt.jpeg", "image/jpeg"),
      svg: dosyaTuruBelirle("ikon.svg", "image/svg+xml"),
      pdf: dosyaTuruBelirle("notlar.pdf", "application/pdf"),
      py: dosyaTuruBelirle("cozum.py", "text/x-python"),
      pptx: dosyaTuruBelirle("hafta3.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
      zip: dosyaTuruBelirle("kodlar.zip", "application/zip"),
      bin: dosyaTuruBelirle("bilinmeyen.dwg", ""),
    };

    const boyutlar = [boyutFormatla(512), boyutFormatla(2048), boyutFormatla(2.5 * 1024 * 1024)];

    calismaHaftaGuncelle("BLG 223E", 1, {durum: "calisildi", konu: "Bağlı Listeler", not: "Sınavda çıkar"});
    calismaDosyaMetaEkle("BLG 223E", 1, {id: "m1", name: "tahta1.png", mime: "image/png", size: 2048, tag: "tahta", aciklama: "Salı tahtası"});
    calismaDosyaMetaEkle("BLG 223E", 1, {id: "m2", name: "odev1.py", mime: "text/plain", size: 1024, tag: "odev"});
    calismaHaftaGuncelle("BLG 223E", 2, {durum: "tekrar", konu: "Yığınlar"});

    const oz = calismaDersOzet("BLG 223E");
    const top = calismaToplamDosyaSayisi();
    const w1 = calismaHaftaKaydi("BLG 223E", 1, false);
    const w2 = calismaHaftaKaydi("BLG 223E", 2, false);
    const arama1 = calismaHaftaEslesirMi(w1, "1. Hafta", "gorselli", "bağlı");
    const arama2 = calismaHaftaEslesirMi(w2, "2. Hafta", "gorselli", "");
    const arama3 = calismaHaftaEslesirMi(w2, "2. Hafta", "tekrar", "yığın");

    calismaDosyaMetaSil("BLG 223E", 1, "m1");
    calismaDosyaMetaSil("BLG 223E", 1, "m2");
    calismaHaftaGuncelle("BLG 223E", 1, {durum: "yok", konu: "", not: ""});
    const temizMi = !(JSON.parse(depo.haftalikCalisma || "{}")["202710"] || {})["BLG 223E"].weeks["1"];

    console.log(JSON.stringify({g10, bil, turler, boyutlar, oz, top, arama1, arama2, arama3, temizMi}));
    """
    r = _node(onek + takvim + "\n" + calisma + "\n" + senaryo)
    # 2026-11-16..2026-11-20 ara tatil haftası atlanmalı: 8. hafta 2026-11-23'ten başlar
    assert r["g10"]["8"]["bas"] == "2026-11-23"
    assert r["g10"]["1"]["bas"] == "2026-09-28"
    assert r["bil"] == {}
    assert r["turler"] == {
        "png": "gorsel", "jpg": "gorsel", "svg": "belge", "pdf": "pdf",
        "py": "metin", "pptx": "slayt", "zip": "arsiv", "bin": "belge",
    }
    assert r["boyutlar"] == ["512 B", "2 KB", "2.5 MB"]
    assert r["oz"]["dosyaSayisi"] == 2 and r["oz"]["gorselSayisi"] == 1
    assert r["oz"]["belgeSayisi"] == 1 and r["oz"]["calisilanHafta"] == 1
    assert r["oz"]["tekrarHafta"] == 1 and r["top"] == 2
    assert r["arama1"] is True and r["arama2"] is False and r["arama3"] is True
    assert r["temizMi"] is True


# ============================================== Playwright canlı vitrin
_CANLI = r'''
import base64, json, os, sys
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
png_path = Path("tahta_foto.png")
png_path.write_bytes(base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
))
py_path = Path("ornek_not.py")
py_path.write_text("# Hafta 1 Notu\ndef selam(ad):\n    return '<safe>' + ad\n", encoding="utf-8")

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    hatalar = []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)

    # Önce programı kaydet ki Kaydedilen program (#savedSection) dolsun ve oradan geçelim
    if pg.evaluate("() => !!document.querySelector('#savePicks') && !document.querySelector('#savePicks').hidden"):
        pg.click("#savePicks"); pg.wait_for_timeout(1500)
    pg.evaluate("() => gorunumAc('savedSection')"); pg.wait_for_timeout(300)
    ilk_ders = pg.evaluate("() => document.querySelector('#savedList [data-calisma-ders]').dataset.calismaDers")
    pg.click("#savedList [data-calisma-ders]"); pg.wait_for_timeout(300)
    gorunum = pg.evaluate("() => GORUNUM")
    aktif = pg.evaluate("() => CALISMA_AKTIF_DERS")

    # 1. Hafta'ya hem PNG görseli hem Python kodu yükle, konu & not yaz, çalışıldı işaretle
    h1 = "#calismaBody [data-calisma-hafta='1']"
    # ★ Faz 179 — dönem içindeyken yalnız BU haftanın kartı açık geliyor (calismaAcikSet);
    # test 1. haftayı kendisi açıyor, yoksa sonucu takvim gününe bağlıydı.
    pg.evaluate("(s) => { const d = document.querySelector(s); if(d) d.open = true; }", h1)
    pg.click(h1 + " [data-calisma-durum='calisildi']")
    pg.fill(h1 + " [data-calisma-konu='1']", "Ağaç Yapıları")
    pg.fill(h1 + " [data-calisma-not='1']", "BFS ve DFS karmaşıklığı O(V+E)")
    pg.locator(h1 + " [data-calisma-not='1']").blur()
    pg.select_option(h1 + " [data-calisma-tur='1']", "tahta")
    pg.fill(h1 + " [data-calisma-aciklama='1']", "Salı tahtası")
    pg.set_input_files(h1 + " [data-calisma-girdi='1']", [str(png_path), str(py_path)])
    # Dosyalar IndexedDB'ye yazılıp kart yeniden çiziliyor; yavaş CI makinesinde
    # sabit 800 ms yetmedi (PR #80): resmin gerçekten yüklenmesini bekle.
    pg.wait_for_function("""() => { const i = document.querySelector("#calismaBody img[data-calisma-img]");
      return !!(i && i.src.startsWith('blob:') && i.complete && i.naturalWidth > 0); }""", timeout=20000)

    yuklenen = pg.evaluate("""() => {
      const img = document.querySelector("#calismaBody img[data-calisma-img]");
      const kod = document.querySelector("#calismaBody .calismadosyaad");
      const durum = document.querySelector("#calismaBody [data-calisma-hafta='1'] .calismadurum");
      return {
        imgSrc: img ? img.src : "",
        imgOk: !!(img && img.complete && img.naturalWidth > 0),
        kodAd: kod ? kod.textContent.trim() : "",
        durum: durum ? durum.textContent.trim() : "",
      };
    }""")

    # Görsel lightbox önizleme + metin dosya önizleme
    pg.click(h1 + " [data-calisma-onizle]"); pg.wait_for_timeout(300)
    lightbox_ok = pg.evaluate("() => !!document.querySelector('#detail[open] .calismaonizleimg')")
    pg.evaluate("() => document.querySelector('#detail').close()")
    pg.click(h1 + " [data-calisma-belge]"); pg.wait_for_timeout(300)
    kod_onizle = pg.evaluate("() => (document.querySelector('#detail[open] .calismakodkutu') || {}).textContent || ''")
    pg.evaluate("() => document.querySelector('#detail').close()")

    # Tam sayfa yenileme sonrasında IndexedDB'den geri yükleme
    pg.reload(wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => gorunumAc('calismaSection')")
    # Faz 290: yenilemeden sonra günün dersi seçili ve yalnız bu haftanın kutusu
    # açık; görsel test dersinin 1. haftasında
    pg.click(f'[data-calisma-sec-ders="{aktif}"]')
    pg.evaluate("document.querySelector(\"#calismaBody [data-calisma-hafta='1']\").open = true")
    pg.wait_for_function("""() => { const i = document.querySelector("#calismaBody img[data-calisma-img]");
      return !!(i && i.src.startsWith('blob:') && i.complete && i.naturalWidth > 0); }""", timeout=20000)
    yenile_sonrasi = pg.evaluate("""() => {
      const img = document.querySelector("#calismaBody img[data-calisma-img]");
      const konu = document.querySelector("#calismaBody [data-calisma-konu='1']");
      return {
        imgOk: !!(img && img.src.startsWith('blob:') && img.complete && img.naturalWidth > 0),
        konu: konu ? konu.value : "",
      };
    }""")

    # İki adımlı silme (.calismadosya satırını sil)
    sil = pg.locator(h1 + " .calismadosya [data-calisma-sil]")
    sil.click(); sil.click(); pg.wait_for_timeout(500)
    kalan_belge = pg.locator(h1 + " .calismadosya").count()

    # İngilizce + mobil (390x844) taşma ve sayfa hatası kontrolü
    pg.click("#dilBtn"); pg.wait_for_timeout(500)
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
    en_mobil = pg.evaluate("""() => ({
      baslik: (document.querySelector('#calismaSection h2') || {}).textContent.trim(),
      tasma: document.documentElement.scrollWidth - innerWidth,
    })""")

    print("SONUC:" + json.dumps({
      "ilkDers": ilk_ders, "gorunum": gorunum, "aktif": aktif,
      "yuklenen": yuklenen, "lightboxOk": lightbox_ok,
      "kodOnizle": "def selam" in kod_onizle and "<safe>" in kod_onizle,
      "yenile": yenile_sonrasi, "kalanBelge": kalan_belge,
      "enMobil": en_mobil, "hatalar": hatalar,
    }))
    b.close()
h.shutdown()
'''


def test_canli_vitrin_haftalik_calisma(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(ROOT / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(ROOT / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI)
    betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    satir = [s for s in r.stdout.splitlines() if s.startswith("SONUC:")][-1]
    s = json.loads(satir[len("SONUC:"):])
    assert s["hatalar"] == [], s["hatalar"]
    assert s["gorunum"] == "calismaSection" and s["aktif"] == s["ilkDers"]
    assert s["yuklenen"]["imgSrc"].startswith("blob:") and s["yuklenen"]["imgOk"] is True
    assert s["yuklenen"]["kodAd"] == "ornek_not.py"
    assert s["yuklenen"]["durum"] == "çalışıldı ✓"
    assert s["lightboxOk"] is True and s["kodOnizle"] is True
    assert s["yenile"]["imgOk"] is True and s["yenile"]["konu"] == "Ağaç Yapıları"
    assert s["kalanBelge"] == 0
    assert s["enMobil"]["baslik"] == "Weekly study"
    assert s["enMobil"]["tasma"] <= 0
