"""Faz 233 — üstte tek bildirim; yenilikler üst çubukta noktalı düğme."""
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


def test_seritler_tek_sinifta_ve_sirali():
    sira = [K.index(f'id="{x}"') for x in ("sonraki", "notSonrasi", "yeniDonem", "kayitDenetim", "yedekHatir")]
    assert sira == sorted(sira)
    assert K.count('class="note bildirimserit') == 5


def test_yenilik_serit_degil_dugme():
    assert 'id="yenilikler"' not in K
    assert 'id="yenilikBtn"' in K and "ynnokta" in K
    i = K.index("function renderYenilikler(")
    f = K[i:K.index("\n}\n", i)]
    assert "#yenilikBtn" in f and "Tamam, gördüm" not in f


def test_tek_bildirim_kurali():
    assert ":has(> .bildirimserit.isli:not([hidden])) > :is(#sonraki,#yedekHatir)," in CSS
    assert ':root[data-gorunum="schedSection"] #sonraki:not([hidden]) ~ #yedekHatir{display:none}' in CSS
    for x in ("notSonrasi", "yeniDonem", "kayitDenetim"):
        assert 'class="note bildirimserit isli ' in K.split(f'id="{x}"')[0][-80:]


def test_ingilizce():
    assert "Son ziyaretinizden bu yana eklenen araçlar" in ceviri.paket()["tam"]


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
GORUNEN = "() => [...document.querySelectorAll('.bildirimserit')].filter(e => e.offsetHeight > 0).map(e => e.id)"
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    for ad, vp, mob in (("masa", {"width": 1440, "height": 900}, False), ("tel", {"width": 390, "height": 844}, True)):
        ctx = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob)
        t = ctx.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
        t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
        r[ad + "Gorunen"] = t.evaluate(GORUNEN)
        r[ad + "Dugme"] = t.evaluate("(() => { const b = document.querySelector('#yenilikBtn'); const m = document.querySelector('#ustMenuBtn'); return !b.hidden && ((b.offsetWidth > 0 && b.offsetHeight >= 34) || !!(m && m.checkVisibility())); })()")  # Faz 238: telefonda "⋯" içinde
        r[ad + "Sayi"] = t.evaluate("document.querySelector('#yenilikBtn .ynsayi').textContent")
        r[ad + "Program"] = t.evaluate("Math.round(document.querySelector('#schedSection').getBoundingClientRect().top)")
        # İki şerit birden açılırsa yalnız ilki
        t.evaluate("document.querySelector('#kayitDenetim').hidden = false; document.querySelector('#kayitDenetim').textContent = 'x'")
        r[ad + "Iki"] = t.evaluate(GORUNEN)
        t.evaluate("gorunumAc('panels')"); t.wait_for_timeout(200)
        r[ad + "Obur"] = t.evaluate(GORUNEN)
        t.evaluate("document.querySelector('#kayitDenetim').hidden = true")
        if t.evaluate("!!document.querySelector('#ustMenuBtn') && document.querySelector('#ustMenuBtn').checkVisibility()"):
            t.click("#ustMenuBtn"); t.wait_for_timeout(150)     # Faz 238: telefonda "⋯" menüsünde
        t.click("#yenilikBtn"); t.wait_for_timeout(300)
        r[ad + "Pencere"] = t.evaluate("document.querySelector('#detail').open && /Yenilikler/.test(document.querySelector('#detailBody').innerText)")
        r[ad + "Gizlendi"] = t.evaluate("document.querySelector('#yenilikBtn').hidden")
        r[ad + "Genislik"] = t.evaluate("document.documentElement.scrollWidth")
        ctx.close()
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_tek_bildirim():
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
        assert r[ad + "Gorunen"] == ["sonraki"], r
        assert r[ad + "Iki"] == ["kayitDenetim"], r       # iş isteyen şerit öne geçer
        assert r[ad + "Obur"] == ["kayitDenetim"], r      # programda değilken sıradaki
        assert r[ad + "Dugme"] is True and int(r[ad + "Sayi"]) > 0, r
        assert r[ad + "Pencere"] is True and r[ad + "Gizlendi"] is True, r
    assert r["masaProgram"] < 280, r                      # önce 264+ (iki şerit) → tek şerit
    assert r["telGenislik"] <= 390
