"""Faz 204 — telefonda final listesi katlı; masaüstünde açık."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()


def test_katlanir_ve_secim_korunuyor():
    i = JS.index("function renderFinaller()")
    govde = JS[i:JS.index("\n}\n", i)]
    assert '<details class="finalkatla"' in govde and '<${tek ? "div" : "summary"} class="finalust">' in govde
    assert 'matchMedia("(max-width:700px)")' in govde
    assert "FINAL_ACIK = d.open" in govde


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac(kayitli=True)
from playwright.sync_api import sync_playwright
r = {}
OLC = '''() => { const d = document.querySelector('#finalBody .finalkatla');
  return {acik: d.open, yuk: document.querySelector('#finalBody').offsetHeight,
          ozet: document.querySelector('#finalBody summary').innerText.replace(/\\s+/g, ' ')}; }'''
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    for ad, w, mob in (("tel", 390, True), ("masa", 1440, False)):
        c = b.new_context(viewport={"width": w, "height": 900}, is_mobile=mob, has_touch=mob)
        t = c.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
        t.goto(adres, wait_until="networkidle"); t.evaluate("gorunumAc('schedSection')"); t.wait_for_timeout(700)
        r[ad] = t.evaluate(OLC)
        if ad == "tel":
            t.click("#finalBody summary"); t.wait_for_timeout(150)
            t.evaluate("renderFinaller()")          # şube değişimi gibi yeniden çizim
            r["telSonra"] = t.evaluate(OLC)
        c.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_final_katli():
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
    assert r["tel"]["acik"] is False and r["tel"]["yuk"] < 120, r["tel"]
    assert "sınav" in r["tel"]["ozet"]                 # kapalıyken özet görünüyor
    assert r["telSonra"]["acik"] is True               # kullanıcının seçimi korunuyor
    assert r["masa"]["acik"] is True
