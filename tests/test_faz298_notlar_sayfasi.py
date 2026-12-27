"""Faz 298 — Kredi ve not eşikleri sayfası: önce beklenen notlar, kurallar tek satır.

Ölçüm (27.12.2026, 5 Ocak'a kurulu saat, kayıtlı öğrenci): telefonda 4200 px,
beklenen notlar 900 px aşağıda; bitirme koşulu iki ayrı çubukta yazıyordu.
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
GOR = """() => ({boy: document.documentElement.scrollHeight, tas: document.documentElement.scrollWidth - innerWidth,
  not: Math.round(document.querySelector('.nstablo').getBoundingClientRect().top + scrollY),
  sira: [...document.querySelectorAll('#creditSection .notduzen > div > div[id]')].filter(x => x.offsetHeight).map(x => x.id),
  kural: [...document.querySelectorAll('#creditSection .kural')].map(x => [x.dataset.kural, x.open, x.querySelector('summary').innerText.replace(/\\s+/g, ' ').trim()]),
  esik: [...document.querySelectorAll('.gnosatir > summary')].map(x => x.innerText.replace(/\\s+/g, ' ').trim())})"""
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(w):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time("2027-01-05T10:20:00+03:00"); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('creditSection')"); pg.wait_for_timeout(200); return pg
    pg = ac(1280); r["genis"] = pg.evaluate(GOR)
    r["yanyana"] = pg.evaluate("[...document.querySelectorAll('.notduzen > div')].map(x => Math.round(x.getBoundingClientRect().top))"); pg.close()
    pg = ac(390); r["tel"] = pg.evaluate(GOR); r["metin"] = pg.evaluate("document.querySelector('#creditSection').textContent")
    # açılan satır, sayfa yeniden çizilince açık kalıyor; staj günü satırda güncelleniyor
    pg.click('[data-kural="staj"] > summary'); pg.fill("#stajTamamGun", "20"); pg.keyboard.press("Tab"); pg.wait_for_timeout(150)
    r["staj"] = pg.evaluate("[document.querySelector('[data-kural=staj]').open, document.querySelector('[data-kural=staj] .kuraldeger').innerText]")
    pg.click('[data-kural="staj"] > summary'); r["kapali"] = pg.evaluate("(renderCredits(), document.querySelector('[data-kural=staj]').open)")
    # tek düğmeyle ortanca notlar, sonuç hemen altında
    pg.click("#nsOrtancaBtn"); pg.wait_for_timeout(150)
    r["ortanca"] = pg.evaluate("[document.querySelector('.nssonuc').innerText, !!document.querySelector('#nsOrtancaBtn'), document.activeElement.id]")
    # sorun varsa satır kendiliğinden açık
    r["sorun"] = pg.evaluate("""() => { const S = DATA.standing, L = DATA.load; DATA.standing = {...S, gozetim: true, esik: 3, maxKredi: 18}; DATA.load = {...L, conflict: true, declared: 40};
      delete KURAL_ACIK.durum; renderGpa(); renderLoad(); const o = ['durum', 'sinir'].map(k => { const x = document.querySelector(`[data-kural=${k}]`); return [x.open, x.className]; });
      DATA.standing = S; DATA.load = L; renderGpa(); renderLoad(); return o; }""")
    # kalan derslerle de tutmayan eşik açık geliyor
    r["ulasilamaz"] = pg.evaluate("""() => { const g = DATA.gpa, e = g.thresholds; g.thresholds = [...e, {label: 'Deneme', min: 3.99, basis: 'genel', kind: 'mezuniyet', ok: false, verified: true}];
      renderGnoHedef(); renderGpa(); const s = [...document.querySelectorAll('.gnosatir')].find(x => x.innerText.includes('3.99'));
      const k = document.querySelector('[data-kural=esik]'); const o = [s.open, s.innerText.replace(/\\s+/g, ' '), k.open, k.querySelector('.kuraldeger').innerText]; g.thresholds = e; renderGnoHedef(); renderGpa(); return o; }""")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_function("() => DIL === 'en'"); pg.wait_for_timeout(500)
    r["en"] = pg.evaluate(GOR); pg.close(); srv.shutdown(); b.close()
print("S:" + json.dumps(r))
'''


@pytest.fixture(scope="module")
def o():
    pytest.importorskip("playwright.sync_api")
    s = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=240, cwd=ROOT)
    satir = [x for x in s.stdout.splitlines() if x.startswith("S:")]
    if not satir and "Executable doesn't exist" in s.stderr:
        pytest.skip("chromium yok")
    assert satir, s.stdout[-600:] + s.stderr[-900:]
    return json.loads(satir[0][2:])


def test_sayfa_kisa_ve_beklenen_notlar_basta(o):
    assert not o["hata"], o["hata"]
    for k in ("tel", "genis"):
        assert o[k]["tas"] <= 0 and o[k]["not"] < 844, o[k]
        assert o[k]["sira"][:2] == ["gpaBody", "notSenaryoBody"], o[k]["sira"]
    assert o["tel"]["boy"] < 2800 and o["genis"]["boy"] < 1600, (o["tel"]["boy"], o["genis"]["boy"])
    assert o["yanyana"][0] == o["yanyana"][1], "bilgisayarda iki sütun"


def test_kurallar_tek_satir(o):
    k = {a: (acik, metin) for a, acik, metin in o["tel"]["kural"]}
    assert not any(acik for acik, _ in k.values()), k
    assert "25" in k["sinir"][1] and "Akademik durum normal" in k["durum"][1] and "9 / 9 kredi" in k["taban"][1]
    # bitirme koşulu bir kez
    assert sum("Bitirme" in m for _, m in k.values()) == 1 and o["metin"].count("/ 95 kredi") == 1, k
    assert "Plan dersleri" in o["metin"] and "Mevzuat kısıtı" not in o["metin"] and "kurallar.toml" not in o["metin"]
    assert o["staj"] == [True, "20 / 45 iş günü"] and o["kapali"] is False


def test_esikler_tabloda(o):
    e = o["tel"]["esik"]
    assert len(e) >= 3 and any("≥ 1." in x and "≥ 2." in x for x in e), e


def test_ortanca_dugmesi(o):
    metin, dugme, odak = o["ortanca"]
    assert "Dönem ortalaması" in metin and dugme is False and odak == "nsHepsi", o["ortanca"]


def test_sorun_varsa_satir_acik(o):
    assert o["sorun"] == [[True, "kural eksik"], [True, "kural eksik"]], o["sorun"]
    acik, metin, esik, deger = o["ulasilamaz"]
    assert acik and "ulaşılamaz" in metin and "danışman" in metin and esik and deger.startswith("4 / 5"), o["ulasilamaz"]


def test_ingilizce(o):
    assert not [m for _, _, m in o["en"]["kural"] if set("ğışĞİŞ") & set(m)], o["en"]["kural"]
    y = (ROOT / "src/itucap/arayuz/js/08-kilitler-ve-ders-penceresi.js").read_text(encoding="utf-8")
    baslik = y.split("faz: 298, baslik: \"")[1].split("\"")[0]
    assert baslik in ceviri.TAM
    assert o["en"]["tas"] <= 0
