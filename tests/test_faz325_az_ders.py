"""Faz 325 — yarıyılda açık ders azsa sayfa söylüyor, daha dolu haftaya tek düğme.

128 programın plan izleyen öğrencilerinde 459 önerinin 90'ı 9 kredinin altındaydı
("Olağan · 3 kredi"); 15 kredilik öneri öbür kipteydi ve bunu söyleyen yoktu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz255_kayit_gunu import _CANLI as _KURULUM

KOK = Path(__file__).resolve().parents[1]

_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
out, hata = {}, []
DURUM = "() => { const e = document.querySelector('#azDers'), b = e && e.querySelector('button'), r = b && b.getBoundingClientRect(); return {var: !!e && !e.hidden && e.offsetHeight > 0, yazi: e ? e.innerText : '', kip: M().key, en: r ? Math.round(r.height) : 0, tasma: document.documentElement.scrollWidth - innerWidth}; }"
KUR = """(o) => { const t = MODES.find(m => m.key === 'term'), a = MODES.find(m => m.key === 'all');
  t.schedules.forEach(s => s.credits = o.az); a.schedules.forEach(s => s.credits = o.dolu);
  DATA.donem = o.donem; DATA.donemSource = 'beyan'; if(o.donem === 1 && DATA.sinif) DATA.sinif.kayit = null;
  useMode(MODES.indexOf(t), {kayitli: false}); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ad, dil, vp in (("tr", "tr", (390, 844)), ("en", "en", (390, 844)), ("genis", "tr", (1280, 900))):
        c = b.new_context(viewport={"width": vp[0], "height": vp[1]}, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-09-30T14:10:00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300)
        pg.evaluate("gorunumAc('schedSection')")
        o = out[ad] = {}
        for k, v in (("az", dict(az=3, dolu=15, donem=5)), ("yeter", dict(az=14, dolu=22, donem=5)),
                     ("farksiz", dict(az=9, dolu=11, donem=5)), ("ilk", dict(az=3, dolu=15, donem=1))):
            pg.evaluate(KUR, v); pg.wait_for_timeout(120); o[k] = pg.evaluate(DURUM)
        pg.evaluate(KUR, dict(az=3, dolu=15, donem=5)); pg.wait_for_timeout(120)
        pg.click("#azDers button"); pg.wait_for_timeout(150); o["basildi"] = pg.evaluate(DURUM)
        pg.evaluate(KUR, dict(az=3, dolu=15, donem=5)); pg.evaluate("() => { sel = sel.slice(1); render(); }"); pg.wait_for_timeout(120)
        o["degisti"] = pg.evaluate(DURUM)
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


@pytest.fixture(scope="module")
def o():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    return v["o"]


def test_CANLI_az_derste_satir_ve_dugme(o):
    for ad in ("tr", "genis"):
        d = o[ad]["az"]
        assert d["var"] and d["kip"] == "term", d
        assert "bu dönem 3 kredi tutuyor." in d["yazi"] and "Üst yarıyıllarla 15 kredilik öneriyi göster" in d["yazi"]
        assert d["tasma"] <= 0
        assert o[ad]["basildi"]["kip"] == "all" and not o[ad]["basildi"]["var"]
    assert o["tr"]["az"]["en"] >= 44                                   # parmakla basılıyor


def test_CANLI_gerekmeyince_CIKMIYOR(o):
    for ad in ("tr", "genis"):
        assert [k for k in ("yeter", "farksiz", "ilk", "degisti") if o[ad][k]["var"]] == []


def test_CANLI_ingilizce(o):
    y = o["en"]["az"]["yazi"]
    assert "add up to 3 credits this term." in y and "Show the 15-credit suggestion with later semesters" in y
