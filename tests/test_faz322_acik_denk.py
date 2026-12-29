"""Faz 322 — denk dersin şubesi öğrencinin KENDİ koduna açık değilse "alınabilir" denmiyor.

FIZE birinci sınıf öğrencisine (gerçek katalog, 29.12.2026) "MAT 101E açılmamış;
resmî denkliği MAT 103E açılmıştır, önerilerde MAT 101E yerine" deniyordu.
MAT 103E'nin şubesi yalnız FIZ'e açık: öneride hiç çıkmıyordu.
"""
import pytest

from itucap import recommend as REC
from itucap import rules as R, yolharitasi as YH
from test_faz319_iki_mevsim import BAHAR, SEC, _havuz, _kat, _sira
from test_faz57_yol_haritasi import _kur
from test_faz92_dil_esi import ANADAL, CAP, dbs, no_real_waivers  # noqa: F401


@pytest.mark.parametrize("program,sonuc", [("BLG", "ACILMAMIS"), ("BLGE", "DENK_ACIK")])
def test_ENGEL_ve_ADAY_ayni_seyi_soyluyor(dbs, monkeypatch, program, sonuc):  # noqa: F811
    con, ucon, sid = dbs
    monkeypatch.setattr(R, "load_equivalences", lambda *_a, **_k: [
        R.Equivalence(1, "GEO 303", (("DNK 303E", "DD"),), "official", True)])
    con.execute("INSERT INTO course(code,name,ects,credits) VALUES ('DNK 303E','Same',3,3)")
    con.execute("DELETE FROM lesson_allowed_program WHERE crn='5'")
    con.execute("DELETE FROM lesson_meeting WHERE crn='5'")
    con.execute("DELETE FROM lesson WHERE crn='5'")
    con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled,building) VALUES ('41','DNK 303E',50,0,'INB')")
    con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES ('41',?)", (program,))
    con.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,building) VALUES ('41',2,700,800,'INB')")
    con.commit()
    b = {x.course: x.reason for x in REC.cap_blockers(con, ucon, sid, ANADAL, "BLGE", ["BLGE"],
                                                      kendi_programlar=["BLGE"])}
    aday = {c.course for c in REC.candidates(con, ucon, sid, ANADAL, CAP, "BLGE", "EHB",
                                             allowed_programs=["BLGE", "EHB"])}
    assert b["GEO 303"] == sonuc
    assert ("DNK 303E" in aday) == (sonuc == "DENK_ACIK")


def test_HARITA_kardes_programin_subesine_guvenmiyor(tmp_path):
    con = _kat(tmp_path / "a")
    _havuz(con, SEC, adet=2)
    for i, kod in enumerate(SEC):
        con.execute("INSERT INTO ref_lesson(term,crn,course_code) VALUES (?,?,?)", (BAHAR, 900 + i, kod))
        con.execute("INSERT INTO ref_allowed_program(term,crn,program_code) VALUES (?,?,'AAAE')", (BAHAR, 900 + i))
    assert _sira(_kur(con, donem=7))["MT 0"][0] == 2             # yalnız AAAE'ye açık: Bahar'a konmuyor
    con.execute("UPDATE ref_allowed_program SET program_code='AAA'")
    assert _sira(_kur(con, donem=7))["MT 0"][0] == 1
    assert YH.programa_acik(con, ["AAA"], BAHAR) == set(SEC) and YH.programa_acik(con, ["AAAE"], BAHAR) == set()
