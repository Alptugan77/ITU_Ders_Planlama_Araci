"""Faz 259 — birinci yarıyıl programı, notu yetmeyen önşart, devam dersleri.

Gerçek katalog taraması (130 lisans programı): 19 bölümün planında ders Türkçe
(FIZ 101), laboratuvar İngilizce (FIZ 101EL). Laboratuvar "FIZ 101E" ile
eşzamanlı istendiği için birinci yarıyıl önerisine hiç girmiyordu.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, db, prereq as P, recommend as REC, student as S

KOK = Path(__file__).resolve().parents[1]


@pytest.fixture()
def dbs(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    dersler = [
        ("FIZ 101", "Fizik I", 3, None), ("FIZ 101E", "Physics I", 3, None),
        ("FIZ 101EL", "Physics I Laboratory", 1, "FIZ 101E MIN DD Dersi ile eş zamanlı"),
        ("INS 4901", "Tasarım I", 3, None), ("INS 4902", "Tasarım II", 3, "INS 4901 MIN BB"),
        ("INS 4903", "Tasarım III", 3, "INS 4901 MIN BB ve FIZ 101 MIN DD"),
        ("ALM 101", "German I", 3, None), ("ALM 102", "German II", 3, None), ("ALM 201", "German III", 3, None),
        ("TUR 101", "Türk Dili I", 2, None), ("TUR 121", "Türk Dili I", 2, None), ("TUR 122", "Türk Dili II", 2, None)]
    con.executemany("INSERT INTO course(code,name,credits,ects,prereq_raw) VALUES (?,?,?,5,?)", dersler)
    con.execute("INSERT INTO plan(id,program_code,plan_type,title,source) VALUES (1,'END','lisans','p','itu-helper')")
    con.execute("INSERT INTO plan(id,program_code,plan_type,title,source,is_term_based) VALUES (2,'INS','cap','c','obs',0)")
    for i, (pid, kod, t) in enumerate((( 1, "FIZ 101", 1), (1, "FIZ 101EL", 1), (2, "INS 4902", None), (2, "INS 4903", None))):
        con.execute("INSERT INTO plan_slot(plan_id,slot_kind,course_code,position,term_no) VALUES (?,'REQUIRED',?,?,?)", (pid, kod, i, t))
    for y in (90, 91):
        con.execute("""INSERT INTO plan_slot(id,plan_id,slot_kind,pool_category,pool_label_raw,position,term_no)
                       VALUES (?,1,'ELECTIVE_POOL','ITB','Dil',?,1)""", (y, y))
        con.executemany("INSERT INTO pool_option VALUES (?,?)", [(y, k) for k in ("ALM 101", "ALM 102", "ALM 201", "TUR 122")])
    for i, (k, *_x) in enumerate(dersler):
        crn = str(20000 + i)
        con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled) VALUES (?,?,40,0)", (crn, k))
        con.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min) VALUES (?,?,?,?)", (crn, i % 5 + 1, 510 + i // 5 * 120, 620 + i // 5 * 120))
        con.executemany("INSERT INTO lesson_allowed_program(crn,program_code) VALUES (?,?)", [(crn, "END"), (crn, "INS")])
    con.commit()
    P.parse_all(con)
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    return con, ucon, S.ensure_student(ucon)


def _not(ucon, sid, **notlar):
    S.add_entries(ucon, sid, [S.make_entry(k.replace("_", " "), n) for k, n in notlar.items()], term="")


def _adaylar(dbs):
    con, ucon, sid = dbs
    return {c.course: c for c in REC.candidates(con, ucon, sid, 1, None, "END", "", allowed_programs=("END",))}


def test_LABORATUVAR_DERSIN_OBUR_DILIYLE_DE_ALINIYOR(dbs):
    a = _adaylar(dbs)
    lab = a["FIZ 101EL"]
    assert lab.coreq_requires == ["FIZ 101"], "ekranda öğrencinin planındaki kod yazılmalı"
    assert REC.coreq_eksik(lab, {"FIZ 101"}) == [] and REC.coreq_eksik(lab, {"FIZ 101E"}) == []
    assert REC.coreq_eksik(lab, {"ALM 101"}) == ["FIZ 101"]
    kodlar = {p.candidate.course for p in REC.build_schedules([a["FIZ 101"], lab], limit=1)[0].picks}
    assert kodlar == {"FIZ 101", "FIZ 101EL"}
    # Ders programda yoksa laboratuvar tek başına önerilmiyor.
    assert not any(p.candidate.course == "FIZ 101EL" for s in REC.build_schedules([lab, a["ALM 101"]], limit=1) for p in s.picks)


def test_DERS_GECILDIYSE_ESZAMANLI_KOSUL_YOK(dbs):
    _not(dbs[1], dbs[2], FIZ_101="CC")
    assert _adaylar(dbs)["FIZ 101EL"].coreq_requires == []


def test_NOTU_YETMEYEN_ONSART(dbs):
    con, ucon, sid = dbs
    _not(ucon, sid, INS_4901="CB")
    e = {b.course: b.detail for b in REC.cap_blockers(con, ucon, sid, 2, "INS", allowed_programs=("INS",))}
    assert e["INS 4902"] == "INS 4901 en az BB ile geçilmiş olmalıdır; notunuz CB"
    assert e["INS 4903"].startswith("INS 4901 en az BB ile geçilmiş olmalıdır; notunuz CB; ayrıca eksik: FIZ 101")
    assert any(re.match(k, e["INS 4903"]) for k, _ in ceviri.KALIPLAR)
    ucon.execute("DELETE FROM earned_course")
    e = {b.course: b.detail for b in REC.cap_blockers(con, ucon, sid, 2, "INS", allowed_programs=("INS",))}
    assert e["INS 4902"] == "eksik: INS 4901", "hiç alınmamış derste eski metin"


def test_DEVAM_DERSI_GERIDE(dbs):
    a = _adaylar(dbs)
    assert a["ALM 101"].onceki_duzey == "" and a["ALM 201"].onceki_duzey == "ALM 102 German II"
    assert a["ALM 101"].score > a["ALM 102"].score and "ALM 101 German I dersinin devamı" in a["ALM 102"].reasons
    assert round(sum(p["points"] for p in a["ALM 102"].parts), 1) == a["ALM 102"].score
    # Alınan düzeyin devamı normal; üst düzeyi geçen (dili bilen) de alttakine takılmıyor.
    _not(dbs[1], dbs[2], ALM_102="BB", TUR_101="CC")
    a = _adaylar(dbs)
    assert a["ALM 201"].onceki_duzey == "" and a["TUR 122"].onceki_duzey == "", "eski kodla geçilen de sayılıyor"


def test_ceviriler():
    for s in ("Birinci yarıyıl programı eksiksiz",):
        assert s in ceviri.TAM
    js = (KOK / "src/itucap/arayuz/js/06-haftalik-program.js").read_text(encoding="utf-8")
    for s in re.findall(r'"(Birinci yarıyılda [^"]+)"', js):
        assert s in ceviri.TAM, s
    for s in ("ALM 102 German II dersinin devamı", "devam dersi — ALM 101 German I alınmamış",
              "INS 4901 en az BB ile geçilmiş olmalıdır; notunuz CB"):
        assert any(re.match(k, s) for k, _ in ceviri.KALIPLAR), s


_CANLI = r'''
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
out, hata = {}, []
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1280, "height": 900}, timezone_id="Europe/Istanbul", locale="tr-TR")
    pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-24T10:00:00+03:00"))
    pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(300)
    NOT = "() => { renderModes(); return document.querySelector('#modeNote').innerText; }"
    out["sonraki"] = pg.evaluate(NOT)
    pg.evaluate("DATA.donem = 1; DATA.donemSource = 'beyan'; DATA.sinif = {...DATA.sinif, kayitNeden: ''}")
    out["ilk"] = [pg.evaluate("i => { useMode(i); return [M().key, document.querySelector('#modeNote').innerText]; }", i)
                  for i in range(pg.evaluate("DATA.modes.length"))]
    out["gno"] = ["GNO" in pg.evaluate("bugunDurumHTML()"), "GNO" in pg.evaluate("bugunSorHTML(SIMDI(), [])")]
    pg.evaluate("DATA.gpa = {value: 0, credits: 0}")
    out["notsuz"] = ["GNO" in pg.evaluate("bugunDurumHTML()"), "GNO" in pg.evaluate("bugunSorHTML(SIMDI(), [])")]
    out["lab"] = pg.evaluate("""[["FIZ 101"], ["FIZ 101E"], []].map(x => essartEksikleri([...x, "FIZ 101EL"].map(course => ({course})),
      [{course: "FIZ 101EL", coreqRequires: ["FIZ 101"]}, {course: "FIZ 101"}, {course: "FIZ 101E"}]).length)""")
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


def test_CANLI():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    o = v["o"]
    assert "Birinci yarıyılda" not in o["sonraki"]
    ilk = dict(o["ilk"])
    assert "ileriyi görmek içindir" in ilk["all"] and "tamamını almanız gerekir" in ilk["term"], ilk
    assert o["gno"] == [True, True] and o["notsuz"] == [False, False], "notu olmayan öğrenciye GNO 0.00 yazılmamalı"
    assert o["lab"] == [0, 0, 1]
