"""Faz 205 — ray grupları "Bu dönem / Mezuniyet"; görünümlerin sonunda ilgili araçlar."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()


def _sections():
    i = JS.index("const SECTIONS = [")
    return re.findall(r'^\s*\["(\w+)", "[^"]+", "([^"]+)"', JS[i:JS.index("];", i)], re.M)


def test_grup_adlari_ogrencinin_sozlugunde():
    gruplar = [g for _, g in _sections()]
    assert "PLANLA" not in gruplar and "DURUM" not in gruplar
    assert dict(_sections())["changeSection"] == "BU DÖNEM"
    # Gruplar ardışık: aynı başlık rayda iki kez çıkmıyor.
    sira = [g for i, g in enumerate(gruplar) if i == 0 or gruplar[i - 1] != g]
    assert len(sira) == len(set(sira)), sira
    for g in set(gruplar):
        assert g in ceviri.TAM, g


def test_ilgili_araclarin_yeri_gercek_gorunum():
    ids = {i for i, _ in _sections()}
    i = JS.index("const ARACLAR = [")
    yerler = re.findall(r'yer: \[([^\]]*)\]', JS[i:JS.index("function araclarUygun", i)])
    assert len(yerler) >= 12
    for y in yerler:
        for g in re.findall(r'"(\w+)"', y):
            assert g in ids, g
    assert "ilgiliAraclar(id)" in JS
    assert "İlgili araçlar" in ceviri.TAM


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
    r["baslik"] = pg.evaluate("[...document.querySelectorAll('#secnav .raybaslik')].map(e => e.textContent)")
    pg.evaluate("gorunumAc('basvuruSection')"); pg.wait_for_timeout(250)
    pg.evaluate("gorunumAc('roadmapSection')"); pg.wait_for_timeout(250)
    pg.evaluate("gorunumAc('basvuruSection')"); pg.wait_for_timeout(250)
    r["satir"] = pg.evaluate("document.querySelectorAll('#basvuruSection > .ilgiliarac').length")
    r["dugme"] = pg.evaluate("[...document.querySelectorAll('#basvuruSection > .ilgiliarac button')].map(b => b.textContent)")
    pg.locator("#basvuruSection .ilgiliarac button", has_text="Geçiş intibakı").click(); pg.wait_for_timeout(400)
    r["intibak"] = pg.evaluate("document.querySelector('#detail').open")
    pg.evaluate("document.querySelector('#detail').close()")
    pg.locator("#basvuruSection .ilgiliarac [data-ilgili-tum]").click(); pg.wait_for_timeout(300)
    r["tum"] = pg.evaluate("GORUNUM")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_ilgili_araclar():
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
    assert r["baslik"][:2] == ["BU DÖNEM", "MEZUNİYET"]
    assert r["satir"] == 1                      # yeniden açınca çoğalmıyor
    assert any("intibak" in d for d in r["dugme"]) and "Bütün araçlar" in r["dugme"]
    assert r["intibak"] is True
    assert r["tum"] == "araclarSection"
