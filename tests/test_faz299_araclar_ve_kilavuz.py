"""Faz 299 — Araçlar sayfası günün işiyle, kılavuz konu başlıklarıyla açılıyor."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

ROOT = Path(__file__).resolve().parents[1]
JS = (ROOT / "src/itucap/arayuz/js/11-kapanis-ve-dil.js").read_text(encoding="utf-8")


def test_mevsim_adlari_kayitta_var():
    """Adı değişen araç mevsim listesinden sessizce düşmesin."""
    adlar = set(re.findall(r'\{grup: "\w+", ad: "([^"]+)"', JS))
    blok = JS[JS.index("const ARAC_MEVSIM = {"):JS.index("const ARAC_MEVSIM_EN_COK")]
    for bas, liste in re.findall(r'\["([^"]+)", \[(.*?)\]\]', blok, re.S):
        assert bas in ceviri.TAM, bas
        secilen = re.findall(r'"([^"]+)"', liste)
        assert len(secilen) >= 6 and set(secilen) <= adlar, set(secilen) - adlar


_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
ARAC = """() => ({boy: document.documentElement.scrollHeight, tas: document.documentElement.scrollWidth - innerWidth,
  bas: (document.querySelector('.aracmevsim h3') || {innerText: ''}).innerText, ad: [...document.querySelectorAll('.aracmevsim .aracad')].map(x => x.innerText),
  acik: [...document.querySelectorAll('.arackatli')].map(x => x.open), ust: Math.round(document.querySelector('.arackatli').getBoundingClientRect().top + scrollY)})"""
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390, adres=kok):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(adres, wait_until="networkidle"); pg.wait_for_function(AC); return pg
    pg = ac("2027-01-05T10:20:00+03:00")
    r["mevsim"] = pg.evaluate("""() => Object.fromEntries(["2026-09-10", "2026-10-05", "2026-11-10", "2026-12-26", "2027-01-05", "2027-01-20", "2027-02-08", "2027-03-20", "2027-07-20"]
      .map(g => { const t = tarihG(g); return [g, aracMevsimi({tarih: t, dk: 600})]; }))""")
    pg.evaluate("gorunumAc('araclarSection')"); r["final"] = pg.evaluate(ARAC)
    pg.click('[data-aracgrup="veri"] > summary'); pg.evaluate("renderAraclar()")
    r["kalan"] = pg.evaluate(ARAC)["acik"]
    pg.fill("#aracAra", "yaz okulu"); pg.wait_for_timeout(100); r["ara"] = pg.evaluate("[...document.querySelectorAll('#araclarBody .aracad')].filter(x => x.checkVisibility()).map(x => x.innerText)")
    pg.fill("#aracAra", ""); pg.locator(".aracmevsim .aracoge").first.click(); pg.wait_for_timeout(200); r["pencere"] = pg.inner_text("#detail h2"); pg.evaluate("detayKapat()")
    pg.evaluate("gorunumAc('yardimSection')"); K = "() => ({boy: document.documentElement.scrollHeight, tas: document.documentElement.scrollWidth - innerWidth, acik: [...document.querySelectorAll('#yardimSection details[open]')].length, hepsi: document.querySelectorAll('#yardimSection details').length})"
    r["kilavuz"] = pg.evaluate(K)
    pg.click("#yardimSection details.yardimkart > summary"); r["bir"] = pg.evaluate(K)["acik"]
    pg.evaluate("gorunumAc('schedSection'); gorunumAc('yardimSection')"); r["duruyor"] = pg.evaluate(K)["acik"]
    pg.click('#yardimSection [data-ac="sor"]'); pg.wait_for_timeout(200); r["sor"] = pg.evaluate("document.activeElement.id"); pg.evaluate("detayKapat()")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_function("() => DIL === 'en'"); pg.wait_for_timeout(500)
    pg.evaluate("gorunumAc('araclarSection')"); pg.wait_for_timeout(300)
    r["en"] = pg.evaluate("[document.querySelector('.aracmevsim h3').innerText, document.querySelector('.arackatli summary').innerText.replace(/\\s+/g, ' ')]"); pg.close()
    pg = ac("2026-11-10T10:20:00+03:00", 1280); pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_function("() => DIL === 'tr'")
    pg.evaluate("gorunumAc('araclarSection')"); r["genis"] = pg.evaluate(ARAC); pg.evaluate("gorunumAc('yardimSection')"); r["genisKilavuz"] = pg.evaluate(K)
    pg.close(); srv.shutdown(); b.close()
print("S:" + json.dumps(r))
'''


@pytest.fixture(scope="module")
def o():
    pytest.importorskip("playwright.sync_api")
    s = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=240, cwd=ROOT)
    satir = [x for x in s.stdout.splitlines() if x.startswith("S:")]
    if not satir and "Executable doesn't exist" in s.stderr:
        pytest.skip("chromium yok")
    assert satir, s.stdout[-600:] + s.stderr[-900:]
    return json.loads(satir[0][2:])


def test_mevsim_takvimden(o):
    assert not o["hata"], o["hata"]
    assert o["mevsim"] == {"2026-09-10": "kayit", "2026-10-05": "kayit", "2026-11-10": "ders", "2026-12-26": "final",
                           "2027-01-05": "final", "2027-01-20": "kayit", "2027-02-08": "kayit", "2027-03-20": "ders",
                           "2027-07-20": "ara"}, o["mevsim"]


def test_telefonda_once_gunun_araclari(o):
    f = o["final"]
    assert f["bas"] == "Finaller için" and f["ad"][0] == "Final çalışma planı" and len(f["ad"]) == 6
    assert f["boy"] < 1700 and f["ust"] < 844 and f["tas"] <= 0 and not any(f["acik"]), f
    assert o["kalan"] == [False, False, False, True], "açılan grup açık kalıyor"
    assert o["ara"] and any("Yaz okulu" in x for x in o["ara"]) and "Final" in o["pencere"]


def test_bilgisayarda_gruplar_acik(o):
    g = o["genis"]
    assert g["bas"] == "Bu hafta işinize yarayacaklar" and all(g["acik"]) and g["tas"] <= 0, g
    assert o["genisKilavuz"]["acik"] == o["genisKilavuz"]["hepsi"]


def test_kilavuz_konu_listesi(o):
    k = o["kilavuz"]
    assert k["acik"] == 0 and k["hepsi"] >= 11 and k["boy"] < 1700 and k["tas"] <= 0, k
    assert o["bir"] == 1 and o["duruyor"] == 1 and o["sor"] == "paletAra"


def test_ingilizce(o):
    assert o["en"][0] == "For finals" and re.search(r"\d+ tools", o["en"][1]), o["en"]
