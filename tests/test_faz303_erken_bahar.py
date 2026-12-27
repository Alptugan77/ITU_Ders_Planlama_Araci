"""Faz 303 — dönem geçişi: erken, parça parça ya da yarım gelen katalog; biten dönemin saatleri."""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, config, db, donem_izleyici as DI, pipeline, recommend, ui
from itucap.sources import onceki_donem as OD

KOK = Path(__file__).resolve().parents[1]
OCAK = dt.date(2027, 1, 5)


def test_ERKEN_ilan_edilen_donem():
    f = config.katalog_donemi
    assert f("202720", "2026-12-28T12:00:00+00:00") == "202720"        # bahar aralıkta ilan edildi
    assert f("202730", "2027-05-20") == "202730"                       # yaz okulu mayısta
    assert f("202610", "2026-09-20") == "202710"                       # Faz 64: eski damga
    assert f("202720", "2027-09-20") == "202810" and f("202810", "2026-10-01") == "202710"
    assert f("202720", "2027-01-10") == "202720" and f("", "2026-12-28") == "202710" and f("", "") == ""


def test_AKTIF_DONEM_erken(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.execute("INSERT INTO lesson(crn,term,course_code,updated_at) VALUES ('1','202720','X 1','2026-12-28T12:00:00+00:00')")
    s = config.Settings(); s.term = ""
    assert ui._aktif_donem(con, s) == "202720"


def _c(n, bas=10001, ders="MAT 103E"):
    return {(str(bas + i), ders) for i in range(n)}


def test_YARIM_dosya_yeni_donem_sayilmaz():
    """1.200 şube EN_AZ_SUBE'yi geçiyor, benzerlik 0,32: dönem ortasında 'bahar geldi' deniyordu."""
    k = DI.karar_ver(_c(1200), _c(3740), "202710", OCAK)
    assert not k.yeni_donem and k.uyari and not k.ayni and "yarım dosya" in k.neden
    g = DI.guncelleme_karari({str(i): ("x", 0) for i in range(2300)}, {str(i): ("x", 0) for i in range(3740)}, OCAK)
    assert not g.guncelle and g.uyari and "2300" in g.neden
    assert DI.guncelleme_karari({str(i): ("x", 0) for i in range(3500)}, {str(i): ("x", 0) for i in range(3740)}, OCAK).guncelle


def test_PARCA_PARCA_ilan_ayni_donemin_buyumesi():
    """İlk gün 1.200 bahar şubesi, ertesi gün 3.700: yaz okulu değil, aynı bahar."""
    k = DI.karar_ver(_c(3700), _c(1200), "202720", OCAK)
    assert k.ayni and not k.yeni_donem and not k.uyari and "büyümüş" in k.neden


@pytest.mark.parametrize("katalog,gun,beklenen", [
    ("202710", "2026-12-20", "202720"), ("202710", "2027-01-04", "202720"), ("202710", "2026-11-20", ""),
    ("202720", "2027-06-15", "202730"), ("202720", "2027-08-16", "202810"), ("202720", "2027-02-10", ""),
    ("202730", "2027-08-16", "202810"), ("", "2027-01-04", "")])
def test_ILAN_ZAMANI(katalog, gun, beklenen):
    assert DI.yeni_donem_kodu(katalog, dt.date.fromisoformat(gun)) == beklenen
    k = DI.karar_ver(_c(3600, ders="MAT 104E"), _c(3740), katalog, dt.date.fromisoformat(gun))
    assert (k.yeni_donem, k.yeni_kod, k.uyari) == (bool(beklenen), beklenen, not beklenen)


def _katalog(con, term, crnler, gun="2026-12-14T22:43:12+00:00"):
    con.execute("DELETE FROM lesson")
    for i, crn in enumerate(crnler):
        con.execute("INSERT INTO lesson(crn,term,course_code,updated_at) VALUES (?,?,?,?)", (crn, term, f"BLG {200 + i}E", gun))
        con.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,building,room) VALUES (?,1,510,689,'INB','D01')", (crn,))
        con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES (?,'BLG')", (crn,))
    con.commit()


def _gecis(tmp_path, monkeypatch, term, dus=False):
    monkeypatch.setattr(config, "ROOT", tmp_path)
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql"); _katalog(con, "202710", ["1", "2"])
    con.execute("INSERT INTO ref_lesson(term,crn,course_code,snapshot) VALUES ('202620','9','X 1','2026-04-15')"); con.commit()

    def adim(c, *a, **k):
        if dus:
            raise RuntimeError("ağ yok")
        _katalog(c, term, ["7", "8"], "2027-01-04T12:00:00+00:00")
    monkeypatch.setattr(pipeline.db, "reference_db", lambda: con)
    monkeypatch.setattr(pipeline.db, "user_db", lambda: db.connect(tmp_path / "user.sqlite3", "schema_user.sql"))
    monkeypatch.setattr(pipeline, "step_ituhelper", adim)
    monkeypatch.setattr(pipeline, "step_reports", lambda c: tmp_path / "rapor.md")
    monkeypatch.setattr(pipeline, "step_quality", lambda c, s: [])
    pipeline.main(["refresh", "--skip-obs", "--offline", "--term", term])
    return con


def test_GECIS_biten_donemin_saatlerini_sakliyor(tmp_path, monkeypatch):
    con = _gecis(tmp_path, monkeypatch, "202720")
    assert recommend.ref_donemleri(con) == {"10": "202710"}
    s = recommend._load_ref_sections(con, "BLG 200E", {"BLG"}, "202710")
    assert [(x.crn, [(m.day, m.start, m.end) for m in x.meetings]) for x in s] == [("1", [(1, 510, 689)])]
    assert not recommend._load_ref_sections(con, "BLG 200E", {"GEO"}, "202710")
    assert tuple(con.execute("SELECT building, room FROM ref_meeting WHERE crn='1'").fetchone()) == ("INB", "D01")
    assert con.execute("SELECT DISTINCT snapshot FROM ref_lesson").fetchone()[0] == "2026-12-14"


def test_GECIS_dusunce_eskisi_kaliyor(tmp_path, monkeypatch):
    con = _gecis(tmp_path, monkeypatch, "202720", dus=True)
    assert recommend.ref_donemleri(con) == {"20": "202620"} and DI.katalog_donemi(con) == "202710"


def test_YAZ_okulu_arsivlenmiyor_ve_arsiv_daha_yeniyi_ezmiyor(tmp_path, monkeypatch):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql"); _katalog(con, "202710", ["1", "2"])
    assert OD.arsivle(con, "202710", *OD.katalogdaki(con, "202710")) == 2
    _katalog(con, "202730", ["5"])
    assert OD.arsivle(con, "202730", *OD.katalogdaki(con, "202730")) == 0 and recommend.ref_donemleri(con) == {"10": "202710"}
    monkeypatch.setattr(OD, "_indir_json", lambda url, hedef, ua: [{"value": "2025-10-15"}, {"value": "2026-10-15"}])
    r = OD.fetch_and_store(con, config.Settings(), "202720", tmp_path / "ind")
    assert r["donem"] == "202710" and r["sube"] == 2 and r["tarih"] == "2026-12-14"


def test_CEVIRI():
    en = ceviri.cevir if hasattr(ceviri, "cevir") else None
    assert "mevcut sınır" in ceviri.TAM and "geçen Güz'de de açıldı" in ceviri.TAM
    if en:
        assert "Fall" in en("2026-2027 Güz şube saatleriyle çakışmasız program kurulabiliyor")


_CANLI = r'''
import sys, json, tempfile, threading
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
kok = vitrin.kur(Path(tempfile.mkdtemp()))
from itucap import db, student as ST, config, declared, server
from itucap.sources import onceki_donem as OD
u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u); con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
ST.save_picks(u, sid, "202710", [(k, crn[k]) for k in ("GEO 315E", "GEO 385E", "GEO 321E")])
ST.save_picks(u, sid, "202720", [(k, crn[k]) for k in ("GEO 341E", "BLG 317E")])
OD.arsivle(con, "202710", *OD.katalogdaki(con, con.execute("SELECT term FROM lesson LIMIT 1").fetchone()[0]))
u.commit(); u.close(); con.close()
p = kok / "config" / "settings.toml"; p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
out = {}; hata = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for ad, z in (("ders", "2026-12-28T09:00"), ("final", "2027-01-02T10:00"), ("bahar", "2027-02-01T07:00")):
        pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
        pg.clock.set_fixed_time(z + ":00+03:00"); pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle")
        pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        out[ad] = pg.evaluate("""() => ({kart: document.querySelector('.bgsimdi').innerText.replace(/\\s+/g, ' '), ders: [...document.querySelectorAll('.bgders')].map(x => x.innerText.replace(/\\s+/g, ' ')),
          yoklama: document.querySelectorAll('[data-bg-devam]').length, cip: [...document.querySelectorAll('.sorucip')].map(x => x.innerText).join(' / '),
          soru: ['bugün hangi derslerim var', 'yarın dersim var mı', 'bu hafta ne var', 'sıradaki dersim ne'].map(s => { const c = asistanCevapla(s); return c ? [c.bas, ...c.satir].join(' | ') : ''; })})""")
        pg.context.close()
    b.close(); h.shutdown()
out["hata"] = hata
print(json.dumps(out))
'''


def test_CANLI_dersler_surerken_bahar_gelirse():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=240)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-1500:]
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []
    d = o["ders"]
    assert "Şu an derstesiniz GEO 315E" in d["kart"] and "INB" in d["kart"], d
    assert len(d["ders"]) == 1 and "GEO 315E" in d["ders"][0] and d["yoklama"] == 0, d
    assert "GEO 341E" not in d["cip"] and "GEO 315E" in d["soru"][0] and "GEO 315E" in d["soru"][2] and "GEO 315E" in d["soru"][3], d
    f = o["final"]
    assert "finali" in f["kart"] and not f["ders"], f
    s = o["bahar"]
    assert "GEO 315E" not in json.dumps(s) and s["ders"], s
