"""Faz 147 — öbür mevsimin geçen yılki şube saatleri (yol haritası çakışma denetimi)."""
from __future__ import annotations

import json
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "src"))

from itucap import db, recommend as REC  # noqa: E402
from itucap.sources import onceki_donem as OD  # noqa: E402

CSV = (
    ",CRN,Course Code,Course Title,Teaching Method,Instructor,Building,Day,Time,Room,"
    "Capacity,Enrolled,Reservation Maj./Cap./Enrl.,Major Restriction,Prerequisites,"
    "Credit/Class Resc.\n"
    '0,22323,GEO 108E,Fundamentals,Virtual (Online),A,INB INB,Wednesday Wednesday,'
    '08:30/09:29 10:30/12:29,-- --,50,49,-,"GEO_LS, HTAE_LS",-,-\n'
    "1,25554,GEO 108E,Fundamentals,Ek Sınav,B,-,-,-/-,-,0,1,-,-,-,-\n"
    '2,22400,GEO 108E,Fundamentals,Physical (Face to face),C,INB,Friday,13:30/16:29,'
    '101,40,40,-,"INS_LS",-,-\n'
    "3,22500,BLG 102E,Intro,Physical (Face to face),D,EEB,Monday,09:30/12:29,1,"
    "40,40,-,-,-,-\n"
)


def test_DONEM_tarihten_ve_secim():
    assert OD.donem_tarihten("2026-04-15") == "202620"
    assert OD.donem_tarihten("2025-10-15") == "202610"
    assert OD.donem_tarihten("2026-01-15") == "" and OD.donem_tarihten("2026-07-15") == ""
    tarihler = ["2025-02-01", "2025-05-14", "2025-10-15", "2026-01-15", "2026-04-15",
                "2026-07-15", "2026-10-15"]
    # Güz'deyken: en son Bahar görüntüsü. Bahar'dayken: en son Güz.
    assert OD.gorunum_sec(tarihler, "202710") == ("2026-04-15", "202620")
    assert OD.gorunum_sec(tarihler, "202720") == ("2026-10-15", "202710")
    # Görüntü dönemin KENDİSİ ya da sonrası olamaz.
    assert OD.gorunum_sec(tarihler, "202620") == ("2025-10-15", "202610")
    assert OD.gorunum_sec(tarihler, "202630") is None and OD.gorunum_sec([], "202710") is None


def test_PARSE_ve_yukle(tmp_path):
    satir = OD.parse_csv(CSV)
    assert [s["crn"] for s in satir] == ["22323", "25554", "22400", "22500"]
    assert satir[0]["meetings"] == [(3, 510, 569), (3, 630, 749)]
    assert satir[0]["programs"] == ["GEO", "HTAE"] and satir[3]["programs"] == []
    assert satir[1]["meetings"] == []
    con = db.connect(tmp_path / "r.sqlite3", "schema.sql")
    assert OD.store(con, "202620", "2026-04-15", satir) == 4
    # Sınav hakkı ve programa kapalı şube sayılmıyor; kısıtsız şube herkese açık.
    s = REC.load_ref_sections(con, "GEO 108E", {"HTAE"}, "202620")
    assert [x.crn for x in s] == ["22323"] and len(s[0].meetings) == 2
    assert [x.crn for x in REC.load_ref_sections(con, "BLG 102E", {"HTAE"}, "202620")] == ["22500"]
    assert REC.load_ref_sections(con, "GEO 108E", {"HTAE"}, "202520") == []
    assert REC.ref_donemleri(con) == {"20": "202620"}
    # Yeniden yükleme eskisini SİLİYOR (tek görüntü).
    OD.store(con, "202610", "2025-10-15", satir[:1])
    assert REC.ref_donemleri(con) == {"10": "202610"}


def test_ESKI_katalog_tablosuz():
    con = sqlite3.connect(":memory:")
    assert REC.ref_donemleri(con) == {}
    assert REC.load_ref_sections(con, "GEO 108E", {"HTAE"}, "202620") == []


def test_BAGLANTI_statik():
    yh = (KOK / "src/itucap/yolharitasi.py").read_text(encoding="utf-8")
    assert "rk = None if saat_bilinir else ref_kodu.get(kod[4:])" in yh
    assert '"timeCheck": ("onceki" if rk else "var") if saat_bilinir else "yok"' in yh
    ui = (KOK / "src/itucap/ui.py").read_text(encoding="utf-8")
    assert 't.timeCheck === "onceki"' in ui
    pages = (KOK / ".github/workflows/pages.yml").read_text(encoding="utf-8")
    assert "python -m itucap.pipeline onceki-donem" in pages
    pl = (KOK / "src/itucap/pipeline.py").read_text(encoding="utf-8")
    assert 'sub.add_parser("onceki-donem"' in pl and "step_onceki_donem(con, settings)" in pl


_BETIK = r'''
import sys, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1] + "/src"); sys.path.insert(0, sys.argv[1] + "/tools")
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="v147-")))
from itucap import config, db, server
from itucap.sources import onceki_donem as OD

def harita():
    st = server.State(label="ben")
    r = st.snapshot()["roadmap"]
    t = [x for x in r["terms"] if x["code"] == "202720"][0]
    return {"check": t.get("timeCheck"), "src": t.get("timeSource"),
            "items": sorted(i["course"] for i in t["items"] if i["course"]),
            "def": t.get("timeDeferred"), "with": t.get("timeDeferredWith"),
            "yer": {i["course"]: x["code"] for x in r["terms"] for i in x["items"] if i["course"]},
            "mevsim": {i["course"]: [i.get("seasonSource"), i.get("season")]
                       for x in r["terms"] for i in x["items"] if i["course"]}}

o = {"once": harita()}
con = db.connect(config.REF_DB, "schema.sql")
# GEO 302E ile GEO 364E geçen Bahar AYNI saatteydi (tek şube): birlikte alınamaz.
satir = [{"crn": "1", "course": "GEO 302E", "method": "Physical", "meetings": [(2, 510, 689)], "programs": ["HTAE"]},
         {"crn": "2", "course": "GEO 364E", "method": "Physical", "meetings": [(2, 600, 749)], "programs": ["HTAE"]},
         # Planı mevsim söylemeyen ÇAP dersi geçen Bahar açılmıştı.
         {"crn": "3", "course": "BLG 311E", "method": "Physical", "meetings": [(5, 510, 689)], "programs": []}]
OD.store(con, "202620", "2026-04-15", satir); con.close()
o["sonra"] = harita()
print("SONUC:" + json.dumps(o, ensure_ascii=False))
'''


def test_HARITA_bahar_cakismasi(tmp_path):
    betik = tmp_path / "b.py"
    betik.write_text(_BETIK, encoding="utf-8")
    r = subprocess.run([sys.executable, str(betik), str(KOK)], capture_output=True,
                       text=True, timeout=300, cwd=str(tmp_path))
    assert r.returncode == 0, r.stderr[-2000:]
    o = json.loads(r.stdout.split("SONUC:", 1)[1])
    once, sonra = o["once"], o["sonra"]
    assert once["check"] == "yok", once
    assert {"GEO 302E", "GEO 364E"} <= set(once["items"]), once
    assert sonra["check"] == "onceki" and sonra["src"] == "2025-2026 Bahar", sonra
    # İkisinden biri Bahar 2027'de kalıyor, öbürü sonraki Bahar'a; gerekçe yazıyor.
    ikisi = {"GEO 302E", "GEO 364E"}
    assert len(ikisi & set(sonra["items"])) == 1, sonra
    kalan = (ikisi - set(sonra["items"])).pop()
    assert sonra["def"] == [kalan] and sonra["with"][kalan] == sorted(ikisi - {kalan}), sonra
    assert sonra["yer"][kalan] == "202820", sonra
    # Mevsim: plan susuyor. BLG 311E bu Güz ve geçen Bahar açık → iki yarıyıl;
    # BLG 317E bu Güz var, BLG branşı arşivde ama geçen Bahar yok → yalnız Güz.
    assert once["mevsim"]["BLG 311E"] == ["", None] and once["mevsim"]["BLG 317E"] == ["", None]
    assert sonra["mevsim"]["BLG 311E"] == ["onceki", None], sonra["mevsim"]
    assert sonra["mevsim"]["BLG 317E"] == ["onceki", "10"], sonra["mevsim"]
    # Plan söylüyorsa plan kalıyor.
    assert sonra["mevsim"]["GEO 302E"] == ["plan", "20"]
