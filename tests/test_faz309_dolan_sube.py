"""Faz 309 — dolan şubenin yerine ne gelir.

Kayıt provasında üç şube dolunca liste yalnız "dolu" diyordu; aynı havuzdan
ders öneren kısım olmayan bir alanı okuyordu ve listeden yapılan değişiklik
kaydedilmiyordu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz177_sekiz_yeni_ozellik import _blok, _node
from test_faz255_kayit_gunu import _CANLI as _KURULUM

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]

_ORTAK = """
const COZUM_ADIM = 30000;
const overlap = (a, b) => a.day === b.day && a.start < b.end && b.start < a.end;
const clash = (x, y) => x.meetings.some(m => y.meetings.some(n => overlap(m, n)));
const g = (day, sa = 9) => [{day, start: sa * 60, end: sa * 60 + 170}];
const S = (crn, free, meetings) => ({crn, free, capacity: 40, meetings});
const D = (course, sec, obur = [], ek = {}, durum = {}) => ({cand: {course, credits: 3, sections: [sec, ...obur], ...ek}, sec, dolu: !sec.free, sabit: false, ...durum});
const havuz = {pool: "Seçmeli", slotIds: ["s1"]};
const coz = (l, a = [], s = {}) => { const c = dolanCozumu(l, a, {engel: () => false, kredi: 30, ...s});
  return c && {d: c.degisim.map(x => [x.p.cand.course, x.tur, x.cand && x.cand.course, x.sec && x.sec.crn]), b: c.bekleyen, s: c.sel.map(x => x.crn)}; };
"""


def _kos(govde):
    mod = _blok("function yerSayisi(s){", "function yerSayisi(") + _blok("const yuvalariOf = ", "function yuvaAta(") \
        + _blok("function dolanCozumu(", "function dolanCozumu(")
    return _node(mod + _ORTAK + govde)


def test_COZUM():
    r = _kos("""console.log(JSON.stringify({
      yok: coz([D("A 1", S("1", 5, g(1)))]),
      sube: coz([D("A 1", S("1", 0, g(1)), [S("2", 4, g(2)), S("3", 9, g(1)), S("4", 0, g(3))]), D("B 1", S("9", 5, g(2)))]),
      ayniSaatCokYer: coz([D("A 1", S("1", 0, g(1)), [S("2", 4, g(3)), S("3", 9, g(3))])]),
      zincir: coz([D("A 1", S("1", 0, g(1)), [S("2", 8, g(2))]), D("B 1", S("9", 5, g(2)), [S("8", 7, g(3))])]),
      sabit: coz([D("A 1", S("1", 0, g(1)), [S("2", 8, g(2))]), D("B 1", S("9", 5, g(2)), [S("8", 7, g(3))], {}, {sabit: true})]),
      girilmis: coz([D("A 1", S("1", 0, g(1)), [S("2", 8, g(2))], {}, {sabit: true})]),
      ikisiDolu: coz([D("A 1", S("1", 0, g(1)), [S("2", 8, g(2))]), D("B 1", S("9", 0, g(2)))]),
      mesgul: coz([D("A 1", S("1", 0, g(1)), [S("2", 8, g(2))])], [], {engel: s => s.crn === "2"}),
    }))""")
    assert r["yok"] is None and r["girilmis"] is None
    assert r["sube"] == {"d": [["A 1", "sube", "A 1", "3"]], "b": [], "s": ["3", "9"]}          # saati değişmeyen önce
    assert r["ayniSaatCokYer"]["s"] == ["3"]
    assert r["zincir"]["d"] == [["A 1", "sube", "A 1", "2"], ["B 1", "sube", "B 1", "8"]]
    assert r["sabit"] == {"d": [], "b": ["A 1"], "s": ["1", "9"]}                               # girilen ders oynamıyor
    assert r["ikisiDolu"] == {"d": [["A 1", "sube", "A 1", "2"], ["B 1", "cikar", None, None]], "b": [], "s": ["2"]}
    assert r["mesgul"]["b"] == ["A 1"]


def test_HAVUZ_kredi_ve_eszamanli():
    r = _kos("""const E = (kod, crn, day, ek = {}) => ({course: kod, credits: 3, sections: [S(crn, 6, g(day))], ...havuz, ...ek});
    const A = D("A 1", S("1", 0, g(1)), [], havuz), B = D("B 1", S("9", 5, g(2)));
    console.log(JSON.stringify({
      havuz: coz([A, B], [E("C 1", "20", 2), E("C 2", "21", 3), {...E("C 3", "22", 4), slotIds: ["s2"]}]),
      kredi: coz([A, B], [E("C 2", "21", 3, {credits: 5}), E("C 4", "23", 4)], {kredi: 6}),
      esz: coz([A, B], [E("C 2", "21", 3, {coreqRequires: ["L 1"]}), E("C 4", "23", 4, {coreqRequires: ["B 1"]})]),
      esz2: coz([D("L 1", S("5", 0, g(4)), [], havuz), D("K 1", S("6", 5, g(5)), [], {coreqRequires: ["L 1"]})], [E("C 4", "23", 3)]),
      zorunlu: coz([D("Z 1", S("1", 0, g(1))), B], [E("C 2", "21", 3)]),
    }))""")
    assert r["havuz"]["d"] == [["A 1", "havuz", "C 2", "21"]]                   # C 1 çakışıyor, C 3 başka yuvada
    assert r["kredi"]["d"] == [["A 1", "havuz", "C 4", "23"]]
    assert r["esz"]["d"] == [["A 1", "havuz", "C 4", "23"]]
    assert r["esz2"]["b"] == ["L 1"]                                              # K 1 onunla birlikte alınıyor
    assert r["zorunlu"] == {"d": [], "b": ["Z 1"], "s": ["1", "9"]}


def test_BUYUK_program_hemen_bitiyor():
    r = _kos("""let n = 100; const l = [...Array(12)].map((_, i) => D(`X ${i}`, S(String(n++), i < 6 ? 0 : 5, g(1 + i % 5, 8 + 3 * (i % 3))),
        [...Array(40)].map((_, j) => S(String(n++), 1 + j, g(1 + j % 5, 8 + j % 9)))));
      const t = Date.now(), c = coz(l); console.log(JSON.stringify({ms: Date.now() - t, d: c.d.length + c.b.length}));""")
    assert r["ms"] < 1500 and r["d"] >= 6


def test_yapi():
    js = UI.uygulama_js()
    assert ".slots || []" not in js[js.index("function keplerYedekZinciri("):][:3000]
    # Listeden yapılan her değişiklik kayda geçiyor.
    i = js.index("function crnDialog("); g = js[i:js.index("\n}\n", i)]
    assert g.count("kayitProgramiYaz(") >= 2 and "choose(" not in g


_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
out, hata = {}, []
KAYIT = "() => DATA.savedPicks.picks.map(p => p.course + ' ' + p.crn).sort()"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(dil="tr", w=390):
        c = b.new_context(viewport={"width": w, "height": 844}, is_mobile=w < 700, has_touch=w < 700, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat("2027-01-26T09:50:00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300); return pg
    pg = ac()
    out["ilk"] = [pg.evaluate("document.querySelectorAll('[data-kg-cozum]').length"), pg.evaluate(KAYIT)]
    # Ders dolar, öbür şubesinde yer var: bu dersin ikinci şubesi taklit ediliyor.
    pg.evaluate("""() => { const p = picks().find(p => p.cand.course === 'GEO 341E'); p.sec.capacity = 30; p.sec.free = 0; p.sec.enrolled = 30;
      MODES.forEach(m => m.candidates.filter(c => c.course === 'GEO 341E').forEach(c => { c.sections = [p.sec, {...p.sec, crn: '99001', free: 7, enrolled: 23}]; })); renderBugun(); }""")
    out["kutu"] = pg.inner_text("#bugunBody [data-kg-cozum]")
    out["sigar"] = pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    out["dugme"] = pg.evaluate("Math.min(...[...document.querySelectorAll('#bugunBody [data-kg-cozum] button')].map(x => x.offsetHeight))")
    out["kopya"] = pg.evaluate("programCozumu(bugunDersleri()).sel.map(x => x.course + ' ' + x.crn).sort()")
    # Uygulama kayda geçer, geri al eskisini kaydeder.
    pg.evaluate("crnDialog()")
    pg.evaluate("() => kayitProgramiYaz(sel.filter(x => x.course !== 'GEO 341E'), 'Program değişti ve kaydedildi')")
    out["yazildi"] = [pg.evaluate(KAYIT), pg.inner_text("#bildirim"), pg.evaluate("document.querySelector('#detail').open"), pg.evaluate("document.querySelectorAll('#detail .kgsatir').length")]
    pg.keyboard.press("Escape"); pg.click("#bildirim button")
    pg.wait_for_function("() => /geri alındı/.test(document.querySelector('#bildirim').textContent)")
    out["geri"] = pg.evaluate(KAYIT)
    pg = ac("en"); pg.evaluate("""() => { const p = picks().find(p => p.cand.course === 'GEO 341E'); p.sec.capacity = 30; p.sec.free = 0;
      MODES.forEach(m => m.candidates.filter(c => c.course === 'GEO 341E').forEach(c => { c.sections = [p.sec]; })); renderBugun(); }"""); pg.wait_for_timeout(200)
    out["en"] = pg.inner_text("#bugunBody [data-kg-cozum]")
    pg.click("[data-kg-izle='GEO 341E']"); pg.wait_for_function("() => watching().has('GEO 341E')"); out["izle"] = True
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    o = v["o"]
    ilk = o["ilk"][1]
    assert len(ilk) == 3
    assert "GEO 341E" in o["kutu"] and "99001" in o["kutu"] and "7 boş yer" in o["kutu"] and "Programı böyle değiştir" in o["kutu"]
    assert o["sigar"] and o["dugme"] >= 44 and "GEO 341E 99001" in o["kopya"]
    kayit, bildirim, acik, satir = o["yazildi"]
    assert kayit == [x for x in ilk if not x.startswith("GEO 341E")] and "kaydedildi" in bildirim and acik and satir == 2
    assert o["geri"] == ilk
    assert "has no open section that fits your timetable" in o["en"] and "Tell me when a seat opens" in o["en"] and o["izle"]
