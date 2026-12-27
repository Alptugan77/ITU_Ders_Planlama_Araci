"""Faz 314 — kayıt gününün soruları soru kutusunda."""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz255_kayit_gunu import _CANLI as _KURULUM

KOK = Path(__file__).resolve().parents[1]

KAYIT_GUNU = {                       # 26 Ocak 2027 14:10; BLG 311E dolu, yedeği yok
    "BLG 311E dolu ne yapayım": ["BLG 311E şubeniz dolu", "açık şube yok", "bölüm artırabilir"],
    "BLG 317E dolarsa ne yapayım": ["40 boş yer", "Dolarsa"],
    "dersim doldu": ["1 şube dolu"],
    "kontenjan doldu ne yapmalıyım": ["1 şube dolu"],
    "kayıt saatimi kaçırdım": ["28–29 Ocak günlerinde herkese yeniden", "1–12 Şubat", "cezalı kayıt"],
    "kayda geç kaldım": ["28–29 Ocak"],
    "kaydolamadım": ["28–29 Ocak"],
    "derse giremedim": ["28–29 Ocak", "yer açılınca"],
    "alamadığım ders ne olacak": ["28–29 Ocak"],
    "kepler nedir": ["ders kayıt sistemi", "3 saniye", "Kepler'i aç ↗"],
    "kepler çok yavaş": ["3 saniye"],
    "hangi sırayla gireyim": ["1. GEO 341E: 13604", "2. BLG 317E: 22307", "Dolu, önce yenisini seçin: BLG 311E", "3 saniye"],
    "aynı saatte iki ders alabilir miyim": ["Hayır", "zaman çakışması", "madde 17"],
    "çakışan ders alabilir miyim": ["Hayır"],
    "en fazla kaç ders alabilirim": ["25 kredi", "Olağan:", "Hafif:"],
    "kontenjan artırılır mı": ["dersi açan bölüm", "yardım bilet"],
    "hocaya mail atsam alır mı": ["dersi açan bölüm"],
    "yedek crn": ["Derslerinizin yedekleri", "BLG 317E 22307"],
    "danışmanım onaylamadı": ["Onay gelene kadar", "madde 9"],
    "almak istediğim ders açılmadı": ["Dersin kodunu yazın"],
    "bu programdan daha hafif bir şey var mı": ["Hafif 1 öneri", "Göster: Hafif"],
    "harcı yatırmadım kayıt olabilir miyim": ["25 Ocak Pazartesi günü bitti", "cezalı kayıt"],
    "ekle bırak ne zaman": ["1–12 Şubat", "14:00–17:00"],
    "which CRN do I enter first": ["1. GEO 341E"],
    "can I register for two courses at the same time": ["Hayır"],
    "I missed my registration slot": ["28–29 Ocak"],
    "finallerim çakışıyor": ["final"],
}
KAYITTA_DEGIL = {                    # başka sorular kayıt cevabına düşmüyor
    "hangi dersi önce çalışayım": "Dolma riski", "kaç dersim var": "Sınır ders sayısına", "notlarımı alamadım": "herkese",
    "ortalamamı artırır mı": "bölüm artırır", "finallerim çakışıyor": "kaydolamazsınız",
}
INGILIZCE = {
    "my section is full": ["1 section in your timetable is full"], "what is kepler": ["registration system", "Open Kepler ↗"], "what if I miss my slot": ["28", "late renewal"],
    "can I take overlapping courses": ["No;", "time conflict"], "how many courses can I take": ["credits", "Normal:", "Light:"],
    "my advisor rejected my registration": ["isn't complete"], "can the quota be increased": ["raises the quota"],
}

_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
G = json.loads(sys.argv[1]); out, hata = {}, []
SOR = "l => l.map(q => { const c = asistanCevapla(q); return [q, c ? [c.bas, ...(c.satir || []).filter(Boolean), c.git ? c.git.ad : ''].join(' | ') : '']; })"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(dil="tr", an="2027-01-26T14:10:00+03:00"):
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(an))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300); return pg
    pg = ac(); out["tr"] = pg.evaluate(SOR, G["tr"]); out["cip"] = pg.evaluate("[...document.querySelectorAll('#bugunBody .sorucip')].map(x => x.innerText)")
    out["liste"] = pg.evaluate("() => { crnDialog(); return document.querySelector('#detail').innerText.includes('3 saniye'); }"); pg.keyboard.press("Escape")
    # GEO 341E dolar, öbür şubesinde yer var: çözüm cevabın içinden uygulanıyor.
    pg.evaluate("""() => { const p = picks().find(p => p.cand.course === 'GEO 341E'); p.sec.capacity = 30; p.sec.free = 0; p.sec.enrolled = 30;
      MODES.forEach(m => m.candidates.filter(c => c.course === 'GEO 341E').forEach(c => { c.sections = [p.sec, {...p.sec, crn: '99001', free: 7, enrolled: 23}]; }));
      window.__yaz = []; kayitProgramiYaz = async l => { window.__yaz.push(l.map(x => x.course + ' ' + x.crn).sort()); }; }""")
    pg.click("#bugunBody .sorucip >> nth=0"); pg.wait_for_selector("[data-as-is]")
    out["cozum"] = pg.inner_text(".asistan"); pg.click("[data-as-is]"); pg.wait_for_function("() => window.__yaz.length && /kaydedildi/.test(document.querySelector('.asistan').innerText)")
    out["yazilan"] = pg.evaluate("window.__yaz")
    pg = ac("en"); out["en"] = pg.evaluate(SOR, G["en"])
    pg = ac(an="2027-01-28T11:00:00+03:00"); out["acik"] = pg.evaluate(SOR, ["kayıt saatimi kaçırdım"])
    pg = ac(an="2027-02-03T11:00:00+03:00"); out["eb"] = pg.evaluate(SOR, ["kayıt saatimi kaçırdım", "derse giremedim"])
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


@pytest.fixture(scope="module")
def o():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI, json.dumps({"tr": [*KAYIT_GUNU, *KAYITTA_DEGIL], "en": [*INGILIZCE]})],
                       capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    return v["o"]


def test_CANLI_kayit_gunu(o):
    tr = dict(o["tr"])
    eksik = {q: tr[q] for q, beklenen in KAYIT_GUNU.items() if not all(x in tr[q] for x in beklenen)}
    assert not eksik, eksik
    karisan = {q: tr[q] for q, x in KAYITTA_DEGIL.items() if x in tr[q]}
    assert not karisan, karisan


def test_CANLI_ingilizce(o):
    en = dict(o["en"])
    eksik = {q: en[q] for q, beklenen in INGILIZCE.items() if not all(x in en[q] for x in beklenen)}
    assert not eksik, eksik


def test_CANLI_cozum_cevaptan_uygulaniyor(o):
    assert o["cip"] == ["Şubem dolarsa ne yapayım?", "CRN'leri hangi sırayla gireyim?", "Kayıt saatimi kaçırırsam?"]
    assert "GEO 341E 13604 → 99001" in o["cozum"] and "Programı böyle değiştir" in o["cozum"], o["cozum"]
    assert len(o["yazilan"]) == 1 and "GEO 341E 99001" in o["yazilan"][0], o["yazilan"]
    assert o["liste"]


def test_CANLI_gune_gore(o):
    assert "şu an herkese açık" in o["acik"][0][1], o["acik"]
    eb = dict(o["eb"])
    assert eb["kayıt saatimi kaçırdım"].startswith("Ekle-bırak: 1–12 Şubat"), eb
