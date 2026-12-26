"""Faz 290 — Haftalık çalışma sayfası bu haftayla başlıyor.

Ölçüm (26.12.2026, 390 px telefon, kayıtlı öğrenci): sayfa 3037 px'ti; "Genel"
ve 1. hafta açık geliyordu, 12. hafta beş ekran aşağıdaydı; araç çubuğunda
yedi düğme, beş süzgeç vardı.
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
DURUM = """() => { const c = [...document.querySelectorAll('#calismaBody [data-calisma-hafta]')];
  return {ilk: +c[0].dataset.calismaHafta, acik: c.filter(x => x.open).map(x => +x.dataset.calismaHafta), say: c.length,
    ust: Math.round(c[0].getBoundingClientRect().top + scrollY), arac: document.querySelector('#calismaDaha').open,
    ders: document.querySelector('[data-calisma-sec-ders][aria-pressed=true]').dataset.calismaSecDers,
    dugme: [...document.querySelectorAll('#calismaSection button')].filter(b => b.checkVisibility() && !b.closest('#calismaDersSec')).length,
    boy: document.documentElement.scrollHeight, genis: document.documentElement.scrollWidth - innerWidth}; }"""
r = {"hata": [], "gun": {}}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('calismaSection')"); return pg
    for ad, z in {"kasim": "2026-11-04T19:00:00+03:00", "pazar": "2026-11-08T12:00:00+03:00", "aratatil": "2026-11-18T12:00:00+03:00",
                  "finalOnce": "2026-12-26T18:45:00+03:00", "final": "2027-01-07T12:00:00+03:00", "bitti": "2027-01-25T12:00:00+03:00"}.items():
        pg = ac(z, 320 if ad == "kasim" else 390); r["gun"][ad] = pg.evaluate(DURUM)
        r["gun"][ad]["baslik"] = pg.inner_text("#calismaBody .calismaoteki")
    pg = ac("2026-11-04T19:00:00+03:00")
    # bu haftaya yazılan not saklanıyor; satırdaki özet kapalıyken de görünüyor
    pg.click("#calismaBody [data-calisma-hafta='3'] summary"); pg.fill("[data-calisma-konu='3']", "Yığın ve kuyruk"); pg.locator("[data-calisma-konu='3']").blur()
    pg.click("#calismaBody [data-calisma-hafta='3'] summary"); pg.wait_for_timeout(350)
    r["satir"] = pg.inner_text("#calismaBody [data-calisma-hafta='3'] summary")
    pg.evaluate("renderCalisma()"); r["kapali"] = pg.evaluate(DURUM)["acik"]
    # araçlar kutusu: açılınca açık kalıyor, süzgeçte bütün haftalar düz sırada
    pg.click("#calismaDaha > summary"); pg.wait_for_function("() => CALISMA_DAHA")
    pg.click("[data-calisma-filtre='calisildi']"); r["suz"] = [pg.inner_text("#calismaBody .empty"), pg.evaluate("document.querySelector('#calismaDaha').open")]
    pg.click("[data-calisma-filtre='hepsi']"); r["sonra"] = pg.evaluate(DURUM)
    pg.fill("#calismaAra", "yığın"); r["ara"] = [pg.evaluate("[...document.querySelectorAll('#calismaBody [data-calisma-hafta]')].map(x => [+x.dataset.calismaHafta, x.open])"), pg.evaluate("document.activeElement.id")]
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.fill("#calismaAra", ""); pg.wait_for_timeout(200)
    r["en"] = pg.inner_text("#calismaSection")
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


def test_CANLI_once_BU_HAFTA_tek_acik(r):
    g = r["gun"]
    assert [g[a]["ilk"] for a in ("kasim", "pazar", "aratatil", "finalOnce", "final")] == [6, 6, 8, 12, 16]
    for a in ("kasim", "pazar", "aratatil", "finalOnce", "final"):
        assert g[a]["acik"] == [g[a]["ilk"]] and g[a]["say"] == 17 and g[a]["baslik"] == "Öteki haftalar", a
    assert g["bitti"]["acik"] == [] and g["bitti"]["ilk"] == 0 and g["bitti"]["baslik"] == "Haftalar"      # dönem bitti
    assert r["hata"] == []


def test_CANLI_bir_ekrana_siginiyor(r):
    for a, d in r["gun"].items():
        assert d["genis"] <= 0 and not d["arac"], a
    d = r["gun"]["finalOnce"]
    assert d["ust"] < 500 and d["boy"] < 2600 and d["dugme"] <= 13, d


def test_CANLI_secili_ders_gunune_gore(r):
    """Finaller yakınsa ilk finali olan ders; değilse bugün son girilen ders."""
    assert r["gun"]["finalOnce"]["ders"] == "GEO 315E"          # 4 Ocak
    assert r["gun"]["final"]["ders"] == "GEO 331E"              # 7 Ocak öğlen: sıradaki 8 Ocak
    assert r["gun"]["kasim"]["ders"] == "GEO 385E"              # çarşamba son ders


def test_CANLI_kapali_haftanin_icerigi_satirinda(r):
    assert "Yığın ve kuyruk" in r["satir"] and r["kapali"] == [6]


def test_CANLI_araclar_kutusu(r):
    assert "Süzgece uyan hafta" in r["suz"][0] and r["suz"][1]
    assert r["sonra"]["arac"] and r["sonra"]["ilk"] == 6
    assert r["ara"] == [[[3, True]], "calismaAra"]


def test_CANLI_ingilizce(r):
    for s in ("Other weeks", "Search the weeks, export, share", "You have no study cards"):
        assert s in r["en"], s
    assert "Öteki" not in r["en"]


def test_ceviriler():
    assert "Haftalık çalışma bu haftayla başlıyor" in ceviri.paket()["tam"]
