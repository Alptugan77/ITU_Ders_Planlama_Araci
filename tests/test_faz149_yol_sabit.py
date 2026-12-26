"""Faz 149 — yol haritasında dersi elle bir döneme sabitleme (denetim I3)."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "src"))

from itucap import config, yolharitasi as YH  # noqa: E402


def test_SABIT_temizle_ve_siralar():
    assert config.sabit_temizle(["geo 401e@202720", "GEO 401E@202810", "BLG 4901E@202720",
                                 "x@1", "BLG 335E@202730", 5]) == [
        "BLG 4901E@202720", "GEO 401E@202810"]
    assert config.sabit_temizle("GEO 401E@202720") == []
    assert len(config.sabit_temizle([f"GEO {100 + i}E@202720" for i in range(30)])) == 20
    # Kod → sıra: geçmişte kalan ve ufkun dışındaki düşer.
    assert YH.sabit_siralari("202710", ["GEO 401E@202720", "GEO 402E@202810",
                                        "GEO 403E@202620", "GEO 404E@203510"]) == {
        "GEO 401E": 1, "GEO 402E": 2}
    assert YH.sabit_siralari("", ["GEO 401E@202720"]) == {}


def test_AYAR_gidis_donus(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    (tmp_path / "config").mkdir()
    config.update_settings({"yol_sabit": ["GEO 401E@202720", "bozuk"]})
    assert config.Settings.load().yol_sabit == ["GEO 401E@202720"]


_BETIK = r'''
import sys, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1] + "/src"); sys.path.insert(0, sys.argv[1] + "/tools")
import vitrin
vitrin.kur(Path(tempfile.mkdtemp(prefix="v149-")))
from itucap import server
st = server.State(label="ben")

def ozet():
    r = st.snapshot()["roadmap"]
    return {"yer": {i["course"]: x["code"] for x in r["terms"] for i in x["items"] if i["course"]},
            "sabit": {i["course"]: i.get("pinIssues") for x in r["terms"] for i in x["items"]
                      if i.get("pinned")},
            "donem": {x["code"]: x.get("pinIssues") for x in r["terms"] if x.get("pinIssues")},
            "yok": {u["course"]: u["reason"] for u in r["unplaced"] if u["course"]},
            "pins": r["pins"]}

o = {"once": ozet()}
hata = []
for kotu in (["GEO 401E@2027"], "GEO 401E@202720", [f"GEO {i}E@202720" for i in range(21)]):
    try:
        st.save_pins(kotu); hata.append("kabul")
    except ValueError:
        hata.append("red")
o["hata"] = hata
st.save_pins(["GEO 401E@202720", "GEO 4902E@202720"])
o["sonra"] = ozet()
# Boş bırakılan döneme sabitlenen ders yerleşmiyor; gerekçe yazıyor.
st.save_empty_terms(["202720"])
o["bos"] = ozet()
st.save_empty_terms([]); st.save_pins([])
o["kaldir"] = ozet()
print("SONUC:" + json.dumps(o, ensure_ascii=False))
'''


def test_HARITA_sabit(tmp_path):
    betik = tmp_path / "b.py"
    betik.write_text(_BETIK, encoding="utf-8")
    r = subprocess.run([sys.executable, str(betik), str(KOK)], capture_output=True,
                       text=True, timeout=300, cwd=str(tmp_path))
    assert r.returncode == 0, r.stderr[-2000:]
    o = json.loads(r.stdout.split("SONUC:", 1)[1])
    once, sonra = o["once"], o["sonra"]
    assert once["yer"]["GEO 401E"] == "202910" and once["sabit"] == {}
    assert o["hata"] == ["red", "red", "red"]
    # Sabitlenen dersler o döneme konuyor; tutmayan her şey yazılıyor.
    assert sonra["yer"]["GEO 401E"] == "202720" and sonra["yer"]["GEO 4902E"] == "202720"
    assert sonra["sabit"]["GEO 401E"] == [
        "ders Güz yarıyılında açılmaktadır", "planındaki yarıyıldan önceye konmuştur",
        "önşartı bu döneme kadar tamamlanmamaktadır: GEO 341E"], sonra
    # Önşartı aynı döneme sabitlenmişse yine eksik (dönem sonunda geçilmiş sayılır).
    assert "önşartı bu döneme kadar tamamlanmamaktadır: GEO 401E" in sonra["sabit"]["GEO 4902E"]
    assert sonra["pins"] == {"saved": ["GEO 401E@202720", "GEO 4902E@202720"],
                             "applied": {"GEO 401E": 1, "GEO 4902E": 1}}
    # Sabitlenmeyen ders yine kendiliğinden yerleşiyor.
    assert sonra["yer"]["GEO 302E"] == once["yer"]["GEO 302E"]
    assert o["bos"]["yok"]["GEO 401E"] == "sabitlediğiniz dönem boş bırakılmıştır", o["bos"]
    assert o["kaldir"]["yer"] == once["yer"] and o["kaldir"]["pins"]["saved"] == []


def test_ARAYUZ_statik():
    ui = __import__("itucap.ui", fromlist=["kaynak"]).kaynak()
    assert ui.count("sabit=YH.sabit_siralari(") == 3 and "sabit=sabit_kayitli," in ui
    assert 'api("/api/yolsabit", {sabit})' in ui
    assert '${!t.current && !t.summer && !t.skipped && i.course ? yhSabitSecimi(T, i.course) : ""}' in ui


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    o = {}
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    TASI = "li:has(select[data-sabit='GEO 401E'])"      # Faz 293: seçimler "Ders taşı" ile açılıyor
    def tasi(): pg.locator(".yhdonem", has=pg.locator(TASI)).locator("[data-yhtasi]").click()
    pg.get_by_text("Yol haritası").first.click(); pg.wait_for_timeout(500)
    o["kapali"] = pg.locator("select.yhsabit").evaluate_all("l => l.filter(x => x.checkVisibility()).length"); tasi()
    sec = pg.locator('select.yhsabit[data-sabit="GEO 401E"]')
    o["secenek"] = sec.locator("option").all_text_contents()[:3]
    sec.select_option("202720"); pg.wait_for_timeout(3000)
    o["kayit"] = pg.evaluate("() => DATA.roadmap.pins.saved")
    o["not"] = pg.locator(".yhsabitnot").first.inner_text()
    o["uyari"] = pg.evaluate("""() => [...document.querySelectorAll('.yhdonem li')]
        .filter(li => li.textContent.includes('GEO 401E')).map(li =>
        [...li.querySelectorAll('.yhad.uyari')].map(x => x.textContent.trim()))[0]""")
    o["secili"] = pg.locator('select.yhsabit[data-sabit="GEO 401E"] option:checked').inner_text()
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(800)
    o["yeniden"] = pg.evaluate("() => DATA.roadmap.pins.saved")
    pg.get_by_text("Yol haritası").first.click(); pg.wait_for_timeout(500); tasi()
    pg.locator('select.yhsabit[data-sabit="GEO 401E"]').select_option(""); pg.wait_for_timeout(3000)
    o["kaldir"] = pg.evaluate("() => DATA.roadmap.pins.saved")
    t = b.new_page(viewport={"width": 390, "height": 844})
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(800)
    t.evaluate("() => gorunumAc('roadmapSection')"); t.wait_for_timeout(800)
    o["tasma"] = t.evaluate("() => document.documentElement.scrollWidth > innerWidth")
    print("SONUC:" + json.dumps(o, ensure_ascii=False))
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
    betik = tmp_path / "c.py"
    betik.write_text(_CANLI, encoding="utf-8")
    r = subprocess.run([sys.executable, str(betik)], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    o = json.loads(c["SONUC"])
    assert o["kapali"] == 0 and o["secenek"][0] == "başka döneme taşı…", o
    assert o["kayit"] == ["GEO 401E@202720"] and o["yeniden"] == ["GEO 401E@202720"], o
    assert o["secili"].startswith("📌 "), o
    assert o["not"].startswith("elle bu döneme sabitlendi"), o
    assert "ders Güz yarıyılında açılmaktadır" in o["uyari"], o
    assert o["kaldir"] == [] and not o["tasma"], o
