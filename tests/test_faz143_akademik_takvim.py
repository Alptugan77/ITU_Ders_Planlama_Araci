"""Faz 143 — İTÜ akademik takvimi (denetim N3).

Takvim dosyası dönem sonunda biter ve tatilleri atlar; telefondaki
"sıradaki ders" tatilde ve final döneminde ders göstermez; Kayıt günü
penceresi yaklaşan kayıt tarihlerini yazar. Takvimi girilmemiş dönemde
eski davranış ("tarihler tahminidir") korunur.
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def _blok():
    R = UI.render({})
    i = R.index("const AKADEMIK_TAKVIM = {")
    return R[i:R.index("/* ---------- takvime aktar", i)]


def _node(govde):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    betik = 'const DATA = {term: "202710"}; const esc = s => String(s);\n' + _blok() + "\n" + govde
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_TAKVIM_verisi_resmi_tarihlerle():
    o = _node("console.log(JSON.stringify(AKADEMIK_TAKVIM));")
    assert o["202710"]["bas"] == "2026-09-28" and o["202710"]["son"] == "2026-12-31"
    assert o["202710"]["final"] == ["2027-01-02", "2027-01-17"]
    assert ["2026-11-16", "2026-11-20", "ara tatil"] in o["202710"]["tatil"]
    assert o["202720"]["bas"] == "2027-02-01" and o["202720"]["son"] == "2027-04-30"
    assert ["2027-03-08", "2027-03-12", "bahar tatili"] in o["202720"]["tatil"]
    # Her aralık sıralı ve dönemin içinde.
    for t in o.values():
        assert t["bas"] <= t["son"] < t["final"][0] <= t["final"][1]
        assert all(t["bas"] <= a <= b <= t["son"] for a, b, _ in t["tatil"])


def test_DURUM_tatil_final_ve_donem_disi():
    o = _node("""const d = s => takvimDurumu(new Date(s + "T09:00:00"));
      console.log(JSON.stringify(["2026-09-27", "2026-10-05", "2026-10-29", "2026-11-18",
        "2027-01-01", "2027-01-10", "2027-01-20"].map(d).concat([
        takvimDurumu(new Date("2027-03-10T09:00:00"), "202720"),
        takvimDurumu(new Date("2026-10-05T09:00:00"), "202630"),
        takvimDurumu(undefined)])));""")
    assert o[0] == {"tur": "once", "metin": "Dönem 28 Eylül'de başlıyor"}
    assert o[1] == {"tur": "ders"}
    assert o[2]["tur"] == "tatil" and o[2]["metin"].startswith("Cumhuriyet Bayramı")
    assert o[3] == {"tur": "tatil", "metin": "Ara tatil (16–20 Kasım): ders yok"}
    assert o[4] == {"tur": "bitti", "metin": "Dersler bitti; finaller 2–17 Ocak"}
    assert o[5]["tur"] == "final" and o[6]["tur"] == "sonra"
    assert o[7]["metin"] == "Bahar tatili (8–12 Mart): ders yok"
    assert o[8] is None and o[9] is None           # takvimsiz dönem: eski davranış


def test_KAYIT_tarihleri_bugunden_sonrasi():
    o = _node("""console.log(JSON.stringify([
      yaklasanKayitTarihleri(new Date("2026-12-02T12:00:00")).map(x => x[0]),
      yaklasanKayitTarihleri(new Date("2027-01-27T12:00:00")).map(x => x[0]),
      yaklasanKayitTarihleri(new Date("2027-03-01T12:00:00"))]));""")
    assert o[0] == ["2027-01-04", "2027-01-21", "2027-01-26", "2027-01-27"]        # Faz 286: ödeme günleri de
    assert o[1] == ["2027-01-27", "2027-01-28", "2027-02-01", "2027-02-15"]
    assert o[2] == []


def test_KILAVUZ_ve_eski_ics_yolu_duruyor():
    assert "Araçta akademik takvim yoktur" not in K
    f = K[K.index("function icsMetni("):K.index("const icsKacis")]
    assert "Tarihler tahminidir" in f and "COUNT=${ICS_HAFTA}" in f       # takvimsiz dönem
    assert "UNTIL=" in f and "EXDATE:" in f


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac(kayitli=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    for ad, zaman in (("ARALIK", "2026-12-02T09:00:00"), ("TATIL", "2026-11-17T09:00:00"),
                      ("FINAL", "2027-01-05T09:00:00")):
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page(); pg.clock.install(time=zaman)
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        o = {"sira": pg.evaluate("() => (document.querySelector('#daylist .siradaki')||{textContent:'YOK'}).textContent.trim()")}
        if ad == "ARALIK":
            o["ics"] = pg.evaluate("() => icsMetni().metin")
            pg.evaluate("gorunumAc('schedSection'); document.querySelector('#crnBtn').click()"); pg.wait_for_timeout(300)
            o["kayit"] = pg.evaluate("() => { const k = document.querySelector('#detail .kayittakvim'); k.closest('details').open = true; return k.innerText; }")      # Faz 310: kapalı başlığın altında
        print(ad + ":" + json.dumps(o, ensure_ascii=False))
        c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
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
    a = json.loads(c["ARALIK"])
    assert a["sira"].startswith(("Şimdi:", "Sıradaki:")), a["sira"]          # dönem içi: eski satır
    ics = a["ics"].split("\r\n")
    assert all(s.endswith("T235959;BYDAY=" + s[-2:]) and "UNTIL=20261231" in s
               for s in ics if s.startswith("RRULE:")), ics
    # Aralıkta başlayan dosyada geçmiş tatil yok; ilk ders bu haftanın pazartesisinden.
    assert not any(s.startswith("EXDATE:") for s in ics)
    assert min(s[8:16] for s in ics if s.startswith("DTSTART:")) >= "20261130"
    assert "Tarihler tahminidir" not in a["ics"] and "ara tatil hariç" in a["ics"]
    assert " ".join(a["kayit"].split()).startswith(
        "Yaklaşan tarihler 4 Ocak Bahar dönemi ders programı ilan edilir 21–25 Ocak Bahar katkı payı ve öğrenim ücreti ödemesi 26 Ocak Bahar kaydı"), a["kayit"]
    assert json.loads(c["TATIL"])["sira"] == "Ara tatil (16–20 Kasım): ders yok"
    assert json.loads(c["FINAL"])["sira"] == "Final dönemi (2–17 Ocak): haftalık ders yok"
