"""Faz 287 — soru kutusu gündelik sorular.

Ölçüm (25.12.2026): kod yazılmadan hazırlanan 125 sorunun 82'si cevapsızdı;
166 soruluk ilk listede 45. "Finaller ne zaman" bile programı kaydedilmemiş
öğrenciye "önce programınızı kaydedin" diyordu.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import takvim_kapsami as T
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
PARCA = (ROOT / "src/itucap/arayuz/js/10m-gundelik-sorular.js").read_text(encoding="utf-8")
JS = UI.uygulama_js()

# Programı KAYDEDİLMEMİŞ öğrenci, 25.12.2026 Cuma 19:00.
KAYITSIZ = {
    # herkes için aynı olan artık "önce kaydedin" demiyor
    "finaller ne zaman başlıyor": ["2–17 Ocak", "Mazeret sınavları 18–20 Ocak", "Derslerimi gir"],
    "final programı açıklandı mı": ["1 Aralık Salı ilan edildi"],
    "kaç devamsızlık hakkım var": ["%70", "madde 20 ve 23", "ders ders sayılır"],
    "bu hafta ne var": ["12. ders haftası", "4 Ocak"],
    "bugün ne yapmalıyım": ["Yaklaşan tarihler", "1 Ocak"],
    "yarın ders var mı": ["26 Aralık Cumartesi hafta sonu"],
    "kontenjan dolu ne yapmalıyım": ["boş yer var mı"],
    "kaç dersim var": ["Önce programınızı kaydedin"],
    # tatil
    "1 ocak tatil mi": ["tatil: Yılbaşı"],
    "yılbaşında ders var mı": ["1 Ocak Cuma tatil"],
    "29 ekim tatil mi": ["Cumhuriyet Bayramı"],
    "30 ağustos tatil mi": ["Zafer Bayramı"],
    "pazartesi tatil mi": ["Hayır, 28 Aralık Pazartesi ders günü"],
    "ara tatil ne zaman": ["Bahar tatili: 8–12 Mart"],
    "sıradaki tatil ne zaman": ["Yılbaşı tatili, 1 Ocak"],
    "sömestr ne zaman başlıyor": ["17 Ocak", "1 Şubat"],
    # sınav ve not
    "notlar ne zaman açıklanır": ["son giriş günü 20 Ocak Çarşamba, saat 17:00"],
    "büt ne zaman": ["18–20 Ocak", "bütünleme sınavı yok"],
    "final kaçırdım ne yapmalıyım": ["beş iş günü", "madde 24"],
    "vizeyi kaçırdım": ["vizenin mazeret sınavına"],
    "ek sınav ne zaman": ["2–17 Ocak", "madde 14"],
    "bitirme sınavı ne zaman": ["18–20 Ocak"],
    "nota itiraz edebilir miyim": ["beş iş günü", "madde 28"],
    "notum yanlış girilmiş": ["beş iş günü", "madde 28"],                # Faz 301'in "notlar girildi" kalıbı kapmasın
    "they entered the wrong grade": ["beş iş günü", "madde 28"],
    "sınav kağıdımı görebilir miyim": ["öğretim üyesine yazın"],
    "çan eğrisi var mı": ["bağıl", "madde 20 ve 23"],
    "vize notumu nereye giriyorum": ["Puanları gir"],
    # para, belge, danışman, izin
    "harç ne kadar": ["21–25 Ocak", "program süresini aşan", "Tutarlar ve muafiyetler"],
    "öğrenci belgesi nasıl alırım": ["Öğrenci İşleri", "15 TL"],
    "transkript nasıl alırım": ["ücretsiz"],
    "kayıt dondurma": ["izin başvurusu", "dört yarıyıl", "madde 32"],
    "danışmanım kim": ["bölümünüz atar", "madde 9"],
    "danışmanıma ne yazmalıyım": ["tek sayfalık"],
    "ders saydırma": ["Muaf tutulan ders M", "Ders eşleştirme"],
    "dilekçe yazmam lazım": ["Dilekçe taslağı"],
    "diplomamı ne zaman alırım": ["madde 11"],
    # yer
    "kütüphane kaça kadar açık": ["7 gün 24 saat", "resmî tatillerde kapalı"],
    "nerede ders çalışabilirim": ["Boş derslik bul"],
    "D204 nerede": ["bina kodunu da yazın"],
    # ders seçimi
    "cuma günüm boş kalsın": ["Cuma günü boş 2 öneri var"],
    "haftada 3 gün okula gitsem": ["en çok boş günü olan “Olağan”: 1 gün"],
    "online ders var mı": ["BLG 222E", "2 şubenin 1 tanesi"],
    "mt seçmeli": ["GEO 385E"],
    "ITB dersi öner": ["ITB seçmelisi yok"],
    "yapay zeka dersi var mı": ["“yapay zeka” konusunu ara"],
    "makine öğrenmesi dersi": ["“makine öğrenmesi” konusunu ara"],
    "gelecek dönem kaç kredi alabilirim": ["dönem sonundaki GNO", "3.00"],
    "BLG 335E önşartı ne": ["BLG 335E önşartı: BLG 223E", "bu dönem açılmamış"],
    "BLG 223E kaç kredi": ["3 kredi, 5 AKTS"],
    "BLG 223E ingilizce mi": ["İngilizce verilir"],
    # aracın kendisi
    "karanlık mod": ["Görünüşü seç"],
    "ingilizceye çevir": ["İngilizceye geç"],
    "bölümümü yanlış seçtim": ["Ayar'dan"],
    "arkadaşımla ortak boş saat": ["Arkadaşınla karşılaştır"],
    "pdf çıktısı al": ["Dönem özetini yazdır"],
    "google takvime nasıl eklerim": ["Takvime aktar"],
}
# Programı KAYDEDİLMİŞ öğrenci: kendi dersleri öne geçiyor.
KAYITLI = {
    "finaller ne zaman başlıyor": ["7 finaliniz var"],
    "final programı açıklandı mı": ["İlk finaliniz GEO 315E"],
    "kaç devamsızlık hakkım var": ["BLG 252E: 3 hak"],
    "yarın okul var mı": ["Yarın dersiniz yok"],
    "yılbaşında ders var mı": ["1 Ocak Cuma tatil"],
    "bugün ne yapmalıyım": ["yapılacaklar", "çalışma planı"],
    "kaç dersim var": ["8 dersiniz var, 24 kredi", "Haftada 4 gün, 23 saat"],
    "en yoğun günüm hangisi": ["Pazartesi: 8 saat"],
    "online ders var mı": ["Programınızdakiler: BLG 222E"],
}
ENGLISH = {
    "when are finals": ["Fall finals run 2–17 January", "Enter my courses"],
    "when will grades be announced": ["by Wednesday, 20 January, 17:00"],
    "is january 1 a holiday": ["is a holiday: New Year"],
    "is there class tomorrow": ["Saturday, 26 December is a weekend"],
    "i missed my final": ["five working days", "article 24"],
    "how do i freeze my studies": ["leave", "article 32"],
    "how do i object to a grade": ["dean's office", "article 28"],
    "is there a curve": ["relative", "article 20 and 23"],
    "tuition fee": ["21–25 January"],
    "library hours": ["24 hours"],
    "how many classes can i miss": ["70% of lectures"],
    "machine learning course": ["Search topic “machine learning”"],
    "what do i need for BLG 335E": ["prerequisites: BLG 223E", "not offered this term"],
    "switch to turkish": ["Switch to Turkish"],
    "no friday classes": ["2 suggestions with Friday free"],
}
# Konu dışı ya da araçta karşılığı olmayan: cevap uydurulmuyor.
CEVAPSIZ = ["spor salonu", "askerlik tecil", "devam mecburiyeti olmayan dersler", "bana bir şiir yaz", "I fall asleep in class",
            "kantin nerede", "but i like it", "can you help"]

_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
SOR = "Q => Q.map(q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || []).filter(Boolean), c.git ? c.git.ad : ''].join(' | ') : ''; })"
soru, r = json.load(sys.stdin), {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for ad, kayitli in (("kayitsiz", False), ("kayitli", True)):
        kok, srv = vitrin.ac(kayitli=kayitli)
        pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.clock.set_fixed_time("2026-12-25T19:00:00+03:00")
        pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC)
        r[ad] = pg.evaluate(SOR, soru[ad])
        if not kayitli:
            r["yok"] = pg.evaluate(SOR, soru["yok"])
            # Kutunun kendisi: cevap çıkıyor, konu düğmesi aramayı dolduruyor.
            pg.evaluate("hizliAraDialog('makine öğrenmesi dersi')"); pg.wait_for_timeout(150)
            r["genis"] = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            pg.click("#paletCevap [data-as-git]"); pg.wait_for_selector("#konuQ")
            r["konu"] = pg.input_value("#konuQ")
            pg.keyboard.press("Escape")
            pg.evaluate("asistanCevapla('ingilizceye çevir').git.ac()"); pg.wait_for_timeout(200)
            r["dil"] = pg.evaluate("DIL")
            r["en"] = pg.evaluate(SOR, soru["en"])
            r["enHepsi"] = pg.evaluate(SOR, soru["kayitsiz"])
        srv.shutdown()
    b.close()
print(json.dumps(r, ensure_ascii=False))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300,
                         input=json.dumps({"kayitsiz": list(KAYITSIZ), "kayitli": list(KAYITLI), "en": list(ENGLISH), "yok": CEVAPSIZ}))
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


@pytest.mark.parametrize("ad, tablo", [("kayitsiz", KAYITSIZ), ("kayitli", KAYITLI), ("en", ENGLISH)])
def test_CANLI_cevaplar(r, ad, tablo):
    eksik = [(q, p, c) for (q, parca), c in zip(tablo.items(), r[ad], strict=True) for p in parca if p not in c]
    assert not eksik, eksik
    assert not [c for c in r[ad] if re.search(r"undefined|NaN|null|\[object", c)]
    assert r["hata"] == []


def test_CANLI_konu_disina_cevap_yok(r):
    assert [(q, c) for q, c in zip(CEVAPSIZ, r["yok"], strict=True) if c and q != "can you help"] == []


def test_CANLI_konu_dugmesi_ve_dil(r):
    assert r["konu"] == "makine öğrenmesi"
    assert r["dil"] == "en"
    assert r["genis"] <= 0


def test_CANLI_INGILIZCEDE_turkce_kalmiyor(r):
    """Cevaplar iki dilde yazılıyor; sorulan konu adı (tırnak içi) ve özel adlar dışında Türkçe harf kalmasın."""
    kalan = [(q, c) for q, c in zip(KAYITSIZ, r["enHepsi"], strict=True)
             if re.search("[çğışöüÇĞİŞÖÜ]", re.sub(r"“[^”]*”|\(Türkçe\)", "", c))]
    assert not kalan, kalan


def test_soru_cihazdan_cikmiyor():
    for yasak in ("fetch(", "api(", "localStorage", "clientKv", "sendBeacon"):
        assert yasak not in PARCA, yasak


def test_NOT_GIRISI_ve_toren_resmi_satirlar():
    """takvim.sis.itu.edu.tr, 25.12.2026: "… Notları Son Giriş Tarihi" 20 Ocak
    17:00 ve 28 Mayıs 12:00; "… Mezuniyet Töreni" 3 Temmuz."""
    d = {(t, a): ad for a, b, ad, t in T.diger_tarihler() if t in ("not", "toren") and a == b}
    assert set(d) == {("not", "2027-01-20"), ("not", "2027-05-28"), ("toren", "2027-07-03")}
    assert "(17:00)" in d["not", "2027-01-20"] and "(12:00)" in d["not", "2027-05-28"]


def test_ENGEL_yazisi_kendini_yinelemiyor():
    """"önşart eksik: eksik: …" ve "bu dönem açılmamış: bu dönem şube açılmamıştır" yazıyordu."""
    i = JS.index("function engelYazi(")
    kod = JS[i:JS.index("\n}", i)]
    assert 'replace(/^eksik: /, "")' in kod and '"ACILMAMIS"' in kod


def test_ceviriler():
    p = ceviri.paket()
    for s in ("Soru kutusu daha çok soruyu cevaplıyor", "Mezuniyet töreni", "Güz harf notlarının son giriş günü (17:00)"):
        assert s in p["tam"], s
