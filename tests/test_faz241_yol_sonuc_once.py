"""Faz 241 — yol haritasında bitiş kartları önce, senaryo panosu katlı."""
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


def test_sira_kartlar_sonra_ayar():
    f = K[K.index("function renderRoadmap(){"):]
    f = f[:f.index("\n}\n")]
    son = f[f.rindex("body.innerHTML = `"):]
    assert son.index("yhprogramlar") < son.index("${ayarlar}") < son.index("${varsayim}")
    assert "Senaryoyu değiştir" in ceviri.paket()["tam"]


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
        t.evaluate("gorunumAc('roadmapSection')"); t.wait_for_timeout(400)
        r[ad + "Kart"] = t.evaluate("Math.round(document.querySelector('.yhprogram').getBoundingClientRect().top + scrollY)")
        r[ad + "Ayar"] = t.evaluate("Math.round(document.querySelector('.yhayarkatli').getBoundingClientRect().top + scrollY)")
        r[ad + "Kapali"] = t.evaluate("!document.querySelector('.yhayarkatli').open && !document.querySelector('#yhYuk').checkVisibility()")
        t.click(".yhayarkatli > summary"); t.wait_for_timeout(150)
        t.fill("#yhYuk", "15"); t.press("#yhYuk", "Enter"); t.wait_for_timeout(1500)
        r[ad + "Senaryo"] = t.evaluate("[!!document.querySelector('.yhseritsenaryo'), document.querySelector('.yhayarkatli').open]")
        ctx.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_yol_sonuc_once():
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
        assert r[ad + "Kart"] < r[ad + "Ayar"], r
        assert r[ad + "Kapali"] is True, r
        assert r[ad + "Senaryo"] == [True, True], r      # senaryo açıkken pano açık kalır
    assert r["masaKart"] < 450, r                        # önce ~560 px
