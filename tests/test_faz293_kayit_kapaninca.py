"""Faz 293 — ekle-bırak bitince sayfalar gelecek döneme bakıyor.

Ölçüm (26.12.2026, 390 px, kayıtlı öğrenci): yol haritasında ilk öneri 9 Ekim'de
kapanan döneme ders ekletiyordu, bahar dönemi dört ekran aşağıdaydı.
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
r = {"hata": [], "genis": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC); return pg
    # tarihler: ekle-bırakın son günü, ertesi gün, final sonrası, dönem başından önce
    pg = ac("2026-12-26T18:45:00+03:00")
    r["kapandi"] = {t: pg.evaluate("t => kayitKapandi({tarih: new Date(t + 'T12:00:00+03:00')})", t) for t in
                    ("2026-08-15", "2026-09-30", "2026-10-09", "2026-10-10", "2026-12-26", "2027-01-25")}
    r["finalsonu"] = pg.evaluate("donemKaydiBitti({tarih: new Date('2027-01-25T12:00:00+03:00')})")
    pg.evaluate("gorunumAc('roadmapSection')"); pg.wait_for_timeout(300)
    r["ilk"] = pg.evaluate("document.querySelector('.yhdonem').innerText"); r["ust"] = pg.evaluate("Math.round(document.querySelector('.yhdonem').getBoundingClientRect().top + scrollY)")
    r["simdi"] = pg.locator(".yhsimdi, [data-dene]").count()
    r["donemler"] = pg.evaluate("[...document.querySelectorAll('.yhdonem > h3 > span:first-child')].map(x => x.textContent)")
    r["plan"] = pg.evaluate("DATA.roadmap.terms.map(t => t.label)")
    SECIM = "[...document.querySelectorAll('.yhsabit')].filter(x => x.checkVisibility()).length"
    r["secim"] = [pg.evaluate(SECIM)]; pg.click(".sirada [data-yhtasi]"); r["secim"].append(pg.evaluate(SECIM))
    r["basili"] = pg.get_attribute(".sirada [data-yhtasi]", "aria-pressed"); pg.click(".sirada [data-yhtasi]"); r["secim"].append(pg.evaluate(SECIM))
    for w in (320, 390, 700, 1280):
        pg.set_viewport_size({"width": w, "height": 844}); r["genis"].append(pg.evaluate("document.documentElement.scrollWidth - innerWidth"))
    pg.set_viewport_size({"width": 390, "height": 844})
    for g in ("candSection", "blockSection"):
        pg.evaluate("g => gorunumAc(g)", g); pg.wait_for_timeout(150); r[g] = pg.locator(f"#{g} .kapandinot").all_inner_texts()
    pg.click("#blockSection [data-kapandi]"); pg.wait_for_timeout(200); r["gitti"] = pg.locator("#roadmapSection").is_visible()
    pg.evaluate("gorunumAc('schedSection')"); r["sonraki"] = pg.evaluate("document.querySelector('#sonraki').hidden")
    pg.evaluate("gorunumAc('bugunSection')"); pg.wait_for_timeout(200); r["is"] = pg.inner_text("#bugunSection")
    # finaller sürerken
    pg = ac("2027-01-06T17:45:00+03:00"); pg.evaluate("gorunumAc('bugunSection')"); pg.wait_for_timeout(200)
    r["final"] = pg.inner_text("#bugunSection")
    # ekle-bırak sürerken eski düzen
    pg = ac("2026-09-30T10:00:00+03:00"); pg.evaluate("gorunumAc('roadmapSection')"); pg.wait_for_timeout(300)
    r["acikken"] = [pg.locator(".yhsimdi").count(), pg.locator(".yhdonem.sirada").count(), pg.locator(".kapandinot:not([hidden])").count(), pg.locator(".yhdonem").count(), pg.evaluate("document.querySelector('#sonraki').hidden")]
    pg = ac("2026-12-26T18:45:00+03:00"); pg.click("#ustMenuBtn"); pg.click("#dilBtn"); pg.wait_for_timeout(300)
    pg.evaluate("gorunumAc('candSection')"); pg.wait_for_timeout(200); r["en"] = [pg.inner_text(".kapandinot")]
    pg.evaluate("gorunumAc('roadmapSection')"); pg.wait_for_timeout(200); r["en"].append(pg.inner_text(".yhdonem.sirada"))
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


def test_CANLI_hangi_gun_kapaniyor(r):
    k = r["kapandi"]
    assert r["hata"] == [] and max(r["genis"]) <= 0, (r["hata"], r["genis"])
    assert k["2026-08-15"] == k["2026-09-30"] == k["2026-10-09"] == ""
    assert k["2026-10-10"] == k["2026-12-26"] == k["2027-01-25"] == "2026-10-09"
    assert r["finalsonu"] is False


def test_CANLI_yol_haritasi_gelecek_donemle_basliyor(r):
    i = r["ilk"]
    assert i.startswith("2026-2027 Bahar") and "sıradaki dönem" in i and "Ders kaydınız: 26 Ocak" in i, i[:300]
    assert r["ust"] < 700 and r["simdi"] == 0, r["ust"]
    assert sorted(r["donemler"]) == sorted(r["plan"]) and r["donemler"][0] == r["plan"][1], r["donemler"]


def test_CANLI_tasima_secimleri_dugmeyle(r):
    a, b, c = r["secim"]
    assert a == c == 0 and b >= 5 and r["basili"] == "true", r["secim"]


def test_CANLI_ders_listeleri_kapandigini_yaziyor(r):
    for g in ("candSection", "blockSection"):
        assert len(r[g]) == 1 and "9 Ekim günü bitti" in r[g][0], r[g]
    assert r["gitti"] is True and r["sonraki"] is True


def test_CANLI_final_haftasi(r):
    assert "Finaller yaklaşıyor: günlük çalışma planı çıkarın" in r["is"], r["is"]
    assert "Finaller yaklaşıyor" not in r["final"] and "Kalan finaller için günlük çalışma planı çıkarın" in r["final"], r["final"][:600]


def test_CANLI_ekle_birak_surerken_degismedi(r):
    simdi, sirada, notu, donem, sonraki = r["acikken"]
    assert simdi == 1 and sirada == 0 and notu == 0 and donem == len(r["plan"]) and sonraki is False


def test_CANLI_ingilizce(r):
    liste, kart = r["en"]
    assert "Adding courses for this term ended on 9 October" in liste and "Next term's plan" in liste, liste
    assert "next term" in kart and "Your registration:" in kart and "Move courses" in kart, kart


def test_sozluk():
    assert "Yol haritası sıradaki dönemle başlıyor" in ceviri.paket()["tam"]
