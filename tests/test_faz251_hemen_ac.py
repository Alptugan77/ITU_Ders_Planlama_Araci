"""Faz 251 — sayfa Python'u beklemeden açılıyor: dönen öğrenciye son durumu,
ilk gelene kurulumda hesaplanan boş durum; motor arkada."""
from __future__ import annotations

import http.server
import importlib.util
import json
import pathlib
import re
import shutil
import subprocess
import sys
import threading
import time

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
sys.path.insert(0, str(KOK / "tools"))
import ilk_durum  # noqa: E402
import js_kucult  # noqa: E402
import site_kur  # noqa: E402

APP = (KOK / "web" / "app.js").read_text(encoding="utf-8")

_spec = importlib.util.spec_from_file_location("faz52", next((KOK / "tests").glob("test_faz52*.py")))
F52 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F52)
sunucu = F52.sunucu


# ------------------------------------------------------------------ statik
def test_KURULUM_KODU_motorla_AYNI(tmp_path):
    kod = ilk_durum.kurulum_kodu(tmp_path)
    compile(kod, "kurulum", "exec")
    assert '"/app"' not in kod and repr(str(tmp_path)) in kod
    assert "def _durum():" in kod and "yol_etkisi_ertele = True" in kod
    assert '[student]\\nanadal_program' in kod           # JS kaçışı çözülmüş (tek ters bölü)


def test_SURUM_ozetleri_neyi_izliyor(tmp_path):
    (tmp_path / "itucap").mkdir(); (tmp_path / "config").mkdir()
    (tmp_path / "itucap" / "a.py").write_text("x = 1\n")
    (tmp_path / "config" / "k.toml").write_text("a = 1\n")
    (tmp_path / "katalog.sqlite3.gz").write_bytes(b"1")
    (tmp_path / "index.html").write_text("bir")
    ilk = site_kur.surum_ozetleri(tmp_path)
    (tmp_path / "index.html").write_text("iki")            # yalnız arayüz: kayıt geçerli
    assert site_kur.surum_ozetleri(tmp_path) == ilk
    (tmp_path / "katalog.sqlite3.gz").write_bytes(b"2")
    iki = site_kur.surum_ozetleri(tmp_path)
    assert iki[0] == ilk[0] and iki[1] != ilk[1]
    (tmp_path / "config" / "k.toml").write_text("a = 2\n")
    assert site_kur.surum_ozetleri(tmp_path)[0] != ilk[0]


def test_SURUM_sayfanin_basinda():
    h = site_kur.surum_yaz(site_kur.kabuk(UI), "aaa", "bbb")
    assert '<meta name="itucap-surum" content="aaa.bbb">' in h[:h.index("<style>")]
    assert "gzip.compress(tmp.read_bytes(), 9, mtime=0)" in (
        KOK / "tools" / "site_kur.py").read_text(encoding="utf-8"), "özet her kurulumda değişirdi"


def test_YEDEK_uygulaninca_eski_durum_siliniyor():
    uyg = APP[APP.index("async uygula(yedek){"):APP.index("async depoBilgisi(")]
    assert "await idbSil(DURUM_ANAHTARI);" in uyg
    assert uyg.index("idbSil(DURUM_ANAHTARI)") < uyg.index("location.reload()")


def test_DURUM_yedek_dosyasina_girmiyor():
    """Yedekte yalnız üç kullanıcı dosyası var; durum onlardan hesaplanır."""
    indir = APP[APP.index("async indir(secenek){"):APP.index("async oku(dosya){")]
    assert "DURUM_ANAHTARI" not in indir


def test_VERI_YASI_yeniden_sayiliyor():
    """`ui._veri_yasi` ile aynı sonuç: takvim günü Türkiye saatine göre."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    fn = APP[APP.index("function yasTazele("):APP.index("function kayittanDurum(")]
    betik = fn + """
      const d = (raw, an) => yasTazele({dataAge: {raw, days: 0, calendarDays: 0, stale: false}}, new Date(an)).dataAge;
      console.log(JSON.stringify([
        d("15.12.2026 01:43", "2026-12-23T10:00:00Z"),   // 8 gün
        d("22.12.2026 23:30", "2026-12-22T21:10:00Z"),   // TR 23.12 00:10 → dün
        d("23.12.2026 10:00", "2026-12-23T08:00:00Z"),   // bugün
        yasTazele({dataAge: {raw: "bozuk", days: null}}).dataAge, yasTazele({}).dataAge ?? null]));"""
    r = json.loads(subprocess.run([node, "-e", betik], capture_output=True, text=True, check=True).stdout)
    assert (r[0]["calendarDays"], r[0]["stale"], r[0]["days"]) == (8, True, 8.5)
    assert (r[1]["calendarDays"], r[1]["stale"]) == (1, False)
    assert (r[2]["calendarDays"], r[2]["days"]) == (0, 0)
    assert r[3] == {"raw": "bozuk", "days": None} and r[4] is None


# ------------------------------------------------- tarayıcıda (sahte motor)
# Motor 1,5 sn'de kuruluyor; `_durum` kaç kez çağrıldıysa `kez`e yazıyor.
# Gerçek Pyodide dosyayı hep bayt olarak geri veriyor; sahtesi de öyle.
_MOTOR = F52._SAHTE_PYODIDE.replace(
    "writeFile(p, v){ fs[p] = v; }",
    'writeFile(p, v){ fs[p] = typeof v === "string" ? new TextEncoder().encode(v) : v; }').replace(
    'return ad === "_cagir" ? (() => "{}") : (() => \'{"hazir": true}\');',
    """const TAM = {setup: {}, modes: [], generatedAt: "motor", dataAge: {raw: "01.12.2026 10:00"}};
      return {
        _cagir: (yol, govde) => {
          fs["/app/config/settings.toml"] = new TextEncoder().encode(govde);
          if(yol === "/api/kv") return JSON.stringify({clientKv: JSON.parse(govde).items});
          return JSON.stringify({notFarki: "eski fark", ...TAM, ders: JSON.parse(govde).ders}); },
        _ekler: () => '["notFarki"]',
        _salt_okunur: () => '[]',
        _durum: () => JSON.stringify({...TAM, ders: "motordan", katalog: "yeni"}),
        _yedek_ozet: () => "{}"}[ad];""")
_ILK = {"setup": {}, "modes": [], "generatedAt": "kurulum", "ders": "boş"}
_KAYIT = """async (yaz) => { const db = await new Promise(ok => { const r = indexedDB.open("itucap", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kullanici"); r.onsuccess = () => ok(r.result); });
  const t = db.transaction("kullanici", "readwrite"), d = t.objectStore("kullanici");
  if(yaz) d.put(yaz, "durum");
  return await new Promise(ok => { const r = d.get("durum"); r.onsuccess = () => ok(r.result || null); }); }"""
_BITTI = "() => window.__log.some(x => x.startsWith('[itucap] hazır'))"


@pytest.fixture
def ortam(sunucu, tmp_path):
    acik = []

    def ac(ilk: bool = True, motor: str = _MOTOR, katalog: bool = True):
        url = sunucu(katalog)
        kok = tmp_path / ("site" if katalog else "site_eksik")
        (kok / "pyodide" / "pyodide.mjs").write_text(motor, encoding="utf-8")
        s = (kok / "index.html").read_text(encoding="utf-8")
        s = s.replace('<meta charset="utf-8">',
                      '<meta charset="utf-8"><meta name="itucap-surum" content="K1.C1">', 1)
        s = s.replace("window.__uygulandi = d;",
                      "window.__uygulandi = d; window.__gelen = [...(window.__gelen || []), {d, o}];").replace(
                      "__ITUCAP_APPLY__ = d =>", "__ITUCAP_APPLY__ = (d, o) =>")
        (kok / "index.html").write_text(s, encoding="utf-8")
        if ilk:
            (kok / "ilk-durum.json").write_text(json.dumps(_ILK), encoding="utf-8")
        pw, b = F52._tarayici()
        acik.append((pw, b))
        ctx = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
        ctx.add_init_script("window.__log = []; const _l = console.log; console.log = (...a) => {"
                            " window.__log.push(a.join(' ')); _l(...a); };")
        pg = ctx.new_page()
        return pg, url
    yield ac
    for pw, b in acik:
        b.close()
        pw.stop()


def _gelen(pg):
    return pg.evaluate("() => (window.__gelen || []).map(x => [x.d.ders, x.o || null])")


def test_ILK_ZIYARET_motoru_beklemiyor_ISTEK_bekliyor(ortam):
    pg, url = ortam()
    pg.goto(url, wait_until="commit")
    pg.wait_for_function("() => !!window.__uygulandi && !document.getElementById('yukleniyor')", timeout=5000)
    assert not pg.evaluate(_BITTI), "sayfa ancak motor hazır olunca açıldı"
    assert _gelen(pg) == [["boş", None]]
    pg.wait_for_selector("#motorCip", timeout=5000)
    assert "Bölümünüzü şimdiden seçebilirsiniz" in pg.inner_text("#motorCip")
    r = pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'BLG'}).then(c => c.ders)")
    assert r == "BLG", "motor hazırlanırken verilen istek kayboldu"
    pg.wait_for_function(_BITTI, timeout=15000)
    assert pg.locator("#motorCip").count() == 0
    k = pg.evaluate(_KAYIT)
    assert (k["kod"], k["katalog"], k["ekler"], json.loads(k["ham"])["ders"]) == ("K1", "C1", ["notFarki"], "BLG")
    # Motorun ilk hesabı istenmedi ve isteğin sonucunun üstüne yazmadı.
    assert _gelen(pg) == [["boş", None]]


def test_DONEN_ogrenci_SON_DURUMU_goruyor(ortam):
    pg, url = ortam()
    pg.goto(url)
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'BLG'})")
    pg.evaluate("() => window.__ITUCAP_API__('/api/kv', {items: {tema: 'dark'}})")
    pg.reload(wait_until="commit")
    pg.wait_for_function("() => !!window.__uygulandi", timeout=5000)
    d = pg.evaluate("() => window.__uygulandi")
    assert not pg.evaluate(_BITTI)
    assert d["ders"] == "BLG" and d["clientKv"] == {"tema": "dark"}
    assert "notFarki" not in d, "geçen oturumun not farkı yeniden göründü"
    assert d["dataAge"]["calendarDays"] >= 0
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.wait_for_timeout(300)
    assert _gelen(pg) == [["BLG", None]], "aynı veri için boşuna yeniden hesaplandı"


def test_KATALOG_degisince_gosterip_YENILIYOR_ama_pencere_acikken_BEKLIYOR(ortam):
    pg, url = ortam()
    pg.goto(url)
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'BLG'})")
    k = pg.evaluate(_KAYIT)
    pg.evaluate(_KAYIT, {**k, "katalog": "C0"})
    pg.reload(wait_until="commit")
    pg.wait_for_function("() => !!window.__uygulandi", timeout=5000)
    pg.evaluate("() => { const d = document.createElement('dialog'); document.body.append(d); d.showModal(); }")
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.wait_for_timeout(900)
    assert _gelen(pg) == [["BLG", None]], "açık pencerenin altından sayfa değişti"
    pg.evaluate("() => document.querySelector('dialog').close()")
    pg.wait_for_function("() => window.__gelen.length === 2", timeout=5000)
    assert _gelen(pg)[1] == ["motordan", {"koru": True}]
    assert pg.evaluate(_KAYIT)["katalog"] == "C1"


@pytest.mark.parametrize("bozan", [{"v": 2}, {"ham": "{"}])        # kod: Faz 264
def test_UYMAYAN_kayit_gosterilmiyor(ortam, bozan):
    pg, url = ortam()
    pg.goto(url)
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'BLG'})")
    pg.evaluate(_KAYIT, {**pg.evaluate(_KAYIT), **bozan})
    pg.reload(wait_until="commit")
    pg.wait_for_selector("#yukleniyor:not(.hemen)", timeout=5000)
    pg.wait_for_function(_BITTI, timeout=15000)
    assert _gelen(pg) == [["motordan", None]]


def test_CIZILEMEYEN_kayit_ACILISI_kilitlemiyor(ortam):
    pg, url = ortam()
    pg.goto(url)
    pg.wait_for_function(_BITTI, timeout=15000)
    pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'PATLA'})")
    pg.add_init_script("""Object.defineProperty(window, "__ITUCAP_APPLY__", {configurable: true, set(f){
      Object.defineProperty(window, "__ITUCAP_APPLY__", {value: (d, o) => {
        if(d.ders === "PATLA") throw new Error("çizilemedi"); f(d, o); }}); }});""")
    pg.reload(wait_until="commit")
    pg.wait_for_function(_BITTI, timeout=15000)
    assert _gelen(pg) == [["motordan", None]]
    assert json.loads(pg.evaluate(_KAYIT)["ham"])["ders"] == "motordan"


def test_ILK_DURUM_yoksa_ESKI_yol(ortam):
    pg, url = ortam(ilk=False)
    pg.goto(url, wait_until="commit")
    pg.wait_for_function(_BITTI, timeout=15000)
    assert _gelen(pg) == [["motordan", None]]


def test_MOTOR_acilamazsa_sayfa_KALIYOR_ve_soyluyor(ortam):
    pg, url = ortam(katalog=False)
    pg.goto(url, wait_until="commit")
    pg.wait_for_selector("#motorCip.hata", timeout=20000)
    assert _gelen(pg) == [["boş", None]]
    assert "Hesaplayıcı açılamadı" in pg.inner_text("#motorCip")
    r = pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {}).catch(e => e.message)")
    assert "sayfayı yenileyiniz" in r
    pg.click("#motorCip button")
    pg.wait_for_function("() => window.__log.length > 0", timeout=15000)      # yeniden açılıyor


def test_BUYUK_DOSYA_inmezse_SONSUZA_KADAR_beklemiyor(ortam):
    """Gerçek Pyodide `.wasm` inmeyince ne hata veriyor ne bitiyor. Sahtesi de öyle."""
    pg, url = ortam(motor="export const loadPyodide = async ({indexURL}) => {"
                          " try{ await fetch(new URL('pyodide.asm.wasm', indexURL)); }catch(e){}"
                          " return await new Promise(() => {}); };")
    sayi = []
    pg.context.route("**/pyodide.asm.wasm", lambda r: (sayi.append(1), r.abort()))
    pg.goto(url, wait_until="commit")
    pg.wait_for_selector("#motorCip.hata", timeout=15000)
    assert len(sayi) == 2, "kopan indirme bir kez daha denenmeliydi"


def test_CSS_ve_bekleme_ekrani():
    css = (KOK / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")
    blok = css[css.index("★ FAZ 251"):]
    assert ".motorcip{position:fixed" in blok and "safe-area-inset-bottom" in blok
    assert re.search(r"prefers-reduced-motion:reduce\)\{\.motorcipCubuk\{transition:none\}\}", blok)
    assert "#yukleniyor.hemen .kutu>:not(.yukBaslik){visibility:hidden}" in site_kur._LOADER_CSS


# ----------------------------------------------------- yavaş bağlantı: sıra ve boy
def test_MOTOR_sayfa_inmeden_INDIRMEYE_baslamiyor(ortam, tmp_path):
    """1,6 Mbps'de ölçüldü: motorun 18 MB'ı HTML'nin kalanıyla aynı anda inince
    sayfa 2,7 yerine 11,5 sn'de açılıyordu. HTML'nin ikinci yarısı 1,2 sn
    gecikiyor; motor dosyası ondan önce istenmemeli."""
    pg, _ = ortam()
    kok, an = tmp_path / "site", {}

    class Yavas(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a):
            super().__init__(*a, directory=str(kok))

        def log_message(self, *a):
            pass

        def do_GET(self):
            ad = self.path.split("/")[-1].split("?")[0]
            an.setdefault(ad, time.monotonic())
            if ad:
                return super().do_GET()
            govde = (kok / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()                    # uzunluk yok: bağlantı kapanınca biter
            etiket = b'<script src="./app.js" async></script>'
            yari = govde.index(etiket) + len(etiket)
            govde = govde[:yari] + b" " * 4096 + govde[yari:]
            yari += 4096
            self.wfile.write(govde[:yari]); self.wfile.flush()
            time.sleep(1.2)
            an["sayfa bitti"] = time.monotonic()
            self.wfile.write(govde[yari:])

    h = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Yavas)
    threading.Thread(target=h.serve_forever, daemon=True).start()
    try:
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="commit")
        pg.wait_for_function(_BITTI, timeout=15000)
    finally:
        h.shutdown()
    assert an["app.js"] < an["sayfa bitti"], "app.js sayfayı beklememeli"
    assert an["pyodide.asm.wasm"] >= an["sayfa bitti"], an


@pytest.mark.parametrize("kaynak, beklenen", [
    ("a = 1; // not\nb = 2;", "a = 1;\nb = 2;"),
    ("x = 'http://a' + \"/* yok */\";", None),
    ("r = s.replace(/[/*]\\/\"/g, '') / 2 / 3; /* son */", "r = s.replace(/[/*]\\/\"/g, '') / 2 / 3; "),
    ("t = `a // b ${ {c: `/* ${d /* iç */} */`}.c }  \n   son`;", "t = `a // b ${ {c: `/* ${d } */`}.c }  \n   son`;"),
    ("return/* a\n */b", "return\nb"),                       # satır sonu korunmalı (ASI)
    ("a/**/b", "a b"),                                      # iki ad birleşmemeli
    ("if(x){\n    /* gerekçe */\n    y();\n\n}", "if(x){\ny();\n}"),
])
def test_YORUMSUZ_betik(kaynak, beklenen):
    assert js_kucult.yorumsuz(kaynak) == (kaynak if beklenen is None else beklenen)


def test_YORUMSUZ_betik_siteye_iniyor_ve_CI_agaci_karsilastiriyor():
    h = site_kur.kabuk(UI)
    ana = max(re.findall(r"<script>(.*?)</script>", h, re.S), key=len)
    assert not re.search(r"(?m)^\s*(//|/\*\*)", ana.split("const SOZLUK")[0][:200_000])
    assert "function asistanCevapla(" in ana, "işlev adları kısaltılmamalı (hata bildirimi)"
    assert "rc |= kucultme()" in (KOK / "tools" / "js_denetimi.py").read_text(encoding="utf-8")
