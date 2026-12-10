"""Faz 211 — kayıt haftası arşivinden doluş geçmişi."""
from __future__ import annotations

import io
import json
import shutil
import sqlite3
import subprocess
import sys
import tarfile
from datetime import datetime, timezone
from pathlib import Path

import pytest

from itucap import ceviri, server
from itucap import kontenjan_arsivi as KA
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
K = UI.kaynak()


def _psv(satirlar):
    return "\n".join(f"{crn}|{ders}|Yüz yüze|Hoca {crn}|EEB|Pazartesi|08:30/11:29|D1|{k}|{y}|X_LS"
                     for crn, ders, k, y in satirlar)


def _an(s):
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def _arsiv(kok, donem="202720"):
    """10:00 ilk görüntü: 2 dolu başta; 10:30'da 1 doldu; ertesi gün 14:00'te 3 doldu."""
    KA.arsivle(kok, _psv([(1, "BLG 101E", 10, 5), (2, "BLG 101E", 20, 20), (3, "MAT 103E", 5, 0),
                          (4, "MAT 103E", 30, 1)]), an=_an("2027-01-26T10:00+03:00"), donem=donem)
    KA.arsivle(kok, _psv([(1, "BLG 101E", 10, 10), (2, "BLG 101E", 20, 20), (3, "MAT 103E", 5, 3),
                          (4, "MAT 103E", 30, 2)]), an=_an("2027-01-26T10:30+03:00"), donem=donem)
    KA.arsivle(kok, _psv([(1, "BLG 101E", 10, 10), (2, "BLG 101E", 20, 20), (3, "MAT 103E", 5, 5),
                          (4, "MAT 103E", 30, 2)]), an=_an("2027-01-27T14:00+03:00"), donem=donem)


def test_dersler_dosyasi(tmp_path):
    _arsiv(tmp_path)
    d = json.loads((tmp_path / "202720" / "dersler.json").read_text(encoding="utf-8"))
    assert d["1"] == ["BLG 101E", "Hoca 1"] and d["4"][0] == "MAT 103E"
    assert KA.dersleri_oku("crn|başlık\n7|FIZ 101|x|H|b|g|s|r|1|1|y") == {"7": ["FIZ 101", "H"]}


def test_ozet_ilk_goruntu(tmp_path):
    _arsiv(tmp_path)
    o = KA.ozetle(tmp_path / "202720")
    assert o["ilk"] == "2027-01-26T10:00+03:00"


def test_dolma_gecmisi(tmp_path):
    _arsiv(tmp_path)
    g = KA.dolma_gecmisi(tmp_path / "202720")
    assert g["crn"]["1"][:2] == [30, 0]                 # 30 dk sonra doldu
    assert g["crn"]["2"][:2] == [None, 1]               # başta dolu
    assert g["crn"]["3"][:2] == [28 * 60, 0]            # ertesi gün 14:00
    assert g["crn"]["4"][:2] == [None, 0]               # dolmadı
    assert g["ders"]["BLG 101E"] == [2, 1, 1, 30, 30]
    assert g["ders"]["MAT 103E"] == [2, 1, 0, 1680, 1680]
    assert KA.dolma_gecmisi(tmp_path / "yok") is None


def test_gecmis_bu_ve_gecen_yil(tmp_path):
    _arsiv(tmp_path, "202620")
    g = KA.gecmis(tmp_path, "202720")
    assert g["donem"] == "202720" and list(g["donemler"]) == ["202620"]
    assert KA.gecmis(tmp_path, "")["donemler"] == {}


def test_site_dosyasi(tmp_path):
    import site_kur
    _arsiv(tmp_path / "arsiv", "202620")
    kat = tmp_path / "k.sqlite3"
    con = sqlite3.connect(kat)
    con.execute("CREATE TABLE lesson(crn TEXT, term TEXT)")
    con.execute("INSERT INTO lesson VALUES ('9', '202720')")
    con.commit(); con.close()
    hedef = tmp_path / "kontenjan-gecmis.json"
    assert site_kur.kontenjan_gecmisi_yaz(kat, tmp_path / "arsiv", hedef) == 1
    assert json.loads(hedef.read_text(encoding="utf-8"))["donemler"]["202620"]["ders"]["BLG 101E"][0] == 2
    assert site_kur.kontenjan_gecmisi_yaz(kat, tmp_path / "yok", tmp_path / "x.json") == 0
    assert not (tmp_path / "x.json").exists()


def test_arsiv_acici_yol_disina_cikmaz(tmp_path):
    import kontenjan_gecmis_ac as KG
    tb = io.BytesIO()
    with tarfile.open(fileobj=tb, mode="w") as t:
        for ad, veri in (("202720/ozet.json", b"{}"), ("../kacak.txt", b"x"), ("README.md", b"#")):
            bilgi = tarfile.TarInfo(ad); bilgi.size = len(veri)
            t.addfile(bilgi, io.BytesIO(veri))
    hedef = tmp_path / "data" / "kontenjan-arsivi"
    hedef.mkdir(parents=True)
    (hedef / "eski.txt").write_text("eski")
    assert KG.ac(tb.getvalue(), hedef) == 1
    assert (hedef / "202720" / "ozet.json").exists() and (hedef / "README.md").exists()
    assert not (tmp_path / "data" / "kacak.txt").exists() and not (hedef / "eski.txt").exists()


def _js(govde):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("function dolmaSuresiYazi(")
    blok = K[i:K.index("function dolmaGecmisiHTML(", i)]
    r = subprocess.run([node, "-e", blok + "\n" + govde], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_metinler_ve_risk():
    G = {"donem": "202720", "donemler": {
        "202720": {"crn": {"11": [40, 0, 0], "12": [None, 1, 0]}, "ders": {}},
        "202620": {"crn": {}, "ders": {"BLG 101E": [4, 2, 1, 600, 20], "MAT 103E": [3, 0, 0, None, None],
                                       "FIZ 101E": [2, 1, 0, 3000, 3000]}}}}
    o = _js(f"const G = {json.dumps(G)}; console.log(JSON.stringify(["
            "dolmaGecmisi(G, 'BLG 101E', '11'), dolmaGecmisi(G, 'MAT 103E', '12'),"
            "dolmaGecmisi(G, 'FIZ 101E', '99'), dolmaGecmisi(null, 'X', '1'),"
            "[10, 30, 31, 119, 125, 3000].map(dolmaSuresiYazi)]));")
    assert o[0] == {"satirlar": ["Bu dönem kayıt açıldıktan sonra 40 dakikada doldu",
                                 "Geçen yıl 4 şubenin 3 tanesi doldu, en hızlısı ilk 30 dakikada"],
                    "hizli": True}
    assert o[1] == {"satirlar": ["Bu dönem kayıt açılırken zaten doluydu",
                                 "Geçen yıl 3 şubenin hiçbiri dolmadı"], "hizli": False}
    assert o[2] == {"satirlar": ["Geçen yıl 2 şubenin 1 tanesi doldu, en hızlısı 2 günde"], "hizli": False}
    assert o[3] == {"satirlar": [], "hizli": False}
    assert o[4] == ["ilk 30 dakikada", "ilk 30 dakikada", "31 dakikada", "119 dakikada", "2 saatte", "2 günde"]


def test_baglanti_ve_ingilizce():
    assert "/api/kontenjangecmis" in server.READ_ONLY_PATHS
    assert "${dolmaGecmisiHTML(p.cand.course, p.sec.crn)}" in K
    assert "dolmaGecmisi(KONTENJAN_GECMIS_VERI, p.cand.course, p.sec.crn).hizli" in K
    wf = (KOK / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
    assert "python tools/kontenjan_gecmis_ac.py" in wf
    import re
    kal = ceviri.paket()["kaliplar"]
    for t in ("Bu dönem kayıt açıldıktan sonra 40 dakikada doldu",
              "Geçen yıl 4 şubenin 3 tanesi doldu, en hızlısı 2 saatte",
              "Geçen yıl 3 şubenin hiçbiri dolmadı"):
        assert any(re.match(p, t) for p, _ in kal), t
