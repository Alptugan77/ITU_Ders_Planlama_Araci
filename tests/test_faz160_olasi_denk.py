"""Faz 160 — olası haftalık programda saati bilinmeyen dersin yerine denki.

Kullanıcı 03.12.2026: "ders saati bilinmeyenleri denk derslerden bul ve seç
yol haritası için".
"""
import pathlib

import pytest

from itucap import recommend as REC
from itucap import ui as UI
from itucap import yolharitasi as YH

KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def _sube(crn, ders, gun, bas, son):
    return REC.Section(crn, ders, None, 30, 0,
                       (REC.Meeting(gun, bas, son, "101", "EEB", None),))


@pytest.fixture
def katalog(monkeypatch):
    subeler = {
        "AAA 101": [],                                   # saati bilinmiyor
        "BBB 101": [_sube("1", "BBB 101", 1, 510, 630)],  # AAA 101'in denki
        "CCC 101": [_sube("2", "CCC 101", 2, 510, 630)],
        "DDD 101": [],                                   # saati bilinmiyor, denk yok
        "EEE 101": [_sube("3", "EEE 101", 2, 540, 660)],  # CCC ile çakışan denk
    }
    monkeypatch.setattr(REC, "load_sections",
                        lambda con, ders, izinli: list(subeler.get(ders, [])))
    return subeler


def _olasi(dersler, denkler):
    # Aynı mevsim ("bu"): katalog bağlantısı kullanılmıyor.
    return YH.olasi_program(None, "202610", "202710", dersler, {"X"}, (), denkler)


def test_saati_bilinmeyen_ders_denkiyle_yerlesiyor(katalog):
    o = _olasi(["AAA 101", "CCC 101", "DDD 101"], {"AAA 101": ["BBB 101"]})
    assert o["substitutes"] == [{"course": "AAA 101", "with": "BBB 101"}]
    s = {x["course"]: x for x in o["sections"]}
    assert s["BBB 101"]["for"] == "AAA 101" and "for" not in s["CCC 101"]
    assert o["noTime"] == ["DDD 101"] and o["clash"] == []


def test_denk_asil_dersi_yerinden_etmiyor(katalog):
    """★ Eşit sayıda ders yerleşiyorsa asıl ders denkten önce gelir; denenen
    denk "çakışıyor" uyarısında söyleniyor."""
    o = _olasi(["AAA 101", "CCC 101"], {"AAA 101": ["EEE 101"]})
    assert [x["course"] for x in o["sections"]] == ["CCC 101"]
    assert o["clash"] == ["AAA 101"] and o["substitutes"] == []
    assert o["triedEquivalents"] == {"AAA 101": ["EEE 101"]}


def test_donemde_olan_ders_denk_sayilmiyor(katalog):
    o = _olasi(["AAA 101", "BBB 101"], {"AAA 101": ["BBB 101"]})
    assert o["substitutes"] == [] and o["noTime"] == ["AAA 101"]
    assert [x["course"] for x in o["sections"]] == ["BBB 101"]


def test_denksiz_cagri_eskisi_gibi(katalog):
    o = YH.olasi_program(None, "202610", "202710", ["AAA 101", "CCC 101"], {"X"})
    assert o["noTime"] == ["AAA 101"] and o["substitutes"] == []


def test_arayuz_baglantisi():
    assert "R.load_equivalences(con)" in KAYNAK
    for parca in ("o.substitutes", "olasidenk", "triedEquivalents", "yerine (resmî denk)"):
        assert parca in KAYNAK, parca
