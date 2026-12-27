"""Faz 316 — telefonda "Kaydedilen" sekmesi varken Karşılaştır düğmesi okunuyor."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]

_CANLI = r'''
import sys, json
sys.path[:0] = ["tools", "src"]
import vitrin
from playwright.sync_api import sync_playwright
adres, h = vitrin.ac(kayitli=True)
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True).new_page()
    pg.clock.set_fixed_time("2026-09-30T09:00:00+03:00")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
    pg.evaluate("() => { gorunumAc('schedSection'); active = 0; resetTo(0); }"); pg.wait_for_timeout(300)
    olc = """() => { const t = document.querySelector('#tabs'), k = document.querySelector('#karsilastir');
      const r = document.createRange(); r.selectNodeContents(k); const y = r.getBoundingClientRect(), s = t.getBoundingClientRect();
      return {sekme: [...t.querySelectorAll('.tab')].map(x => x.innerText), tam: k.scrollWidth <= k.clientWidth + 1,
              icinde: y.left >= s.left - 1 && y.right <= s.right + 1,
              baslik: t.querySelector('[data-i="0"]').title, kaynak: !!t.querySelector('.kaynaktab')}; }"""
    for w in (360, 390, 430):
        pg.set_viewport_size({"width": w, "height": 844}); pg.wait_for_timeout(100); out[w] = pg.evaluate(olc)
    out["serit"] = pg.evaluate("""() => { const b = document.createElement('div'); b.className = 'anaekranipucu'; b.innerHTML = '<span>x</span><button>y</button>';
      document.body.append(b); return [b.getBoundingClientRect().bottom, document.querySelector('.ray').getBoundingClientRect().top]; }""")
    b.close()
h.shutdown()
print(json.dumps(out, ensure_ascii=False))
'''


def test_KARSILASTIR_telefonda_okunuyor_canli(tmp_path):
    pytest.importorskip("playwright")
    y = tmp_path / "canli.py"
    y.write_text(_CANLI, encoding="utf-8")
    r = subprocess.run([sys.executable, str(y)], cwd=KOK, capture_output=True, text=True, timeout=120)
    if "Executable doesn't exist" in r.stderr:
        pytest.skip("chromium yok")
    assert r.returncode == 0, r.stderr[-2000:]
    olcum = json.loads(r.stdout.strip().splitlines()[-1])
    serit = olcum.pop("serit")
    assert serit[0] <= serit[1], serit                        # ana ekran ipucu alt çubuğu kapatmıyor
    for w, o in olcum.items():
        assert o["kaynak"] and o["tam"], (w, o)
        assert o["icinde"] or w == "360", (w, o)              # en dar telefonda şerit kayabilir, düğme yine ezilmez
        assert not any("kampüs" in s or "bekleme" in s for s in o["sekme"]), (w, o)
        assert "kredi" in o["baslik"], (w, o)


def test_dolus_rozeti_satiri_kaplamiyor():
    assert ".kgsatir>.yerdurum{justify-self:start}" in (KOK / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")


def test_denklik_metinleri_ingilizce():
    from itucap.ceviriler import f316_denklik as C
    kaynak = (KOK / "src/itucap/arayuz/js/03-notlar-ve-riskler.js").read_text(encoding="utf-8")
    duz = " ".join(kaynak.split())
    assert 'title="Programa eklemek için tıklayınız"' in kaynak
    assert "şubesi programınıza açık olduğundan dilekçesiz alınabilir, diğerleri dilekçeyle saydırılır" in duz
    assert "Programa eklemek için tıklayınız" in C.TAM
    assert any(k.startswith("şubesi programınıza açık olduğundan dilekçesiz") for k in C.TAM)
