"""Faz 159 — İngilizce arayüz (denetim N4), ilk adım.

Türkçe kaynak metin + tarayıcıda sözlük katmanı (`ceviri.py`). Sözlükte
olmayan metin Türkçe kalır; Türkçeye dönünce özgün metin geri gelir.
"""
import json
import pathlib
import re
import subprocess
import sys

import pytest

from itucap import ceviri as C
from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = UI.kaynak()


def test_kaliplar_baştan_sona_ve_derleniyor():
    for desen, _yerine in C.KALIPLAR:
        assert desen.startswith("^") and desen.endswith("$"), desen
        re.compile(desen)                         # JS ile ortak alt küme
    for desen, _ in C.PARCA:
        re.compile(desen)


def test_paket_bosluklari_tekliyor_ve_gun_ay_iceriyor():
    p = C.paket()
    assert all(k == " ".join(k.split()) for k in p["tam"])
    assert p["tam"]["Pzt"] == "Mon" and p["tam"]["Oca"] == "Jan"
    assert p["tam"]["Kayıt günü"] == "Registration day"
    json.dumps(p)


def test_sablona_gomuluyor_ve_dugme_var():
    html = UI.render({})
    assert "__CEVIRI__" not in html
    assert 'id="dilBtn"' in html
    assert "</" not in html[html.index("const CEVIRI = "):html.index("const CEVIRI_KALIP")]


def test_site_motorunda():
    assert '"ceviri"' in (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900})
    hata = []
    pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    once = pg.locator("#crnBtn").inner_text()
    pg.click("#dilBtn"); pg.wait_for_timeout(500)
    en = {"lang": pg.evaluate("document.documentElement.lang"),
          "crn": pg.locator("#crnBtn").inner_text(),
          "kaydet": pg.locator("#savePicks").text_content().strip(),
          "dugme": pg.locator("#dilBtn").inner_text()}
    pg.click("#crnBtn"); pg.wait_for_timeout(500)
    en["pencere"] = pg.locator("dialog[open] .eyebrow").first.inner_text()
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(600)
    en["kalici"] = pg.locator("#crnBtn").inner_text()
    pg.click("#dilBtn"); pg.wait_for_timeout(400)
    geri = {"lang": pg.evaluate("document.documentElement.lang"),
            "crn": pg.locator("#crnBtn").inner_text()}
    print(json.dumps({"once": once, "en": en, "geri": geri, "hata": hata}))
    b.close()
h.shutdown()
"""


def test_canli_gecis_ve_geri_donus():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True,
                         text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["once"] == "Kayıt günü"
    en = r["en"]
    assert (en["lang"], en["crn"], en["kaydet"], en["dugme"]) == (
        "en", "Registration day", "Save timetable", "TR")
    assert en["pencere"].lower().startswith("registration day")          # Faz 310: ardından ne kadar kaldığı ve saat
    assert en["kalici"] == "Registration day", "seçim yeniden açılışta korunmalı"
    assert r["geri"] == {"lang": "tr", "crn": "Kayıt günü"}
