"""Faz 234 — üst çubuktaki iki durum satırı tek çipte."""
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


def test_satirlar_kapta_kurulumda_eski_duzen():
    i = K.index('id="veriOzet"')
    kap = K[i:K.index("</header>", i)]
    assert 'id="subtitle"' in kap and 'id="veriYasi"' in kap and 'id="veriCip"' in kap
    assert ".veriozet,.veripanel{display:contents}" in CSS


def test_uyari_cipte_kayit_haftasi_acik():
    i = K.index("function veriCipCiz(")
    f = K[i:K.index("\n}\n", i)]
    assert "dusenKaynaklar()" in f and "DATA.termGraded" in f and "stale" in f
    assert "kayitHaftasiMi()" in f


def test_ingilizce():
    p = ceviri.paket()
    assert "Veri tarihi bilinmiyor" in p["tam"]
    assert any("Veri: bugün" in k for k, _ in p["kaliplar"])


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
G = "(s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }"
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    for ad, vp, mob in (("masa", {"width": 1440, "height": 900}, False), ("tel", {"width": 390, "height": 844}, True)):
        ctx = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob)
        t = ctx.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
        t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
        r[ad + "Cip"] = t.evaluate("document.querySelector('#veriCipYazi').textContent")
        r[ad + "KapaliSatir"] = [t.evaluate(G, "#subtitle"), t.evaluate(G, "#veriYasi")]
        r[ad + "Program"] = t.evaluate("Math.round(document.querySelector('#schedSection').getBoundingClientRect().top)")
        t.click("#veriCip"); t.wait_for_timeout(150)
        r[ad + "AcikSatir"] = [t.evaluate(G, "#subtitle"), t.evaluate(G, "#veriYasi")]
        r[ad + "Aria"] = t.evaluate("document.querySelector('#veriCip').getAttribute('aria-expanded')")
        t.keyboard.press("Escape"); t.wait_for_timeout(150)
        r[ad + "Esc"] = t.evaluate(G, "#veriYasi")
        r[ad + "Genislik"] = t.evaluate("document.documentElement.scrollWidth")
        ctx.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_veri_cipi():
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
        assert r[ad + "Cip"].startswith("Veri: "), r
        assert r[ad + "KapaliSatir"] == [False, False], r
        assert r[ad + "AcikSatir"] == [True, True], r
        assert r[ad + "Aria"] == "true" and r[ad + "Esc"] is False, r
    assert r["telProgram"] < 290, r          # önce 312 px
    assert r["telGenislik"] <= 390
