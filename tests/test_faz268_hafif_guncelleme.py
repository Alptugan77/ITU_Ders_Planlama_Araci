"""Faz 268 — yayından sonra yalnız değişen dosya iniyor; yavaş hatta kayıtlı
sürüm bütün hâliyle açılıyor.

GitHub Pages'in ETag'i yayın anına bağlı: tek satırlık düzeltmeden sonra telefon
Pyodide'i, kataloğu ve motoru yeniden indiriyordu (12,5 MB, ölçüldü)."""
from __future__ import annotations

import hashlib
import http.server
import importlib.util
import json
import pathlib
import re
import threading
import time

import pytest

KOK = pathlib.Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("faz251", KOK / "tests/test_faz251_hemen_ac.py")
F251 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F251)
F52, site_kur = F251.F52, F251.site_kur
APP = F251.APP
SW = (KOK / "web/sw.js").read_text(encoding="utf-8")


def _yayinla(kok: pathlib.Path, ad: str) -> None:
    """Kurulumun son iki adımı; `ad` sayfada görünen sürüm."""
    app, sayfa = kok / "app.js", kok / "index.html"
    app.write_text(APP, encoding="utf-8")
    s = re.sub(r"app\.js\?v=\w+", "app.js", sayfa.read_text(encoding="utf-8"))
    sayfa.write_text(re.sub(r"<main>.*?</main>", f"<main>{ad}</main>", s), encoding="utf-8")
    site_kur.surumle(kok)
    site_kur.cevrimdisi_katman(kok)


def _ozetler(kok):
    m = json.loads((kok / "manifest.json").read_text(encoding="utf-8"))
    return m["yayin"], m["ozet"]


# ------------------------------------------------------------------ kurulum
def test_ZINCIR_sayfadan_katalogu_buluyor(tmp_path):
    kok = tmp_path / "site"
    F52._sahte_site(kok)
    (kok / "og-card.png").write_bytes(b"kart")
    _yayinla(kok, "1")
    y1, o1 = _ozetler(kok)
    assert set(o1) == {"katalog.sqlite3.gz", "motor.js", "itucap/a.py", "itucap/schema.sql", "config/k.toml"}
    for yol, v in o1.items():
        assert v == hashlib.sha256((kok / yol).read_bytes()).hexdigest()[:16]
    app = (kok / "app.js").read_text(encoding="utf-8")
    assert json.loads(re.search(r"const GOMULU = (\{.*?\});\n", app)[1])["ozet"] == o1
    iz = re.search(r'src="\./(app\.js\?v=(\w+))"', (kok / "index.html").read_text(encoding="utf-8"))
    assert iz[2] == hashlib.sha256(app.encode()).hexdigest()[:16]
    sw = (kok / "sw.js").read_text(encoding="utf-8")
    dosyalar = json.loads(re.search(r"const DOSYALAR = (\[.*?\]);", sw)[1])
    assert {"./", iz[1], *(f"{y}?v={v}" for y, v in o1.items())} <= set(dosyalar)
    assert not {"index.html", "og-card.png", "sw.js"} & set(dosyalar), "boşuna ya da iki kez iniyor"
    assert f'const SAYFA_IZI = "{iz[1]}";' in sw and "__" not in sw.split('"use strict";')[1]

    _yayinla(kok, "2")                                         # yalnız arayüz
    y2, o2 = _ozetler(kok)
    assert y2 != y1 and o2 == o1
    (kok / "itucap/a.py").write_text("x = 2\n", encoding="utf-8")
    _yayinla(kok, "2")
    y3, o3 = _ozetler(kok)
    assert y3 != y2 and [y for y in o3 if o3[y] != o1[y]] == ["itucap/a.py"]


def test_ETIKET_yoksa_kurulum_DURUYOR(tmp_path):
    kok = tmp_path / "site"
    F52._sahte_site(kok)
    (kok / "index.html").write_text("<html></html>", encoding="utf-8")
    with pytest.raises(SystemExit):
        site_kur.surumle(kok)


def test_GERCEK_kabuk_ve_app_surumlenebiliyor():
    from itucap import ui as UI
    from js_kucult import yorumsuz
    assert site_kur.kabuk(UI).count('<script src="./app.js" async></script>') == 1
    assert yorumsuz(APP).count("const GOMULU = null;") == 1
    k = (KOK / "tools/site_kur.py").read_text(encoding="utf-8")
    assert k.index("ilk_durum_yaz(SITE)") < k.index("    surumle(SITE)\n") < k.index("    cevrimdisi_katman(SITE)\n")


# --------------------------------------------------------------- tarayıcıda
def _bekle(pg, js, arg=None, sn=20):
    """`wait_for_function` söz döndüren işlevde BEKLEMİYOR (söz hep "doğru")."""
    son = time.monotonic() + sn
    while not pg.evaluate(js, arg):
        assert time.monotonic() < son, js
        time.sleep(0.05)


class _Pages(http.server.BaseHTTPRequestHandler):
    """GitHub Pages gibi: ETag = yayın damgası + boy, `max-age=600`."""
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        d = self.server.d
        yol = self.path.split("?")[0].lstrip("/") or "index.html"
        if d["kapali"] or yol in d["kesik"]:
            self.close_connection = True
            return
        time.sleep(d["bekle"].get(yol, 0))
        dosya = d["kok"] / yol
        kod, veri = (200, d["eski"].get(yol) or dosya.read_bytes()) if dosya.is_file() else (404, b"")
        et = f'"{d["damga"]}-{len(veri):x}"'
        if kod == 200 and self.headers.get("If-None-Match") == et:
            kod, veri = 304, b""
        self.send_response(kod)
        for k, v in {"ETag": et, "Cache-Control": "max-age=600", "Content-Length": len(veri),
                     "Content-Type": {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript"}
                     .get(dosya.suffix, "application/octet-stream")}.items():
            if not (kod == 304 and k.startswith("Content")):
                self.send_header(k, str(v))
        self.end_headers()
        if self.command == "GET" and kod == 200:
            d["inen"].append(yol)
            self.wfile.write(veri)


@pytest.fixture
def site(tmp_path):
    kok = tmp_path / "site"
    F52._sahte_site(kok)
    (kok / "fonts").mkdir()
    (kok / "fonts" / _YUZ).write_text("yazı")
    (kok / "favicon.svg").write_text("<svg/>")
    _yayinla(kok, "1")
    h = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _Pages)
    h.daemon_threads = True
    h.d = {"kok": kok, "damga": "a", "kapali": False, "kesik": set(), "bekle": {}, "eski": {}, "inen": []}
    threading.Thread(target=h.serve_forever, daemon=True).start()
    pw, b = F52._tarayici()
    c = b.new_context()
    c.add_init_script("window.__log = []; const _l = console.log; console.log = (...a) => { __log.push(a.join(' ')); _l(...a); };")

    class S:
        d, hatalar = h.d, []

        def yayin(self, ad, **degisen):
            for yol, metin in degisen.pop("dosya", {}).items():
                (kok / yol).write_text(metin, encoding="utf-8")
            _yayinla(kok, ad)
            self.d["damga"] = ad

        def ac(self, hazir=True):
            self.d["inen"].clear()
            pg = c.new_page()
            pg.on("pageerror", lambda e: self.hatalar.append(str(e)))
            pg.goto(f"http://127.0.0.1:{h.server_port}/")
            if hazir:
                pg.wait_for_function(F251._BITTI, timeout=20000)
            return pg

        def kuruldu(self, pg):
            """Son yayının çevrimdışı katmanı yerleşti, eskisi gitti."""
            ad = re.search(r'const SURUM = "(\w+)"', (kok / "sw.js").read_text(encoding="utf-8"))[1]
            _bekle(pg, """ad => caches.keys().then(k => { const s = k.filter(a => a.startsWith("itucap-kabuk-"));
              return s.length === 1 && s[0] === "itucap-kabuk-" + ad && !!navigator.serviceWorker.controller; })""", ad)

        def inen(self):
            return sorted(set(self.d["inen"]))
    s = S()
    pg = s.ac()
    s.kuruldu(pg)
    pg.close()
    yield s
    c.close(); b.close(); pw.stop(); h.shutdown()


_SAYFA = "() => document.querySelector('main').textContent"
_ISARET = "() => !!window.__ITUCAP_ONBELLEK__"
_CUBUK = "#swGuncelle button"
_DEPO = "() => caches.open('itucap-dosya').then(d => d.keys()).then(k => k.map(i => i.url.split('/').slice(3).join('/')))"
_YUZ = sorted(site_kur.varsayilan_yuzler())[0]
_KABUGU = ["app.js", "index.html", "manifest.json", "sw.js"]


def test_YAYIN_sonrasi_yalniz_DEGISEN_iniyor(site):
    pg = site.ac()
    pg.wait_for_timeout(300)
    assert site.inen() == [], "yayın yokken bir şey indi"
    pg.close()

    site.yayin("2")
    pg = site.ac()
    site.kuruldu(pg)
    assert pg.evaluate(_SAYFA) == "2" and site.inen() == _KABUGU
    assert not pg.evaluate(_ISARET) and pg.query_selector(_CUBUK) is None, "sayfa zaten yeni"
    pg.close()

    site.yayin("3", dosya={"itucap/a.py": "x = 3\n"})
    pg = site.ac()
    site.kuruldu(pg)
    assert site.inen() == sorted([*_KABUGU, "itucap/a.py"])
    pg.close()
    # Eskiler, yeni sayfa motoru kurduktan sonra siliniyor; yazı tipi kalıyor.
    pg = site.ac()
    _bekle(pg, _DEPO.replace("k.map(", "k.length === 7 && k.map("))
    assert f"fonts/{_YUZ}" in pg.evaluate(_DEPO)
    pg.close()

    site.d["kapali"] = True
    pg = site.ac()
    assert pg.evaluate(_SAYFA) == "3"
    _bekle(pg, _ISARET)               # "cihazdaki kopyadan açıldı"
    assert site.hatalar == []


def test_YAVAS_hatta_kayitli_surum_BUTUN_aciliyor(site):
    site.yayin("2", dosya={"itucap/a.py": "x = 2\n"})
    site.d["bekle"] = {"index.html": 4}
    t = time.monotonic()
    pg = site.ac(hazir=False)
    pg.wait_for_selector("main", state="attached")
    assert pg.evaluate(_SAYFA) == "1" and time.monotonic() - t < 3.8, "sayfa ağı bekledi"
    pg.wait_for_function(F251._BITTI, timeout=20000)
    assert "itucap/a.py" not in site.inen(), "eski sayfa yeni motorla açıldı"
    pg.wait_for_selector(_CUBUK, timeout=20000)                # yeni yayın arkada indi
    assert not pg.evaluate(_ISARET), "çevrimiçi öğrenciye çevrimdışı dendi"
    site.d["inen"].clear()
    site.d["bekle"] = {}
    with pg.expect_navigation():
        pg.click(_CUBUK)
    pg.wait_for_function(F251._BITTI, timeout=20000)
    assert pg.evaluate(_SAYFA) == "2" and site.inen() == [], "Yenile yeniden indirdi"


def test_YARIM_kalan_kurulum_eskisini_BOZMUYOR(site):
    site.yayin("2", dosya={"itucap/a.py": "x = 2\n"})
    site.d["kesik"] = {"itucap/a.py"}
    pg = site.ac(hazir=False)
    durum = pg.evaluate("""async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {});
      const i = r.installing; if(i) await new Promise(ok => i.addEventListener("statechange", ok, {once: true})); return i ? i.state : "bitti"; }""")
    assert durum in ("redundant", "bitti") and pg.evaluate("() => caches.keys().then(k => k.filter(a => a.includes('kabuk')).length)") == 1
    pg.close()
    site.d["kapali"] = True
    pg = site.ac()                                             # motor da kuruluyor
    assert pg.evaluate(_SAYFA) == "1"
    pg.close()
    site.d.update(kapali=False, kesik=set())
    pg = site.ac()
    site.kuruldu(pg)
    assert pg.evaluate(_SAYFA) == "2" and "katalog.sqlite3.gz" not in site.inen()


def test_ESKI_govde_yeni_adla_SAKLANMIYOR(site):
    """Yayın sürerken ağ eski dosyayı verebiliyor."""
    site.d["eski"] = {"itucap/a.py": b"x = 1\n"}
    site.yayin("2", dosya={"itucap/a.py": "x = 2\n"})
    pg = site.ac()
    site.kuruldu(pg)
    yeni = f"itucap/a.py?v={_ozetler(site.d['kok'])[1]['itucap/a.py']}"
    assert yeni not in pg.evaluate(_DEPO)
    pg.close()
    site.d["eski"] = {}
    site.d["damga"] = "2b"
    pg = site.ac()
    assert "itucap/a.py" in site.inen()
    _bekle(pg, _DEPO.replace("k.map(i => ", f"k.some(i => '{yeni}' === "))


def test_ACIK_kalan_sayfa_yeni_yayini_GORUYOR(site):
    pg = site.ac()
    pg.wait_for_timeout(300)
    site.yayin("2")
    don = "() => document.dispatchEvent(new Event('visibilitychange'))"
    pg.evaluate(don)
    pg.wait_for_timeout(400)
    assert pg.query_selector(_CUBUK) is None and site.inen() == [], "her sekme dönüşünde ağa çıkıyor"
    pg.evaluate("() => { const a = Date.now; Date.now = () => a() + 2 * 3600e3; }")
    pg.evaluate(don)
    pg.wait_for_selector(_CUBUK, timeout=20000)


# ------------------------------------------------------------------- kaynak
def test_SAYFANIN_kopyasini_yalniz_KURULUM_yaziyor():
    g = SW[SW.index("async function sayfa(e){"):]
    g = g[:g.index("\n}\n")]
    assert ".put(" not in g and "SAYFA_BEKLE_MS" in g
    assert 'if(e.data !== ' not in SW and "kayit.installing || kayit.waiting" in SW
    assert "depo.put(istek, res.clone())" in SW and "await depo.put(istek, res.clone());\n    return res;" not in SW
