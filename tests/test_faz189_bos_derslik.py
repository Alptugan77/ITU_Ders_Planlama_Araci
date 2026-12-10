"""Faz 189 — boş derslik bulucu."""
from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

import pytest

from itucap import bos_derslik as BD
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def con():
    c = sqlite3.connect(":memory:")
    c.executescript("""
        CREATE TABLE lesson(crn TEXT PRIMARY KEY, course_code TEXT, teaching_method TEXT);
        CREATE TABLE lesson_meeting(id INTEGER PRIMARY KEY, crn TEXT, day_of_week INTEGER,
            start_min INTEGER, end_min INTEGER, room TEXT, building TEXT);
        CREATE TABLE building(code TEXT PRIMARY KEY, name TEXT, campus TEXT);
        INSERT INTO building VALUES ('EEB','Elektrik-Elektronik Binası','Ayazağa Yerleşkesi');
        INSERT INTO lesson VALUES ('1','BLG 101E','Physical (Face to face)'),
                                  ('2','MAT 103','Physical (Face to face)'),
                                  ('3','FIZ 101','Physical (Face to face)'),
                                  ('4','KIM 101','Virtual (Online)'),
                                  ('5','EHB 999','Ek Sınav'),
                                  ('6','ING 112','Physical (Face to face)');
        -- Salı (2): D101 08:30-11:30 ve 14:30-16:30; D102 yalnız pazartesi.
        INSERT INTO lesson_meeting(crn,day_of_week,start_min,end_min,room,building) VALUES
            ('1',2,510,690,'D101','EEB'), ('2',2,870,990,'D101','EEB'),
            ('3',1,510,690,'D102','EEB'),
            ('4',2,600,700,'D103','EEB'),            -- çevrimiçi: derslik tutmuyor
            ('5',2,600,700,'D104','EEB'),            -- ek sınav: sayılmıyor
            ('6',2,600,700,'--','EEB'),              -- derslik ilan edilmemiş
            ('6',2,600,700,'A1','undeclared');
    """)
    return c


def test_dolu_ve_bos_ayrimi(con):
    r = BD.bos_derslikler(con, 2, 600)            # Salı 10:00
    eeb = r["binalar"][0]
    assert eeb["kod"] == "EEB" and eeb["dolu"] == 1
    assert [o["oda"] for o in eeb["bos"]] == ["D102"]
    assert r["odaToplam"] == 2 and r["bosToplam"] == 1
    # Çevrimiçi ve sınav şubesinin dersliği bilinen derslik sayılmıyor.
    assert all(o["oda"] not in ("D103", "D104") for o in eeb["bos"])


def test_ne_zamana_kadar_bos(con):
    r = BD.bos_derslikler(con, 2, 12 * 60)        # Salı 12:00, D101 14:30'da dolacak
    oda = {o["oda"]: o for o in r["binalar"][0]["bos"]}
    assert oda["D101"]["kadar"] == 870 and oda["D101"]["sure"] == 150
    assert oda["D101"]["sonraki"] == "MAT 103"
    assert oda["D102"]["kadar"] is None            # gün sonuna kadar
    # Uzun boşluk önce.
    assert [o["oda"] for o in r["binalar"][0]["bos"]] == ["D102", "D101"]


def test_en_az_suresi(con):
    r = BD.bos_derslikler(con, 2, 12 * 60, en_az=180)
    assert [o["oda"] for o in r["binalar"][0]["bos"]] == ["D102"]


def test_ilansiz_ders_isaretleniyor(con):
    eeb = BD.bos_derslikler(con, 2, 620)["binalar"][0]
    assert eeb["ilansiz"] == ["ING 112"]
    assert BD.bos_derslikler(con, 2, 800)["binalar"][0]["ilansiz"] == []


def test_bina_suzgeci_ve_liste(con):
    assert BD.bos_derslikler(con, 2, 600, bina="YOK")["binalar"] == []
    liste = BD.bina_listesi(con)
    assert liste == [{"kod": "EEB", "ad": "Elektrik-Elektronik Binası",
                      "kampus": "Ayazağa Yerleşkesi", "oda": 2}]


@pytest.mark.parametrize("gun,dk", [(0, 600), (8, 600), (2, -1), (2, 1440)])
def test_gecersiz_girdi(con, gun, dk):
    with pytest.raises(ValueError):
        BD.bos_derslikler(con, gun, dk)


def test_uc_ve_arayuz_bagli():
    from itucap import server
    assert "/api/bosderslik" in server.READ_ONLY_PATHS
    kaynak = UI.kaynak()
    assert 'id="bosDerslikBtn"' in kaynak
    assert "function bosDerslikDialog" in kaynak
    assert "Boş derslik bul" in kaynak
    sys.path.insert(0, str(ROOT / "tools"))
    import site_kur
    assert "bos_derslik" in site_kur.ENGINE


def test_ingilizce_karsiliklar():
    from itucap import ceviri
    tam = ceviri.paket()["tam"]
    for t in ("Boş derslik", "Boş derslik bul", "gün sonuna kadar",
              "haftada az kullanılıyor, kilitli olabilir"):
        assert t in tam
    kal = [k for k, _ in ceviri.KALIPLAR]
    assert any("derslikten" in k for k in kal)
