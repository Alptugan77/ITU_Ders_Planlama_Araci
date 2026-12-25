"""Faz 152 — tek sütunda özet ve kaydet programın hemen altında.

Kullanıcı (03.12.2026): *"can you look into ui and ux of the site too improve
them"*. Vitrinde ölçülenler:

* Faz 150 final listesini ızgaranın altına ekledi; tek sütunda (≤1100px)
  kredi özeti ve "Programı kaydet" onun da altına düştü (390px'te ~3000px
  aşağıda).
* İlerleme kartında "slot (15 AKTS)" esnek kutu yüzünden "slot( 15 AKTS)"
  diye çıkıyordu.
* Telefonda alt çubuktaki "Daha" öbür sekmelerden küçük yazılıyordu.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def test_SIRA_kurali_ve_faz46_korunuyor():
    i = K.index("FAZ 152 — TEK SÜTUNDA")
    blok = K[i:K.index("</style>", i)]
    assert ".prgorta{display:contents}" in blok
    assert ".prgduzen>.prgyan{order:2;" in blok
    assert ".prgorta>#finalBody" in blok and "{order:3}" in blok
    # Faz 46: özet ızgaranın ÜSTÜNE çıkmaz; eski kurallar yerinde.
    assert ".prgyan{order:2}" in K and ".prgorta{order:1}" in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
OLC = """() => { const y = s => { const e = document.querySelector(s);
    if(!e || e.hidden || !e.offsetParent) return null; const r = e.getBoundingClientRect();
    return {ust: r.top + scrollY, alt: r.bottom + scrollY}; };
  return {gun: y('#daylist'), izgara: y('.gridwrap'), ozet: y('#schedSummary'),
          kaydet: y('#savePicks'), final: y('#finalBody'), ipucu: y('#schedSection .ipucu'),
          tasma: document.documentElement.scrollWidth - innerWidth}; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    for ad, w, mob in (("TEL", 390, True), ("TAB", 900, False), ("MASA", 1440, False)):
        c = b.new_context(viewport={"width": w, "height": 900}, is_mobile=mob, has_touch=mob)
        pg = c.new_page()
        pg.clock.set_fixed_time("2026-10-05T10:00:00+03:00")     # Faz 285: ekle-bırak haftası, öneri öğrencinin programı olabilir
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        pg.evaluate("() => gorunumAc('schedSection')"); pg.wait_for_timeout(300)
        print(ad + ":" + json.dumps(pg.evaluate(OLC)))
        if ad == "TEL":
            print("RAY:" + json.dumps(pg.evaluate("""() => {
              const a = document.querySelector('.ray a[data-gorunum]'), d = document.querySelector('#rayDaha');
              return [getComputedStyle(a).fontSize, getComputedStyle(d).fontSize]; }""")))
            pg.evaluate("() => gorunumAc('panels')"); pg.wait_for_timeout(300)
            print("PROJ:" + json.dumps(pg.evaluate(
              "() => [...document.querySelectorAll('.proj')].map(e => e.innerText.replace(/\\s+/g, ' '))"),
              ensure_ascii=False))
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
    tel, tab, masa = (json.loads(c[k]) for k in ("TEL", "TAB", "MASA"))
    for o in (tel, tab):
        assert o["final"], "vitrinde final listesi görünmeli"
        program = o["gun"] or o["izgara"]
        # Program → özet ve kaydet → sınavlar → açıklamalar.
        assert program["alt"] <= o["ozet"]["ust"], o
        assert o["kaydet"]["alt"] < o["final"]["ust"], o
        assert o["final"]["alt"] <= o["ipucu"]["ust"] + 1, o
        assert o["tasma"] <= 0, o
    # Masaüstünde iki sütun: özet sağda, ızgaranın yanında (sıra değişmedi).
    assert masa["ozet"]["ust"] < masa["izgara"]["alt"] and masa["tasma"] <= 0, masa
    a, d = json.loads(c["RAY"])
    assert a == d, (a, d)
    proj = json.loads(c["PROJ"])
    assert proj and all("slot(" not in t and "( " not in t for t in proj), proj
    assert any("slot (" in t for t in proj), proj
