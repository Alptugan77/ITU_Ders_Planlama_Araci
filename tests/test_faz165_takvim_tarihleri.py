"""Faz 165 — .ics dosyasında akademik takvim ve kayıt tarihleri (sıralı liste #5)."""
import json
import pathlib
import subprocess
import sys

import pytest

from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = UI.kaynak()


def test_kaynakta():
    assert "function icsTakvimOlaylari(" in KAYNAK
    assert "icsTakvimOlaylari(new Date(), sat)" in KAYNAK


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    hata = []; pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.clock.install(time="2026-12-02T09:00:00")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    m = pg.evaluate("icsMetni()")
    pg.click("#dilBtn"); pg.wait_for_timeout(300)
    en = pg.evaluate("icsMetni().metin")
    print(json.dumps({"tr": m["metin"], "say": m["takvimSay"], "en": en, "hata": hata}))
    b.close()
h.shutdown()
"""


def _olaylar(metin):
    out, cur = [], None
    for s in metin.split("\r\n"):
        if s == "BEGIN:VEVENT":
            cur = []
        elif s == "END:VEVENT":
            out.append(cur); cur = None
        elif cur is not None:
            cur.append(s)
    return [o for o in out if any("UID:takvim-" in s for s in o)]


def test_UCTAN_UCA_takvim_olaylari():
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
    ol = _olaylar(r["tr"])
    # Faz 286: yaz dönemi 4 + kayıt dışı tarihler 15; Faz 287: + iki not günü, tören
    assert len(ol) == r["say"] == 35
    assert {"DTSTART;VALUE=DATE:20270120", "DTSTART;VALUE=DATE:20270528", "DTSTART;VALUE=DATE:20270703"} <= set(r["tr"].split("\r\n"))
    ozet = {next(s for s in o if s.startswith("SUMMARY:"))[8:]: o for o in ol}
    # geçmiş günler yok (ara tatil 16–20 Kasım, Cumhuriyet Bayramı)
    assert not any("Ara tatil" in k or "Cumhuriyet" in k for k in ozet)
    son = ozet["Güz dönemi: son ders günü"]
    assert "DTSTART;VALUE=DATE:20261231" in son and "DTEND;VALUE=DATE:20270101" in son
    fin = ozet["Güz dönemi: final sınavları"]
    assert "DTSTART;VALUE=DATE:20270102" in fin and "DTEND;VALUE=DATE:20270118" in fin
    assert "DTSTART;VALUE=DATE:20270201" in ozet["Bahar dönemi: derslerin ilk günü"]
    eb = ozet["Bahar ekle-bırak"]
    assert "DTSTART;VALUE=DATE:20270201" in eb and "DTEND;VALUE=DATE:20270213" in eb
    assert "BEGIN:VALARM" in eb and "TRIGGER:-PT15H" in eb
    assert "BEGIN:VALARM" not in fin
    # İngilizce dosyada Türkçe takvim başlığı kalmıyor
    en = _olaylar(r["en"])
    basliklar = [next(s for s in o if s.startswith("SUMMARY:")) for o in en]
    assert "SUMMARY:Spring add/drop" in basliklar and "SUMMARY:Fall term: final exams" in basliklar
    assert not any(c in "".join(basliklar) for c in "çğıöşüÇĞİÖŞÜ"), basliklar
