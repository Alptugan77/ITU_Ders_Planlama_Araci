"""Faz 320 — Türkçe programın plan dersi yalnız İngilizce şubeyle açılıyorsa.

Türkçe Bilgisayar Mühendisliği'nin planı "BLG 223" yazıyor; 2026-2027 Güz'de
açılan ve BLG'ye ayrılmış tek şube BLG 223E. Araç "bu dönem şube açılmamıştır"
diyordu, dersi önermiyordu, BLG 223E'yi geçen öğrenciye yuvayı boş gösteriyordu
(29.12.2026, gerçek katalog: 40 Türkçe programda 115 plan dersi).
"""
import pytest

from itucap import prereq as P, recommend as REC
from itucap import rules as R, sequence as SEQ
from test_faz57_yol_haritasi import _katalog, _kur

BAHAR = "202420"


@pytest.fixture()
def con(tmp_path):
    c = _katalog(tmp_path / "k", [("BIL 223", 3, None), ("BIL 223E", 3, None), ("BIL 312", 3, None),
                                  ("BIL 312E", 3, None), ("BIL 402", 5, None),
                                  ("BIL 351", 3, None), ("BIL 351E", 4, None)],
                 plan=[("BIL 223", 5), ("BIL 312", 6), ("BIL 402", 8), ("BIL 351", 5)])
    c.execute("DELETE FROM lesson")
    return c


def _sube(con, crn, kod, *programlar, donem=None):
    if donem:
        con.execute("INSERT INTO ref_lesson(term,crn,course_code) VALUES (?,?,?)", (donem, crn, kod))
        con.executemany("INSERT INTO ref_allowed_program(term,crn,program_code) VALUES (?,?,?)",
                        [(donem, crn, p) for p in programlar])
        return
    con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled) VALUES (?,?,50,0)", (crn, kod))
    con.executemany("INSERT INTO lesson_allowed_program(crn,program_code) VALUES (?,?)",
                    [(crn, p) for p in programlar])


def test_KANIT_sube_listesi(con):
    assert R.yuva_esi(con, 1, "BIL 223") is None                     # hiç şube yok
    _sube(con, "1", "BIL 223E", "AAAE", "BBB")
    assert R.yuva_esi(con, 1, "BIL 223") is None                     # kardeş ve yabancı program yetmez
    _sube(con, "2", "BIL 223E", "AAA")
    assert R.yuva_esi(con, 1, "BIL 223") == "BIL 223E"
    assert R.yuva_esi(con, 1, "BIL 223E") is None                    # ters yön yok
    _sube(con, "3", "BIL 351E", "AAA")
    assert R.yuva_esi(con, 1, "BIL 351") is None                     # kredisi farklı: aynı ders değil
    assert R.yuva_esi(con, None, "BIL 223") is None and R.yuva_esi(con, 99, "BIL 223") is None
    _sube(con, "4", "BIL 312E", "AAA_LS", donem=BAHAR)
    assert R.yuva_esi(con, 1, "BIL 312") == "BIL 312E"               # geçen Bahar'ın şubesi de kanıt


def test_LABORATUVARDA_da_ters_yon_yok(tmp_path):
    # Dil eki "KIM 104EL"de sonda değil: İngilizce programın labını Türkçe lab
    # kapatıyordu, ÇAP planında bile (kural Faz 92'den beri yalnız TR → EN).
    c = _katalog(tmp_path / "k", [("KIM 104L", 1, None), ("KIM 104EL", 1, None)],
                 plan=[("KIM 104EL", 2)])
    _sube(c, "7", "KIM 104L", "AAA")
    _sube(c, "8", "KIM 104EL", "AAA")
    assert R.ingilizce_esi(c, "KIM 104L") == "KIM 104EL"
    assert R.ingilizce_esi(c, "KIM 104EL") is None
    assert R.yuva_kodlari(c, 1, {"course_code": "KIM 104EL", "alt_course_codes": None}) == ["KIM 104EL"]


def test_HIZ_izin_tablosu_bastan_sona_OKUNMUYOR(con):
    """İzin tabloları 60 bin satır; "programa açılan bütün dersler" diye sormak
    her sorguda tablonun tamamını okuyordu, bir tıklama 30 saniye sürüyordu."""
    _sube(con, "2", "BIL 223E", "AAA")
    _sube(con, "4", "BIL 312E", "AAA", donem=BAHAR)
    sorgular = []
    con.set_trace_callback(sorgular.append)
    assert R.yuva_esi(con, 1, "BIL 223") and R.yuva_esi(con, 1, "BIL 312")
    con.set_trace_callback(None)
    izin = [s for s in sorgular if "allowed_program" in s]
    assert izin
    for s in izin:
        plan = " ".join(r[3] for r in con.execute("EXPLAIN QUERY PLAN " + s))
        assert "SCAN" not in plan, (s, plan)


def test_HIZ_goruntu_boyunca_TEK_onbellek(tmp_path, monkeypatch):
    """Denklik önerileri plan yuvalarını seçmeli ders başına bir kez okuyor;
    kurulum listesi de. Önbellek yalnız `collect` boyunca açıktı."""
    from itucap import istek as IST, server as SRV
    acik = {}

    class _S(SRV.State):
        def __init__(self):
            pass

        def _goruntu(self):
            acik["goruntu"] = IST.bellek("x", lambda: 1) == IST.bellek("x", lambda: 2)
            return {}
    _S().snapshot()
    assert acik == {"goruntu": True}
    assert IST.bellek("x", lambda: 3) == 3                             # sonra kapanıyor


def test_GECILMIS_es_yuvayi_kapatiyor(con):
    g = {"BIL 223E": "CC"}
    assert R.plan_progress(con, 1, g)["slots_done"] == 0
    _sube(con, "2", "BIL 223E", "AAA")
    p = R.plan_progress(con, 1, g)
    assert p["slots_done"] == 1 and p["slot_courses"] and "BIL 223E" in p["slot_courses"].values()
    assert {s.course: s.status for s in SEQ.plan_sequence(con, 1, g)}["BIL 223"] == "DONE"


def test_YOL_HARITASI_mevsimi_ve_KODU_biliyor(con):
    _sube(con, "2", "BIL 223E", "AAA")
    _sube(con, "4", "BIL 312E", "AAA", donem=BAHAR)
    h = _kur(con, donem=5)
    yer = {i["course"]: i for t in h["terms"] for i in t["items"]}
    assert yer["BIL 312"]["openAs"] == "BIL 312E" and yer["BIL 312"]["openAsTwin"] is True
    # Bu dönem İngilizcesini alan öğrenciye ders ikinci kez yazılmıyor.
    h = _kur(con, donem=5, bu_donem=[{"course": "BIL 223E", "credits": 3, "slotId": 0, "role": "ANADAL"}])
    assert [t["index"] for t in h["terms"] for i in t["items"]
            if i["course"] in ("BIL 223", "BIL 223E")] == [0]


def test_ADAY_etiketli_ve_PLANIN_KODU_once(tmp_path, monkeypatch):
    from test_faz92_dil_esi import _adaylar, dbs
    con, ucon, sid = dbs.__wrapped__(tmp_path, monkeypatch)
    from itucap import declared
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")
    aday = {c.course: c for c in _adaylar(con, ucon, sid)}
    assert aday["GEO 303E"].es_of == "GEO 303" and "GEO 303 dersinin İngilizce şubesi" in aday["GEO 303E"].reasons
    assert not aday["EHB 222"].es_of
    tek = aday["GEO 303E"].score
    con.execute("INSERT INTO lesson(crn,course_code,capacity,enrolled,building) VALUES ('8','GEO 303',50,0,'INB')")
    con.execute("INSERT INTO lesson_allowed_program(crn,program_code) VALUES ('8','BLGE')")
    con.execute("INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,building) VALUES ('8',5,700,800,'INB')")
    con.commit()
    P.parse_all(con)
    aday = {c.course: c for c in _adaylar(con, ucon, sid)}
    assert aday["GEO 303"].score > aday["GEO 303E"].score and aday["GEO 303E"].score < tek
    for s in REC.build_schedules(list(aday.values()), max_load=30, limit=10):
        assert not {"GEO 303", "GEO 303E"} <= set(s.courses())
