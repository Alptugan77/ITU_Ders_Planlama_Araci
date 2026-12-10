"""Faz 209 — konuya göre ders arama (OBS ders katalog formlarının dizini)."""
from __future__ import annotations

import json
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, server
from itucap import konu_arama as KA
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
K = UI.kaynak()


def _form(anahtar, ad_tr, ad_en, tanim_en="", haftalar_tr=(), haftalar_en=(), dolu=True):
    return {"anahtar": anahtar, "kodlar": [anahtar, anahtar + "E"], "ad": {"tr": ad_tr, "en": ad_en},
            "tanim": {"tr": "", "en": tanim_en},
            "haftalar": {"tr": [{"hafta": i + 1, "konu": k} for i, k in enumerate(haftalar_tr)],
                         "en": [{"hafta": i + 1, "konu": k} for i, k in enumerate(haftalar_en)]},
            "dolu": dolu}


DOSYALAR = {
    "BLG": {
        "BLG 454": _form("BLG 454", "Öğrenmeye Giriş", "Introduction to Learning",
                         "Supervised and unsupervised learning.",
                         ["Giriş", "Makine öğrenmesine giriş", "Karar ağaçları"],
                         ["Introduction", "Introduction to machine learning", "Decision trees"]),
        "BLG 223": _form("BLG 223", "Veri Yapıları", "Data Structures", "",
                         ["Giriş", "Yığın"], ["Introduction", "Stack"]),
        "BLG 999": _form("BLG 999", "İskelet", "Skeleton", dolu=False),
    },
    "MAT": {
        "MAT 271": _form("MAT 271", "Olasılık", "Probability", "Machine learning examples.",
                         ["Olasılık"], ["Probability"]),
    },
}


def test_dizin_yalniz_dolu_formlar_ve_sirali():
    d = KA.dizin_kur(DOSYALAR)
    assert [s["k"] for s in d] == ["BLG 223", "BLG 454", "MAT 271"]
    s = d[1]
    assert s["c"] == ["BLG 454", "BLG 454E"]
    assert s["ad"] == ["Öğrenmeye Giriş", "Introduction to Learning"]
    assert s["h"][1] == [2, "Makine öğrenmesine giriş", "Introduction to machine learning"]


def test_site_dizin_dosyasi(tmp_path):
    import site_kur
    from itucap import ders_katalog as DK
    yol = tmp_path / "k.sqlite3"
    con = sqlite3.connect(yol)
    DK.tablo_kur(con)
    for b in DOSYALAR.values():
        for v in b.values():
            DK.kaydet(con, v)
    con.commit(); con.close()
    hedef = tmp_path / "ders-icerik"
    site_kur.ders_icerigini_ayir(yol, hedef)
    d = json.loads((hedef / KA.DIZIN_DOSYASI).read_text(encoding="utf-8"))
    assert [s["k"] for s in d] == ["BLG 223", "BLG 454", "MAT 271"]
    assert "konu_arama" in site_kur.ENGINE


def _ara(q):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("function konuKatla(")
    blok = K[i:K.index("const KONU_ROL", i)]
    dizin = json.dumps(KA.dizin_kur(DOSYALAR), ensure_ascii=False)
    betik = blok + f"\nconsole.log(JSON.stringify(konuAra({dizin}, {json.dumps(q, ensure_ascii=False)})));"
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_arama_iki_dilde_ve_aksansiz():
    for q in ("makine öğrenmesi", "MAKINE OGRENMESI", "machine learning"):
        r = _ara(q)
        assert [x["k"] for x in r][:1] == ["BLG 454"], q
    r = _ara("machine learning")
    # tanımda geçen ders de bulunuyor ama haftası olan önde
    assert [x["k"] for x in r] == ["BLG 454", "MAT 271"]
    assert r[0]["haftalar"][0][0] == 2
    assert r[1]["haftalar"] == []


def test_her_kelime_gecmeli_ve_kisa_sorgu():
    assert _ara("machine stack") == []
    assert _ara("a") == []
    assert [x["k"] for x in _ara("yığın")] == ["BLG 223"]


def test_ders_bilgisi_rol_ve_sube():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE lesson(crn TEXT, course_code TEXT, teaching_method TEXT)")
    con.executemany("INSERT INTO lesson VALUES (?,?,?)", [
        ("1", "BLG 454E", "Yüz Yüze"), ("2", "BLG 454E", "Yüz Yüze"), ("3", "MAT 271E", "Ek Sınav")])
    b = KA.ders_bilgisi(con, ["BLG 454", "BLG 454E", "MAT 271E"], {"BLG 454E": "CAP"})
    assert b["BLG 454E"] == {"subeler": 2, "rol": "CAP"}
    assert b["BLG 454"] == {"subeler": 0, "rol": "PLAN_DISI"}
    assert b["MAT 271E"]["subeler"] == 0          # ek sınav şubesi sayılmıyor
    assert KA.ders_bilgisi(con, [], {}) == {}


def test_uclar_salt_okunur_ve_arayuz():
    assert {"/api/konudizin", "/api/konubilgi"} <= server.READ_ONLY_PATHS
    assert "function konuAramaDialog(" in K
    assert 'ac: () => konuAramaDialog()' in K          # Araçlar ve ⌘K
    assert 'konuAramaDialog($("#katQ").value.trim())' in K   # katalog penceresinden
    assert 'fetch("ders-icerik/dizin.json"' in K


def test_ingilizce():
    tam = ceviri.paket()["tam"]
    for t in ("Konuya göre ders ara", "bu dönem açık", "bu dönem açılmıyor",
              "bu konuyu işleyen ders bulunamadı", "dersin tanımında geçiyor"):
        assert t in tam, t
