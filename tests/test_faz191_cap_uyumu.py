"""Faz 191 — başvuru penceresi: programın bu dönem haftaya uyan dersleri."""
from __future__ import annotations

import sqlite3

import pytest

from itucap import basvuru as B
from itucap import db
from itucap import ui as UI


@pytest.fixture(autouse=True)
def no_real_waivers(monkeypatch, tmp_path):
    from itucap import declared
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")


@pytest.fixture()
def dbs(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    con.executemany(
        "INSERT INTO course(code,name,credits,ects,prereq_raw) VALUES (?,?,?,?,?)",
        [("MAT 103E", "Mat I", 4, 6, None),
         ("BLG 112E", "Prog", 3, 5, None),
         ("BLG 223E", "Veri Yapıları", 3, 5, "BLG 112E MIN DD"),
         ("BLG 231E", "Sayısal", 3, 5, "MAT 103E MIN DD"),
         ("BLG 242E", "Lojik", 3, 5, None),
         ("BLG 251E", "Ayrık", 3, 5, None),
         ("BLG 261E", "Saatsiz", 3, 5, None),
         ("BLG 999E", "Açılmayan", 3, 5, None)])
    con.execute("""INSERT INTO plan(id,program_code,plan_type,title) VALUES (10,'BLG','cap','BLG ÇAP')""")
    con.executemany(
        """INSERT INTO plan_slot(plan_id,term_no,slot_kind,course_code,credits,position)
           VALUES (10,?,?,?,3,?)""",
        [(1, "REQUIRED", "BLG 112E", 1), (2, "REQUIRED", "BLG 223E", 2),
         (2, "REQUIRED", "BLG 231E", 3), (3, "REQUIRED", "BLG 242E", 4),
         (3, "REQUIRED", "BLG 251E", 5), (4, "REQUIRED", "BLG 261E", 6),
         (4, "REQUIRED", "BLG 999E", 7)])
    # Şubeler: BLG 223E Pzt 08:30 (çakışacak) ve Sal 08:30 (uyar);
    # BLG 231E açık ama önşartı eksik; BLG 242E yalnız Pzt 08:30 (çakışır);
    # BLG 251E ek sınav şubesi (açık sayılmaz); BLG 261E saatsiz (çevrimiçi).
    con.executemany(
        "INSERT INTO lesson(crn,course_code,teaching_method) VALUES (?,?,?)",
        [("1", "BLG 223E", "Physical (Face to face)"), ("2", "BLG 223E", "Physical (Face to face)"),
         ("3", "BLG 231E", "Physical (Face to face)"), ("4", "BLG 242E", "Physical (Face to face)"),
         ("5", "BLG 251E", "Ek Sınav"), ("6", "BLG 261E", "Virtual (Online)"),
         ("7", "BLG 112E", "Physical (Face to face)")])
    con.executemany(
        "INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min) VALUES (?,?,?,?)",
        [("1", 1, 510, 690), ("2", 2, 510, 690), ("3", 3, 510, 690), ("4", 1, 600, 720),
         ("7", 4, 510, 690)])
    con.commit()
    con.row_factory = sqlite3.Row
    ucon.execute("INSERT INTO student(id,label) VALUES (1,'ben')")
    ucon.execute("""INSERT INTO earned_course(student_id,course_code,grade,status,source)
                    VALUES (1,'BLG 112E','BB','PASSED','test')""")
    ucon.commit()
    return con, ucon


PZT_SABAH = [{"day": 1, "start": 510, "end": 720}]


def test_uyan_acik_ve_onsart(dbs):
    con, ucon = dbs
    r = B.bu_donem_uyumu(con, ucon, 1, [10], PZT_SABAH)["10"]
    # Açık: 223E, 231E, 242E, 261E (geçilen 112E, ek sınavlı 251E, açılmayan 999E değil).
    assert r["acik"] == 4
    # Uyan: 223E (salı şubesi) ve 261E (saatsiz). 242E çakışıyor, 231E önşartsız.
    assert r["uyan"] == 2 and r["ornek"] == ["BLG 223E", "BLG 261E"]
    assert r["saatsiz"] == 1
    assert r["onsartEngelli"] == 1


def test_bos_hafta_ve_programdaki_ders(dbs):
    con, ucon = dbs
    bos = B.bu_donem_uyumu(con, ucon, 1, [10], [])["10"]
    assert bos["uyan"] == 3                   # 223E, 242E, 261E
    # Haftalık programda zaten olan ders sayılmıyor.
    r = B.bu_donem_uyumu(con, ucon, 1, [10], [], bu=["BLG 223E"])["10"]
    assert r["acik"] == 3 and "BLG 223E" not in r["ornek"]


def test_bozuk_girdi_yok_sayiliyor(dbs):
    con, ucon = dbs
    r = B.bu_donem_uyumu(con, ucon, 1, [10, None, 0], [{"day": "x"}, {}])
    assert list(r) == ["10"]


def test_uc_ve_arayuz():
    from itucap import server
    assert "/api/basvuruuyum" in server.READ_ONLY_PATHS
    k = UI.kaynak()
    assert "function basvuruUyumYukle" in k
    assert "<th>Bu dönem uyan</th>" in k
    assert 'data-basvuru-sira="${k}"' in k
    from itucap import ceviri
    assert "Bu dönem uyan" in ceviri.paket()["tam"]
