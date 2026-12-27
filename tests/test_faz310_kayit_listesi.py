"""Faz 310 — kayıt günü listesi: girilecek sırayla CRN'ler, yedekler satırında."""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz255_kayit_gunu import _CANLI as _KURULUM

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]


def test_yapi():
    js = UI.uygulama_js()
    i = js.index("function crnDialog("); g = js[i:js.index("\n}\n", i)]
    assert g.count("list.map(") == 2                      # satırlar ve izleme ayarı; CRN'ler bir kez
    assert g.index("dolanKutuHTML(list)") < g.index('id="kgListe"') < g.index("kayitKontrol()") < g.index("kayitTakvimiHTML()")
    k = js[js.index("const kopyalaMetin = "):][:900]
    assert ".then(done).catch(eskiYol)" in k               # izin yoksa "kopyalandı" denmiyor


_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
out, hata = {}, []
KAYIT = "() => DATA.savedPicks.picks.map(p => p.course + ' ' + p.crn).sort()"
# BLG 311E'ye biri sığan, biri BLG 317E'nin saatinde, biri dolu üç şube; aynı saatte girilmiş dersi çıkaran önerilmez.
KUR = """() => { const p = picks().find(p => p.cand.course === 'BLG 311E'), q = picks().find(p => p.cand.course === 'BLG 317E'), g = picks().find(p => p.cand.course === 'GEO 341E');
  p.sec.capacity = 30; p.sec.free = 6; p.sec.enrolled = 24;
  const s = (crn, free, m) => ({...p.sec, crn, free, enrolled: 30 - free, meetings: m});
  MODES.forEach(m => m.candidates.filter(c => c.course === 'BLG 311E').forEach(c => { c.sections = [p.sec, s('99001', 5, [{day: 6, start: 510, end: 600}]), s('99002', 9, q.sec.meetings),
    s('99003', 0, [{day: 6, start: 700, end: 800}]), s('99004', 9, g.sec.meetings)]; })); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(w, dil="tr"):
        c = b.new_context(viewport={"width": w, "height": 844}, is_mobile=w < 700, has_touch=w < 700, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat("2027-01-26T09:50:00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300); return pg
    for w in (390, 320):
        pg = ac(w); pg.evaluate(KUR); pg.evaluate("kayitKontrolAyarla(picks().find(p => p.cand.course === 'GEO 341E').sec.crn, true)")
        pg.evaluate("crnDialog()"); pg.wait_for_timeout(200)
        out[f"olcu{w}"] = pg.evaluate("""() => { const d = $('#detail'), r = [...document.querySelectorAll('.kgsatir')];
          return [d.scrollWidth - d.clientWidth, Math.max(...r.map(x => x.offsetHeight)), Math.min(...[...document.querySelectorAll('.kgsatir button')].filter(x => x.offsetHeight).map(x => x.offsetHeight)),
            document.activeElement.tagName, r.every(x => [...x.querySelectorAll('.kgsol b')].every(y => y.getClientRects().length === 1))]; }""")
    pg.keyboard.press("Escape")
    pg = ac(390); pg.evaluate(KUR); pg.evaluate("crnDialog()"); pg.wait_for_timeout(200)
    out["ust"] = pg.inner_text("#detail .eyebrow"); out["ilerleme"] = pg.inner_text("#kgIlerleme")
    pg.click("[data-kg-yedekac='BLG 311E']")
    out["yedek"] = [pg.inner_text("[data-kg-yedekkutu='BLG 311E']"), pg.get_attribute("[data-kg-yedekac='BLG 311E']", "aria-expanded")]
    pg.evaluate("kayitListesiTazele()"); out["acikKaldi"] = [pg.is_visible("[data-kg-yedekkutu='BLG 311E']"), pg.evaluate("document.activeElement.dataset.kgYedekac")]
    out["kapali"] = pg.evaluate("[...document.querySelectorAll('#detail details.kgek')].map(x => [x.querySelector('summary').textContent, x.open])")
    # Çakışan şubeye geçiş: BLG 317E çıkar, kayda geçer (99002 katalogda yok; yalnız çıkan ders ve kalanlar denetleniyor).
    out["once"] = pg.evaluate(KAYIT)
    pg.evaluate("() => { window.__yaz = []; const eski = kayitProgramiYaz; kayitProgramiYaz = (l, m) => { window.__yaz.push([l.map(x => x.course + ' ' + x.crn).sort(), m]); }; }")
    pg.click("[data-kg-gec='BLG 311E'][data-crn='99002']"); pg.click("[data-kg-gec='BLG 311E'][data-crn='99001']")
    out["gec"] = pg.evaluate("window.__yaz")
    pg = ac(390, "en"); pg.evaluate(KUR); pg.evaluate("crnDialog()"); pg.click("[data-kg-yedekac='BLG 311E']"); pg.wait_for_timeout(300); out["en"] = pg.inner_text("#detail")
    out["pano"] = pg.evaluate("""async () => { Object.defineProperty(navigator, 'clipboard', {value: {writeText: () => Promise.reject(new Error('izin yok'))}, configurable: true});
      let komut = ''; document.execCommand = k => { komut = k + ':' + document.activeElement.value; return true; }; document.querySelector('#kgOncelikKopyala').click();
      await new Promise(r => setTimeout(r, 50)); return komut; }""")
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
    for w in (390, 320):
        tasma, boy, dugme, odak, tek = o[f"olcu{w}"]
        assert tasma <= 0 and boy <= (90 if w == 390 else 130) and dugme >= 44 and odak == "H2" and tek, (w, o[f"olcu{w}"])
    assert o["ust"].startswith("Kayıt günü · 10 dk sonra · 10:00") and o["ilerleme"] == "1 / 3 girildi"
    metin, acik = o["yedek"]
    assert metin.index("99001") < metin.index("99002") and "çıkarılır: BLG 317E" in metin and "Buna geç" in metin
    assert "99003" not in metin and "99004" not in metin and "2 şube daha var (1 tanesi dolu)." in metin and acik == "true"
    assert o["acikKaldi"] == [True, "BLG 311E"]
    assert [x[1] for x in o["kapali"][:2]] == [False, False] and o["kapali"][0][0] == "Kayıt öncesi kontrol"
    (cakisan, mesaj), (uygun, _) = o["gec"]
    assert len(o["once"]) == 3 and [x for x in cakisan if x.startswith("BLG 317E")] == [] and "BLG 311E 99002" in cakisan and "99002" in mesaj
    assert len(uygun) == 3 and "BLG 311E 99001" in uygun
    for s in ("Registration-day list", "1 / 3 entered", "Backups (", "Switch", "removes: BLG 317E", "2 more sections (1 full).", "Copy all CRNs", "Registration dates"):
        assert s in o["en"], (s, o["en"])
    assert o["pano"].startswith("copy:") and len(o["pano"].split(":")[1].split()) == 3
