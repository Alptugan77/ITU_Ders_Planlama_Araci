"""Faz 222 — dersi geçmiş dönemlerde verenler (itu-web-archive)."""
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
from itucap import gecmis_hoca as GH
from itucap import ui as UI
from itucap.sources import gecmis_hoca as SG

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
K = UI.kaynak()

CSV = """,CRN,Course Code,Course Title,Teaching Method,Instructor,Building,Day,Time,Room,Capacity,Enrolled
0,1,BLG 102E,X,Physical (Face to face),Ali Çakmak,B,Monday,13:00/14:59,1,10,9
1,2,BLG 102E,X,Physical (Face to face),Ali  Çakmak,B,Monday,15:00/16:59,1,10,9
2,2,BLG 102E,X,Physical (Face to face),Ali Çakmak,B,Monday,15:00/16:59,1,10,9
3,3,BLG 102E,X,Physical (Face to face),Ayşe Tosun,B,Tuesday,13:00/14:59,1,10,9
4,4,BLG 113E,Y,Ek Sınav,Burak Üstündağ,-,-,-/-,-,0,1
5,5,BLG 210E,Z,Physical (Face to face),-,B,Friday,09:00/10:59,1,10,9
"""


def test_donemler_sec_son_goruntu_ve_onceki():
    tarihler = ["2023-04-15", "2025-02-01", "2025-05-14", "2025-10-15", "2026-01-15",
                "2026-04-15", "2026-07-15", "2026-10-15"]
    assert SG.donemler_sec(tarihler, "202710") == [
        ("202620", "2026-04-15"), ("202610", "2025-10-15"), ("202520", "2025-05-14"),
        ("202320", "2023-04-15")]
    assert SG.donemler_sec(tarihler, "202710", en_fazla=2) == [
        ("202620", "2026-04-15"), ("202610", "2025-10-15")]


def test_sayilar_ek_sinav_hocasiz_ve_tekrar_crn():
    assert SG.sayilar(CSV) == {("BLG 102E", "Ali Çakmak"): 2, ("BLG 102E", "Ayşe Tosun"): 1}


def test_kaydet_getir_brans():
    con = sqlite3.connect(":memory:")
    GH.kaydet(con, "202620", {("BLG 102E", "Ali Çakmak"): 2, ("BLG 102E", "Ayşe Tosun"): 1})
    GH.kaydet(con, "202610", {("BLG 102E", "Ayşe Tosun"): 3})
    GH.kaydet(con, "202620", {("BLG 102E", "Ali Çakmak"): 1})      # dönem yenileniyor
    assert GH.getir(con, "BLG 102E") == [["202620", [["Ali Çakmak", 1]]],
                                         ["202610", [["Ayşe Tosun", 3]]]]
    assert GH.brans_dosyalari(con) == {"BLG": {"BLG 102E": GH.getir(con, "BLG 102E")}}
    assert GH.getir(sqlite3.connect(":memory:"), "BLG 102E") == []    # tablo yok


def test_site_dosyalari_ve_katalogdan_silinir(tmp_path):
    import site_kur
    yol = tmp_path / "k.sqlite3"
    con = sqlite3.connect(yol)
    GH.kaydet(con, "202620", {("BLG 102E", "Ali Çakmak"): 2, ("MAT 103E", "Ayşe Tosun"): 1})
    con.commit(); con.close()
    assert site_kur.gecmis_hocalari_ayir(yol, tmp_path / "gecmis-hoca") == 2
    d = json.loads((tmp_path / "gecmis-hoca" / "BLG.json").read_text(encoding="utf-8"))
    assert d == {"BLG 102E": [["202620", [["Ali Çakmak", 2]]]]}
    con = sqlite3.connect(yol)
    assert not con.execute("SELECT name FROM sqlite_master WHERE name='gecmis_hoca'").fetchall()
    assert "gecmis_hoca" in site_kur.ENGINE
    assert "/api/gecmishoca" in server.READ_ONLY_PATHS


def test_is_akisi_ve_arayuz():
    yml = (KOK / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
    assert "python -m itucap.pipeline gecmis-hocalar" in yml and "path: data/onceki_donem" in yml
    assert 'id="gecmisHocaKutu"' in K and K.count("gecmisHocaYukle(cand, $(\"#gecmisHocaKutu\"))") == 2
    assert "fetch(`gecmis-hoca/${encodeURIComponent(brans)}.json`)" in K


def test_bu_donem_hoca_gecmisi_node():
    if not shutil.which("node"):
        pytest.skip("node yok")
    fn = re.search(r"function buDonemHocaGecmisi\(.*?\n\}", K, re.S).group(0)
    js = (fn + "\nconsole.log(JSON.stringify(buDonemHocaGecmisi("
          "[{instructor: 'Ali Çakmak'}, {instructor: 'Ali Çakmak '}, {instructor: 'Yeni Hoca'},"
          " {instructor: 'Sınav Hoca', sinav: 'Ek Sınav'}, {instructor: '-'}],"
          " [['202620', [['Ali Çakmak', 2]]], ['202610', [['Ayşe Tosun', 1]]], ['202520', [['Ali Çakmak', 1]]]])));")
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                    check=True).stdout)
    assert out == [["Ali Çakmak", 2], ["Yeni Hoca", 0]]


def test_ingilizce():
    p = ceviri.paket()
    assert p["tam"].get("Geçmiş dönemlerde verenler")
    assert any(k == r"^(\d+) dönemde verdi$" for k, _ in p["kaliplar"])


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
    print("KUTU:" + json.dumps(pg.evaluate("""async () => {
      const p = picks()[0]; const kod = p.cand.course, hoca = (p.sec.instructor || "").trim();
      courseDialog(kod); await new Promise(r => setTimeout(r, 300));
      const bos = document.querySelector('#gecmisHocaKutu').innerHTML.trim();
      GECMIS_HOCA.set(kod, [["202620", [[hoca, 2], ["Başka Hoca", 1]]], ["202610", [["Başka Hoca", 1]]]]);
      courseDialog(kod); await new Promise(r => setTimeout(r, 300));
      const k = document.querySelector('#gecmisHocaKutu');
      return {bos, hoca, yazi: k.textContent.replace(/\\s+/g, " "), satir: k.querySelectorAll('.ghtablo tr').length}; }"""),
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
    k = json.loads(c["KUTU"])
    assert k["bos"] == "", k                        # vitrinde arşiv yok: bölüm yok
    assert k["satir"] == 2 and "Geçmiş dönemlerde verenler" in k["yazi"], k
    if k["hoca"]:
        assert "1 dönemde verdi" in k["yazi"], k
