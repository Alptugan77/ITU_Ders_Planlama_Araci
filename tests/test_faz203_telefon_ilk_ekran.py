"""Faz 203 — telefonda ilk ekran: program ilk ekranda, bildirimler tek tek."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
CSS = UI._arayuz_metni("stil.css")


def test_seritler_programin_altinda():
    # Sırası olmayan şerit tek sütunda programın ÜSTÜNE çıkıyordu.
    assert ".prgorta>#yaklasanTarihler,.prgorta>#devamRiskSerit{order:2}" in CSS


def test_telefonda_tek_bildirim():
    assert ':root[data-gorunum="schedSection"] #sonraki:not([hidden]) ~ #yenilikler{display:none}' in CSS
    assert "#kilavuzBtn{display:none}" not in CSS          # Faz 96: kılavuz üst çubukta kalır


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    t = ctx.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(700)
    r["ilkDers"] = t.evaluate("Math.round(document.querySelector('#daylist .dlblok, #daylist [data-course], #daylist li').getBoundingClientRect().top + scrollY)")
    r["seritUstte"] = t.evaluate('''(() => { const s = document.querySelector('#devamRiskSerit'), d = document.querySelector('#daylist');
        return !s.hidden && s.getBoundingClientRect().top < d.getBoundingClientRect().top; })()''')
    r["yenilikProgramda"] = t.evaluate("getComputedStyle(document.querySelector('#yenilikler')).display")
    r["adTekSatir"] = t.evaluate("document.querySelector('header h1').getClientRects().length === 1 && document.querySelector('header h1').offsetHeight < 40")
    r["genislik"] = t.evaluate("document.documentElement.scrollWidth")
    r["kilavuz"] = t.evaluate("document.querySelector('#kilavuzBtn').offsetParent !== null")
    t.evaluate("gorunumAc('panels')"); t.wait_for_timeout(200)
    r["yenilikOburde"] = t.evaluate("getComputedStyle(document.querySelector('#yenilikler')).display")
    r["yenilikYuk"] = t.evaluate("document.querySelector('#yenilikler').offsetHeight")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_telefon_ilk_ekran():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True,
                         text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["ilkDers"] < 844, r          # ilk ders ilk ekranda (önce 1081px)
    assert r["seritUstte"] is False
    assert r["yenilikProgramda"] == "none" and r["yenilikOburde"] != "none"
    assert r["yenilikYuk"] <= 70, r        # tek satır (önce 95px)
    assert r["adTekSatir"] is True
    assert r["genislik"] <= 390
    assert r["kilavuz"] is True
