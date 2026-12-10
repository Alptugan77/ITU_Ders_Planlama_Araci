"""Faz 199 — geçiş intibakı: yatay geçiş / DGS ile gelen öğrencinin önceki
dersleri anadal planına eşleştirilir ve İTÜ Muafiyet ve İntibak İşlemleri
Yönergesi'ne (Senato 26.05.2017/653, değ. 25.06.2026/915) göre denetlenir."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from itucap import intibak as IB
from itucap import server

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))

PLAN = [
    {"code": "MAT 103E", "names": ["Matematik I", "Mathematics I"], "credits": 4, "term": 1},
    {"code": "MAT 104E", "names": ["Matematik II", "Mathematics II"], "credits": 4, "term": 2},
    {"code": "FIZ 101E", "names": ["Fizik I", "Physics I"], "credits": 3, "term": 1},
    {"code": "FIZ 101EL", "names": ["Fizik I Laboratuvarı", "Physics I Laboratory"], "credits": 1, "term": 1},
    {"code": "ATA 121", "names": ["Atatürk İlkeleri ve İnkılap Tarihi I"], "credits": 0, "term": 1},
    {"code": "BLG 223E", "names": ["Veri Yapıları", "Data Structures"], "credits": 3, "term": 3},
]


def _maddeler(satir):
    return {(b["madde"], b["durum"]) for b in satir["bulgular"]}


def _deg(metin, **k):
    return IB.degerlendir(IB.satirlari_oku(metin), PLAN, bu_yil=2026, **k)


def test_not_donusum_tablosu():
    assert IB.itu_notu("BA") == "BA" and IB.itu_notu("ba+") == "BA+"
    # 4'lük: bantlar (BA+ 3.75–3.99, CC 2.00–2.24, DD 1.00–1.24).
    assert IB.itu_notu("3.80", "4") == "BA+"
    assert IB.itu_notu("2,10", "4") == "CC"
    assert IB.itu_notu("1.10", "4") == "DD"
    # 5'lik: 5=AA 4=BB 3=CB 2=CC 1=DC.
    assert [IB.itu_notu(str(n), "5") for n in (5, 4, 3, 2, 1)] == ["AA", "BB", "CB", "CC", "DC"]
    # 100'lük not çevrilmez (YÖK tablosu belgeden okunmalı).
    assert IB.itu_notu("85", "harf") is None
    assert IB.itu_notu("Geçti") == "BL"
    assert IB.gecer_mi("CC") and not IB.gecer_mi("DC+") and IB.gecer_mi("BL")


def test_satir_okuma():
    s = IB.satirlari_oku("MAT 101; Matematik I; 4; BA; 2024\nFizik I\t3\tCB\nbozuk satır\n\n")
    assert s[0]["kod"] == "MAT 101" and s[0]["ad"] == "Matematik I" and s[0]["kredi"] == 4
    assert s[0]["not"] == "BA" and s[0]["yil"] == 2024
    assert s[1]["ad"] == "Fizik I" and s[1]["kredi"] == 3 and not s[1].get("kod")
    assert s[2].get("hata")
    assert len(s) == 3


def test_benzerlik():
    assert IB.benzerlik("Matematik I", "Mathematics I") == 1.0
    assert IB.benzerlik("Matematik I", "Mathematics II") == 0.0
    assert IB.benzerlik("Fizik I", "Matematik I") == 0.0
    assert IB.benzerlik("Fizik I Laboratuvarı", "Physics I Laboratory") == 1.0
    assert IB.benzerlik("Veri Yapıları ve Algoritmalar", "Data Structures") >= 0.5


def test_eslesme_ve_kredi_6_3():
    r = _deg("MAT 101; Matematik I; 4; BA; 2024\nFizik I; 2; AA; 2024")
    mat, fiz = r["dersler"]
    assert mat["hedef"] == "MAT 103E" and mat["gecerli"]
    assert fiz["hedef"] == "FIZ 101E" and not fiz["gecerli"]
    assert ("6/3", "hata") in _maddeler(fiz)


def test_cc_siniri_6_7_ve_bl():
    r = _deg("Matematik I; 4; DC; 2024")
    assert ("6/7", "hata") in _maddeler(r["dersler"][0])
    # BL yalnız kredisiz İTÜ dersine.
    r = _deg("Fizik I; 3; Geçti; 2024")
    assert ("6/7", "hata") in _maddeler(r["dersler"][0])
    r = _deg("Tarih; 2; Geçti; 2024", secim={"0": "ATA 121"})
    assert r["dersler"][0]["gecerli"]


def test_dgs_havuz_yasagi_5_6():
    r = _deg("Matematik I; 4; AA; 2024", tur="dgs")
    assert ("5/6", "hata") in _maddeler(r["dersler"][0])
    r = _deg("Veri Yapıları; 3; AA; 2024", tur="dgs")
    assert r["dersler"][0]["gecerli"]


def test_bes_yil_5_7_ata_haric():
    r = _deg("Matematik I; 4; AA; 2019")
    assert ("5/7", "hata") in _maddeler(r["dersler"][0])
    r = _deg("Tarih; 0; AA; 2010", secim={"0": "ATA 121"})
    assert r["dersler"][0]["gecerli"]
    assert ("6/4", "bilgi") in _maddeler(r["dersler"][0])


def test_yuzde_elli_6_11_yuksek_not_once():
    r = _deg("Matematik I; 4; CC; 2024\nMatematik II; 4; AA; 2024", plan_kredi=10)
    mat1, mat2 = r["dersler"]
    assert mat2["gecerli"] and not mat1["gecerli"]
    assert ("6/11", "uyari") in _maddeler(mat1)
    assert r["muafKredi"] == 4 and r["planKredi"] == 10


def test_kapsam_ve_tahmini_yariyil():
    r = _deg("Matematik I; 4; AA; 2024\nFizik I; 3; AA; 2024\nFizik I Laboratuvarı; 1; AA; 2024", plan_kredi=100)
    k1 = r["kapsam"][0]
    assert k1["donem"] == 1 and k1["muaf"] == 8 and k1["toplam"] == 8
    assert r["tahminiYariyil"] == 2
    assert r["kaynak"].startswith("İTÜ Muafiyet ve İntibak İşlemleri Yönergesi")


def test_uc_ve_site():
    import site_kur
    assert "/api/intibak" in server.READ_ONLY_PATHS
    assert "intibak" in site_kur.ENGINE


_BETIK = r'''
import sys, json, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1] + "/src"); sys.path.insert(0, sys.argv[1] + "/tools")
import vitrin
vitrin.kur(Path(tempfile.mkdtemp(prefix="v199-")))
from itucap import server
st = server.State(label="ben")
r = st.intibak({"metin": "MAT 101; Matematik I; 4; BA; 2024\nbozuk", "olcek": "harf"})
print(json.dumps({"hedef": r["dersler"][0]["hedef"], "gecerli": r["dersler"][0]["gecerli"],
                  "hata": bool(r["dersler"][1].get("hata")), "plan": r["planKredi"],
                  "secenek": len(r["planSecenek"])}))
'''


def test_vitrin_ogrencisi():
    cikti = subprocess.run([sys.executable, "-c", _BETIK, str(KOK)], capture_output=True,
                           text=True, check=True, timeout=240).stdout.strip().splitlines()[-1]
    r = json.loads(cikti)
    assert r["hedef"].startswith("MAT 103") and r["gecerli"]
    assert r["hata"] and r["plan"] > 100 and r["secenek"] > 20


def test_arayuz():
    from itucap import ui as UI
    K = UI.kaynak()
    for parca in ("function intibakDialog(", "function intibakHesapla(", 'api("/api/intibak"',
                  'localStorage_get("intibak")', '"Geçiş intibakı (yatay geçiş / DGS)"',
                  ".ibtablo{", 'id="ibSonuc" aria-live="polite"'):
        assert parca in K, parca


def test_ceviri():
    from itucap import ceviri
    assert ceviri.TAM["Geçiş intibakı"] == "Transfer course matching"
    assert ceviri.TAM["Muaf kredi (md. 6/11, en çok %50)"].startswith("Exempt credits")
