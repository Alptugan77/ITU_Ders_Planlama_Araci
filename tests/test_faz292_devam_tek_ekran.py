"""Faz 292 — Devam takibi tek ekranda.

Ölçüm (26.12.2026, 390 px, kayıtlı öğrenci): sayfa 4407 px'ti; sekiz dersin
109 tarih düğmesi hep açıktı, bir gün geç kalan dersi kendisi arıyordu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

ROOT = Path(__file__).resolve().parents[1]

_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
SATIR = """() => [...document.querySelectorAll('#devamBody .devamkart')].map(k => ({ders: k.dataset.ders, acik: k.open, sinif: k.classList[1],
  yazi: k.querySelector('summary').innerText.replace(/\\s+/g, ' ').trim()}))"""
SAY = "() => Object.values(DEVAM_KAYIT[DATA.term] || {}).flatMap(k => Object.values(k.d)).join('')"
r = {"hata": [], "genis": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('devamSection')"); return pg
    pg = ac("2026-12-26T18:45:00+03:00")
    r["ilk"] = pg.evaluate(SATIR); r["boy"] = pg.evaluate("document.documentElement.scrollHeight"); r["son"] = pg.inner_text("#devamSon summary")
    r["gorunen"] = pg.evaluate("[...document.querySelectorAll('#devamSection button')].filter(x => x.checkVisibility()).length")
    for w in (320, 390, 700, 1280):
        pg.set_viewport_size({"width": w, "height": 844}); r["genis"].append(pg.evaluate("document.documentElement.scrollWidth - innerWidth"))
    pg.set_viewport_size({"width": 390, "height": 844})
    # son 7 gün: işaretlenen satır listeden çıkıyor, kutu açık kalıyor
    pg.click("#devamSon summary"); r["ilkson"] = pg.inner_text("#devamSon .devamsatir").split("\n")[:2]
    pg.click("#devamSon .devamsatir [data-devam-bugun=y]"); pg.wait_for_function("() => document.querySelectorAll('#devamSon .devamsatir').length === 8")
    r["sonra"] = [pg.evaluate("document.querySelector('#devamSon').open"), pg.evaluate(SAY)]
    r["satir"] = next(x for x in pg.evaluate(SATIR) if x["ders"] == "BLG 252E")
    # satır açılıyor, tarih işaretlenince açık kalıyor
    pg.click("[data-ders='BLG 252E'] > summary"); pg.click("[data-ders='BLG 252E'] [data-devam-ot]"); pg.wait_for_timeout(200)
    r["acik"] = [x["ders"] for x in pg.evaluate(SATIR) if x["acik"]]; r["say1"] = pg.evaluate(SAY)
    # bir ders, sonra hepsi "geldim"; geri alınca eski hâli
    pg.click("[data-ders='BLG 252E'] [data-devam-hepsi]"); r["ders"] = pg.evaluate(SAY); r["iler"] = pg.inner_text("#bildirim")
    pg.click("#bildirim button"); r["ders2"] = pg.evaluate(SAY)
    r["dugme"] = pg.inner_text("[data-devam-hepsi='*']"); pg.click("[data-devam-hepsi='*']")
    r["hepsi"] = pg.evaluate("[...new Set(devamDersleri().liste.map(p => devamHesap(p).bos))]"); r["yok"] = pg.locator("[data-devam-hepsi='*'], #devamSon").count()
    pg.click("#bildirim button"); r["geri"] = pg.evaluate(SAY); r["yazildi"] = pg.evaluate("JSON.parse(localStorage.getItem('itucap.devam'))[DATA.term]['BLG 252E'].d")
    # sınır aşılınca satırda yazıyor
    pg.evaluate("(() => { const p = devamDersleri().liste[2], k = devamDersKaydi(p.cand.course, true); devamOturumlari(p.sec).slice(0, 5).forEach(o => { k.d[o.k] = 'y'; }); renderDevam(); })()")
    r["asti"] = pg.evaluate(SATIR)[2]
    # takvimi bilinmeyen dönem: sayaç kipinde satırlar açık
    pg.evaluate("(() => { delete AKADEMIK_TAKVIM[DATA.term]; renderDevam(); })()")
    r["sayac"] = [x["acik"] for x in pg.evaluate(SATIR)]
    # bugün dersi olan gün: yalnız bugünküler üstte. Yeni sunucu: kayıtlar sunucuya 150 ms gecikmeyle
    # gidiyor, yavaş makinede ikinci tarayıcı yukarıdaki "hepsi geldim"in geri alınmamış hâlini görüyordu.
    srv.shutdown(); kok, srv = vitrin.ac(kayitli=True)
    pg = ac("2026-11-04T12:45:00+03:00"); r["bugun"] = pg.evaluate("[...document.querySelectorAll('.devambugun .ne')].map(x => x.innerText.replace(/\\s+/g, ' ').trim())")
    pg.click("#ustMenuBtn"); pg.click("#dilBtn"); pg.wait_for_timeout(300); r["en"] = pg.inner_text("#devamSection")
    srv.shutdown(); b.close()
print(json.dumps(r, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_ders_tek_satir(r):
    assert r["hata"] == [] and max(r["genis"]) <= 0
    assert len(r["ilk"]) == 8 and not any(x["acik"] for x in r["ilk"])
    assert "7 hak kaldı" in r["ilk"][0]["yazi"] and "henüz işaret yok" in r["ilk"][0]["yazi"]
    assert r["boy"] < 1800 and r["gorunen"] <= 4, (r["boy"], r["gorunen"])
    assert "SINIR AŞILDI" in r["asti"]["yazi"].replace("sınır aşıldı", "SINIR AŞILDI") and "VF riski" in r["asti"]["yazi"] and r["asti"]["sinif"] == "asti"


def test_CANLI_son_yedi_gun(r):
    assert r["son"].strip() == "Son 7 günde işaretlenmeyen 9 ders"
    assert r["ilkson"][0].startswith("BLG 252E") and "Per 08:30" in " ".join(r["ilkson"])
    assert r["sonra"] == [True, "y"] and "1 gelmedi" in r["satir"]["yazi"]


def test_CANLI_acik_satir_acik_kaliyor(r):
    assert r["acik"] == ["BLG 252E"] and sorted(r["say1"]) == ["g", "y"]
    assert all(r["sayac"][1:]), r["sayac"]


def test_CANLI_hepsi_geldim_geri_alinabiliyor(r):
    assert r["ders"].count("g") == 10 and r["ders"].count("y") == 1 and "9 ders “geldim” olarak işaretlendi" in r["iler"]
    assert sorted(r["ders2"]) == ["g", "y"]
    assert "Bütün işaretsizleri “geldim” say (104)" == r["dugme"] and r["hepsi"] == [0] and r["yok"] == 0
    assert sorted(r["geri"]) == ["g", "y"] and sorted(r["yazildi"].values()) == ["g", "y"]


def test_CANLI_bugun_ve_ingilizce(r):
    assert [x[:8] for x in r["bugun"]] == ["GEO 331E", "BLG 223E", "GEO 385E"]
    for s in ("Not marked in the last 7 days:", "Count all unmarked as attended", "left", "nothing marked yet"):
        assert s in r["en"], s


def test_sozluk():
    assert "Devam takibi tek ekranda" in ceviri.paket()["tam"]
