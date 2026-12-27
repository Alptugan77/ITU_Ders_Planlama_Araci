"""Faz 252 — arama kutusunun cevapladığı sorular genişledi.

Ölçüm (23.12.2026): 111 gündelik sorunun 63'ü cevapsızdı, bir kısmına da
YANLIŞ cevap çıkıyordu ("yarıyıl tatili ne zaman" → bahar tatili, "EEB
nerede" → şu anki dersin yeri). Buradaki tablolar hem doğru cevabı hem "cevap verme"yi sınıyor.
"""
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
PARCA = (ROOT / "src/itucap/arayuz/js/10d-asistan-kapsami.js").read_text(encoding="utf-8")
JS = UI.uygulama_js()

_spec = importlib.util.spec_from_file_location("faz244_asistan", ROOT / "tests" / "test_faz244_asistan.py")
F244 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F244)


def test_soru_cihazdan_cikmiyor():
    for yasak in ("fetch(", "api(", "localStorage", "clientKv", "sendBeacon"):
        assert yasak not in PARCA, yasak


def test_OZEL_sorular_GENELDEN_once():
    """Sıra ters olursa "yarıyıl tatili" yine bahar tatiliyle cevaplanır."""
    assert "[...KAYIT_DERS_SORULARI, ...DERS_GUNDELIK, ...DERS_SORULARI_ONCE, ...DERS_SORULARI]" in JS                      # Faz 287
    assert "[...KAYIT_SORULARI, ...GUNDELIK_SORULAR, ...VERI_SORULARI, ...DURUM_SORULARI, ...GENEL_SORULAR_ONCE, ...GENEL_SORULAR]" in JS


def test_ONERI_dugmesi_kendiliginden_gondermiyor():
    """Cevapsız soru yalnız geri bildirim penceresini dolduruyor."""
    i = JS.index('if(b.hasAttribute("data-soru-oner"))')
    satir = JS[i:JS.index("\n", i)]
    assert "geriBildirimDialog(" in satir
    assert "window.open" not in satir and "fetch" not in satir
    assert "gb.onclick = () => geriBildirimDialog();" in JS      # olay nesnesi "tür" sanılmasın


def test_ceviriler():
    p = ceviri.paket()
    for s in ("Bu soruya cevap eklenmesini öner", "Arama kutusu çok daha fazla soruya cevap veriyor"):
        assert s in p["tam"], s


# soru → cevapta geçmesi gerekenler (22.12.2026 salı 10:20, vitrin verisi)
SORULAR = {
    # günün saatleri
    "yarın ilk dersim kaçta": ["Yarın ilk dersiniz 08:30'da başlıyor", "GEO 331E"],
    "son dersim kaçta bitiyor": ["Bugün son dersiniz 16:29'da bitiyor"],
    "perşembe kaçta çıkıyorum": ["son dersiniz"],
    "bugün derslerim bitti mi": ["16:29'da bitiyor"],
    # çakışma
    "finallerim çakışıyor mu": ["Çakışan final yok; 1 günde birden çok", "8 Ocak Cuma"],
    "peş peşe sınavım var mı": ["art arda"],
    "programımda çakışma var mı": ["çakışan ders yok"],
    # araçta olmayan şey açıkça söyleniyor
    "bütünleme ne zaman": ["18–20 Ocak", "bütünleme sınavı yok"],          # Faz 287
    "mazeret sınavı": ["18–20 Ocak", "beş iş günü"],
    "mezuniyet töreni ne zaman": ["Mezuniyet töreni 3 Temmuz Cumartesi"],
    "çap başvurusu ne zaman": ["Başvuru tarihleri araçta yok"],
    "yemek kaç para": ["Yemek ücreti araçta yok"],
    # not ve ortalama
    "CB+ kaç puan": ["4 üzerinden 2.75"],
    "DD ile geçilir mi": ["şartlı", "2.00", "madde 20 ve 31"],
    "FF alırsam ne olur": ["geçilmez"],
    "BLG 223E'den FF alırsam gnom kaç olur": ["2.78 yerine 2.67"],
    "MAT 210'dan CC alırsam ortalamam": ["eski notunuz hesaptan düştü"],
    "hepsi BB gelirse ortalamam": ["2.83", "24 kredi"],
    "gno'm düşer mi": ["en az 2.78 olmazsa GNO'nuz düşer"],
    "gno nasıl hesaplanır": ["÷ toplam kredi", "AA 4.00"],
    "onur belgesi için ortalama kaç olmalı": ["3.00", "3.50", "0.22 eksik"],
    "gözetim listesine girer miyim": ["listesinde değilsiniz", "1.90", "madde 21"],
    # kredi
    "24 kredi alabilir miyim": ["Evet, 24 kredi", "sınırınız 25"],
    "30 kredi alabilir miyim": ["Hayır", "3.00", "madde 17"],
    "yaz okulunda kaç kredi": ["12 kredi", "madde 7"],
    # takvim
    "yarıyıl tatili ne zaman": ["17 Ocak", "1 Şubat"],
    "bahar dönemi ne zaman başlıyor": ["1 Şubat Pazartesi"],
    "okul ne zaman kapanıyor": ["31 Aralık", "2–17 Ocak"],
    "bahar programı ne zaman açıklanır": ["4 Ocak"],
    "güz dönemi ne zaman başlıyor": ["takvimde yok"],
    "devam zorunluluğu yüzde kaç": ["%70", "%80", "madde 23"],
    # ne alayım
    "gelecek dönem ne almalıyım": ["2026-2027 Bahar", "BLG 311E"],
    "hangi zorunlu dersler kaldı": ["zorunlu ders kaldı", "HTAE (%"],
    "kolay ders öner": ["Yer olan"],
    "cuma boş program": ["Cuma günü boş", "Olağan"],
    "sabah dersi olmasın": ["böyle bir program yok", "meşgul"],
    "BLG 335E hangi dönem açılır": ["güz", "Yol haritanızda"],
    # yer, ulaşım, yemek
    "EEB nerede": ["Elektrik-Elektronik Fakültesi", "BLG 223E"],
    "MED D102 nerede": ["MED D102", "Merkezi Derslik"],
    "fen edebiyat fakültesi nerede": ["FEB"],
    "en son otobüs kaçta": ["son ring", "23:30"],
    "yemekhane kaça kadar açık": ["11:30–14:00", "17:00–19:30"],
    # listeler ve araçlar
    "crn listem": ["BLG 223E: 22301"],
    "hocalarım kim": ["A. Şahin"],
    "hangi derslerim ingilizce": ["hepsi İngilizce"],
    "bugün ne çalışmalıyım": ["Final planınıza göre bugün", "saat"],
    "takvime ekle": ["telefon takviminize"],
    "teşekkürler": ["Rica ederim"],
}
ENGLISH = {
    "when is my first class tomorrow": ["Tomorrow: your first class is at 08:30"],
    "do any of my finals clash": ["No finals overlap"],
    "what happens if I fail BLG 223E": ["from 2.78 to 2.67"],
    "is there a makeup exam": ["Make-up finals are 18–20 January"],
    "when is winter break": ["semester break", "1 February"],
    "what should I take next term": ["2026-2027 Spring", "BLG 311E"],
    "build me a timetable with friday off": ["2 suggestions with Friday free"],
    "which courses do I have left": ["left in your plan", "HTAE (58%)"],
    "where is EEB": ["EEB", "You have classes here"],
    "am I on the watch list": ["not on the watch list"],
    "can I take 30 credits": ["your limit this term is 25"],
    "how is gpa calculated": ["total credits"],
    "last shuttle": ["Last weekday ring departures"],
}
# Araçta olmayan ya da konu dışı: cevap uydurulmuyor.
CEVAPSIZ = [
    "kantin nerede", "en yakın eczane nerede", "ders kitabı nereden alınır", "hangi hoca iyi",
    "spor salonu", "askerlik tecil", "bahar şenliği ne zaman", "bana bir şiir yaz", "python öğrenmek istiyorum",
    "devam mecburiyeti olmayan dersler", "bb kim", "share price", "I fall asleep in class", "BLG 223E",
]


@pytest.fixture(scope="module")
def cevaplar():
    pytest.importorskip("playwright", reason="playwright yok")
    betik = F244._CANLI.replace(
        '    r["alan"] =', '''    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(200)
    pg.evaluate("hizliAraDialog('kantin nerede')"); pg.wait_for_timeout(100)
    pg.click("#paletSonuc [data-soru-oner]"); pg.wait_for_timeout(100)
    r["oner"] = [pg.input_value("#gbAciklama"), pg.get_attribute("#gbTur [data-tur=oneri]", "aria-pressed"),
                 pg.get_attribute("#gbGonder", "href")]
    pg.keyboard.press("Escape")
    pg.evaluate("active = 1; resetTo(1); asistanCevapla('cuma boş program').git.ac()"); pg.wait_for_timeout(150)
    r["oneri"] = pg.evaluate("active")
    r["alan"] =''')
    out = subprocess.run([sys.executable, "-c", betik], cwd=ROOT, capture_output=True, text=True, timeout=300,
                         input=json.dumps([list(SORULAR) + CEVAPSIZ, list(ENGLISH)]))
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_cevaplar(cevaplar):
    r = cevaplar
    assert r["hata"] == []
    eksik = [(q, p, r[dil][q]) for dil, tablo in (("tr", SORULAR), ("en", ENGLISH))
             for q, parca in tablo.items() for p in parca if p not in r[dil][q]]
    assert not eksik, eksik
    bozuk = [(q, c) for t in ("tr", "en") for q, c in r[t].items() if any(x in c for x in ("undefined", "NaN", "null"))]
    assert not bozuk, bozuk


def test_CANLI_taninmayana_cevap_yok(cevaplar):
    assert [(q, cevaplar["tr"][q]) for q in CEVAPSIZ if cevaplar["tr"][q]] == []


def test_CANLI_oneri_acma(cevaplar):
    """"1. öneriyi göster" açık olan 2. öneriden 1.'ye geçiyor."""
    assert cevaplar["oneri"] == 0


def test_CANLI_oneri_dugmesi(cevaplar):
    metin, tur, adres = cevaplar["oner"]
    assert metin == "Cevaplanmasını istediğim soru: kantin nerede"
    assert tur == "true" and adres.startswith("https://github.com/")
    # Faz 288: tek istek aracın KENDİSİNE, katalog araması. Sitede o da ağa
    # çıkmıyor (test_faz288 … ag_istegi_yok); GitHub'a düğmeye basmadan giden yok.
    disari = [u for u in cevaplar["istek"] if "kantin" in u
              and not re.match(r"http://127\.0\.0\.1:\d+/api/(katalog|courses) ", u)]
    assert disari == [], "soru kendiliğinden bir yere gitti"
