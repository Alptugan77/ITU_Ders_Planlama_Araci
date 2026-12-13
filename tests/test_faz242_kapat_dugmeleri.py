"""Faz 242 — şeritlerdeki kapatma düğmeleri köşede küçük ×."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
K = UI.kaynak()
CSS = UI._arayuz_metni("stil.css")


def test_carpi_ve_ad():
    for kimlik in ('class="kapat kapatx" data-kapat="1"', 'id="nsKapat"', 'id="kdKapat"'):
        i = K.index(kimlik)
        dugme = K[K.rindex("<button", 0, i):K.index("</button>", i)]
        assert "kapatx" in dugme and "aria-label=" in dugme and "×" in dugme, kimlik
    assert ">Kapat</button>" not in K[K.index("function renderSonraki("):K.index("function renderSonraki(") + 4000]
    assert ".kapatx{display:inline-flex" in CSS and "min-width:var(--hit-touch)" in CSS


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    for ad, vp, mob in (("masa", {"width": 1440, "height": 900}, False), ("tel", {"width": 390, "height": 844}, True)):
        ctx = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob)
        t = ctx.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
        t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
        r[ad + "Boyut"] = t.evaluate("(() => { const b = document.querySelector('#sonraki .kapatx').getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })()")
        r[ad + "Ad"] = t.evaluate("document.querySelector('#sonraki .kapatx').getAttribute('aria-label')")
        t.click("#sonraki .kapatx"); t.wait_for_timeout(150)
        r[ad + "Kapandi"] = t.evaluate("document.querySelector('#sonraki').hidden")
        ctx.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_kapat_dugmeleri():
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
    for ad in ("masa", "tel"):
        w, h = r[ad + "Boyut"]
        assert w >= 44 and h >= 44 and w <= 52, r
        assert r[ad + "Ad"] == "Kapat" and r[ad + "Kapandi"] is True, r
