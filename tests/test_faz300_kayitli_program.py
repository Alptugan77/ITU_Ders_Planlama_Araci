"""Faz 300 — Kaydedilen program: ders başına bir satır, satır dersi açıyor."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

ROOT = Path(__file__).resolve().parents[1]
JS = (ROOT / "src/itucap/arayuz/js/04-ozellikler-ve-alternatifler.js").read_text(encoding="utf-8")


def test_kayit_ani_iki_dilde():
    """Ham "2026-12-27 01:49" yazısı ekranda kalmasın; İngilizcesi de çıksın."""
    blok = JS[JS.index("function renderSaved(){"):]
    assert '.replace("T", " ")' not in blok[:blok.index("/* ---------- programı kaydet")]
    kalip = next(b for a, b in ceviri.KALIPLAR if re.search(a, "Kaydedildi: 27 Aralık 2026, 01:49"))
    assert kalip == "Saved: $1$2"


_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
OLC = """() => ({boy: document.documentElement.scrollHeight, tas: document.documentElement.scrollWidth - innerWidth,
  satir: [...document.querySelectorAll('.savedcard')].map(x => Math.round(x.getBoundingClientRect().height)),
  hedef: Math.min(...[...document.querySelectorAll('.savedcard button')].map(x => Math.round(x.getBoundingClientRect().height))),
  ne: document.querySelector('#savedWhen').innerText, ac: document.querySelector('#savedOpen').innerText, ilk: document.querySelector('.savedcard').innerText.replace(/\\s+/g, ' ')})"""
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch(); kok, srv = vitrin.ac(kayitli=True)
    def ac(w):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time("2026-11-10T10:20:00+03:00"); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        pg.evaluate("gorunumAc('savedSection')"); return pg
    pg = ac(390); r["tel"] = pg.evaluate(OLC); r["n"] = pg.evaluate("DATA.savedPicks.picks.length")
    kod = pg.evaluate("document.querySelector('[data-kayitli-ders]').dataset.kayitliDers")
    pg.click("[data-kayitli-ders]"); pg.wait_for_timeout(150); r["pencere"] = [kod, pg.inner_text("#detail h2")]; pg.evaluate("detayKapat()")
    # Programdan çıkarılan ders: düğme "yükle"ye döner, satır yine dersi açar.
    pg.evaluate("k => { sel = sel.filter(x => x.course !== k); render(); gorunumAc('savedSection'); }", kod); r["farkli"] = pg.evaluate(OLC)["ac"]
    pg.click("[data-kayitli-ders]"); pg.wait_for_timeout(150); r["eklePencere"] = pg.inner_text("#detail h2"); pg.evaluate("detayKapat()")
    pg.click("#savedOpen"); pg.wait_for_timeout(150); r["yuklendi"] = pg.evaluate("[currentKey() === savedKey(), document.querySelector('#schedSection').hidden]")
    # Dönem verisinde artık olmayan şube: uyarı satırda.
    pg.evaluate("DATA.savedPicks.picks[0].crn = '99999'; renderSaved(); gorunumAc('savedSection')"); r["yok"] = pg.evaluate(OLC)["ilk"]
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_function("() => DIL === 'en'"); pg.wait_for_timeout(500)
    r["en"] = pg.evaluate(OLC); pg.close()
    pg = ac(1280); r["genis"] = pg.evaluate(OLC)
    # Üst çubuk: yeni giriş düğmesi varken de tek satır, her görünümde.
    r["ust"] = {}
    for tema in pg.evaluate("TASARIMLAR.map(t => t.id)"):
        for w in (1000, 1280, 1366):
            pg.set_viewport_size({"width": w, "height": 844}); pg.evaluate("t => tasarimUygula(t)", tema)
            pg.evaluate("localStorage.setItem('itucap.yenilikGoruldu', '2026-12-26'); renderYenilikler()")
            r["ust"][f"{tema} {w}"] = pg.evaluate("""() => { const k = [...document.querySelectorAll('.basdugme > button')].filter(x => x.checkVisibility()).map(x => x.getBoundingClientRect());
              return [k.length, Math.max(...k.map(x => x.top)) < Math.min(...k.map(x => x.bottom)), Math.round(Math.max(...k.map(x => x.right)) - innerWidth), Math.round(k[0].width), document.documentElement.scrollWidth - innerWidth]; }""")
    pg.close(); srv.shutdown(); b.close()
print("SONUC:" + json.dumps(r, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def s():
    pytest.importorskip("playwright.sync_api")
    c = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=240)
    satir = [x for x in c.stdout.splitlines() if x.startswith("SONUC:")]
    assert satir, c.stderr[-3000:]
    d = json.loads(satir[0][6:])
    assert not d["hata"], d["hata"]
    return d


def test_ders_basina_bir_satir(s):
    assert len(s["tel"]["satir"]) == s["n"] >= 6
    assert max(s["tel"]["satir"]) <= 90, "kart yeniden uzadı (önce 128 px)"
    assert s["tel"]["boy"] < 1700 and s["tel"]["hedef"] >= 44
    assert s["tel"]["tas"] <= 0 and s["genis"]["tas"] <= 0


def test_satir_dersi_aciyor(s):
    kod, baslik = s["pencere"]
    assert kod in baslik and kod in s["eklePencere"]


def test_dugme_duruma_gore(s):
    assert s["tel"]["ac"] == "Programı aç" and s["farkli"] == "Programa yükle"
    assert s["yuklendi"] == [True, False]


def test_tarih_ve_eksik_sube(s):
    assert re.search(r"Kaydedildi: \d+ \S+ \d{4}, \d\d:\d\d", s["tel"]["ne"])
    assert "CRN 99999" in s["yok"] and "bulun" in s["yok"].lower()
    assert re.search(r"Saved: \d+ [A-Z][a-z]+ \d{4}, \d\d:\d\d", s["en"]["ne"]) and "Study" in s["en"]["ilk"]


def test_ust_cubuk_tek_satir(s):
    """1024-1366 px'te "Tema" alt satıra iniyordu; dar ekranda arama kutusu daralsın."""
    assert len(s["ust"]) >= 12
    for ad, (n, tek, sag, arama, tas) in s["ust"].items():
        assert n == 5 and tek and sag <= 0 and arama >= 150 and tas <= 0, (ad, n, tek, sag, arama, tas)


def test_hoca_suzgeci_sayfayi_tasirmaz():
    """Bir şubeye on hoca yazılan bölümde (MET) seçim kutusu 1790 px'e açılıyordu."""
    css = (ROOT / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")
    assert re.search(r"#candHoca\{max-width:\d+px", css)
