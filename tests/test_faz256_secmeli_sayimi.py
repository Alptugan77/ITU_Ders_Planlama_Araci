"""Faz 256 — geçilen bir seçmeli yalnız BİR yuva doldurur.

Seçmeli havuzlar örtüşüyor: aynı ders planda birkaç yuvada seçenek. Yuva tek
başına sorulduğunda ("seçeneklerinden biri geçildi mi?") bir MT seçmelisini
geçen öğrencinin bütün MT yuvaları dolu görünüyordu.
"""
import itertools
import random

import pytest

from itucap import ceviri, db, prereq as P, recommend as REC, rules as R, student as S
from itucap import ui as UI


@pytest.fixture()
def dbs(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    dersler = ["ZOR 101", "MTA 301", "MTA 302", "MTA 303", "MTA 304", "MTA 304E", "ITB 201", "ITB 202", "ESK 301"]
    con.executemany("INSERT INTO course(code,name,credits,ects) VALUES (?,?,3,5)", [(k, k) for k in dersler])
    for pid, tur, kod in ((1, "lisans", "EHB"), (2, "cap", "KOM")):
        con.execute("INSERT INTO plan(id,program_code,plan_type,title,source) VALUES (?,?,?,'p','itu-helper')", (pid, kod, tur))
    con.execute("INSERT INTO plan_slot(id,plan_id,slot_kind,course_code,position,term_no) VALUES (10,1,'REQUIRED','ZOR 101',0,1)")
    for sid, pid, donem, kat, secenek in (
            (11, 1, 5, "MT", ["MTA 301", "MTA 302"]),
            (12, 1, 7, "MT", ["MTA 301", "MTA 302", "MTA 303", "MTA 304", "MTA 304E", "ZOR 101"]),
            (13, 1, 8, "MT", ["MTA 301", "MTA 302", "MTA 303", "MTA 304", "MTA 304E"]),
            (14, 1, 6, "ITB", ["ITB 201", "ITB 202"]),
            (21, 2, None, "MT", ["MTA 301", "MTA 303"])):
        con.execute("""INSERT INTO plan_slot(id,plan_id,slot_kind,pool_category,pool_label_raw,position,term_no)
                       VALUES (?,?,'ELECTIVE_POOL',?,?,?,?)""", (sid, pid, kat, f"{kat} {donem}", sid, donem))
        con.executemany("INSERT INTO pool_option VALUES (?,?)", [(sid, k) for k in secenek])
    for i, k in enumerate(dersler):
        con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled) VALUES (?,?,40,0)", (str(20000 + i), k))
        con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES (?,'EHB')", (str(20000 + i),))
    con.commit()
    P.parse_all(con)
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    return con, ucon, S.ensure_student(ucon)


def _dolu(con, notlar, plan=1, eqs=None):
    return {sid: f.course for sid, f in R.plan_yuvalari(con, plan, notlar, eqs).items() if f.satisfied}


def test_BIR_DERS_BIR_YUVA(dbs):
    con, *_ = dbs
    assert _dolu(con, {"MTA 301": "CB"}) == {11: "MTA 301"}
    ilerleme = R.plan_progress(con, 1, {"MTA 301": "CB"})
    assert ilerleme["slots_done"] == 1 and set(ilerleme["open_slots"]) == {10, 12, 13, 14}
    assert not R.slot_satisfied(con, 12, {"MTA 301": "CB"}).satisfied
    # Yarıyıl tahmini de: 5. yarıyılın seçmelisi öğrenciyi 8. yarıyıla taşımıyor.
    assert R.infer_term(con, 1, {"MTA 301": "CB"}) == 5


def test_ESLESTIRME_EN_COK_YUVAYI_DOLDURUYOR(dbs):
    """MTA 301 ilk yuvaya oturmuşken yalnız oraya uyan MTA 302 gelirse yer açılıyor."""
    con, *_ = dbs
    d = _dolu(con, {"MTA 303": "BB", "MTA 301": "CB", "MTA 302": "CC"})
    assert set(d) == {11, 12, 13} and sorted(d.values()) == ["MTA 301", "MTA 302", "MTA 303"]


def test_ZORUNLU_YUVAYI_DOLDURAN_SECMELIYE_SAYILMIYOR(dbs):
    con, *_ = dbs
    assert _dolu(con, {"ZOR 101": "BB"}) == {10: "ZOR 101"}


def test_IKI_DILI_VE_DENKLIGI_TEK_DERS(dbs):
    con, *_ = dbs
    assert set(_dolu(con, {"MTA 304": "CC", "MTA 304E": "BB"})) == {12}, "iki dili de geçilen ders tek ders"
    eqs = [R.Equivalence(1, "MTA 303", (("ESK 301", "DD"),), "official", True),
           R.Equivalence(2, "MTA 304", (("ESK 301", "DD"),), "official", True)]
    d = R.plan_yuvalari(con, 1, {"ESK 301": "BB"}, eqs)
    dolu = {k: v for k, v in d.items() if v.satisfied}
    assert set(dolu) == {12} and dolu[12].via_equivalence in (1, 2), "tek ders, iki denklik: bir yuva"
    # Kendi kodunu da geçmişse iki ayrı ders var.
    assert len(_dolu(con, {"ESK 301": "BB", "MTA 303": "CC"}, eqs=eqs)) == 2


def test_ANADAL_VE_CAP_AYRI_SAYILIYOR(dbs):
    """Ortak ders iki programda da sayılır; kural plan içinde."""
    con, *_ = dbs
    assert _dolu(con, {"MTA 301": "CB"}, plan=2) == {21: "MTA 301"} and _dolu(con, {"MTA 301": "CB"}) == {11: "MTA 301"}


def test_YUVASI_KALMAYAN_SECMELI_SOYLENIYOR(dbs):
    con, *_ = dbs
    s = R.plan_progress(con, 1, {"ITB 201": "BB", "ITB 202": "CC"})
    assert s["slots_done"] == 1 and s["surplus"] == ["ITB 202"]
    assert R.plan_progress(con, 1, {"MTA 301": "BB"})["surplus"] == []


def test_ADAYLAR_KALAN_YUVALAR_ICIN_GELIYOR(dbs):
    """Eskiden bir MT seçmelisi geçilince aday listesinde hiç MT kalmıyordu."""
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry("ZOR 101", "BB"), S.make_entry("MTA 301", "CB")])
    adaylar = {c.course: set(c.slot_ids) for c in REC.candidates(con, ucon, sid, 1, None, "EHB", "", {"EHB"})}
    assert {"MTA 302", "MTA 303", "ITB 201"} <= set(adaylar) and "MTA 301" not in adaylar
    assert adaylar["MTA 302"] == {12, 13}, "dolu yuva seçenek olarak kalmamalı"


def test_KABA_KUVVETLE_AYNI(dbs):
    """200 rastgele geçmiş: dolan yuva sayısı bütün dağıtımların en iyisi."""
    con, *_ = dbs
    rnd = random.Random(256)
    havuz = {sid: {r[0] for r in con.execute("SELECT course_code FROM pool_option WHERE slot_id=?", (sid,))}
             for sid in (11, 12, 13, 14)}
    dersler = ["MTA 301", "MTA 302", "MTA 303", "MTA 304", "ITB 201", "ITB 202"]
    for _ in range(200):
        g = {k: rnd.choice(["AA", "DD", "FF"]) for k in rnd.sample(dersler, rnd.randint(0, 6))}
        gecti = [k for k, v in g.items() if v != "FF"] + [None] * 4
        en_iyi = max(sum(k in havuz[s] for s, k in zip(havuz, p, strict=True) if k) for p in itertools.permutations(gecti, 4))
        d = _dolu(con, g)
        assert len(d) == en_iyi and len(set(d.values())) == len(d), g


def test_ARAYUZ_VE_CEVIRI():
    assert "Bu planda sayılmayan seçmeli (yuvası dolu):" in UI.uygulama_js()
    for metin in ("Bu planda sayılmayan seçmeli (yuvası dolu):", "Geçilen her seçmeli artık bir kez sayılıyor"):
        assert metin in ceviri.TAM, metin
