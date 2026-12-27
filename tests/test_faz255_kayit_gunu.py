"""Faz 255 — kayıt günü Bugün'de.

26 Ocak 13:50'de site haftalık programla açılıyordu, Bugün "Bugün dersiniz
yok" ve "gelecek dönemin derslerini belirleyin" diyordu; program kaydedilmişti
ve kayıt on dakika sonra açılıyordu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
CSS = (KOK / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")


def _govde(ad):
    i = JS.index(f"function {ad}(")
    return JS[i:JS.index("\n}\n", i)]


def test_yapi():
    assert "kayitKutuHTML(gundem, liste)" in _govde("renderBugun") and "kayitListeHTML(liste)" in _govde("renderBugun")
    # CRN işareti kayıt günü listesiyle ortak; sıra da oradan.
    assert "kayitKontrolAl(p.sec.crn)" in _govde("kayitListeHTML") and "keplerYedekZinciri(liste, null)" in _govde("kayitListeHTML")
    assert "renderBugun()" in _govde("crnDialog")
    assert "donemIsleri(an)" in _govde("bugunIsleri")
    # Yeni dönem kartı yalnız haftalık programda; notlar kendi penceresinde (Faz 301).
    assert 'html:not([data-gorunum="schedSection"]) .yenidonem{display:none}' in CSS
    assert 'id="ydNotlar">Notları gir</button>' in _govde("renderYeniDonem") and "<select" not in _govde("renderYeniDonem")


def test_ceviriler():
    for s in ("Şu an açık", "Herkese açık kayıt", "Girilecek CRN'ler", "Yedeklere bak", "Kontenjanı yenile", "Notları gir"):
        assert s in ceviri.TAM, s


_CANLI = r'''
import sys, json, tempfile, threading, datetime as dt
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="kayit-")))
from itucap import db, student as ST, config, declared, server
u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
def kaydet(term, dersler): ST.save_picks(u, sid, term, [(k, crn[k]) for k in dersler])
kaydet("202710", ["GEO 321E", "BLG 223E"]); kaydet("202720", ["GEO 341E", "BLG 317E", "BLG 311E"])
u.close(); con.close()
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
server.can_refresh = lambda: False          # statik site gibi
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
from playwright.sync_api import sync_playwright
PENCERE = """([g, s, sinif]) => { const [y, a, d] = g.split('-').map(Number), [sa, dk] = s.split(':').map(Number);
  const eski = DATA.sinif; DATA.sinif = sinif ? {no: sinif, kredi: null, esik: [30, 60, 95], kayitNeden: ""} : null;   // Faz 258
  const k = kayitPenceresi({tarih: new Date(y, a - 1, d), dk: sa * 60 + dk}); DATA.sinif = eski;
  return k && [k.iso, k.saat, k.gun, k.acik, k.kalan]; }"""
ANLAR = {"dort_gun": ("2027-01-22", "09:00", 3), "uc_gun": ("2027-01-23", "09:00", 3), "once": ("2027-01-26", "13:50", 3),
         "acik": ("2027-01-26", "14:30", 3), "gecti": ("2027-01-26", "17:00", 3), "dorduncu": ("2027-01-26", "09:00", 4),
         "ikinci": ("2027-01-26", "09:00", 2), "birinci": ("2027-01-27", "15:00", 1), "sinifsiz": ("2027-01-26", "09:00", 0),
         "genel": ("2027-01-29", "23:00", 3), "bitti": ("2027-01-30", "09:00", 3), "ders": ("2027-02-01", "09:00", 3)}
CEVAP = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].join(' | ') : ''; }"
out, hata = {}, []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(an, dil="tr"):
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(an + ":00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(400)
        return pg
    pg = ac("2027-01-28T09:00", "en")          # işaretlerden önce: işaret sunucuda da saklanıyor
    out["en"] = pg.inner_text("#bugunBody")
    pg = ac("2027-01-26T09:50")          # Faz 258: örnek öğrenci ÇAP'lı, 4. sınıf saatinde (10:00)
    out["pencere"] = {k: pg.evaluate(PENCERE, list(v)) for k, v in ANLAR.items()}
    out["acilis"] = [pg.evaluate("GORUNUM"), pg.inner_text("#bugunBody"), pg.evaluate("document.querySelector('#yeniDonem').offsetHeight + document.querySelector('#kayitDenetim').offsetHeight"),
                     pg.evaluate("document.querySelector('header').hasAttribute('data-veriacik')"), pg.evaluate("document.documentElement.scrollWidth <= innerWidth"),
                     pg.evaluate("Math.min(...[...document.querySelectorAll('.bgkayit button')].map(x => x.offsetHeight))")]
    out["sor"] = {q: pg.evaluate(CEVAP, q) for q in ("ders kaydı nasıl yapılır", "boş kontenjan var mı", "kontenjan dolarsa ne yapayım",
                  "BLG 317E yerine ne alabilirim", "kayıt günüm ne zaman", "how do I register", "kontenjanlar ne zaman açıklanacak")}
    pg.click("#bugunBody .bgisler button:has-text('Notları gir')"); pg.click("#dnTranskript"); pg.wait_for_timeout(500)
    out["pdf"] = pg.evaluate("document.activeElement.id"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # İşaret iki yerde ortak: listede işaretle, Bugün'de görünsün.
    pg.click("#bugunBody .bgkayitdugme [data-bg-crn]"); pg.wait_for_timeout(300)
    pg.click("#detailBody [data-kg-onay] >> nth=0"); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    out["ortak"] = pg.evaluate("document.querySelectorAll('#bugunBody [data-bg-girildi]:checked').length")
    odak = []
    for _ in range(2):
        pg.locator("#bugunBody [data-bg-girildi]:not(:checked)").first.click(); pg.wait_for_timeout(100)
        odak.append(pg.evaluate("document.activeElement.dataset.bgGirildi ? 'kutu' : document.activeElement.tagName"))
    out["bitti"] = [odak, pg.inner_text("#bugunBody .bgsimdi")]
    pg = ac("2027-02-01T09:00")
    out["ders"] = [pg.evaluate("GORUNUM"), pg.inner_text("#bugunBody .bgsimdi"), pg.evaluate(CEVAP, "dersler ne zaman başlıyor"), pg.evaluate(CEVAP, "bahar dönemi ne zaman bitiyor")]
    out["denetim"] = [pg.evaluate("DATA.savedCheck.main.map(x => x.tur)"), pg.evaluate("kayitSorunlari().length")]
    pg = ac("2027-02-12T09:00")
    out["ekle"] = [pg.inner_text("#bugunBody .bgisler li >> nth=0"), pg.inner_text("#bugunBody .bgyak li >> nth=0"),
                   {q: pg.evaluate(CEVAP, q) for q in ("ekle bırak ne zaman bitiyor", "ders ekleyebilir miyim", "GEO 341E bırakabilir miyim", "kaç hafta kaldı", "mezuniyete kaç hafta kaldı")},
                   pg.evaluate("""() => ['2027-02-04', '2027-02-13', '2027-02-17', '2027-03-01', '2026-12-24'].map(g => {
                     const [y, a, d] = g.split('-').map(Number); return birakmaSuresi({tarih: new Date(y, a - 1, d), dk: 600}); })""")]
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
    genel = ["2027-01-28", "", 2, False, None]
    ogle = "14:00–17:00"
    assert o["pencere"] == {
        "dort_gun": None, "uc_gun": ["2027-01-26", ogle, 3, False, None], "once": ["2027-01-26", ogle, 0, False, 10],
        "acik": ["2027-01-26", ogle, 0, True, -30], "gecti": genel, "dorduncu": ["2027-01-26", "10:00–13:00", 0, False, 60],
        "ikinci": ["2027-01-27", "10:00–13:00", 1, False, None], "birinci": ["2027-01-27", "14:00'ten itibaren", 0, True, -60],
        "sinifsiz": ["2027-01-26", "", 0, True, -540], "genel": ["2027-01-28", "", -1, True, None], "bitti": None, "ders": None}
    gor, metin, ustteki, panel, sigar, dugme = o["acilis"]
    assert gor == "bugunSection" and ustteki == 0 and not panel and sigar and dugme >= 44
    for s in ("10 dk sonra", "Ders kaydınız", "10:00–13:00", "3 ders, 9 kredi", "1 şube dolu", "Kontenjanı yenile", "Girilecek CRN'ler", "dolu",
              "25 boş yer", "2 dersin notu girilmedi", "6. döneme geç"):
        assert s in metin, (s, metin)
    assert "Kayıt yaklaşıyor" not in metin and "Bugün dersiniz yok" not in metin
    s = o["sor"]
    assert "Kepler" in s["ders kaydı nasıl yapılır"] and "Kepler" in s["how do I register"]
    assert "dolu" in s["boş kontenjan var mı"] and "25 boş yer" in s["boş kontenjan var mı"]
    assert "1 şube dolu" in s["kontenjan dolarsa ne yapayım"] and "BLG 311E" in s["kontenjan dolarsa ne yapayım"]
    assert "BLG 317E yerine" in s["BLG 317E yerine ne alabilirim"] and "10:00–13:00" in s["kayıt günüm ne zaman"]
    assert "boş yer" not in s["kontenjanlar ne zaman açıklanacak"]          # özel soru genel kurala düşmüyor
    assert o["pdf"] == "trPdfBtn" and o["ortak"] == 1
    assert o["bitti"][0] == ["kutu", "H2"] and "GEO 341E" in o["bitti"][1] and "Ders kaydınız" not in o["bitti"][1]
    gor, bas, basladi, bitis = o["ders"]
    assert gor == "bugunSection" and "GEO 341E" in bas and "1 Şubat" in basladi and "başladı" in basladi and "30 Nisan" in bitis
    # Dersler başlayınca kendi şubenizin dolu olması uyarı değil.
    assert o["denetim"] == [["dolu"], 0]
    isi, yak, sor, sure = o["ekle"]
    assert "Ekle-bırak bugün bitiyor" in isi and "12" in yak and "bugün son gün" in yak
    assert "bugün son gün" in sor["ekle bırak ne zaman bitiyor"] and "bugün son gün" in sor["ders ekleyebilir miyim"]
    assert "bugün son gün" in sor["GEO 341E bırakabilir miyim"] and "11 hafta" in sor["kaç hafta kaldı"]
    assert "Derslerin bitmesine" not in sor["mezuniyete kaç hafta kaldı"]
    assert sure == ["Ekle-bırak 12 Şubat Cuma günü bitiyor.", "Dersten çekilme: 15–19 Şubat.", "Dersten çekilme 19 Şubat Cuma günü bitiyor.",
                    "Bu dönemin ekle-bırak ve dersten çekilme tarihleri geçti.",
                    "Bu dönemin ekle-bırak ve dersten çekilme tarihleri geçti."]      # Faz 258: güz 2026 tarihleri de takvimde
    for s in ("Open now", "Registration open to everyone", "CRNs to enter", "25 free seats", "2 courses have no grade yet", "Refresh seats"):
        assert s in o["en"], (s, o["en"])
    for tr in ("ders,", "kredi", "dolu", "boş yer", "girilmedi", "yarıyıl", "Kopyala"):
        assert tr not in o["en"], (tr, o["en"])
