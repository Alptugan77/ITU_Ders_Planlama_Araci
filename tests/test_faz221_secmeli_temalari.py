"""Faz 221 — seçmeli temaları (Faz 209 konu dizininden anahtar kelimeyle)."""
from __future__ import annotations

import json
import re
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, server
from itucap import konu_tema as KT
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
K = UI.kaynak()


def _satir(k, ad_en, tanim_en="", haftalar_en=()):
    return {"k": k, "c": [k, k + "E"], "ad": ["", ad_en], "t": ["", tanim_en],
            "h": [[i + 1, "", h] for i, h in enumerate(haftalar_en)]}


def test_puan_ad_tanim_hafta_ve_esik():
    # Adda bir kök (4) tek başına yetiyor.
    t = KT.ders_temalari(_satir("YZV 311", "Machine Learning"))
    assert t[0][:2] == ("yz", 4) and t[0][2] == ["machine learning"]
    # Tanımda bir kök (2) yetmez; iki kök (2+2) yeter.
    assert KT.ders_temalari(_satir("X 1", "Course", "Uses robots.")) == []
    assert KT.ders_temalari(_satir("X 2", "Course", "Robots and automation."))[0][0] == "kontrol"
    # Haftalık konular 1'er puan.
    hafta = _satir("X 3", "Course", "", ["Solar energy", "Wind turbines", "Battery storage", "Hydrogen"])
    assert KT.ders_temalari(hafta)[0][:2] == ("enerji", 5)          # energy, solar, wind turbine, battery, hydrogen


def test_sozcuk_basi_ve_en_fazla_uc():
    # "relationship" "ship" değil; "electrical machines" enerji.
    assert KT.ders_temalari(_satir("X", "Relationship Leadership")) == []
    assert KT.ders_temalari(_satir("ELK 431", "Electrical Machines Lab."))[0][0] == "enerji"
    cok = _satir("X", "Machine Learning Energy Ship Music Structural Earthquake")
    assert len(KT.ders_temalari(cok)) == KT.EN_FAZLA


def test_dosya_bicimi_iki_kodla():
    d = KT.temalar_kur([_satir("BLG 454", "Deep Learning"), _satir("ATA 101", "Course")])
    assert d["dersler"]["BLG 454"] == d["dersler"]["BLG 454E"]
    assert "ATA 101" not in d["dersler"]
    ids = [t[0] for t in d["temalar"]]
    assert len(ids) == len(set(ids)) == len(KT.TEMALAR)


def test_site_dosyasi_ve_uc(tmp_path):
    import site_kur
    from itucap import ders_katalog as DK
    yol = tmp_path / "k.sqlite3"
    con = sqlite3.connect(yol)
    DK.tablo_kur(con)
    DK.kaydet(con, {"anahtar": "BLG 454", "kodlar": ["BLG 454", "BLG 454E"],
                    "ad": {"tr": "Derin Öğrenme", "en": "Deep Learning"}, "tanim": {"tr": "", "en": ""},
                    "haftalar": {"tr": [{"hafta": 1, "konu": "Giriş"}], "en": [{"hafta": 1, "konu": "Intro"}]},
                    "dolu": True})
    con.commit(); con.close()
    hedef = tmp_path / "ders-icerik"
    site_kur.ders_icerigini_ayir(yol, hedef)
    t = json.loads((hedef / KT.TEMA_DOSYASI).read_text(encoding="utf-8"))
    assert t["dersler"]["BLG 454E"][0][0] == "yz"
    assert "konu_tema" in site_kur.ENGINE
    assert "/api/konutema" in server.READ_ONLY_PATHS


def test_arayuz():
    assert 'id="candTemaWrap"' in K and "temaSuzgeciCiz();" in K
    assert 'fetch("ders-icerik/temalar.json")' in K and 'api("/api/konutema"' in K
    assert "FILT.tema && !dersTemalari(c.course)" in K
    assert 'ac: "secmeliTemalariAc"' in K and "ac: () => secmeliTemalariAc()" in K


def test_havuzTemaSayilari_node():
    if not shutil.which("node"):
        pytest.skip("node yok")
    bloklar = [re.search(r"function " + ad + r"\(.*?\n\}", K, re.S).group(0)
               for ad in ("dersTemalari", "havuzTemaSayilari")]
    js = ("const KONU_TEMA = {temalar: [['yz', 'Yapay zekâ'], ['enerji', 'Enerji'], ['muzik', 'Müzik']],"
          " dersler: {'BLG 454': [['yz', 4, []]], 'ELK 431E': [['enerji', 4, []], ['yz', 4, []]]}};\n"
          + "\n".join(bloklar) + "\n"
          "console.log(JSON.stringify(havuzTemaSayilari([{course: 'BLG 454E'}, {course: 'ELK 431E'},"
          " {course: 'ATA 101'}])));")
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                    check=True).stdout)
    assert out == [["yz", "Yapay zekâ", 2], ["enerji", "Enerji", 1]]


def test_ingilizce():
    tam = ceviri.paket()["tam"]
    for _, ad, _ in KT.TEMALAR:
        assert tam.get(ad), ad
    assert tam.get("Tema:") and tam.get("Seçmeli temaları")


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    hatalar = []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => secmeliTemalariAc()"); pg.wait_for_timeout(800)
    print("BOS:" + json.dumps(pg.evaluate("() => document.querySelector('#candTemaWrap').hidden")))
    print("TEMA:" + json.dumps(pg.evaluate("""() => {
      const havuz = M().candidates.filter(c => c.pool).map(c => c.course);
      KONU_TEMA = {temalar: [["yz", "Yapay zekâ ve makine öğrenmesi"], ["enerji", "Enerji ve güç sistemleri"]],
                   dersler: Object.fromEntries(havuz.map((k, i) => [k, [[i % 2 ? "enerji" : "yz", 4, []]]]))};
      renderCandFilters(); renderCandidates();
      const once = document.querySelectorAll("#cands tbody tr[data-course]").length;
      document.querySelector('#candTema [data-t="enerji"]').click();
      const sonra = [...document.querySelectorAll("#cands tbody tr[data-course]")].map(t => t.dataset.course);
      return {gorunur: !document.querySelector('#candTemaWrap').hidden, once, sonra,
              beklenen: havuz.filter((k, i) => i % 2), yazi: document.querySelector('#candTema').innerText}; }"""),
      ensure_ascii=False))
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
    assert json.loads(c["BOS"]) is True            # vitrinde ders içeriği yok: satır gizli
    t = json.loads(c["TEMA"])
    assert t["gorunur"] and t["beklenen"], t
    assert sorted(t["sonra"]) == sorted(t["beklenen"]) and len(t["sonra"]) < t["once"], t
    assert "Enerji ve güç sistemleri" in t["yazi"], t
