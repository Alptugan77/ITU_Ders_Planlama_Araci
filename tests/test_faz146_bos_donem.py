"""Faz 146 — boş dönemi (Erasmus, staj, izin) kaydetme (denetim I6).

Senaryodaki boş dönem yalnız "ya olsaydı"ydı; kaydedilmediği için sayfadaki
yol haritası, "bu dönem alırsanız" ve ÇAP seçenekleri onu bilmiyordu. Artık
dönem KODU olarak ayara yazılıyor ve hepsi o dönemi boş sayıyor.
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


def test_KOD_SIRA_donusumu():
    assert YH.bos_siralari("202710", ["202810"]) == [2]
    assert YH.bos_siralari("202720", ["202810", "202820"]) == [1, 2]
    # Geçmiş, yaz ve bozuk dönem kodu düşer; dönem bilinmiyorsa hiçbiri.
    assert YH.bos_siralari("202710", ["202610", "202730", "abc"]) == []
    assert YH.bos_siralari("", ["202810"]) == []


def test_AYAR_okunuyor_ve_temizleniyor(tmp_path):
    yol = tmp_path / "s.toml"
    yol.write_text('[student]\nbos_donemler = ["202810", "202730", "x", "202810"]\n',
                   encoding="utf-8")
    assert config.Settings.load(yol).bos_donemler == ["202810"]
    config.update_settings({"bos_donemler": ["202820", "202810"]}, path=yol)
    assert config.Settings.load(yol).bos_donemler == ["202810", "202820"]
    config.update_settings({"bos_donemler": []}, path=yol)
    assert config.Settings.load(yol).bos_donemler == []


def test_SUNUCU_dogruluyor(monkeypatch):
    yazilan = []
    monkeypatch.setattr(config, "update_settings", lambda v, path=None: yazilan.append(v))
    for kotu in ("202810", ["202830"], ["2028"], [str(202810 + i * 10) for i in range(7)]):
        with pytest.raises(ValueError):
            server.State.save_empty_terms(None, kotu)
    assert yazilan == []
    assert server.State.save_empty_terms(None, ["202820", "202810", "202810"]) == ["202810", "202820"]
    assert yazilan == [{"bos_donemler": ["202810", "202820"]}]


def test_HARITA_bos_donemi_atliyor(tmp_path):
    con = _katalog(tmp_path, [("AAA 401", 7, 3, [(1, 510, 630)])])
    def kur(bos=()):
        return YH.kur(con, {}, [{"planId": 1, "role": "ANADAL", "label": "anadal",
                                             "program": "AAA"}], term="202710", donem=5,
                                    max_load=21, bu_donem=[], bos=bos)
    once = {t["code"]: t for t in kur()["terms"]}
    sonra = {t["code"]: t for t in kur(YH.bos_siralari("202710", ["202810"]))["terms"]}
    assert any(i["course"] == "AAA 401" for i in once["202810"]["items"])
    assert sonra["202810"].get("skipped") and not sonra["202810"]["items"]


def test_COLLECT_ve_ARAYUZ_bagli():
    assert "bos=bos_kayitli" in UI.kaynak() and '"emptyTerms"' in UI.kaynak()
    assert K.count("bos=YH.bos_siralari(") == 2                   # ÇAP seçenekleri + etki
    assert 'api("/api/bosdonem", {kodlar})' in K
    assert "new Set(yhKayitliBos(T))" in K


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
    pg.click(".yhayarkatli > summary"); pg.wait_for_timeout(200)    # Faz 241: senaryo katlı
    bitis = "() => DATA.roadmap.programs.map(p => (p.finish || {}).index)"
    o = {"once": pg.evaluate(bitis)}
    pg.locator("[data-bos]").nth(1).click(); pg.wait_for_timeout(3000)
    o["dugme"] = pg.locator("#yhBosKaydet").text_content()
    pg.click("#yhBosKaydet"); pg.wait_for_timeout(4000)
    o["kayit"] = pg.evaluate("() => DATA.roadmap.emptyTerms")
    o["sonra"] = pg.evaluate(bitis)
    o["atlanan"] = pg.evaluate("() => DATA.roadmap.terms.filter(t => t.skipped).map(t => t.code)")
    o["senaryoAcik"] = pg.evaluate("() => YH_SENARYO !== null")
    o["secili"] = pg.evaluate("() => [...document.querySelectorAll('[data-bos][aria-pressed=true]')].length")
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(800)
    o["yenidenYukle"] = pg.evaluate("() => DATA.roadmap.emptyTerms.saved")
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
    assert o["dugme"] == "Boş dönemleri kaydet (2027-2028 Güz)", o
    assert o["kayit"] == {"saved": ["202810"], "applied": [2]}, o
    assert o["atlanan"] == ["202810"] and not o["senaryoAcik"] and o["secili"] == 1, o
    assert all(b >= a for a, b in zip(o["once"], o["sonra"], strict=False)) and o["sonra"] != o["once"], o
    assert o["yenidenYukle"] == ["202810"], o
