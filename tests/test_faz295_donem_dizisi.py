"""Faz 295 — önşart haritası dönem dönem.

Kullanıcı 26.12.2026 (Faz 294 yayına girmeden): *"can you add a option to list
them term by term too"*.

Anadalda satırlar resmî plandaki yarıyıllar, seçmeliler dahil. ÇAP/yandal
planında yarıyıl yok: dönem yol haritasından, o da yoksa önşartlardan.
"""
import json
import os
import re
import subprocess
import sys

import pytest

from itucap import ui as UI
from test_faz294_onsart_haritasi import _DENE, CAP, HARITA, KOK, _harita_saglam, _node
from test_kademe_baglari import _collect, dbs, no_real_waivers  # noqa: F401  (fixture)


def _parca(ad: str, son: str = "\n}\n") -> str:
    i = CAP.index(ad)
    return CAP[i:CAP.index(son, i) + len(son)]


ISLEV = HARITA + _parca("function donemIleri(") + _parca("const donemKisa", "\n") + _parca("function enErkenDonem(")
_D = ("const d = (course, status, term, slot, ...needs) => ({course, status, term, slot, needs, credits: 3});"
      "const oz = s => ({kaynak: s.kaynak, satir: s.satir.map(t => [t.tier, t.ad, t.kisa, t.not, t.courses.map(c => c.course)])});")


# ---- saf işlevler
def test_ANADAL_plandaki_yariyillar_secmeliler_dahil():
    o = _node(ISLEV + _D + r"""
      const g = {role: "ANADAL", tiers: [{tier: 0, courses: [d("A", "DONE", 1, 11), d("S", "READY", 7, 12)]}, {tier: 1, courses: [d("B", "READY", 3, 13, "A")]}],
        electives: [{id: 90, label: "Seçmeli (MT)", term: 3, credits: 0, done: false, course: "", name: ""},
                    {id: 91, label: "Seçmeli (ITB)", term: 1, credits: 2, done: true, course: "ITB 1", name: "Etik"}]};
      const s = donemSatirlari(g, {terms: [{label: "x", items: []}]}, "202710", 3);
      console.log(JSON.stringify({...oz(s), dolu: s.satir[0].courses[1], bag: donemBaglari(s.satir)}));""")
    assert o["kaynak"] == "plan", "plan yarıyıl veriyorsa yol haritasına bakılmıyor"
    assert o["satir"] == [[1, "1. yarıyıl", "1. yarıyıl", "", ["A", "#91"]],
                          [3, "3. yarıyıl", "3. yarıyıl", "bu dönem", ["B", "#90"]],
                          [7, "7. yarıyıl", "7. yarıyıl", "", ["S"]]]
    assert (o["dolu"]["kod"], o["dolu"]["name"], o["dolu"]["status"]) == ("ITB 1", "Etik", "DONE")
    assert o["bag"] == [["A", "B"]]


def test_CAP_donemi_yol_haritasindan():
    o = _node(ISLEV + _D + r"""
      const g = {role: "CAP", tiers: [{tier: 0, courses: [d("A", "DONE", null, 1), d("B", "READY", null, 2)]},
          {tier: 1, courses: [d("C", "PENDING", null, 3, "B"), d("D", "PENDING", null, 4, "A", "C"), d("E", "PENDING", null, 5, "B")]}],
        electives: [{id: 8, label: "MT", term: null, credits: 2, done: false}, {id: 9, label: "MT", term: null, credits: 2, done: false}]};
      const yol = {terms: [{label: "2026-2027 Güz", items: [{course: "BB", slotId: 2, roles: ["CAP"]}]},   // B'nin öbür dildeki kodu: yuvadan
        {label: "2026-2027 Bahar", items: [{course: "C", roles: ["CAP"]}, {course: "D", roles: ["CAP"]}, {course: "", pool: "MT", roles: ["ANADAL"]}, {course: "", pool: "MT", roles: ["CAP"]}]},
        {label: "2026-2027 Yaz", items: []}, {label: "2027-2028 Güz", items: [{course: "", pool: "MT", roles: ["CAP"]}]}]};
      const s = donemSatirlari(g, yol, "202710", 5);
      console.log(JSON.stringify({...oz(s), bag: donemBaglari(s.satir)}));""")
    assert o["kaynak"] == "yol"
    assert o["satir"] == [[-1, "Alınanlar", "Alınanlar", "", ["A"]],
                          [0, "2026-2027 Güz", "2026 Güz", "bu dönem", ["B"]],
                          [1, "2026-2027 Bahar", "2027 Bahar", "", ["C", "D", "#8"]],
                          [3, "2027-2028 Güz", "2027 Güz", "", ["#9"]],
                          [999, "Dönemi belli olmayan", "Belirsiz", "", ["E"]]]
    # C ile D aynı dönemde: aralarına hat yok ("biri olmadan öbürü olmaz" derdi), A→D duruyor.
    assert sorted(o["bag"]) == [["A", "D"], ["B", "C"], ["B", "E"]]


@pytest.mark.parametrize("yol", ["null", "{noTranscript: true, donem: 3}"])
def test_YOL_HARITASI_yoksa_en_erken_donem(yol):
    o = _node(ISLEV + _D + r"""
      const g = {role: "YANDAL", tiers: [{tier: 0, courses: [d("A", "READY", null, 1)]}, {tier: 1, courses: [d("B", "PENDING", null, 2, "A")]}],
        electives: [{id: 8, label: "MT", term: null, credits: 2, done: false}]};
      console.log(JSON.stringify(oz(donemSatirlari(g, """ + yol + r""", "202710", 3))));""")
    assert o["kaynak"] == "erken"
    assert [(s[1], s[4]) for s in o["satir"]] == [("2026-2027 Güz", ["A"]), ("2026-2027 Bahar", ["B"]),
                                                  ("Dönemi belli olmayan", ["#8"])]


def test_HARITA_tek_bant_bagsizlar_dahil_kart_kesmiyor():
    """Faz 294'ün denetleyicisi, `hepsi` açık: her ders bir kez, tek bantta."""
    dene = (_DENE.replace("haritaYerlesimi(tiers, bag, sutun)", "haritaYerlesimi(tiers, bag, sutun, true)")
            .replace("const bagli = [...new Set(bag.flat())].sort();",
                     "const bagli = tiers.flatMap(k => k.courses.map(c => c.course)).sort();"))
    assert dene.count("sutun, true)") == 1 and "tiers.flatMap(k => k.courses" in dene
    o = _node(HARITA + dene)
    assert o["plan"] == 240 and o["hat"] > 2000, o
    assert (o["sadeHata"], o["yerHata"], o["eksik"], o["kart"], o["capraz"]) == (0, 0, 0, 0, 0), o
    assert o["ustuste"] <= o["hat"] * .002, o


# ---- veri
def test_COLLECT_yariyil_yuva_ve_secmeli(dbs):  # noqa: F811
    con, ucon, sid = dbs
    con.execute("INSERT INTO plan_slot(id,plan_id,slot_kind,course_code,ects,credits,position,term_no) VALUES (501,10,'REQUIRED','MAT 103E',7,4,0,1)")
    con.executemany("INSERT INTO plan_slot(id,plan_id,slot_kind,pool_label_raw,pool_category,credits,position,term_no) VALUES (?,10,'ELECTIVE_POOL',?,?,?,?,?)",
                    [(502, "Seçmeli (ITB)", "ITB", 2, 1, 2), (503, None, "MT", None, 2, 3)])
    con.execute("INSERT INTO pool_option(slot_id,course_code) VALUES (502,'BLG 210E')")
    con.commit()
    from itucap import student as S
    S.add_entries(ucon, sid, [S.make_entry("BLG 210E", "BB")], term="202620")
    ana, cap = _collect(dbs)["tierGroups"]
    assert [(c["course"], c["slot"], c["term"]) for t in ana["tiers"] for c in t["courses"]] == [("MAT 103E", 501, 1)]
    assert ana["electives"] == [
        {"id": 502, "label": "Seçmeli (ITB)", "term": 2, "credits": 2, "done": True, "course": "BLG 210E", "name": "Yan dal"},
        {"id": 503, "label": "MT", "term": 3, "credits": 0, "done": False, "course": "", "name": ""}]
    assert cap["electives"] == [] and all(c["term"] is None and c["slot"] for t in cap["tiers"] for c in t["courses"])


def test_TERCIH_saklaniyor_ve_yedekte():
    js, app = UI.uygulama_js(), (KOK / "web/app.js").read_text(encoding="utf-8")
    for k in (js, app):
        assert '"kademeDizi"' in re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[(.*?)\];", k, re.S).group(1)
    assert 'if(s.has("kademeDizi"))' in js and "faz: 295" in js


# ---- ekranda
_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
from test_faz294_onsart_haritasi import _CANLI as F294
OLC = F294[F294.index('OLC = """') + 9:F294.index('"""\nDETAY')].encode().decode("unicode_escape").encode("latin-1").decode("utf-8")
OLC = OLC.replace(".tierbant li')]", ".tierbant li[data-c]')]").replace("onsartSadele(DATA.tierGroups[+e.dataset.g].tiers).length", "tierDuzeni(DATA.tierGroups[+e.dataset.g]).bag.length")
SATIR = """() => [...document.querySelectorAll('#tierGroups .tiergroup')].filter(e => e.clientWidth).map(e => ({
  rol: DATA.tierGroups[+e.dataset.g].role, alt: e.querySelector('.tierfoot').innerText.replace(/\\s+/g, ' ').trim(), bant: e.querySelectorAll('.tierbant').length,
  satir: [...e.querySelectorAll('.tierbant .tier')].map(t => [[...t.querySelectorAll('.tierad,.tieradk')].filter(x => x.offsetWidth).map(x => x.textContent).join('|'),
    [...t.querySelectorAll('li')].map(l => l.dataset.c || 'S').sort()])}))"""
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    for W, H in ((390, 844), (1440, 1000)):
        c = b.new_context(viewport={"width": W, "height": H})
        pg = c.new_page(); hatalar = []
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(600)
        pg.evaluate("() => gorunumAc('tierSection')"); pg.wait_for_timeout(400)
        o = {"once": pg.evaluate("() => [...document.querySelectorAll('#tierDizi button')].map(b => b.getAttribute('aria-pressed'))")}
        if W < 700:
            pg.locator("#tierGroups li[data-c]:visible .tkod").first.click(); pg.wait_for_timeout(200)
            o["secili"] = pg.evaluate("() => tierFocus")
        pg.locator('#tierDizi [data-dizi="donem"]').click(); pg.wait_for_timeout(400)
        if W < 700:
            o["seciliSonra"] = pg.evaluate("() => [...document.querySelectorAll('#tierGroups li.root')].filter(e => e.clientWidth).map(e => e.dataset.c)")
            pg.evaluate("() => tierFocusSec(null)"); pg.wait_for_timeout(500)          # sönük hatlar geri gelsin
        o["harita"], o["satir"] = pg.evaluate(OLC), pg.evaluate(SATIR)
        if W < 700:
            pg.locator("#tierSec button").nth(1).click(); pg.wait_for_timeout(300)
            o["harita"]["g"] += pg.evaluate(OLC)["g"]; o["satir"] += pg.evaluate(SATIR)
        o["yol"] = pg.evaluate("() => (DATA.roadmap.terms || []).map(t => [t.label, donemKisa(t.label), t.items.filter(i => (i.roles || []).includes('CAP')).map(i => i.course || 'S').sort()]).filter(t => t[2].length)")
        o["plan"] = pg.evaluate("() => { const g = DATA.tierGroups[0], s = {}; g.tiers.forEach(t => t.courses.forEach(c => (s[c.term] = s[c.term] || []).push(c.course))); g.electives.forEach(e => (s[e.term] = s[e.term] || []).push('S')); return Object.keys(s).map(Number).sort((a, b) => a - b).map(k => [k + '. yarıyıl', s[k].sort()]); }")
        # Senaryo kipi dönem dizisinde de renk veriyor; seçmeliye basmak bir şey seçmiyor.
        pg.locator("#tierKipSenaryo").click()
        pg.locator("#tierGroups li[data-c]:visible .tkod").first.click(); pg.wait_for_timeout(150)
        o["senaryo"] = pg.evaluate("() => document.querySelectorAll('#tierGroups li[data-sim]').length")
        pg.locator("#tierKipIncele").click()
        if pg.locator("#tierGroups li.tsec:visible").count():
            pg.locator("#tierGroups li.tsec:visible").first.click(); pg.wait_for_timeout(150)
        o["secmeliSecim"] = pg.evaluate("() => tierFocus")
        # Tercih duruyor; Kademeler'e dönünce eski harita.
        pg.wait_for_timeout(300); pg.reload(wait_until="networkidle"); pg.wait_for_timeout(600)
        pg.evaluate("() => gorunumAc('tierSection')"); pg.wait_for_timeout(300)
        o["yenile"] = pg.evaluate("() => [tierDizi, document.querySelector('#tierDizi [data-dizi=\"donem\"]').getAttribute('aria-pressed')]")
        pg.locator('#tierDizi [data-dizi="kademe"]').click(); pg.wait_for_timeout(300)
        o["geri"] = pg.evaluate("() => [...document.querySelectorAll('#tierGroups .tierad')].every(e => /^Kademe \\d/.test(e.textContent)) && !document.querySelector('#tierGroups .tsec')")
        o["hata"] = hatalar
        print(f"W{W}:" + json.dumps(o, ensure_ascii=False)); c.close()
    b.close()
h.shutdown()
'''


@pytest.fixture(scope="module")
def ekran(tmp_path_factory):
    pytest.importorskip("playwright")
    d = tmp_path_factory.mktemp("f295")
    (d / "betik.py").write_text(_CANLI, encoding="utf-8")
    r = subprocess.run([sys.executable, str(d / "betik.py")], capture_output=True, text=True, timeout=300, cwd=str(d),
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools"),
                            "PYTHONPATH": str(KOK / "tests")})
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    return {int(s[1:s.index(":")]): json.loads(s[s.index(":") + 1:]) for s in r.stdout.splitlines() if s.startswith("W")}


@pytest.mark.parametrize("w", [390, 1440])
def test_EKRANDA_donem_donem(ekran, w):
    o = ekran[w]
    assert o["hata"] == [] and o["once"] == ["true", "false"], "açılış yine kademe"
    ana, cap = o["satir"]
    assert (ana["rol"], cap["rol"]) == ("ANADAL", "CAP") and ana["bant"] == cap["bant"] == 1
    # Anadal: her yarıyıl bir kez, sırayla, planın bütün yuvalarıyla.
    assert ana["satir"] == o["plan"] and any("S" in s[1] for s in ana["satir"])
    # ÇAP: yol haritasının dönemleri; önünde alınanlar.
    ad = 1 if w == 390 else 0
    assert cap["satir"][0][0] == "Alınanlar"
    assert cap["satir"][1:] == [[t[ad], t[2]] for t in o["yol"]]
    assert "resmî ders planındaki" in ana["alt"] and "yol haritanızdaki" in cap["alt"]
    for g in o["harita"]["g"]:
        _harita_saglam(g, (1, 6))
    assert not o["harita"]["tasma"]


@pytest.mark.parametrize("w", [390, 1440])
def test_EKRANDA_tercih_senaryo_ve_secim(ekran, w):
    o = ekran[w]
    assert o["yenile"] == ["donem", "true"] and o["geri"]
    assert o["senaryo"] >= 1 and o["secmeliSecim"] is None
    if w == 390:
        assert o["seciliSonra"] == [o["secili"]], "dizi değişince seçili ders kayboldu"
