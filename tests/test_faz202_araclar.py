"""Faz 202 — Araçlar görünümü: bütün araçlar tek yerde, ⌘K paletiyle aynı kayıttan."""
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
HTML = UI.kaynak()


def _kayit() -> str:
    i = JS.index("const ARAC_GRUPLARI")
    return JS[i:JS.index("function araclarUygun", i)]


def test_gorunum_rayda_simgeli_ve_sablonda():
    assert '["araclarSection", "Bütün araçlar", "ARAÇLAR VE AYARLAR",' in JS   # Faz 235
    assert re.search(r'^\s*araclarSection: "M', JS, re.M), "rayda simgesi olmalı"
    assert 'id="araclarSection"' in HTML and 'id="araclarBody"' in HTML
    # Sade görünüm araç listesini gizlemiyor: keşfin ana yeri orası.
    sade = re.search(r"const SADE_GIZLI = \[([^\]]*)\]", JS).group(1)
    assert "araclarSection" not in sade


def test_palet_ayni_kayittan_okuyor():
    i = JS.index("function paletVerisi()")
    govde = JS[i:JS.index("function hizliAraDialog(", i)]
    assert "araclarUygun().forEach" in govde
    # Eski elle yazılmış liste geri gelmesin (iki liste ayrışıyordu).
    assert '].forEach(([ad, anahtar, fn])' not in govde


def test_her_arac_grubu_ve_islevi_var():
    k = _kayit()
    gruplar = set(re.findall(r'^\s*\["(\w+)", "[^"]+", "[^"]+"\],$', k, re.M))
    assert gruplar == {"kayit", "donem", "mezuniyet", "veri"}
    araclar = re.findall(r'\{grup: "(\w+)", ad: "([^"]+)"', k)
    assert len(araclar) >= 20
    assert {g for g, _ in araclar} <= gruplar
    # Daha önce yalnız paletten (ya da bir pencerenin içinden) açılanlar burada.
    adlar = {a for _, a in araclar}
    for ad in ("Geçiş intibakı (yatay geçiş / DGS)", "Yaz okulu planlayıcı",
               "Dersten çekilme (W) simülatörü", "Şifreli QR / cihaz aktarımı",
               "Boş derslik bul", "Değişim (Erasmus) öğrenim anlaşması"):
        assert ad in adlar, ad
    for fn in set(re.findall(r"\b([a-zA-Z]+(?:Dialog|Yazdir))\(", k)):
        assert re.search(rf"(?:async )?function {fn}\(", JS), fn


def test_ingilizce_karsiliklar():
    k = _kayit()
    metinler = (re.findall(r'ad: "([^"]+)"', k) + re.findall(r'aciklama: "([^"]+)"', k)
                + [m for t in re.findall(r'^\s*\["\w+", "([^"]+)", "([^"]+)"\],$', k, re.M) for m in t])
    tam = {ceviri._bosluk(x) for x in ceviri.TAM}
    eksik = [m for m in metinler if ceviri._bosluk(m) not in tam]
    assert not eksik, eksik


def test_kaydirma_scrollIntoView_degil():
    i = JS.index("function aracKaydir(")
    assert "scrollIntoView(" not in JS[i:JS.index("function araclarUygun", i)]   # Faz 48 kuralı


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
    pg.click('#secnav a[data-gorunum="araclarSection"]'); pg.wait_for_timeout(300)
    r["dugme"] = pg.locator("#araclarBody .arackatli .aracoge").count()          # Faz 299: üstte o günün araçları da var
    r["uygun"] = pg.evaluate("araclarUygun().length")
    r["palet"] = pg.evaluate("paletVerisi().filter(o => o.grup === 'Hızlı işlemler').length")
    pg.locator("#araclarBody .arackatli .aracoge", has_text="Geçiş intibakı").click(); pg.wait_for_timeout(500)
    r["intibak"] = pg.evaluate("document.querySelector('#detail').open && !!document.querySelector('#detail h2')")
    pg.evaluate("document.querySelector('#detail').close()")
    pg.evaluate("gorunumAc('araclarSection')"); pg.wait_for_timeout(200)
    pg.locator("#araclarBody .arackatli .aracoge", has_text="Dönem içi puan").click(); pg.wait_for_timeout(400)
    r["gorunum"] = pg.evaluate("GORUNUM")
    t = b.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(600)
    t.click("#rayDaha"); t.wait_for_timeout(200)
    t.click('#secnav a[data-gorunum="araclarSection"]'); t.wait_for_timeout(300)
    r["telGenislik"] = t.evaluate("document.documentElement.scrollWidth")
    r["telYukseklik"] = t.evaluate("Math.min(...[...document.querySelectorAll('#araclarBody .aracoge, #araclarBody summary')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect().height))")
    r["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_araclar():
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
    assert r["dugme"] == r["uygun"] == r["palet"] >= 20
    assert r["intibak"] is True
    assert r["gorunum"] == "creditSection"
    assert r["telGenislik"] <= 390
    assert r["telYukseklik"] >= 44           # telefonda dokunma hedefi (Faz 50)
