"""Faz 142 — Bağlantı penceresinde "Arkadaşla karşılaştır" (denetim N5).

Arkadaşın paylaştığı bağlantı (ya da CRN'leri) yalnız OKUNUR: aynı şube,
aynı ders farklı şube, yalnız onda olanlar ve ikinizin de boş olduğu
saatler. Izgarayı değiştiren tek şey "onun şubesine geç" tıkı.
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
K = UI.kaynak()


def _fn(ad):
    i = K.index(f"function {ad}(")
    return K[i:K.index("\n}\n", i) + 3]


def _node(govde):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("const hhmm =")
    hhmm = K[i:K.index("\n", i)]
    j = K.index("const _ARK_BAS")
    sabit = K[j:K.index("\n", j)]
    betik = "\n".join([hhmm, sabit, _fn("arkadasCrnleri"), _fn("ortakBosSaatler"), govde])
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_CRN_bagLANTIDAN_yalniz_crn_kismi():
    o = _node("""console.log(JSON.stringify([
      arkadasCrnleri("https://alptugan77.github.io/x/#crn=12486,13524&tema=koyu"),
      arkadasCrnleri("https://site.io/2026/#crn=22301"),
      arkadasCrnleri("12486 13524, 12486\\n99"),
      arkadasCrnleri("")]));""")
    assert o == [["12486", "13524"], ["22301"], ["12486", "13524"], []]


def test_BOS_SAAT_bitisler_yuvarlanir_kisa_aralik_yok():
    o = _node("""
      const benim = [{day: 1, start: 510, end: 629}, {day: 1, start: 750, end: 869}];
      const onun = [{day: 1, start: 690, end: 749}, {day: 2, start: 510, end: 1049},
                    {day: 3, start: null, end: null}];
      console.log(JSON.stringify(ortakBosSaatler(benim, onun)));""")
    gun = {g["gun"]: g["bos"] for g in o}
    # Pzt: 08:30–10:29, 11:30–12:29, 12:30–14:29 dolu → 10:30–11:30 (60 dk) ve 14:30–17:30.
    assert gun[1] == [[630, 690], [870, 1050]]
    assert 2 not in gun                       # Sal tamamen dolu
    assert gun[3] == [[510, 1050]]            # saatsiz ders hesaba girmiyor
    assert gun[4] == gun[5] == [[510, 1050]]


def test_PAYLAS_penceresi_bolumu_ekliyor_ve_izgarayi_ezmiyor():
    p = _fn("paylasDialog")
    assert "${arkadasBolumu()}" in p and "arkadasBagla();" in p
    b = _fn("arkadasBagla")
    assert 'api("/api/crn"' in b
    # Izgarayı değiştiren tek yol "onun şubesine geç".
    assert "loadFromCrn" not in b and "applyState" not in b
    assert b.count("choose(") == 1 and "injectSections(" in b


def test_CSS_yalniz_jeton():
    satirlar = [ln for ln in K.splitlines() if re.match(r"\s*\.arkadas[ {]", ln)]
    assert len(satirlar) >= 6, satirlar
    assert not any(re.search(r"\d+px", ln) for ln in satirlar), satirlar


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hatalar = []
    for ad, vp, mob in (("masa", {"width": 1440, "height": 900}, False),
                        ("tel", {"width": 390, "height": 844}, True)):
        c = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob); pg = c.new_page()
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        crn = pg.evaluate("""() => { const ps = picks();
          const p2 = ps.find(p => CAND[p.cand.course].sections.some(s => s.crn !== p.sec.crn && s.meetings.length));
          const benim = new Set(ps.map(p => p.cand.course));
          const diger = Object.values(CAND).find(c => !benim.has(c.course) && c.sections.some(s => s.meetings.length));
          return {ayni: ps.find(p => p !== p2).sec.crn, ders: p2.cand.course,
                  farkli: CAND[p2.cand.course].sections.find(s => s.crn !== p2.sec.crn && s.meetings.length).crn,
                  diger: diger.sections.find(s => s.meetings.length).crn,
                  once: JSON.stringify(picks().map(p => p.sec.crn))}; }""")
        pg.evaluate("document.querySelector('#paylasMenu').open = true")  # Faz 236
        pg.click("#shareBtn"); pg.wait_for_timeout(300)
        pg.fill("#arkIn", "https://x.github.io/y/#crn=%s,%s,%s,99999" % (crn["ayni"], crn["farkli"], crn["diger"]))
        pg.click("#arkGo"); pg.wait_for_timeout(600)
        o = pg.evaluate("""() => ({ozet: document.querySelector('#arkSonuc .arkozet').textContent.replace(/\\s+/g, ' ').trim(),
          msg: document.querySelector('#arkMsg').textContent,
          basliklar: [...document.querySelectorAll('#arkSonuc h4')].map(h => h.textContent),
          dugme: [...document.querySelectorAll('#detail button')].map(b => {const r = b.getBoundingClientRect();
            return {h: Math.round(r.height), sag: r.right <= document.documentElement.clientWidth + 1}; })})""")
        o["degismedi"] = pg.evaluate("() => JSON.stringify(picks().map(p => p.sec.crn))") == crn["once"]
        pg.click("[data-arkgec]"); pg.wait_for_timeout(400)
        o["gecti"] = pg.evaluate("c => picks().some(p => p.sec.crn === c)", crn["farkli"])
        print(ad.upper() + ":" + json.dumps(o))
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
        assert o["ozet"].startswith("1 aynı şube · 1 aynı ders, farklı şube · 1 yalnız onda"), o
        assert "99999" in o["msg"], o                     # bulunamayan CRN söyleniyor
        assert o["basliklar"][-1] == "İkinizin de boş olduğu saatler", o
        assert o["degismedi"] and o["gecti"], o           # karşılaştırma ızgaraya dokunmuyor
        assert all(d["sag"] for d in o["dugme"]), o
    assert all(d["h"] >= 44 for d in json.loads(c["TEL"])["dugme"]), c["TEL"]
