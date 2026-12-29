"""Faz 319 — seçmeli yuva ve denkliği açık ders öbür yarıyıla da konabiliyor.

128 programda planını izleyen örnek öğrenci 7. yarıyılda (29.12.2026): bitişi
hesaplanan 105 haritanın 59'u mezuniyeti geç gösteriyordu. Güz planına yazılı
seçmeli, Bahar'da aynı havuzdan ders açıldığı hâlde bir yıl bekletiliyordu.
"""
from itucap import rules as R
from test_faz57_yol_haritasi import _katalog, _kur

GUZ, BAHAR = "202510", "202420"


def _havuz(con, secenekler, adet=1, donem=7, kredi=3):
    for i in range(adet):
        sid = con.execute("INSERT INTO plan_slot(plan_id,slot_kind,pool_label_raw,credits,position,term_no)"
                          " VALUES (1,'ELECTIVE_POOL',?,?,?,?)", (f"MT {i}", kredi, 50 + i, donem)).lastrowid
        con.executemany("INSERT INTO pool_option(slot_id,course_code) VALUES (?,?)",
                        [(sid, k) for k in secenekler])


def _ref(con, *kodlar, program="AAA"):
    for i, kod in enumerate(kodlar):
        con.execute("INSERT INTO ref_lesson(term,crn,course_code) VALUES (?,?,?)", (BAHAR, 900 + i, kod))
        con.execute("INSERT INTO ref_allowed_program(term,crn,program_code) VALUES (?,?,?)",
                    (BAHAR, 900 + i, program))


def _sira(h):
    return {i["course"] or i["pool"]: (t["index"], i) for t in h["terms"] for i in t["items"]}


SEC = ("SEC 401E", "SEC 402E", "SEC 403E")


def _kat(yol):
    return _katalog(yol, [("BIT 402E", 5, None), *[(k, 3, None) for k in SEC]], plan=[("BIT 402E", 8)])


def test_GUZ_SECMELISI_bahara_da_konuyor(tmp_path):
    con = _kat(tmp_path / "a")
    _havuz(con, SEC, adet=2)
    h = _kur(con, donem=7)                                    # Bahar şubeleri bilinmiyor: eskisi gibi
    assert _sira(h)["MT 0"][0] == 2 and h["programs"][0]["finish"]["index"] == 2
    _ref(con, *SEC)
    h = _kur(con, donem=7)
    yer, kalem = _sira(h)["MT 0"]
    assert yer == 1 and kalem["alsoSeasonSource"] == "secenek" and kalem["alsoSeason"] == "20"
    assert h["programs"][0]["finish"]["index"] == 1
    assert any("öbür yarıyıla konmuştur" in a and a.startswith("2 ders") for a in h["assumptions"])


def test_YETERSIZ_secenek_yuvayi_tasimiyor(tmp_path):
    """İki yuvaya bir ders (iki dili) ya da başka programın dersi yetmez; alınmış ders sayılmaz."""
    con = _kat(tmp_path / "b")
    _havuz(con, [*SEC, "SEC 401"], adet=2)
    _ref(con, "SEC 401E", "SEC 401")
    assert _sira(_kur(con, donem=7))["MT 0"][0] == 2
    _ref2 = [("SEC 402E", 950), ("SEC 403E", 951)]
    for kod, crn in _ref2:
        con.execute("INSERT INTO ref_lesson(term,crn,course_code) VALUES (?,?,?)", (BAHAR, crn, kod))
        con.execute("INSERT INTO ref_allowed_program(term,crn,program_code) VALUES (?,?,'BBB')", (BAHAR, crn))
    assert _sira(_kur(con, donem=7))["MT 0"][0] == 2          # yalnız BBB'ye açık
    con.execute("UPDATE ref_allowed_program SET program_code='AAA' WHERE crn=950")
    assert _sira(_kur(con, donem=7))["MT 0"][0] == 1
    assert _sira(_kur(con, donem=7, bu_donem=[{"course": "SEC 402E", "credits": 3, "slotId": 0,
                                               "role": "PLAN_DISI"}]))["MT 0"][0] == 2


def test_DENKLIGI_acik_ders_iki_mevsimde_ve_KODU_yaziyor(tmp_path):
    con = _katalog(tmp_path / "c", [("BIT 402E", 5, None), ("ATA 101", 2, None), ("ATA 121", 2, None),
                                    ("TUR 111", 2, None)], plan=[("BIT 402E", 8), ("ATA 101", 7)])
    con.execute("UPDATE course SET name='Yabancı Öğr. İçin Türk Dili' WHERE code='TUR 111'")
    esd = [R.Equivalence(1, "ATA 101", (("TUR 111", "DD"),), "official", True),
           R.Equivalence(2, "ATA 101", (("ATA 121", "DD"),), "official", True)]
    _ref(con, "TUR 111")
    assert _sira(_kur(con, donem=7, equivalences=esd))["ATA 101"][0] == 2     # yabancı öğrenci dersi değil
    con.execute("INSERT INTO ref_lesson(term,crn,course_code) VALUES (?,960,'ATA 121')", (BAHAR,))
    con.execute("INSERT INTO ref_allowed_program(term,crn,program_code) VALUES (?,960,'AAA_LS')", (BAHAR,))
    yer, kalem = _sira(_kur(con, donem=7, equivalences=esd))["ATA 101"]
    assert yer == 1 and kalem["openAs"] == "ATA 121"
