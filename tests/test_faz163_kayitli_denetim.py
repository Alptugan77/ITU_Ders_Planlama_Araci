"""Faz 163 — kaydedilen programın güncel katalogla denetimi (sıralı liste #2).

Şube kaldırıldı / CRN başka derse geçti / saat değişti / kontenjan doldu /
güncel saatlerle çakışma. Kayıt anındaki saatler `saved_pick.slots`ta.
"""
import json
import pathlib
import sqlite3
import subprocess
import sys
import tempfile

import pytest

from itucap import kayit_denetimi as KD
from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = UI.kaynak()


def _katalog():
    con = sqlite3.connect(":memory:")
    con.executescript("""
      CREATE TABLE lesson (crn TEXT PRIMARY KEY, course_code TEXT, capacity INTEGER, enrolled INTEGER);
      CREATE TABLE lesson_meeting (crn TEXT, day_of_week INTEGER, start_min INTEGER, end_min INTEGER);
      INSERT INTO lesson VALUES ('100','MAT 103E',50,10),('200','FIZ 101E',40,40),
                                ('300','KIM 101E',30,5),('400','ING 112',30,5);
      INSERT INTO lesson_meeting VALUES ('100',1,510,690),('200',2,510,690),
                                        ('300',1,600,720),('400',3,510,600);
    """)
    return con


def test_denetim_turleri():
    con = _katalog()
    eski = KD.anlik_goruntu(con, ["100", "300"])
    con.execute("UPDATE lesson_meeting SET day_of_week=4 WHERE crn='300'")   # saat değişti
    picks = [{"course": "MAT 103E", "crn": "100", "slots": eski["100"]},
             {"course": "FIZ 101E", "crn": "200"},                             # dolu, saklı saat yok
             {"course": "KIM 101E", "crn": "300", "slots": eski["300"]},
             {"course": "BLG 101E", "crn": "999"},                             # yok
             {"course": "ING 102E", "crn": "400"}]                             # başka ders
    s = KD.denetle(con, picks)
    turler = sorted((x["tur"], x["course"]) for x in s)
    assert turler == [("baska_ders", "ING 102E"), ("dolu", "FIZ 101E"),
                      ("saat", "KIM 101E"), ("yok", "BLG 101E")]
    saat = next(x for x in s if x["tur"] == "saat")
    assert saat["eski"] == [[1, 600, 720]] and saat["yeni"] == [[4, 600, 720]]


def test_cakisma_ve_dil_esi():
    con = _katalog()
    # KIM 101E Pzt 10:00 ile MAT 103E Pzt 08:30–11:30 çakışıyor
    s = KD.denetle(con, [{"course": "MAT 103E", "crn": "100"}, {"course": "KIM 101E", "crn": "300"}])
    assert [(x["tur"], x["course"], x["ile"]) for x in s] == [("cakisma", "MAT 103E", "KIM 101E")]
    # Türkçe kodla kaydedilmiş ders İngilizce şubede: başka ders SAYILMAZ
    assert KD.denetle(con, [{"course": "MAT 103", "crn": "100"}]) == []
    # saklı saat yoksa saat değişimi iddia edilmez
    con.execute("UPDATE lesson_meeting SET day_of_week=5 WHERE crn='100'")
    assert KD.denetle(con, [{"course": "MAT 103E", "crn": "100"}]) == []


def test_sema_gocu_ve_site_motoru():
    from itucap import db
    assert ("saved_pick", "slots", "TEXT") in db.ADDED_COLUMNS
    assert ("saved_alt", "slots", "TEXT") in db.ADDED_COLUMNS
    assert '"kayit_denetimi"' in (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")


def test_arayuz_kaynakta():
    assert 'id="kayitDenetim"' in KAYNAK
    assert "function kayitYerine(" in KAYNAK and "function renderKayitDenetim(" in KAYNAK
    assert 'id="kdKapat"' in KAYNAK and 'id="kdGoster"' in KAYNAK
    assert "function kayitDenetimImza(" in KAYNAK and 'kayitDenetimKapali' in KAYNAK


_ARKA = r'''
import sys, os, json, tempfile
from pathlib import Path
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="kd-")))
from itucap import db, config, declared, server
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
st = server.State(label="ben")
s0 = st.snapshot()["schedules"][0]["picks"]
picks = [{"course": p["course"], "crn": p["section"]["crn"]} for p in s0]
st.dispatch("/api/picks", {"picks": picks})
print("TEMIZ:" + json.dumps(st.snapshot()["savedCheck"]))
crn = {p["course"]: p["crn"] for p in picks}
con = sqlite3 = db.connect(config.REF_DB, "schema.sql")
con.execute("UPDATE lesson SET enrolled=capacity WHERE crn=?", (crn["GEO 321E"],))
con.execute("DELETE FROM lesson_meeting WHERE crn=?", (crn["BLG 223E"],))
con.execute("DELETE FROM lesson WHERE crn=?", (crn["BLG 223E"],))
con.execute("UPDATE lesson_meeting SET start_min=start_min+60, end_min=end_min+60 WHERE crn=?",
            (crn["GEO 315E"],))
con.commit()
print("CRN:" + json.dumps(crn))
print("SORUN:" + json.dumps(st.snapshot()["savedCheck"]))
'''


def _kos(betik_metni, tmp_path, monkeypatch, timeout=300):
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(betik_metni)
    betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=timeout, cwd=str(tmp_path))
    return r, dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
                   if ":" in s and s.split(":", 1)[0].isupper())


def test_UCTAN_UCA_sunucu(tmp_path, monkeypatch):
    r, c = _kos(_ARKA, tmp_path, monkeypatch)
    assert r.returncode == 0, r.stderr[-2000:]
    # vitrinde GEO 331E'nin şubesi zaten dolu (Faz 90 örneği); başka sorun yok
    assert [(x["tur"], x["course"]) for x in json.loads(c["TEMIZ"])["main"]] == [("dolu", "GEO 331E")]
    s = json.loads(c["SORUN"])["main"]
    turler = sorted((x["tur"], x["course"]) for x in s)
    assert ("yok", "BLG 223E") in turler
    assert ("dolu", "GEO 321E") in turler
    assert ("saat", "GEO 315E") in turler


_TARAYICI = _ARKA.replace('print("SORUN:"', 'h = server.build(st, host="127.0.0.1", port=0)\n'
                          'import threading; threading.Thread(target=h.serve_forever, daemon=True).start()\n'
                          'print("X:"') + r'''
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900})
    hata = []; pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.clock.set_fixed_time("2026-09-19T09:00:00+03:00")      # son kayıt günü: kayıt bitince "dolu" söylenmiyor (Faz 255, 311)
    pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(800)
    kd = pg.locator("#kayitDenetim")
    print("GORUNUR:" + json.dumps(kd.is_visible()))
    print("BASLIK:" + json.dumps(kd.locator("h2").inner_text()))
    print("METIN:" + json.dumps(kd.inner_text()))
    btn = kd.locator("[data-kdders='GEO 321E']").first
    yeni = btn.get_attribute("data-kdyeni") if btn.count() else None
    print("YENI:" + json.dumps(yeni))
    if yeni:
        btn.click()
        # Sabit 1,5 sn yüklü CI makinesinde yetmedi; kaydın kendisi bekleniyor.
        try:
            pg.wait_for_function("y => DATA.savedPicks.picks.some(p => p.course === 'GEO 321E' && p.crn === y)",
                                 arg=yeni, timeout=20000)
        except Exception as e:
            print("BEKLEME:" + json.dumps(str(e)[:200]))
        pg.wait_for_timeout(200)
        print("SONRA:" + json.dumps(pg.evaluate("DATA.savedPicks.picks.filter(p => p.course === 'GEO 321E').map(p => p.crn)")))
        print("KALAN:" + json.dumps(pg.evaluate("kayitSorunlari().map(x => x.tur + ' ' + x.course)")))
    pg.click("#dilBtn"); pg.wait_for_timeout(500)
    print("EN:" + json.dumps(kd.inner_text()))
    print("HATA:" + json.dumps(hata))
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_tarayici(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r, c = _kos(_TARAYICI, tmp_path, monkeypatch, timeout=400)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    assert json.loads(c["HATA"]) == []
    assert json.loads(c["GORUNUR"]) is True
    assert json.loads(c["BASLIK"]) == "Kaydedilen programda 4 ders değişti"
    metin = json.loads(c["METIN"])
    assert "artık veride yok" in metin and "kontenjan dolu" in metin and "saati değişti" in metin
    yeni = json.loads(c["YENI"])
    assert yeni, "GEO 321E'nin boş şubesi önerilmeli"
    assert json.loads(c["SONRA"]) == [yeni]
    kalan = json.loads(c["KALAN"])
    assert "dolu GEO 321E" not in kalan
    # tek şube değiştirildi; öbür dersin "saati değişti" uyarısı silinmedi
    assert "saat GEO 315E" in kalan, kalan
    en = json.loads(c["EN"])
    assert "changed in your saved timetable" in en and "no longer in the data" in en, en
    assert "Kaydedilen" not in en and "kaldırılmış" not in en, en
