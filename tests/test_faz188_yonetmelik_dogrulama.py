"""Faz 188 — Faz 177 kurallarının güncel yönetmelik metniyle karşılaştırılması.

Kaynak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği (RG 11/07/2016-29767,
değişiklikler 04/12/2023'e kadar), kullanıcının yüklediği PDF.

* İngilizce oranı MADDE 14/4 ve 31/1'de (MADDE 16 ön koşul maddesi).
* %100 programında "Türkçe verilmesi zorunlu dersler hariç": ATA/TUR orana girmiyor.
* 95 kredi bitirme kapısı yönetmelikte yok: 15/1-c dördüncü sınıf eşiği; not bunu söylüyor.
* Staj gün sayısı ve yatay geçiş eşikleri yönetmelikte yok: doğrulanmamış kalıyor.
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from itucap import basvuru as B  # noqa: F401  (kaynak dizgesi modülde)
from itucap import ceviri as C
from itucap import db
from itucap import policy as POL

KOK = Path(__file__).resolve().parent.parent
KURALLAR = KOK / "config" / "kurallar.toml"


def _db(tmp_path) -> sqlite3.Connection:
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.executemany(
        "INSERT INTO course(code,name,language,credits,ects) VALUES (?,?,?,?,?)",
        [("MAT 103E", "Math", "İngilizce", 4.0, 6.0),
         ("FIZ 101E", "Physics", "İngilizce", 3.0, 5.0),
         ("TUR 101", "Türk Dili I", "Türkçe", 2.0, 2.0),
         ("ATA 101", "Atatürk İlkeleri I", "Türkçe", 2.0, 2.0),
         ("MAT 104", "Matematik II", "Türkçe", 4.0, 6.0)])
    con.executemany("INSERT INTO program(code,name,faculty,level) VALUES (?,?,?,?)",
                    [("BLGE", "Bilgisayar (%100)", "BB", "lisans"),
                     ("BLG", "Bilgisayar", "BB", "lisans")])
    con.executemany("INSERT INTO plan(id,program_code,plan_type,title) VALUES (?,?,?,?)",
                    [(1, "BLGE", "lisans", "BLGE"), (2, "BLG", "lisans", "BLG")])
    satirlar = []
    for plan in (1, 2):
        for i, (kod, kr) in enumerate([("MAT 103E", 4.0), ("FIZ 101E", 3.0),
                                       ("TUR 101", 2.0), ("ATA 101", 2.0)]):
            satirlar.append((plan, 1, "REQUIRED", kod, kr, i))
    con.executemany(
        """INSERT INTO plan_slot(plan_id,term_no,slot_kind,course_code,credits,position)
           VALUES (?,?,?,?,?,?)""", satirlar)
    con.commit()
    return con


NOTLAR = {"MAT 103E": "AA", "FIZ 101E": "BB", "TUR 101": "BB", "ATA 101": "CC"}


def test_yuzde100_turkce_zorunlu_dersler_oran_disinda(tmp_path):
    con = _db(tmp_path)
    d = POL.ingilizce_kredi_durumu(con, 1, "BLGE", NOTLAR, equivalences=[], path=KURALLAR)
    assert d["mode"] == "yuzde100"
    assert d["totalCredits"] == 7.0            # TUR 101 + ATA 101 sayılmıyor
    assert d["englishDone"] == 7.0 and d["currentRatio"] == 100.0
    assert d["ok"] is True                     # eskiden TUR/ATA yüzünden hep False
    assert "MADDE 14/4" in d["source"]


def test_yuzde30_programinda_turkce_dersler_toplamda(tmp_path):
    con = _db(tmp_path)
    d = POL.ingilizce_kredi_durumu(con, 2, "BLG", NOTLAR, equivalences=[], path=KURALLAR)
    assert d["mode"] == "yuzde30"
    assert d["totalCredits"] == 11.0           # 31/1: %30 tüm kredilerin
    assert d["englishDone"] == 7.0 and d["ok"] is True


def test_kaynaklar_guncel_maddeleri_gosteriyor(tmp_path):
    con = _db(tmp_path)
    z = POL.staj_bitirme_ozeti(con, {}, ["MAT 103E"], 10.0, path=KURALLAR)
    assert z["verified"] is False              # iş günü yönetmelikte yok
    assert "15/1-c" in z["source"] and "31/1" in z["source"]
    assert "dördüncü sınıf" in z["note"]
    yon = KURALLAR.read_text(encoding="utf-8")
    assert "Yönetmeliği MADDE 16" not in yon
    assert "MADDE 12" in Path(B.__file__).read_text(encoding="utf-8")


def test_yeni_staj_notu_cevrili():
    z = POL.staj_bitirme_ozeti.__doc__ or ""
    assert "4901" in z
    import tomllib
    notu = tomllib.loads(KURALLAR.read_text(encoding="utf-8"))["staj_ve_bitirme"]["aciklama"]
    assert notu in C.TAM
