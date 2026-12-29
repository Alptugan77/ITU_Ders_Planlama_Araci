"""Faz 318 — bu dönem denkliğiyle alınan ders yol haritasında ikinci kez yazılmıyor.

128 programda planını harfiyen izleyen örnek öğrenci (29.12.2026): ARC'ta 3.
yarıyılın dört dersi MIM koduyla açılıyor, öneri onları koyuyor, harita ise
ARC kodlarını bir de gelecek Güz'e yazıyor ve mezuniyeti geciktiriyordu.
"""
from itucap import rules as R
from test_faz57_yol_haritasi import _katalog, _kur, _yer

DERSLER = [("ARC 209E", 3, None), ("MIM 209E", 3, None),
           ("ARC 310E", 3, "ARC 209E MIN DD"), ("EKO 201E", 3, None)]
PLAN = [("ARC 209E", 5), ("ARC 310E", 6), ("EKO 201E", 7)]


def _bu(kod, kredi=3):
    return {"course": kod, "credits": kredi, "slotId": 0, "role": "ANADAL"}


def test_DENKLIKLE_alinan_ders_iki_kez_yazilmiyor(tmp_path):
    con = _katalog(tmp_path / "a", DERSLER, plan=PLAN)
    esd = [R.Equivalence(1, "ARC 209E", (("MIM 209E", "DD"),), "official", True)]
    assert "ARC 209E" in _yer(_kur(con, bu_donem=[_bu("MIM 209E")]))      # denklik yok: iki ayrı ders
    h = _kur(con, bu_donem=[_bu("MIM 209E")], equivalences=esd)
    yer = _yer(h)
    assert "ARC 209E" not in yer, yer
    assert yer["MIM 209E"] == 0 and yer["ARC 310E"] == 1, yer    # zincir de hemen sürüyor


def test_IKI_DERSLIK_denklik_yarim_kalinca_ders_duruyor(tmp_path):
    """A + B ≡ C: bu dönem yalnız A alınıyorsa C karşılanmış sayılmaz; B geçilmişse sayılır."""
    con = _katalog(tmp_path / "b", [*DERSLER, ("MIM 208E", 3, None)], plan=PLAN)
    esd = [R.Equivalence(1, "ARC 209E", (("MIM 209E", "DD"), ("MIM 208E", "DD")), "official", True)]
    assert "ARC 209E" in _yer(_kur(con, bu_donem=[_bu("MIM 209E")], equivalences=esd))
    assert "ARC 209E" not in _yer(_kur(con, bu_donem=[_bu("MIM 209E")], equivalences=esd,
                                       grades={"MIM 208E": "BB"}))
