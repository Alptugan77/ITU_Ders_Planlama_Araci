"""Faz 313 — yol haritasının varsayılan dönem yükü olağan yük.

Ölçüm (28.12.2026, gerçek katalog): kayıtlı yük yokken harita yönetmelik
sınırıyla (GNO 3,00'da 40 kredi) kuruluyordu. BLG + END ÇAP, 4. yarıyıl:
38 + 38 kredi, 15'er ders. Faz 121 bunu yalnız yazıyordu.
"""
import json
import subprocess
import sys

import pytest
from test_faz82_yol_haritasi_saat import _katalog
from test_faz121_planlama_yuku import _Bos

from itucap import config
from itucap import recommend as REC
from itucap import ui as UI


def test_planlama_yuku():
    f = REC.planlama_yuku
    assert f(0, 40, 22) == (22.0, "olağan yük")
    assert f(0, 18, 22) == (18.0, "mevcut sınır")            # sınır zaten düşük
    assert f(0, 40) == (40.0, "mevcut sınır")                # sınırı öğrenci yazdı
    assert f(18, 40, 22) == (18.0, "kaydedilen planlama yükü")
    assert f(40, 40, 22) == (40.0, "mevcut sınır")           # sınırı kaydeden sınırla planlıyor
    assert (REC.olagan_kredi(False), REC.olagan_kredi(True)) == (22.0, 25.0)


def test_HARITA_olagan_yukle(tmp_path, monkeypatch):
    monkeypatch.setattr(UI, "_aktif_donem", lambda con, s: "202710")
    monkeypatch.setattr(UI.S, "load_picks", lambda *a, **k: {})
    con = _katalog(tmp_path, [(f"AAA 4{i:02d}", 7, 6, None) for i in range(8)])
    ayar = config.Settings(anadal_program="AAA", term="202710")
    h = UI._yol_haritasi(con, _Bos(), 1, ayar, 1, [], {"XXX 100": "BB"}, [], 5, 40, None, None, [], [], olagan=22.0)
    assert h["maxLoad"] == 22 and h["loadLimit"] == 40 and max(t["credits"] for t in h["terms"]) <= 22
    assert h["planLoad"] == {"saved": 0.0, "applied": 22.0, "clamped": False}
    assert any("22 kredi (olağan yük)" in a for a in h["assumptions"])


_CANLI = r'''
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
adres, h = vitrin.ac()
out, hata = {}, []
OKU = "() => ({yuk: DATA.roadmap.maxLoad, sinir: DATA.roadmap.loadLimit, metin: document.querySelector('.yhvarsayim').innerText.replace(/\\s+/g, ' '), dugme: (document.querySelector('#yhYukSinir') || {}).innerText || '', serit: (document.querySelector('.yhseritsenaryo') || {}).innerText || ''})"
with sync_playwright() as p:
    b = p.chromium.launch()
    for dil in ("tr", "en"):
        c = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Europe/Istanbul"); pg = c.new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.clock.set_fixed_time("2026-09-30T09:00:00+03:00")
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        # Vitrin öğrencisinin sınırı 25: GNO 3,00 olan öğrencininki gibi gösteriliyor.
        pg.evaluate("DATA.roadmap.loadLimit = 40; gorunumAc('roadmapSection'); renderRoadmap()"); pg.wait_for_timeout(300)
        out[dil] = pg.evaluate(OKU)
        out[dil + "tasma"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        pg.click("#yhYukSinir"); pg.wait_for_selector(".yhseritsenaryo")
        out[dil + "sonra"] = pg.evaluate(OKU)
        pg.click("#yhSenaryoKapat"); pg.wait_for_selector("#yhYukSinir")
        c.close()
    b.close()
h.shutdown()
print(json.dumps({"out": out, "hata": hata}, ensure_ascii=False))
'''


def test_CANLI_sinirla_hesapla():
    pytest.importorskip("playwright.sync_api")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=300, check=False)
    if r.returncode and "Executable doesn't exist" in r.stderr:
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-2500:]
    d = json.loads(r.stdout.strip().splitlines()[-1])
    o = d["out"]
    assert not d["hata"], d["hata"]
    assert o["tr"]["yuk"] == 25 and "25 kredi alınacağı" in o["tr"]["metin"], o["tr"]
    assert o["tr"]["dugme"] == "Sınırınız olan 40 krediyle hesapla", o["tr"]
    assert o["en"]["dugme"] == "Recalculate with your limit of 40 credits", o["en"]
    assert o["trtasma"] <= 0 and o["entasma"] <= 0
    for dil in ("tr", "en"):
        s = o[dil + "sonra"]
        assert "40" in s["serit"] and not s["dugme"], s      # senaryo: kaydedilmedi, geri dönülebiliyor
