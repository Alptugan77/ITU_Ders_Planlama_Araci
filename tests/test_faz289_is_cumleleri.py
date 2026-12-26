"""Faz 289 — soru kutusuna yazılan iş yapılıyor.

Ölçüm (26.12.2026): "8 ocak 14:00 BLG 223E quiz ekle", "bugün derse gitmedim",
"vizeden 75 aldım" gibi 20 cümlenin hiçbiri yapılmıyordu (9 cevapsız, 11 yanlış
anlaşılan). Kural: önce ne yapılacağı yazılıyor, öğrenci onaylamadan kayıt yok,
sonra geri alınabiliyor.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

ROOT = Path(__file__).resolve().parents[1]
PARCA = (ROOT / "src/itucap/arayuz/js/10o-is-cumleleri.js").read_text(encoding="utf-8")

# Programı kayıtlı öğrenci, 24.12.2026 Perşembe 19:00. Cümle → cevapta geçenler.
ISLER = {
    # takvime ekleme
    "8 ocak saat 14 BLG 223E quiz ekle": ["Takvime eklensin mi: BLG 223E Quiz", "8 Ocak Cuma, 14:00"],
    "yarın 17:00 GEO 315E ödev teslimi": ["GEO 315E Ödev teslimi", "25 Aralık Cuma, 17:00"],
    "pazartesi BLG 222E ödevi var": ["BLG 222E Ödev", "28 Aralık Pazartesi"],
    "mat vizesi 12 ocakta saat 10": ["Mat vizesi", "12 Ocak Salı, 10:00"],
    "haftaya salı 10:30 GEO 315E sunumu var": ["GEO 315E Sunum", "29 Aralık Salı, 10:30"],
    "önümüzdeki perşembe BLG 222E lab sınavı": ["BLG 222E Lab sınavı", "31 Aralık Perşembe"],
    "12.01.2027 14:00 mat 271 quiz 2": ["MAT 271 Quiz 2", "12 Ocak Salı, 14:00"],
    "12/1 blg 222 lab raporu": ["BLG 222E Lab raporu", "12 Ocak Salı"],
    "ayın 28'inde danışmanla görüşmem var": ["Danışmanla görüşme", "28 Aralık Pazartesi"],
    "3 gün sonra blg223 ödev 4 son teslim": ["BLG 223E Ödev 4 son teslim", "27 Aralık Pazar"],
    "yarın sabah 9'da doktora gitmem lazım hatırlat": ["Doktora git", "25 Aralık Cuma, 09:00"],
    "bana cuma günü kitap iadesini hatırlat": ["Kitap iadesi", "25 Aralık Cuma"],
    "31.12 saat 17:00 burs belgesi son gün hatırlat": ["Burs belgesi son gün", "31 Aralık Perşembe, 17:00"],
    "çarşamba 13.30'da BLG 252E kısa sınav var": ["BLG 252E Kısa sınav", "30 Aralık Çarşamba, 13:30"],
    "14 ocak perşembe blg252 projesi son gün": ["BLG 252E Projesi son gün", "14 Ocak Perşembe"],
    "BLG 242E 2. quiz 5 ocak saat 9 buçukta": ["BLG 242E Quiz 2", "5 Ocak Salı, 09:30"],
    "29 aralık 11:30-13:00 BLG 242E vize": ["BLG 242E Vize", "11:30–13:00"],
    "12 ocak BLG 223E ödev 2 teslim %20": ["BLG 223E Ödev 2 teslim", "Ağırlık: %20"],
    "8 ocak 2027 BLG 223E quiz": ["BLG 223E Quiz", "8 Ocak Cuma"],
    "yarın toplantı": ["Toplantı", "25 Aralık Cuma"],
    "10 ocak 13:00-15:00 meşgulüm": ["10 Ocak Pazar, 13:00", "13:00–15:00"],
    # gün yoksa soruluyor, geçmiş gün eklenmiyor
    "hatırlat: kütüphane kitabını iade et": ["Hangi gün", "Kütüphane kitabını iade et", "yarın hatırlat: kütüphane"],
    "31 şubat quiz ekle": ["Hangi gün"],
    "dün quiz ekle": ["Bu gün geçti: 23 Aralık Çarşamba"],
    # her hafta: meşgul saat penceresi
    "her salı 18-20 basketbol antrenmanım var": ["Her Salı 18:00–20:00", "Saatleri kontrol et ve kaydet"],
    "cuma öğleden sonra çalışıyorum": ["Her Cuma 13:00–18:00", "Yalnız 25 Aralık Cuma"],
    # yoklama
    "bugün derse gitmedim": ["“gelmedim”|\"gelmedim\"", "BLG 252E, 24 Aralık Perşembe 08:30", "GEO 321E"],
    "bu sabahki derse giremedim": ["BLG 252E, 24 Aralık Perşembe 08:30", "!GEO 321E"],
    "dün BLG 223E'ye gelmedim": ["BLG 223E, 23 Aralık Çarşamba 11:30"],
    "BLG 223E'ye gitmedim": ["BLG 223E, 23 Aralık Çarşamba 11:30"],
    "geçen pazartesi blg 222e ye gitmedim": ["BLG 222E, 21 Aralık Pazartesi 15:30"],
    "bugün bütün derslere girdim": ["\"geldim\"", "GEO 321E"],
    "bu hafta hiçbir derse gidemedim": ["21 Aralık Pazartesi", "24 Aralık Perşembe"],
    "salı günkü blg 222yi ektim": ["22 Aralık Salı için BLG 222E dersi yok", "21 Aralık Pazartesi"],
    # puan
    "BLG 223E vizeden 75 aldım": ["Puan kaydedilsin mi: BLG 223E Vize, 75"],
    "blg 223e quiz 1 den 8 aldım": ["BLG 223E Quiz 1, 8"],
    "blg 223e ödev 100 üzerinden 85": ["BLG 223E Ödev / Proje, 85"],
    "vize sonucum açıklandı blg 223e 64": ["BLG 223E Vize, 64"],
    "vizeden 75 aldım": ["Hangi ders?", "BLG 223E vizeden 75 aldım"],
    "BLG 223E'den 75 aldım": ["Bu puan hangisinden?", "BLG 223E Vize 75"],
    "BLG 999 vizeden 50 aldım": ["BLG 999 ders listenizde yok"],
    # harf notu
    "GEO 315E'den AA aldım": ["Harf notu kaydedilsin mi: GEO 315E, AA"],
    "geo 315e final notum BA geldi": ["GEO 315E, BA"],
    "GEO 331E BA+": ["GEO 331E, BA+"],
    "BLG 222E'den kaldım": ["BLG 222E, FF"],
    # takvimde yoksa uydurulmuyor
    "fizik ödevini bitirdim": ["uyan açık bir kayıt yok"],
    "quiz 3 ocağa alındı": ["uyan açık bir kayıt yok", "Yeni kayıt olarak ekle"],
    # nasıl yapılır
    "takvime nasıl sınav eklerim": ["takvime ben eklerim", "8 ocak 14:00"],
    "devamsızlık nasıl işaretlenir": ["yoklamaya ben işlerim"],
}
ENGLISH = {
    "add quiz for BLG 223E on january 11 at 14:00": ["Add to your calendar: BLG 223E Quiz?", "Monday, 11 January, 14:00"],
    "remind me friday to email my advisor": ["Email my advisor", "Friday, 25 December"],
    "homework for GEO 315E due next monday 23:59": ["GEO 315E Homework", "Monday, 28 December, 23:59"],
    "BLG 223E quiz on 01/08 at 2pm": ["Friday, 8 January, 14:00"],
    "add dentist appointment december 30 4:30 pm": ["Dentist appointment", "30 December, 16:30"],
    "i didn't go to class on wednesday": ["Mark as \"absent\"?", "BLG 223E, Wednesday, 23 December 11:30"],
    "BLG 222E class was cancelled on monday": ["class not held", "Monday, 21 December"],
    "i got 75 on the BLG 223E midterm": ["Save this score: BLG 223E Midterm, 75?"],
    "i got AA in GEO 315E": ["Save this grade: GEO 315E, AA?"],
    "my shift is every saturday 10 to 18": ["Keep Saturdays 10:00–18:00 free of classes?"],
}
# Soru ya da arama: iş sayılmıyor (cevabı başka tabloda ya da yok).
IS_DEGIL = ["yarın sınavım var mı", "vizeden 40 aldım finalden kaç almam lazım", "BLG 223E vizeden 50 alırsam geçer miyim",
            "bugün derse gitmesem olur mu", "yarın derse gitmeyeceğim", "kaç derse gitmedim", "ödev ne zaman", "BLG 223E ekle",
            "programıma mat 210 ekle", "ders ekle bırak ne zaman", "mazeret sınavı 15 ocakta mı", "12 ocak", "8 ocak 14:00", "BLG 223E vize",
            "vizeyi kaçırdım", "google takvime nasıl eklerim", "apple takvime ekle", "if i get 50 on the final do i pass", "can i skip class today",
            "add drop ends when", "how many classes did i miss", "verilerimi sil", "notlarımı sil", "delete my data", "4 ocak final var"]

_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
SOR = """Q => Q.map(q => { const c = isCevabi(q) || isCevabi(q, SIMDI(), true); return c ? [c.bas, ...(c.satir || []).filter(Boolean),
  ...(c.secim || []).flatMap(x => [x.ad, x.soru || '']), c.is ? c.is.ad : '', c.git ? c.git.ad : ''].join(' | ') : ''; })"""
soru, r = json.load(sys.stdin), {"hata": [], "istek": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    kok, srv = vitrin.ac(kayitli=True)
    pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
    pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time("2026-12-24T19:00:00+03:00")
    pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
    once = pg.evaluate("JSON.stringify(localStorage)")
    r["isler"] = pg.evaluate(SOR, soru["isler"])
    r["degil"] = pg.evaluate("Q => Q.map(q => { const c = isCevabi(q); return c ? c.bas : ''; })", soru["degil"])
    r["oneri"] = pg.evaluate("[...isOnerileri(SIMDI(), bugunDersleri()), ...isOnerileri(SIMDI(), [])].map(o => o.map(s => !!(isCevabi(s) || {}).is))")
    r["dokunmadi"] = once == pg.evaluate("JSON.stringify(localStorage)")

    # — kutudan: yaz, Enter, geri al —
    pg.on("request", lambda q: r["istek"].append(q.url.split("?")[0].split("/", 3)[3]))
    pg.evaluate("hizliAraDialog()")
    TK = "kisiselTarihler().map(k => [k.course, k.title, k.date, k.time, k.kind, k.done].join('/'))"
    def yap(s, bekle="Geri al"):
        pg.fill("#paletAra", s); pg.wait_for_selector("[data-as-is]"); pg.press("#paletAra", "Enter")
        pg.wait_for_selector("[data-as-geri]"); return pg.inner_text("#paletCevap")
    def geri():
        pg.click("[data-as-geri]"); pg.wait_for_function("() => !document.querySelector('[data-as-geri]')"); return pg.inner_text("#paletCevap")
    r["ekle"] = [yap("8 ocak 14:00 BLG 223E quiz ekle"), pg.evaluate(TK), pg.input_value("#paletAra"), pg.evaluate("document.activeElement.id")]
    pg.fill("#paletAra", "8 ocak BLG 223E quiz ekle"); r["yinele"] = [pg.inner_text("#paletCevap"), pg.query_selector("[data-as-is]") is None]
    r["tasi"] = [yap("BLG 223E quizi 11 ocak 15:00'e ertelendi"), pg.evaluate(TK), geri(), pg.evaluate(TK)]
    r["bitti"] = [yap("blg 223 quizini bitirdim"), pg.evaluate(TK), geri(), pg.evaluate(TK)]
    r["sil"] = [yap("quizi sil"), pg.evaluate(TK), geri(), pg.evaluate(TK)]
    DV = "JSON.parse(localStorage.getItem('itucap.devam') || '{}')[DATA.term]['BLG 252E'].d"
    r["yoklama"] = [yap("bugün derse gitmedim"), pg.evaluate(DV), geri(), pg.evaluate(DV)]
    DP = "(donemPuanVerisi()['BLG 223E'] || {bilesenler: []}).bilesenler.map(b => [b.ad, b.puan])"
    pg.fill("#paletAra", "vizeden 75 aldım"); pg.click("[data-as-secim='0']")        # hangi ders?
    r["secim"] = pg.input_value("#paletAra")
    pg.press("#paletAra", "Enter"); pg.wait_for_selector("[data-as-geri]")
    r["puan"] = [pg.inner_text("#paletCevap"), pg.evaluate(DP), geri(), pg.evaluate(DP)]
    r["yerelIstek"] = list(r["istek"])
    NT = "[DATA.gpa.value.toFixed(2), (SETUP.transcript.find(t => t.course === 'GEO 315E') || {}).grade || '']"
    n0 = pg.evaluate(NT)
    r["harf"] = [n0, yap("GEO 315E'den AA aldım"), pg.evaluate(NT), geri(), pg.evaluate(NT)]
    pg.fill("#paletAra", "<img src=x onerror=window.kotu=1> yarın hatırlat"); pg.press("#paletAra", "Enter"); pg.wait_for_selector("[data-as-geri]")
    r["kotu"] = pg.evaluate("window.kotu || 0")
    r["genis"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    # her hafta: meşgul saat penceresi dolu açılıyor
    pg.fill("#paletAra", "her salı 18-20 basketbol antrenmanım var"); pg.click("#paletCevap [data-as-git]"); pg.wait_for_selector("#fBas")
    r["mesgul"] = [pg.input_value("#fBas"), pg.input_value("#fBit"), pg.input_value("#fAd"), pg.inner_text("#fGun [aria-pressed=true]")]
    pg.keyboard.press("Escape")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(200)
    r["en"] = pg.evaluate(SOR, soru["en"])
    r["enHepsi"] = pg.evaluate("Q => Q.map(q => { const c = isCevabi(q); return c ? [c.bas, ...(c.satir || []), c.is ? c.is.ad : '', c.git ? c.git.ad : ''].join(' | ') : ''; })", soru["en"])
    srv.shutdown()
    # programı kayıtlı olmayan: takvim çalışıyor, yoklama program istiyor
    kok, srv = vitrin.ac()
    pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
    pg.clock.set_fixed_time("2026-12-24T19:00:00+03:00")
    pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
    r["kayitsiz"] = pg.evaluate(SOR, ["8 ocak 14:00 BLG 223E quiz ekle", "bugün derse gitmedim"])
    srv.shutdown(); b.close()
print(json.dumps(r, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300,
                         input=json.dumps({"isler": list(ISLER), "en": list(ENGLISH), "degil": IS_DEGIL}))
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def _uyuyor(parca: str, cevap: str) -> bool:
    return parca[1:] not in cevap if parca.startswith("!") else any(p in cevap for p in parca.split("|"))


@pytest.mark.parametrize("ad, tablo", [("isler", ISLER), ("en", ENGLISH)])
def test_CANLI_cumleler_anlasiliyor(r, ad, tablo):
    eksik = [(q, p, c) for (q, parca), c in zip(tablo.items(), r[ad], strict=True) for p in parca if not _uyuyor(p, c)]
    assert not eksik, eksik
    assert not [c for c in r[ad] if re.search(r"undefined|NaN|null|\[object|Invalid", c)]
    assert r["hata"] == []


def test_CANLI_SORULAR_is_sayilmiyor(r):
    assert [(q, c) for q, c in zip(IS_DEGIL, r["degil"], strict=True) if c] == []


def test_CANLI_onaylamadan_KAYIT_YOK(r):
    assert r["dokunmadi"]


def test_CANLI_takvime_ekleme_tasima_silme_ve_GERI_ALMA(r):
    asil = ["BLG 223E/Quiz/2027-01-08/14:00/quiz/false"]
    assert "Takvime eklendi" in r["ekle"][0] and r["ekle"][1] == asil
    assert r["ekle"][2] == "" and r["ekle"][3] == "paletAra"            # sıradaki cümle hemen yazılabiliyor
    assert "Zaten takviminizde" in r["yinele"][0] and r["yinele"][1]
    assert r["tasi"][1] == ["BLG 223E/Quiz/2027-01-11/15:00/quiz/false"] and "Geri alındı" in r["tasi"][2] and r["tasi"][3] == asil
    assert r["bitti"][1] == [asil[0].replace("false", "true")] and r["bitti"][3] == asil
    assert r["sil"][1] == [] and r["sil"][3] == asil


def test_CANLI_yoklama_puan_ve_harf_notu(r):
    assert "BLG 252E: kalan hak 2" in r["yoklama"][0] and r["yoklama"][1] == {"2026-12-24#0": "y"} and r["yoklama"][3] == {}
    assert r["secim"] == "BLG 223E vizeden 75 aldım"
    assert "Ağırlıklar örnek" in r["puan"][0] and ["Vize", 75] in r["puan"][1] and r["puan"][3] == []
    once, metin, sonra, _, geri = r["harf"]
    assert f"GNO: {once[0]} → {sonra[0]}" in metin and sonra[1] == "AA" and geri == once


def test_CANLI_meşgul_saat_penceresi_dolu(r):
    assert r["mesgul"][:2] == ["18:00", "20:00"] and "asketbol" in r["mesgul"][2] and r["mesgul"][3].startswith("Sal")


def test_CANLI_cumle_cihazdan_CIKMIYOR(r):
    """Takvim, yoklama ve puan yalnız aracın kendi kayıt ucuna gidiyor; harf notu transkripte."""
    assert set(r["yerelIstek"]) <= {"api/kv"}, set(r["yerelIstek"])
    assert set(r["istek"]) <= {"api/kv", "api/transcript"}, set(r["istek"])
    for yasak in ("fetch(", "sendBeacon", "http"):
        assert yasak not in PARCA, yasak
    assert re.findall(r'api\("([^"]+)"', PARCA) == ["/api/transcript"]


def test_CANLI_kacis_genislik_ve_oneriler(r):
    assert r["kotu"] == 0 and r["genis"] <= 0
    assert all(all(x) for x in r["oneri"]), r["oneri"]


def test_CANLI_kayitsiz_ogrenci(r):
    assert "Takvime eklensin mi" in r["kayitsiz"][0]
    assert "önce programınızı kaydedin" in r["kayitsiz"][1]


def test_CANLI_INGILIZCEDE_turkce_kalmiyor(r):
    kalan = [c for c in r["enHepsi"] if re.search("[çğışöüÇĞİŞÖÜ]", c)]
    assert not kalan, kalan


def test_ceviriler():
    p = ceviri.paket()
    assert "Yazın, ben yapayım" in p["tam"]
