"""Faz 206 — kılavuz Araçlar'ı anlatıyor; Yenilikler son turun araçlarını içeriyor."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
K = UI.kaynak()


def test_kilavuz_araclara_gotururuyor():
    i = K.index('id="yardimSection"')
    kilavuz = K[i:K.index("</section>", i)]
    assert 'data-git="araclarSection"' in kilavuz
    assert "Daha fazla araç" in kilavuz


def test_yenilikler_son_turu_iceriyor():
    i = K.index("const YENILIKLER = [")
    blok = K[i:K.index("\n];", i)]
    acilar = re.findall(r'ac: "([^"]*)"', blok)
    for ac in ("araclarSection", "intibakDialog", "yazPlanDialog", "bosDerslikDialog"):
        assert ac in acilar, ac


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    pg.evaluate("yeniliklerDialog()"); pg.wait_for_timeout(300)
    i = pg.evaluate("YENILIKLER.findIndex(g => g.ac === 'intibakDialog')")
    pg.click(f'[data-yn-ac="{i}"]'); pg.wait_for_timeout(400)
    r["intibak"] = pg.evaluate("document.querySelector('#detail').open && /intibak|DGS/i.test(document.querySelector('#detailBody').innerText)")
    pg.evaluate("document.querySelector('#detail').close()")
    pg.evaluate("gorunumAc('yardimSection')"); pg.wait_for_timeout(200)
    pg.click('#yardimSection [data-git="araclarSection"]'); pg.wait_for_timeout(300)
    r["kilavuz"] = pg.evaluate("GORUNUM")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_yenilik_ve_kilavuz_dugmeleri():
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
    assert r["intibak"] is True
    assert r["kilavuz"] == "araclarSection"
