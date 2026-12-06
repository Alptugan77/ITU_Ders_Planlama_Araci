"""Faz 145 — önerileri fark olarak karşılaştırma (denetim I2).

Karşılaştırma penceresinde her sütuna küçük bir hafta ızgarası ve
görüntülenen programa göre satır satır fark (eklenen, çıkan, başka saate
geçen ders); sekme değişince ne değiştiği bir satırla söyleniyor.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def _fn(ad):
    i = K.index(f"function {ad}(")
    return K[i:K.index("\n}\n", i) + 3]


def _node(govde):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("const hhmm =")
    on = "\n".join([K[i:K.index("\n", i)], 'const GUNAD = ["Pzt", "Sal", "Çar", "Per", "Cum"];',
                    "const esc = s => String(s);",
                    """const SUBE = {"BLG 223E|1": {meetings: [{day: 1, start: 690, end: 809}]},
                       "BLG 223E|2": {meetings: [{day: 2, start: 510, end: 689}]},
                       "BLG 223E|3": {meetings: [{day: 1, start: 690, end: 809}]},
                       "GEO 381E|9": {meetings: [{day: 5, start: 570, end: 689}]},
                       "GEO 383E|7": {meetings: [], online: true}};
                       const findSection = (c, n) => SUBE[c + "|" + n] ? {sec: SUBE[c + "|" + n]} : null;""",
                    _fn("saatOzeti"), _fn("programFarki")])
    r = subprocess.run([node, "-e", on + "\n" + govde], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_FARK_tasi_ekle_cikar_sube():
    o = _node("""console.log(JSON.stringify([
      programFarki([{course: "BLG 223E", crn: "1"}, {course: "GEO 385E", crn: "5"}],
                   [{course: "BLG 223E", crn: "2"}, {course: "GEO 381E", crn: "9"}, {course: "GEO 383E", crn: "7"}]),
      programFarki([{course: "BLG 223E", crn: "1"}], [{course: "BLG 223E", crn: "3"}]),
      programFarki([{course: "BLG 223E", crn: "1"}], [{course: "BLG 223E", crn: "1"}])]));""")
    assert o[0] == [
        {"tur": "tasi", "course": "BLG 223E", "metin": "Pzt 11:30 → Sal 08:30"},
        {"tur": "ekle", "course": "GEO 381E", "metin": "Cum 09:30"},
        {"tur": "ekle", "course": "GEO 383E", "metin": "çevrimiçi"},
        {"tur": "cikar", "course": "GEO 385E", "metin": ""}]
    assert o[1] == [{"tur": "sube", "course": "BLG 223E", "metin": "şube 1 → 3, saat aynı"}]
    assert o[2] == []


def test_PENCERE_ve_SEKME_bagli():
    d = _fn("karsilastirDialog")
    assert "miniHafta(s.liste" in d and "farkHTML(programFarki(taban.liste, s.liste))" in d
    assert d.index('satir("Hafta"') < d.index('satir("Kredi"')
    assert "sekmeFarkiSoyle(" in K[K.index('querySelectorAll(".tab[data-i]")'):][:600]


def test_CSS_yalniz_jeton():
    satirlar = [ln for ln in K.splitlines() if re.match(r"\s*\.(minihafta|farkliste)[ {.]", ln)]
    assert len(satirlar) >= 8, satirlar
    assert not any(re.search(r"\d+px", ln) for ln in satirlar), satirlar


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    for ad, vp, mob in (("MASA", {"width": 1440, "height": 900}, False),
                        ("TEL", {"width": 390, "height": 844}, True)):
        c = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob); pg = c.new_page()
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        pg.locator("#tabs .tab[data-i]").nth(1).click(); pg.wait_for_timeout(300)
        o = {"say": pg.evaluate("() => bildirimBolgesi().textContent")}
        pg.locator("#tabs .tab[data-i]").nth(0).click(); pg.wait_for_timeout(300)
        pg.click("#karsilastir"); pg.wait_for_timeout(400)
        o.update(pg.evaluate("""() => {
          const satirlar = [...document.querySelectorAll('#detailBody table.cmp tbody tr')];
          const fark = satirlar[1];
          return {basliklar: satirlar.slice(0, 3).map(r => r.querySelector('th').textContent.trim()),
                  hafta: document.querySelectorAll('#detailBody .minihafta').length,
                  yeni: document.querySelectorAll('#detailBody .miniblok.yeni').length,
                  taban: fark.querySelector('td.secili').textContent.trim(),
                  farklar: [...fark.querySelectorAll('.farkliste li')].map(l => l.textContent.replace(/\\s+/g, ' ').trim())};
        }"""))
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
    for ad in ("MASA", "TEL"):
        o = json.loads(c[ad])
        assert o["say"].startswith("Öneri 2: "), o
        assert o["basliklar"] == ["Hafta", "Öneri 1 programına göre", "Kredi"], o
        assert o["hafta"] >= 3 and o["yeni"] >= 1, o
        assert o["taban"] == "karşılaştırma tabanı", o
        assert any(f.startswith("+ ") for f in o["farklar"]) and any(f.startswith("− ") for f in o["farklar"]), o
