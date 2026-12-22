"""Faz 223 — Ayazağa ring saatleri (İTÜ Mobil hafta içi tablosu, 10.12.2026)."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()


def _node(ifade: str):
    if not shutil.which("node"):
        pytest.skip("node yok")
    i = K.index("const RING_GUNDUZ = [")
    j = K.index("const ringSaat =", i)
    js = ("const hhmm = d => String(Math.floor(d / 60)).padStart(2, '0') + ':' + String(d % 60).padStart(2, '0');\n"
          + K[i:j] + "\nconst ringSaat = dk => hhmm(dk % (24 * 60));\n"
          f"console.log(JSON.stringify({ifade}));")
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                     check=True).stdout)


def test_tablo_ekran_goruntuleriyle_ayni():
    s = _node("Object.fromEntries(RING_DURAKLAR.map(d => [d.id, ringSeferleri(d.id).map(ringSaat)]))")
    gunduz = (["09:30"] + [f"{h:02d}:{m:02d}" for h in range(9, 14) for m in (10, 30, 50)
                           if (9, 50) <= (h, m) <= (13, 10)]
              + [f"{h:02d}:{m:02d}" for h in range(14, 18) for m in (10, 30, 50)])
    aksam = ["18:50", "19:10", "19:40", "20:10", "20:40", "21:10", "21:40", "22:10", "22:40",
             "23:10", "23:30"]
    assert len(gunduz) == 12 + 12
    assert s["vadi"] == ["06:30"] + gunduz + aksam + ["23:45", "00:45", "01:45"]
    assert s["golet"] == ["06:00", "07:00"] + gunduz + aksam + ["00:10", "01:10", "02:07"]
    assert s["kyk"] == ["06:00", "07:00"] + gunduz + aksam
    assert s["arikapi"] == ["06:30"] + gunduz + aksam


def test_siradaki_surekli_ve_gece():
    r = _node("[siradakiRing('vadi', 8 * 60, 3), siradakiRing('vadi', 13 * 60 + 15, 2),"
              " siradakiRing('vadi', 23 * 60 + 40, 3).seferler.map(ringSaat),"
              " siradakiRing('vadi', 60, 3).seferler.map(ringSaat), siradakiRing('kyk', 23 * 60 + 31, 3)]")
    assert r[0] == {"surekli": 570, "seferler": []}
    assert r[1]["seferler"] == [14 * 60 + 10, 14 * 60 + 30]          # öğle molası atlandı
    assert r[2] == ["23:45", "00:45", "01:45"]
    assert r[3] == ["01:45"]                                           # gece 01:00: önceki günün seferi
    assert r[4]["seferler"] == []


def test_ders_oncesi_son_sefer():
    r = _node("[dersOncesiRing('arikapi', 10 * 60 + 30, 15), dersOncesiRing('arikapi', 8 * 60 + 30, 15),"
              " dersOncesiRing('golet', 6 * 60 + 10, 15), dersOncesiRing('kyk', 14 * 60 + 30, 15)]")
    assert r[0] == {"surekli": False, "dk": 10 * 60 + 10}
    assert r[1]["surekli"] is True
    assert r[2] is None
    assert r[3] == {"surekli": False, "dk": 14 * 60 + 10}


def test_arayuz_ve_tahmin_notu():
    assert 'ad: "Ring saatleri", yer: ["bugunSection", "schedSection"], ac: () => ringDialog()' in K
    assert 'ac: "ringDialog"' in K
    assert "Yerleşkeler arası süreler doğrulanmamış tahminlerdir" in K
    assert "Tahmini ulaşım (doğrulanmamış)" in K
    assert re.search(r"hafta sonu tarifesi bilinmiyor", K)


def test_ingilizce():
    p = ceviri.paket()
    for t in ("Ring saatleri", "Bütün seferler", "Arı Kapı (metro) önü",
              "Yerleşkeler arası süreler doğrulanmamış tahminlerdir; resmî bir kaynaktan alınmadı."):
        assert p["tam"].get(t), t


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    hatalar = []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => ringDialog()"); pg.wait_for_timeout(200)
    pg.select_option("#ringDurak", "vadi"); pg.wait_for_timeout(100)
    print("SONUC:" + json.dumps(pg.evaluate("""() => [localStorage.getItem('itucap.ringDurak'),
        document.querySelector('#ringSonuc').textContent.replace(/\\s+/g, ' ')]"""), ensure_ascii=False))
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    import tempfile
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    durak, yazi = json.loads(c["SONUC"])
    assert durak == "vadi" and "Bütün seferler" in yazi and "01:45" in yazi, yazi
