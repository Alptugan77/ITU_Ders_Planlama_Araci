"""Faz 321 — zorunlu dersin eksik önşartı öğrencinin hiçbir planında yoksa.

BLGE planını harfiyen izleyen son sınıf öğrencisinde (gerçek katalog,
29.12.2026) BLG 4901E "önşart eksik: MAT 210" diye alınamayanlardaydı; planda
MAT 210 yok. Yol haritası ise aynı dersi "önşart varsayıldı" diye koyuyordu.
"""
import pytest

from itucap import prereq as P, recommend as REC
from itucap import rules as R, student as S
from itucap import yolharitasi as YH
from test_faz92_dil_esi import ANADAL, CAP, dbs, no_real_waivers  # noqa: F401


@pytest.fixture()
def oku(dbs):  # noqa: F811
    con, ucon, sid = dbs
    con.executemany("INSERT INTO course(code,name,ects,credits,prereq_raw) VALUES (?,?,5,3,?)",
                    [("BLG 490E", "Final Project", "MAT 210 MIN DD veya MAT 210E MIN DD"),
                     ("BLG 491E", "Second", "GEO 303 MIN DD ve MAT 210 MIN DD"),
                     ("BLG 492E", "Third", "MTH 100 MIN DD"),
                     ("BLG 390E", "Other name", "KON 313 MIN DD"),
                     ("MAT 210", "Mühendislik Matematiği", None), ("MAT 210E", "Eng. Maths", None),
                     ("MTH 100", "Havuz dersi", None), ("KON 313", "Kontrol", None)])
    for i, kod in enumerate(("BLG 490E", "BLG 491E", "BLG 492E")):
        con.execute("INSERT INTO plan_slot(plan_id,slot_kind,course_code,credits,ects,position,term_no)"
                    " VALUES (?,'REQUIRED',?,3,5,?,7)", (ANADAL, kod, 10 + i))
    hid = con.execute("INSERT INTO plan_slot(plan_id,slot_kind,pool_label_raw,position,term_no)"
                      " VALUES (?,'ELECTIVE_POOL','MT',20,8)", (ANADAL,)).lastrowid
    con.execute("INSERT INTO pool_option(slot_id,course_code) VALUES (?,'MTH 100')", (hid,))
    for crn, kod in (("31", "BLG 490E"), ("32", "BLG 491E"), ("33", "BLG 492E"), ("34", "BLG 390E")):
        con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled,building) VALUES (?,?,50,0,'INB')",
                    (crn, kod))
        con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES (?,'BLGE')", (crn,))
        con.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,building)"
                    " VALUES (?,2,700,800,'INB')", (crn,))
    con.commit()
    P.parse_all(con)

    def _oku(ucuncu=()):
        a = {c.course: c for c in REC.candidates(con, ucon, sid, ANADAL, CAP, "BLGE", "EHB",
                                                 allowed_programs=["BLGE", "EHB"])}
        b = {x.course: x for x in REC.cap_blockers(con, ucon, sid, ANADAL, "BLGE", ["BLGE"],
                                                   kendi_programlar=["BLGE"], plan_ids=[CAP, *ucuncu])}
        return a, b
    return con, ucon, sid, _oku


def _gecti(ucon, sid, kod):
    ucon.execute("INSERT INTO earned_course(student_id,course_code,grade,status,source)"
                 " VALUES (?,?,'CC','PASSED','test')", (sid, kod))
    ucon.commit()


def test_PLANDA_OLMAYAN_onsart_dersi_gizlemiyor(oku):
    con, ucon, sid, durum = oku
    a, b = durum()
    assert a["BLG 490E"].plan_disi == ["MAT 210(E)"] and "BLG 490E" not in b
    assert a["BLG 490E"].reasons[0] == "önşartı planınızda yok: MAT 210(E)"
    # Plandaki önşartı da eksik: hâlâ engelli. O geçilince yalnız plan dışı kalıyor.
    assert "BLG 491E" not in a and b["BLG 491E"].reason == "ONSART"
    _gecti(ucon, sid, "GEO 303")
    a, b = durum()
    assert a["BLG 491E"].plan_disi == ["MAT 210"]
    _gecti(ucon, sid, "MAT 210E")
    a, _ = durum()
    assert a["BLG 490E"].plan_disi == [] and not any("planınızda yok" in r for r in a["BLG 490E"].reasons)


def test_SECMELI_HAVUZDAKI_onsart_plan_disi_degil(oku):
    _con, _ucon, _sid, durum = oku
    a, b = durum()
    assert "BLG 492E" not in a and b["BLG 492E"].reason == "ONSART"


def test_IKINCI_PROGRAMIN_dersi_plan_disi_degil_ve_CAP_slotu_degismiyor(oku):
    con, ucon, sid, durum = oku
    con.execute("INSERT INTO plan_slot(plan_id,slot_kind,course_code,credits,ects,position)"
                " VALUES (?,'REQUIRED','MAT 210',3,5,30)", (CAP,))
    a, b = durum()
    assert "BLG 490E" not in a and b["BLG 490E"].reason == "ONSART"
    # ÇAP dersinin planda olmayan önşartı gerçek bir engel olabilir (Faz 92).
    con.execute("UPDATE plan_slot SET course_code='MAT 210E' WHERE plan_id=? AND course_code='BLG 490E'", (ANADAL,))
    con.execute("UPDATE plan_slot SET course_code='BLG 390E' WHERE plan_id=? AND course_code='MAT 210'", (CAP,))
    con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES ('34','EHB')")
    a, _ = durum()
    assert "BLG 390E" not in a


def test_DENK_ders_de_uyariyla_oneriliyor(oku, monkeypatch):
    con, ucon, sid, durum = oku
    monkeypatch.setattr(R, "load_equivalences", lambda *_a, **_k: [
        R.Equivalence(1, "BLG 490E", (("BLG 390E", "DD"),), "official", True)])
    con.execute("DELETE FROM lesson_allowed_program WHERE crn='31'")
    con.execute("DELETE FROM lesson_meeting WHERE crn='31'")
    con.execute("DELETE FROM lesson WHERE crn='31'")
    a, b = durum()
    assert a["BLG 390E"].denk_of == "BLG 490E" and a["BLG 390E"].plan_disi == ["KON 313"]
    assert b["BLG 490E"].reason == "DENK_ACIK" and "planınızda yok: KON 313" in b["BLG 490E"].detail


def test_FONKSIYON_bos_ve_saglanan_agac(oku):
    con, ucon, sid, _ = oku
    agac = P.parsed_trees(con)["BLG 490E"]
    assert YH.plan_disi_onsart(con, [ANADAL], None, {}, None) == []
    assert YH.plan_disi_onsart(con, [ANADAL], agac, {"MAT 210": "DD"}, None) == []
    assert YH.plan_disi_onsart(con, [ANADAL], agac, {}, None) == ["MAT 210(E)"]
    assert S.grades(ucon, sid) == {}
