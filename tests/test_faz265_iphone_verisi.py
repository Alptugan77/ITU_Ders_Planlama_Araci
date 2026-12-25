"""Faz 265 — iPhone'da ana ekran uygulamasının verisi Safari'den ayrı.

Araç "ana ekran simgesi aynı siteyi açar, verileriniz tarayıcıda kalır"
diyordu; iPhone'da doğru değil. Pencere artık önce yedeği kaydettiriyor, boş
açılan uygulama yedekten devam etmeyi gösteriyor, uygulamada dosyalar paylaşım
penceresinden kaydediliyor."""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()
APP = (KOK / "web/app.js").read_text(encoding="utf-8")


def test_INDIRME_baglantisi_tek_yerde():
    """iPhone uygulamasında indirme bağlantısı kullanıcıyı önizlemede bırakıyor."""
    assert K.count(".download = ") == 1 and "function dosyaKaydet(" in K
    assert ".download = " not in APP and "window.dosyaKaydet(blob" in APP


def test_kapatilan_PAYLASIM_yedek_sayilmiyor():
    i = APP.index("window.dosyaKaydet(blob")
    assert APP.index("return null;", i) < APP.index('new CustomEvent("itucap-yedek-indi")', i)


def test_ceviriler():
    t = ceviri.paket()["tam"]
    govde = K[K.index("function iosAnaEkranGovdesi("):K.index("/* — Arama kutusunun veri")]
    for m in re.findall(r"<(?:p|li|span)>([^<$]+)</", govde):
        assert t.get(" ".join(m.split())), m
    for m in re.findall(r'return "([^"]+)"', K[K.index("function veriYeriNotu("):K.index("function yedekDugmesiBagla(")]):
        assert t.get(m), m


SORULAR = {
    "verilerim gitti": "sunucudan geri getirilemez", "notlarım silindi": "sunucudan geri getirilemez",
    "verilerim nerede saklanıyor": "bu tarayıcıda", "verilerimi kim görüyor": "yalnız siz görürsünüz",
    "hesabım var mı": "Hesap açmanız gerekmez", "giriş yapmam lazım mı": "Hesap açmanız gerekmez",
    "yedek nasıl alırım": "Tam yedek", "telefon değiştirdim": "iki yolla", "yeni telefona geçtim": "iki yolla",
    "simge değişmedi": "simge", "ana ekrana nasıl eklerim": "adımları pencerede", "app store'da var mı": "App Store",
    "my data is gone": "sunucudan geri getirilemez", "is there an app": "App Store",
    # başka şeyin sorusu: veri cevabı verilmemeli
    "yedek şubem ne": None, "yedek program": None, "verilen dersler": None, "yeni ders": None, "bilgisayar mühendisliği": None,
    "uygulama dersi ne zaman": None, "program değiştirmek istiyorum": None, "telefon numarası": None,
}

_CANLI = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
YEDEK = """() => { siteMi = () => true; window.__n = 0;
  window.__ITUCAP_YEDEK__ = {indir: async () => { window.__n++; return window.__kapat ? null : 2; }, kalici: async () => null}; }"""
PAYLAS = """window.__p = []; Object.defineProperty(navigator, 'canShare', {value: () => true});
  Object.defineProperty(navigator, 'share', {value: async d => {
    if(window.__hata){ const e = new Error('x'); e.name = window.__hata; throw e; } window.__p.push(d.files[0].name); }});"""
IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []; ip = dict(p.devices["iPhone 13"]); ip.pop("default_browser_type", None)
    def ac(baslangic="", **kw):
        c = b.new_context(**kw); c.add_init_script(baslangic or "0"); pg = c.new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => !!SETUP"); pg.evaluate(YEDEK); return pg
    CIHAZ = "() => [iosCihaz(), iosUygulama(), safariSekmesi()]"
    pg = ac(**ip)                                             # Safari
    r["safari"] = pg.evaluate(CIHAZ)
    pg.evaluate("anaEkranDialog()"); r["safariPencere"] = pg.inner_text("#detailBody")
    pg.click("[data-yedek-al]"); pg.wait_for_function("() => document.querySelector('[data-yedek-durum]').textContent")
    r["kaydedildi"] = [pg.inner_text("[data-yedek-durum]"), pg.evaluate("window.__n")]
    pg.evaluate("setupBar()"); r["kutu"] = pg.text_content(".veriyeri")
    r["bos"] = pg.evaluate("() => { const s = SETUP; SETUP = {...s, anadalProgram: '', transcript: []}; const g = iosAnaEkranGovdesi(); SETUP = s; return g; }")
    pg = ac("Object.defineProperty(navigator, 'standalone', {value: true});" + PAYLAS, **ip)      # ana ekran uygulaması
    r["uygulama"] = pg.evaluate(CIHAZ)
    pg.evaluate("anaEkranDialog()"); r["uygulamaPencere"] = pg.inner_text("#detailBody")
    pg.evaluate("window.__kapat = true"); pg.click("[data-yedek-al]")
    pg.wait_for_function("() => document.querySelector('[data-yedek-durum]').textContent"); r["kapatildi"] = pg.inner_text("[data-yedek-durum]")
    r["paylas"] = pg.evaluate("""async () => { const f = ad => dosyaKaydet(new Blob(['x']), ad);
      const a = await f('a.ics'); window.__hata = 'AbortError'; const b = await f('b.ics'); return [a, b, window.__p]; }""")
    pg.evaluate("document.querySelector('#detail').close(); window.__hata = 'NotAllowedError'")
    with pg.expect_download() as d: r["yedekYol"] = pg.evaluate("dosyaKaydet(new Blob(['x']), 'c.ics')")
    r["inen"] = d.value.suggested_filename
    r["ilk"] = pg.evaluate("""() => { DATA.onboarding = {blocking: true, planCount: 1, lessonCount: 1, steps: [{key: 'program', action: 'program', required: true,
        done: false, label: 'Bölüm', cta: 'Bölümünüzü seçin', sure: '10 saniye', detail: ''}]}; renderHero();
      return [document.querySelectorAll('#heroYedek').length, document.querySelector('.heroyedek.uygulama').textContent]; }""")
    pg = ac("Object.defineProperty(navigator, 'maxTouchPoints', {value: 5});", user_agent=IPAD)
    r["ipad"] = pg.evaluate(CIHAZ)
    pg = ac(user_agent=IPAD); r["mac"] = pg.evaluate(CIHAZ)
    pg = ac(); r["chrome"] = pg.evaluate(CIHAZ)
    pg.evaluate("anaEkranDialog()"); r["chromePencere"] = pg.inner_text("#detailBody")
    r["soru"] = {q: pg.evaluate("q => { const c = asistanCevapla(q); return c && [c.bas, VERI_SORULARI.some(([re, f]) => re.test(` ${hosgorKatla(q)} `) && f(` ${hosgorKatla(q)} `))]; }", q) for q in json.loads(os.environ["SORULAR"])}
    r["hata"] = hata; b.close()
h.shutdown()
print(json.dumps(r))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=180,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools"),
                              "SORULAR": json.dumps(list(SORULAR))})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_cihaz(r):
    assert r["hata"] == []
    assert r["safari"] == [True, False, True] and r["uygulama"] == [True, True, False]
    assert r["ipad"][0] is True and r["mac"] == [False, False, True] and r["chrome"] == [False, False, False]


def test_CANLI_pencere_once_YEDEK_sonra_ekle(r):
    s = r["safariPencere"]
    assert s.index("Yedeği kaydet") < s.index("Ana Ekrana Ekle") < s.index("Yedekten devam et")
    assert "Safari’den ayrı" in s and "aynı siteyi açar" not in s and "kısayolları" not in s
    assert "✓ Yedek kaydedildi" in r["kaydedildi"][0] and r["kaydedildi"][1] == 1
    assert "7 gün" in r["kutu"]
    assert "Yedeği kaydet" not in r["bos"] and "bilgilerinizi orada girin" in r["bos"]
    u = r["uygulamaPencere"]
    assert u.index("veriler de silinebilir") < u.index("Yedeği kaydet") < u.index("ana ekrandan silin")
    assert r["kapatildi"] == "Yedek kaydedilmedi."
    assert "aynı siteyi açar" in r["chromePencere"]                 # Android/masaüstü: depo ortak


def test_CANLI_uygulamada_dosya_PAYLASIM_penceresinden(r):
    assert r["paylas"] == [True, False, ["a.ics"]]
    assert r["yedekYol"] is True and r["inen"] == "c.ics"            # paylaşım açılamazsa indirme


def test_CANLI_bos_uygulama_yedekten_devam_ettiriyor(r):
    assert r["ilk"][0] == 1 and "Safari’de kullandıysanız" in r["ilk"][1]


def test_CANLI_sorular(r):
    yanlis = {q: r["soru"][q] for q, b in SORULAR.items()
              if (b is None and r["soru"][q] and r["soru"][q][1]) or (b and b not in (r["soru"][q] or [""])[0])}
    assert not yanlis, yanlis
