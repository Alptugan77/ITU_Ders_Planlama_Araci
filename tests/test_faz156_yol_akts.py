"""Faz 156 — yol haritasında AKTS.

Kullanıcı 03.12.2026: "yol haritası kısmında aktsleri de gösterir misin".
Her dersin yanında AKTS, her dönemin başında AKTS toplamı. AKTS'si bilinmeyen
ders tahmin edilmiyor: toplam "en az" diye yazılıyor.
"""
import json
import pathlib
import subprocess
import sys

from itucap import db
from itucap import rules as R
from itucap import ui as UI
from itucap import yolharitasi as YH

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = UI.kaynak()


def test_akts_toplami_bilinmeyeni_saymiyor():
    d = YH._akts_toplamlari([{"items": [{"ects": 5}, {"ects": None}, {"ects": 7.5}]},
                             {"items": []}])
    assert (d[0]["ects"], d[0]["ectsUnknown"]) == (12.5, 1)
    assert (d[1]["ects"], d[1]["ectsUnknown"]) == (0, 0)


def test_havuz_aktsi_yalniz_secenekler_ayniysa_kesin(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.executemany("INSERT INTO course(code,name,credits,ects) VALUES (?,?,3,?)",
                    [("A 101", "a", 5), ("A 102", "b", 5), ("A 103", "c", None),
                     ("B 101", "d", 5), ("B 102", "e", 6)])
    con.execute("INSERT INTO plan(id,program_code,plan_type,source) VALUES (1,'X','lisans','obs')")
    con.executemany("INSERT INTO plan_slot(id,plan_id,slot_kind,position) VALUES (?,1,'ELECTIVE_POOL',?)",
                    [(10, 0), (11, 1)])
    con.executemany("INSERT INTO pool_option(slot_id,course_code) VALUES (?,?)",
                    [(10, "A 101"), (10, "A 102"), (10, "A 103"), (11, "B 101"), (11, "B 102")])
    con.commit()
    yuk = R.havuz_yukleri(con, 1)
    assert (yuk[10].akts, yuk[10].akts_kesin) == (5.0, True)
    assert (yuk[11].akts, yuk[11].akts_kesin) == (5.0, False), "farklı AKTS'li havuz yaklaşık işaretli"


def test_demo_ogrencide_ders_ve_donem_aktsi():
    betik = """
import sys, json, tempfile, pathlib
sys.path[:0] = ["src", "tools"]
import vitrin
vitrin.kur(pathlib.Path(tempfile.mkdtemp()))
from itucap import server
d = server.State(label="ben").snapshot()
print(json.dumps(d["roadmap"]["programs"]))
print(json.dumps(d["roadmap"]["terms"]))
"""
    out = subprocess.run([sys.executable, "-c", betik], cwd=KOK, capture_output=True,
                         text=True, timeout=300, check=True).stdout
    satirlar = out.strip().splitlines()
    donemler = json.loads(satirlar[-1])
    programlar = json.loads(satirlar[-2])
    for p in programlar:
        assert p["remainingEctsUnknown"] == 0
        gelecek_rol = [i for t in donemler if not t["current"] for i in t["items"]
                       if p["role"] in i["roles"]]
        assert p["remainingEcts"] >= sum(i["ects"] for i in gelecek_rol) - 1e-9
    assert donemler
    for t in donemler:
        bilinen = [i["ects"] for i in t["items"] if i.get("ects")]
        assert t["ects"] == round(sum(bilinen), 1)
        assert t["ectsUnknown"] == len(t["items"]) - len(bilinen)
    gelecek = [i for t in donemler if not t["current"] for i in t["items"] if i["course"]]
    assert gelecek and all(i["ects"] for i in gelecek)
    geo = next(i for t in donemler for i in t["items"] if i["course"] == "GEO 401E")
    assert geo["ects"] == 8.0


def test_arayuz_aktsyi_yaziyor():
    assert "${yhAkts(t)}" in KAYNAK
    assert "p.remainingEctsUnknown ? \"en az \" : p.remainingEctsApprox ? \"yaklaşık \" : \"\"" in KAYNAK
    assert "i.ects ? ` · ${i.ects} AKTS` : \"\"" in KAYNAK
    fn = KAYNAK[KAYNAK.index("function yhAkts(t){"):]
    fn = fn[:fn.index("\n}\n")]
    assert "en az" in fn and "if(!(t.ects > 0)) return" in fn
