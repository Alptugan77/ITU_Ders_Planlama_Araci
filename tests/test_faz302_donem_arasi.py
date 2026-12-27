"""Faz 302 — iki dönemin arası: Bugün kayda sayıyor, dönen öğrenciye yeni gelmiş gibi davranmıyor."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

KOK = Path(__file__).resolve().parents[1]


def test_ceviriler():
    for s in ("Gelecek dönemi planla", "Yeni dönemin ilk dersi", "Yeni dönemin tarihleri ilan edilince burada görünür."):
        assert s in ceviri.TAM, s


_CANLI = r'''
import sys, json, tempfile, threading
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
OKU = """() => ({gor: GORUNUM, evre: document.querySelector('#bugunEvre').innerText, kart: document.querySelector('.bgsimdi').innerText.replace(/\\s+/g, ' '),
  isler: [...document.querySelectorAll('.bgisler li')].map(x => x.innerText.replace(/\\s+/g, ' ')), cip: [...document.querySelectorAll('.sorucip')].map(x => x.innerText)})"""
def bahar(kayit):
    """Güz programı kayıtlı, katalog bahara geçmiş öğrenci."""
    kok = vitrin.kur(Path(tempfile.mkdtemp()))
    from itucap import db, student as ST, config, declared, server
    u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u); con = db.connect(config.REF_DB, "schema.sql")
    crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
    ST.save_picks(u, sid, "202710", [(k, crn[k]) for k in ("GEO 321E", "BLG 223E")])
    if kayit: ST.save_picks(u, sid, "202720", [(k, crn[k]) for k in ("GEO 341E", "BLG 317E")])
    u.commit(); u.close(); con.close()
    p = kok / "config" / "settings.toml"; p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
    declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
    h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{h.server_address[1]}/", h
out = {}; hata = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def ac(adres, z):
        pg = b.new_context(viewport={"width": 390, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul").new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
        pg.clock.set_fixed_time(z + ":00+03:00"); pg.goto(adres, wait_until="networkidle")
        pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP"); return pg
    adres, h = bahar(False)
    for ad, z in (("final", "2027-01-05T10:00"), ("ocak18", "2027-01-18T10:00"), ("ocak30", "2027-01-30T12:00"), ("subat3", "2027-02-03T10:00"), ("yaz", "2027-06-10T10:00"), ("eylul", "2027-08-10T10:00")):
        pg = ac(adres, z); out[ad] = pg.evaluate(OKU)
        if ad == "ocak18":
            out["soru"] = pg.evaluate("(() => { const c = asistanCevapla('şimdi ne yapmalıyım'); return [c.bas, ...c.satir].join(' | '); })()")
            pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(300); out["en"] = pg.evaluate(OKU)
            pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(400)          # dil sunucuda kalıyor
        if ad == "ocak30": pg.click(".bgsimdi [data-derslerim]"); out["pencere"] = pg.inner_text("#detailBody h2")
        pg.context.close()
    h.shutdown()
    adres, h = bahar(True)
    for ad, z in (("k18", "2027-01-18T10:00"), ("k30", "2027-01-30T12:00")):
        pg = ac(adres, z); out[ad] = pg.evaluate(OKU)
        if ad == "k30":                              # Faz 311: önce hangi derslerin alındığı soruluyor
            pg.click("#bugunBody [data-ks-hepsi]"); pg.wait_for_timeout(300); out["k30b"] = pg.evaluate(OKU)
        pg.context.close()
    h.shutdown()
    adres, h = vitrin.ac(kayitli=True)               # katalog hâlâ güzde
    for ad, z in (("g18", "2027-01-18T10:00"), ("g26", "2027-01-26T09:40")):
        pg = ac(adres, z); out[ad] = pg.evaluate(OKU); pg.context.close()
    h.shutdown(); b.close()
out["hata"] = hata
print(json.dumps(out))
'''


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-2500:]
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == [], o["hata"]
    # Dönen öğrenci her zaman Bugün'le açılıyor.
    assert {o[k]["gor"] for k in ("final", "ocak18", "ocak30", "subat3", "k18", "k30", "g18", "g26")} == {"bugunSection"}, o
    # Finaller sürerken ilk satır final; arada kayıt.
    assert "finali" in o["final"]["kart"] and any("Kayıt yaklaşıyor" in x for x in o["final"]["isler"]), o["final"]
    k = o["ocak18"]
    assert k["kart"].startswith("8 gün sonra Ders kaydınız 26 Ocak Salı") and "Programı kur" in k["kart"] and "Dönem 1 Şubat'ta" in k["evre"], k
    assert not any("Kayıt yaklaşıyor" in x for x in k["isler"]) and k["cip"][:2] == ["Notlarım açıklandı", "Gelecek dönem ne almalıyım?"], k
    assert "Ders kaydınız 26 Ocak" in o["soru"] and "notu girilmedi" in o["soru"], o["soru"]
    assert o["en"]["kart"].startswith("in 8 days Your course registration") and "What should I take next term?" in o["en"]["cip"], o["en"]
    assert "Bahar derslerinizi girin" in o["ocak30"]["kart"] and o["pencere"] == "Bu dönem aldığınız dersler", (o["ocak30"], o["pencere"])
    assert "Bu dönem aldığınız dersleri girin" in o["subat3"]["kart"], o["subat3"]
    assert "Yaz okulu kaydı" in o["yaz"]["kart"] and "ilan edilince burada görünür" in o["eylul"]["kart"], (o["yaz"], o["eylul"])
    # Yeni programı kayıtlı: kart programı söylüyor, kayıttan sonra ilk ders.
    assert "2 ders, 6 kredi" in o["k18"]["kart"] and "Kayıt günü listesi" in o["k18"]["kart"], o["k18"]
    assert "Hangi dersleri aldınız?" in o["k30"]["kart"] and o["k30b"]["kart"].startswith("Yeni dönemin ilk dersi Pazartesi"), (o["k30"], o["k30b"])
    # Katalog hâlâ güzde: güz şubeleri "girilecek" diye sayılmıyor.
    assert "Bahar ders programı araca henüz gelmedi" in o["g18"]["kart"] and "ders, " not in o["g18"]["kart"], o["g18"]
    assert o["g26"]["kart"].startswith("20 dk sonra Ders kaydınız 10:00–13:00"), o["g26"]
