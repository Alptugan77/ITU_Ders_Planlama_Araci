"""Faz 270 — telefon düzeni: hafta bir bakışta, kısa üst çubuk, "Filtreler"."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
CSS = (KOK / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")


def _govde(ad):
    i = JS.index(f"function {ad}(")
    return JS[i:JS.index("\n}\n", i)]


def test_yapi():
    # Hafta, liste ve gün şeridi aynı veriden; hafta şeridin hemen altında.
    assert "gunAtlaHTML(byDay) + miniHaftaHTML(byDay)" in _govde("renderDayList")
    # Liste aynı dersleri tam metinle söylüyor: hafta okuyucuya ve klavyeye kapalı.
    f = _govde("miniHaftaHTML")
    assert 'class="telhafta" aria-hidden="true"' in f and f.count('tabindex="-1"') == 2
    # Karşılaştırma penceresinin küçük haftası (Faz 145) ayrı sınıf: gizlenmesin.
    assert not re.search(r"(?m)^\s*\.minihafta[^{]*\{[^}]*display:none", CSS)
    # Etkin süzgeç sayısı her çizimde yazılıyor.
    assert "filtreDugmesiYaz();" in _govde("renderCandidates")
    # Kâğıda taşmıyor.
    assert "@media screen and (max-width:700px){" in CSS


def test_ceviriler():
    assert ceviri.TAM["Filtreler"] == "Filters"


_CANLI = r'''
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
from itucap import server
server.can_refresh = lambda: False
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
out, hata = {}, []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(gen, yuk, an="2026-12-22T14:20", dil="tr"):
        c = b.new_context(viewport={"width": gen, "height": yuk}, is_mobile=gen < 700, has_touch=gen < 700,
                          timezone_id="Europe/Istanbul", locale="tr-TR", reduced_motion="reduce")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(an + ":00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
        return pg
    m = ac(1440, 900)
    m.evaluate("gorunumAc('schedSection')")
    m.locator("#tabs .tab", has_text="Öneri 1").click(); m.click("#savePicks"); m.wait_for_timeout(600)
    out["masa"] = m.evaluate("[document.querySelector('.telhafta').checkVisibility(), document.querySelector('#candFiltreBtn').checkVisibility()]")
    t = ac(390, 844)
    out["cubuk"] = t.inner_text(".bgcubuk").split("\n")
    out["ust"] = t.evaluate("Math.round(document.querySelector('header').getBoundingClientRect().bottom)")
    t.evaluate("gorunumAc('schedSection')")
    t.evaluate("(document.querySelector('#sonraki .kapat, #sonraki .kapatx') || {click(){}}).click()"); t.wait_for_timeout(300)
    out["hafta"] = t.evaluate("""() => { const nav = document.querySelector('#secnav').getBoundingClientRect().top;
        const l = [...document.querySelectorAll('.telhafta .mhblk:not(.mesgul)')], r = l.map(e => e.getBoundingClientRect());
        return {n: l.length, liste: document.querySelectorAll('.daylist .row[data-course]').length,
                gorunen: r.filter(x => x.bottom <= nav).length, ilk: Math.round(Math.min(...r.map(x => x.top))),
                simdi: document.querySelectorAll('.mhsimdi').length,
                gun: document.querySelector('.mhsimdi').parentElement.dataset.mhGun,
                sutun: [1,2,3,4,5].map(g => Math.round(document.querySelector(`.gunatla [data-gun="${g}"]`).getBoundingClientRect().left
                                                       - document.querySelector(`[data-mh-gun="${g}"]`).getBoundingClientRect().left)),
                tasma: document.documentElement.scrollWidth - innerWidth}; }""")
    t.locator(".telhafta .mhblk[data-mh-ders='GEO 351E']").tap(); t.wait_for_timeout(200)
    out["pencere"] = t.evaluate("document.querySelector('#detail').open && document.querySelector('#detail').textContent.includes('GEO 351E')")
    t.evaluate("document.querySelector('#detail').close()")
    # Çakışan iki ders yan yana: biri öbürünü örtmüyor.
    out["cakisma"] = t.evaluate("""() => { const d = {};
        const m = (s, e) => ({day: 1, start: s, end: e}), p = (k, s, e) => ({p: {cand: {course: k, role: 'ANADAL'}, sec: {meetings: []}}, m: m(s, e)});
        const k = document.createElement('div'); k.className = 'daylist'; k.style.width = '340px';
        k.innerHTML = miniHaftaHTML({1: [p('AAA 101', 540, 660), p('BBB 102', 600, 720)]});
        document.querySelector('#daylist').after(k);
        const r = [...k.querySelectorAll('.mhblk')].map(e => e.getBoundingClientRect()); k.remove(); renderDayList();
        return r[0].right <= r[1].left + 1; }""")
    t.evaluate("gorunumAc('candSection')"); t.wait_for_timeout(200)
    g = "['#candRole','#candSort','#katalogBtn'].map(s => document.querySelector(s).checkVisibility())"
    out["kapali"] = t.evaluate(g)
    out["aday"] = t.evaluate("""() => { const nav = document.querySelector('#secnav').getBoundingClientRect().top;
        return [...document.querySelectorAll('#cands tbody tr')].filter(e => e.getBoundingClientRect().bottom <= nav).length; }""")
    t.click("#candFiltreBtn"); out["acik"] = t.evaluate(g)
    out["genisledi"] = t.get_attribute("#candFiltreBtn", "aria-expanded")
    t.locator("#candRole button").nth(1).click(); t.select_option("#candSort", "bos")
    out["sayi"] = t.inner_text("#candFiltreBtn")
    # Dersler bitince (finaller) "şu an" noktası yok.
    f = ac(390, 844, "2027-01-05T14:20"); f.evaluate("gorunumAc('schedSection')")
    out["finalde"] = f.evaluate("document.querySelectorAll('.mhsimdi').length")
    e = ac(390, 844, dil="en"); out["en"] = [e.inner_text(".bgkalan"), e.evaluate("document.querySelector('#candFiltreBtn').textContent")]
    e.evaluate("gorunumAc('schedSection')")
    out["enSekme"] = e.evaluate("document.querySelector('#tabs').getBoundingClientRect().right - document.querySelector('#karsilastir').getBoundingClientRect().right")
    b.close()
h.shutdown()
print(json.dumps({"out": out, "hata": hata}, ensure_ascii=False))
'''


def test_canli_telefon_duzeni():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-2000:]
    s = json.loads(r.stdout.strip().splitlines()[-1])
    o = s["out"]
    assert s["hata"] == []
    assert o["masa"] == [False, False]                       # masaüstünde ızgara ve açık süzgeçler
    assert "2 sa 9 dk kaldı" in " ".join(o["cubuk"]) and o["cubuk"][0].startswith("13:30")
    assert o["ust"] <= 96
    h = o["hafta"]
    assert h["n"] == h["liste"] == h["gorunen"] and h["n"] >= 8, h
    assert h["ilk"] <= 340 and h["tasma"] <= 0, h
    assert h["simdi"] == 1 and h["gun"] == "2", h
    assert all(abs(x) <= 1 for x in h["sutun"]), h           # gün adı kendi sütununun üstünde
    assert o["pencere"] and o["cakisma"]
    assert o["kapali"] == [False] * 3 and o["acik"] == [True] * 3 and o["genisledi"] == "true"
    assert o["aday"] >= 3
    assert o["sayi"] == "Filtreler (2)"
    assert o["finalde"] == 0
    assert o["en"] == ["2 h 9 min left", "Filters"]
    assert o["enSekme"] >= 0                                 # Compare kaydırmadan bütün görünüyor
