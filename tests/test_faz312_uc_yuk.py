"""Faz 312 — öneriler üç ayrı yükte: olağan, hafif, yoğun.

Ölçüm (28.12.2026, 6 bölüm × 4 yarıyıl, GNO 3,00): üç önerinin üçü de
yönetmelik sınırına (40 kredi) kadar dolduruluyordu: 9–16 ders, 40–67 AKTS,
birbirinin neredeyse aynısı.
"""
import json
import subprocess
import sys

import pytest
from test_faz177_sekiz_yeni_ozellik import _blok, _node
from test_recommend import _meeting, _section

from itucap import recommend as REC
from itucap import ui as UI


def _aday(n: int, kredi: float = 3.0, akts: float = 5.0) -> REC.Candidate:
    """n. ders: haftanın n. boş saatinde, kimseyle çakışmaz."""
    kod = f"AAA {100 + n}"
    gun, saat = 1 + n % 5, 510 + (n // 5) * 120
    return REC.Candidate(kod, "", "ANADAL", akts, kredi, 0, 0, False, True,
                         [_section(str(10000 + n), kod, [_meeting(gun, saat, saat + 110)])],
                         slot_id=n + 1, slot_ids=(n + 1,), plan_id=1)


ADAYLAR = [_aday(n) for n in range(20)]                # 20 ders, 60 kredi, 100 AKTS


def _ozet(cikti):
    return [(ad, s.load) for ad, s in cikti]


def test_uc_yuk_birbirinden_ayri():
    r = REC.yuk_programlari(ADAYLAR, 40)
    assert [ad for ad, _ in r] == ["olagan", "hafif", "yogun"]
    olagan, hafif, yogun = (s for _, s in r)
    assert hafif.load < olagan.load < yogun.load <= 40
    assert olagan.load <= 22 and olagan.ects <= 36 and hafif.load <= 15 and hafif.ects <= 25
    assert yogun.load >= 36
    assert len({frozenset(s.courses()) for _, s in r}) == 3


def test_yogun_yoksa_yeri_dolar():
    """Sınırı 22 olan öğrencide yoğun yok; aynı ders kümesi iki kez gelmiyor."""
    r = REC.yuk_programlari(ADAYLAR, 22)
    assert [ad for ad, _ in r][:2] == ["olagan", "hafif"] and "yogun" not in dict(r)
    assert len({frozenset(s.courses()) for _, s in r}) == len(r)
    assert all(s.load <= 22 for _, s in r)
    assert _ozet(REC.yuk_programlari(ADAYLAR[:1], 40)) == [("olagan", 3.0)]     # tek ders, tek öneri
    assert REC.yuk_programlari([], 40) == []


def test_planlanan_yuk_olaganin_yerine_geciyor():
    r = dict(REC.yuk_programlari(ADAYLAR, 40, planlanan=30))
    assert list(r) == ["plan", "hafif", "yogun"] and 27 <= r["plan"].load <= 30


def test_iki_programda_olagan_daha_genis():
    r = dict(REC.yuk_programlari(ADAYLAR, 40, iki_program=True))
    assert 22 < r["olagan"].load <= 25 and 15 < r["hafif"].load <= 18


def test_alt_sinir_icin_akts_payi():
    """AKTS sınırı yüzünden 13 kredinin altında kalan hafif program bir ders daha alabiliyor."""
    agir = [_aday(n, 3.0, 6.0) for n in range(20)]
    assert dict(REC.yuk_programlari(agir, 40))["hafif"].load == 12
    assert dict(REC.yuk_programlari(agir, 40, alt_sinir=13))["hafif"].load == 15


def test_sabit_ders_hicbir_yukte_dusmuyor():
    """Kilitlenen ders AKTS sınırına takılmaz."""
    kilit = {ADAYLAR[19].course: ADAYLAR[19].sections[0].crn}
    for _, s in REC.yuk_programlari(ADAYLAR, 40, locked=kilit):
        assert ADAYLAR[19].course in s.courses()


def test_sekme_adlari():
    mod = _blok("const YUK_ADI = ", "function oneriAdi(")
    r = _node(mod + """
let S = []; const M = () => ({schedules: S});
const ad = l => { S = l.map(yuk => ({yuk})); return S.map((_, i) => oneriAdi(i)); };
console.log(JSON.stringify([ad(["olagan", "hafif", "yogun"]), ad(["olagan", "hafif", "olagan"]), ad(["plan", "yogun"]), ad(["", "", ""]), ad([undefined])]));""")
    assert r == [["Olağan", "Hafif", "Yoğun"], ["Olağan", "Hafif", "Olağan 2"], ["Planlanan", "Yoğun"],
                 ["Öneri 1", "Öneri 2", "Öneri 3"], ["Öneri 1"]]


def test_yapi():
    kaynak = UI.__loader__.get_source("itucap.ui")
    assert 'if limit_source == "yönetmelik":' in kaynak          # elle yazılan sınır eskisi gibi
    assert "Öneriler üç yüktedir" in UI._TEMPLATE


_CANLI = r'''
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
adres, h = vitrin.ac()
out, hata = {}, []
SEKME = "[...document.querySelectorAll('#tabs [data-i]')].map(x => [x.textContent.replace(/\\s+/g, ' ').trim(), x.title])"
SOR = "q => { const c = asistanCevapla(q); return c && [c.bas, c.git && c.git.ad]; }"
with sync_playwright() as p:
    b = p.chromium.launch()
    for dil in ("tr", "en"):
        c = b.new_context(viewport={"width": 1280, "height": 900}, timezone_id="Europe/Istanbul"); pg = c.new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.clock.set_fixed_time("2026-09-14T09:00:00+03:00")
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        pg.evaluate("gorunumAc('schedSection')"); pg.wait_for_timeout(300)
        out[dil] = pg.evaluate(SEKME)
        out[dil + "yuk"] = pg.evaluate("M().schedules.map(s => [s.yuk, s.credits])")
        out[dil + "sor"] = pg.evaluate(SOR, "daha hafif bir program" if dil == "tr" else "a lighter schedule")
        i = pg.evaluate("M().schedules.findIndex(s => s.yuk === 'hafif')")
        pg.locator("#tabs [data-i]").nth(i).click(); pg.wait_for_timeout(200)
        out[dil + "hafif"] = pg.evaluate("[totals().credits]") + [i]
        c.close()
    b.close()
h.shutdown()
print(json.dumps({"out": out, "hata": hata}, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def canli():
    pytest.importorskip("playwright.sync_api")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=300, check=False)
    if r.returncode and "Executable doesn't exist" in r.stderr:
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-2500:]
    d = json.loads(r.stdout.strip().splitlines()[-1])
    assert not d["hata"], d["hata"]
    return d["out"]


def test_CANLI_sekmeler(canli):
    ad = {"olagan": ("Olağan", "Normal"), "hafif": ("Hafif", "Light"), "yogun": ("Yoğun", "Heavy")}
    for i, dil in enumerate(("tr", "en")):
        yuk = dict(reversed(canli[dil + "yuk"]))
        assert yuk["hafif"] < yuk["olagan"] <= 25, yuk
        assert len(canli[dil]) == len(canli[dil + "yuk"]) >= 2
        for (metin, baslik), (y, kredi) in zip(canli[dil], canli[dil + "yuk"], strict=True):
            assert metin.startswith(ad[y][i]), (metin, y)
            assert not (y == "hafif" and ("bekleme" in metin or "waiting" in metin)), metin
            assert f"{kredi:g} " + ("kredi", "credits")[i] in baslik, baslik
            assert ("yük" if dil == "tr" else "load") in baslik and not (dil == "en" and "yük" in baslik), baslik
    assert canli["trhafif"][0] == dict(canli["tryuk"])["hafif"]


def test_CANLI_soru(canli):
    assert canli["trsor"][1] == "Göster: Hafif", canli["trsor"]
    assert canli["ensor"][1] == "Show: Light", canli["ensor"]
