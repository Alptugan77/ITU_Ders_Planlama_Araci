"""Faz 170 — devam takibi.

Kullanıcı (03.12.2026): "can you also add a section for manually keeping
course attendance and what their percentages are".

* Kaydedilen programın (yoksa haftalık programın) her dersi; oturumlar
  akademik takvimden, tatiller düşülerek.
* Oturum: işaretsiz → geldim → gelmedim → yapılmadı; oran yalnız işaretlilerden.
* Sınır İTÜ yönetmeliği: %70 ders, %80 laboratuvar/atölye; ders başına ayar.
* Kayıt yalnız tarayıcıda (`itucap.devam`), dönem ve ders koduyla.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def test_BOLUM_ray_ve_simge():
    assert '<section class="card pad" id="devamSection" hidden>' in K
    assert '["devamSection", "Devam takibi", "BU DÖNEM", "Yoklama", true]' in K
    i = K.index("const RAY_SIMGE = {")
    assert '  devamSection: "M' in K[i:K.index("};", i)]
    # Kılavuzdan da gidilebiliyor.
    assert 'data-git="devamSection"' in K


def test_HESAP_ve_KAYIT():
    assert 'localStorage_set("devam", JSON.stringify(DEVAM_KAYIT))' in K
    assert 'const DEVAM_SIRA = ["", "g", "y", "i"];' in K
    # Hak: ⌊toplam × (1 − sınır)⌋; laboratuvar varsayılanı %80.
    assert "Math.floor(toplam * (100 - esik) / 100 + 1e-9)" in K
    assert "(devamLab(ders) ? 80 : 70)" in K
    # Takvim: tatiller düşülüyor; takvimsiz dönemde 14 haftalık sayaç.
    assert "(tk.tatil || []).some(([a, b]) => iso >= a && iso <= b)" in K
    assert "const DEVAM_HAFTA = 14;" in K
    # Her çizimde ve kayıt değişince güncel.
    assert "renderDevam();             // Faz 170" in K
    assert "renderDevam();                 // Faz 170" in K


def test_CEVIRI_var():
    p = ceviri.paket()
    for tr in ("Devam takibi", "Yoklama", "Geldim", "Gelmedim", "Yapılmadı",
               "Kullanılan devamsızlık hakkı", "İşaretsizleri “geldim” say"):
        assert tr in p["tam"], tr


_CANLI = r'''
import sys, os, json, datetime
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac(kayitli=True)
from playwright.sync_api import sync_playwright
OKU = """() => { const k = document.querySelector('#devamBody .devamkart');
  return {ders: k.dataset.ders, oran: k.querySelector('.devamoran').textContent.trim(),
          durum: k.className, say: k.querySelector('.devamsay').textContent.replace(/\\s+/g, ' ').trim(),
          hak: k.querySelector('.devamhak').textContent.replace(/\\s+/g, ' ').trim(),
          cip: k.querySelectorAll('[data-devam-ot]').length,
          acik: k.querySelectorAll('[data-devam-ot]:not([disabled])').length,
          bugun: document.querySelectorAll('#devamBugun [data-devam-bugun]').length,
          kayit: localStorage.getItem('itucap.devam'),
          tasma: document.documentElement.scrollWidth - innerWidth}; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page(); pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.clock.install(time=datetime.datetime(2026, 11, 4, 10, 0))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("gorunumAc('devamSection', true)"); pg.wait_for_timeout(200)
    print("ILK:" + json.dumps(pg.evaluate(OKU)))
    ot = lambda i: pg.locator("#devamBody .devamkart").first.locator("[data-devam-ot]:not([disabled])").nth(i)
    pg.locator("#devamBody .devamkart summary").first.click()      # Faz 292: tarihler satıra basınca
    ot(0).click()                                  # geldim
    ot(1).click(); ot(1).click()                   # gelmedim
    ot(2).click(); ot(2).click(); ot(2).click()    # yapılmadı
    print("ISARET:" + json.dumps(pg.evaluate(OKU)))
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(800)
    pg.evaluate("gorunumAc('devamSection', true)"); pg.wait_for_timeout(200)
    print("YENI:" + json.dumps(pg.evaluate(OKU)))
    pg.locator("#devamBody .devamkart summary").first.click()
    pg.locator("#devamBody [data-devam-esik]").first.select_option("80")
    print("ESIK:" + json.dumps(pg.evaluate(OKU)))
    pg.click("#ustMenuBtn")                     # Faz 238: telefonda dil "⋯" menüsünde
    pg.click("#dilBtn"); pg.wait_for_timeout(300)
    print("EN:" + json.dumps(pg.evaluate(OKU)))
    print("ENBASLIK:" + json.dumps(pg.evaluate("document.querySelector('#devamSection h2').textContent")))
    c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    ilk, isaret, yeni, esik, en = (json.loads(c[k]) for k in ("ILK", "ISARET", "YENI", "ESIK", "EN"))
    # Başta işaret yok: oran "—", gelecek oturumlar kapalı, telefonda taşma yok.
    assert ilk["oran"] == "—" and 0 < ilk["acik"] < ilk["cip"], ilk
    assert ilk["tasma"] <= 0 and ilk["kayit"] is None
    # 1 geldi, 1 gelmedi, 1 yapılmadı → %50; yapılmayan toplamdan düşüyor.
    assert isaret["oran"] == "%50", isaret
    assert all(x in isaret["say"] for x in ("1 geldi", "1 gelmedi", "1 yapılmadı")), isaret
    toplam = ilk["cip"] - 1
    hak = toplam * 30 // 100
    assert f"1 / {hak}" in isaret["hak"] and f"{toplam} ders" in isaret["hak"], isaret
    kayit = json.loads(isaret["kayit"])["202710"][isaret["ders"]]["d"]
    assert sorted(kayit.values()) == ["g", "i", "y"]
    # Yeniden yükleyince aynı.
    assert yeni["oran"] == "%50" and yeni["hak"] == isaret["hak"]
    # %80 sınırı: hak küçülüyor.
    assert f"1 / {toplam * 20 // 100}" in esik["hak"], esik
    # İngilizce.
    assert en["oran"] == "50%" and "attended" in en["say"] and "Absences used" in en["hak"], en
    assert json.loads(c["ENBASLIK"]) == "Attendance"
