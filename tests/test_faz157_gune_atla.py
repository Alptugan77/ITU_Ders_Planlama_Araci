"""Faz 157 — telefonda güne atla.

Kullanıcı (03.12.2026): "can you continue to develop and then merge
everything". Telefonda gün listesi beş günü alt alta diziyor; dolu bir
haftada sayfa ~4000px ve belli bir güne inmenin kısa yolu yoktu.

* Listenin üstünde yapışkan bir gün şeridi: gün adı + ders sayısı.
* Dokununca o güne kayıyor; kaydırdıkça bulunduğun gün seçili.
* Bugün vurgulu; meşgul saat ders sayılmıyor.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def test_SERIT_ve_bolum_kimlikleri():
    assert "function gunAtlaHTML(byDay)" in K and "gunAtlaBagla(box);" in K
    assert '<section id="gun${d}">' in K
    assert '<nav class="gunatla" aria-label="Güne git">' in K
    # Meşgul saat ders sayısına girmiyor.
    assert ".filter(x => !x.busy).length" in K
    # Gözcü bantta olanları tutuyor (yalnız değişenler bildiriliyor).
    assert "const bantta = new Set();" in K


def test_CSS_yapiskan_ve_44px():
    assert ".gunatla{position:sticky;top:0;" in K
    assert "min-height:calc(var(--sp-11) + var(--sp-6))" in K     # 32+12 = 44px
    assert '.daylist section[id^="gun"]{scroll-margin-top:' in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                      reduced_motion="reduce")
    pg = c.new_page(); pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    DURUM = """() => { const s = document.querySelector('.gunatla');
      const r = s.getBoundingClientRect();
      return {gun: [...s.querySelectorAll('[data-gun]')].map(b => [b.dataset.gun,
                 b.querySelector('small').textContent.trim(), Math.round(b.getBoundingClientRect().height)]),
              secili: [...s.querySelectorAll('[aria-current]')].map(b => b.dataset.gun),
              ust: Math.round(r.top), alt: Math.round(r.bottom),
              tasma: document.documentElement.scrollWidth - innerWidth}; }"""
    print("ILK:" + json.dumps(pg.evaluate(DURUM)))
    pg.tap(".gunatla [data-gun='4']"); pg.wait_for_timeout(500)
    d = pg.evaluate(DURUM)
    d["baslik"] = pg.evaluate("Math.round(document.querySelector('#gun4 h3').getBoundingClientRect().top)")
    print("PER:" + json.dumps(d))
    pg.tap(".gunatla [data-gun='2']"); pg.wait_for_timeout(500)
    print("SAL:" + json.dumps(pg.evaluate(DURUM)))
    c.close()
    c = b.new_context(viewport={"width": 1440, "height": 900})
    pg = c.new_page(); pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("MASA:" + json.dumps(pg.evaluate("() => { const s = document.querySelector('.gunatla'); return !!s && s.getBoundingClientRect().height > 0; }")))
    c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    ilk, per, sal = (json.loads(c[k]) for k in ("ILK", "PER", "SAL"))
    # Beş gün, her biri 44px; vitrinde cuma yalnız meşgul saat → "–".
    assert [g for g, _, _ in ilk["gun"]] == ["1", "2", "3", "4", "5"]
    assert all(y >= 44 for *_, y in ilk["gun"]), ilk
    assert dict((g, n) for g, n, _ in ilk["gun"])["5"] == "–"
    assert ilk["tasma"] <= 0
    # Dokununca: şerit üstte yapışık, gün başlığı şeridin altında görünür, seçili.
    assert per["ust"] == 0 and per["secili"] == ["4"], per
    assert per["alt"] <= per["baslik"] < per["alt"] + 40, per
    assert sal["secili"] == ["2"], sal
    # Masaüstünde ızgara var, şerit görünmüyor.
    assert json.loads(c["MASA"]) is False
