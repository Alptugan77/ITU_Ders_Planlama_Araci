"""Faz 238 — telefonda küçük üst çubuk: Ara ve Kılavuz simge, Tema ve dil "⋯" menüsünde."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
K = UI.kaynak()
CSS = UI._arayuz_metni("stil.css")


def test_yazi_ekran_okuyucuda_kalir():
    # WCAG 2.5.3 (Faz 216): erişilebilir ad görünen yazıyla başlıyor.
    assert '<span class="ustyazi">Ara</span>' in K and '<span class="ustyazi">Kılavuz</span>' in K
    assert 'id="ustMenuBtn"' in K
    assert "#kilavuzBtn{display:none}" not in CSS          # Faz 96: kılavuz üst çubukta
    assert "Tema ve dil" in ceviri.paket()["tam"]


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
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
    r["gorunen"] = t.evaluate("[...document.querySelectorAll('header .basdugme button')].filter(b => b.checkVisibility()).map(b => b.id)")
    r["boyut"] = t.evaluate("[...document.querySelectorAll('header .basdugme button')].filter(b => b.checkVisibility()).map(b => [b.offsetWidth, b.offsetHeight])")
    r["ad"] = t.evaluate("document.querySelector('#kilavuzBtn').textContent.trim()")
    r["eyebrowSatir"] = t.evaluate("Math.round(document.querySelector('#eyebrow').getBoundingClientRect().height)")
    r["program"] = t.evaluate("Math.round(document.querySelector('#schedSection').getBoundingClientRect().top)")
    t.click("#ustMenuBtn"); t.wait_for_timeout(150)
    r["acik"] = t.evaluate("[document.querySelector('#theme').checkVisibility(), document.querySelector('#dilBtn').checkVisibility()]")
    # Faz 233 ile birlikte: "Yenilikler" kapalı menüde gizli, "⋯" noktalı; açınca menüde.
    r["yenilik"] = t.evaluate('''(() => { const y = document.querySelector('#yenilikBtn'); if(!y) return null;
        y.hidden = false; document.querySelector('header').removeAttribute('data-ustmenu');
        const kapali = y.checkVisibility(), nokta = getComputedStyle(document.querySelector('#ustMenuBtn'), '::after').content;
        document.querySelector('header').setAttribute('data-ustmenu', '');
        const acik = y.checkVisibility(), ad = document.querySelector('#yenilikBtn .ynad').offsetWidth > 8;
        y.hidden = true; return [kapali, nokta, acik, ad]; })()''')
    t.click("#theme"); t.wait_for_timeout(150)
    r["temaAcildi"] = t.evaluate("document.querySelector('#temaDlg').open")      # Faz 271: pencere
    t.click("#temaDuzen [data-duzen='dark']"); r["temaDegisti"] = t.evaluate("document.documentElement.getAttribute('data-theme')")
    t.click("#temaDlg .dlgx")
    r["kapandi"] = t.evaluate("!document.querySelector('header').hasAttribute('data-ustmenu')")
    t.click("#kilavuzBtn"); t.wait_for_timeout(200)
    r["kilavuz"] = t.evaluate("GORUNUM")
    r["genislik"] = t.evaluate("document.documentElement.scrollWidth")
    m = b.new_page(viewport={"width": 1440, "height": 900})
    m.goto(adres, wait_until="networkidle"); m.wait_for_timeout(600)
    r["masa"] = m.evaluate("[...document.querySelectorAll('header .basdugme button')].filter(b => b.checkVisibility() && b.id !== 'yenilikBtn').map(b => b.id)")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_telefon_ust_cubuk():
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
    assert r["gorunen"] == ["hizliAraBtn", "kilavuzBtn", "ustMenuBtn"], r
    assert all(w >= 44 and h >= 44 for w, h in r["boyut"]), r
    assert r["ad"] == "Kılavuz"
    assert r["eyebrowSatir"] < 24, r                # dönem satırı tek satır (önce iki)
    assert r["program"] < 305, r                    # önce 312 px
    assert r["acik"] == [True, True] and r["kapandi"] is True, r
    if r["yenilik"] is not None:
        assert r["yenilik"] == [False, '""', True, True], r
    assert r["temaAcildi"] is True and r["temaDegisti"] == "dark"
    assert r["kilavuz"] == "yardimSection" and r["genislik"] <= 390
    assert r["masa"] == ["hizliAraBtn", "kilavuzBtn", "theme", "dilBtn"], r
