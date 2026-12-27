"""Faz 305 — aday ders satırı telefonda üç kat: kod + ad + puan · rozetler · gerekçe + kredi + boş yer."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]

_CANLI = r'''
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
OKU = """() => { const R = e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height}; };
  return [...document.querySelectorAll('#cands tr[data-course]')].map(tr => { const td = tr.querySelectorAll(':scope > td'), w = [...tr.querySelectorAll('.why')];
    const ilk = w[0], pad = ilk ? parseFloat(getComputedStyle(ilk).paddingRight) : 0;
    return {ders: tr.dataset.course, h: tr.getBoundingClientRect().height, alt: tr.getBoundingClientRect().bottom, why: w.map(R), pad, ad: R(tr.querySelector('.adayad')), kod: R(tr.querySelector('.adaybas b')),
      puan: R(td[0]), kredi: R(td[3]), yer: R(td[5]), rol: !!tr.querySelector('.adayrol'), sub: [...tr.querySelectorAll('.capsub,.capbar')].some(e => e.offsetParent), metin: td[5].innerText}; }); }"""
out = {}; hata = []
adres, h = vitrin.ac()
with sync_playwright() as p:
    b = p.chromium.launch()
    for ad, w, dar in (("tel", 390, True), ("dar", 320, True), ("masa", 1280, False)):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", has_touch=dar, is_mobile=dar).new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        pg.evaluate("gorunumAc('candSection')"); pg.wait_for_timeout(300)
        out[ad] = {"satir": pg.evaluate(OKU), "roller": pg.evaluate("new Set(M().candidates.map(c => c.role)).size"), "tasma": pg.evaluate("document.documentElement.scrollWidth - innerWidth")}
        if ad == "tel":
            pg.evaluate("() => { M().candidates.forEach(c => { c.role = 'ANADAL'; }); renderCandidates(); }")
            out["tek"] = pg.evaluate("document.querySelectorAll('#cands .adayrol').length")
            pg.evaluate("() => { M().candidates[0].sections.forEach(s => { s.capacity = 0; }); renderCandidates(); }")
            out["yok"] = pg.evaluate(OKU)[0]
            out["en"] = pg.evaluate("""() => { document.documentElement.lang = 'en'; const t = document.querySelectorAll('#cands tr[data-course] > td');
              return [t[0], t[3]].map(e => getComputedStyle(e, '::after').content); }""")
        pg.context.close()
    b.close(); h.shutdown()
out["hata"] = hata
print(json.dumps(out))
'''


def test_css_metinlerinin_ingilizcesi_var():
    """Çeviri katmanı `content` metnini görmüyor: Türkçe her seçicinin `:root[lang="en"]` karşılığı olmalı."""
    css = re.sub(r"/\*.*?\*/", "", "".join(p.read_text(encoding="utf-8") for p in [KOK / "src/itucap/arayuz/stil.css", *sorted((KOK / "src/itucap/arayuz/tema").glob("*.css"))]), flags=re.S)
    kurallar = re.findall(r"([^{}]+)\{[^{}]*content:\s*\"([^\"]*)\"", css)
    yazili = [(s.strip(), m) for s, m in kurallar if re.search(r"[A-Za-zÇĞİÖŞÜçğıöşü]{2}", re.sub(r"\\[0-9A-Fa-f]+", "", m))]
    ing = " ".join(s for s, _ in yazili if 'lang="en"' in s)
    tr = [s for s, _ in yazili if 'lang="en"' not in s]
    assert len(tr) >= 5
    for s in tr:
        anahtar = re.search(r'\[data-role="\w+"\]|td\.\w+', s)
        assert anahtar and anahtar.group(0) in ing, s


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=240)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-1500:]
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []
    for ad in ("tel", "dar"):
        assert o[ad]["tasma"] <= 0
        for s in o[ad]["satir"] + [o["yok"]]:
            ortak = lambda x, y: abs((x["t"] + x["b"]) / 2 - (y["t"] + y["b"]) / 2)        # noqa: E731
            assert ortak(s["kod"], s["ad"]) < 4 and ortak(s["kod"], s["puan"]) < 5, s
            assert s["ad"]["r"] <= s["puan"]["l"] + 1 or s["ad"]["l"] >= s["puan"]["l"], s
            assert abs(s["kredi"]["t"] - s["yer"]["t"]) < 2 and s["kredi"]["r"] <= s["yer"]["l"], s
            if s["why"]:                                       # sayılar ilk gerekçenin sağında, üstüne binmiyor
                assert abs(s["kredi"]["t"] - s["why"][0]["t"]) < 3 and s["why"][0]["r"] - s["pad"] <= s["kredi"]["l"] + 1, s
            assert not s["sub"], s
    if o["tel"]["roller"] > 1:
        assert all(s["rol"] for s in o["tel"]["satir"])
    assert o["tek"] == 0                                       # tek programda "ANADAL" yazmıyor
    assert o["en"] == ['" pts"', '" cr"']
    assert "kontenjan yok" in o["yok"]["metin"]
    tel = [s["h"] for s in o["tel"]["satir"]]
    assert sorted(tel)[len(tel) // 2] <= 118, tel
    assert any(s["sub"] for s in o["masa"]["satir"])           # masaüstü tablosu aynı
