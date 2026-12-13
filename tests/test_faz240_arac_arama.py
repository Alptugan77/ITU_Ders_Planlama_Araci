"""Faz 240 — Araçlar sayfasında süzgeç ve son kullanılanlar."""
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


def test_suzgec_ve_kayit():
    assert 'id="aracAra"' in K
    i = K.index("function renderAraclar(")
    f = K[i:K.index("\n}\n", i)]
    assert "hosgorSuz(uygun, q, metin)" in f and "cevir(a.ad)" in f
    assert "Son kullandıklarınız" in f
    i = K.index("function aracAc(")
    f = K[i:K.index("\n}\n", i)]
    assert 'localStorage_set("aracSon"' in f and "ARAC_SON_EN_COK" in f
    tam = ceviri.paket()["tam"]
    for t in ("Son kullandıklarınız", "Araçlarda ara"):
        assert t in tam


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KART = "[...document.querySelectorAll('#araclarBody .aracad')].map(e => e.textContent)"
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    t = b.new_page(viewport={"width": 1440, "height": 900}); t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
    t.evaluate("gorunumAc('araclarSection')"); t.wait_for_timeout(200)
    r["hepsi"] = len(t.evaluate(KART))
    t.fill("#aracAra", "yaz okul"); t.wait_for_timeout(150)
    r["yaz"] = t.evaluate(KART)
    t.fill("#aracAra", "dilekce"); t.wait_for_timeout(150)
    r["dilekce"] = t.evaluate(KART)
    t.fill("#aracAra", "calendar"); t.wait_for_timeout(150)
    r["ingilizce"] = t.evaluate(KART)
    t.fill("#aracAra", "zzqqxx"); t.wait_for_timeout(150)
    r["yok"] = t.evaluate("document.querySelector('#araclarBody').innerText")
    t.fill("#aracAra", ""); t.wait_for_timeout(150)
    t.locator("#araclarBody .aracoge", has_text="Dilekçe taslağı").first.click(); t.wait_for_timeout(400)
    t.evaluate("document.querySelector('#detail').close()")
    t.evaluate("gorunumAc('araclarSection')"); t.wait_for_timeout(200)
    r["son"] = t.evaluate("[...document.querySelectorAll('#araclarBody .aracson .aracad')].map(e => e.textContent)")
    r["odak"] = None
    t.click("#aracAra"); t.keyboard.type("ring"); t.wait_for_timeout(150)
    r["odak"] = t.evaluate("document.activeElement.id")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_arac_arama():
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
    assert r["hepsi"] >= 20
    assert any("Yaz okulu" in x for x in r["yaz"]) and len(r["yaz"]) < 6, r
    assert any("Dilekçe" in x for x in r["dilekce"]), r
    assert any("Takvim" in x for x in r["ingilizce"]), r
    assert "Eşleşen araç yok" in r["yok"], r
    assert r["son"] and "Dilekçe" in r["son"][0], r
    assert r["odak"] == "aracAra"
