"""Faz 180 — dönem izleyicisi aynı dönemin değişikliklerini de yayınlıyor.

Faz 144 yalnız yeni dönemi yayınlıyordu; güz katalogu 05.10.2026'dan beri
donuktu (09.12.2026'da 638 şube farklı). Burada: imzanın kaynak ve katalogta
AYNI biçimde kurulduğu (yükleyiciden gidip gelince fark 0), karar kuralları
(kayıt mevsimi her gün, başka zaman pazartesi), CLI çıktısı ve akış dosyası.
"""
import datetime as dt
import json
import sqlite3

import pytest

from itucap import config, db, donem_izleyici as DI, pipeline
from itucap.sources import ituhelper

SATIR = "{crn}|MAT 104E|Face to Face|Ayşe Hoca|MED MED|Monday Wednesday|08:30/10:29 13:30/15:29|A11 A12|{kont}|{yaz}|BLG_LS"


def _psv(yol, n=1200, kont=50, yaz=10, bas=20001, degis=None):
    satirlar = []
    for i in range(n):
        crn = bas + i
        s = SATIR.format(crn=crn, kont=kont, yaz=yaz)
        if degis and crn in degis:
            s = degis[crn](s)
        satirlar.append(s)
    yol.write_text("\n".join(satirlar) + "\n", encoding="utf-8")


def _katalog(tmp_path, psv_dizin, term="202710"):
    con = sqlite3.connect(tmp_path / "ref.sqlite3")
    db._migrate(con)
    con.executescript((config.PKG_DIR / "schema.sql").read_text(encoding="utf-8"))
    ituhelper.load_lessons(con, psv_dizin, term=term)
    return con


def test_IMZA_yukleyiciden_gidip_gelince_ayni(tmp_path):
    """Kaynaktan kurulan katalog kaynağın kendisiyle karşılaştırılınca 0 fark:
    imza iki yolda da aynı biçimde kuruluyor (yanlış alarm yok)."""
    _psv(tmp_path / "lessons.psv")
    con = _katalog(tmp_path, tmp_path)
    k, c = DI.psv_imzalari(tmp_path / "lessons.psv"), DI.katalog_imzalari(con)
    assert len(k) == len(c) == 1200 and k == c
    g = DI.guncelleme_karari(k, c, dt.date(2027, 1, 20))
    assert not g.guncelle and g.degisen_sube == 0


def test_IMZA_saat_derslik_hoca_kontenjan_degisikligini_goruyor(tmp_path):
    _psv(tmp_path / "lessons.psv")
    con = _katalog(tmp_path, tmp_path)
    degis = {
        20001: lambda s: s.replace("08:30/10:29", "09:30/11:29"),        # saat
        20002: lambda s: s.replace("A11", "B22"),                        # derslik
        20003: lambda s: s.replace("Ayşe Hoca", "Ali Hoca"),             # hoca
        20004: lambda s: s.replace("|50|10|", "|60|10|"),                # kontenjan
        20005: lambda s: s.replace("|50|10|", "|50|49|"),                # yalnız yazılan
    }
    _psv(tmp_path / "lessons.psv", n=1201, degis=degis)                 # +1 açılan
    k, c = DI.psv_imzalari(tmp_path / "lessons.psv"), DI.katalog_imzalari(con)
    g = DI.guncelleme_karari(k, c, dt.date(2027, 1, 20))
    assert g.guncelle and g.degisen_sube == 5 and g.yazilan_degisen == 1, g


@pytest.mark.parametrize("gun,mevsim", [
    ("2027-01-04", True), ("2027-01-27", True), ("2027-02-12", True), ("2027-02-20", True),
    ("2027-02-21", False), ("2027-04-12", False), ("2027-08-14", False), ("2027-08-15", True),
    ("2027-09-20", True), ("2027-10-10", True), ("2027-10-11", False), ("2026-12-09", False)])
def test_KAYIT_MEVSIMI(gun, mevsim):
    assert DI.kayit_mevsimi(dt.date.fromisoformat(gun)) is mevsim


def _imzalar(n, bas=20001, kont=50, yaz=10):
    return {str(bas + i): (("MAT 104E", "Hoca", kont, ((1, 510, 629, "A11"),)), yaz)
            for i in range(n)}


def test_KARAR_mevsim_disi_haftada_bir_yazilan_sayilmaz():
    katalog = _imzalar(1500)
    yalniz_yazilan = _imzalar(1500, yaz=11)
    carsamba, pazartesi = dt.date(2026, 12, 9), dt.date(2026, 12, 14)
    g = DI.guncelleme_karari(yalniz_yazilan, katalog, pazartesi)
    assert not g.guncelle and g.yazilan_degisen == 1500             # dışarıda yazılan yetmez
    kaynak = dict(katalog)
    kaynak["20001"] = (("MAT 104E", "Hoca", 70, ((1, 510, 629, "A11"),)), 10)
    assert not DI.guncelleme_karari(kaynak, katalog, carsamba).guncelle
    assert "pazartesi" in DI.guncelleme_karari(kaynak, katalog, carsamba).neden
    assert DI.guncelleme_karari(kaynak, katalog, pazartesi).guncelle


def test_KARAR_kayit_mevsiminde_her_gun_yazilan_dahil():
    katalog = _imzalar(1500)
    g = DI.guncelleme_karari(_imzalar(1500, yaz=11), katalog, dt.date(2027, 1, 27))
    assert g.guncelle and g.degisen_sube == 0 and g.yazilan_degisen == 1500
    assert not DI.guncelleme_karari(katalog, katalog, dt.date(2027, 1, 27)).guncelle


def test_KARAR_yarim_dosya_yayinlanmaz():
    g = DI.guncelleme_karari(_imzalar(300), _imzalar(1500), dt.date(2027, 1, 27))
    assert not g.guncelle and "yarım" in g.neden


def test_CLI_ayni_donemde_guncelleme_cikisi(tmp_path, monkeypatch, capsys):
    ih = tmp_path / "ituhelper"; ih.mkdir()
    _psv(ih / "lessons.psv")
    con = _katalog(tmp_path, ih)
    _psv(ih / "lessons.psv", degis={20001: lambda s: s.replace("A11", "B22")})
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(pipeline.db, "reference_db", lambda: con)
    cikti = tmp_path / "out.txt"
    monkeypatch.setenv("GITHUB_OUTPUT", str(cikti))
    assert pipeline.main(["donem-izle", "--offline", "--bugun", "2027-01-20"]) == 0
    o = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert not o["yeni_donem"] and o["guncelleme"]["guncelle"]
    assert o["guncelleme"]["degisen_sube"] == 1
    satir = dict(s.split("=", 1) for s in cikti.read_text(encoding="utf-8").splitlines())
    assert satir["guncelle"] == "true" and satir["katalog_kodu"] == "202710"
    assert "1 değişen" in satir["guncelleme_nedeni"]


def test_AKIS_ayni_donem_adimi_ve_yayin_kosulu():
    yaml = pytest.importorskip("yaml")
    metin = (config.ROOT / ".github" / "workflows" / "donem-izle.yml").read_text(encoding="utf-8")
    adimlar = yaml.safe_load(metin)["jobs"]["izle"]["steps"]
    assert not any("${{" in a.get("run", "") for a in adimlar), "run içinde ifade"
    kur = next(a for a in adimlar if a.get("name") == "Aynı dönemin değişikliklerini kur")
    assert "guncelle == 'true'" in kur["if"] and "yeni_donem != 'true'" in kur["if"]
    assert '--term "$KOD"' in kur["run"] and "katalog_kodu" in kur["env"]["KOD"]
    yayin = next(a for a in adimlar if a.get("name") == "Sürüm aç ve siteyi yayınla")
    assert "guncelle == 'true'" in yayin["if"] and "inputs.kuru" in yayin["if"]
