"""Faz 294 — önşart haritası telefonda da, anadalda da.

Kullanıcı 26.12.2026: *"can you visually show the connected course like in the
computer in the phone view also show the main major's courses in a connected way
too"*.

* Telefonda kartlar tek sütundu, hatlar ancak bir derse basınca çıkıyordu.
* Anadalın dersleri haritada hiç yoktu; yalnız ÇAP/yandal vardı.

Yerleşim ve hatlar saf işlev: burada İTÜ planlarının biçimindeki rastgele
zincirlerle, sonra vitrinde gerçek ekranda deneniyor.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI
from test_kademe_baglari import _collect, dbs, no_real_waivers  # noqa: F401  (fixture)

KOK = Path(UI.__file__).resolve().parents[2]
HARITA = (KOK / "src/itucap/arayuz/js/10p-onsart-haritasi.js").read_text(encoding="utf-8")
CAP = (KOK / "src/itucap/arayuz/js/10-cap-ve-kademeler.js").read_text(encoding="utf-8")


def _node(betik: str) -> dict:
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr[-2000:]
    return json.loads(r.stdout)


# ---- saf işlevler
_DENE = r"""
yuvarlakYol = n => n;                             // köşe yuvarlama ayrı; burada noktalar
let tohum = 11;
const r = n => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return Math.floor(tohum / 65536) % n; };
/* İTÜ planı gibi: üst kademede çok ders, aşağı indikçe az; önşart çoğunlukla bir
   üstteki kademeden, arada daha yukarıdan. */
function plan(){
  const tiers = [], kademe = 3 + r(4);
  for(let k = 0; k < kademe; k++){
    const n = Math.max(1, 7 - k * 2 + r(4)), courses = [];
    for(let i = 0; i < n; i++){
      const needs = new Set();
      if(k) for(let j = r(3); j >= 0; j--){ const u = tiers[j || r(3) ? k - 1 : r(k)].courses; needs.add(u[r(u.length)].course); }
      courses.push({course: `D${k}${i}`, needs: k && r(6) ? [...needs] : []});
    }
    tiers.push({tier: k, courses});
  }
  return tiers;
}
const o = {plan: 0, hat: 0, kart: 0, ustuste: 0, capraz: 0, eksik: 0, sadeHata: 0, yerHata: 0};
for(let t = 0; t < 240; t++){
  const [sutun, en, ara] = [[3, 100, 14], [4, 196, 28], [5, 180, 28], [6, 160, 28]][t % 4], tiers = plan(), bag = onsartSadele(tiers);
  o.plan++;
  /* Sadeleştirme hiçbir önşartı kaybetmiyor: kalan bağlardan hepsine ulaşılıyor. */
  const ulas = (a, b) => bag.some(([x, y]) => y === b && (x === a || ulas(a, x)));
  tiers.forEach(k => k.courses.forEach(c => c.needs.forEach(n => { if(!ulas(n, c.course)) o.sadeHata++; })));
  if(bag.some(([a, b], i) => bag.some(([x, y], j) => i !== j && x === a && y !== b && ulas(y, b)))) o.sadeHata++;

  const gorulen = [], kademe = {};
  tiers.forEach(k => k.courses.forEach(c => { kademe[c.course] = k.tier; }));
  haritaYerlesimi(tiers, bag, sutun).forEach(satir => {
    const kutu = {}, uye = new Set();
    satir.forEach(s => { if(s.hucre.length !== sutun) o.yerHata++;
      s.hucre.forEach(k => { if(k){ gorulen.push(k); uye.add(k); if(kademe[k] !== s.kademe) o.yerHata++; } }); });
    const bb = bag.filter(([a]) => uye.has(a));
    let c = null, bosluk = [];
    for(let g = 0; g < 2; g++){                   // çizen gibi: önce şerit say, sonra boşluğu aç
      let y = 0;
      satir.forEach((s, i) => { s.hucre.forEach((k, j) => { if(k){ const l = 40 + j * (en + ara); kutu[k] = {l, r: l + en, x: l + en / 2, t: y, b: y + 54}; } });
        y += 54 + (bosluk[i] || 30); });
      c = onsartHatlari(kutu, bb);
      bosluk = c.serit.map(n => 14 + Math.max(1, n) * 7);
    }
    o.hat += c.hatlar.length; o.eksik += bb.length - c.hatlar.length;
    const parca = [];
    c.hatlar.forEach(h => { for(let i = 1; i < h.d.length; i++){
      const [x1, y1] = h.d[i - 1], [x2, y2] = h.d[i];
      if(Math.abs(x1 - x2) > .6 && Math.abs(y1 - y2) > .6) o.capraz++;
      if(Math.hypot(x1 - x2, y1 - y2) < .6) continue;
      parca.push({a: h.a, v: Math.abs(x1 - x2) < .01, l: Math.min(x1, x2), r: Math.max(x1, x2), t: Math.min(y1, y2), b: Math.max(y1, y2)});
      for(const k of Object.values(kutu))
        if(Math.max(x1, x2) > k.l + .5 && Math.min(x1, x2) < k.r - .5 && Math.max(y1, y2) > k.t + .5 && Math.min(y1, y2) < k.b - .5) o.kart++;
    } });
    parca.forEach((p, i) => parca.slice(i + 1).forEach(q => {
      if(p.a === q.a || p.v !== q.v) return;
      const d = p.v ? Math.abs(p.l - q.l) : Math.abs(p.t - q.t), boy = p.v ? Math.min(p.b, q.b) - Math.max(p.t, q.t) : Math.min(p.r, q.r) - Math.max(p.l, q.l);
      if(boy > 1 && d < 1) o.ustuste++;
    }));
  });
  const bagli = [...new Set(bag.flat())].sort();
  if(gorulen.sort().join() !== bagli.join()) o.yerHata++;
}
console.log(JSON.stringify(o));
"""


def test_HARITA_hat_kart_kesmiyor_ust_uste_binmiyor():
    o = _node(HARITA + _DENE)
    assert o["plan"] == 240 and o["hat"] > 2000, o
    assert o["sadeHata"] == 0, "sadeleştirme bir önşartı kaybetti ya da dolaylı bağ bıraktı"
    assert o["yerHata"] == 0, "bağlı her ders tam bir kez, kendi kademesinde durmalı"
    assert (o["eksik"], o["kart"], o["capraz"], o["ustuste"]) == (0, 0, 0, 0), o


def test_HARITA_ders_onsartinin_altinda():
    """Tek zincirler yan yana ve dümdüz iniyor: hat hiç yana kaymıyor."""
    o = _node(HARITA + r"""
      const c = (course, ...needs) => ({course, needs});
      const t = [{tier: 0, courses: [c("A"), c("B"), c("C"), c("Y")]}, {tier: 1, courses: [c("C1", "C"), c("A1", "A"), c("B1", "B")]},
                 {tier: 2, courses: [c("A2", "A1", "A")]}];
      const bag = onsartSadele(t), y = haritaYerlesimi(t, bag, 3);
      console.log(JSON.stringify({bag, bant: y.map(b => b.map(s => s.hucre))}));""")
    assert ["A", "A2"] not in o["bag"] and len(o["bag"]) == 4      # dolaylı bağ çizilmiyor
    assert len(o["bant"]) == 1, "üç kısa zincir tek bantta"
    ust, orta, alt = o["bant"][0]
    assert sorted(ust) == ["A", "B", "C"] and [x + "1" for x in ust] == orta
    assert alt[ust.index("A")] == "A2" and "Y" not in ust


def test_EN_ERKEN_donem_ders_basina():
    i = CAP.index("function enErkenDonem(")
    fn = CAP[i:CAP.index("\n}\n", i) + 3]
    o = _node(fn + r"""
      const d = (course, status, ...needs) => ({course, status, needs});
      console.log(JSON.stringify(enErkenDonem([
        {courses: [d("A", "DONE"), d("B", "READY")]},
        {courses: [d("A1", "READY", "A"), d("B1", "PENDING", "B")]},
        {courses: [d("A2", "PENDING", "A1"), d("B2", "PENDING", "B1", "A1"), d("X", "PENDING")]}])));""")
    # Aynı kademede (1) A1 bu dönem, B1 gelecek dönem: tek tarih ikisine de uymuyordu.
    assert o == {"A": -1, "B": 0, "A1": 0, "B1": 1, "A2": 1, "B2": 2, "X": 1}


def test_TELEFON_basliginda_donem_yili():
    """2027-2028 Güz 2027'nin güzü; "2028 Güz" yazmak bir yıl kaydırırdı."""
    i = CAP.index("const donemKisa")
    o = _node(CAP[i:CAP.index("\n", i)] + 'console.log(JSON.stringify(["2027-2028 Güz", "2026-2027 Bahar", "2027-2028 Yaz"].map(donemKisa)));')
    assert o == ["2027 Güz", "2027 Bahar", "2028 Yaz"]


# ---- veri: anadal da geliyor
def test_ANADAL_haritada_ve_plan_ici_kosulda_dis_onsart_yok(dbs):  # noqa: F811
    from itucap import prereq as P
    con, _, _ = dbs
    con.executemany("INSERT INTO course(code,name,ects,credits,prereq_raw) VALUES (?,?,?,?,?)", [
        ("MAT 104E", "Matematik II", 7.0, 4.0, "MAT 103E MIN DD veya MAT 101E MIN DD"),
        ("GEO 301E", "Proje", 5.0, 3.0, "MAT 104E MIN DD ve KIM 101E MIN DD")])
    for i, kod in enumerate(["MAT 103E", "MAT 104E", "GEO 301E"]):
        con.execute("INSERT INTO plan_slot(plan_id,slot_kind,course_code,ects,credits,position)"
                    " VALUES (10,'REQUIRED',?,6.0,3.0,?)", (kod, i))
    con.commit()
    P.parse_all(con)
    g = _collect(dbs)["tierGroups"]
    assert [(x["role"], x["label"], x["program"]) for x in g] == [
        ("ANADAL", "Anadal", "HTAE"), ("CAP", "ÇAP", "BLG")]
    ders = {c["course"]: c for t in g[0]["tiers"] for c in t["courses"]}
    assert ders["MAT 104E"]["needs"] == ["MAT 103E"]
    # Plan MAT 103E'yi veriyor: eski kod MAT 101E öğrenciye yeni ders değil.
    assert ders["MAT 104E"]["outside"] == []
    # KIM 101E'yi ise plan vermiyor; o yazılı kalıyor.
    assert "KIM 101E" in ders["GEO 301E"]["outside"]


def test_DERSSIZ_program_grup_olmuyor(dbs):  # noqa: F811
    """Fikstürde anadal planının dersi yok: boş harita çizilmiyor, sıra kaymıyor."""
    assert [x["role"] for x in _collect(dbs)["tierGroups"]] == ["CAP"]


def test_ONIZLEME_ve_ceviri():
    from itucap import ceviri
    assert ceviri.parca_cakismalari() == []
    js = UI.uygulama_js()
    assert "faz: 294" in js
    # Eski telefon kuralları (hat gizle, tek sütun) geri gelmesin.
    k = UI.kaynak()
    assert ".tierlinks path{display:none}" not in k and ".tier ul>li{width:100%}" not in k


# ---- ekranda
_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
OLC = """() => {
  const g = [...document.querySelectorAll('#tierGroups .tiergroup')].filter(e => e.clientWidth), sonuc = [];
  g.forEach(e => {
    const st = e.querySelector('.tierstage'), box = st.getBoundingClientRect();
    const kart = [...e.querySelectorAll('.tierbant li')].map(l => { const r = l.getBoundingClientRect();
      return {k: l.dataset.c, l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top}; });
    const hat = [...e.querySelectorAll('.tierlinks path.line')].filter(p => getComputedStyle(p).display !== 'none' && +getComputedStyle(p).opacity > .3);
    let kesen = 0, uc = 0;
    hat.forEach(p => { const n = p.getTotalLength();
      for(let s = 2; s < n - 2; s += 3){ const q = p.getPointAtLength(s);
        if(kart.some(k => q.x > k.l + 2 && q.x < k.r - 2 && q.y > k.t + 2 && q.y < k.b - 2)) kesen++; }
      const a = kart.find(k => k.k === p.dataset.a), b = kart.find(k => k.k === p.dataset.b), i = p.getPointAtLength(0), j = p.getPointAtLength(n);
      if(a && b && Math.abs(i.y - a.b) < 2 && i.x > a.l && i.x < a.r && Math.abs(j.y - b.t) < 2 && j.x > b.l && j.x < b.r) uc++; });
    const sut = new Set(kart.map(k => Math.round(k.l)));
    sonuc.push({rol: (DATA.tierGroups[+e.dataset.g] || {}).role, hat: hat.length, uc, kesen, sutun: sut.size,
      bag: onsartSadele(DATA.tierGroups[+e.dataset.g].tiers).length, tasan: kart.filter(k => k.r > box.width + 1 || k.l < -1).length,
      ders: e.querySelectorAll('li[data-c]').length, toplam: DATA.tierGroups[+e.dataset.g].tiers.reduce((t, x) => t + x.courses.length, 0)}); });
  return {g: sonuc, sec: [...document.querySelectorAll('#tierSec button')].filter(b => b.clientWidth).map(b => [b.innerText.replace(/\\s+/g, ' ').trim(), b.getAttribute('aria-pressed')]),
    tasma: document.documentElement.scrollWidth > innerWidth + 1}; }"""
DETAY = """() => { const d = document.querySelector('#tierDetay'), r = d.getBoundingClientRect(), t = document.querySelector('#secnav').getBoundingClientRect();
  const l = [...document.querySelectorAll('#tierGroups li.root')].find(e => e.clientWidth), k = l.getBoundingClientRect();
  return {acik: !d.hidden, ad: d.innerText.split('\\n')[0], konum: getComputedStyle(d).position, ust: r.top, alt: r.bottom, en: r.width, ekran: innerHeight,
    sekme: t.top, kartAlt: k.bottom, kartUst: k.top}; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for W, H in ((390, 844), (360, 640), (1440, 1000)):
        pg = b.new_page(viewport={"width": W, "height": H})
        hatalar = []
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        pg.evaluate("() => gorunumAc('tierSection')"); pg.wait_for_timeout(500)
        o = {"once": pg.evaluate(OLC)}
        if W < 700:
            pg.locator("#tierSec button").nth(1).click(); pg.wait_for_timeout(300)
            o["ikinci"] = pg.evaluate(OLC)
        # Son satırdaki derse basınca ayrıntı açılıyor, kart arkasında kalmıyor.
        pg.locator("#tierGroups .tiergroup[data-g='1'] .tierbant li .tkod").last.click(); pg.wait_for_timeout(900)
        o["detay"] = pg.evaluate(DETAY)
        o["odak"] = pg.evaluate("() => [...document.querySelectorAll('#tierGroups .tiergroup[data-g=\"1\"] .tierlinks path.line')].map(e => e.classList.contains('on'))")
        # Arama öbür programdaki dersi bulunca harita ona geçiyor.
        pg.evaluate("() => tierFocusSec('MAT 104E', true)"); pg.wait_for_timeout(700)
        o["gecis"] = pg.evaluate(OLC)["g"]
        pg.evaluate("() => tierFocusSec(null)"); pg.wait_for_timeout(100)
        o["kapali"] = pg.evaluate("() => document.querySelector('#tierDetay').hidden")
        # Ekran dönünce sütun sayısı yeniden hesaplanıyor.
        pg.set_viewport_size({"width": 844, "height": 390}); pg.wait_for_timeout(500)
        o["donunce"] = pg.evaluate(OLC)
        o["hata"] = hatalar
        print(f"W{W}:" + json.dumps(o, ensure_ascii=False))
        pg.close()
    b.close()
h.shutdown()
'''


@pytest.fixture(scope="module")
def ekran(tmp_path_factory):
    pytest.importorskip("playwright")
    d = tmp_path_factory.mktemp("f294")
    (d / "betik.py").write_text(_CANLI, encoding="utf-8")
    r = subprocess.run([sys.executable, str(d / "betik.py")], capture_output=True, text=True, timeout=300, cwd=str(d),
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    return {int(s[1:s.index(":")]): json.loads(s[s.index(":") + 1:]) for s in r.stdout.splitlines() if s.startswith("W")}


def _harita_saglam(g, sutun):
    assert g["hat"] == g["bag"] > 0, g                     # dinlenmede, basmadan
    assert g["uc"] == g["hat"] and g["kesen"] == 0, g      # karttan karta, kart kesmeden
    assert g["tasan"] == 0 and g["ders"] == g["toplam"], g
    assert sutun[0] <= g["sutun"] <= sutun[1], g


@pytest.mark.parametrize("w", [390, 360])
def test_TELEFONDA_harita_dinlenmede_gorunuyor(ekran, w):
    o = ekran[w]
    assert o["hata"] == []
    assert [g["rol"] for g in o["once"]["g"]] == ["ANADAL"], "önce anadal, tek harita"
    assert [s[1] for s in o["once"]["sec"]] == ["true", "false"]
    assert o["once"]["sec"][0][0].startswith("Anadal")
    _harita_saglam(o["once"]["g"][0], (2, 3))
    assert [g["rol"] for g in o["ikinci"]["g"]] == ["CAP"]
    assert [s[1] for s in o["ikinci"]["sec"]] == ["false", "true"]
    _harita_saglam(o["ikinci"]["g"][0], (1, 3))
    assert not o["once"]["tasma"] and not o["ikinci"]["tasma"]


@pytest.mark.parametrize("w", [390, 360])
def test_TELEFONDA_ayrinti_altta_kart_gorunur(ekran, w):
    d = ekran[w]["detay"]
    assert d["acik"] and d["konum"] == "fixed", d
    assert d["alt"] <= d["sekme"] + 1 <= d["ekran"] + 1, d          # sekme çubuğunun üstünde
    assert d["ust"] >= d["ekran"] * .35, d                          # haritaya yer kalıyor
    assert 0 <= d["kartUst"] and d["kartAlt"] <= d["ust"], d        # basılan ders arkasında değil
    assert any(ekran[w]["odak"])
    assert ekran[w]["kapali"]


def test_BILGISAYARDA_iki_harita_alt_alta(ekran):
    o = ekran[1440]
    assert o["hata"] == [] and not o["once"]["tasma"]
    assert [g["rol"] for g in o["once"]["g"]] == ["ANADAL", "CAP"] and o["once"]["sec"] == []
    for g in o["once"]["g"]:
        _harita_saglam(g, (1, 6))
    assert o["detay"]["konum"] != "fixed"


@pytest.mark.parametrize("w", [390, 1440])
def test_ARAMA_programi_degistiriyor_ve_donunce_yeniden_diziyor(ekran, w):
    o = ekran[w]
    assert "ANADAL" in [g["rol"] for g in o["gecis"]]
    if w == 390:
        assert [g["rol"] for g in o["gecis"]] == ["ANADAL"]
    for g in o["donunce"]["g"]:                            # 844px: telefon yan çevrildi
        _harita_saglam(g, (1, 6))
    assert not o["donunce"]["tasma"]
