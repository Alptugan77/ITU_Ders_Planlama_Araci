"""Faz 210 — vize/final hazırlık kartında sınav konuları."""
from __future__ import annotations

import json
import shutil
import subprocess

import pytest

from itucap import ceviri
from itucap import ui as UI

K = UI.kaynak()

# 202710: 1. hafta 28 Eylül; 16–20 Kasım ara tatil (8. hafta 23 Kasım).
ARALIK = {}
_bas = ["2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02",
        "2026-11-09", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21",
        "2026-12-28", "2027-01-04"]
for _i, _b in enumerate(_bas, 1):
    ARALIK[str(_i)] = {"bas": _b, "son": _b}


def _k(**o):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("function sinavKapsami(")
    blok = K[i:K.index("function sinavKapsamHTML(", i)]
    temel = {"tur": "vize", "tarihler": [], "araliklar": ARALIK, "bugun": "2026-10-01",
             "obs": {"1": "Giriş", "2": "Yığın", "3": "Kuyruk", "6": "Ağaç"}, "kendi": {}}
    temel.update(o)
    betik = blok + f"\nconsole.log(JSON.stringify(sinavKapsami({json.dumps(temel, ensure_ascii=False)})));"
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_tarih_yoksa_ve_takvim_yoksa():
    assert _k() == {"tur": "vize", "eksik": "tarih"}
    assert _k(araliklar={}, tarihler=["2026-11-12"]) == {"tur": "vize", "eksik": "takvim"}


def test_ilk_vize_sinav_haftasindan_onceki_haftalar():
    r = _k(tarihler=["2026-11-12"])           # 7. haftanın perşembesi
    assert r["sinavHaftasi"] == 7 and r["tarih"] == "2026-11-12"
    assert [h["no"] for h in r["haftalar"]] == [1, 2, 3, 4, 5, 6]
    assert r["haftalar"][1] == {"no": 2, "konu": "Yığın", "kaynak": "obs", "durum": "yok",
                                "vizedenSonra": False}
    assert r["haftalar"][3]["kaynak"] == ""


def test_ikinci_vize_oncekinden_sonrasi_ve_kendi_konusu_onde():
    r = _k(tarihler=["2026-10-22", "2026-12-17"], bugun="2026-11-01",
           kendi={"5": {"konu": "Bağlı liste", "durum": "calisildi"}, "2": {"konu": "  "}})
    assert r["sinavHaftasi"] == 11
    assert [h["no"] for h in r["haftalar"]] == [5, 6, 7, 8, 9, 10]
    assert r["haftalar"][0] == {"no": 5, "konu": "Bağlı liste", "kaynak": "kendi",
                                "durum": "calisildi", "vizedenSonra": False}


def test_vizeler_gectiyse_son_vize():
    r = _k(tarihler=["2026-10-22", "2026-11-12"], bugun="2026-12-20")
    assert r["tarih"] == "2026-11-12" and [h["no"] for h in r["haftalar"]] == [5, 6]


def test_final_butun_haftalar_vizeden_sonrasi_isaretli():
    r = _k(tur="final", tarihler=["2026-11-12"])
    assert [h["no"] for h in r["haftalar"]] == list(range(1, 15))
    assert [h["no"] for h in r["haftalar"] if h["vizedenSonra"]] == list(range(7, 15))
    assert not any(h["vizedenSonra"] for h in _k(tur="final")["haftalar"])


def test_karta_bagli():
    assert "${h.no >= 15 ? sinavKapsamHTML(aktifDers, h.no, araliklar, katalogKonu) : \"\"}" in K
    i = K.index("function sinavKapsamHTML(")
    f = K[i:K.index("\n}\n", i)]
    assert 'x.kind === "vize"' in f and "x.course === ders" in f
    assert "[data-sinav-takvim]" in K


def test_ingilizce():
    tam = ceviri.paket()["tam"]
    for t in ("Vize tarihi ekle", "vizeden sonra", "konu girilmemiş"):
        assert t in tam
    kal = [k for k, _ in ceviri.paket()["kaliplar"]]
    assert r"^(\d\d/\d\d/\d{4}) vizesi: (\d+) hafta$" in kal
