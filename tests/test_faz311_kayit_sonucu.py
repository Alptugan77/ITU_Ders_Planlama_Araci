"""Faz 311 — kayıttan sonra: hangi dersleri aldınız.

Kayıt sonrası provada 11 dersten 4'ü girilmişken araç hepsini alınmış sayıyor,
alınamayan dersten ekle-bırak boyunca hiç söz etmiyordu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz177_sekiz_yeni_ozellik import _blok, _node
from test_faz255_kayit_gunu import _CANLI as _KURULUM

from itucap import student as S
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]


def test_COZUM_alinan_dersler_oynamiyor():
    """Alınan ders yerinde kalır; alınamayan için kendi şubesi, öbür şubesi, havuzdan ders ya da hiçbiri."""
    mod = _blok("function yerSayisi(s){", "function yerSayisi(") + _blok("const yuvalariOf = ", "function yuvaAta(") \
        + _blok("function dolanCozumu(", "function dolanCozumu(") + _blok("function eksikCozumu(", "function eksikCozumu(")
    r = _node(mod + """
const COZUM_ADIM = 30000, DATA = {maxLoad: 30}, mesgulCakisir = s => s.crn === "77";
const clash = (x, y) => x.meetings.some(m => y.meetings.some(n => m.day === n.day && m.start < n.end && n.start < m.end));
const S = (crn, free, day) => ({crn, free, capacity: 40, meetings: [{day, start: 540, end: 700}]});
const C = (course, sections, ek = {}) => ({course, credits: 3, sections, ...ek}), havuz = {pool: "Seçmeli", slotIds: ["s1"]};
const K = [C("A 1", [S("1", 5, 1)]), C("B 1", [S("2", 5, 2), S("3", 9, 3)]), C("C 1", [S("4", 0, 3), S("5", 6, 1), S("6", 2, 4)]),
  C("D 1", [S("7", 0, 5)], havuz), C("D 2", [S("8", 3, 5)], havuz), C("D 3", [S("9", 8, 1)], havuz), C("E 1", [S("10", 0, 5), S("77", 4, 5)])];
const candOf = k => K.find(c => c.course === k), M = () => ({candidates: K}), kayitDolu = p => !!p.sec.capacity && !yerSayisi(p.sec);
let E = []; const eksikOku = () => E;
const al = (...l) => l.map(([k, crn]) => ({cand: candOf(k), sec: candOf(k).sections.find(s => s.crn === crn)}));
const coz = (l, e) => { E = e.map(([course, crn]) => ({course, crn})); return eksikCozumu(l).map(x => [x.ders, x.tur, x.sec && x.sec.crn]); };
console.log(JSON.stringify({
  acik: coz(al(["A 1", "1"]), [["B 1", "2"]]), sube: coz(al(["A 1", "1"]), [["C 1", "4"]]), havuz: coz(al(["A 1", "1"]), [["D 1", "7"]]),
  yok: coz(al(["A 1", "1"]), [["E 1", "10"]]), carpisan: coz(al(["B 1", "3"]), [["C 1", "4"], ["A 1", "1"]]), bilinmeyen: coz([], [["Z 9", "99"]]),
  alinmis: coz(al(["B 1", "2"]), [["B 1", "3"]]) }));""")
    assert r["acik"] == [["B 1", "", "2"]]
    assert r["sube"] == [["C 1", "sube", "6"]]                      # 5 numaralı şube alınan dersle çakışıyor
    assert r["havuz"] == [["D 1", "havuz", "8"]]                    # D 3 de çakışıyor
    assert r["yok"] == [["E 1", "yok", None]]                       # tek açık şube meşgul saatte
    assert r["carpisan"] == [["C 1", "sube", "6"], ["A 1", "", "1"]]
    assert r["bilinmeyen"] == [["Z 9", "yok", None]] and r["alinmis"] == []


def test_yapi():
    js = UI.uygulama_js()
    assert "kayitEksik" in S.YEREL_ANAHTARLAR
    assert "!!kayitSonrasi() ||" in _blok("function kayitSorunlari(", "function kayitSorunlari(")
    # Dersleri elle giren öğrenciye aynı soru ikinci kez sorulmuyor.
    g = js[js.index("async function derslerimKaydet("):][:1600]
    assert "kayitKontrolAyarla(x.crn, true)" in g and "eksikYaz(" in g


_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
out, hata = {}, []
DURUM = "() => [DATA.savedPicks.picks.map(p => p.course).sort(), eksikOku().map(x => x.course), bugunDersleri().filter(p => kayitKontrolAl(p.sec.crn)).length]"
YAK = "[...document.querySelectorAll('#bugunBody .bgyak li')].map(x => x.innerText.replace(/\\s+/g, ' ')).join(' | ')"
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = {}
    def ac(an, dil="tr"):
        if dil not in c:
            c[dil] = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul", locale="tr-TR")
            c[dil].route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
            c[dil].add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg = c[dil].new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(an + ":00+03:00"))
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300); return pg
    bekle = lambda pg, yazi: pg.wait_for_function("y => document.querySelector('#bildirim').textContent.includes(y)", arg=yazi)
    pg = ac("2027-01-26T18:30"); out["aksam"] = pg.evaluate(YAK); pg.close()
    pg = ac("2027-01-26T09:50"); out["sabah"] = pg.evaluate(YAK); pg.close()
    pg = ac("2027-01-29T12:00"); out["acikGun"] = pg.evaluate("document.querySelectorAll('[data-ks-ac]').length"); pg.close()
    pg = ac("2027-02-03T07:00"); out["is"] = [pg.inner_text("#bugunBody .bgisler li >> nth=0"), pg.evaluate("document.querySelectorAll('#bugunBody [data-ks-ac]').length")]; pg.close()
    pg = ac("2027-01-30T12:00"); out["soru"] = [pg.inner_text("#bugunBody .bgsimdi"), pg.inner_text("#bugunBody .bgcipler"), pg.evaluate("document.querySelector('#kayitDenetim').offsetHeight")]
    pg.click("#bugunBody [data-ks-hepsi]"); bekle(pg, "doğrulandı"); out["hepsi"] = [pg.evaluate(DURUM), pg.inner_text("#bugunBody .bgsimdi")]
    pg.click("#bildirim button"); pg.wait_for_function("() => !!document.querySelector('#bugunBody [data-ks-ac]')"); out["geri"] = pg.evaluate(DURUM)
    pg.wait_for_timeout(300); pg.click("#bugunBody [data-ks-ac]"); pg.wait_for_timeout(300)
    out["pencere"] = [pg.evaluate("[...document.querySelectorAll('[data-ks-crn]')].map(x => x.checked)"), pg.inner_text("#ksKaydet"), pg.evaluate("Math.min(...[...document.querySelectorAll('#detailBody label, #ksKaydet')].map(x => x.offsetHeight))")]
    pg.locator("#detailBody li", has_text="BLG 317E").locator("label").click(); out["say"] = pg.inner_text("#ksKaydet"); pg.click("#ksKaydet")
    out["aninda"] = pg.evaluate("document.querySelectorAll('#bugunBody .bgeksik').length")
    bekle(pg, "boş yer aranıyor"); out["kayit"] = [pg.evaluate(DURUM), pg.inner_text("#bugunBody .bgbolum:has(.bgeksik)"), pg.evaluate("document.documentElement.scrollWidth <= innerWidth"),
        pg.evaluate("Math.min(...[...document.querySelectorAll('.bgeksikdugme button')].map(x => x.offsetHeight))")]
    pg.wait_for_timeout(500); pg.close()
    pg = ac("2027-02-03T07:00"); out["ders"] = [pg.evaluate(DURUM), pg.inner_text("#bugunBody .bgbolum:has(.bgeksik)"), pg.inner_text("#bugunBody .bgisler") if pg.query_selector("#bugunBody .bgisler") else ""]
    pg.click("#bugunBody [data-ks-vazgec]"); bekle(pg, "çıkarıldı"); out["vazgec"] = pg.evaluate("document.querySelectorAll('.bgeksik').length"); pg.click("#bildirim button")
    pg.evaluate("() => { const s = candOf('BLG 317E').sections; s.forEach(x => { x.capacity = 30; x.free = 0; x.enrolled = 30; }); s[0].free = 4; s[0].enrolled = 26; renderBugun(); }")
    out["acildi"] = pg.inner_text("#bugunBody .bgeksik"); pg.click("#bugunBody [data-ks-aldim]"); bekle(pg, "eklendi")
    out["aldim"] = [pg.evaluate(DURUM), pg.evaluate("document.querySelectorAll('.bgeksik').length")]
    pg.click("#bildirim button"); pg.wait_for_function("() => eksikOku().length === 1"); pg.wait_for_timeout(500); pg.close()
    pg = ac("2027-02-13T10:00"); out["sonrasi"] = pg.evaluate("document.querySelectorAll('.bgeksik, [data-ks-ac]').length"); pg.close()
    pg = ac("2027-01-30T12:00"); pg.evaluate("() => { bugunDersleri().forEach(p => kayitKontrolAyarla(p.sec.crn, false)); }"); pg.wait_for_timeout(500); pg.close()
    pg = ac("2027-01-30T12:00", "en"); out["en"] = [pg.inner_text("#bugunBody .bgsimdi")]; pg.click("#bugunBody [data-ks-ac]"); pg.wait_for_timeout(300); out["en"].append(pg.inner_text("#detailBody"))
    pg.evaluate("eksikYaz([{course: 'BLG 317E', crn: '1'}])"); pg.keyboard.press("Escape"); pg.evaluate("renderBugun()"); out["en"].append(pg.inner_text("#bugunBody .bgbolum:has(.bgeksik)"))
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


def test_CANLI():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    o = v["o"]
    # Bugünkü kayıt saati geçince "Yaklaşanlar"dan çıkıyor; öbür sınıfların saati yerine gelmiyor.
    assert "Ders kaydınız bugün" in o["sabah"]
    assert "Ders kaydınız" not in o["aksam"] and ". sınıf" not in o["aksam"] and "herkese yeniden açık" in o["aksam"]
    # Soru kayıt günleri bitince: dersler başlamadan ilk satır, başladıktan sonra yapılacak iş.
    assert o["acikGun"] == 0
    assert "Hangi dersleri aldığınızı işaretleyin" in o["is"][0] and o["is"][1] == 0
    kutu, cip, denetim = o["soru"]
    assert "Hangi dersleri aldınız?" in kutu and "Hepsini aldım" in kutu and "Ekle-bırak ne zaman?" in cip and "Kayıt günüm" not in cip
    assert denetim == 0                                                     # "kontenjan dolu" artık değişiklik haberi değil
    hepsi = ["BLG 311E", "BLG 317E", "GEO 341E"]
    assert o["hepsi"][0] == [hepsi, [], 3] and "Yeni dönemin ilk dersi" in o["hepsi"][1] and o["geri"] == [hepsi, [], 0]
    assert o["pencere"][0] == [True] * 3 and o["pencere"][1] == "Hepsini aldım" and o["pencere"][2] >= 44 and o["say"] == "2 ders aldım"
    # Alınamayan ders programdan hemen çıkıyor, ekle-bırak bitene kadar yeri aranıyor.
    assert o["aninda"] == 1
    durum, bolum, sigar, dugme = o["kayit"]
    kalan = [["BLG 311E", "GEO 341E"], ["BLG 317E"], 2]
    assert durum == kalan and sigar and dugme >= 44
    for s in ("Alamadığınız dersler", "Ekle-bırak 1–12 Şubat.", "itibarıyla", "BLG 317E", "Aldım"):
        assert s in bolum, (s, bolum)
    assert o["ders"][0] == kalan and "Ekle-bırak 12 Şubat günü bitiyor." in o["ders"][1] and "Hangi dersleri" not in o["ders"][2]
    assert o["vazgec"] == 0 and "4 boş yer" in o["acildi"]
    assert o["aldim"] == [[hepsi, [], 3], 0] and o["sonrasi"] == 0
    en = " ".join(o["en"])
    for s in ("Which courses did you get?", "I missed some", "Untick the courses", "Courses you didn't get", "Add/drop: 1–12 February.", "No open section fits"):
        assert s in en, (s, en)
    assert not [x for x in en.split() if set(x) & set("ğşıİĞŞ")], en
