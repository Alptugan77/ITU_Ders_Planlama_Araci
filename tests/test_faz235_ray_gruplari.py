"""Faz 235 — rayda tek öğelik üç başlık birleşti; kılavuz yalnız üst çubukta."""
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


def test_gruplar():
    i = K.index("const SECTIONS = [")
    blok = K[i:K.index("\n];", i)]
    import re
    gruplar = list(dict.fromkeys(re.findall(r'\["\w+", "[^"]+", "([^"]+)"', blok)))
    assert gruplar == ["BU DÖNEM", "MEZUNİYET", "ARAÇLAR VE AYARLAR"], gruplar
    assert "ARAÇLAR VE AYARLAR" in ceviri.paket()["tam"]


def test_kilavuz_rayda_yok_ama_acilinca_var():
    assert 'const RAYDA_YOK = ["yardimSection"];' in K
    i = K.index("function rayGizli(")
    f = K[i:K.index("\n}\n", i)]
    assert f.index("if(id === GORUNUM) return false;") < f.index("RAYDA_YOK")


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
    r["baslik"] = t.evaluate("[...document.querySelectorAll('#secnav .raybaslik')].map(e => e.textContent)")
    r["kilavuzRayda"] = t.evaluate("!!document.querySelector('#secnav a[data-gorunum=yardimSection]')")
    r["rayBoy"] = t.evaluate("Math.round(document.querySelector('#secnav').scrollHeight)")
    t.click("#kilavuzBtn"); t.wait_for_timeout(250)
    r["acikRayda"] = t.evaluate("[GORUNUM, !!document.querySelector('#secnav a[data-gorunum=yardimSection][aria-current=page]')]")
    m = b.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    m.on("pageerror", lambda e: hata.append(str(e)))
    m.goto(adres, wait_until="networkidle"); m.wait_for_timeout(800)
    m.click("#rayDaha"); m.wait_for_timeout(200)
    r["daha"] = m.evaluate("[...document.querySelectorAll('#secnav a[data-alt] .rayad.kisa')].filter(e => e.offsetParent).map(e => e.textContent)")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_ray_gruplari():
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
    assert r["baslik"] == ["BU DÖNEM", "MEZUNİYET", "ARAÇLAR VE AYARLAR"], r
    assert r["kilavuzRayda"] is False
    assert r["acikRayda"] == ["yardimSection", True], r
    assert "Kılavuz" not in r["daha"] and "Araçlar" in r["daha"], r
