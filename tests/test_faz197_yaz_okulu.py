"""Faz 197 — yaz okulu planlayıcı: İTÜ Yaz Öğretimi Yönetmeliği (RG 14.06.2025/32926)."""
import sys
from pathlib import Path

from itucap import server
from itucap import yaz_okulu as YO

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))


def _d(kod, kr=3, ad="Ders", **k):
    return {"course": kod, "name": ad, "credits": kr, "yer": "itu", **k}


def _maddeler(r):
    return {(b["madde"], b["durum"]) for b in r["genel"] + [x for d in r["dersler"] for x in d["bulgular"]]}


def test_yonetmelik_sabitleri():
    assert (YO.YAZ_AZAMI_KREDI, YO.DIS_TOPLAM_AZAMI, YO.DIS_ASGARI_NOT) == (12.0, 9.0, "CC")
    assert "14.06.2025/32926" in YO.KAYNAK


def test_12_kredi_siniri():
    tamam = YO.denetle([_d("A 101", 4), _d("B 101", 4), _d("C 101", 4)])
    assert tamam["toplam"] == 12 and tamam["durum"] == "tamam"
    asim = YO.denetle([_d("A 101", 4), _d("B 101", 4), _d("C 101", 4.5)])
    assert ("7/3", "hata") in _maddeler(asim) and asim["durum"] == "hata"


def test_proje_dersi_yasak():
    r = YO.denetle([_d("BLG 492E", 3, "Bitirme Tasarım Projesi")])
    assert ("7/2", "hata") in _maddeler(r)
    assert YO.proje_dersi_mi("Senior Design Project") and not YO.proje_dersi_mi("Veri Yapıları")


def test_onsart():
    assert ("7/1", "hata") in _maddeler(YO.denetle([_d("A 101", onsart="eksik")]))
    assert ("7/1", "uyari") in _maddeler(YO.denetle([_d("A 101", onsart="belirsiz")]))


def test_baska_universite_kosullari():
    dis = {"uni": "X Üniversitesi", "kod": "CMPE 250", "kredi": 2, "dil": "tr", "tabanTamam": None}
    r = YO.denetle([_d("BLG 312E", 3, yer="dis", dis=dis)])
    m = _maddeler(r)
    assert ("8/1", "hata") in m                       # kredi az + İngilizce ders Türkçe
    assert ("8/2", "uyari") in m                      # taban puanı kontrol edilmedi
    assert ("8/5", "bilgi") in m
    # Sayılan kredi diğer dersin kredisi.
    assert r["dersler"][0]["sayilan"] == 2 and r["disBuYaz"] == 2
    iyi = YO.denetle([_d("BLG 312", 3, yer="dis",
                         dis={**dis, "kredi": 4, "tabanTamam": True})])
    assert not any(d == "hata" for _, d in _maddeler(iyi))
    dusuk = YO.denetle([_d("BLG 312", 3, yer="dis", dis={**dis, "kredi": 4, "tabanTamam": False})])
    assert ("8/2", "hata") in _maddeler(dusuk)


def test_dis_toplam_9_kredi():
    dis = {"uni": "X", "kredi": 4, "dil": "en", "tabanTamam": True}
    r = YO.denetle([_d("A 101E", 4, yer="dis", dis=dis)], onceki_dis_kredi=6)
    assert r["disToplam"] == 10 and ("7/4", "hata") in _maddeler(r)
    r = YO.denetle([_d("A 101E", 4, yer="dis", dis=dis)], onceki_dis_kredi=5)
    assert ("7/4", "hata") not in _maddeler(r)


def test_arastirma_ve_yurtdisi():
    dis = {"uni": "X", "kredi": 3, "dil": "en", "tur": "arastirma"}
    assert ("8/3", "uyari") in _maddeler(YO.denetle([_d("A 101E", yer="dis", dis=dis)], sinif=3))
    assert ("8/3", "bilgi") in _maddeler(YO.denetle([_d("A 101E", yer="dis", dis=dis)], sinif=4))
    r = YO.denetle([_d("A 101E", yer="dis", dis={**dis, "tur": "yurtdisi"})])
    assert ("8/4", "bilgi") in _maddeler(r) and ("8/2", "uyari") not in _maddeler(r)


def test_dilekce():
    dis = {"uni": "X Üniversitesi", "kod": "CMPE 250", "kredi": 4}
    t = YO.dilekce({"bolum": "Bilgisayar Mühendisliği"},
                   [_d("BLG 312E", 3, "İşletim Sistemleri", yer="dis", dis=dis)], "09.12.2026")
    assert "BİLGİSAYAR MÜHENDİSLİĞİ BAŞKANLIĞINA" in t and "8. maddesi" in t
    assert "X Üniversitesi / CMPE 250 (4 kredi) → İTÜ BLG 312E" in t
    assert YO.dilekce({}, [_d("A 101")], "x") == ""


def test_uc_ve_site():
    import site_kur
    assert "/api/yazdenetle" in server.READ_ONLY_PATHS
    assert "yaz_okulu" in site_kur.ENGINE


def test_arayuz():
    from itucap import ui as UI
    K = UI.kaynak()
    for parca in ("function yazPlanDialog(", "function yazAdaylari(", 'api("/api/yazdenetle"',
                  'id="yazPlanBtn"', '"Yaz okulu planlayıcı"', 'localStorage_get("yazPlan")',
                  ".yzcubuk{", 'id="yzDilekce" data-cevirme'):
        assert parca in K, parca
    # İşaretsiz taban kutusu "düşük" değil, "kontrol edilmedi".
    assert 'd.tabanTamam = g.checked ? true : null' in K


def test_ceviri():
    from itucap import ceviri
    assert ceviri.TAM["Yaz okulu planlayıcı"] == "Summer school planner"
