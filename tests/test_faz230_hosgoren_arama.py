"""Faz 230 — hoşgörülü arama: aksansız, boşluksuz kod, yazım hatasına yakın eşleşme.

Aday listesi (`filteredCandidates`) ve Ctrl+K paleti (`hizliAraDialog`) aynı
yardımcıyı (`hosgorSuz`) kullanıyor. Tam eşleşme varsa yalnız onlar; yoksa
yakın eşleşmeler, sayaçta/palette bir notla.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess

import pytest

from itucap import ceviri
from itucap import ui as UI

K = UI.kaynak()
ADLAR = ("hosgorKatla", "duzeltmeMesafesi", "hosgorHazirla", "hosgorYakinKelime",
         "hosgorEslesme", "hosgorSuz")


def _js() -> str:
    parcalar = []
    for ad in ADLAR:
        m = re.search(r"function " + ad + r"\(.*?\n\}", K, re.S)
        assert m, ad
        parcalar.append(m.group(0))
    return "\n".join(parcalar)


def _node(ifade: str):
    if not shutil.which("node"):
        pytest.skip("node yok")
    js = _js() + "\nconsole.log(JSON.stringify(" + ifade + "));"
    r = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


DERSLER = ["BLG 223E Veri Yapıları Data Structures", "MAK 221E Termodinamik I Thermodynamics",
           "ISL 201 İşletme Ekonomisi", "MAT 103E Matematik I Mathematics I",
           "FIZ 101E Fizik I Physics I Ayşe Öğretmen"]


def _ara(q):
    return _node(f"hosgorSuz({json.dumps(DERSLER)}, {json.dumps(q)}, x => x)")


def test_katlama():
    assert _node('["İŞLETME", "Öğrenme", "ıı", "Çağ-Ünlü!"].map(hosgorKatla)') == \
        ["isletme", "ogrenme", "ii", "cag unlu"]


def test_tam_eslesme_aksansiz_ve_kod():
    assert _ara("isletme")["liste"] == [DERSLER[2]]
    assert _ara("ogretmen")["liste"] == [DERSLER[4]]
    assert _ara("blg223")["liste"] == [DERSLER[0]]          # boşluksuz kod
    assert _ara("mak 221")["liste"] == [DERSLER[1]]
    assert _ara("veri yapi") == {"liste": [DERSLER[0]], "yakin": False}
    assert _ara("")["liste"] == DERSLER


def test_yazim_hatasi_yakin_eslesme():
    r = _ara("termodnamik")
    assert r == {"liste": [DERSLER[1]], "yakin": True}
    assert _ara("termodianmik")["liste"] == [DERSLER[1]]     # yer değiştirme
    assert _ara("matematk")["liste"] == [DERSLER[3]]
    assert _ara("strcture")["liste"] == [DERSLER[0]]
    assert _ara("termod")["yakin"] is False                  # önek = tam eşleşme


def test_tam_varsa_yakin_eklenmez_ve_kisa_kelime_kesin():
    # "fizik" tam eşleşiyor; "fizk" yakın olsa da tam varken gelmez.
    assert _ara("fizik") == {"liste": [DERSLER[4]], "yakin": False}
    # 3 harfli kelime düzeltilmez: "blq" hiçbir şeyle eşleşmez.
    assert _ara("blq")["liste"] == []
    assert _ara("qwertyuiop")["liste"] == []


def test_mesafe_siniri():
    assert _node('[duzeltmeMesafesi("abcd","abdc",1), duzeltmeMesafesi("abcd","wxyz",1),'
                 ' duzeltmeMesafesi("kitten","sitting",3)]') == [1, 2, 3]


def test_baglanti_ve_ceviri():
    assert "hosgorSuz(suzulmus, q," in K and "ARAMA_YAKIN = yakin;" in K
    assert "hosgorSuz(tum, qRaw, o => o.ara, katliOnbellek)" in K
    tam = ceviri.paket()["tam"]
    for tr in ("Tam eşleşme yok; yazım hatasına yakın dersler gösteriliyor",
               "Tam eşleşme yok; yazım hatasına yakın sonuçlar"):
        assert tr in K
        assert tr in tam
