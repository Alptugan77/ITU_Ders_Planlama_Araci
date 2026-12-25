"""Faz 243 — Bugün: "şimdi ne yapmalıyım" sorusuna tek ekran.

Kullanıcı 22.12.2026: *"this app should be all in one easy to use
assistant"*. Kayıtlı programı olan öğrenci siteyi Bugün'le açıyor; programı
olmayana ve kayıt haftasında haftalık program açılıyor. Kaydedilmemiş öneri
hiçbir zaman "bugünkü dersleriniz" diye gösterilmiyor.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
K = UI.kaynak()
JS = UI.uygulama_js()


def _govde(ad):
    i = JS.index(f"function {ad}(")
    return JS[i:JS.index("\n}\n", i)]


def test_yalniz_kayitli_program():
    assert 'd.kaynak === "kayitli" ? d.liste : []' in _govde("bugunDersleri")
    acilis = _govde("acilisGorunumu")
    assert "bugunHazir()" in acilis and "kayitHaftasiMi" not in acilis      # Faz 255: kayıt günü de Bugün


def test_telefonda_en_cok_dort_sekme_ve_daha():
    import re
    i = JS.index("const SECTIONS = [")
    satir = re.findall(r'\["(\w+)", "[^"]+", "[^"]+", "[^"]+", (true|false)\]', JS[i:JS.index("\n];", i)])
    assert [a for a, alt in satir if alt == "false"] == ["bugunSection", "schedSection", "candSection", "panels"]
    # Telefonda "Daha"ya inen görünüm hâlâ listede.
    assert ("blockSection", "true") in satir


def test_ceviriler():
    p = ceviri.paket()
    for s in ("Yapılacaklar", "Yaklaşanlar", "Durumunuz", "Bugünkü dersleriniz bitti", "Programınızı kaydedin"):
        assert s in p["tam"], s
    # "Ara" sözlükte arama düğmesi: ay kısaltması sözlükten geçmiyor.
    assert "data-cevirme>${esc(ayKisa(" in _govde("bugunYaklasanHTML")


_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KAYDET = '''() => { DATA.savedPicks = {savedAt: '2026-10-01T10:00', slots: {},
    picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))};
  kisiselTarihKaydet([{id: 'a1', date: '2026-12-24', title: 'Odev 5', kind: 'odev', course: 'BLG 223E', time: '23:59'}]);
  startFromSaved(); renderDevam(); renderSaved(); GORUNUM = ''; renderSecNav(); }'''
METIN = "s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; }"
r = {"hata": []}
def ac(b, an, w=1280, boy=900):
    c = b.new_context(viewport={"width": w, "height": boy}, is_mobile=w < 500, has_touch=w < 500, timezone_id="Europe/Istanbul")
    pg = c.new_page(); pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat(an + ":00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(300)
    return pg
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = ac(b, "2026-12-22T14:20", 390, 844)
    r["ilk"] = pg.evaluate("GORUNUM")                       # kayıtlı program yok
    pg.evaluate("gorunumAc('bugunSection')")
    r["bos"] = pg.evaluate(METIN, "#bugunBody .bgsimdi")
    r["bosDers"] = pg.evaluate("document.querySelectorAll('#bugunBody .bgders').length")
    pg.evaluate(KAYDET); pg.wait_for_timeout(150)
    r["acilis"] = pg.evaluate("GORUNUM")
    r["simdi"] = pg.evaluate(METIN, "#bugunBody .bgsimdi")
    r["evre"] = pg.evaluate(METIN, "#bugunEvre")
    r["tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    r["sekme"] = pg.evaluate("[...document.querySelectorAll('#secnav > a, #secnav > button')].filter(e => e.offsetParent).map(e => e.querySelector('.rayad.kisa').textContent)")
    r["seritler"] = pg.evaluate("['#devamRiskSerit', '#yaklasanTarihler'].map(s => document.querySelector(s).hidden)")
    pg.click("#bugunBody [data-bg-devam='g']"); pg.wait_for_timeout(100)
    r["yoklama"] = pg.evaluate("[document.activeElement.getAttribute('aria-pressed'), Object.values(devamDersKaydi('GEO 351E', false).d)]")
    r["teslim"] = pg.evaluate(METIN, "#bugunBody [data-tur=teslim]")
    pg.click("#bugunBody [data-bg-tamam]"); pg.wait_for_timeout(100)
    r["bitti"] = pg.evaluate("[kisiselTarihler()[0].done, document.querySelectorAll('#bugunBody [data-tur=teslim]').length]")
    pg.context.close()
    pg = ac(b, "2027-01-02T12:00"); pg.evaluate(KAYDET); pg.wait_for_timeout(100)
    r["final"] = pg.evaluate(METIN, "#bugunBody .bgsimdi")
    r["finalDers"] = pg.evaluate("document.querySelectorAll('#bugunBody .bgders').length")
    pg.context.close()
    pg = ac(b, "2027-01-26T09:00"); pg.evaluate(KAYDET); pg.wait_for_timeout(100)
    r["kayitGunu"] = pg.evaluate("GORUNUM")
    pg.evaluate("gorunumAc('bugunSection')")
    r["kayit"] = pg.evaluate(METIN, "#bugunBody .bgsimdi")
    pg.click("#dilBtn"); pg.wait_for_timeout(200)
    r["en"] = pg.evaluate(METIN, "#bugunBody")
    pg.context.close(); b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_bugun():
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
    assert r["ilk"] == "schedSection"
    assert r["bos"].startswith("Bu dönem aldığınız dersleri girin") and r["bosDers"] == 0
    assert r["acilis"] == "bugunSection"
    assert "Şu an derstesiniz" in r["simdi"] and "GEO 351E" in r["simdi"] and "bitiş 16:29" in r["simdi"]
    assert r["evre"] == "12. ders haftası · dersler 31 Aralık günü bitiyor"
    assert r["tasma"] <= 0
    assert r["sekme"] == ["Bugün", "Program", "Dersler", "İlerleme", "Daha"], r["sekme"]
    assert r["seritler"] == [True, True]          # aynı bilgi programın altında ikinci kez yok
    assert r["yoklama"] == ["true", ["g"]]        # odak düğmede kalıyor
    assert "Odev 5" in r["teslim"] and "2 gün sonra" in r["teslim"]
    assert r["bitti"] == [True, 0]
    assert "finali" in r["final"] and "2 gün sonra" in r["final"] and r["finalDers"] == 0
    assert r["kayitGunu"] == "bugunSection"       # Faz 255
    assert "Ders kaydınız" in r["kayit"] and "10:00–13:00" in r["kayit"]
    assert "Your course registration" in r["en"] and "Jan" in r["en"] and "Durumunuz" not in r["en"]
