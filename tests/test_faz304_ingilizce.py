"""Faz 304 — gerçek katalogla gezilince İngilizcede Türkçe kalanlar; özel adlardaki "ve"; dönem dışında "bugün" yok."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]

CUMLELER = {
    "MAT 271E · Probability and Statistics · Ayşe Yılmaz · CRN 21546 · BBB — Bilgisayar ve Bilişim Binası · derslik OBS'de bildirilmemiş":
        "MAT 271E · Probability and Statistics · Ayşe Yılmaz · CRN 21546 · BBB — Bilgisayar ve Bilişim Binası · room not given on OBS",
    "BBF 303E · Algoritma Analizi II · Ali Er · CRN 24101 · BBB — Bilgisayar ve Bilişim Binası · derslik Z-21":
        "BBF 303E · Algoritma Analizi II · Ali Er · CRN 24101 · BBB — Bilgisayar ve Bilişim Binası · room Z-21",
    "MAK 206 · Mukavemet II · Ali Er · CRN 23599 · MKB — Makina Binası · derslik D317 · önceki ders Ayazağa (1 dk ara)":
        "MAK 206 · Mukavemet II · Ali Er · CRN 23599 · MKB — Makina Binası · room D317 · previous class Ayazağa (1 min gap)",
    "geçmiş not ortalaması": "past grade average",
    "KATEGORİSİZ 0/1": "UNCATEGORISED 0/1",
    "MAK 206 9 Şub": "MAK 206 Feb 9",
    "BLG 112 · eski BB (3 kr) — Ayrık Matematik": "BLG 112 · old BB (3 cr) — Ayrık Matematik",
    "⚠ Bu ders için Güz dönemine ait dağılım bulunmamaktadır; Bahar dönemi gösterilmektedir.":
        "⚠ There's no Fall distribution for this course; Spring is shown.",
    "Bu dönem alınamaz — en az 95 kredi gerekir, tamamlanan 87.": "Can't be taken this term — at least 95 credits needed, 87 completed.",
    "23 ders plan içinden bir önşarta bağlıdır · 1 önşart plan dışındandır · kademe 0: hemen alınabilir. Planların önşart zincirleri":
        "23 courses depend on a prerequisite in the plan · 1 prerequisite is outside the plan · tier 0: can be taken now. The plans' prerequisite chains",
    "eksik: ING 100 — ING 112 bu dönem açılmamıştır; resmî denkliği ING 112A açılmıştır, ancak önşartı tamamlanmadan alınamaz (alındığında dilekçesiz ING 112 yerine sayılır)":
        "missing: ING 100 — ING 112 isn't offered this term; its official equivalent ING 112A is, but you need the prerequisite first (once taken, it counts as ING 112 without a petition)",
}

_CANLI = r'''
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
cumleler = json.loads(sys.argv[1]); out = {}; hata = []
adres, h = vitrin.ac(kayitli=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for ad, z in (("ders", "2026-12-08T10:00"), ("once", "2026-09-08T10:00"), ("sonra", "2027-01-19T10:00")):
        pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
        pg.clock.set_fixed_time(z + ":00+03:00"); pg.goto(adres, wait_until="networkidle")
        pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP")
        pg.evaluate("gorunumAc('schedSection')"); pg.wait_for_timeout(200)
        out[ad] = pg.evaluate("[programBugunu(), document.querySelectorAll('#daylist .bugun').length, document.querySelectorAll('.gunatla [data-bugun]').length]")
        if ad == "ders": out["cevir"] = pg.evaluate("l => l.map(s => cevir(s))", cumleler)
        pg.context.close()
    b.close(); h.shutdown()
out["hata"] = hata
print(json.dumps(out))
'''


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI, json.dumps(list(CUMLELER))], cwd=KOK, capture_output=True, text=True, timeout=240)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-1500:]
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []
    for (tr, en), c in zip(CUMLELER.items(), o["cevir"], strict=True):
        assert c == en, (tr, c)
    assert o["ders"][0] == 2 and o["ders"][2] == 1, o["ders"]          # 8 Aralık Salı
    assert o["once"] == [0, 0, 0] and o["sonra"] == [0, 0, 0], o        # dönem başlamadı / bitti
