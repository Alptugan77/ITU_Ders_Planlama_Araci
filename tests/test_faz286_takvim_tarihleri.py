"""Faz 286 — akademik takvimin kayıt dışındaki tarihleri.

Takvimde yalnız dersler, finaller ve kayıt vardı. "Mazeret sınavı ne zaman",
"harç ne zaman yatıyor", "yaz okulu ne zaman" sorularının cevabı İTÜ'nün aynı
sayfasında yazıyor, araçta "yok" deniyordu."""
import datetime as dt
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import takvim_kapsami as T

KOK = Path(__file__).resolve().parents[1]
TURLER = {"liste", "mazeret", "bitirme", "ucret", "program", "yaz", "tatil", "not", "toren"}   # son ikisi Faz 287


def test_VERI_resmi_sayfadaki_gibi():
    d = {(t, a): b for a, b, _, t in T.diger_tarihler()}
    assert d["liste", "2026-12-28"] == "2026-12-31"
    assert d["mazeret", "2027-01-18"] == "2027-01-20" and d["mazeret", "2027-05-25"] == "2027-05-27"
    assert d["ucret", "2027-01-21"] == "2027-01-25"
    assert d["yaz", "2027-06-28"] == "2027-06-30"
    ak, _ = T.yukle()
    assert (ak["202730"]["bas"], ak["202730"]["son"]) == ("2027-07-05", "2027-08-13")
    assert ak["202730"]["final"] == ["2027-08-14", "2027-08-21"]


def test_VERI_bicimi():
    for a, b, ad, tur in T.diger_tarihler():
        assert dt.date.fromisoformat(a) <= dt.date.fromisoformat(b), ad
        assert tur in TURLER and ad, ad
    assert T.diger_tarihler(Path("/olmayan.toml")) == []


def test_mazeret_sinavi_finallerden_sonraki_hafta():
    """Yönetmelik madde 24: "yarıyıl sonu sınavlarını izleyen hafta içerisinde"."""
    ak, _ = T.yukle()
    m = {a[:7]: a for a, _, _, t in T.diger_tarihler() if t == "mazeret"}
    assert m["2027-01"] > ak["202710"]["final"][1] and m["2027-05"] > ak["202720"]["final"][1]


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
from playwright.sync_api import sync_playwright
o = {"hata": []}
SOR = "l => l.map(q => { const c = asistanCevapla(q); return c ? [c.bas, ...c.satir].join(' ') : ''; })"
with sync_playwright() as p:
    b = p.chromium.launch()
    for ad, kayitli in (("bos", False), ("dolu", True)):
        adres, h = vitrin.ac(kayitli=kayitli)
        cx = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Europe/Istanbul"); pg = cx.new_page()
        pg.on("pageerror", lambda e: o["hata"].append(str(e)))
        pg.clock.set_fixed_time("2026-12-25T18:00:00+03:00")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        o[ad] = pg.evaluate("(gorunumAc('bugunSection'), [...document.querySelectorAll('.bgyak li')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()))")
        o[ad + "Tum"] = pg.evaluate("bugunYaklasan(SIMDI(), bugunDersleri()).map(x => x.ad)")
        if kayitli:
            o["sor"] = pg.evaluate(SOR, ["yaz okulu ne zaman", "sıradaki tatil ne zaman", "okul ne zaman açılıyor", "dönem ne zaman bitiyor"])
            pg.evaluate("yazPlanDialog()"); o["plan"] = pg.evaluate("$('#detail .kayittakvim').innerText.replace(/\\s+/g, ' ')")
            o["takvim"] = pg.evaluate("[...(tkTakvimOlayHaritasi().get ? tkTakvimOlayHaritasi().get('2027-01-18') : tkTakvimOlayHaritasi()['2027-01-18'])].map(x => x.baslik)")
            # Haziran: dönem bitti, yaz okulu herkesin dönemi gibi görünmüyor
            pg.clock.set_fixed_time("2027-07-12T10:00:00+03:00")
            o["yaz"] = pg.evaluate("[bugunEvreYazi(SIMDI()), surenDonem()]")
            o["yazSor"] = pg.evaluate(SOR, ["okul ne zaman açılıyor", "yaz okulu ne zaman"])
        cx.close(); h.shutdown()
    b.close()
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


def test_YAKLASANLARDA_yalniz_ilgilendirenler(r):
    assert r["hata"] == []
    assert r["dolu"][0] == "28 Ara Finale giremeyecek öğrencilerin listesi ilan edilir 3 gün sonra · 28–31 Aralık", r["dolu"]
    assert "Bahar katkı payı ve öğrenim ücreti ödemesi" in r["bosTum"]
    # Dersi bilinmeyene liste, kimseye mazeret ve bitirme satırı yok.
    assert not any("Finale giremeyecek" in x for x in r["bosTum"])
    assert not any("mazeret" in x or "bitirme" in x for x in r["bosTum"] + r["doluTum"])


def test_SORULAR(r):
    yaz, tatil, okul, bitis = r["sor"]
    assert "5 Temmuz Pazartesi" in yaz and "28–30 Haziran: Yaz okulu kaydı" in yaz and "14–21 Ağustos" in yaz
    assert tatil.startswith("Sıradaki tatil: Yılbaşı tatili, 1 Ocak.")
    assert "1 Şubat" in okul and "31 Aralık" in bitis


def test_YAZ_OKULU_herkesin_donemi_degil(r):
    evre, donem = r["yaz"]
    assert donem == "202710" and "ders haftası" not in evre       # katalog güzde: yaz haftası sayılmıyor
    assert "Temmuz" not in r["yazSor"][0] and "5 Temmuz" in r["yazSor"][1]


def test_TAKVIM_SAYFASINDA_mazeret_ve_bitirme(r):
    assert sorted(r["takvim"]) == ["Güz bitirme projesi sınavı (18–20 Ocak)", "Güz final mazeret sınavları (18–20 Ocak)"]


def test_PLANLAYICIDA_resmi_tarihler(r):
    assert r["plan"].startswith("Resmî tarihler 28 Mayıs Yaz okulu ders programı ilan edilir 28–30 Haziran Yaz okulu kaydı")
