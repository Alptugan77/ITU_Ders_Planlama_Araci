"""Faz 239 — telefonda "Daha" yaprağı raydaki başlıklarla gruplu."""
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


def test_baslik_ve_kirici():
    i = K.index("function renderSecNav(")
    f = K[i:K.index("\n}\n", i)]
    assert 'class="dahabaslik"' in f and "raysatirkes" in f and '"DİĞER"' in f
    assert ".ray[data-acik] .dahabaslik{display:block;flex:0 0 100%;order:var(--sira);" in CSS
    assert "DİĞER" in ceviri.paket()["tam"]


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
SATIR = '''() => { const s = [];
  for(const e of document.querySelectorAll('#secnav .dahabaslik, #secnav a[data-alt]')){
    if(!e.checkVisibility()) continue;
    const y = Math.round(e.getBoundingClientRect().top);
    let r = s.find(x => Math.abs(x.y - y) < 4);
    if(!r){ r = {y, ogeler: []}; s.push(r); }
    r.ogeler.push(e.classList.contains('dahabaslik') ? '#' + e.textContent : e.querySelector('.rayad.kisa').textContent);
  }
  return s.sort((a, b) => a.y - b.y).map(x => x.ogeler); }'''
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    t = ctx.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
    r["kapali"] = t.evaluate("[...document.querySelectorAll('#secnav .dahabaslik')].filter(e => e.checkVisibility()).length")
    t.click("#rayDaha"); t.wait_for_timeout(250)
    r["satirlar"] = t.evaluate(SATIR)
    r["genislik"] = t.evaluate("document.documentElement.scrollWidth")
    t.locator("#secnav a[data-alt]", has_text="Harita").click(); t.wait_for_timeout(250)
    r["gitti"] = t.evaluate("GORUNUM")
    m = b.new_page(viewport={"width": 1440, "height": 900})
    m.goto(adres, wait_until="networkidle"); m.wait_for_timeout(600)
    r["masa"] = m.evaluate("[...document.querySelectorAll('#secnav .dahabaslik')].filter(e => e.checkVisibility()).length")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_daha_gruplari():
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
    assert r["kapali"] == 0 and r["masa"] == 0, r
    s = r["satirlar"]
    basliklar = [x[0] for x in s if x[0].startswith("#")]
    assert basliklar[:2] == ["#BU DÖNEM", "#MEZUNİYET"], s
    # Her başlık kendi satırında; her grup yeni satırda başlıyor.
    assert all(len(x) == 1 for x in s if x[0].startswith("#")), s
    i = [x[0] for x in s].index("#MEZUNİYET")
    assert "Harita" in s[i + 1], s
    assert "Değişen" in s[1] and "Harita" not in s[1], s
    assert r["gitti"] == "roadmapSection"
    assert r["genislik"] <= 390
