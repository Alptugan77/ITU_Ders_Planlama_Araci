"""Faz 164 — notlar gelince (sıralı liste #3).

Transkript yazan her uç önce/sonra özetinin farkını (`notFarki`) döndürüyor;
arayüz geçilen/kalınan dersleri, GNO, kredi, kredi sınırı ve tahmini bitiş
değişimini tek notta gösteriyor.
"""
import json
import pathlib
import sqlite3
import subprocess
import sys

import pytest

from itucap import not_sonrasi as NS
from itucap import server as SV
from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def _con():
    con = sqlite3.connect(":memory:")
    con.executescript("""CREATE TABLE course (code TEXT, name TEXT);
      INSERT INTO course VALUES ('MAT 103E','Mathematics I'),('FIZ 101E','Physics I');""")
    return con


def test_fark_turleri():
    once = {"graded": {"MAT 103E": "DD", "KIM 101E": "BB", "ING 101": "CC"},
            "taking": ["FIZ 101E", "ATA 121"], "gpa": 2.1, "credits": 30.0, "maxLoad": 21}
    sonra = {"graded": {"MAT 103E": "DD", "KIM 101E": "AA", "FIZ 101E": "FF", "BLG 101E": "BA"},
             "taking": ["ATA 121"], "gpa": 2.3, "credits": 33.0, "maxLoad": 21}
    f = NS.fark(_con(), once, sonra)
    assert [(x["course"], x["grade"]) for x in f["passed"]] == [("BLG 101E", "BA")]
    assert [(x["course"], x["grade"], x["title"]) for x in f["failed"]] == [("FIZ 101E", "FF", "Physics I")]
    assert [(x["course"], x["old"], x["grade"]) for x in f["changed"]] == [("KIM 101E", "BB", "AA")]
    assert [x["course"] for x in f["removed"]] == ["ING 101"]
    assert f["gpa"] == {"old": 2.1, "new": 2.3} and f["credits"] == {"old": 30.0, "new": 33.0}
    assert f["maxLoad"] is None
    assert f["stillTaking"] == ["ATA 121"]


def test_degisiklik_yoksa_none():
    d = {"graded": {"MAT 103E": "BB"}, "taking": [], "gpa": 3.0, "credits": 4.0, "maxLoad": 24}
    assert NS.fark(_con(), d, dict(d)) is None


def test_uclar_ve_kaynak():
    assert SV.State.NOT_UCLARI == {"/api/transcript", "/api/transcript/paste",
                                   "/api/transcript/remove", "/api/transcript/restore"}
    assert 'id="notSonrasi"' in KAYNAK and "function renderNotSonrasi(" in KAYNAK
    assert '"not_sonrasi"' in (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900})
    hata = []; pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    r = {"once": pg.locator("#notSonrasi").is_visible()}
    kod = pg.evaluate("DATA.candidates.slice(0,3).map(c => c.course)")
    pg.evaluate('''async k => applyState(await api('/api/transcript', {items: [
      {course: k[0], grade: 'AA'}, {course: k[1], grade: 'BB'}, {course: k[2], grade: 'FF'}],
      replace: false}), {varsayilanKip: true})''', kod)
    pg.wait_for_timeout(800)
    ns = pg.locator("#notSonrasi")
    r.update(kod=kod, gorunur=ns.is_visible(), metin=ns.inner_text(),
             dataTasimaz="notFarki" in pg.evaluate("Object.keys(DATA)"))
    # aynı notları yeniden kaydetmek: fark yok, not kapanır
    pg.evaluate('''async k => applyState(await api('/api/transcript', {items: [
      {course: k[0], grade: 'AA'}], replace: false}), {varsayilanKip: true})''', kod)
    pg.wait_for_timeout(500)
    r["degismeyince"] = ns.is_visible()
    pg.evaluate('''async k => applyState(await api('/api/transcript/remove', {course: k[2]}),
      {varsayilanKip: true})''', kod)
    pg.wait_for_timeout(500)
    r["silince"] = ns.inner_text()
    pg.click("#dilBtn"); pg.wait_for_timeout(500)
    r["en"] = ns.inner_text()
    pg.click("#nsHarita"); pg.wait_for_timeout(300)
    r["harita"] = pg.locator("#roadmapSection").is_visible()
    pg.click("#nsKapat"); pg.wait_for_timeout(200)
    r["kapali"] = ns.is_visible()
    r["hata"] = hata
    print(json.dumps(r, ensure_ascii=False))
    b.close()
h.shutdown()
"""


def test_UCTAN_UCA_not_notu():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True,
                         text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["once"] is False and r["gorunur"] is True
    a, b, c = r["kod"]
    m = r["metin"]
    assert f"Yeni geçilen (2)" in m and a in m and b in m, m
    assert "Kalınan (1)" in m and c in m and "FF" in m, m
    assert "GNO (tahmini)" in m and "Tamamlanan kredi" in m and "Tahmini bitiş" in m, m
    assert r["dataTasimaz"] is False
    assert r["degismeyince"] is False
    assert "Transkriptten çıkan" in r["silince"] and c in r["silince"]
    en = r["en"]
    assert "Grades processed" in en and "Removed from transcript" in en, en
    assert "işlendi" not in en and "Transkriptten" not in en, en
    assert r["harita"] is True
    assert r["kapali"] is False
