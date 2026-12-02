"""Faz 148 — yarım kalan tazeleme görünür (denetim I8)."""
from __future__ import annotations

import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "src"))

from itucap import db, pipeline  # noqa: E402


def _con(tmp_path):
    return db.connect(tmp_path / "r.sqlite3", "schema.sql")


def _kosu(con, step, bas, status):
    con.execute("INSERT INTO ingest_run(step, started_at, ended_at, status) VALUES (?,?,?,?)",
                (step, bas, bas, status))
    con.commit()


def test_DUSEN_adim_eski_veriyi_silmiyor(tmp_path):
    con = _con(tmp_path)
    con.execute("INSERT INTO lesson(crn, course_code) VALUES ('1','AAA 101'), ('2','AAA 102')")
    con.commit()
    with pytest.raises(RuntimeError):
        with db.run_step(con, "ituhelper.lessons"):
            con.execute("DELETE FROM lesson")
            con.execute("INSERT INTO lesson(crn, course_code) VALUES ('9','ZZZ 999')")
            raise RuntimeError("bağlantı koptu")
    assert sorted(r[0] for r in con.execute("SELECT crn FROM lesson")) == ["1", "2"]
    st, msg = con.execute("SELECT status, message FROM ingest_run").fetchone()
    assert st == "fail" and "bağlantı koptu" in msg


def test_KAYNAK_durumu(tmp_path):
    con = _con(tmp_path)
    assert db.kaynak_durumu(con) == []
    for step in ("ituhelper.fetch", "ituhelper.lessons"):
        _kosu(con, step, "2026-10-05T10:00:00+00:00", "ok")
    _kosu(con, "ituhelper.fetch", "2026-12-01T10:00:00+00:00", "ok")
    _kosu(con, "ituhelper.lessons", "2026-12-01T10:00:01+00:00", "fail")
    _kosu(con, "obs.plans.anadal", "2026-12-01T10:01:00+00:00", "fail")
    _kosu(con, "obs.equivalence", "2026-12-01T10:02:00+00:00", "ok")
    _kosu(con, "prereq.parse", "2026-12-01T10:03:00+00:00", "fail")      # iç adım: kaynak değil
    simdi = dt.datetime.now(dt.timezone.utc)
    _kosu(con, "obs.finaller", (simdi - dt.timedelta(hours=3)).isoformat(), "running")
    _kosu(con, "onceki_donem", (simdi - dt.timedelta(minutes=5)).isoformat(), "running")
    k = {x["key"]: x for x in db.kaynak_durumu(con)}
    assert set(k) == {"subeler", "planlar", "denklik", "final", "onceki"}
    # Şubeler: son denemede bir adım düştü → eski veri, o adımın son başarısı.
    assert k["subeler"]["status"] == "fail" and k["subeler"]["failedSteps"] == ["ituhelper.lessons"]
    assert k["subeler"]["lastOk"] == "2026-10-05T10:00:00+00:00"
    assert k["planlar"]["status"] == "fail" and k["planlar"]["lastOk"] is None
    assert k["denklik"]["status"] == "ok" and k["denklik"]["lastOk"].startswith("2026-12-01")
    # Saatlerce "running" kalan koşu ölmüştür; birkaç dakikalık sürüyordur.
    assert k["final"]["status"] == "fail" and k["onceki"]["status"] == "running"
    # Sonra başarılı koşu gelirse düzelir.
    _kosu(con, "ituhelper.lessons", "2026-12-02T10:00:00+00:00", "ok")
    k = {x["key"]: x for x in db.kaynak_durumu(con)}
    assert k["subeler"]["status"] == "ok" and k["subeler"]["lastOk"].startswith("2026-12-02")


def test_FINAL_adimi_kaydediliyor(tmp_path):
    con = _con(tmp_path)
    pipeline._finaller_kaydi(con, {"ok": 0, "yok": 0, "hata": 5, "satir": 0})
    pipeline._finaller_kaydi(con, {"ok": 0, "yok": 12, "hata": 0, "satir": 0})
    assert [r[0] for r in con.execute(
        "SELECT status FROM ingest_run WHERE step='obs.finaller' ORDER BY id")] == ["fail", "ok"]


def test_ADIM_raporu(tmp_path, capsys):
    con = _con(tmp_path)
    _kosu(con, "obs.plans.anadal", "2026-10-05T10:00:00+00:00", "ok")
    bas = "2026-12-01T00:00:00+00:00"
    _kosu(con, "ituhelper.fetch", "2026-12-01T10:00:00+00:00", "ok")
    con.execute("INSERT INTO ingest_run(step, started_at, status, message) VALUES"
                " ('obs.plans.anadal','2026-12-01T10:01:00+00:00','fail','ConnectError: zaman aşımı')")
    con.commit()
    assert pipeline.adim_raporu(con, bas) == ["obs.plans.anadal"]
    out = capsys.readouterr().out
    assert "✅ ituhelper.fetch" in out and "❌ obs.plans.anadal" in out
    assert "ConnectError: zaman aşımı" in out
    assert "Öğretim planları: eski veri (2026-10-05)" in out


def test_TAZELEME_ituhelper_dusunce_devam(monkeypatch):
    kaynak = (KOK / "src/itucap/pipeline.py").read_text(encoding="utf-8")
    # İTÜ Helper adımı try içinde; sonda adım raporu ve kısmi başarı çıkışı.
    assert "    try:\n        step_ituhelper(con, settings, offline=args.offline, term=yeni_kod)" in kaynak
    assert "dusen = adim_raporu(con, baslangic)" in kaynak
    assert "return 1 if errors or dusen else 0" in kaynak


def test_SITE_kaydi_kirpiyor():
    kaynak = (KOK / "tools/site_kur.py").read_text(encoding="utf-8")
    assert "UPDATE ingest_run SET message=NULL" in kaynak
    assert '"ingest_run", "quality_finding"' not in kaynak


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from itucap import config, db
con = db.connect(config.REF_DB, "schema.sql")
con.execute("INSERT INTO ingest_run(step, started_at, ended_at, status) VALUES"
            " ('obs.plans.anadal','2026-10-05T10:00:00+00:00','2026-10-05T10:00:00+00:00','ok')")
con.execute("INSERT INTO ingest_run(step, started_at, ended_at, status, message) VALUES"
            " ('obs.plans.anadal','2026-12-01T10:00:00+00:00','2026-12-01T10:00:00+00:00','fail','/home/x/gizli')")
con.commit(); con.close()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    o = {}
    for ad, vp in (("masa", {"width": 1440, "height": 900}), ("tel", {"width": 390, "height": 844})):
        pg = b.new_page(viewport=vp)
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        o[ad] = {"metin": pg.locator("#veriYasi .kaynakuyari").first.inner_text(),
                 "stale": pg.evaluate("() => document.querySelector('#veriYasi').classList.contains('stale')"),
                 "kaynak": pg.evaluate("() => DATA.dataSources"),
                 "tasma": pg.evaluate("() => document.documentElement.scrollWidth > innerWidth")}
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
    betik = tmp_path / "b.py"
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
    for ad in ("masa", "tel"):
        assert o[ad]["metin"].startswith(
            "Son tazelemede alınamadı: Öğretim planları "
            "(05.10.2026 tarihli eski veri kullanılıyor)."), o[ad]
        assert "make refresh" in o[ad]["metin"], o[ad]       # yerel araç: ayrıntı nerede
        assert o[ad]["stale"] and not o[ad]["tasma"], o[ad]
    # Hata metni (yerel yol) tarayıcıya gitmiyor.
    assert "gizli" not in json.dumps(o["masa"]["kaynak"])
