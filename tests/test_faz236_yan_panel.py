"""Faz 236 — program yan paneli: tek uyarı kutusu, "Diğer işlemler" menüsü."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
K = UI.kaynak()


def test_menu_kimlikleri_korur():
    yan = re.search(r'<aside class="prgyan">(.*?)</aside>', K, re.S).group(1)
    m = yan[yan.index('id="paylasMenu"'):yan.index("</details>", yan.index('id="paylasMenu"'))]
    for k in ("crnLoad", "icsBtn", "pngBtn", "danismanBtn", "shareBtn", "bosDerslikBtn"):
        assert f'id="{k}"' in m, k
    assert 'id="crnBtn"' not in m


def test_uyari_kutusu_tek():
    i = K.index("function ozetUyariKutusu(")
    f = K[i:K.index("\n}\n", i)]
    assert "<details" in f and "uyarı" in f and "OZET_UYARI_ACIK" in f


def test_ingilizce():
    p = ceviri.paket()
    assert "Diğer işlemler" in p["tam"]
    assert any("uyarı" in k for k, _ in p["kaliplar"])


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    t = b.new_page(viewport={"width": 1440, "height": 900}); t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
    r["gorunenDugme"] = t.evaluate("[...document.querySelectorAll('.prgyan .toolbar button')].filter(b => b.checkVisibility()).map(b => b.id)")
    r["uyari"] = t.evaluate("document.querySelector('#schedSummary .ozetuyari summary').textContent.replace(/\\s+/g, ' ').trim()")
    r["yanBoy"] = t.evaluate("Math.round(document.querySelector('.prgyan').getBoundingClientRect().height)")
    t.click("#paylasMenu summary"); t.wait_for_timeout(150)
    r["menuAcik"] = t.evaluate("[...document.querySelectorAll('#paylasMenu .aracmenuliste button')].filter(b => b.checkVisibility()).length")
    t.click("#danismanBtn"); t.wait_for_timeout(400)
    r["danisman"] = t.evaluate("document.querySelector('#detail').open")
    r["menuKapandi"] = t.evaluate("!document.querySelector('#paylasMenu').open")
    t.evaluate("document.querySelector('#detail').close()")
    t.click("#schedSummary .ozetuyari summary"); t.wait_for_timeout(100)
    t.evaluate("render()"); t.wait_for_timeout(100)
    r["acikKalir"] = t.evaluate("document.querySelector('#schedSummary .ozetuyari').open")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_yan_panel():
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
    assert "crnBtn" in r["gorunenDugme"] and "shareBtn" not in r["gorunenDugme"], r
    assert r["uyari"].startswith("⚠ 2 uyarı") and "GEO 331E dolu" in r["uyari"], r
    assert r["menuAcik"] == 6 and r["danisman"] is True and r["menuKapandi"] is True, r
    assert r["acikKalir"] is True
