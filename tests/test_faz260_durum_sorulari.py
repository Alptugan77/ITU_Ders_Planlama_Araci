"""Faz 260 — duruma göre cevaplar: birinci sınıf, GNO'su düşük ve son sınıf öğrencisi.

Örnek öğrencide (6. yarıyıl, GNO 2.78, kaldığı ders yok) hiç görünmeyen
sorular: "hangi dersleri tekrar almalıyım", "okulu uzatır mıyım", "tek dersim kaldı".
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import basvuru as B
from itucap import ceviri

KOK = Path(__file__).resolve().parents[1]
PARCA = (KOK / "src/itucap/arayuz/js/10h-durum-sorulari.js").read_text(encoding="utf-8")


@pytest.mark.parametrize("donem,ok", [(1, None), (2, True), (4, True), (5, None), (6, False), (8, False)])
def test_BASVURU_yariyili(donem, ok):
    """Yönerge 15/a ve 22/b: en erken 3., en geç 5. yarıyıl başında."""
    for tur in ("cap", "yandal"):
        c = {x.key: x for x in B._checks(tur, 3.6, 70, donem=donem)}["yariyil"]
        assert c.ok is ok and f"{donem}. yarıyıldasınız" in c.detail
        bos = {x.key: x for x in B._checks(tur, 0, 0, has_data=False, donem=donem)}["yariyil"]
        assert bos.ok is (False if ok is False else None), "transkript yokken ✓ yok (Faz 84)"
    assert "yariyil" not in {x.key for x in B._checks("cap", 3.6, 70)}, "yarıyıl bilinmiyorsa iddia yok"


def test_soru_cihazdan_cikmiyor():
    for yasak in ("fetch(", "api(", "localStorage", "clientKv", "sendBeacon"):
        assert yasak not in PARCA, yasak


def test_basvuru_metinleri_CEVRILIYOR():
    for tur in ("cap", "yandal"):
        for kw in ({}, {"has_data": False}, {"gpa_known": False}):
            for c in B._checks(tur, 2.1, 52, donem=4, **kw):
                for s in (c.label, c.detail):
                    assert s in ceviri.TAM or any(re.match(k, s) for k, _ in ceviri.KALIPLAR), s


# DATA'nın öğrenciye göre değişen alanları; gerisi vitrin.
GPA = {"value": 1.33, "credits": 58.5, "points": 78.0, "conditional": ["FIZ 101E", "MAK 104E"], "thresholds": [], "secondGpa": [],
       "improvable": [{"course": "MAT 103", "name": "Matematik I", "grade": "FF", "credits": 4.0, "points": 0.0},
                      {"course": "MAK 114", "name": "Lineer Cebir", "grade": "FF", "credits": 2.5, "points": 0.0},
                      {"course": "FIZ 101E", "name": "Physics I", "grade": "DC", "credits": 3.0, "points": 4.5}],
       "retake": {"MAT 103": {"grade": "FF", "credits": 4.0, "points": 0.0}}}
YOL = {"role": "ANADAL", "program": "MAK", "label": "anadal", "remaining": 41, "remainingCredits": 87.5,
       "nominal": {"index": 4, "label": "2028-2029 Güz"}, "finish": {"index": 5, "label": "2028-2029 Bahar"}}
DUSUK = {"gpa": GPA, "standing": {"sinif": 2, "yariyil": 4, "esik": 1.8, "gpa": 1.33, "gozetim": True, "sonrakiEsik": 1.9,
                                  "maxKredi": 18, "verified": True}, "donem": 4, "donemSource": "beyan",
         "blockers": [{"course": "MAK 202E", "reason": "ONSART", "detail": "eksik: MAK 114", "role": "ANADAL"}],
         "yol": YOL}
SON = {"gpa": {**GPA, "value": 2.0, "points": 240, "credits": 120, "conditional": [],
               "improvable": [{"course": "INS 4901", "name": "Tasarım I", "grade": "CC", "credits": 4.0, "points": 8.0}]},
       "standing": {"sinif": 4, "yariyil": 8, "esik": 2.0, "gpa": 2.0, "gozetim": False, "verified": True}, "donem": 8, "donemSource": "beyan",
       "blockers": [{"course": "INS 4902", "reason": "ONSART", "role": "ANADAL",
                     "detail": "INS 4901 en az BB ile geçilmiş olmalıdır; notunuz CC"}],
       "yol": {**YOL, "finish": None},
       "unplaced": [{"course": "INS 4902", "reason": "önşartın istediği not sağlanmamaktadır: INS 4901 (en az BB, kayıtlı not CC). "
                     "Notu girilmemiş ders DD sayılır; notunuzu girerseniz harita yeniden hesaplanır"}]}
ILK = {"gpa": {"value": 0, "credits": 0, "points": 0, "improvable": [], "conditional": [], "thresholds": [], "secondGpa": []}, "donem": 1,
       "donemSource": "beyan", "standing": None, "sinif": {"no": 1, "kredi": None, "sonraki": 30, "esik": [30, 60, 95], "kayitNeden": ""},
       "acik": [{"code": "END 113", "label": "END 113", "name": "Endüstri Müh. Giriş", "term": 1, "required": True},
                {"code": "END 214", "label": "END 214", "name": "Yöneylem", "term": 4, "required": True}],
       "blockers": [], "yuk": {"min": 0, "exempt": True, "noTranscript": True}}

SORULAR = {
    "dusuk": {
        "hangi dersleri tekrar almalıyım": "Tekrar almanız gereken 2 ders var: MAT 103, MAK 114.",
        "kaç dersten kaldım": "Tekrar almanız gereken 2 ders var",
        "ortalamam çok düşük ne yapmalıyım": "GNO'nuzu en çok MAT 103 yükseltir: tekrar alıp BB getirirseniz 1.33 yerine 1.54 olur.",
        "gözetimden nasıl çıkarım": "Gözetim listesindesiniz: GNO'nuz 1.33, 2. sınıf sınırı 1.80.",
        "okulu uzatır mıyım": "Bu plana göre 1 yarıyıl uzuyor: bitiş 2028-2029 Bahar.",
        "bu dönem mezun olabilir miyim": "Hayır; bu plana göre en erken bitiş 2028-2029 Bahar.",
        "hangi derslerin önşartı eksik": "MAK 202E: eksik: MAK 114",
        "şartlı geçtiğim dersler neler": "Şartlı geçtiğiniz 2 ders var. | FIZ 101E, MAK 104E",
        "okuldan atılır mıyım": "Düşük GNO tek başına okuldan ayrılma sebebi değil",
        "13 krediden az alabilir miyim": "Sizin için alt sınır yok.",
        "bıraktığım dersi tekrar almak zorunda mıyım": "Bıraktığınız ders geçilmiş sayılmaz",
        "devamsızlıktan kalırsam ne olur": "VF ile ders geçilmez",
        "AA aldığım dersi tekrar alabilir miyim": "Hayır, AA ile geçilen ders tekrar alınamaz.",
    },
    "son": {
        "ne zaman mezun olurum": "bir döneme yerleştirilemeyen ders var: INS 4902. | INS 4902: önşartın istediği not",
        "hangi dersleri tekrar almalıyım": "Kaldığınız ders yok, ama INS 4902 için gereken nota ulaşmamışsınız.",
        "sadece bir dersim kaldı": "sınavına sınırsız girebilir",
        "7 yılda bitiremezsem ne olur": "Lisans en fazla yedi yılda bitirilir",
        "gözetim listesinde miyim": "Gözetim listesinde değilsiniz: GNO'nuz 2.00",
    },
    "ilk": {
        "hangi dersleri almalıyım": "derslerinin tamamını alırsınız: 1 ders. | END 113 Endüstri Müh. Giriş | Üst yarıyıl",
        "kaç kredi alabilirim": "Birinci yarıyılda planınızdaki derslerin tamamını alırsınız; genel sınır",
        "kaçıncı sınıfım": "1. sınıf öğrencisisiniz.",
        "üstten ders alabilir miyim": "Hayır; birinci yarıyılda",
        "alttan dersim var mı": "Birinci yarıyıldasınız; alttan dersiniz olmaz.",
        "hangi derslerden kaldım": "Henüz bitmiş bir döneminiz yok",
        "CRN nedir": "CRN bir şubenin kayıt numarasıdır.",
        "çap nedir": "iki diploma alırsınız",
        "yandal nedir": "sertifika verilir",
        "kredi ile akts farkı ne": "AKTS toplam iş yüküne göre",
        "havuz dersi nedir": "Seçmeli havuzu",
        "burs alabilir miyim": "Burs koşulları araçta yok",
        "hazırlık ortalamaya sayılır mı": "hazırlığın notları ayrı yönetmeliğe bağlıdır",
    }}
ENGLISH = {
    "dusuk": {
        "which courses should i retake": "You have 2 courses to retake: MAT 103, MAK 114.",
        "how do i get off probation": "watch list",
        "am i going to graduate on time": "On this plan you need 1 extra semester: you finish in",
        "do i have any prerequisites missing": "1 course you can't take yet",
        "what happens if i fail a course": "FF is a fail",
    },
    "son": {"when will i graduate": "INS 4902 can't be placed in any term."},
    "ilk": {
        "what is a CRN": "A CRN is a section's registration number.",
        "minimum credits per semester": "There's no minimum for you.",
        "is there a time limit to finish my degree": "seven years",
    }}

_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
HAL, TR, EN = json.loads(sys.stdin.read())
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
SOR = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].filter(Boolean).join(' | ') : ''; }"
UYGULA = '''h => { window.ESKI = window.ESKI || JSON.parse(JSON.stringify({gpa: DATA.gpa, standing: DATA.standing, donem: DATA.donem, donemSource: DATA.donemSource,
    blockers: DATA.blockers, roadmap: DATA.roadmap, load: DATA.load, sinif: DATA.sinif}));
  Object.assign(DATA, JSON.parse(JSON.stringify(ESKI)));
  for(const k of ["gpa", "standing", "donem", "donemSource", "blockers", "sinif"]) if(k in h) DATA[k] = h[k];
  if(h.acik) DATA.panels.find(p => p.role === "ANADAL").open = h.acik;
  if(h.yuk) Object.assign(DATA.load, h.yuk);
  if(h.standing && h.standing.gozetim) Object.assign(DATA.load, {min: 0, exempt: true, reasons: ["gözetim listesi → en fazla 18 kredi (MADDE 21/2)"]});
  if(h.yol) DATA.roadmap = {...DATA.roadmap, programs: [h.yol], unplaced: h.unplaced || []}; }'''
r = {"hata": [], "tr": {}, "en": {}, "cip": {}}
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul")
    pg = c.new_page(); pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.route("https://raw.githubusercontent.com/**", lambda x: x.fulfill(status=404))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-24T10:20:00+03:00"))
    pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(300)
    r["satirOnce"] = pg.evaluate("bugunDurumHTML()")
    for ad, hal in HAL.items():
        pg.evaluate(UYGULA, hal); r["tr"][ad] = {q: pg.evaluate(SOR, q) for q in TR[ad]}
        r["cip"][ad] = pg.evaluate("soruOnerileri().map(o => [o[0], !!asistanCevapla(o[0]), !!asistanCevapla(o[1])])")
    pg.evaluate(UYGULA, HAL["dusuk"]); r["satir"] = pg.evaluate("bugunDurumHTML()")
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(200)
    for ad, hal in HAL.items():
        pg.evaluate(UYGULA, hal); r["en"][ad] = {q: pg.evaluate(SOR, q) for q in EN[ad]}
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


@pytest.fixture(scope="module")
def cevaplar():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300,
                         input=json.dumps([{"dusuk": DUSUK, "son": SON, "ilk": ILK},
                                           {k: list(v) for k, v in SORULAR.items()}, {k: list(v) for k, v in ENGLISH.items()}]))
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-3000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_cevaplar(cevaplar):
    assert cevaplar["hata"] == []
    eksik = [(ad, q, p, cevaplar[dil][ad][q]) for dil, tablo in (("tr", SORULAR), ("en", ENGLISH))
             for ad, sorular in tablo.items() for q, p in sorular.items() if p not in cevaplar[dil][ad][q]]
    assert not eksik, eksik
    bozuk = [(q, c) for dil in ("tr", "en") for t in cevaplar[dil].values() for q, c in t.items()
             if any(x in c for x in ("undefined", "NaN", "null"))]
    assert not bozuk, bozuk


def test_CANLI_ornek_sorular_duruma_gore(cevaplar):
    c = {k: [x[0] for x in v] for k, v in cevaplar["cip"].items()}
    assert "Hangi dersleri tekrar almalıyım?" in c["dusuk"] and "Hangi dersleri almalıyım?" in c["ilk"]
    assert "GNO 2.50 için kaç ortalama gerekiyor?" in c["son"]
    assert all(tr and en for v in cevaplar["cip"].values() for _, tr, en in v if _ not in ("Yarın ne dersim var?", "Finallerim ne zaman?")), \
        "önerilen her sorunun cevabı olmalı"


def test_CANLI_gozetim_satiri(cevaplar):
    assert "bgGozetim" not in cevaplar["satirOnce"]
    assert "2. sınıfta sınır 1.80" in cevaplar["satir"] and "Ortalamamı nasıl yükseltirim?" in cevaplar["satir"]
