"""Faz 244 — arama kutusu soruya cevap veriyor.

Kullanıcı 22.12.2026: *"this app should be all in one easy to use
assistant"*. Ölçüm (aynı gün, Ctrl+K'ya 16 gündelik soru): 12'si
"bulunamadı" diyordu. Cevaplar sabit kurallarla cihazda; ağ isteği yok,
yeni hesap yok, tanınmayan soruya cevap uydurulmuyor.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()


def test_soru_cihazdan_cikmiyor():
    """Soru hiçbir yere gitmiyor ve saklanmıyor."""
    kod = JS[JS.index("FAZ 244 — SORUYA CEVAP"):JS.index("function asistanHTML(")]
    for yasak in ("fetch(", "api(", "localStorage", "clientKv", "sendBeacon"):
        assert yasak not in kod, yasak


def test_ceviriler():
    p = ceviri.paket()
    for s in ("Arayın ya da sorun", "Soru sorma", "Arama kutusu sorulara cevap veriyor"):
        assert s in p["tam"], s


# soru → cevapta geçmesi gereken parçalar (22.12.2026 salı 10:20, vitrin verisi)
SORULAR = {
    "yarın ne dersim var": ["Yarın 3 dersiniz var", "GEO 331E"],
    "bugün dersim var mı": ["Bugün 1 dersiniz var", "GEO 351E"],
    "cuma boş muyum": ["25 Aralık Cuma dersiniz yok"],
    "4 ocakta sınavım var mı": ["1 finaliniz var", "GEO 315E"],
    "bu hafta ne var": ["gün gün", "Salı: GEO 351E 13:30"],
    "sıradaki dersim nerede": ["GEO 351E, bugün 13:30, INB D05"],
    "finallerim ne zaman": ["7 finaliniz var; ilki 13 gün sonra"],
    "BLG 223E finali ne zaman": ["17 gün sonra", "15:00–17:00"],
    "MAT 210'u alabilir miyim": ["Evet, MAT 210E", "tekrar almanız"],
    "MAT 103E alabilir miyim": ["MAT 103E dersini geçtiniz (BB)"],
    "BLG 311E neden alamıyorum": ["Hayır, BLG 311E"],
    "blg 223e neyi açıyor": ["4 dersin önünü açıyor", "BLG 335E"],
    "geo 351 bırakırsam ne olur": ["24 krediden 21 krediye", "GEO 372E"],
    "geo 351e hocası kim": ["A. Şahin"],
    "geo 351e ne zaman": ["Salı 13:30–16:29, INB D05"],
    "kayıt günüm ne zaman": ["26 Ocak Salı, saat 10:00–13:00", "ÇAP öğrencileri 4. sınıf saatinde"],
    "çekilme son günü": ["15–19 Şubat"],
    "gno kaç": ["2.78", "Gözetim sınırı"],
    "GNO 3.00 için kaç ortalama gerekiyor": ["en az 3.71"],
    "ortalamam 3,5 olur mu": ["ulaşılamıyor", "3.07"],
    "ne zaman mezun olurum": ["2028-2029 Bahar", "13 ders, 39 kredi"],
    "kaç kredi alabilirim": ["en fazla 25 kredi"],
    "kaç devamsızlık hakkım kaldı": ["GEO 315E: 3 hak", "Henüz yoklama"],
    "staj yapabilir miyim": ["Staj için gereken krediyi tamamladınız"],
    "bitirme projesi": ["21 kredi daha"],
    "ingilizce oranım": ["%52"],
    "ring saatleri": ["10:30, 10:50"],
    "tatil ne zaman": ["Yılbaşı tatili, 1 Ocak", "bahar tatili, 8–12 Mart"],
    "kaçıncı haftadayız": ["12. ders haftası"],
    "yandal": ["Yandal"],
    "vizelerim ne zaman": ["Eklediğiniz bir vize ya da teslim yok"],
    "hangi gün boşum": ["Cuma"],
    "kaldığım dersler": ["MAT 210E (FF)"],
    "neler sorabilirim": ["Yarın ne dersim var?"],
}
ENGLISH = {
    "what classes do I have tomorrow": ["Tomorrow: 3 classes"],
    "when are my finals": ["7 finals; the first is in 13 days", "Monday, 4 January"],
    "can I take MAT 210": ["Yes, you can take MAT 210E"],
    "what if I drop GEO 351E": ["from 24 to 21 credits"],
    "when is registration": ["Tuesday, 26 January", "28–29 January"],
    "what average do I need for a 3.00 gpa": ["3.71"],
    "when will I graduate": ["2028-2029 Spring"],
    "how many credits can I take": ["up to 25 credits this term", "GPA 2.78"],
    "how many absences do I have left": ["GEO 315E: 3 left"],
    "when is the next holiday": ["New Year holiday, 1 January", "spring break, 8–12 March"],
    "which week is it": ["Week 12 of classes"],
}

_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
TR, EN = json.loads(sys.stdin.read())
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KAYDET = '''() => { DATA.savedPicks = {savedAt: '2026-10-01T10:00', slots: {},
    picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))};
  startFromSaved(); renderDevam(); renderSaved(); GORUNUM = ''; renderSecNav(); }'''
SOR = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].join(' | ') : ''; }"
r = {"hata": [], "istek": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul")
    pg = c.new_page(); pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-22T10:20:00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(300)
    r["kayitsiz"] = pg.evaluate(SOR, "yarın ne dersim var")
    pg.evaluate(KAYDET); pg.wait_for_timeout(100)
    r["tr"] = {q: pg.evaluate(SOR, q) for q in TR}
    pg.on("request", lambda q: r["istek"].append(q.url + " " + (q.post_data or "")))
    pg.click("#bugunSection .bgsoralan"); pg.wait_for_timeout(100)
    pg.click("#paletCevap [data-sor]"); pg.wait_for_timeout(100)
    r["cip"] = [pg.input_value("#paletAra"), pg.inner_text("#paletCevap")]
    pg.fill("#paletAra", "finallerim ne zaman")
    r["secili"] = pg.evaluate("document.querySelectorAll('#paletSonuc .etkin').length")
    r["cevapRol"] = pg.get_attribute("#paletCevap", "role")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    r["enter"] = pg.inner_text("#detail h2")
    pg.keyboard.press("Escape")
    pg.evaluate("hizliAraDialog('hava nasıl')"); pg.wait_for_selector("#paletSonuc .sorular")      # Faz 288: önce katalog aranıyor
    r["bilinmeyen"] = pg.inner_text("#detail")
    pg.fill("#paletAra", "BLG 223E"); r["kod"] = pg.evaluate("[document.querySelector('#paletCevap').innerText, document.querySelector('#paletSonuc .etkin').innerText]")
    pg.fill("#paletAra", "blg 223e bırakırsam ne olur")
    r["dersSonuc"] = pg.evaluate("[...document.querySelectorAll('#paletSonuc [data-pidx] b')].map(e => e.textContent)")
    pg.click("#paletCevap [data-as-git]"); pg.wait_for_timeout(150)
    r["git"] = pg.inner_text("#detail h2")
    pg.keyboard.press("Escape")
    r["tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(300)
    r["en"] = {q: pg.evaluate(SOR, q) for q in EN}
    r["alan"] = pg.inner_text("#bugunSection .bgsor")
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_sorular():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True,
                         timeout=300, input=json.dumps([list(SORULAR), list(ENGLISH)]))
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    eksik = [(q, p, r[dil][q]) for dil, tablo in (("tr", SORULAR), ("en", ENGLISH))
             for q, parca in tablo.items() for p in parca if p not in r[dil][q]]
    assert not eksik, eksik
    assert "Önce programınızı kaydedin" in r["kayitsiz"]         # öneri, kayıtlı program sanılmıyor
    assert r["cip"][0] == "Yarın ne dersim var?" and "Yarın 3 dersiniz var" in r["cip"][1]
    assert r["secili"] == 0 and r["cevapRol"] == "status"
    assert "alışma plan" in r["enter"], r["enter"]                # Enter cevabın düğmesine basıyor
    assert "bulunamadı" in r["bilinmeyen"] and "Şunları da sorabilirsiniz" in r["bilinmeyen"]
    assert r["kod"][0] == "" and "BLG 223E" in r["kod"][1]        # yalnız kod: bildiğimiz arama
    assert r["dersSonuc"][0] == "BLG 223E"
    assert "ekilirsem" in r["git"], r["git"]
    assert r["tasma"] <= 0
    assert "Ask or search for anything" in r["alan"] and "When are my finals?" in r["alan"]      # Faz 289: mevsimine göre
    # Soru metni hiçbir isteğin adresinde ya da gövdesinde yok.
    # Cevabı olan soru hiçbir yere gitmiyor; cevapsızda aracın kendi katalog
    # araması çalışıyor (Faz 288; sitede o da tarayıcının içinde, ağa çıkmadan).
    assert [u for u in r["istek"] if "finallerim" in u or "olur" in u] == []
    assert all(re.match(r"http://127\.0\.0\.1:\d+/api/(katalog|courses) ", u) for u in r["istek"] if "hava" in u)
