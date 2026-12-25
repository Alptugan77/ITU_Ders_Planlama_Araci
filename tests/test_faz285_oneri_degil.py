"""Faz 285 — dönem içinde aracın önerisi öğrencinin programı gibi durmuyor.

Aralıkta ilk kez gelen kişi, hiç almadığı derslerin "Geldim" düğmesini,
"Şimdi: FIZ 101E" satırını ve finallerini görüyordu."""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()


def test_gecilen_ve_alinan_dersler_ayri_adla():
    """Yan yana iki düğme: "Derslerimi gir" ile "Dersleri girin" ayırt edilmiyordu."""
    assert "Geçtiğiniz dersleri girin" in K and ">Dersleri girin<" not in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
from playwright.sync_api import sync_playwright
adres, h = vitrin.ac()
HAZIR = "() => typeof SETUP !== 'undefined' && !!SETUP"
OKU = """() => {
  const gor = s => { const e = document.querySelector(s); return e && !e.hidden && e.innerHTML ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
  gorunumAc('schedSection'); render(); renderSonraki(); renderBugun(); renderDevam();
  return {siradaki: gor('#daylist .siradaki'), risk: gor('#devamRiskSerit'), final: gor('#finalBody').slice(0, 20), sonraki: gor('#sonraki'),
    kart: gor('.bgsimdi .bgana'), dugme: [...document.querySelectorAll('.bgsimdi button')].map(b => b.textContent),
    devam: gor('#devamBugun'), kartlar: document.querySelectorAll('#devamBody > *').length, bekler: oneriDuruyor()}; }"""
o = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    def ac(gun, hazirla=""):
        cx = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Europe/Istanbul")
        pg = cx.new_page(); pg.on("pageerror", lambda e: o["hata"].append(str(e)))
        pg.clock.set_fixed_time(gun + "T10:00:00+03:00")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function(HAZIR)
        if hazirla: pg.evaluate(hazirla)
        return pg
    pg = ac("2026-12-23"); o["donem"] = pg.evaluate(OKU)
    # Devam sayfasındaki düğme pencereyi açıyor
    pg.evaluate("gorunumAc('devamSection')"); pg.click("#devamSection [data-derslerim]")
    o["pencere"] = pg.evaluate("$('#detail').open && $('#detail h2').textContent"); pg.evaluate("$('#detail').close()")
    # Kapatınca bu dönem geri gelmiyor
    pg.evaluate("gorunumAc('schedSection')"); pg.click("#sonraki [data-kapat]"); o["kapali"] = pg.evaluate(OKU)["sonraki"]
    # Düzenlenen program öğrencinin olabilir: satırlar geri geliyor
    pg.evaluate("sel = sel.slice(1); render()"); o["duzenli"] = pg.evaluate(OKU)
    # Bu listeye daha önce işaret koyan kaydını görüyor
    pg = ac("2026-12-23", """(() => { const p = picks()[0]; devamDersKaydi(p.cand.course, true).d[devamOturumlari(p.sec)[0].k] = 'g'; })()""")
    o["isaretli"] = pg.evaluate(OKU)["kartlar"]
    # Kayıt haftasında öneri asıl iş: hiçbir şey saklanmıyor
    o["kayit"] = ac("2026-10-07").evaluate(OKU)
    # Karşılama kartı
    pg = ac("2026-12-23", "DATA.onboarding = Object.assign({}, DATA.onboarding || {}, {blocking: false, planCount: 1, lessonCount: 1, steps: [{key: 'program', label: 'Bölüm', cta: 'x', detail: 'x', sure: '1', required: true, done: true, action: 'program'}, {key: 'transkript', label: 'Geçilenler', cta: 'Geçtiğiniz dersleri girin', detail: 'x', sure: '1 dakika', required: false, done: false, action: 'plan'}]}); renderHero()")
    o["hero"] = pg.evaluate("[$('#hero h2').textContent, [...document.querySelectorAll('#hero .ghost')].map(x => [x.textContent.trim(), x.classList.contains('primary')])]")
    # Dersler girilince hepsi geri geliyor
    pg = ac("2026-12-23", "(async () => { applyState(await api('/api/picks', {picks: sel}), {koru: true}); })()")
    pg.wait_for_function("() => bugunDersleri().length > 0"); o["kayitli"] = pg.evaluate(OKU)
    b.close()
h.shutdown()
print(json.dumps(o))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=240,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_DONEM_ICINDE_oneri_ogrencinin_dersi_gibi_durmuyor(r):
    d = r["donem"]
    assert r["hata"] == [] and d["bekler"]
    assert d["siradaki"] == d["risk"] == d["final"] == "" and d["kartlar"] == 0, d
    assert d["kart"] == "Bu dönem aldığınız dersleri girin" and d["dugme"] == ["Derslerimi gir"]
    assert d["sonraki"].startswith("Bu program aracın önerisidir.") and "Derslerimi gir" in d["devam"]
    assert r["pencere"] == "Bu dönem aldığınız dersler"


def test_kapatilan_satir_o_donem_geri_gelmiyor(r):
    assert "aracın önerisi" not in r["kapali"]


def test_ISARET_KOYMUS_ya_da_DUZENLEMIS_kisi_bir_sey_kaybetmiyor(r):
    assert r["isaretli"] > 0
    assert not r["duzenli"]["bekler"] and r["duzenli"]["siradaki"] and r["duzenli"]["final"] and r["duzenli"]["kartlar"] > 0


def test_KAYIT_HAFTASINDA_oneri_eskisi_gibi(r):
    k = r["kayit"]
    assert not k["bekler"] and k["siradaki"] and k["final"] and k["kart"] == "Programınızı kaydedin"
    assert k["dugme"] == ["Haftalık programa git", "Derslerimi gir"]


def test_KARSILAMADA_tek_birincil_dugme(r):
    baslik, dugmeler = r["hero"]
    assert baslik == "Bu dönem hangi dersleri alıyorsunuz?"
    assert dugmeler == [["Derslerimi gir", True], ["Geçtiğiniz dersleri girin", False]]


def test_dersler_girilince_hepsi_geri_geliyor(r):
    k = r["kayitli"]
    assert not k["bekler"] and k["siradaki"] and k["final"] and k["kartlar"] > 0 and "aracın önerisi" not in k["sonraki"]
