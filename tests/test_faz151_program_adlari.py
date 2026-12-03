"""Faz 151 — denetim W7: planı olup adı olmayan programlar.

Gerçek katalogda ECN, SEC, VBA ve YZV'nin ÇAP planları var ama `program`
tablosunda satırları yok; OBS bu bölümleri yalnız İngilizce programla
(ECNE, SECE, VBAE, YZVE) listeliyor. Ayarlar ve ÇAP taraması "adı katalogda
yok" yazıyordu. Ad uydurulmuyor: kodun dil eşinin adı kullanılıyor.
"""
import pathlib
import sqlite3

import pytest

from itucap import basvuru as B
from itucap import db
from itucap import plans as PL


@pytest.fixture(autouse=True)
def no_real_waivers(monkeypatch, tmp_path):
    from itucap import declared
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")


def _katalog(yol: pathlib.Path):
    con = db.connect(yol, "schema.sql")
    con.executemany("INSERT INTO program(code,name,level) VALUES (?,?,?)", [
        ("BLG", "Bilgisayar Mühendisliği Lisans", "LS"),
        ("ECNE", "Ekonomi (İngilizce) Lisans", "LS"),
        ("ECN_YD", "Ekonomi (Yandal)", "YD")])
    con.executemany(
        """INSERT INTO plan(id,program_code,plan_type,title,host_program_code,source)
           VALUES (?,?,?,?,?,'obs')""",
        [(1, "ECN", "cap", "BLG_ECN ÇAP Programı", "BLG"),
         (2, "XYZ", "cap", "BLG_XYZ ÇAP Programı", "BLG"),     # eşi de yok
         (3, "ECN_YD", "yandal", "Ekonomi (Yandal)", None)])
    con.executemany("INSERT INTO plan_slot(plan_id,slot_kind,course_code,credits,position)"
                    " VALUES (?,'REQUIRED',?,3,0)", [(1, "ECN 101"), (2, "XYZ 101"), (3, "ECN 201")])
    con.execute("INSERT INTO plan_host_program(plan_id,program_code,obs_code) VALUES (1,'BLG','BLG_LS')")
    con.execute("INSERT INTO plan_host_program(plan_id,program_code,obs_code) VALUES (2,'BLG','BLG_LS')")
    con.commit()
    con.row_factory = sqlite3.Row
    return con


def test_dil_esinin_adi_kullaniliyor(tmp_path):
    con = _katalog(tmp_path / "ref.sqlite3")
    ad = PL.program_adlari(con)
    assert ad["ECN"] == "Ekonomi (İngilizce) Lisans"
    assert ad["BLG"] == "Bilgisayar Mühendisliği Lisans"
    assert "XYZ" not in ad, "eşi olmayan koda ad uydurulmamalı"
    assert PL.program_adlari(con, "YD") == {"ECN_YD": "Ekonomi (Yandal)"}
    assert "ECN" in PL.program_adlari(con, "LS")


def test_tablo_yoksa_bos_sozluk():
    assert PL.program_adlari(sqlite3.connect(":memory:")) == {}


def test_cap_taramasi_adi_gosteriyor(tmp_path):
    con = _katalog(tmp_path / "ref.sqlite3")
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    ucon.execute("INSERT INTO student(id,label) VALUES (1,'ben')")
    ucon.commit()
    s = B.survey(con, ucon, 1, "cap", exclude={"BLG"}, anadal="BLG")
    adlar = {o.program_code: o.program_name for o in s.options}
    assert adlar["ECN"] == "Ekonomi (İngilizce) Lisans"
    assert adlar["XYZ"] == ""


def test_sunucu_listeleri_ayni_kaynaktan():
    kaynak = (pathlib.Path(PL.__file__).parent / "server.py").read_text(encoding="utf-8")
    assert kaynak.count("program_adlari(self.con)") == 2
    assert "SELECT DISTINCT p.program_code, COALESCE" not in kaynak, "kod ad diye verilmemeli"
