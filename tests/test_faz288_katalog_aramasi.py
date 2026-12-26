"""Faz 288 — arama kutusu bütün kataloğu arıyor.

Kutu yalnız öğrencinin kendi listesine bakıyordu: "termodinamik", "almanca",
"BLG 312E" için "eşleşen ders bulunamadı" diyordu. Çalışma sayfası da 320 px'te
33 px taşıyordu."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ders_arama as DA
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
DILLER = [("ALM 101", "German I"), ("ALM 102", "German II"), ("FRA 101", "French I"), ("ISP 101", "Spanish I"),
          ("MUZ 365", "Almanca I"), ("JPN 101", "Japanese I"), ("RUS 101", "Russian I"), ("ISL 361", "İşletme Hukuku")]


@pytest.mark.parametrize("yazilan, beklenen", [
    ("almanca", ["ALM 101", "ALM 102", "MUZ 365"]), ("almanca 1", ["ALM 101", "MUZ 365"]), ("Fransızca", ["FRA 101"]),
    ("ispanyolca", ["ISP 101"]), ("japonca", ["JPN 101"]), ("rusça", ["RUS 101"]), ("german", ["ALM 101", "ALM 102"])])
def test_DIL_dersleri_turkce_adiyla(yazilan, beklenen):
    assert [k for k, _ in DA.ara(yazilan, DILLER, lambda d: d[0], lambda d: d[1])] == beklenen


_CANLI = r'''
import json, sqlite3, sys, tempfile
from pathlib import Path
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
r, kok = {"hata": []}, Path(tempfile.mkdtemp(prefix="f288-"))
adres, srv = vitrin.ac(kok, kayitli=True)
c = sqlite3.connect(next(kok.rglob("reference.sqlite3")))
c.execute("INSERT INTO course(code,name,language,credits,ects) VALUES('ALM 101','German I','de',3,4),('BLG 312','Bilgisayar İşletim Sistemleri','tr',3,5)")
c.execute("INSERT INTO lesson(crn,term,course_code,instructor,teaching_method,capacity,enrolled) VALUES('29999','202710','ALM 101','D. Çınga','Face to Face',30,3)")
c.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,room,building) VALUES('29999',6,510,689,'269','YDY')")
c.commit(); c.close()
OKU = "() => ({cevap: document.querySelector('#paletCevap').innerText, bos: document.querySelector('#paletSonuc .empty')?.innerText || '', yakin: !!document.querySelector('.paletyakin'), grup: [...document.querySelectorAll('.paletgrup')].map(e => e.textContent), l: [...document.querySelectorAll('.paletoge')].map(e => e.innerText.replace(/\\s*\\n+\\s*/g, ' | '))})"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={"width": 320, "height": 640}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
    pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.install(time="2026-12-25T19:00:00+03:00")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
    pg.evaluate("gorunumAc('calismaSection', true)"); pg.wait_for_timeout(100)
    r["tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    istek = []
    pg.on("request", lambda q: istek.append(q.url.split("/api/")[1]) if "/api/" in q.url else None)
    # Kendi listesinde eşleşme varken "aranıyor" yazmıyor: istekler bitene kadar bekle,
    # yoksa yavaş makinede ikinci istek (`courses`) sonraki soruya sayılıyordu (Faz 289, CI).
    suren = set()
    pg.on("request", lambda q: suren.add(q) if "/api/" in q.url else None)
    for olay in ("requestfinished", "requestfailed"):
        pg.on(olay, lambda q: suren.discard(q))
    def sor(q):
        pg.fill("#paletAra", q); pg.clock.run_for(300)
        sakin = 0
        while sakin < 4:
            pg.wait_for_timeout(30); sakin = 0 if suren else sakin + 1
        pg.wait_for_function("() => !/aranıyor/.test(document.querySelector('#paletSonuc').textContent)")
        return pg.evaluate(OKU)
    pg.evaluate("hizliAraDialog()")
    for q in ("almanca", "almanca dersi", "işletim sistemleri", "BLG 312E kaç kredi", "29999", "13602", "11111", "data structures", "bugün ne var", "bana bir şiir yaz"):
        istek.clear(); r[q] = sor(q); r[q]["istek"] = list(istek)
    r["soz"] = pg.evaluate("['termodinamik kaç kredi', 'ab', 'bu dönem açık mı', 'KIM 101 hocası kim', 'a b c d e f g'].map(paletKatalogSozu)")
    sor("işletim sistemleri"); pg.click(".paletoge >> nth=1"); pg.wait_for_selector("#dersIcerikKutu *")
    r["kart"] = pg.evaluate("document.querySelector('dialog[open]').innerText")
    pg.evaluate("document.querySelector('dialog[open]').close(); hizliAraDialog()")
    sor("almanca"); pg.click(".paletoge >> nth=0"); pg.wait_for_function("() => /CRN 29999/.test(document.querySelector('dialog[open]')?.innerText || '')", timeout=8000)
    r["ekle"] = pg.evaluate("document.querySelector('dialog[open]').innerText")
    pg.evaluate("document.querySelector('dialog[open]').close(); hizliAraDialog()")
    pg.route("**/api/katalog", lambda x: x.abort()); r["kopuk"] = sor("termodinamik")
    # Sitedeki taşıyıcı: motor sayfanın içinde, arama ağa hiç çıkmıyor.
    pg.evaluate("window.__SORULAN = []; window.__ITUCAP_API__ = async (yol, g) => { __SORULAN.push([yol, g.q]); return {katalog: {items: []}, results: []}; }; 0")
    istek.clear(); butun = []; pg.on("request", lambda q: butun.append(q.url)); sor("kantin nerede")
    r["site"] = [pg.evaluate("__SORULAN"), butun]
    b.close()
srv.shutdown()
print(json.dumps(r, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=180)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_listede_olmayan_ders_bulunuyor(r):
    assert r["almanca"]["grup"] == ["Bu dönem açılan dersler"]
    assert r["almanca"]["l"] == ["ALM 101 | German I · 3 kredi · 1 şube"]
    assert r["29999"]["l"][0].startswith("ALM 101 | German I · CRN 29999")
    assert r["hata"] == []


def test_CANLI_acilmayan_ders_ayri_ve_KARTI_var(r):
    s = r["işletim sistemleri"]
    assert s["grup"] == ["Alınamayan dersler", "Bu dönem açılmayan dersler"], "kendi listesindeki önce"
    assert [x.split(" | ")[0] for x in s["l"]] == ["BLG 312E", "BLG 312"], "İngilizce eşi de"
    assert "BLG 312" in r["kart"] and "3 kredi · 5 AKTS" in r["kart"] and "OBS" in r["kart"]
    assert any(x.startswith("BLG 312E |") for x in r["BLG 312E kaç kredi"]["l"])


def test_CANLI_eklemek_icin_sube_seciliyor(r):
    assert "Programa ekle" in r["ekle"] and "CRN 29999" in r["ekle"]


def test_CANLI_konu_cevabinin_altinda_dersler_de_var(r):
    s = r["almanca dersi"]
    assert "konusunu" in s["cevap"] and s["l"][0].startswith("ALM 101")


def test_CANLI_kendi_dersi_once_ve_KENDI_satiriyla(r):
    s = r["data structures"]
    assert s["l"][0].startswith("BLG 223E") and s["l"][0].endswith("programda") and len(s["l"]) == 1


def test_CANLI_YANLIS_CRN_baska_ders_onermiyor(r):
    """13602 yok, 13601 var: "yakın" CRN başka bir ders demek."""
    for q in ("13602", "11111"):
        s = r[q]
        assert s["l"] == [] or not s["yakin"], s
    assert r["11111"]["bos"].startswith("Eşleşen ders")


def test_CANLI_cevabi_olan_SORU_katalogu_yormuyor(r):
    assert r["bugün ne var"]["cevap"] and r["bugün ne var"]["istek"] == []
    assert r["bana bir şiir yaz"]["l"] == []
    assert r["soz"] == ["termodinamik", "", "", "KIM 101", ""]


def test_CANLI_baglanti_yoksa_BULUNAMADI_demiyor(r):
    assert r["kopuk"]["l"] == [] and r["kopuk"]["bos"] and "bulunamadı" not in r["kopuk"]["bos"]


def test_CANLI_SITEDE_arama_icin_ag_istegi_yok(r):
    """Kutunun sözü: "soru cihazınızdan ayrılmaz"."""
    sorulan, ag = r["site"]
    assert sorulan == [["/api/katalog", "kantin"], ["/api/courses", "kantin"]] and ag == []


def test_CANLI_calisma_sayfasi_320_pikselde_tasmiyor(r):
    assert r["tasma"] <= 0


def test_arama_genel_api_uzerinden():
    i = JS.index("async function paletKatalogAra(")
    kod = JS[i:JS.index("\n}", i)]
    assert "fetch(" not in kod and kod.count("await api(") == 3
