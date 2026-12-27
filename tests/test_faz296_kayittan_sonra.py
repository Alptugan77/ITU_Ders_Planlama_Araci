"""Faz 296 — Program sayfası kayıttan sonra ve finallerde.

Ölçüm (27.12.2026, 390 px, kayıtlı öğrenci, 5 Ocak): sayfa 3455 px'ti; bitmiş
haftalık dersler üstte, sınavlar 2900 px aşağıda ve katlıydı. Aralıkta bile
"Öneri 1/2/3" ve doluluk duruyordu.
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
GOR = """() => { const g = s => { const e = document.querySelector(s); return !!e && e.checkVisibility(); };
  return {mod: PRG_MOD, baslik: document.querySelector('#schedSection h2').innerText, boy: document.documentElement.scrollHeight,
    tas: document.documentElement.scrollWidth - innerWidth, sekme: g('#tabs'), kip: g('#modes'), kayitGunu: g('#crnBtn'), takvim: g('#icsBtn'), oneri: g('#oneriGoster'),
    hafta: g('#daylist') || g('#grid'), ilk: document.querySelector('.prgorta').firstElementChild.id, ust: Math.round(document.querySelector('#finalBody').getBoundingClientRect().top + scrollY),
    satir: [...document.querySelectorAll('#finalBody > .finalkatla > .finalliste > li')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()),
    meta: document.querySelector('.finalmeta').innerText, yer: document.querySelectorAll(':is(#daylist, #grid) .yerdurum:not(.gecis)').length,
    ozet: document.querySelector('#schedSummary').innerText}; }"""
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(z, w=390):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time(z); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('schedSection')"); return pg
    for w in (390, 1280):
        for ad, z in (("kayit", "2026-10-01T10:20:00+03:00"), ("ders", "2026-11-10T10:20:00+03:00"), ("final", "2027-01-05T10:20:00+03:00"), ("son", "2027-01-16T10:00:00+03:00")):
            pg = ac(z, w); r[f"{ad}{w}"] = pg.evaluate(GOR); pg.close()
    # finallerde haftalık program düğmenin ardında; odak düğmede kalıyor
    pg = ac("2027-01-05T10:20:00+03:00")
    pg.click("#haftaAc"); r["acik"] = [pg.evaluate(GOR)["hafta"], pg.get_attribute("#haftaAc", "aria-expanded"), pg.evaluate("document.activeElement.id")]
    pg.click("#haftaAc"); r["kapali"] = pg.evaluate(GOR)["hafta"]
    pg.click(".finalbiten summary"); r["biten"] = pg.inner_text(".finalbiten")
    # öneriler geri geliyor, "Kaydedilen programa dön" sayfayı geri getiriyor
    pg.click("#oneriGoster"); r["oneri"] = [pg.evaluate(GOR), pg.inner_text("#oneriGoster")]
    pg.click("#oneriGoster"); r["geri"] = pg.evaluate("[PRG_MOD, currentKey() === savedKey()]")
    # yer adı katalogdaki binaysa haritada
    r["harita"] = pg.evaluate("""() => { DATA.buildings.INB = "İnşaat Binası"; renderFinaller();
      return [...document.querySelectorAll('#finalBody .haritalink')].map(x => decodeURIComponent(x.href)); }""")
    r["yer"] = pg.evaluate("['Ayazağa/A Binası-1 · Ayazağa/A Binası-2 · Ayazağa/B Binası-3', 'Maçka/Konferans', ''].map(sinavYeriYazi)")
    # yeni dönemin kataloğu geldi: sınavlar yine üstte, planlama yerinde
    r["gecis"] = pg.evaluate("""g => { DATA.oncekiKayit = {term: '202710', label: '2026-2027 Güz', picks: picks().map(x => ({course: x.cand.course, name: x.cand.name, crn: x.sec.crn, finals: x.sec.finals}))};
      DATA.term = '202720'; DATA.savedPicks = {picks: []}; FINAL_ACIK = null; render(); return eval('(' + g + ')()'); }""", GOR)
    pg.close()
    # telefonda sıradaki ders günü açık, ötekiler tek satır
    pg = ac("2026-11-10T10:20:00+03:00")
    G = "[...document.querySelectorAll('#daylist section')].map(s => [s.querySelector('h3').innerText.replace(/\\s+/g, ' ').trim(), [...s.querySelectorAll('.row')].filter(x => x.checkVisibility()).length])"
    r["gunler"] = pg.evaluate(G); pg.click("#gun3 [data-gunac]"); pg.evaluate("render()"); r["gunler2"] = pg.evaluate(G)
    pg.click("#daylist .gunatla [data-gun='4']"); r["atla"] = pg.evaluate("!document.querySelector('#gun4').classList.contains('kapali')"); pg.close()
    # aday listesindeki havuz düğmeleri uzun adlarla da ekranda kalıyor
    pg = ac("2026-10-01T10:20:00+03:00", 1280)
    r["havuz"] = pg.evaluate("""() => { gorunumAc('candSection'); M().candidates.forEach((c, i) => c.pool = `${i % 9 + 1}.yy Limited Elective Course Pool(ITB)`); renderCandFilters();
      return [document.querySelectorAll('#candPool button').length, document.documentElement.scrollWidth - innerWidth]; }""")
    pg.close()
    pg = ac("2027-01-05T10:20:00+03:00", 1280); pg.click("#dilBtn"); pg.wait_for_timeout(300); r["en"] = pg.inner_text("#schedSection")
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


@pytest.mark.parametrize("w", [390, 1280])
def test_CANLI_kayitta_sayfa_eskisi_gibi(r, w):
    x = r[f"kayit{w}"]
    assert r["hata"] == []
    assert x["mod"] == "" and x["baslik"] == "Haftalık program"
    assert x["sekme"] and x["kip"] and x["kayitGunu"] and x["hafta"] and not x["oneri"]
    assert x["yer"] > 0 and "öneri puanı" in x["ozet"] and x["ilk"] != "finalBody"


@pytest.mark.parametrize("w", [390, 1280])
def test_CANLI_ders_eklemeden_sonra_oneriler_cekiliyor(r, w):
    x = r[f"ders{w}"]
    assert x["mod"] == "ders" and x["baslik"] == "Haftalık program" and x["hafta"]
    assert not (x["sekme"] or x["kip"] or x["kayitGunu"]) and x["takvim"] and x["oneri"]
    assert x["yer"] == 0 and "öneri puanı" not in x["ozet"] and "hafifletmek" not in x["ozet"] and "gün kampüste" in x["ozet"]


@pytest.mark.parametrize("w", [390, 1280])
def test_CANLI_finallerde_once_sinavlar(r, w):
    x = r[f"final{w}"]
    assert x["mod"] == "final" and x["baslik"] == "Final programı"
    assert x["ilk"] == "finalBody" and x["ust"] < 300 and not x["hafta"] and x["tas"] <= 0
    assert x["meta"] == "6 sınav kaldı · sıradaki yarın"
    assert "GEO 321E" in x["satir"][0] and "yarın" in x["satir"][0] and x["satir"][1] == "1 boş gün"
    assert not any("GEO 315E" in s for s in x["satir"]), "biten sınav katlı"
    s = r[f"son{w}"]
    assert s["satir"] == [] and "hepsi bitti" in s["meta"]


def test_CANLI_boy(r):
    assert r["final390"]["boy"] < 2100 and r["ders390"]["boy"] < 2600, (r["final390"]["boy"], r["ders390"]["boy"])


def test_CANLI_haftalik_program_dugmenin_ardinda(r):
    assert r["acik"] == [True, "true", "haftaAc"] and r["kapali"] is False
    assert "Biten 1 sınav" in r["biten"] and "GEO 315E" in r["biten"]


def test_CANLI_oneriler_silinmedi(r):
    x, yazi = r["oneri"]
    assert x["mod"] == "" and x["sekme"] and x["kip"] and x["kayitGunu"] and yazi == "Kaydedilen programa dön"
    assert r["geri"] == ["final", True]


def test_CANLI_sinav_yeri(r):
    assert r["harita"] and all("İnşaat" in x for x in r["harita"])
    assert r["yer"] == ["Ayazağa/A Binası-1, 2 · Ayazağa/B Binası-3", "Maçka/Konferans", ""]


def test_CANLI_yeni_donem_katalogu_gelince_de_sinavlar_ustte(r):
    x = r["gecis"]
    assert x["mod"] == "" and x["ilk"] == "finalBody" and "kaldı" in x["meta"] and x["sekme"]


def test_CANLI_telefonda_siradaki_gun_acik(r):
    g = dict((k.split()[0], (k, n)) for k, n in r["gunler"])
    assert g["Sal"][1] == 1 and "bugün" in g["Sal"][0]
    assert g["Pzt"][1] == g["Çar"][1] == g["Per"][1] == 0 and "3 ders · 08:30–14:29" in g["Çar"][0]
    assert dict((k.split()[0], n) for k, n in r["gunler2"])["Çar"] == 3, "elle açılan gün yeniden çizimde açık kalıyor"
    assert r["atla"] is True


def test_CANLI_uzun_havuz_adlari_tasmiyor(r):
    assert r["havuz"][0] >= 9 and r["havuz"][1] <= 0


def test_CANLI_ingilizce(r):
    for s in ("Exam schedule", "6 exams left", "next one", "1 free day", "Finished exams (1)", "Weekly class schedule", "Show suggestions"):
        assert s in r["en"], s


def test_yenilik_cevrili():
    js = (ROOT / "src/itucap/arayuz/js/08-kilitler-ve-ders-penceresi.js").read_text(encoding="utf-8")
    blok = js[js.index("faz: 296"):].split("ac:")[0]
    for alan in ("baslik", "metin"):
        assert blok.split(f'{alan}: "')[1].split('"')[0] in ceviri.TAM
