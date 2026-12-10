"""Faz 229 — telefonda gün listesinde sola/sağa kaydırınca sonraki/önceki gün.

Gün şeridindeki düğmeye basmakla aynı davranış (aynı kaydırma, aynı
`aria-current`). Yalnız belirgin yatay hareket sayılıyor (≥60 px, yatay
dikeyin en az iki katı, ≤700 ms); yatay kayan bir öğede başlayan hareket
o öğenin. #daylist her çizimde aynı öğe: dinleyiciler bir kez bağlanıyor.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def _node(ifade):
    if not shutil.which("node"):
        pytest.skip("node yok")
    parcalar = [re.search(r"const KAYDIRMA_EN_AZ_PX = .*?;", K).group(0)]
    for ad in ("kaydirmaYonu", "kaydirmaHedefGun"):
        parcalar.append(re.search(r"function " + ad + r"\(.*?\n\}", K, re.S).group(0))
    js = "\n".join(parcalar) + "\nconsole.log(JSON.stringify(" + ifade + "));"
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                     check=True).stdout)


def test_yon_esikleri():
    assert _node("[kaydirmaYonu(-120, 10, 200), kaydirmaYonu(120, 10, 200),"
                 " kaydirmaYonu(-50, 0, 200), kaydirmaYonu(-120, 70, 200),"
                 " kaydirmaYonu(-120, 10, 900), kaydirmaYonu(-60, 30, 700)]") == [1, -1, 0, 0, 0, 1]


def test_hedef_gun_sinirlarda_kalir():
    assert _node("[kaydirmaHedefGun(2, 1), kaydirmaHedefGun(2, -1), kaydirmaHedefGun(5, 1),"
                 " kaydirmaHedefGun(1, -1), kaydirmaHedefGun(3, 0), kaydirmaHedefGun(0, 1)]") == \
        [3, 1, 0, 0, 0, 2]


def test_baglanti():
    assert "gunKaydirmaBagla(box);" in K
    govde = re.search(r"function gunKaydirmaBagla\(box\)\{.*?\n\}", K, re.S).group(0)
    assert "if(box.dataset.kaydirma) return;" in govde
    assert govde.count("{passive: true}") == 3            # dikey kaydırma bozulmasın
    assert "dugme.click()" in govde                      # şeritle aynı yol
    assert "scrollIntoView" not in govde                 # Faz 48
    tam = ceviri.paket()["tam"]
    for tr in ("Günler arasında kaydırın",):
        assert tr in K and tr in tam


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                      reduced_motion="reduce")
    pg = c.new_page(); pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    cdp = c.new_cdp_session(pg)
    def kaydir(x0, y0, x1, y1):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
        for i in range(1, 6):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [
                {"x": x0 + (x1 - x0) * i / 5, "y": y0 + (y1 - y0) * i / 5}]})
            pg.wait_for_timeout(20)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        pg.wait_for_timeout(500)
    SECILI = "() => [...document.querySelectorAll('.gunatla [aria-current]')].map(b => b.dataset.gun).join(',')"
    pg.tap(".gunatla [data-gun='2']"); pg.wait_for_timeout(500)
    print("BAS:" + pg.evaluate(SECILI))
    y = pg.evaluate("Math.round(document.querySelector('#gun2').getBoundingClientRect().top) + 60")
    kaydir(320, y, 120, y + 10)
    print("SOLA:" + pg.evaluate(SECILI))
    print("BASLIK:" + str(pg.evaluate("Math.round(document.querySelector('#gun3 h3').getBoundingClientRect().top)")))
    print("SERIT:" + str(pg.evaluate("Math.round(document.querySelector('.gunatla').getBoundingClientRect().bottom)")))
    kaydir(100, 600, 320, 590)
    print("SAGA:" + pg.evaluate(SECILI))
    pg.tap(".gunatla [data-gun='1']"); pg.wait_for_timeout(500)
    kaydir(100, 600, 330, 600)
    print("SINIR:" + pg.evaluate(SECILI))
    once = pg.evaluate("scrollY")
    kaydir(200, 700, 220, 300)
    print("DIKEY:" + pg.evaluate(SECILI) + " " + str(pg.evaluate("scrollY") - once))
    print("BAGLI:" + str(pg.evaluate("() => { renderDayList(); renderDayList(); return document.querySelector('#daylist').dataset.kaydirma; }")))
    print("IPUCU:" + pg.evaluate("() => (document.querySelector('.gunatla').getAttribute('title') || '')"))
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    c.close(); b.close()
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
    assert c["BAS"] == "2"
    assert c["SOLA"] == "3", c                            # sola kaydır → sonraki gün
    assert int(c["SERIT"]) <= int(c["BASLIK"]) < int(c["SERIT"]) + 40, c
    assert c["SAGA"] == "2", c                            # sağa kaydır → önceki gün
    assert c["SINIR"] == "1", c                           # pazartesiden geriye yok
    gun, kayma = c["DIKEY"].split()
    assert int(kayma) > 100, c                            # dikey hareket sayfayı kaydırır
    assert c["BAGLI"] == "1"
    assert c["IPUCU"] == "Günler arasında kaydırın"
