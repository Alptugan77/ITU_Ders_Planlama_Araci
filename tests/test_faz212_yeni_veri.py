"""Faz 212 — yeni not dağılımı ve yeni akademik takvim kendiliğinden."""
from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

import pytest

from itucap import pipeline, takvim_kapsami
from itucap import yeni_veri as YV

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))


def test_son_biten_donem():
    assert YV.son_biten_donem("202720") == "202710"
    assert YV.son_biten_donem("202710") == "202620"
    assert YV.son_biten_donem("202730") == "202720"
    assert YV.son_biten_donem("") == "" and YV.son_biten_donem("2027") == ""


def _con():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE grade_distribution(course_key TEXT, term TEXT)")
    con.execute("CREATE TABLE grade_distribution_alias(course_code TEXT, course_key TEXT)")
    con.execute("CREATE TABLE lesson(crn TEXT, course_code TEXT)")
    con.execute("INSERT INTO grade_distribution VALUES ('MAT 103', '202620')")
    con.executemany("INSERT INTO grade_distribution_alias VALUES (?, ?)",
                    [("MAT 103E", "MAT 103"), ("MAT 103", "MAT 103")])
    con.executemany("INSERT INTO lesson VALUES (?, ?)", [("1", "BLG 101E"), ("2", "MAT 103E")])
    return con


def test_notlar_var_mi_ve_kapsam():
    con = _con()
    assert YV.notlar_var_mi(con, "202620") and not YV.notlar_var_mi(con, "202710")
    assert not YV.notlar_var_mi(sqlite3.connect(":memory:"), "202620")
    assert YV.guncellenecek_dersler(con) == ["BLG 101E", "MAT 103", "MAT 103E"]


def test_takvim_yeni_yillar():
    takvim = {"202710", "202720"}
    sayfa = "Akademik Takvim 2025-2026 … 2026 – 2027 … 2027-2028 Lisans"
    yillar = YV.takvim_yillari(sayfa)
    assert yillar == ["2025-2026", "2026-2027", "2027-2028"]
    assert YV.takvim_yeni_yillar(yillar, takvim) == ["2027-2028"]
    assert YV.takvim_yeni_yillar(yillar, takvim | {"202810"}) == []
    assert YV.takvim_yeni_yillar(["2027-2029"], takvim) == []          # bozuk aralık
    # araçtaki gerçek takvim: 2026-2027 var, sonrası yok
    assert "2026-2027" not in YV.takvim_yeni_yillar(["2026-2027"], takvim_kapsami.takvim_donemleri())


def test_komutlar():
    kaynak = (KOK / "src" / "itucap" / "pipeline.py").read_text(encoding="utf-8")
    assert 'sub.add_parser("yeni-veri"' in kaynak and '"--guncelle"' in kaynak
    assert "yeni_veri.guncellenecek_dersler(con)" in kaynak


def test_yeni_veri_takvimsiz_not_karari(monkeypatch, tmp_path, capsys):
    """Katalogda hedef dönemin dağılımı varsa OBS'ye hiç sorulmuyor."""
    import json

    from itucap import db
    con = _con()
    con.execute("DELETE FROM lesson")
    con.execute("ALTER TABLE lesson ADD COLUMN term TEXT")
    con.execute("INSERT INTO lesson VALUES ('1', 'BLG 101E', '202710')")
    monkeypatch.setattr(db, "reference_db", lambda: con)

    def patla(*a, **k):
        raise AssertionError("OBS'ye sorulmamalı")
    monkeypatch.setattr(pipeline.obs_notdagilimi, "fetch", patla)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out"))

    class A:
        sadece = "not"
    assert pipeline.cmd_yeni_veri(A()) == 0
    o = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert o["not_donemi"] == "202620" and o["yeni_not"] is False
    assert "yeni_not=false" in (tmp_path / "out").read_text()


def test_yeni_veri_obs_yayinladiysa(monkeypatch, tmp_path, capsys):
    import json

    from itucap import db, notlar
    con = _con()
    con.execute("ALTER TABLE lesson ADD COLUMN term TEXT")
    con.execute("UPDATE lesson SET term = '202720'")
    monkeypatch.setattr(db, "reference_db", lambda: con)
    istenen = []

    class D:
        def __init__(self, t):
            self.terms = [notlar.TermDistribution(term=t, year_name="", term_name="", announced=1)]

    def fetch(client, kod, yil):
        istenen.append((kod, yil))
        return D("202710")
    monkeypatch.setattr(pipeline.obs_notdagilimi, "fetch", fetch)
    monkeypatch.setattr(pipeline, "ObsClient", lambda *a, **k: type("C", (), {"close": lambda s: None})())
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out"))

    class A:
        sadece = "not"
    pipeline.cmd_yeni_veri(A())
    o = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert o["yeni_not"] is True and o["not_donemi"] == "202710" and o["not_yili"] == "2027"
    assert istenen == [("MAT 103E", 2027)]
    out = (tmp_path / "out").read_text()
    assert "yeni_not=true" in out and "not_yili=2027" in out


def test_bildirim_metni_ve_akis():
    import yeni_veri_bildir as B
    assert B.baslik("2027-2028") == "Yeni akademik takvim: 2027-2028"
    g = B.govde("2027-2028", "https://x/run")
    assert "AKADEMIK_TAKVIM" in g and "KAYIT_TAKVIMI" in g and "PENCERELER" in g
    wf = (KOK / ".github" / "workflows" / "yeni-veri.yml").read_text(encoding="utf-8")
    assert "python -m itucap.pipeline yeni-veri" in wf
    assert 'notdagilimi --guncelle --yil "$YIL"' in wf
    assert "gh workflow run pages.yml" in wf and "issues: write" in wf
    # elle çalıştırma varsayılanı kuru
    assert "default: true" in wf


@pytest.mark.parametrize("kod", YV.YOKLAMA_DERSLERI)
def test_yoklama_dersleri_kod_bicimi(kod):
    import re
    assert re.fullmatch(r"[A-Z]{3} \d{3}E", kod)
