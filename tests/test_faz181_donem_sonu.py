"""Faz 181 — "dönem bitti" akışı: yeni dönem kartı üç adımlı yol oluyor.

Parçalar vardı (Faz 140 kartı, Faz 161 PDF transkript, Faz 164 "Notlar
işlendi", dönem ilerletme, yol haritası) ama kart sırayı söylemiyordu. Burada:
adımların durumu, notlar beklenirken uyarı, transkript düğmesinin PDF'e
götürmesi, "Programı aç" ve kartın İngilizcesi (önceden hiç çevrilmemişti).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
_HTML = UI.kaynak()


def test_KAYNAK_adimlar_ve_baglantilar():
    i = _HTML.index("function renderYeniDonem(){")
    govde = _HTML[i:_HTML.index("function renderSonraki(){", i)]
    for parca in ('class="ydadimlar"', 'aria-current="step"', "notBekleniyor",
                  "AKADEMIK_TAKVIM[onceki.term]", '"click", transkriptAc', 'id="ydProgram"',
                  'gorunumAc("schedSection", true)', "Transkripti yükle (PDF ya da metin)"):
        assert parca in govde, parca
    assert '$("#trPdfBtn")' in _HTML[_HTML.index("function transkriptAc("):][:200]
    assert "scrollIntoView" not in govde                  # Faz 48 kuralı


def test_CEVIRI_kart_metinleri():
    tam = ceviri.TAM
    for k in ("Bulunulan dönem", "Programı aç", "Bu dönem için gösterme",
              "Transkripti yükle (PDF ya da metin)", "Notları gir"):
        assert k in tam, k
    kaliplar = [k for k, _ in ceviri.KALIPLAR]
    for parca in ("Yeni dönem: ", "döneme geç", "Finallerin son günü", "için programı kurunuz"):
        assert any(parca in k for k in kaliplar), parca


_CANLI = r'''
import sys, os, json, tempfile, threading
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="ds-")))
from itucap import db, student as ST, config, declared, server
ucon = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(ucon)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
ST.save_picks(ucon, sid, "202710", [(k, crn[k]) for k in ("GEO 321E", "BLG 223E")])
ucon.close()
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
adres = f"http://127.0.0.1:{h.server_address[1]}/"
from playwright.sync_api import sync_playwright
ADIM = """() => [...document.querySelectorAll('#yeniDonem .ydadimlar li')]
  .map(li => (li.className || '-') + (li.getAttribute('aria-current') ? '*' : ''))"""
SAAT = """(() => { const T = new Date(2027, 0, %d, 12).getTime(); const O = Date;
      globalThis.Date = class extends O { constructor(...a){ super(...(a.length ? a : [T])); }
        static now(){ return T; } }; })();"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    hatalar = []
    # Önce İngilizce kart, telefonda (masaüstü turu kartı bitiriyor)
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.add_init_script("localStorage.setItem('itucap.dil', 'en')")
    pg.add_init_script(SAAT % 20)          # finaller bitti: kartın tamamı (Faz 253)
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(1200)
    print("EN:" + json.dumps(pg.evaluate("() => document.querySelector('#yeniDonem').hidden ? '' : document.querySelector('#yeniDonem').innerText")))
    c.close()
    c = b.new_context(viewport={"width": 1440, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.add_init_script("localStorage.setItem('itucap.dil', 'tr')")
    # Notlar beklenirken: 10 Ocak 2027 (güz finalleri 17 Ocak'ta bitiyor).
    # Faz 253: bu sırada kart yalnız haftalık programda ve not listesi katlı.
    pg.add_init_script(SAAT % 10)
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("BUGUN:" + json.dumps(pg.evaluate("() => [GORUNUM, document.querySelector('#yeniDonem').offsetHeight]")))
    pg.evaluate("() => gorunumAc('schedSection')")
    print("ADIM1:" + json.dumps(pg.evaluate(ADIM)))
    print("BEKLE:" + json.dumps(pg.evaluate("() => (document.querySelector('#yeniDonem .ydbekle') || {}).textContent || ''")))
    pg.click("#ydTranskript"); pg.wait_for_timeout(600)
    print("PDF:" + str(pg.evaluate("() => document.activeElement && document.activeElement.id")))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    pg.evaluate("() => { const d = document.querySelector('dialog[open]'); if(d) d.close(); }")
    pg.click("#ydNotlar")                              # Faz 301: notlar kendi penceresinde
    for k in ("GEO 321E", "BLG 223E"):
        pg.select_option(f'select[data-dn="{k}"]', "BB")
    pg.click("#dnKaydet"); pg.wait_for_selector("#dnGeri", timeout=20000); pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    print("ADIM2:" + json.dumps(pg.evaluate(ADIM)))
    pg.click("#ydDonem"); pg.wait_for_timeout(2500)
    print("SONRA:" + json.dumps(pg.evaluate("() => DATA.yeniDonem")))
    c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_adimlar(tmp_path, monkeypatch):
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
    assert json.loads(c["BUGUN"]) == ["bugunSection", 0], c["BUGUN"]
    assert json.loads(c["ADIM1"]) == ["-", "simdi*", "-"], c["ADIM1"]
    assert "17 Ocak" in json.loads(c["BEKLE"]), c["BEKLE"]
    assert c["PDF"] == "trPdfBtn"
    assert json.loads(c["ADIM2"]) == ["tamam", "simdi*", "-"], c["ADIM2"]
    assert json.loads(c["SONRA"]) is None          # iki adım bitti → kart kalkıyor
    en = json.loads(c["EN"])
    assert "New term" in en and "Enter grades" in en and "Next: build" in en and "Open timetable" in en, en
    for tr in ("Yeni dönem", "Notları gir", "Sonra", "kaydedilen programdaki", "Bulunulan dönem",
               "döneme geç", "programı kurunuz"):
        assert tr not in en, (tr, en)
