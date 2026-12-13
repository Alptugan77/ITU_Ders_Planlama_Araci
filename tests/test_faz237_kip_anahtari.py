"""Faz 237 — kip anahtarı kendini açıklıyor."""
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


def test_alt_satir_ve_grup_adi():
    i = K.index("function renderModes(")
    f = K[i:K.index("\n}\n", i)]
    assert 'class="modealt"' in f and "KIP_ALT[m.key]" in f
    assert '"aria-label", "Hangi dersler"' in f
    tam = ceviri.paket()["tam"]
    for t in ("bu yarıyıl ve geride kalanlar", "üst yarıyıllar dahil", "Hangi dersler"):
        assert t in tam, t


def test_kip_adlari_degismedi():
    assert '{"key": "all", "label": AD_KISA,' in K       # "DEPAR" kullanıcı isteği
    assert '"label": f"{donem}. dönem + alttan",' in K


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
        r[ad + "Alt"] = t.evaluate("[...document.querySelectorAll('#modes .modealt')].map(e => e.textContent)")
        r[ad + "Satir"] = t.evaluate("new Set([...document.querySelectorAll('#modes .modebtn')].map(e => Math.round(e.getBoundingClientRect().top))).size")
        r[ad + "Boy"] = t.evaluate("Math.round(document.querySelector('#modes').getBoundingClientRect().height)")
        t.click("#modes .modebtn >> nth=1"); t.wait_for_timeout(300)
        r[ad + "Gecti"] = t.evaluate("document.querySelector('#modes .modebtn[aria-pressed=true] .modead').textContent")
        r[ad + "Genislik"] = t.evaluate("document.documentElement.scrollWidth")
        ctx.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_kip_anahtari():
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
        assert r[ad + "Alt"] == ["bu yarıyıl ve geride kalanlar", "üst yarıyıllar dahil"], r
        assert r[ad + "Satir"] == 1, r                 # iki kip yan yana
        assert r[ad + "Gecti"] == "DEPAR", r
    assert r["telBoy"] <= 70 and r["telGenislik"] <= 390, r
