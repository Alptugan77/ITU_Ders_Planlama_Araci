"""Faz 246 — yemekhane menüsü ve Öğrenci İşleri duyuruları Bugün'de.

Kaynaklar (22.12.2026'da okundu): İTÜ Mobil'in menü ucu
(`GetDailyFoodMenuByDate`) ve sis.itu.edu.tr duyuru sayfası. İkisi de
günlük akışla (Faz 245) `gunluk.json`a yazılıyor; tarayıcı yalnız onu okuyor.
"""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, config
from itucap import gunluk_veri as GV
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
BUGUN = dt.date(2026, 12, 22)


def _menu(*adlar, kcal="1.240,56", alerjen=()):
    return {"Baslik": "ÖĞLE", "Tarih": "23.12.2026", "KaloriValue": kcal, "StatusCode": 200,
            "FoodList": [{"FoodName": a, "FoodType": "Çorba", "FoodSideEffects": list(alerjen) if i == 0 else [],
                          "FoodBesinList": []} for i, a in enumerate(adlar)]}


def test_menu_oku():
    m = GV.menu_oku(_menu("Kremalı  Brokoli Çorbası", "Fırın Piliç", "Fırın Piliç", "", alerjen=["Süt ve süt ürünleri"]))
    assert m == {"yemek": ["Kremalı Brokoli Çorbası", "Fırın Piliç"], "alerjen": [["Süt ve süt ürünleri"], []], "kcal": 1241}
    assert GV.menu_oku({"FoodList": []}) is None and GV.menu_oku({"FoodList": None}) is None
    assert GV.menu_oku(_menu("A yemeği", kcal="saçma"))["kcal"] == 0
    assert GV.menu_oku(_menu("A yemeği", kcal="12"))["kcal"] == 0        # makul değil: yazılmıyor


def test_menu_topla_eski_gunu_koruyor():
    def al(p):
        return _menu("Mercimek Çorbası") if p["Day"] == "2026-12-22" and p["MenuTemplateKeyId"] == 0 else {"FoodList": []}
    eski = {"gun": {"2026-12-23": {"ogle": {"yemek": ["Pilav"], "alerjen": [[]], "kcal": 0}},
                    "2026-12-21": {"ogle": {"yemek": ["Dünkü"], "alerjen": [[]], "kcal": 0}}}}
    v = GV.menu_topla(al, BUGUN, eski, bekle=0)
    assert list(v["gun"]) == ["2026-12-22", "2026-12-23"]                  # geçmiş gün düşüyor
    assert v["gun"]["2026-12-23"]["ogle"]["yemek"] == ["Pilav"]
    with pytest.raises(ValueError):
        GV.menu_topla(lambda p: {}, BUGUN, None, bekle=0)


SAYFA = """<html><script>var a = "01.01.2026";</script><nav><a href="/TR/ogrenci/lisans.php">Lisans öğrencileri için bilgiler</a></nav>
<div><a href="duyuru-detay.php?id=2124"><h4>Final Sınavları ile İngilizce Yeterlik Sınavının Çakışması</h4></a><p>Açıklama</p><span>17.12.2026</span></div>
<div><a href="https://www.sis.itu.edu.tr/TR/duyurular/duyuru-detay.php?id=2123">Mezuniyet Törenleri Hk. Duyuru <i>10.12.2026</i></a></div>
<div><a href="http://ornek.com/x">Başka siteye giden bir duyuru başlığı</a> 09.12.2026</div>
<div><a href="https://itu.edu.tr.kotu.com/x">Sahte alan adına giden başlık</a> 09.12.2026</div>
<div><a href="ikamet.php">Uluslararası öğrencilerin ikamet izni</a> 01.10.2019</div></html>"""


def test_duyurular_oku():
    liste = GV.duyurular_oku(SAYFA, BUGUN)
    assert [(d["tarih"], d["baslik"]) for d in liste] == [
        ("2026-12-17", "Final Sınavları ile İngilizce Yeterlik Sınavının Çakışması"),
        ("2026-12-10", "Mezuniyet Törenleri Hk. Duyuru")]                  # eski ve itu.edu.tr dışı yok
    assert liste[0]["url"] == "https://www.sis.itu.edu.tr/TR/duyurular/duyuru-detay.php?id=2124"
    with pytest.raises(ValueError):
        GV.duyurular_oku("<p>Bakım çalışması</p>", BUGUN)                  # yapı değişti: sessiz boş liste yok


def test_parca_otekini_silmiyor(tmp_path):
    y = tmp_path / "gunluk.json"
    GV.parca_yaz(y, "menu", {"gun": {}})
    GV.parca_yaz(y, "duyurular", {"liste": []})
    assert set(json.loads(y.read_text(encoding="utf-8"))) == {"menu", "duyurular"}


def test_bir_parca_dusunce_akis_suruyor(monkeypatch, tmp_path, capsys):
    import argparse

    import httpx

    from itucap import pipeline

    def cevap(request):
        if "mobil.itu.edu.tr" in str(request.url):
            return httpx.Response(200, text=json.dumps(_menu("Mercimek Çorbası")))
        return httpx.Response(503)
    gercek = httpx.Client
    monkeypatch.setattr(httpx, "Client", lambda **kw: gercek(transport=httpx.MockTransport(cevap), follow_redirects=True))
    monkeypatch.setattr(GV.time, "sleep", lambda s: None)
    rc = pipeline.cmd_gunluk_veri(argparse.Namespace(kok=str(tmp_path), sadece=["menu", "duyurular"]))
    v = json.loads((tmp_path / "gunluk.json").read_text(encoding="utf-8"))
    assert rc == 0 and len(v["menu"]["gun"]) == GV.MENU_GUN and "duyurular" not in v
    assert "::warning title=Günlük veri: duyurular::" in capsys.readouterr().out


def test_ceviri_ve_baglantilar():
    p = ceviri.paket()["tam"]
    for s in ("Yemekhane", "Haftanın menüsü", "Öğrenci İşleri duyuruları", "Yemekhane menüsü ve duyurular"):
        assert s in p, s
    assert config.DIS_BAGLANTILAR["duyurular"]["url"] == GV.DUYURU_URL
    assert "guvenliDuyuru(d)" in JS


_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KUR = '''() => { DATA.savedPicks = {savedAt: '2026-10-01T10:00', slots: {},
    picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))};
  DATA.canRefresh = false; DATA.gunlukVeri = location.origin + '/gunluk-deneme/';
  startFromSaved(); renderDevam(); renderSaved(); GORUNUM = ''; renderSecNav(); }'''
def ogun(*y): return {"yemek": list(y), "alerjen": [["Süt ve süt ürünleri"]] + [[] for _ in y[1:]], "kcal": 1180}
VERI = {"menu": {"zaman": "2026-12-22T03:20:00Z", "gun": {
    "2026-12-22": {"ogle": ogun("Ezogelin Çorbası", "Fırın Piliç", "Pilav"), "aksam": ogun("Mercimek Çorbası", "Kuru Fasulye")},
    "2026-12-23": {"ogle": ogun("Kremalı Brokoli Çorbası", "Izgara Köfte")}}},
  "duyurular": {"zaman": "2026-12-22T03:20:00Z", "liste": [
    {"tarih": "2026-12-17", "baslik": "Final Sınavları ile İngilizce Yeterlik Sınavının Çakışması", "url": "https://www.sis.itu.edu.tr/TR/duyurular/duyuru-detay.php?id=2124"},
    {"tarih": "2026-12-16", "baslik": "<img src=x onerror=alert(1)> Kötü", "url": "javascript:alert(1)"},
    {"tarih": "2026-10-01", "baslik": "Eski duyuru başlığı", "url": "https://www.sis.itu.edu.tr/x"}]}}
r = {"hata": []}
T = "s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; }"
SOR = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].join(' | ') : ''; }"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(timezone_id="Europe/Istanbul", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page()
    pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-22T14:20:00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000)
    pg.evaluate(KUR); pg.wait_for_timeout(100)
    r["yok"] = [pg.evaluate(T, ".bgmenu"), pg.evaluate(SOR, "bugün yemekte ne var")]
    pg.route("**/gunluk-deneme/gunluk.json", lambda x: x.fulfill(status=200, content_type="application/json", body=json.dumps(VERI)))
    pg.evaluate("GUNLUK.alindi = 0; gunlukTazele()"); pg.wait_for_timeout(300)
    r["menu"] = pg.evaluate(T, ".bgmenu")
    r["duyuru"] = pg.evaluate("[...document.querySelectorAll('.bgduyuru a')].map(a => [a.innerText, a.href, a.rel, a.target])")
    r["tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    r["sor"] = {q: pg.evaluate(SOR, q) for q in ("bugün yemekte ne var", "yarın öğle yemeği", "cuma akşam yemeği", "son duyurular")}
    pg.click("#bugunBody [data-bg-menu]"); pg.wait_for_timeout(150)
    r["pencere"] = pg.evaluate(T, "#detail")
    pg.keyboard.press("Escape")
    r["arac"] = pg.evaluate("araclarUygun().some(a => a.ad === 'Yemekhane menüsü')")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(300)
    r["en"] = [pg.evaluate(T, "#bugunBody"), pg.evaluate(SOR, "what's for lunch tomorrow")]
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_menu_ve_duyurular():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["yok"][0] == "" and "alınamadı" in r["yok"][1]          # dosya yoksa bölüm yok, uydurma yok
    # 14:20: bugünün öğlesi bitti; sıradaki akşam ve yarının öğlesi.
    assert "Akşam 17:00–19:30" in r["menu"] and "Kuru Fasulye" in r["menu"] and "Fırın Piliç" not in r["menu"]
    assert "Öğle yarın 11:30–14:00" in r["menu"] and "Izgara Köfte" in r["menu"]
    assert len(r["duyuru"]) == 1 and r["duyuru"][0][1].endswith("id=2124")
    assert r["duyuru"][0][2:] == ["noopener noreferrer", "_blank"]
    assert r["tasma"] <= 0
    s = r["sor"]
    assert "Öğle 11:30–14:00: Ezogelin" in s["bugün yemekte ne var"] and "Akşam" in s["bugün yemekte ne var"]
    assert "Yarın yemekhanede" in s["yarın öğle yemeği"] and "Izgara Köfte" in s["yarın öğle yemeği"]
    assert "25 Aralık Cuma için yemekhane menüsü yayımlanmamış" in s["cuma akşam yemeği"]
    assert "17 Aralık: Final Sınavları" in s["son duyurular"]
    assert "Süt ve süt ürünleri" in r["pencere"] and "1180 kcal" in r["pencere"] and "23 Aralık Çarşamba" in r["pencere"]
    assert r["arac"] is True
    assert "Canteen" in r["en"][0] and "Student Affairs announcements" in r["en"][0] and "tomorrow" in r["en"][0]
    assert "Lunch 11:30–14:00: Kremalı" in r["en"][1]
