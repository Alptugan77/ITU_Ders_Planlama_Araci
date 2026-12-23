"""Faz 247 — bölüm seçilmeden önceki ilk ekran, seçimden sonraki kısa kart ve
kurulum yolunun İngilizcesi."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CSS = (ROOT / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")

_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
asil = vitrin.kur
def bos(kok):
    asil(kok)
    (kok / "config" / "settings.toml").write_text(f'[student]\nterm = "{vitrin.DONEM}"\n', encoding="utf-8")
    (kok / "data" / "user.sqlite3").unlink()
    return kok
r = {"hata": []}
UST = "s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }"
GOR = "s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }"
METIN = '''() => { const o = [], kok = document.querySelector('dialog[open]') || document.querySelector('#hero');
  const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
  while(w.nextNode()){ const n = w.currentNode, e = n.parentElement, t = n.data.replace(/\\s+/g, ' ').trim();
    if(!t || e.closest('[data-cevirme],script,style,.dersad') || (e.closest('option') && !/^—/.test(t))) continue;
    o.push(t); }
  return o; }'''
def gez(b, dil):
    vitrin.kur = bos
    adres, h = vitrin.ac()
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    c.add_init_script(f"localStorage.setItem('itucap.dil', '{dil}')")
    pg = c.new_page(); pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000)
    o = {"kurulum": pg.evaluate("document.body.classList.contains('kurulum')"),
         "dugme": pg.evaluate(UST, ".heroCta button"), "neler": pg.locator(".heroneler li").count(),
         "eylem": pg.evaluate("[...document.querySelectorAll('#hero [data-act]')].map(e => e.dataset.act)"),
         "veri": pg.evaluate(GOR, "#veriOzet"), "ustad": pg.evaluate("document.querySelector('#eyebrow').textContent"),
         "tasma": pg.evaluate("document.documentElement.scrollWidth - innerWidth"), "ilk": pg.evaluate(METIN)}
    pg.click(".heroCta button"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelectorAll('dialog[open] details').forEach(d => d.open = true)")
    pg.click("#fKind [data-k='ikisi']"); o["bolum"] = pg.evaluate(METIN)
    pg.click("#fKind [data-k='yok']"); pg.select_option("#fAnadal", "HTAE")
    pg.evaluate("[...document.querySelectorAll('dialog[open] button')].find(b => /^(Kaydet|Save)$/.test(b.textContent.trim())).click()")
    pg.wait_for_function("() => !document.body.classList.contains('kurulum')", timeout=30000); pg.wait_for_timeout(500)
    o["sonra"] = pg.evaluate(METIN); o["program"] = pg.evaluate(UST, "#schedSection")
    o["sonraEylem"] = pg.evaluate("[...document.querySelectorAll('#hero [data-act]')].map(e => e.dataset.act)")
    o["sonraVeri"] = pg.evaluate(GOR, "#veriCip")
    pg.click("#hero [data-act='donem']"); pg.wait_for_timeout(200); o["donem"] = pg.evaluate(METIN)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    pg.click("#hero [data-kapat]"); o["kapali"] = not pg.evaluate(GOR, "#hero")
    h.shutdown(); c.close()
    return o
with sync_playwright() as p:
    b = p.chromium.launch()
    r["tr"] = gez(b, "tr"); r["en"] = gez(b, "en")
    b.close()
print(json.dumps(r, ensure_ascii=False))
"""


@pytest.fixture(scope="module")
def ilk():
    pytest.importorskip("playwright")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if out.returncode and ("Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert out.returncode == 0, out.stderr[-3000:]
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_UST_CUBUK_kurulumda_da_kisa():
    assert "body:not(.kurulum) header" not in CSS
    assert "body.kurulum .veriozet{display:none}" in CSS


def test_CANLI_ilk_ekranda_TEK_eylem(ilk):
    o = ilk["tr"]
    assert ilk["hata"] == [] and o["kurulum"] and o["tasma"] <= 0
    assert o["eylem"] == ["program"], "aynı ya da kapalı adım yine düğme olarak duruyor"
    assert o["dugme"] < 420, f"düğme ilk ekranda çok aşağıda: {o['dugme']}"
    assert o["neler"] == 4 and not o["veri"]
    assert not o["ustad"].strip().startswith("·")


def test_CANLI_secimden_sonra_program_ILK_EKRANDA(ilk):
    o = ilk["tr"]
    assert o["program"] < 600, f"program yine aşağıda: {o['program']}"
    assert o["sonraEylem"] == ["donem", "plan"] and o["sonraVeri"] and o["kapali"]


def test_CANLI_kurulum_INGILIZCE(ilk):
    """TR ve EN'de aynı kalan metin = çevrilmemiş metin."""
    ozel = {"İTÜ", "DEPAR", "HTAE", "BLG", "INS", "—", "×", "✓", "i", "*", "data/"}
    for ekran in ("ilk", "bolum", "sonra", "donem"):
        en = set(ilk["en"][ekran])
        ayni = [t for t in ilk["tr"][ekran] if t in en and t not in ozel
                and re.search(r"[a-zçğışöü]{2}", t) and not re.match(r"^[A-Z]{2,4}\b", t)]
        assert ayni == [], (ekran, ayni)
