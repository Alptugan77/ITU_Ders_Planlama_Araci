"""Faz 186 — canlı kontenjan (statik site, kayıt haftası).

Tarayıcı itu-helper `lessons.psv`'yi (OBS'den 5 dakikada bir) kendisi alıyor;
motor yalnız kontenjan/yazılan sayısını katalog şubelerine yazıyor. Başka
dönemin dosyası hiçbir şey yazdırmıyor.
"""
import json
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import canli_kontenjan as CK
from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
_HTML = UI.kaynak()


def _katalog(satirlar):
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE lesson(crn TEXT PRIMARY KEY, course_code TEXT, capacity INT,"
                " enrolled INT, updated_at TEXT)")
    con.executemany("INSERT INTO lesson VALUES (?,?,?,?,'2026-10-05T00:00:00+00:00')", satirlar)
    return con


def _psv(satirlar):
    return "\n".join(f"{c}|{k}|Yüz yüze|Hoca|EEB|Pazartesi|08:30/11:29|D1|{kap}|{yaz}|BLG_LS"
                     for c, k, kap, yaz in satirlar)


def test_UYGULA_yazar_acilan_ve_dolan():
    con = _katalog([("1", "BLG 101E", 40, 40), ("2", "BLG 102E", 40, 10),
                    ("3", "MAT 103E", 30, 5), ("4", "FIZ 101E", 50, 50)])
    r = CK.uygula(con, "CRN|Ders Kodu|x\n" + _psv([
        ("1", "BLG 101E", 40, 38),       # yer açıldı
        ("2", "BLG 102E", 40, 40),       # doldu
        ("3", "MAT 103E", 30, 5),        # aynı
        ("99", "XXX 100", 10, 1)]),      # katalogda yok
        simdi="2027-01-26T10:05:00+00:00")
    assert r["durum"] == "tamam" and r["ortak"] == 3 and r["degisen"] == 2
    assert r["acilan"] == ["1"] and r["dolan"] == ["2"]
    assert con.execute("SELECT capacity, enrolled FROM lesson WHERE crn='1'").fetchone() == (40, 38)
    # Dosyada olmayan şube dokunulmuyor; olanların damgası yenileniyor.
    damga = dict(con.execute("SELECT crn, updated_at FROM lesson"))
    assert damga["4"].startswith("2026-10-05") and damga["3"].startswith("2027-01-26")
    assert UI._veri_yasi(con)["raw"] == "26.01.2027 13:05"      # Türkiye saati


def test_BASKA_DONEM_hicbir_sey_yazmiyor():
    con = _katalog([(str(i), "BLG 101E", 40, 1) for i in range(10)])
    r = CK.uygula(con, _psv([("1", "BLG 101E", 40, 40)] +
                            [(str(100 + i), "BLG 101E", 5, 5) for i in range(20)]))
    assert r["durum"] == "baska_donem" and r["degisen"] == 0
    assert con.execute("SELECT SUM(enrolled) FROM lesson").fetchone()[0] == 10
    assert CK.uygula(con, "")["durum"] == "bos"


def test_KAYNAK_ve_ceviri():
    i = _HTML.index("function canliKontenjanParcasi(){")
    govde = _HTML[i:_HTML.index("function renderVeriYasi(){", i)]
    assert CK.KAYNAK_URL == "https://raw.githubusercontent.com/itu-helper/data/main/lessons.psv"
    for parca in ("fetch(DATA.liveSeatsSource", 'credentials: "omit"', '"/api/kontenjan/canli"', "kayitHaftasiMi()",
                  "programınızda yer açıldı"):
        assert parca in _HTML, parca
    assert "setInterval" not in govde              # kendiliğinden istek yok
    site = (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")
    assert '"canli_kontenjan"' in site               # motor tarayıcıya gidiyor
    for k in ("güncel kontenjanı al", "Kayıt haftası: güncel kontenjanı al", "Kontenjan alınıyor…"):
        assert k in ceviri.TAM, k
    kal = [k for k, _ in ceviri.KALIPLAR]
    assert any("şube değişti" in k for k in kal) and any("yer açıldı" in k for k in kal)


_CANLI = r'''
import sys, os, json, sqlite3
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
from itucap import server, config
server.can_refresh = lambda: False          # statik site gibi
# Statik sitede CSP yok; masaüstü sunucusu dış bağlantıya kapalı kalıyor.
server.Handler._CSP = server.Handler._CSP.replace("connect-src 'self'",
                                                  "connect-src 'self' https://raw.githubusercontent.com")
adres, h = vitrin.ac()
con = sqlite3.connect(config.REF_DB)
satir = con.execute("SELECT crn, course_code, capacity, enrolled FROM lesson").fetchall()
from playwright.sync_api import sync_playwright
DURUM = {"dolu": None, "n": 0}
def psv(route):
    DURUM["n"] += 1
    out = []
    for crn, kod, kap, yaz in satir:
        if crn == DURUM["dolu"]:
            yaz = kap
        out.append(f"{crn}|{kod}|Yüz yüze|Hoca|EEB|Pazartesi|08:30/11:29|D1|{kap or 0}|{yaz or 0}|X_LS")
    route.fulfill(status=200, body="\n".join(out), headers={"Access-Control-Allow-Origin": "*"})
with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(viewport={"width": 1440, "height": 900})
    pg = c.new_page()
    hatalar = []; pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.route("https://raw.githubusercontent.com/**", psv)
    # Faz 245: final yerleri açılışta ayrı bir dosyadan geliyor; buradaki sayaç yalnız kontenjan dosyası.
    pg.route("https://raw.githubusercontent.com/**/gunluk-veri/**", lambda r: r.fulfill(status=404))
    pg.add_init_script("localStorage.setItem('itucap.dil', 'tr')")
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("ONCE:" + json.dumps([DURUM["n"], pg.evaluate("() => (document.querySelector('#veriCanli')||{}).textContent || ''")]))
    ilk = pg.evaluate("() => { const p = picks().find(p => p.sec.capacity > (p.sec.enrolled||0)); return p ? [String(p.sec.crn), p.cand.course] : null; }")
    DURUM["dolu"] = ilk[0]
    # Faz 234: düğme veri çipinin panelinde (kayıt haftası dışında kapalı).
    if pg.evaluate("() => !document.querySelector('header[data-veriacik]')"):
        pg.click("#veriCip")
    pg.click("#veriCanli")
    pg.wait_for_function("() => /Kontenjan güncellendi/.test((document.querySelector('#bildirim')||{}).textContent || '')", timeout=60000)
    print("BILDIRIM:" + json.dumps(pg.evaluate("() => document.querySelector('#bildirim').textContent")))
    print("DERS:" + json.dumps(ilk[1]))
    print("SERIT:" + json.dumps(pg.evaluate("() => document.querySelector('#veriYasi').innerText")))
    print("SONRA:" + json.dumps(pg.evaluate("() => { const p = picks().find(p => String(p.sec.crn) === '" + ilk[0] + "'); return [p.sec.capacity, p.sec.enrolled]; }")))
    print("ISTEK:" + json.dumps(DURUM["n"]))
    print("HATA:" + str(len(hatalar)) + " " + json.dumps(hatalar[:3]))
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_dugme_kontenjani_yaziyor(tmp_path, monkeypatch):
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
    n, etiket = json.loads(c["ONCE"])
    assert n == 0 and "kontenjan" in etiket          # açılışta istek yok, düğme var
    bildirim, ders = json.loads(c["BILDIRIM"]), json.loads(c["DERS"])
    assert "programınızda dolan: " + ders in bildirim, bildirim
    assert "itu-helper'dan alınmıştır" in json.loads(c["SERIT"])
    kap, yaz = json.loads(c["SONRA"])
    assert kap == yaz                                  # şube artık dolu görünüyor
    assert json.loads(c["ISTEK"]) == 1
