"""Faz 232 — yeni özellikler (eşzamanlı ders, final aralığı/çalışma planı, GNO kurtarma,

mezuniyet denetimi, senaryo kipi, çalışma kartları, Pomodoro ve API/E2E) testleri.
"""
from __future__ import annotations

import json
import pathlib
import subprocess
import sys

import pytest

KOK = pathlib.Path(__file__).resolve().parents[1]


def test_prereq_eszamanli_cozumu():
    from itucap import prereq as P

    p = P.parse("MAT 103 MIN DD VE Eşzamanlı: FIZ 101")
    assert "FIZ 101" in p.coreqs
    assert P.lab_lecture_base("FIZ 101EL") == "FIZ 101E"
    assert P.lab_lecture_base("MAT 103") is None

    cmap = P.coreq_map(
        ["FIZ 101E", "FIZ 101EL", "MAT 103", "MAT 103L"],
        prereq_raws={"MAT 103L": "Eşzamanlı: MAT 103"},
    )
    assert cmap["FIZ 101EL"] == ["FIZ 101E"]
    assert cmap["MAT 103L"] == ["MAT 103"]


def test_recommend_eszamanli_budama_ve_final_araligi():
    from itucap import recommend as R

    # 1. Yetim laboratuvar budaması ve zorunlu pin uyarısı
    mat = R.Candidate(
        course="MAT 103", name="Matematik I", role="ANADAL", ects=6.0, credits=4.0,
        unlocks=0, tier=0, critical=False, required=True,
        sections=[R.Section(
            crn="101", course="MAT 103", instructor="A", capacity=50, enrolled=10,
            meetings=[R.Meeting(day=1, start=510, end=629, room="", building="", campus="")],
        )],
    )
    fiz = R.Candidate(
        course="FIZ 101E", name="Fizik I", role="ANADAL", ects=4.5, credits=3.0,
        unlocks=0, tier=0, critical=False, required=True,
        sections=[R.Section(
            crn="102", course="FIZ 101E", instructor="B", capacity=50, enrolled=10,
            meetings=[R.Meeting(day=1, start=510, end=629, room="", building="", campus="")],  # MAT 103 ile çakışıyor
        )],
    )
    lab = R.Candidate(
        course="FIZ 101EL", name="Fizik I Lab", role="ANADAL", ects=1.5, credits=1.0,
        unlocks=0, tier=0, critical=False, required=True,
        coreq_requires=("FIZ 101E",),
        sections=[R.Section(
            crn="103", course="FIZ 101EL", instructor="C", capacity=30, enrolled=5,
            meetings=[R.Meeting(day=2, start=510, end=629, room="", building="", campus="")],
        )],
    )

    sonuc_budama = R.build_schedules([mat, fiz, lab], max_load=20.0, limit=3, pinned=("MAT 103",))
    assert sonuc_budama
    for s in sonuc_budama:
        kodlar = [p.candidate.course for p in s.picks]
        assert "MAT 103" in kodlar
        assert "FIZ 101EL" not in kodlar  # ana ders yokken eşzamanlı lab budandı

    sonuc_uyari = R.build_schedules([mat, lab], max_load=20.0, limit=1, pinned=("MAT 103", "FIZ 101EL"))
    assert sonuc_uyari
    assert any("FIZ 101E" in u for u in sonuc_uyari[0].coreq_warnings)

    # 2. final_araligi=True tercihi finalleri aralıklı adayı/şubeyi öne alır
    kim = R.Candidate(
        course="KIM 101", name="Kimya", role="ANADAL", ects=5.0, credits=4.0,
        unlocks=0, tier=0, critical=False, required=True, score=10.0,
        sections=[
            R.Section(crn="201", course="KIM 101", instructor="X", capacity=50, enrolled=10,
                      meetings=[R.Meeting(day=3, start=510, end=629, room="", building="", campus="")]),
        ],
        section_finals={"201": [{"date": "2026-06-15", "start": 540, "end": 660}]},
    )
    bio = R.Candidate(
        course="BIO 101", name="Biyoloji", role="ANADAL", ects=5.0, credits=4.0,
        unlocks=0, tier=0, critical=False, required=True, score=9.0,
        sections=[
            R.Section(crn="301", course="BIO 101", instructor="Y", capacity=50, enrolled=10,
                      meetings=[R.Meeting(day=4, start=510, end=629, room="", building="", campus="")]),
        ],
        section_finals={"301": [{"date": "2026-06-19", "start": 540, "end": 660}]},
    )
    mat_fin = R.Candidate(
        course="MAT 103", name="Matematik I", role="ANADAL", ects=6.0, credits=4.0,
        unlocks=0, tier=0, critical=False, required=True,
        sections=[R.Section(crn="101", course="MAT 103", instructor="A", capacity=50, enrolled=10,
                            meetings=[R.Meeting(day=1, start=510, end=629, room="", building="", campus="")])],
        section_finals={"101": [{"date": "2026-06-15", "start": 540, "end": 660}]},
    )
    tercihsiz = R.build_schedules([mat_fin, kim, bio], max_load=8.0, limit=2, pinned=("MAT 103",))
    aralikli = R.build_schedules(
        [mat_fin, kim, bio], max_load=8.0, limit=2, pinned=("MAT 103",),
        prefs=R.Preferences(final_araligi=True),
    )
    assert tercihsiz and aralikli
    assert {p.candidate.course for p in tercihsiz[0].picks} == {"MAT 103", "KIM 101"}
    assert {p.candidate.course for p in aralikli[0].picks} == {"MAT 103", "BIO 101"}


def test_yolharitasi_eszamanli_yerlesim(tmp_path):
    from itucap import db, yolharitasi as YH

    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.execute("INSERT INTO plan(id, program_code, title, plan_type) VALUES (1, 'BLG', 'Bilgisayar', 'lisans')")
    con.executemany(
        "INSERT INTO course(code, name, credits, ects, prereq_raw) VALUES (?,?,?,?,?)",
        [
            ("MAT 103", "Matematik I", 4.0, 6.0, ""),
            ("FIZ 101E", "Fizik I", 3.0, 4.5, "MAT 103 MIN DD"),
            ("FIZ 101EL", "Fizik I Lab", 1.0, 1.5, ""),
        ],
    )
    con.execute(
        "INSERT INTO prereq_node(course_code, parent_id, node_type, req_course, min_grade) VALUES (?,?,?,?,?)",
        ("FIZ 101E", None, "LEAF", "MAT 103", "DD"),
    )
    con.executemany(
        "INSERT INTO plan_slot(id, plan_id, term_no, position, slot_kind, course_code) VALUES (?,?,?,?,?,?)",
        [
            (1, 1, 1, 1, "REQUIRED", "MAT 103"),
            (2, 1, 2, 1, "REQUIRED", "FIZ 101E"),
            (3, 1, 2, 2, "REQUIRED", "FIZ 101EL"),
        ],
    )
    con.commit()

    rapor = YH.kur(
        con,
        grades={},
        planlar=[{"planId": 1, "role": "ANADAL", "program": "BLG"}],
        term="202610",
        donem=1,
        max_load=30.0,
        bu_donem=[],
    )
    yerler = {
        i["course"]: t["index"]
        for t in rapor["terms"]
        for i in t["items"]
    }
    assert "FIZ 101E" in yerler and "FIZ 101EL" in yerler
    assert yerler["FIZ 101EL"] >= yerler["FIZ 101E"]
    assert yerler["FIZ 101EL"] > yerler["MAT 103"]


def test_finaller_yogunluk_ve_calisma_plani():
    from itucap import finaller as F

    sinavlar = [
        {"course": "MAT 103", "date": "2026-06-15", "start": 540, "end": 660, "ects": 6.0},
        {"course": "FIZ 101", "date": "2026-06-15", "start": 600, "end": 720, "ects": 5.0},
        {"course": "KIM 101", "date": "2026-06-16", "start": 540, "end": 660, "ects": 4.0},
    ]
    yog = F.final_yogunluk_analizi(sinavlar)
    assert len(yog["cakisan"]) == 1
    assert len(yog["ayniGun"]) == 1
    assert len(yog["sikisik"]) == 1
    assert yog["yogunlukPuani"] > 0
    assert yog["level"] == "kritik"

    plan = F.final_calisma_plani(sinavlar, "2026-06-12", gunluk_saat=6.0)
    assert plan["toplamSaat"] > 0
    assert len(plan["dersOzet"]) == 3
    assert [g["date"] for g in plan["gunler"]] == sorted(g["date"] for g in plan["gunler"])


def test_gno_kurtarma_ve_mezuniyet_motoru(tmp_path):
    from itucap import db, gno_kurtarma as GK, mezuniyet as MZ, student as S

    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    sid = S.ensure_student(ucon, "deneme")

    con.execute("INSERT INTO plan(id, program_code, title, plan_type) VALUES (1, 'BLG', 'Bilgisayar Müh.', 'lisans')")
    con.executemany(
        "INSERT INTO course(code, name, credits, ects, prereq_raw) VALUES (?,?,?,?,?)",
        [
            ("MAT 103", "Matematik I", 4.0, 6.0, ""),
            ("FIZ 101E", "Fizik I", 3.0, 4.5, ""),
            ("BLG 101E", "Bilgi Tek.", 3.0, 4.5, ""),
        ],
    )
    con.execute("INSERT INTO lesson(crn, course_code, course_title) VALUES ('10001', 'MAT 103', 'Mat I')")
    con.executemany(
        "INSERT INTO plan_slot(id, plan_id, term_no, position, slot_kind, course_code) VALUES (?,?,?,?,?,?)",
        [
            (1, 1, 1, 1, "REQUIRED", "MAT 103"),
            (2, 1, 1, 2, "REQUIRED", "FIZ 101E"),
            (3, 1, 1, 3, "REQUIRED", "BLG 101E"),
        ],
    )
    con.commit()

    ucon.execute(
        "INSERT INTO student_enrollment(student_id, role, plan_id, program_code) VALUES (?, 'ANADAL', 1, 'BLG')",
        (sid,),
    )
    ucon.executemany(
        "INSERT INTO earned_course(student_id, course_code, grade, status, source) VALUES (?,?,?,?,?)",
        [
            (sid, "MAT 103", "FF", "FAILED", "manual"),
            (sid, "FIZ 101E", "DD", "PASSED", "manual"),
            (sid, "BLG 101E", "BB", "PASSED", "manual"),
        ],
    )
    ucon.commit()

    gk = GK.analiz(con, ucon, sid, hedef_gno=2.50, hedef_not="BA")
    assert gk["mevcutKredi"] == 10.0
    assert gk["adaylar"][0]["course"] == "MAT 103"
    assert gk["adaylar"][0]["offered"] is True
    assert gk["hedefeUlasildi"] is True
    assert gk["ulasabilecegiEnYuksekGno"] >= 2.50
    assert gk["ekYeniDersKredisi"] is not None and gk["ekYeniDersKredisi"] > 0

    gk_sinirli = GK.analiz(con, ucon, sid, hedef_gno=3.00, hedef_not="CB")
    assert gk_sinirli["hedefeUlasildi"] is False
    assert gk_sinirli["ulasabilecegiEnYuksekGno"] < 3.00

    mez = MZ.denetle(con, ucon, sid, staj_tamam=20, staj_hedef=40, secili_kodlar=["MAT 103"])
    assert mez["hazir"] is False
    assert mez["simulatedWith"] == ["MAT 103"]
    assert "FIZ 101E" in mez["conditionalCourses"]
    check_ids = {c["id"]: c for c in mez["checks"]}
    assert check_ids["internship"]["status"] == "missing"
    assert check_ids["conditional-pass"]["status"] == "missing"

    ucon.execute(
        "UPDATE earned_course SET grade='BA', status='PASSED' WHERE student_id=? AND course_code='MAT 103'",
        (sid,),
    )
    ucon.execute(
        "UPDATE earned_course SET grade='CC', status='PASSED' WHERE student_id=? AND course_code='FIZ 101E'",
        (sid,),
    )
    ucon.commit()
    mez_hazir = MZ.denetle(con, ucon, sid, staj_tamam=40, staj_hedef=40)
    assert mez_hazir["hazir"] is True


_API_SCRIPT = r"""
import json, pathlib, sys, tempfile
sys.path[:0] = ["src", "tools"]
import vitrin
vitrin.kur(pathlib.Path(tempfile.mkdtemp()))
from itucap import server
st = server.State(label="ben")
gk = st.dispatch("/api/gno-kurtarma", {"hedefGno": 3.5, "hedefNot": "BA"})
mz = st.dispatch("/api/mezuniyet", {"stajTamam": 20, "stajHedef": 40, "seciliKodlar": []})
print(json.dumps({"ro": sorted(server.READ_ONLY_PATHS), "gk": gk["kurtarma"], "mz": mz["mezuniyet"]}))
"""


def test_api_gno_kurtarma_ve_mezuniyet():
    r = subprocess.run([sys.executable, "-c", _API_SCRIPT], cwd=KOK, capture_output=True, text=True, timeout=180)
    assert r.returncode == 0, r.stderr[-2000:]
    out = json.loads(r.stdout.strip().splitlines()[-1])
    assert "/api/gno-kurtarma" in out["ro"]
    assert "/api/mezuniyet" in out["ro"]
    assert "mevcutGno" in out["gk"] and "adaylar" in out["gk"]
    assert "checks" in out["mz"] and "programs" in out["mz"]


_CANLI_E2E = r"""
import json, sys
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    hatalar = []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle")
    pg.wait_for_timeout(700)

    # 1. Final çalışma planı penceresi
    pg.evaluate("() => finalCalismaDialog()")
    pg.wait_for_timeout(300)
    fc_acik = pg.locator("#detail[open]").count() == 1
    pg.locator("#detail button.dlgx").first.click()
    pg.wait_for_timeout(200)

    # 2. GNO kurtarma planı penceresi (API üzerinden)
    pg.evaluate("() => { void gnoKurtarmaDialog(); }")
    pg.wait_for_timeout(600)
    gk_ozet = pg.locator("#gkSonuc .gkozetsatir").count()
    pg.locator("#detail button.dlgx").first.click()
    pg.wait_for_timeout(200)

    # 3. Mezuniyet denetimi
    pg.evaluate("() => gorunumAc('creditSection')")
    pg.wait_for_timeout(300)
    pg.locator("#creditSection .ilgiliarac button", has_text="Mezuniyet denetimi").first.click()
    pg.wait_for_timeout(700)
    mez_hero = pg.locator("#mezSonuc .mezhero").count()
    mez_satir = pg.locator("#mezSonuc .mezsatir").count()
    pg.locator("#detail button.dlgx").first.click()
    pg.wait_for_timeout(200)

    # 4. Önşart senaryo kipi
    pg.evaluate("() => gorunumAc('tierSection')")
    pg.wait_for_timeout(400)
    pg.locator("#tierKipSenaryo").click()
    pg.wait_for_timeout(200)
    ilk_ders = pg.locator("#tierGroups .tier li[data-c]").first
    ilk_ders.click()
    pg.wait_for_timeout(150)
    sim1 = ilk_ders.get_attribute("data-sim")
    ilk_ders.click()
    pg.wait_for_timeout(150)
    sim2 = ilk_ders.get_attribute("data-sim")
    pg.locator("#tierSimSifirla").click()
    pg.wait_for_timeout(150)
    sim3 = ilk_ders.get_attribute("data-sim")

    # 5. Çalışma kartları (SM-2) + Pomodoro hızlı ekleme
    pg.evaluate("() => gorunumAc('calismaSection')")
    pg.wait_for_timeout(400)
    pg.locator("#calismaKartEkle").click()
    pg.wait_for_timeout(200)
    pg.fill("#kartOnYuz", "Soru 1")
    pg.fill("#kartArkaYuz", "Cevap 1")
    pg.locator("#kartKaydetBtn").click()
    pg.wait_for_timeout(250)
    pg.locator("#calismaKartCalis").click()
    pg.wait_for_timeout(250)
    pg.locator("#kartCevapGoster").click()
    pg.wait_for_timeout(150)
    pg.locator('[data-kart-kalite="4"]').click()
    pg.wait_for_timeout(200)
    pg.locator("#detail button.dlgx").first.click()
    pg.wait_for_timeout(200)
    pg.locator("#pomoHizliEkle").click()
    pg.wait_for_timeout(250)
    pomo_metin = pg.locator(".pomodorobar").inner_text()

    # 6. İngilizce arayüz geçişi hatasız mı?
    if pg.evaluate("DIL") != "en":
        pg.click("#dilBtn")
        pg.wait_for_timeout(500)
    dil_en = pg.evaluate("DIL")
    en_metin = pg.locator("#calismaArac").inner_text()

    print(json.dumps({
        "hatalar": hatalar,
        "fc_acik": fc_acik,
        "gk_ozet": gk_ozet,
        "mez_hero": mez_hero,
        "mez_satir": mez_satir,
        "sim": [sim1, sim2, sim3],
        "pomo_metin": pomo_metin,
        "dil_en": dil_en,
        "en_metin": en_metin,
    }))
    b.close()
h.shutdown()
"""


def test_canli_faz232_arayuz_tr_ve_en():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI_E2E], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2500:])
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hatalar"] == []
    assert o["fc_acik"] is True
    assert o["gk_ozet"] == 1
    assert o["mez_hero"] == 1 and o["mez_satir"] >= 2
    assert o["sim"] == ["pass", "fail", None]
    assert "0.4" in o["pomo_metin"]
    assert o["dil_en"] == "en"
    assert "Study cards" in o["en_metin"]
