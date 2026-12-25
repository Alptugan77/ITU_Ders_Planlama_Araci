"""Faz 272 — Hat ve Defter temaları."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import tasarim as T
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()


def test_BES_secenek_varsayilan_ari():
    assert list(T.TASARIMLAR) == ["ari", "hat", "defter", "teknik", "klasik"]
    assert T.TASARIM_VARSAYILAN == "ari"
    for ad in ("hat", "defter"):
        assert (UI.TEMA_DIZINI / f"{ad}.css").is_file()
        assert re.search(rf"(?m)^  {ad}: r => ", JS)                 # karttaki küçük resim
        assert re.search(rf"(?m)^  {ad}\(tamam, bu, hepsi", JS)       # ilerleme çizimi


def test_YAZI_TIPLERI():
    yuz = {y[0]: y for y in UI._FONT_YUZLERI}
    # Overpass "·" harfinin iki yanındaki boşluğu yutuyor; o harf bu dosyadan gelmesin.
    assert "U+0000-00B6,U+00B8-00FF" in yuz["Overpass-latin.woff2"][3]
    assert yuz["PlaywritePL.woff2"][2] == "100 400"
    # El yazısının kalını yok: başlıklar 400, yoksa tarayıcı taklit kalın çizer.
    defter = (UI.TEMA_DIZINI / "defter.css").read_text(encoding="utf-8")
    for kural in re.findall(r"[^{}]*\{[^}]*font-family:var\(--font-el\)[^}]*\}", defter):
        assert "font-weight:400" in kural, kural
    for ad in ("Overpass", "Playwrite"):
        assert "Open Font License" in (UI.font_dizini() / f"OFL-{ad}.txt").read_text(encoding="utf-8")


def test_CEVIRI():
    p = ceviri.paket()
    for ad in ("hat", "defter"):
        assert T.TASARIMLAR[ad]["tanim"] in p["tam"]


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    for tema in ("hat", "defter"):
        for gen in (390, 1440):
            c = b.new_context(viewport={"width": gen, "height": 844}, is_mobile=gen < 700, has_touch=gen < 700)
            t = c.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
            t.add_init_script(f"localStorage.setItem('itucap.tasarim','{tema}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
            t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(500)
            o = out[f"{tema}{gen}"] = {"tasma": []}
            o["program"] = t.evaluate("document.querySelector('#eyebrow').textContent.replace(/\\s+/g, ' ').trim()")
            for v in t.evaluate("acikGorunumler().map(x => x[0])"):
                t.evaluate("v => gorunumAc(v)", v); t.wait_for_timeout(60)
                if t.evaluate("document.documentElement.scrollWidth") > gen: o["tasma"].append(v)
            t.evaluate("gorunumAc('panels')"); t.wait_for_timeout(100)
            o["cizim"] = t.evaluate("[...document.querySelectorAll('#panels .panel')].map(k => [!!k.querySelector('.cizim'), !!k.querySelector('.dnmler')])")
            if gen == 390:
                t.evaluate("gorunumAc('schedSection')"); t.wait_for_timeout(100)
                o["satir"] = t.evaluate('''() => { const r = document.querySelector('.daylist .row[data-course]');
                    return [getComputedStyle(r, '::before').content, getComputedStyle(r.querySelector('.rsaat')).display, r.querySelector('.rsaat').textContent.trim()]; }''')
                t.evaluate("temaPenceresi()"); o["odak"] = t.evaluate("document.activeElement.dataset.tema")
            c.close()
    e = b.new_context(viewport={"width": 390, "height": 844}).new_page()
    e.add_init_script("localStorage.setItem('itucap.dil','en')")
    e.goto(adres, wait_until="networkidle"); e.wait_for_timeout(400)
    out["en"] = e.evaluate("document.querySelector('#eyebrow').textContent")
    out["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(out, ensure_ascii=False))
"""


def test_CANLI_iki_tema():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []
    for k in ("hat390", "hat1440", "defter390", "defter1440"):
        assert o[k]["tasma"] == [], k
        assert re.fullmatch(r"[A-Z]+ \+ [A-Z]+ ÇAP · \d{4}-\d{4} (Güz|Bahar|Yaz)", o[k]["program"]), o[k]["program"]
    # Hat: dönemleri belli planda hattı dönem şeridi çiziyor, ikinci bir çizim yok.
    assert all(cizim != serit for cizim, serit in o["hat390"]["cizim"])
    assert all(cizim for cizim, _ in o["defter390"]["cizim"])
    # Tema penceresi açılınca klavye seçili temada başlıyor, ilk kartta değil.
    assert [o["hat390"]["odak"], o["defter390"]["odak"]] == ["hat", "defter"]
    # Hat satırında saat durağın solunda, bir kez; Defter'de satırın içinde.
    bas = o["hat390"]["satir"][2].split("–")[0]
    assert bas in o["hat390"]["satir"][0] and o["hat390"]["satir"][1] == "none"
    assert o["defter390"]["satir"][1] != "none"
    assert " DMP · " in o["en"] and "ÇAP" not in o["en"]
