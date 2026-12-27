"""Faz 253 — bahar kataloğu finallerin ortasında gelince güzün sınavları.

Bahar programı 4 Ocak'ta ilan ediliyor ve katalog o gün bahara geçiyor; güz
finalleri 17 Ocak'a kadar sürüyor. Her görünüm aktif döneme baktığı için o gün
sınav günleri, yerleri, çalışma planı ve çalışma notları kayboluyordu.
"""
import argparse
import datetime as dt
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, db, finaller, pipeline
from itucap import gunluk_veri as GV
from itucap import student as S
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
IKI = {"202710": {"final": ["2027-01-02", "2027-01-17"]}, "202720": {"final": ["2027-05-02", "2027-05-14"]}}


def test_FINAL_DONEMI_katalogdan_degil_takvimden():
    f = lambda g, t=IKI: GV.final_donemi(dt.date.fromisoformat(g), t)      # noqa: E731
    assert [f(g) for g in ("2026-11-17", "2026-12-24", "2027-01-05", "2027-01-31", "2027-02-10", "2027-05-05")] \
        == ["", "202710", "202710", "202710", "", "202720"]
    # Üst üste binen iki dönem (bahar sonu + yaz): finalleri bitmemiş olan.
    ust = {"202720": {"final": ["2027-06-10", "2027-06-25"]}, "202730": {"final": ["2027-08-16", "2027-08-20"]}}
    assert f("2027-07-05", ust) == "202730"
    assert f("2027-06-24", ust) == "202720"


def _db(tmp_path):
    con = db.connect(tmp_path / "r.sqlite3", "schema.sql")
    for kod, ad in (("BLG 223E", "Data Structures"), ("GEO 321E", "Satellite Geodesy")):
        con.execute("INSERT INTO course(code, name, credits, ects) VALUES (?,?,3,5)", (kod, ad))
    satir = lambda crn, kod, g: finaller.FinalExam(crn, kod, g, 540, 660, "final", "EEB 5101", False)   # noqa: E731
    finaller.store(con, "BLG", [satir("12462", "BLG 223E", "2027-01-08")])
    finaller.store(con, "GEO", [satir("22300", "GEO 401E", "2027-05-04")])
    u = db.connect(tmp_path / "u.sqlite3", "schema_user.sql")
    return con, u, S.ensure_student(u)


def test_SINAV_kendi_doneminin_subesine(tmp_path):
    """CRN'ler dönemler arasında yeniden kullanılıyor: tarih karar veriyor."""
    con, _u, _s = _db(tmp_path)
    assert set(finaller.by_crn(con)) == {"12462", "22300"}
    assert set(finaller.by_crn(con, "202710")) == {"12462"}
    assert set(finaller.by_crn(con, "202720")) == {"22300"}
    assert finaller.oturumlar(con, "12462", "202720") == [] and finaller.oturumlar(con, "12462", "202710")
    assert finaller.ozet(con, "202720")["crns"] == 1 and finaller.ozet(con)["crns"] == 2
    assert set(finaller.by_crn(con, "209910")) == {"12462", "22300"}       # takvimi bilinmeyen dönem


def test_ONCEKI_KAYIT(tmp_path):
    con, u, s = _db(tmp_path)
    assert UI.onceki_kayit(con, u, s, "202720") is None                    # kayıt yok
    S.save_picks(u, s, "202710", [("BLG 223E", "12462"), ("GEO 321E", "13640")])
    o = UI.onceki_kayit(con, u, s, "202720")
    assert (o["term"], o["label"]) == ("202710", "2026-2027 Güz") and o["fetched"]
    assert [(p["course"], p["crn"], p["name"], len(p["finals"])) for p in o["picks"]] \
        == [("BLG 223E", "12462", "Data Structures", 1), ("GEO 321E", "13640", "Satellite Geodesy", 0)]
    assert o["picks"][0]["finals"][0]["place"] == "EEB 5101"
    assert UI.onceki_kayit(con, u, s, "202710") is None                    # aktif dönemin kendisi


def test_GUNLUK_VERI_bahar_katalogunda_guz_finallerini_cekiyor(tmp_path, monkeypatch, capsys):
    con = db.connect(tmp_path / "r.sqlite3", "schema.sql")
    con.execute("INSERT INTO lesson(crn, course_code, term) VALUES ('22300', 'BLG 101E', '202720')")
    con.commit()
    cagri = []

    def cek(c, ayar, hepsi=False, verbose=False):
        cagri.append(hepsi)
        finaller.store(c, "BLG", [finaller.FinalExam("12462", "BLG 223E", "2027-01-08", 540, 660, "final", "Z-16", False)])
        c.execute("UPDATE final_exam_run SET fetched_at='2027-01-05T03:20:00'")
        c.commit()

    class Tarih(dt.datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2027, 1, 5, 4, tzinfo=tz)
    monkeypatch.setattr(dt, "datetime", Tarih)
    monkeypatch.setattr(pipeline.db, "reference_db", lambda: con)
    monkeypatch.setattr(pipeline, "step_finaller", cek)
    assert pipeline.cmd_gunluk_veri(argparse.Namespace(kok=str(tmp_path / "k"), sadece=["finaller"])) == 0
    assert cagri == [True]                          # güzde açık, baharda kapalı branş da okunuyor
    v = json.loads((tmp_path / "k" / "finaller.json").read_text(encoding="utf-8"))
    assert v["term"] == "202710" and list(v["finaller"]) == ["12462"], capsys.readouterr().out


def test_KAYNAK():
    r = (KOK / "src/itucap/pipeline.py").read_text(encoding="utf-8")
    i = r.index("def cmd_refresh")
    assert "gunluk_veri.final_zamani(onceki_kod" in r[i:r.index("eski_donem_finallerini_sil(con)", i)]
    # Önceki dönemin dersleri programa, krediye ve kayıt günü listesine girmiyor.
    for dosya in ("03-notlar-ve-riskler.js", "10-cap-ve-kademeler.js", "02-kurulum-ve-ayarlar.js"):
        assert "oncekiDersler(" not in (KOK / "src/itucap/arayuz/js" / dosya).read_text(encoding="utf-8")
    assert "scrollIntoView" not in (KOK / "src/itucap/arayuz/js/10e-donem-gecisi.js").read_text(encoding="utf-8")


def test_CEVIRI():
    tam, kal = ceviri.paket()["tam"], ceviri.paket()["kaliplar"]
    for k in ("Programı kur", "Açıklanan notları gir", "Bu dönem için kaydedilmiş program ya da not yok.",
              "Finaller bahar programı açıklanınca kaybolmuyor"):
        assert k in tam, k
    m = re.search(r"faz: 253, baslik: \"(.+?)\",\s+metin: \"(.+?)\"", JS)
    assert m and m[1] in tam and m[2] in tam
    assert any("Final sınavları" in x[0] for x in kal)


_CANLI = r'''
import sys, json, tempfile, threading, datetime as dt
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="gecis-")))
from itucap import db, student as ST, config, declared, server
u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
ST.save_picks(u, sid, "202710", [(k, crn[k]) for k in ("BLG 223E", "GEO 315E", "GEO 331E", "GEO 321E")]); u.close(); con.close()
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
adres = f"http://127.0.0.1:{h.server_address[1]}/"
from playwright.sync_api import sync_playwright
out, hata = {}, []
CEVAP = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].join(' | ') : ''; }"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ad, gun in (("final", "2027-01-05T10:20:00+03:00"), ("sonra", "2027-01-20T10:20:00+03:00")):
        c = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Europe/Istanbul", locale="tr-TR")
        c.add_init_script("""localStorage.setItem('itucap.haftalikCalisma',
          JSON.stringify({'202710': {'BLG 223E': {weeks: {'3': {durum: 'calisildi', konu: 'AVL', not: 'dönmeler', dosyalar: []}}}}}))""")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(gun))
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(500)
        o = out[ad] = {"gor": pg.evaluate("[DATA.term, GORUNUM, oncekiDersler().length, finalSatirlari().length]"),
            "bugun": pg.evaluate("() => { gorunumAc('bugunSection'); return document.querySelector('#bugunBody').innerText; }"),
            "evre": pg.inner_text("#bugunEvre"),
            "final": pg.evaluate(CEVAP, "finallerim ne zaman"), "ders": pg.evaluate(CEVAP, "BLG 223E finali ne zaman"),
            "gelecek": pg.evaluate(CEVAP, "gelecek dönem ne almalıyım"),
            "calisma": pg.evaluate("""() => { gorunumAc('calismaSection'); const s = document.querySelector('#calismaDonemSec');
              return [calismaDonemAnahtari(), [...(s ? s.options : [])].map(x => x.textContent), calismaDersOzet('BLG 223E').doluHafta]; }"""),
            "panel": pg.evaluate("() => { gorunumAc('schedSection'); const f = document.querySelector('#finalBody'); return f.hidden ? '' : f.innerText; }")}
        if ad == "final":
            # Günlük dosya: yer bu sabah açıklandı; şube yeni katalogda yok.
            o["yer"] = pg.evaluate("""() => { const p = DATA.oncekiKayit.picks.find(x => x.course === 'GEO 321E');
              GUNLUK.finaller = {term: '202710', zaman: '2027-01-05T03:20:00Z', finaller: {[p.crn]: [['2027-01-06', 720, 840, 'final', 'INB D61', 0]]}};
              const n = finalleriIsle(); renderBugun(); return [n, gunlukFinalGerekli(SIMDI()), document.querySelector('#bugunBody').innerText]; }""")
        else:
            # Finaller bitti: güz notları seçiciyle hâlâ açılabiliyor.
            pg.evaluate("gorunumAc('calismaSection')"); pg.select_option("#calismaDonemSec", "202710"); pg.wait_for_timeout(150)
            o["eski"] = pg.evaluate("[calismaDonemAnahtari(), document.querySelector('#calismaDersSec').innerText, document.activeElement.id]")
        c.close()
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


@pytest.fixture(scope="module")
def canli():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=200, cwd=KOK)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    return v["o"]


def test_CANLI_finaller_suruyor(canli):
    o = canli["final"]
    assert o["gor"][:3] == ["202720", "bugunSection", 4] and o["gor"][3] >= 3
    assert "GEO 321E finali" in " ".join(o["bugun"].split()) and "Programı kur" in o["bugun"]
    assert "Programınızı kaydedin" not in o["bugun"] and "Final dönemi" in o["evre"]
    assert "finaliniz var" in o["final"] and "8 Ocak" in o["ders"]
    assert "2026-2027 Güz" in o["panel"] and "3 sınav kaldı" in o["panel"]      # Faz 296: biteni saymıyor
    assert o["yer"][0] == 1 and o["yer"][1] is True and "INB D61" in o["yer"][2]
    assert o["calisma"][0] == "202710" and o["calisma"][2] == 1


def test_CANLI_finaller_bitti(canli):
    o = canli["sonra"]
    assert o["gor"] == ["202720", "bugunSection", 0, 0], o["gor"]          # Faz 302: dönen öğrenci Bugün'le açıyor
    assert "Dönem 1 Şubat'ta başlıyor" in o["evre"] and o["panel"] == ""
    assert o["calisma"] == ["202720", ["2026-2027 Bahar", "2026-2027 Güz"], 0]
    assert o["eski"][0] == "202710" and "BLG 223E" in o["eski"][1] and o["eski"][2] == "calismaDonemSec"
    assert "2026-2027 Bahar" in o["gelecek"]


