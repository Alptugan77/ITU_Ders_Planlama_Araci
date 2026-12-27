"""Faz 166 — akademik durum: gözetim listesi (Yönetmelik MADDE 21).

Metin 03.12.2026'da sis.itu.edu.tr/TR/mevzuat/lisans-yonetmelik.php'den okundu:
1.–2. sınıf 1.80, 3. sınıf 1.90, 4. sınıf 2.00 altı → gözetim; tavan 18 kredi.
"""
import json
import pathlib
import subprocess
import sys

import pytest

from itucap import policy as POL
from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = UI.kaynak()


def test_kural_dosyasi():
    g = POL.load_gozetim()
    assert g.esik == {1: 1.80, 2: 1.80, 3: 1.90, 4: 2.00}
    assert g.max_kredi == 18 and g.verified and "MADDE 21" in g.source


@pytest.mark.parametrize("yariyil,sinif", [(1, 1), (2, 1), (3, 2), (5, 3), (7, 4), (8, 4), (12, 4)])
def test_sinif(yariyil, sinif):
    assert POL.sinif(yariyil) == sinif


def test_durum_esikleri():
    assert POL.gozetim_durumu(1.79, 30, 2)["gozetim"] is True
    assert POL.gozetim_durumu(1.80, 30, 2)["gozetim"] is False          # "altında" değil
    d = POL.gozetim_durumu(1.95, 30, 5)
    assert (d["gozetim"], d["esik"], d["sonrakiEsik"], d["pay"]) == (False, 1.90, 2.00, 0.05)
    assert POL.gozetim_durumu(1.95, 30, 7)["gozetim"] is True
    assert POL.gozetim_durumu(3.5, 30, 8)["sonrakiEsik"] is None
    # not yok ya da yarıyıl bilinmiyor: iddia yok
    assert POL.gozetim_durumu(0.0, 0, 3) is None
    assert POL.gozetim_durumu(1.5, 30, 0) is None


def test_kredi_tavani():
    normal = POL.load_limit(1.95, second_kind="")
    assert normal.maximum == 22 and normal.minimum == 13
    g = POL.load_limit(1.95, second_kind="", gozetim=True, gozetim_max=18)
    assert g.maximum == 18 and g.minimum == 0 and g.exempt_from_minimum
    assert g.next_band is None and "MADDE 21" in g.source
    # yüksek GNO'lu tavan da 18'e iner (gözetim düşük GNO demek, yine de kural tek)
    assert POL.load_limit(3.2, second_kind="", gozetim=True, gozetim_max=18).maximum == 18


def test_kaynakta():
    assert "function akademikDurumHTML(" in KAYNAK and '"standing": gozetim' in KAYNAK


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900})
    hata = []; pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    r = {"once": pg.evaluate("[DATA.standing.gozetim, DATA.load.max]")}
    pg.evaluate("gorunumAc('creditSection')"); pg.wait_for_timeout(300)
    r["normal"] = pg.locator("#akademikDurum").text_content()
    kod = pg.evaluate("DATA.candidates.slice(0,20).map(c => c.course)")
    pg.evaluate("async () => applyState(await api('/api/donem', {donem: 7}), {varsayilanKip: true})")
    pg.evaluate('''async k => applyState(await api('/api/transcript', {items: k.map(c => ({course: c, grade: 'FF'})),
      replace: false}), {varsayilanKip: true})''', kod)
    pg.wait_for_timeout(800)
    r["sonra"] = pg.evaluate("[DATA.standing.gozetim, DATA.load.max, DATA.load.min]")
    r["toplam"] = pg.evaluate("Math.max(...DATA.schedules.map(s => s.totalCredits || s.credits || 0))")
    r["ust"] = pg.locator("#sub").inner_text() if pg.locator("#sub").count() else ""
    r["not"] = pg.locator("#notSonrasi").inner_text()
    pg.evaluate("gorunumAc('creditSection')"); pg.wait_for_timeout(300)
    r["gozetim"] = pg.locator("#akademikDurum").text_content()
    pg.click("#dilBtn"); pg.wait_for_timeout(400)
    r["en"] = pg.locator("#akademikDurum").text_content()
    r["hata"] = hata
    print(json.dumps(r, ensure_ascii=False))
    b.close()
h.shutdown()
"""


def test_UCTAN_UCA_gozetim():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True,
                         text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["once"] == [False, 25]
    assert "Akademik durum normal" in r["normal"] and "3. sınıf için gözetim eşiği 1.90" in r["normal"]
    assert r["sonra"] == [True, 18, 0]
    assert r["toplam"] <= 18, r["toplam"]
    assert "Gözetim listesine girildi" in r["not"], r["not"]
    g = r["gozetim"]
    # Faz 258: yarıyıl 7 oldu ama sınıf plan kredisinden, hâlâ 3.
    assert "Akademik durum gözetim listesi" in g and "3. sınıf için gözetim eşiği 1.90" in g
    assert "en çok 18 kredidir" in g
    en = r["en"]
    assert "Academic standing watch list" in en and "at most 18 credits" in en, en
    assert "sınıf" not in en and "Gözetim" not in en, en
