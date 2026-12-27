"""Faz 297 — sınav soruları ve sorunun devamı ("peki yarın?").

Ölçüm (27.12.2026, 5 Ocak'a kurulu saat, kayıtlı öğrenci): 102 yeni sorunun
38'i aynı uzun final listesini, 22'si başka bir sorunun cevabını alıyordu;
"peki yarın" takvime "Peki" adlı kayıt eklemeyi öneriyordu.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, config

ROOT = Path(__file__).resolve().parents[1]
JS = (ROOT / "src/itucap/arayuz/js/10q-sinav-sorulari.js").read_text(encoding="utf-8")

_CANLI = r'''
import json, sys
sys.path[:0] = ["src", "tools"]
from playwright.sync_api import sync_playwright
import vitrin
AC = "() => typeof SETUP !== 'undefined' && !!SETUP"
SOR = """l => l.map(s => { const c = Array.isArray(s) ? soruCevabi(s[1], s[0]) : soruCevabi(s, ''); return c ? {anla: c.anla || '', bas: c.bas, satir: (c.satir || []).filter(Boolean), git: c.git ? c.git.ad : '', is: !!c.is} : null; })"""
S = json.load(open(sys.argv[1], encoding="utf-8"))
r = {"hata": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    def ac(kok, z, w=390):
        pg = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: r["hata"].append(str(e)))
        pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
        pg.clock.install(time=z); pg.goto(kok, wait_until="networkidle"); pg.wait_for_function(AC); return pg
    kok, srv = vitrin.ac(kayitli=True)
    pg = ac(kok, "2027-01-05T10:20:00+03:00")
    for ad in ("final", "kural", "not", "takvim", "devam"): r[ad] = pg.evaluate(SOR, S[ad])
    # girilmiş puandan: vize 65 × %40 → finalden (50 − 26) / 0,6 = 40
    pg.evaluate("""() => { const k = donemPuanDersKaydi('BLG 223E', true); k.baraj = 0; k.hedef = 70;
      k.bilesenler = [{ad: 'Vize', agirlik: 40, puan: 65, final: false}, {ad: 'Final', agirlik: 60, puan: '', final: true}]; }""")
    r["puan"] = pg.evaluate(SOR, ["BLG 223E finalden kaç almalıyım"])[0]
    # kutuda: yazarak, düğmeyle; önceki soru yalnız bellekte
    T = "() => document.querySelector('#paletCevap').innerText.replace(/\\n+/g, ' | ')"
    pg.evaluate("hizliAraDialog()"); r["acilis"] = pg.evaluate(T); inp = pg.locator("#paletAra")
    inp.press_sequentially("yarın final var mı", delay=2); r["k1"] = pg.evaluate(T); pg.clock.run_for(700)
    inp.press("ControlOrMeta+a"); inp.press_sequentially("peki cuma?", delay=2); r["k2"] = pg.evaluate(T); pg.clock.run_for(700)
    pg.click(".asdevam [data-sor]"); r["k3"] = [inp.input_value(), pg.evaluate(T)]; pg.clock.run_for(700)
    r["tas"] = pg.evaluate("document.querySelector('#detail').scrollWidth - document.querySelector('#detail').clientWidth")
    r["yerel"] = pg.evaluate("Object.entries(localStorage).filter(([, v]) => /cuma final var|cumartesi final var/.test(v)).map(x => x[0])")
    inp.fill(""); inp.press_sequentially("ya haftaya", delay=2); r["k4"] = pg.evaluate(T)
    pg.keyboard.press("Escape"); pg.clock.run_for(11 * 60 * 1000); r["unuttu"] = pg.evaluate("oncekiSoru()")
    pg.evaluate("gorunumAc('schedSection')"); r["kural_satiri"] = [pg.inner_text(".finalkural"), pg.get_attribute(".finalkural a", "href")]
    pg.evaluate("gorunumAc('bugunSection')"); r["bugun"] = pg.evaluate("[...document.querySelectorAll('.bgcipler .sorucip')].map(x => x.innerText)")
    pg.close()
    # dönem içinde: takvimdeki vize; "peki …" kayıt önermiyor
    pg = ac(kok, "2026-11-10T10:20:00+03:00")
    r["vizesiz"] = pg.evaluate(SOR, ["yarın sınavım var mı", "yarın finalim var mı"])
    pg.evaluate("() => { kisiselTarihKaydet([{id: 'v1', course: 'BLG 223E', title: 'Vize', kind: 'vize', date: '2026-11-11', time: '14:00', weight: '', note: '', done: false}]); }")
    r["vizeli"] = pg.evaluate(SOR, ["yarın sınavım var mı", "bu hafta hangi sınavlarım var", "sıradaki sınavım ne zaman", ["yarın sınavım var mı", "peki cuma?"]])
    r["is"] = pg.evaluate(SOR, ["yarın BLG 223E finali var", "17 Kasım BLG 223E vizesi ekle"]); pg.close()
    pg = ac(kok, "2026-12-25T10:20:00+03:00"); r["ilan"] = pg.evaluate(SOR, ["bahar programı ne zaman açıklanacak", "sıradaki tatil ne zaman", "finallerim ne zaman bitiyor"]); pg.close()
    pg = ac(kok, "2027-01-15T10:20:00+03:00"); r["bitti"] = pg.evaluate(SOR, ["kaç finalim kaldı"]); pg.close()
    pg = ac(kok, "2027-01-05T10:20:00+03:00"); pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_function("() => DIL === 'en'")
    r["en"] = pg.evaluate(SOR, S["en"]); pg.close(); srv.shutdown()
    kok, srv = vitrin.ac(); pg = ac(kok, "2027-01-05T10:20:00+03:00")
    r["kayitsiz"] = pg.evaluate(SOR, ["bugün final var mı", "sınavda hesap makinesi serbest mi", "peki yarın?"]); pg.close(); srv.shutdown(); b.close()
print(json.dumps(r, ensure_ascii=False))
'''
SORULAR = {
    "final": ["bugün final var mı", "yarın hangi sınavım var", "bu hafta hangi finallerim var", "haftaya sınavım var mı", "kaç finalim kaldı", "en zor finalim hangisi",
              "finaller arasında kaç gün var", "GEO 331E ile BLG 223E finali arasında kaç gün var", "GEO 321E ile BLG 223E finali arasında kaç gün var", "son finalim ne zaman", "sıradaki finalim nerede",
              "hangi finale daha çok çalışmalıyım", "BLG 223E finalden kaç almalıyım"],
    "kural": ["sınava ne götürmeliyim", "sınava kimlik gerekli mi", "sınava geç kalırsam ne olur", "erken çıkabilir miyim sınavdan", "sınavda hesap makinesi serbest mi",
              "telefonla sınava girebilir miyim", "finalde sözlük kullanabilir miyim", "finale girmezsem ne olur", "büte kalırsam ne olur"],
    "not": ["çekildiğim ders gno yu etkiler mi", "muaf olduğum ders ortalamaya girer mi", "FF ortalamayı düşürür mü", "tekrar alınca eski not silinir mi", "AA alırsam gno kaç olur"],
    "takvim": ["bahar dersleri ne zaman açıklanıyor", "kaç gün tatil var", "yaz tatili ne zaman", "yurt başvurusu", "arkadaşımla ne zaman boşuz"],
    "devam": [["bugün ne dersim var", "peki yarın?"], ["yarın final var mı", "ya cuma?"], ["8 ocakta sınavım var mı", "9 ocak"], ["BLG 223E hocası kim", "peki GEO 321E?"], ["BLG 223E hocası kim", "kaç kredi"],
              ["BLG 223E hocası kim", "peki finali ne zaman"], ["AA alırsam gno kaç olur", "peki BB?"], ["BLG 223E hocası kim", "peki yarın"], ["finalim ne zaman", "peki en zor finalim hangisi"], ["", "peki yarın?"], ["", "yarın"],
              ["yarın final var mı", "tamam teşekkürler"]],
    "en": ["is there an exam today", "how many finals do I have left", "which final is the hardest", "how many days between my finals", "what should I bring to the exam", "can I use a calculator in the exam",
           "what if I miss a final", "does an FF lower my gpa", "does a retake replace the old grade", "when are spring courses announced", "how long is the semester break",
           ["do I have an exam today", "what about friday?"], ["who teaches BLG 223E", "how many credits"], ["if I get all AA what is my gpa", "what about BB"]],
}


@pytest.fixture(scope="module")
def r(tmp_path_factory):
    pytest.importorskip("playwright")
    f = tmp_path_factory.mktemp("f297") / "s.json"
    f.write_text(json.dumps(SORULAR, ensure_ascii=False), encoding="utf-8")
    c = subprocess.run([sys.executable, "-c", _CANLI, str(f)], cwd=ROOT, capture_output=True, text=True, timeout=240)
    if c.returncode and ("Executable doesn't exist" in c.stderr or "BrowserType.launch" in c.stderr):
        pytest.skip("tarayıcı yok")
    assert c.returncode == 0, c.stderr[-2500:]
    o = json.loads(c.stdout.strip().splitlines()[-1])
    for g, sorular in SORULAR.items():
        assert all(o[g]), [s for s, a in zip(sorular, o[g], strict=True) if not a]
        o[g] = {(s if isinstance(s, str) else " + ".join(s)): a for s, a in zip(sorular, o[g], strict=True)}
    return o


def test_GUN_ve_hafta_sorusu_yalniz_o_gunu_soyluyor(r):
    f = r["final"]
    assert f["bugün final var mı"]["bas"] == "Bugün finaliniz yok." and f["bugün final var mı"]["satir"][0].startswith("Sıradaki GEO 321E: 6 Ocak")
    assert f["yarın hangi sınavım var"]["bas"] == "Yarın 1 finaliniz var." and len(f["yarın hangi sınavım var"]["satir"]) == 1
    assert f["bu hafta hangi finallerim var"]["bas"] == "Bu hafta 3 finaliniz var."
    assert f["haftaya sınavım var mı"]["bas"] == "Gelecek hafta 3 finaliniz var."


def test_SAYI_ilk_ve_son(r):
    f = r["final"]
    assert f["kaç finalim kaldı"]["bas"] == "6 finaliniz kaldı, 1 sınav bitti." and len(f["kaç finalim kaldı"]["satir"]) == 2
    assert f["son finalim ne zaman"]["bas"] == "Son finaliniz GEO 385E, 9 gün sonra."
    assert f["sıradaki finalim nerede"]["bas"] == "Sıradaki finaliniz GEO 321E, yarın."
    assert r["bitti"][0]["bas"] == "Finalleriniz bitti." and "GEO 385E" in r["bitti"][0]["satir"][0]
    assert r["ilan"][2]["bas"].startswith("Son finaliniz GEO 385E")


def test_ARALIK_zorluk_ve_calisma(r):
    f = r["final"]
    assert "3 gün: BLG 223E ile BLG 252E" in f["finaller arasında kaç gün var"]["bas"]
    assert f["GEO 331E ile BLG 223E finali arasında kaç gün var"]["bas"] == "GEO 331E ve BLG 223E finalleri aynı gün."
    assert f["GEO 321E ile BLG 223E finali arasında kaç gün var"]["bas"] == "GEO 321E ile BLG 223E finali arasında 1 boş gün var."
    assert "en zor finaliniz BLG 223E" in f["en zor finalim hangisi"]["bas"]
    assert "Final planınıza göre bugün" in f["hangi finale daha çok çalışmalıyım"]["bas"]


def test_GEREKEN_puan_yalniz_girilen_puandan(r):
    once = r["final"]["BLG 223E finalden kaç almalıyım"]
    assert "puanlarınızı girin" in once["bas"] and any("sabit geçme puanı yok" in x for x in once["satir"])
    assert r["puan"]["bas"] == "BLG 223E finalinden en az 40 alırsanız toplamınız 50 olur." and "Toplam 70: 74" in r["puan"]["satir"]


def test_SINAV_kurallari_yonergeden(r):
    k = r["kural"]
    assert "resmî bir kimlik" in k["sınava ne götürmeliyim"]["bas"] and len(k["sınava ne götürmeliyim"]["satir"]) == 4
    assert k["sınava geç kalırsam ne olur"]["bas"].startswith("İlk 30 dakika içinde gelirseniz")
    assert k["erken çıkabilir miyim sınavdan"]["bas"].startswith("İlk 30 dakikada çıkılmaz")
    assert "yalnız öğretim üyesi izin verdiyse" in k["sınavda hesap makinesi serbest mi"]["bas"]
    for s, m in (("sınava kimlik gerekli mi", "6"), ("sınava geç kalırsam ne olur", "5"), ("telefonla sınava girebilir miyim", "7"), ("sınavda hesap makinesi serbest mi", "8"), ("finalde sözlük kullanabilir miyim", "9")):
        assert k[s]["satir"][-1] == f"Kaynak: İTÜ Sınav Uygulama Yönergesi, madde {m}." and k[s]["git"] == "Sınav kuralları ↗", s
    for s in ("finale girmezsem ne olur", "büte kalırsam ne olur"):
        assert k[s]["bas"].startswith("Bütünleme sınavı yok") and "18–20 Ocak" in k[s]["satir"][0]
    assert "904" in JS and config.DIS_BAGLANTILAR["sinavKurallari"]["url"].startswith("https://www.sis.itu.edu.tr/TR/mevzuat/")


def test_NOT_sorulari_baska_soruya_dusmuyor(r):
    n = r["not"]
    assert n["çekildiğim ders gno yu etkiler mi"]["bas"].startswith("Hayır") and n["muaf olduğum ders ortalamaya girer mi"]["bas"].startswith("Hayır")
    assert n["FF ortalamayı düşürür mü"]["bas"].startswith("Evet") and "yerine" in n["FF ortalamayı düşürür mü"]["satir"][0]
    assert "transkriptte kalır" in n["tekrar alınca eski not silinir mi"]["bas"]
    assert "hepsi AA gelirse" in n["AA alırsam gno kaç olur"]["bas"]


def test_TAKVIM_sorulari(r):
    t = r["takvim"]
    assert t["bahar dersleri ne zaman açıklanıyor"]["bas"] == "Bahar ders programı 4 Ocak Pazartesi ilan edildi."
    assert r["ilan"][0]["bas"] == "Bahar ders programı 4 Ocak Pazartesi ilan edilecek."
    assert "sizin tatiliniz 17 gün" in t["kaç gün tatil var"]["satir"][0]
    assert "Yılbaşı" in r["ilan"][1]["bas"], "yılbaşından önce sıradaki tatil yarıyıl tatili değil"
    assert "bahar finalleri bitince" in t["yaz tatili ne zaman"]["bas"]
    assert t["yurt başvurusu"]["git"] == "Burslar ve yurtlar ↗" and t["arkadaşımla ne zaman boşuz"]["git"] == "Arkadaşınla karşılaştır"


def test_DEVAM_onceki_soruyla_birlesiyor(r):
    d = r["devam"]
    for s, anla in (("bugün ne dersim var + peki yarın?", "yarın ne dersim var"), ("yarın final var mı + ya cuma?", "cuma final var mı"), ("8 ocakta sınavım var mı + 9 ocak", "9 ocak sınavım var mı"),
                    ("BLG 223E hocası kim + peki GEO 321E?", "GEO 321E hocası kim"), ("BLG 223E hocası kim + kaç kredi", "BLG 223E kaç kredi"),
                    ("BLG 223E hocası kim + peki finali ne zaman", "BLG 223E finali ne zaman"), ("AA alırsam gno kaç olur + peki BB?", "BB alırsam gno kaç olur")):
        assert d[s]["anla"] == anla, s


def test_DEVAM_uymayan_soz_birlesmiyor(r):
    d = r["devam"]
    assert d["BLG 223E hocası kim + peki yarın"]["anla"] == "" and d["BLG 223E hocası kim + peki yarın"]["bas"].startswith("Yarın")
    assert d["finalim ne zaman + peki en zor finalim hangisi"]["anla"] == "" and "en zor" in d["finalim ne zaman + peki en zor finalim hangisi"]["bas"]
    assert d[" + peki yarın?"]["bas"] == d[" + yarın"]["bas"] == "Yarın 1 finaliniz var."
    assert d["yarın final var mı + tamam teşekkürler"]["bas"].startswith("Rica ederim")
    assert not any(x["is"] for x in d.values()), "devam sorusu takvime kayıt önermemeli"


def test_KUTUDA_yazarak_ve_dugmeyle(r):
    assert "Yarın sınavım var mı?" in r["acilis"] and "Sınava ne götürmeliyim?" in r["acilis"]
    assert r["k1"].endswith("Peki perşembe?")
    assert r["k2"].startswith("Anladığım soru: cuma final var mı | 8 Ocak Cuma 2 finaliniz var.") and r["k2"].endswith("Peki cumartesi?")
    assert r["k3"][0] == "Peki cumartesi?" and "cumartesi final var mı" in r["k3"][1]
    assert "haftaya final var mı" in r["k4"] and r["tas"] <= 0


def test_ONCEKI_soru_yalniz_bellekte(r):
    assert r["yerel"] == [] and r["unuttu"] == ""
    assert not re.search(r"localStorage|fetch\(|api\(", JS)


def test_DONEM_ICINDE_vize_takvimden(r):
    assert r["vizesiz"][0]["bas"] == "Yarın için takviminizde sınav yok." and "17 Kasım" in r["vizesiz"][0]["satir"][0]
    assert r["vizesiz"][1]["bas"] == "Yarın finaliniz yok."
    v = r["vizeli"]
    assert v[0]["bas"] == "Yarın 1 sınavınız var." and "BLG 223E · Vize · 14:00" in v[0]["satir"][0]
    assert v[1]["bas"] == "Bu hafta 1 sınavınız var." and v[2]["bas"] == "Sıradaki sınavınız BLG 223E Vize, yarın."
    assert v[3]["anla"] == "cuma sınavım var mı"
    assert all(x["is"] for x in r["is"]), "cümle hâlâ iş: takvime ekleniyor"


def test_KAYITSIZ_ogrenci(r):
    k = r["kayitsiz"]
    assert "2–17 Ocak" in k[0]["bas"] and "izin verdiyse" in k[1]["bas"] and k[2] and not k[2]["is"]


def test_PROGRAM_ve_BUGUN(r):
    assert "ilk 30 dakikadan sonra" in r["kural_satiri"][0] and r["kural_satiri"][1] == config.DIS_BAGLANTILAR["sinavKurallari"]["url"]
    assert r["bugun"][0] == "Sınava ne götürmeliyim?"


def test_INGILIZCE(r):
    e = r["en"]
    assert e["is there an exam today"]["bas"] == "Today: no finals." and e["how many finals do I have left"]["bas"] == "You have 6 finals left, 1 done."
    assert e["do I have an exam today + what about friday?"]["anla"] == "do I have an exam friday"
    assert e["who teaches BLG 223E + how many credits"]["bas"].startswith("BLG 223E: 3 credits")
    assert "BBs" in e["if I get all AA what is my gpa + what about BB"]["bas"]
    yer = re.compile(r"Ayazağa/[^·,|]*(?:, Z-\d+)*")
    for s, c in e.items():
        assert not re.search("[ğşıİçöüĞŞÇÖÜ]", yer.sub("", " ".join([c["bas"], *c["satir"], c["git"]]))), (s, c)


def test_YENILIK_cevrili_ve_hata_yok(r):
    assert r["hata"] == []
    y = (ROOT / "src/itucap/arayuz/js/08-kilitler-ve-ders-penceresi.js").read_text(encoding="utf-8")
    m = re.search(r'faz: 297, baslik: "([^"]+)",\s*metin: "([^"]+)"', y)
    assert m and all(x in ceviri.TAM for x in m.groups())
