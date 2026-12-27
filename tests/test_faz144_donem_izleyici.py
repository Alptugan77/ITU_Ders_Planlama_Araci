"""Faz 144 — yeni dönem şubesi izleyicisi (denetim N2).

itu-helper'daki şubeler katalogtaki dönemin mi, yeni bir dönemin mi?
Yeni dönemse `donem-izle` akışı katalogu yeni dönem koduyla kurup sürüm
açar. Burada karar mantığı, CLI çıktısı ve akış dosyasının güvenlik
kuralları sınanıyor (ağ yok).
"""
import json
import sqlite3

import pytest


from itucap import config, donem_izleyici as DI, pipeline


def _ciftler(n, bas=10001, ders="MAT 103E"):
    return {(str(bas + i), ders) for i in range(n)}


@pytest.mark.parametrize("kod,beklenen", [
    ("202710", "202720"), ("202720", "202730"), ("202730", "202810"),
    ("", ""), ("2027", ""), ("202740", ""), ("abcdef", "")])
def test_SONRAKI_DONEM(kod, beklenen):
    assert DI.sonraki_donem(kod) == beklenen


def test_KARAR_ayni_donem_guncellemesi_yeni_sayilmaz():
    katalog = _ciftler(3900)
    kaynak = _ciftler(3739)                      # bir kısmı kapandı, gerisi aynı
    k = DI.karar_ver(kaynak, katalog, "202710")
    assert not k.yeni_donem and k.benzerlik > 0.9 and "aynı dönem" in k.neden


def test_KARAR_yeni_donem_katalogun_bir_sonrakisi():
    katalog = _ciftler(3900, ders="MAT 103E")
    kaynak = _ciftler(3600, ders="MAT 104E")     # aynı CRN'ler, başka dersler
    k = DI.karar_ver(kaynak, katalog, "202710")
    assert k.yeni_donem and k.yeni_kod == "202720" and k.benzerlik == 0.0
    assert k.sozluk()["kaynak_sube"] == 3600


def test_KARAR_yarim_dosya_ve_belirsiz_donem_yayinlanmaz():
    assert not DI.karar_ver(_ciftler(200, ders="X"), _ciftler(3900), "202710").yeni_donem
    k = DI.karar_ver(_ciftler(3600, ders="X"), _ciftler(3900), "")
    assert not k.yeni_donem and "belirsiz" in k.neden


def _katalog(yol, satirlar, term="202710"):
    con = sqlite3.connect(yol)
    con.execute("CREATE TABLE lesson(crn TEXT, term TEXT, course_code TEXT)")
    con.executemany("INSERT INTO lesson VALUES (?,?,?)", [(c, term, k) for c, k in satirlar])
    con.commit()
    return con


def test_CLI_json_ve_GITHUB_OUTPUT(tmp_path, monkeypatch, capsys):
    ih = tmp_path / "ituhelper"; ih.mkdir()
    (ih / "lessons.psv").write_text("".join(
        f"{c}|MAT 104E|Face to Face|Hoca|MED|Monday|08:30/10:29|--|50|10|BLG_LS\n"
        for c in range(20001, 21201)), encoding="utf-8")
    con = _katalog(tmp_path / "ref.sqlite3", _ciftler(1500))
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(pipeline.db, "reference_db", lambda: con)
    cikti = tmp_path / "out.txt"
    monkeypatch.setenv("GITHUB_OUTPUT", str(cikti))
    assert pipeline.main(["donem-izle", "--offline", "--bugun", "2027-01-05"]) == 0
    o = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert o["yeni_donem"] and o["yeni_kod"] == "202720" and o["kaynak_sube"] == 1200
    satir = dict(s.split("=", 1) for s in cikti.read_text(encoding="utf-8").splitlines())
    assert satir["yeni_donem"] == "true" and satir["yeni_kod"] == "202720"


def test_REFRESH_term_tarihten_once_gelir():
    import inspect
    p = inspect.getsource(pipeline.step_ituhelper)
    assert "term or config.donem_kodu_tarihten(db.now()) or settings.term" in p
    r = inspect.getsource(pipeline.cmd_refresh)
    assert "eski_donem_finallerini_sil" in r
    with pytest.raises(SystemExit):
        pipeline.main(["refresh", "--help"])


def test_FINALLER_donem_degisince_silinir():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE final_exam(crn TEXT)")
    con.execute("CREATE TABLE final_exam_run(branch TEXT)")
    con.executemany("INSERT INTO final_exam VALUES (?)", [("1",), ("2",)])
    con.execute("INSERT INTO final_exam_run VALUES ('BLG')")
    assert DI.eski_donem_finallerini_sil(con) == 2
    assert con.execute("SELECT COUNT(*) FROM final_exam_run").fetchone()[0] == 0
    assert DI.eski_donem_finallerini_sil(sqlite3.connect(":memory:")) == 0   # tablo yok


def test_AKIS_dosyasi():
    yaml = pytest.importorskip("yaml")
    yol = config.ROOT / ".github" / "workflows" / "donem-izle.yml"
    metin = yol.read_text(encoding="utf-8")
    akis = yaml.safe_load(metin)
    tetik = akis[True]                                     # YAML'da `on` → True
    assert "schedule" in tetik and tetik["workflow_dispatch"]["inputs"]["kuru"]["default"] is True
    assert akis["permissions"] == {"contents": "write", "actions": "write"}
    adimlar = akis["jobs"]["izle"]["steps"]
    # Adım çıktıları `run:` içine doğrudan gömülmüyor (env üzerinden).
    assert not any("${{" in a.get("run", "") for a in adimlar), "run içinde ifade"
    yayin = next(a for a in adimlar if a.get("name") == "Sürüm aç ve siteyi yayınla")
    assert "inputs.kuru" in yayin["if"] and "gh workflow run pages.yml" in yayin["run"]
    assert "refresh --skip-obs --offline --term" in metin
