"""Faz 196 — OBS Ders Katalog Formu: ayrıştırma, saklama, site dosyaları, arayüz."""
import json
import sqlite3
import sys
from pathlib import Path

import pytest

from itucap import ders_katalog as DK
from itucap import server

KOK = Path(__file__).resolve().parents[1]
FIX = KOK / "tests" / "fixtures"
sys.path.insert(0, str(KOK / "tools"))


def _oku(ad):
    return (FIX / ad).read_text(encoding="utf-8")


def _js():
    from itucap import ui as UI
    return UI.kaynak()


def test_anahtar_E_siz():
    assert DK.anahtar("BLG 223E") == "BLG 223"
    assert DK.anahtar("blg223") == "BLG 223"
    assert DK.anahtar("MAT 103") == "MAT 103"
    assert DK.anahtar("çöp") is None
    assert DK.istek_parametreleri("BLG 223E") == {"bransKodu": "BLG", "dersNo": "223"}


def test_dolu_form():
    v = DK.parse(_oku("ders_katalog_BLG223.html"), "BLG 223E")
    assert v["anahtar"] == "BLG 223" and v["kodlar"] == ["BLG 223", "BLG 223E"]
    assert v["ad"] == {"tr": "Veri Yapıları", "en": "Data Structures"}
    assert (v["kredi"], v["akts"], v["saat"]) == (3.5, 8, [3, 1, 0])
    assert [h["hafta"] for h in v["haftalar"]["tr"]] == list(range(1, 15))
    assert v["haftalar"]["tr"][5]["konu"] == "Yığın"
    assert v["haftalar"]["en"][5]["konu"] == "Stack"
    assert v["tanim"]["en"].startswith("The course involves")
    assert len(v["amac"]["tr"]) == 3 and len(v["ciktilar"]["en"]) == 5
    assert v["kitap"] == {"tr": "Ders Notları", "en": "Lecture Notes"}
    assert v["kaynaklar"]["en"].startswith("Deitel & Deitel")
    assert v["odevler"]["tr"].startswith("3 ödev")
    assert v["lab"] == {"tr": "", "en": ""}
    assert v["onsart"].startswith("(BLG 102 MIN. DD or BLG 102E")
    assert v["dolu"] is True


def test_iskelet_form_kaynak_bosluklari():
    """Gerçek sayfa: başlıklar satır sonlu ("Dersin\\n Tanımı"), içerik boş, kaynak "-"."""
    v = DK.parse(_oku("ders_katalog_ELK211.html"), "ELK 211")
    assert v["kodlar"] == ["ELK 211"] and v["ad"]["tr"] == "Elektrik Devre Temelleri"
    assert v["dil"] == "Türkçe" and v["saat"] == [3, 0, 0]
    assert v["haftalar"] == {"tr": [], "en": []}
    assert v["tanim"] == {"tr": "", "en": ""} and v["kitap"] == {"tr": "", "en": ""}
    assert v["dolu"] is False


def test_olmayan_ders():
    with pytest.raises(DK.Bulunamadi):
        DK.parse(_oku("ders_katalog_bulunamadi.html"), "BLG 999")


def test_kaydet_getir_yok():
    con = sqlite3.connect(":memory:")
    assert DK.getir(con, "BLG 223E") is None          # tablo yokken de sessiz
    DK.kaydet(con, DK.parse(_oku("ders_katalog_BLG223.html"), "BLG 223"))
    DK.kaydet(con, DK.parse(_oku("ders_katalog_ELK211.html"), "ELK 211"))
    DK.yok_kaydet(con, "BLG 999E")
    assert DK.getir(con, "BLG 223E")["ad"]["en"] == "Data Structures"
    assert DK.getir(con, "BLG 999") is None
    assert DK.kapsam(con) == {"ok": 2, "yok": 1}
    assert DK.cekilenler(con) == {"BLG 223", "ELK 211", "BLG 999"}
    assert DK.cekilenler(con, "2999-01-01") == set()
    # Site: iskelet formlar yazılmaz.
    assert list(DK.brans_dosyalari(con)) == ["BLG"]


def test_site_icerigi_ayri_dosyada(tmp_path):
    import site_kur
    assert "ders_katalog" in site_kur.ENGINE
    kat = tmp_path / "k.sqlite3"
    con = sqlite3.connect(kat)
    DK.kaydet(con, DK.parse(_oku("ders_katalog_BLG223.html"), "BLG 223"))
    con.close()
    n = site_kur.ders_icerigini_ayir(kat, tmp_path / "ders-icerik")
    assert n == 1
    veri = json.loads((tmp_path / "ders-icerik" / "BLG.json").read_text(encoding="utf-8"))
    assert veri["BLG 223"]["haftalar"]["tr"][0]["hafta"] == 1
    con = sqlite3.connect(kat)
    assert not con.execute("SELECT name FROM sqlite_master WHERE name='ders_icerik'").fetchall()
    # İlk kurulumda önbelleğe alınmıyor (telefon yalnız açtığı branşı iner).
    kaynak = (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")
    assert "if not goreli.startswith(DERS_ICERIK_DIZIN + \"/\")" in kaynak


def test_uc_salt_okunur():
    assert "/api/dersicerik" in server.READ_ONLY_PATHS
    assert '"/api/dersicerik"' in (KOK / "src" / "itucap" / "server.py").read_text(encoding="utf-8")


def test_arayuz():
    K = _js()
    for parca in ("function dersIcerigiAl(", "ders-icerik/${encodeURIComponent(brans)}.json",
                  'api("/api/dersicerik"', 'id="dersIcerikKutu"',
                  'dersIcerikYukle(course, $("#dersIcerikKutu"))',
                  'id="calismaKonuDoldur"', "function calismaKonulariDoldur(",
                  "calismakonucip katalog", ".dersicerik>summary"):
        assert parca in K, parca
    # Kullanıcının yazdığı konu ezilmez.
    i = K.index("function calismaKonulariDoldur(")
    assert "if((w.konu || \"\").trim()) continue;" in K[i:i + 800]


def test_ceviri():
    from itucap import ceviri
    assert ceviri.TAM["Konuları OBS'den doldur"] == "Fill topics from OBS"


def test_pipeline_komutu():
    from itucap import pipeline
    kaynak = (KOK / "src" / "itucap" / "pipeline.py").read_text(encoding="utf-8")
    assert "def cmd_ders_icerik(" in kaynak and '"ders-icerik"' in kaynak
    assert "ObsClient(settings, archive=False)" in kaynak
    assert hasattr(pipeline, "cmd_ders_icerik")
    yml = (KOK / ".github" / "workflows" / "ders-icerik.yml").read_text(encoding="utf-8")
    assert "workflow_dispatch" in yml and "--en-cok 40" in yml and "katalog-yaz" in yml
