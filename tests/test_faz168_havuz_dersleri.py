"""Faz 168 — katalogda olmayan havuz derslerinin adı/dili/kredisi/AKTS'si.

OBS havuz sayfası (`_DersGrupSearch`) bunları yazıyor; itu-helper'ın ders
listesi yalnız güncel dersleri tutuyor (katalog-20261006: 190 kod eksik).
"""
import pathlib

from selectolax.lexbor import LexborHTMLParser as H

from itucap import config, db, pipeline
from itucap.sources import obs_plan

KOK = pathlib.Path(__file__).resolve().parents[1]
FIX = (KOK / "tests" / "fixtures" / "ders_grup_11676.html").read_text(encoding="utf-8")


def test_havuz_satirlarindan_ders_bilgisi():
    b = obs_plan.havuz_ders_bilgisi(H(FIX))
    assert b["GEO 413E"] == ("Navigation Sys. and Methods", "English", 2.0, 4.0)
    assert b["GEO 444E"] == ("Computational Geometry", "English", 2.0, 4.0)   # tek düğüm
    assert len(b) == 4


def test_basliksiz_tabloda_sutun_tahmin_edilmez():
    html = "<table><tr><td>GEO 413E<br>X</td><td>English</td><td>2</td></tr></table>"
    assert obs_plan.havuz_ders_bilgisi(H(html)) == {}


def _katalog(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.execute("INSERT INTO course(code,name,credits,ects,source) VALUES "
                "('GEO 413E','Navigation Systems and Methods',3,5,'itu-helper')")
    con.execute("INSERT INTO plan(id,program_code,plan_type,title,source) VALUES (1,'GEO','lisans','x','obs')")
    con.execute("""INSERT INTO plan_slot(id,plan_id,slot_kind,pool_group_id,position)
                   VALUES (10,1,'ELECTIVE_POOL','11676',0), (11,1,'ELECTIVE_POOL','999',1)""")
    con.executemany("INSERT INTO pool_option(slot_id,course_code) VALUES (?,?)",
                    [(10, "GEO 413E"), (10, "GEO 417E"), (10, "GEO 444E"), (11, "GEO 413E")])
    con.commit()
    return con


def test_var_olan_derse_dokunmaz(tmp_path):
    con = _katalog(tmp_path)
    n = obs_plan.havuz_derslerini_yaz(con, obs_plan.havuz_ders_bilgisi(H(FIX)))
    assert n == 3
    assert tuple(con.execute("SELECT name, credits, source FROM course WHERE code='GEO 413E'").fetchone()) == \
        ("Navigation Systems and Methods", 3.0, "itu-helper")
    assert tuple(con.execute("SELECT name, credits, ects, source FROM course WHERE code='GEO 417E'").fetchone()) == \
        ("Geodetic Astronomy", 2.0, 4.0, "obs-havuz")


class _Sahte:
    def __init__(self):
        self.istenen = []

    def get(self, url, params=None):
        self.istenen.append(params["grupId"])
        if params["grupId"] == "11676":
            return FIX
        raise RuntimeError("yok")

    def close(self):
        pass


def test_adim_yalniz_eksik_havuzlari_okur(tmp_path):
    con = _katalog(tmp_path)
    assert pipeline.havuz_eksikleri(con) == ["11676"]          # 999'un tek seçeneği katalogda
    istemci = _Sahte()
    st = pipeline.step_havuz_dersleri(con, config.Settings(), client=istemci)
    assert istemci.istenen == ["11676"]
    assert (st["grup"], st["eklenen"], st["hata"], st["kalan"]) == (1, 3, 0, 0)
    assert pipeline.havuz_eksikleri(con) == []


def test_komut_ve_akis():
    assert "havuz-dersleri" in (KOK / "Makefile").read_text(encoding="utf-8")
    akis = (KOK / ".github" / "workflows" / "havuz-dersleri.yml").read_text(encoding="utf-8")
    assert "workflow_dispatch" in akis and "pipeline havuz-dersleri" in akis
    assert "default: true" in akis                              # varsayılan kuru


# OBS'nin 04.12.2026'daki gerçek biçimi: kod bağlantısız, adla <br> arasında.
GERCEK = """<table class="datalist"><thead><tr><th>Theoretical</th><th>Language</th>
<th>Credit</th><th>ECTS</th><th>Teo.</th><th>Tutorial</th><th>Lab.</th></tr></thead><tbody>
<tr><td> JEO 366E <br> Historical Geology </td><td>English</td><td> 2 </td><td> 3 </td>
<td>2</td><td>0</td><td>0</td></tr>
<tr><td> JEO 4901E <br> Design Project </td><td>English</td><td> 3 </td><td> 5 </td>
<td>3</td><td>0</td><td>0</td></tr></tbody></table>"""


def test_GERCEK_sayfa_bicimi_baglantisiz_kod():
    assert obs_plan.havuz_ders_bilgisi(H(GERCEK)) == {
        "JEO 366E": ("Historical Geology", "English", 2.0, 3.0),
        "JEO 4901E": ("Design Project", "English", 3.0, 5.0)}
