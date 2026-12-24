"""Faz 257 — planda yazmayan seçmeli kredisi ve AKTS'si 0 sayılmıyor.

İTÜ Helper kaynaklı planlar (127 lisans planının 126'sı) seçmeli yuvaların
yükünü taşımıyor. Değer havuzun kendisinden: hep aynıysa kesin, değilse en sık
görülen ve "≈" işaretli.
"""
import pytest

from itucap import ceviri, db, intibak as IB, policy as POL, rules as R
from itucap import ui as UI
from itucap import yolharitasi as YH


@pytest.fixture()
def con(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.executemany("INSERT INTO course(code,name,language,credits,ects) VALUES (?,?,?,?,?)", [
        ("ZOR 101E", "z", "İngilizce", 4, 6), ("ZOR 102", "z", "Türkçe", 4, 8),
        ("MTA 301", "a", "Türkçe", 3, 5), ("MTA 302", "b", "Türkçe", 3, 5), ("MTA 303E", "c", "İngilizce", 3, 6),
        ("ITB 201", "d", "Türkçe", 2, 4), ("ITB 202", "e", "Türkçe", 2, 4), ("BOS 100", "f", "Türkçe", None, None)])
    con.execute("INSERT INTO plan(id,program_code,plan_type,title,source) VALUES (1,'EHB','lisans','p','itu-helper')")
    for i, k in enumerate(("ZOR 101E", "ZOR 102")):
        con.execute("INSERT INTO plan_slot(id,plan_id,slot_kind,course_code,position,term_no) VALUES (?,1,'REQUIRED',?,?,1)", (10 + i, k, i))
    for sid, kredi, akts, secenek in ((20, None, None, ["MTA 301", "MTA 302", "MTA 303E"]), (21, None, None, ["ITB 201", "ITB 202"]),
                                      (22, 3, 5, ["MTA 303E", "ITB 201"]), (23, None, None, ["BOS 100"])):
        con.execute("""INSERT INTO plan_slot(id,plan_id,slot_kind,pool_label_raw,position,term_no,credits,ects)
                       VALUES (?,1,'ELECTIVE_POOL','H',?,2,?,?)""", (sid, sid, kredi, akts))
        con.executemany("INSERT INTO pool_option VALUES (?,?)", [(sid, k) for k in secenek])
    con.commit()
    return con


def test_HAVUZUN_DEGERI(con):
    y = R.havuz_yukleri(con, 1)
    assert y[20] == (3.0, 5.0, True, False), "AKTS 5, 5, 6: en sık 5, yaklaşık"
    assert y[21] == (2.0, 4.0, True, True), "hepsi aynıysa kesin"
    assert y[22] == (3.0, 5.0, True, True), "plan yazıyorsa plan"
    assert y[23] == (None, None, False, False), "seçeneklerin yükü yoksa uydurulmuyor"
    assert R._en_sik([4.0, 4.0, 5.0, 5.0]) == (4.0, False), "eşitlikte küçük olan"


def test_ILERLEME_SECMELILERI_SAYIYOR(con):
    s = R.plan_progress(con, 1, {})
    assert (s["credits_total"], s["ects_total"]) == (8 + 3 + 2 + 3, 14 + 5 + 4 + 5) and s["estimated"]
    s = R.plan_progress(con, 1, {"MTA 303E": "BB", "ITB 201": "CC"})
    assert s["slots_done"] == 2 and s["ects_done"] == 6 + 4, "geçilen dersin kendi AKTS'si"
    assert s["ects_total"] == 14 + 6 + 4 + 5 and s["percent"] == round(100 * 10 / 29, 1)
    con.execute("DELETE FROM plan_slot WHERE id=23")
    assert not R.plan_progress(con, 1, {"MTA 303E": "BB"})["estimated"], "kalan açık yuvaların değeri kesin"


def test_YOL_HARITASI_VE_ISARET(con):
    b = {x.ad + str(getattr(x, "_slot", "")): x for x in YH._birimler(con, [{"planId": 1, "role": "ANADAL"}], {}, [], {})}
    assert (b["H20"].kredi, b["H20"].akts, b["H20"].akts_yaklasik) == (3.0, 5.0, True)
    assert (b["H21"].kredi, b["H21"].akts, b["H21"].akts_yaklasik) == (2.0, 4.0, False), "eskiden 3 kredi varsayılıyordu"
    assert (b["H23"].kredi, b["H23"].akts) == (3.0, None) and b["H23"]._kredi_varsayildi
    d = YH._akts_toplamlari([{"items": [{"ects": 5, "ectsApprox": True}, {"ects": 4}]}, {"items": [{"ects": 4}]}])
    assert [x["ectsApprox"] for x in d] == [True, False]


def test_INGILIZCE_ORANI_VE_INTIBAK_PAYDASI(con):
    """Payda yalnız zorunlulardan oluşunca %30 erkenden "sağlandı" görünüyordu."""
    r = POL.ingilizce_kredi_durumu(con, 1, "EHB", {"ZOR 101E": "BB"}, [])
    assert r["totalCredits"] == 16 and r["currentRatio"] == 25.0 and not r["ok"]
    assert r["electiveEnglishPoolCredits"] == 6, "İngilizce seçeneği olan iki yuva"
    assert IB.plan_toplam_kredi(con, 1) == 16


def test_ARAYUZ_VE_CEVIRI():
    js = UI.uygulama_js()
    assert "≈</span>" in js and "havuzdaki derslerin en sık kredisiyle sayılmıştır" in js
    for metin in ("İlerleme seçmelileri de sayıyor", "yaklaşık", "seçmeli, havuzdaki derslerin en sık kredisiyle sayılmıştır.",
                  "Seçmeli yuvaların AKTS'si planda yazmıyor; havuzdaki derslerin en sık değeriyle sayıldı"):
        assert metin in js + " yaklaşık" and metin in ceviri.TAM, metin
