"""Faz 207 — kurum içi yatay geçiş tahmini: Yönerge md. 30/4 ve 30/6-c'deki
değerlendirme puanı ve geçmiş yılların taban puanlarıyla karşılaştırma."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import server
from itucap import yatay_tahmin as YT

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))

# 2026-2027 İTÜ İçi Yatay Geçiş Sonuçları listesinden (ÖİDB) yalnız sayılar:
# (ÖSYS puanı, hedef programın sınav yılındaki tabanı, AGNO, ilan edilen puan).
# Listenin 281 satırının 281'i bu formülle tutuyor; burada bir örneklem.
ILAN = [
    (479.24297, 479.58318, 3.74, 0.9633),
    (513.1736, 533.13588, 3.89, 0.9696),
    (390.04729, 430.28816, 3.39, 0.87715),
    (476.48302, 519.84288, 4.0, 0.96664),
    (428.57648, 437.94028, 3.56, 0.92983),
    (503.81243, 530.13833, 2.83, 0.81634),
    (339.11703, 436.15913, 3.06, 0.77936),
]


@pytest.mark.parametrize("osys,taban,gno,ilan", ILAN)
def test_formul_ilan_edilen_puanla_tutuyor(osys, taban, gno, ilan):
    assert YT.degerlendirme_puani(osys, taban, gno) == pytest.approx(ilan, abs=1e-5)


def test_yok_yuzluk_tablosu():
    # YÖK "4'lük Sistemdeki Notların 100'lük Sistemdeki Karşılıkları".
    for g, y in ((4.0, 100.0), (3.99, 99.76), (3.5, 88.33), (3.0, 76.66), (2.5, 65.0),
                 (2.29, 60.10), (2.0, 53.33), (1.0, 30.0)):
        assert YT.agno_yuzluk(g) == pytest.approx(y, abs=1e-9), g


def test_gereken_gno():
    g = YT.gereken_gno(500.0, 520.0, 0.95)
    assert YT.degerlendirme_puani(500.0, 520.0, g) >= 0.95
    assert YT.degerlendirme_puani(500.0, 520.0, round(g - 0.01, 2)) < 0.95
    assert YT.gereken_gno(300.0, 540.0, 0.99) is None


def test_veri_tutarli():
    etiketler = {(p.ad, p.ing) for p in YT.PROGRAMLAR}
    assert len(etiketler) == len(YT.PROGRAMLAR)
    for yil, tablo in YT.SONUCLAR.items():
        for (ad, ing, yy), (kont, yer, taban, tavan) in tablo.items():
            assert (ad, ing) in etiketler and yy in (3, 5), (yil, ad)
            if yer:
                assert taban is not None and 0.5 < taban <= tavan < 1.1, (yil, ad, yy)
                assert kont is None or yer <= kont
    for p in YT.PROGRAMLAR:
        assert p.tur in ("SAY", "EA") and p.ing in (30, 100)
        assert set(p.resmi) <= set(p.yks)
        assert all(300 < v < 600 for v in p.yks.values()), p.ad
    # ÖİDB listesindeki resmi taban (beş hane).
    blg = YT.program_bul("Bilgisayar Mühendisliği (İngilizce) Lisans", "BLGE")
    assert blg.yks[2025] == 533.13588 and 2025 in blg.resmi


def test_program_bul():
    assert YT.program_bul("Bilgisayar Mühendisliği (İngilizce) Lisans", "BLGE").ing == 100
    assert YT.program_bul("Makina Mühendisliği Lisans", "MAK").etiket == "Makina Mühendisliği (%30 İngilizce)"
    assert YT.program_bul("Makine Mühendisliği").ad == "Makina Mühendisliği"
    assert YT.program_bul("Geomatik Mühendisliği", "GEO").ad == "Harita Mühendisliği"
    assert YT.program_bul("Harita Mühendisliği (İngilizce)", "HTAE").ing == 100
    assert YT.program_bul("Olmayan Program") is None


def _tahmin(**k):
    v = dict(gno=3.6, kredi=40, osys={"SAY": 500.0}, sinav_yili=2025,
             anadal_ad="Metalurji ve Malzeme Mühendisliği (İngilizce) Lisans", anadal_kod="METE")
    v.update(k)
    return YT.tahmin(**v)


def test_yariyil_ve_sartlar_8_1():
    r = _tahmin()
    assert r["yariyil"] == 3 and r["uygun"]
    assert r["kendi"] == "Metalurji ve Malzeme Mühendisliği (%100 İngilizce)"
    assert all(p["etiket"] != r["kendi"] for p in r["programlar"])
    madde = {s["madde"]: s["ok"] for s in r["sartlar"]}
    assert madde["8/1-e"] is True and madde["8/1-c"] is None
    assert _tahmin(kredi=70)["yariyil"] == 5
    r = _tahmin(kredi=20)
    assert r["yariyil"] is None and not r["uygun"]
    assert not _tahmin(gno=2.4)["uygun"]                        # 8/1-f: 2.50
    assert not _tahmin(kredi=70, gno=2.55)["uygun"]             # 8/1-g: 2.60
    assert _tahmin(kredi=70, gno=2.65)["uygun"]
    assert not _tahmin(basarisiz=["MAT 103E"])["uygun"]         # 8/1-i


def test_otuzdan_yuze_bes_yariyilda_yok_8_1_l():
    r = _tahmin(kredi=70, anadal_ad="Makina Mühendisliği Lisans", anadal_kod="MAK")
    p = {x["etiket"]: x for x in r["programlar"]}
    assert p["Bilgisayar Mühendisliği (%100 İngilizce)"]["durum"] == "yapamaz"
    assert p["Elektrik Mühendisliği (%30 İngilizce)"]["durum"] != "yapamaz"
    r = _tahmin(kredi=40, anadal_ad="Makina Mühendisliği Lisans", anadal_kod="MAK")
    assert {x["etiket"]: x for x in r["programlar"]}["Bilgisayar Mühendisliği (%100 İngilizce)"]["durum"] != "yapamaz"


def test_durumlar():
    r = _tahmin()
    p = {x["etiket"]: x for x in r["programlar"]}
    blg = p["Bilgisayar Mühendisliği (%100 İngilizce)"]
    assert blg["puan"] == YT.degerlendirme_puani(500.0, 533.13588, 3.6)
    assert blg["durum"] == "zayif" and blg["fark"] < 0 and 3.6 < blg["gerekenGno"] <= 4.0
    assert p["Çevre Mühendisliği (%30 İngilizce)"]["durum"] == "guclu"
    # Kontenjan açılmış, kimse yerleşmemiş.
    assert p["Jeofizik Mühendisliği (%30 İngilizce)"]["durum"] == "yerlesen_yok"
    # EA puanı yok → Ekonomi hesaplanamaz.
    assert p["Ekonomi (%100 İngilizce)"]["durum"] == "hesaplanamaz" and "EA" in r["eksikTur"]
    r = _tahmin(osys={"SAY": 500.0, "EA": 480.0})
    assert {x["etiket"]: x for x in r["programlar"]}["Ekonomi (%100 İngilizce)"]["puan"] is not None
    sira = [x["durum"] for x in r["programlar"]]
    assert sira == sorted(sira, key=YT._SIRA.get)


def test_uc_ve_site():
    import site_kur
    assert "/api/yataytahmin" in server.READ_ONLY_PATHS
    assert "yatay_tahmin" in site_kur.ENGINE


_BETIK = r'''
import sys, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1] + "/src"); sys.path.insert(0, sys.argv[1] + "/tools")
import vitrin
vitrin.kur(Path(tempfile.mkdtemp(prefix="v207-")))
from itucap import server
st = server.State(label="ben")
r = st.dispatch("/api/yataytahmin", {"osys": {"SAY": "487,5"}, "sinavYili": "2024"})["yatayTahmin"]
print(json.dumps({"gno": r["gno"], "kredi": r["kredi"], "yy": r["yariyil"], "n": len(r["programlar"]),
                  "puanli": sum(1 for p in r["programlar"] if p["puan"] is not None)}))
'''


def test_vitrin_ogrencisi():
    cikti = subprocess.run([sys.executable, "-c", _BETIK, str(KOK)], capture_output=True,
                           text=True, check=True, timeout=240).stdout.strip().splitlines()[-1]
    r = json.loads(cikti)
    assert r["gno"] and r["kredi"] > 0 and r["n"] >= 40 and r["puanli"] >= 30


def test_arayuz():
    from itucap import ui as UI
    K = UI.kaynak()
    for parca in ("function yatayTahminDialog(", "function yatayTahminHesapla(", 'api("/api/yataytahmin"',
                  'localStorage_get("yatayTahmin")', '"Yatay geçiş şansı (geçmiş taban puanlar)"',
                  ".ytliste{", 'id="ytSonuc" aria-live="polite"', 'id="yatayTahminAc"'):
        assert parca in K, parca


def test_ceviri():
    from itucap import ceviri
    assert ceviri.TAM["Yatay geçiş şansı"] == "Internal transfer chances"
    assert ceviri.TAM["Gereken AGNO"] == "GPA needed"
