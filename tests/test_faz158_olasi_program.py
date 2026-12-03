"""Faz 158 — yol haritasındaki dönemin olası haftalık programı.

Kullanıcı 03.12.2026: "can you also add the ability to click in roadmap for a
possible weekly schedule for next semesters".
"""
import json
import pathlib
import subprocess
import sys

import pytest

from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")

_MOTOR = r"""
import sys, json, tempfile, pathlib
sys.path[:0] = ["src", "tools"]
import vitrin
vitrin.kur(pathlib.Path(tempfile.mkdtemp()))
from itucap import server
st = server.State(label="ben")
d = st.snapshot()
out = {"terms": [], "hatalar": []}
for t in d["roadmap"]["terms"]:
    if t["current"] or t.get("summer") or not t["items"]:
        continue
    dersler = [i["course"] for i in t["items"] if i["course"]]
    o = st.dispatch("/api/olasiprogram", {"term": t["code"], "courses": dersler})["olasi"]
    out["terms"].append({"code": t["code"], "dersler": dersler, "o": o})
for govde in ({"term": "202610", "courses": ["GEO 341E"]}, {"term": "abc", "courses": ["X"]},
              {"term": "202810", "courses": []}, {"term": "202810", "courses": "GEO 341E"}):
    try:
        st.dispatch("/api/olasiprogram", govde); out["hatalar"].append(None)
    except ValueError as e:
        out["hatalar"].append(str(e))
print(json.dumps(out))
"""


def _cakisir(a, b):
    return a["day"] == b["day"] and a["start"] < b["end"] and b["start"] < a["end"]


def test_demo_ogrencide_olasi_program():
    r = subprocess.run([sys.executable, "-c", _MOTOR], cwd=KOK, capture_output=True,
                       text=True, timeout=300)
    assert r.returncode == 0, r.stderr[-2000:]
    out = json.loads(r.stdout.strip().splitlines()[-1])
    assert out["hatalar"] == ["dönem geçersiz", "dönem geçersiz", "ders listesi geçersiz",
                              "ders listesi geçersiz"]
    gorulen_bu = False
    for t in out["terms"]:
        o = t["o"]
        # Her ders tam bir listede: yerleşen, çakışan ya da saati bilinmeyen.
        yer = [s["course"] for s in o["sections"]]
        assert sorted(yer + o["clash"] + o["noTime"]) == sorted(set(t["dersler"]))
        bloklar = [m for s in o["sections"] for m in s["meetings"]]
        assert not any(_cakisir(a, b) for i, a in enumerate(bloklar) for b in bloklar[i + 1:])
        if o["source"] is None:
            assert not o["sections"] and o["noTime"] == t["dersler"]
        if o["source"] == "bu" and o["sections"]:
            gorulen_bu = True
            assert o["refTerm"] is None
        assert o["complete"] == (not o["clash"] and not o["noTime"])
    assert gorulen_bu, "demo öğrencide aynı mevsimli bir dönemde şube bulunmalı"


def test_salt_okunur_uc():
    from itucap import server
    assert "/api/olasiprogram" in server.READ_ONLY_PATHS


def test_arayuz_baglantisi():
    fn = KAYNAK[KAYNAK.index("function yhOlasiDugme(t){"):]
    fn = fn[:fn.index("\n}\n")]
    assert 't.timeCheck === "var" || t.timeCheck === "onceki"' in fn
    assert "t.current || t.summer" in fn
    assert "${yhOlasiDugme(t)}" in KAYNAK
    assert 'body.querySelectorAll("[data-olasi]")' in KAYNAK
    d = KAYNAK[KAYNAK.index("async function olasiProgramDialog("):]
    assert "Bu bir tahmindir" in d[:4000]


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
    pg.evaluate("() => gorunumAc('roadmapSection')"); pg.wait_for_timeout(800)
    d = pg.locator("[data-olasi]")
    n = d.count()
    d.first.click(); pg.wait_for_timeout(1200)
    dlg = pg.locator("dialog[open]").first
    print(json.dumps({"n": n, "baslik": dlg.locator(".eyebrow").first.inner_text(),
                      "blok": dlg.locator(".olasiblok").count(), "hata": hata}))
    b.close()
h.shutdown()
"""


def test_canli_dugme_ve_pencere():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True,
                       text=True, timeout=300)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []
    assert o["n"] >= 1
    assert o["baslik"].lower().startswith("yol haritası")
    assert o["blok"] >= 1
