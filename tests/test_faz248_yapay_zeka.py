"""Faz 248 — kendi yapay zekânıza sorun: metin yalnız panoya, notlar kapalı."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
JS = (ROOT / "src/itucap/arayuz/js/10d-yapay-zeka.js").read_text(encoding="utf-8")


def test_ISTEK_yok_notlar_KAPALI():
    for yasak in ("fetch(", "api(", "XMLHttp", "sendBeacon", "window.open", "href="):
        assert yasak not in JS, yasak
    assert '["not", false,' in JS and '["aday", false,' in JS


_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KUR = '''() => { DATA.savedPicks = {savedAt: '2026-10-01T10:00', slots: {},
    picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))};
  startFromSaved(); renderDevam(); renderSaved(); }'''
METIN = "document.querySelector('#yzMetin').textContent"
SORU = "kalan seçmelilerimi veri bilimine göre nasıl seçmeliyim"
r = {"hata": [], "istek": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(timezone_id="Europe/Istanbul", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                      permissions=["clipboard-read", "clipboard-write"])
    pg = c.new_page()
    pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-22T14:20:00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000)
    pg.evaluate(KUR); pg.wait_for_timeout(100)
    pg.on("request", lambda q: r["istek"].append([q.url.startswith(adres), q.post_data or ""]))
    pg.evaluate("hizliAraDialog()")
    pg.fill("#paletAra", "yarın ne dersim var"); r["cevapliyken"] = pg.locator("[data-yz-ac]").count()
    pg.fill("#paletAra", SORU); pg.click("[data-yz-ac]"); pg.wait_for_timeout(100)
    r["soru"] = pg.input_value("#yzSoru"); r["ilk"] = pg.evaluate(METIN)
    r["tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    pg.click("#yzKopyala"); pg.wait_for_timeout(100); r["pano"] = pg.evaluate("navigator.clipboard.readText()")
    pg.check("[data-yz='not']"); pg.check("[data-yz='aday']"); pg.uncheck("[data-yz='program']"); r["notlu"] = pg.evaluate(METIN)
    pg.keyboard.press("Escape")
    r["arac"] = pg.evaluate("araclarUygun().some(a => a.ad === 'Kendi yapay zekânıza sorun')")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(200)
    pg.evaluate("yapayZekaDialog('Which electives?')"); r["en"] = pg.evaluate(METIN)
    r["enBaslik"] = pg.evaluate("document.querySelector('#detail h2').textContent")
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_metin():
    pytest.importorskip("playwright")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if out.returncode and ("Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert out.returncode == 0, out.stderr[-3000:]
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    # Arayüz tercihleri yerel sunucuya yazılabilir (/api/kv); soru ve metin hiçbir istekte olamaz.
    for yerel, govde in r["istek"]:
        assert yerel and "seçmeli" not in json.dumps(json.loads(govde or "null"), ensure_ascii=False), govde
    assert r["cevapliyken"] == 0 and r["arac"] and r["tasma"] <= 0
    ilk = r["ilk"]
    assert r["soru"] == "kalan seçmelilerimi veri bilimine göre nasıl seçmeliyim" and f"Soru: {r['soru']}" in ilk
    assert r["pano"].replace("\r\n", "\n") == ilk
    for parca in ("uydurma", "Geomatik Mühendisliği [HTAE]", "5. yarıyıl", "2026-12-22", "Bu dönemki derslerim (24 kredi)",
                  "GEO 315E Cadastre", "Finallerim", "Planımda kalan zorunlu dersler", "GEO 401E Graduation Project I",
                  "bitiş 2028-2029 Bahar"):
        assert parca in ilk, parca
    # Notlar siz işaretlemeden girmiyor.
    assert "GNO" not in ilk and "Notlarım" not in ilk and "alabileceğim" not in ilk
    n = r["notlu"]
    assert "GNO: 2.78 (77 kredi)" in n and "KIM 101E General Chemistry I: CC" in n and "alabileceğim dersler" in n
    assert "Bu dönemki derslerim" not in n
    en = r["en"]
    assert r["enBaslik"] == "Ask your own AI assistant"
    assert "Question: Which electives?" in en and "58% done" in en and "Required courses left" in en
    assert not any(x in en for x in ("kredi", "yarıyıl", "Pazartesi", "Bahar"))
