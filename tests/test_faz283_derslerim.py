"""Faz 283 — "Bu dönem aldığınız dersler": kayıtlı ders kaybolmuyor, tek pencereden giriliyor.

Kaydedilen şube yalnız öneri havuzunda aranıyordu; motorun önermediği ders
kaydedilir kaydedilmez programdan düşüyor, yerine öneri geliyordu. Zaten derse
giden öğrencinin derslerini girebileceği tek yer de "Diğer işlemler"deki CRN
kutusuydu."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import server as SRV
from itucap import takvim_kapsami as TAKVIM
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()


# ------------------------------------------------------------------ motor
def _data(picks, alts=(), havuz=(("GEO 303E", "13524"),)):
    return {"savedPicks": {"picks": [{"course": c, "crn": n} for c, n in picks]},
            "alternatives": [{"name": "B", "picks": [{"course": c, "crn": n} for c, n in a]} for a in alts],
            "modes": [{"candidates": [{"course": c, "sections": [{"crn": n}]} for c, n in havuz]}]}


class _Sahte(SRV.State):
    def __init__(self):
        self.sorulan = []

    def resolve_crns(self, crns):
        self.sorulan.append(list(crns))
        ad = {"12486": "BLG 212E", "22222": "ITB 220"}
        return {"found": [{"course": ad[c], "crn": c} for c in crns if c in ad], "missing": [c for c in crns if c not in ad]}


def test_HAVUZDA_olmayan_kayitli_sube_veriliyor():
    st = _Sahte()
    r = st.kayitli_subeler(_data([("GEO 303E", "13524"), ("BLG 212E", "12486")], alts=[[("ITB 220", "22222")]]))
    assert [x["crn"] for x in r] == ["12486", "22222"]


def test_BASKA_KIPTE_olan_ders_havuz_disi_sayilmiyor():
    """Faz 49 onu "bu kipte yok" notuyla gösteriyor; her kipe katmak notu siliyordu."""
    st, d = _Sahte(), _data([("BLG 212E", "12486")])
    d["modes"].append({"candidates": [{"course": "BLG 212E", "sections": [{"crn": "12486"}]}]})
    assert st.kayitli_subeler(d) == []


def test_havuzdaki_ders_icin_sorgu_yok():
    st = _Sahte()
    assert st.kayitli_subeler(_data([("GEO 303E", "13524")])) == [] and st.sorulan == []


def test_CRN_baska_derse_gectiyse_eklenmiyor():
    """CRN'ler dönemden döneme yeniden kullanılıyor; denetim onu ayrıca söylüyor."""
    assert _Sahte().kayitli_subeler(_data([("MAT 271E", "12486")])) == []


# ------------------------------------------------------------------ metin
def _node(js):
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)


def _islev(ad):
    return re.search(rf"^(?:async )?function {ad}\(.*?^\}}", K, re.S | re.M).group(0)


@pytest.mark.parametrize("metin, crn, kod", [
    ("12486 13524,12550", ["12486", "13524", "12550"], []),
    ("mat 103e", [], ["MAT 103E"]), ("Mat103E", [], ["MAT 103E"]),
    ("BLG 311E\t21345\tFormal Languages\tEEB 5102\nİTB 220\t10007\tPsikoloji", ["21345", "10007"], ["BLG 311E", "EEB 5102", "ITB 220"]),
    ("BIL 4901E ve fiz 101el", [], ["BIL 4901E", "FIZ 101EL"]),
    ("150190012 numaralı öğrenci", [], []),                       # öğrenci numarası CRN değil
    ("olasılık", [], [])])
def test_YAPISTIRILAN_metin(metin, crn, kod):
    r = _node(_islev("dersMetniCoz") + f"\nconsole.log(JSON.stringify(dersMetniCoz({json.dumps(metin)})))")
    assert r == {"crn": crn, "kod": kod}


@pytest.mark.parametrize("gun, bitti", [("2026-09-20", False), ("2026-10-05", False), ("2026-10-09", False),
                                        ("2026-10-10", True), ("2026-12-25", True), ("2027-01-17", True), ("2027-01-18", False)])
def test_ALINAN_DERSLERIN_zamani(gun, bitti):
    """Ekle-bırak bitince Bugün "programa git" değil "Derslerimi gir" diyor."""
    ak, kayit = TAKVIM.yukle()
    sabit = f"const AKADEMIK_TAKVIM = {json.dumps(ak)}, KAYIT_TAKVIMI = {json.dumps(kayit)};\n"
    js = (sabit + "const DATA = {term: '202710'}, SIMDI = () => null, gunKodu = d => d;\n" + _islev("kayitKapandi") + "\n" + _islev("donemKaydiBitti")
          + f"\nconsole.log(JSON.stringify([donemKaydiBitti({{tarih: '{gun}'}}), (DATA.term = '209910', donemKaydiBitti({{tarih: '{gun}'}}))]))")
    assert _node(js) == [bitti, False]


# ------------------------------------------------------------------ sayfa
def test_her_giris_ayni_pencereyi_aciyor():
    assert "yukle.onclick = derslerimDialog" in K and 'ac: () => derslerimDialog()' in K
    assert "crnLoadDialog" not in K, "eski CRN kutusu kalmış"
    assert '"#savedDuzenle").addEventListener("click", derslerimDialog)' in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
from playwright.sync_api import sync_playwright
adres, h = vitrin.ac(ogrenci="yeni")
YAPISTIR = """m => { const d = new DataTransfer(); d.setData('text', m);
  $('#drsAra').dispatchEvent(new ClipboardEvent('paste', {clipboardData: d, bubbles: true, cancelable: true})); }"""
HAZIR = "() => typeof SETUP !== 'undefined' && !!SETUP"
o = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    cx = b.new_context(viewport={"width": 360, "height": 740}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul")
    pg = cx.new_page()
    pg.on("pageerror", lambda e: o["hata"].append(str(e)))
    pg.clock.set_fixed_time("2026-12-21T09:00:00+03:00")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_function(HAZIR)
    o["havuz"] = pg.evaluate("[...new Set(MODES.flatMap(m => m.candidates.map(c => c.course)))]")
    pg.evaluate("gorunumAc('bugunSection')")
    o["dugmeler"] = pg.evaluate("[...document.querySelectorAll('.bgsimdi.bos button')].map(x => x.textContent)")
    pg.click(".bgsimdi.bos [data-derslerim]")
    # 1. ara, şube seç
    pg.fill("#drsAra", "blg 2"); pg.click("[data-drs-kod='BLG 222E']")
    pg.wait_for_selector(".drssube input")
    o["odak"] = pg.evaluate("document.activeElement.name")
    pg.click("#drsKaydet"); o["eksik"] = pg.evaluate("$('#drsDurum').textContent")
    o["subeler"] = pg.evaluate("DERSLERIM[0].sube.map(s => s.crn)")
    pg.check(".drssube label:nth-of-type(2) input")
    # 2. OBS listesi yapıştır: CRN'li, bir derslik ve bir ölü CRN ile
    crn = pg.evaluate("""async () => { const o = {}; for(const k of ['BLG 311E', 'GEO 401E'])
        o[k] = (await api('/api/ders', {course: k})).crn.found[0].crn; return o; }""")
    pg.evaluate(YAPISTIR, "".join(f"{k}\t{v}\tEEB 5102\n" for k, v in crn.items()) + "99999")
    pg.wait_for_function("() => /eklendi/.test($('#drsDurum').textContent)")
    o["durum"] = pg.evaluate("$('#drsDurum').textContent"); o["ozet"] = pg.evaluate("$('#drsOzet').textContent")
    o["tasma"] = pg.evaluate("[$('#detail').scrollWidth - $('#detail').clientWidth, $('#drsKaydet').getBoundingClientRect().bottom - innerHeight]")
    o["istenen"] = pg.evaluate("DERSLERIM.map(d => d.course + ' ' + d.crn)")
    pg.click("#drsKaydet"); pg.wait_for_function("() => !$('#detail').open")
    CIZ = "picks().map(p => p.cand.course + ' ' + p.sec.crn)"
    o["kayit"] = pg.evaluate(CIZ); o["bugun"] = pg.evaluate("!$('#bugunSection').hidden && bugunDersleri().length")
    # 3. havuzda olmayan ders alternatifte de duruyor; yeniden açınca hiçbiri düşmüyor
    pg.evaluate("""async crn => { await api('/api/alternatif', {name: 'B', picks: [{course: 'GEO 401E', crn}]}); }""", crn["GEO 401E"])
    pg.reload(wait_until="networkidle"); pg.wait_for_function(HAZIR)
    o["yenile"] = pg.evaluate(CIZ); o["devam"] = pg.evaluate("devamDersleri().kaynak")
    o["alt"] = pg.evaluate("!!findSection('GEO 401E', DATA.alternatives[0].picks[0].crn)")
    # 4. düzenle: şubeyi değiştir, birini çıkar
    pg.evaluate("derslerimDialog()"); pg.wait_for_function("() => DERSLERIM.length === 3")
    pg.click("[data-drs-ac='0']"); pg.wait_for_selector(".drssube input:checked"); pg.check(".drssube label:nth-of-type(1) input")
    pg.click("[data-drs-sil='2']")
    pg.fill("#drsAra", crn["BLG 311E"]); pg.wait_for_function("() => /zaten/.test($('#drsDurum').textContent)")
    pg.click("#drsKaydet"); pg.wait_for_function("() => !$('#detail').open")
    o["duzenle"] = pg.evaluate(CIZ)
    b.close()
h.shutdown()
print(json.dumps(o))
'''


def test_CANLI_gir_kaydet_yenile_duzenle():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=180,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert not {"BLG 222E", "BLG 311E", "GEO 401E"} & set(r["havuz"]), "örnek artık havuzda: başka ders seçin"
    assert r["dugmeler"] == ["Derslerimi gir"]
    assert r["odak"] == "drs0" and r["eksik"] == "BLG 222E için şubenizi seçin."
    assert r["durum"] == "2 ders eklendi. Bu dönem açılanlar arasında yok: 99999", "derslik kodu ders sanıldı"
    assert r["ozet"].startswith("3 ders, ")
    assert r["tasma"][0] <= 0 and r["tasma"][1] <= 0, "Kaydet telefonda görünmüyor"
    assert r["istenen"][0] == "BLG 222E " + r["subeler"][1]
    assert r["kayit"] == r["yenile"] == r["istenen"] and r["bugun"] == 3 and r["devam"] == "kayitli" and r["alt"]
    assert r["duzenle"] == ["BLG 222E " + r["subeler"][0], r["istenen"][1]]
