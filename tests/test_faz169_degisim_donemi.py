"""Faz 169 — değişim (Erasmus) dönemi öğrenim anlaşması (sıralı liste #8).

Boş bırakılan dönem yalnız "İTÜ dersi yok" diyordu. Artık karşı üniversitede
alınacak ders, AKTS'si ve İTÜ planındaki karşılığı kaydediliyor; yol haritası
eşlenen dersi o dönemde tanınmış sayıyor.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import pytest

from itucap import config, server
from itucap import ui as UI
from itucap import yolharitasi as YH
from test_faz82_yol_haritasi_saat import _katalog

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def test_GIRDI_cozumu_ve_temizlik():
    assert config.degisim_coz("202810|6|FIZ 101E|Physics I (TU Delft)") == {
        "donem": "202810", "akts": 6.0, "hedef": "FIZ 101E", "ad": "Physics I (TU Delft)"}
    # Ad içindeki ayraç ve satır sonu zararsızlaşıyor.
    assert config.degisim_coz("202810|5|X|a|b\nc") == {
        "donem": "202810", "akts": 5.0, "hedef": "X", "ad": "a/bc"}
    for kotu in ("202830|6|X|a", "202810|31|X|a", "202810|-1|X|a", "202810|x|X|a",
                 "202810|6||a", "202810|6|X|", "202810|6|X"):
        assert config.degisim_coz(kotu) is None, kotu
    assert config.degisim_temizle(["202810|6.0|X|a", "202810|6|X|a", "kotu"]) == ["202810|6|X|a"]
    assert len(config.degisim_temizle([f"202810|1|X{i}|a" for i in range(40)])) == config.DEGISIM_AZAMI


def test_AYAR_gidis_donus(tmp_path):
    yol = tmp_path / "s.toml"
    yol.write_text("[student]\n", encoding="utf-8")
    g = ['202810|7.5|Seçmeli havuz "A"|Kuantum Fiziği "Giriş"']
    config.update_settings({"degisim_dersleri": g}, path=yol)
    assert config.Settings.load(yol).degisim_dersleri == g


def test_SUNUCU_dogruluyor(monkeypatch):
    yazilan = []
    monkeypatch.setattr(config, "update_settings", lambda v, path=None: yazilan.append(v))
    iyi = {"donem": "202810", "akts": 6, "hedef": "AAA 401", "ad": "Physics I"}
    for kotu in ("x", [iyi, "x"], [dict(iyi, akts=40)], [dict(iyi, ad="")],
                 [iyi] * (config.DEGISIM_AZAMI + 1)):
        with pytest.raises(ValueError):
            server.State.save_exchange(None, kotu)
    assert yazilan == []
    assert server.State.save_exchange(None, [iyi, iyi]) == ["202810|6|AAA 401|Physics I"]
    assert yazilan == [{"degisim_dersleri": ["202810|6|AAA 401|Physics I"]}]


def _plan(con, bos=(), degisim=()):
    return YH.kur(con, {}, [{"planId": 1, "role": "ANADAL", "label": "anadal", "program": "AAA"}],
                  term="202710", donem=5, max_load=21, bu_donem=[], bos=bos, degisim=degisim)


def test_HARITA_degisim_dersini_tanimis_sayiyor(tmp_path):
    con = _katalog(tmp_path, [("AAA 401", 7, 3, None), ("AAA 402", 7, 3, None)])
    bos = YH.bos_siralari("202710", ["202810"])
    girdi = YH.degisim_siralari("202710", ["202810|6|AAA 401|Physics I (Delft)",
                                           "202810|5|ZZZ 999|Yok",
                                           "202820|5|AAA 402|Kayıtsız dönem"], ["202810"])
    assert [e["t"] for e in girdi] == [2, 2, None]
    h = _plan(con, bos, girdi)
    d = {t["code"]: t for t in h["terms"]}["202810"]
    assert d["skipped"] and d["exchange"] and d["credits"] == 3
    assert [(i["course"], i["exchange"]) for i in d["items"]] == [
        ("AAA 401", {"name": "Physics I (Delft)", "ects": 6.0})]
    assert [e["placed"] for e in h["exchange"]] == [True, False, False]
    # AAA 401 başka bir döneme konmuyor; AAA 402 normal yerleşiyor.
    yer = [t["code"] for t in h["terms"] for i in t["items"] if i["course"] == "AAA 401"]
    assert yer == ["202810"]
    # Karşılık daha ÖNCEKİ bir dönemde alınabilecek olsa da değişime ayrılıyor:
    # 2. yarıyıl (Bahar) dersi normalde 202720'ye konuyor; değişim 202820'de.
    erken = _katalog(tmp_path / "e", [("AAA 102", 2, 3, None), ("AAA 104", 2, 3, None)])
    def yer(h):
        return {i["course"]: t["code"] for t in h["terms"] for i in t["items"] if i["course"]}
    assert yer(_plan(erken))["AAA 102"] == "202720"
    h2 = _plan(erken, YH.bos_siralari("202710", ["202820"]),
               YH.degisim_siralari("202710", ["202820|5|AAA 102|Intro"], ["202820"]))
    assert yer(h2) == {"AAA 102": "202820", "AAA 104": "202720"}, yer(h2)
    # Anlaşma olmadan aynı dönem boş kalıyor.
    assert not {t["code"]: t for t in _plan(con, bos)["terms"]}["202810"]["items"]


def test_ARAYUZ_bagli():
    assert K.count("degisim=YH.degisim_siralari(") == 3
    assert "degisim=degisim_kayitli" in K
    assert 'api("/api/degisim", {dersler})' in K and "function yhDegisimPaneli(" in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    c = b.new_context(viewport={"width": 1440, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.get_by_text("Yol haritası").first.click(); pg.wait_for_timeout(500)
    o = {"panelOnce": pg.locator(".yhdegisim").count()}
    pg.click(".yhayarkatli > summary"); pg.wait_for_timeout(200)   # Faz 241: senaryo katlı
    pg.locator("[data-bos]").nth(1).click(); pg.wait_for_timeout(3000)
    pg.click("#yhBosKaydet"); pg.wait_for_timeout(4000)
    kod = pg.evaluate("() => DATA.roadmap.emptyTerms.saved[0]")
    hedef = pg.evaluate("""k => { const t = DATA.roadmap.terms.find(t => !t.current && !t.skipped
        && t.code > k && t.items.some(i => i.course));
        return t.items.find(i => i.course).course; }""", kod)
    o["hedef"] = hedef
    pg.fill("#yhDgAd", "Quantum Physics (TU Delft)"); pg.fill("#yhDgAkts", "6")
    pg.select_option("#yhDgHedef", hedef)
    pg.click("#yhDgEkle"); pg.wait_for_timeout(4000)
    o["kayit"] = pg.evaluate("() => DATA.roadmap.exchange")
    o["kart"] = pg.evaluate("""k => DATA.roadmap.terms.find(t => t.code === k).items.map(i => i.course)""", kod)
    o["panel"] = pg.locator(".yhdegisim").inner_text()
    pg.screenshot(path=os.environ["EKRAN"], full_page=False) if os.environ.get("EKRAN") else None
    pg.click("#dilBtn"); pg.wait_for_timeout(800)
    o["en"] = pg.locator(".yhdegisim").inner_text()
    pg.click("#dilBtn"); pg.wait_for_timeout(800)
    pg.locator("[data-degisim-sil]").first.click(); pg.wait_for_timeout(4000)
    o["silince"] = pg.evaluate("() => DATA.roadmap.exchange")
    print("SONUC:" + json.dumps(o, ensure_ascii=False))
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    o = json.loads(c["SONUC"])
    assert o["panelOnce"] == 0, o
    assert len(o["kayit"]) == 1 and o["kayit"][0]["placed"] is True, o
    assert o["kart"] == [o["hedef"]], o
    assert "Quantum Physics (TU Delft)" in o["panel"] and "plana işlendi" in o["panel"], o
    assert "Exchange term" in o["en"] and "işlendi" not in o["en"], o["en"]
    assert o["silince"] == [], o
