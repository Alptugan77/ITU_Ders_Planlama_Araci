"""Faz 291 — Vize ve teslim takvimi önce tarihleri gösteriyor.

Ölçüm (26.12.2026, 390 px, kayıtlı öğrenci): ilk ekran yoğunluk uyarısı ve üç
"… git" düğmesiydi; sekiz alanlı form hep açıktı, telefonda altta durduğu
hâlde "sağdaki formu kullanınız" yazıyordu; en alttaki liste yedi final
varken "kayıt bulunmamaktadır" diyordu.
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
LISTE = """() => [...document.querySelectorAll('.tkgunblok')].map(b => ({gun: b.querySelector('.tkgunbas').textContent.trim().replace(/\\s+/g, ' '),
  yan: b.querySelector('h4 .meta').textContent.trim().replace(/\\s+/g, ' '), kart: [...b.querySelectorAll('.tkkart')].map(k => k.innerText.replace(/\\s+/g, ' ').trim())}))"""
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390, k=kok):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(k, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('takvimSection')"); return pg
    pg = ac("2026-12-26T18:45:00+03:00")
    r["liste"] = pg.evaluate(LISTE); r["yogun"] = pg.inner_text("#tkYogunluk")
    r["yer"] = pg.evaluate("Math.round(document.querySelector('.tkkart').getBoundingClientRect().top + scrollY)")
    r["form"] = pg.locator("#takvimSection input:not([type=checkbox])").count()
    r["genis"] = []
    for w in (320, 390, 700, 1000, 1280):
        pg.set_viewport_size({"width": w, "height": 844}); r["genis"].append(pg.evaluate("document.documentElement.scrollWidth - innerWidth"))
    pg.set_viewport_size({"width": 390, "height": 844})
    # ekleme: eksik/yanlış alanlar uyarıyor, doğrusu listeye giriyor
    pg.click("#tkEkleBtn"); r["gun0"] = pg.input_value("#tkTarih")
    pg.fill("#tkBaslik", "Ödev 3"); pg.fill("#tkTarih", "31/02/2027"); pg.click("#tkForm [type=submit]"); r["h1"] = pg.inner_text("#tkHata")
    pg.fill("#tkTarih", ""); pg.type("#tkTarih", "06012027"); r["maske"] = pg.input_value("#tkTarih")
    pg.fill("#tkSaat", "9"); pg.click("#tkForm [type=submit]"); r["h2"] = pg.inner_text("#tkHata")
    pg.fill("#tkSaat", "23:59"); pg.select_option("#tkDers", "GEO 315E"); pg.select_option("#tkTur", "odev"); pg.click("#tkForm [type=submit]")
    pg.wait_for_function("() => !document.querySelector('#detail').open")
    r["ekli"] = next(x for x in pg.evaluate(LISTE) if x["gun"].startswith("06/01/2027"))
    r["ay"] = [pg.inner_text(".tkaybas h3"), pg.evaluate("document.querySelector('.tkgun.sec').dataset.tkgun")]
    # düzenleme aynı pencerede, dolu geliyor
    pg.click("[data-tkduzenle]"); r["dolu"] = [pg.input_value(x) for x in ("#tkBaslik", "#tkTarih", "#tkSaat", "#tkDers", "#tkTur")]
    pg.fill("#tkBaslik", "Ödev 3 raporu"); pg.click("#tkForm [type=submit]"); pg.wait_for_function("() => !document.querySelector('#detail').open")
    r["kayit"] = pg.evaluate("kisiselTarihler().map(k => [k.course, k.kind, k.title, k.date, k.time, k.done])")
    # tamamlanınca "yaklaşan"dan çıkıyor, süzgeçle görünüyor
    pg.click("[data-tktamam]"); r["bitti"] = pg.locator("[data-tktamam]").count()
    pg.click("#tkSuz summary"); pg.click("[data-tkdurum=tamam]"); r["tamam"] = pg.evaluate(LISTE); r["suzacik"] = pg.evaluate("[document.querySelector('#tkSuz').open, document.activeElement.dataset.tkdurum]")
    pg.click("[data-tkdurum=yaklasan]"); pg.evaluate("document.querySelector('#tkSuz').open = true"); pg.select_option("#tkTurSuz", "final"); r["finalsuz"] = [len(pg.evaluate(LISTE)), pg.inner_text("#tkListe h3")]
    pg.select_option("#tkTurSuz", ""); pg.evaluate("TK_DURUM.durumSuz = 'hepsi'; renderTakvim()"); pg.click("[data-tksil]"); r["silindi"] = [pg.evaluate("kisiselTarihler().length")]
    pg.click("#bildirim button"); r["silindi"].append(pg.evaluate("kisiselTarihler().length")); pg.click("[data-tksil]"); r["silindi"].append(pg.evaluate("kisiselTarihler().length"))
    pg.evaluate("TK_DURUM.durumSuz = 'yaklasan'; renderTakvim()")
    # güne basınca ızgara o güne gidiyor, odak düşmüyor; "Bu güne ekle" o günle açılıyor
    pg.click(".tkgunblok .tkgunbas"); r["gun"] = pg.evaluate("[document.querySelector('.tkgun.sec').dataset.tkgun, document.activeElement.dataset.tkgun, document.querySelector('.tkgundetay').innerText.replace(/\\s+/g, ' ')]")
    pg.click("#tkOnceki"); r["onceki"] = [pg.inner_text(".tkaybas h3"), pg.evaluate("document.activeElement.id")]
    pg.click("#tkGuneEkle"); r["gune"] = pg.input_value("#tkTarih"); pg.keyboard.press("Escape")
    # iki final aynı saatte
    pg.evaluate("(() => { const s = finalSatirlari(); s[1].f.date = s[0].f.date; s[1].f.start = s[0].f.start; s[1].f.end = s[0].f.end; renderTakvim(); })()")
    r["cakisan"] = pg.locator(".tkkart .chip.bad").count()
    # finallerin ortası: geçen sınavlar yok
    r["ocak"] = [x["gun"] for x in ac("2027-01-08T12:00:00+03:00", 1280).evaluate(LISTE)]
    r["subat"] = ac("2027-01-25T12:00:00+03:00", 1280).inner_text("#tkListe")
    pg.reload(wait_until="networkidle"); pg.wait_for_function(AC); pg.evaluate("document.querySelector('#dilBtn').click(); gorunumAc('takvimSection')"); pg.wait_for_timeout(200)
    r["en"] = pg.inner_text("#takvimSection")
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


def test_CANLI_once_sinavlar(r):
    assert r["hata"] == []
    assert [x["gun"] for x in r["liste"]] == ["04/01/2027 Pazartesi", "06/01/2027 Çarşamba", "08/01/2027 Cuma",
                                              "12/01/2027 Salı", "13/01/2027 Çarşamba", "14/01/2027 Perşembe"]
    assert r["liste"][0]["yan"] == "9 gün kaldı" and "09:00–11:00 Final GEO 315E" in r["liste"][0]["kart"][0]
    assert r["liste"][2]["yan"] == "aynı gün 2 kayıt 13 gün kaldı" and len(r["liste"][2]["kart"]) == 2
    assert "04/01/2027 – 08/01/2027, 4 sınav/teslim" in r["yogun"]
    assert r["yer"] < 480 and r["form"] == 0                    # ilk ekranda; form kapalı
    assert max(r["genis"]) <= 0


def test_CANLI_ekle_duzenle_sil(r):
    assert r["gun0"] == "26/12/2026" and r["maske"] == "06/01/2027"
    assert "Geçerli bir tarih" in r["h1"] and "Saat SS:DD" in r["h2"]
    assert len(r["ekli"]["kart"]) == 2 and "23:59 Ödev GEO 315E" in r["ekli"]["kart"][1]      # finalin ardından, saat sırasıyla
    assert r["ay"] == ["Ocak 2027", "2027-01-06"]
    assert r["dolu"] == ["Ödev 3", "06/01/2027", "23:59", "GEO 315E", "odev"]
    assert r["kayit"] == [["GEO 315E", "odev", "Ödev 3 raporu", "2027-01-06", "23:59", False]]
    assert r["silindi"] == [0, 1, 0]                            # silme geri alınabiliyor


def test_CANLI_suzgec(r):
    assert r["bitti"] == 0 and len(r["tamam"]) == 1 and "Ödev 3 raporu" in r["tamam"][0]["kart"][0]
    assert r["suzacik"] == [True, "tamam"]
    assert r["finalsuz"] == [6, "Süzülen tarihler"]


def test_CANLI_gun_ve_odak(r):
    assert r["gun"][:2] == ["2027-01-04", "2027-01-04"]
    assert "04/01/2027 Pazartesi" in r["gun"][2] and "GEO 315E" in r["gun"][2]
    assert r["onceki"] == ["Aralık 2026", "tkOnceki"] and r["gune"] == "04/01/2027"
    assert r["cakisan"] == 2


def test_CANLI_finaller_gectikce_liste_kisaliyor(r):
    assert r["ocak"] == ["08/01/2027 Cuma", "12/01/2027 Salı", "13/01/2027 Çarşamba", "14/01/2027 Perşembe"]
    assert "Yaklaşan sınav ya da teslim yok" in r["subat"]


def test_CANLI_ingilizce(r):
    for s in ("Upcoming dates", "Busy week:", "4 exams/deadlines", "2 on the same day", "+ Add a date", "Monday", "9 days left"):
        assert s in r["en"], (s, r["en"][:900])


def test_sozluk():
    t = ceviri.paket()["tam"]
    assert "Sınav takvimi tarihlerinizle açılıyor" in t
    assert not any("sağdaki formu" in k for k in t)
