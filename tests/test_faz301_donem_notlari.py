"""Faz 301 — "Dönem notlarınız": notlar açıklandıkça tek pencerede, önizlemesi motorla aynı."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri

KOK = Path(__file__).resolve().parents[1]
JS = KOK / "src" / "itucap" / "arayuz" / "js"
NOT = (JS / "10r-donem-notlari.js").read_text(encoding="utf-8")


def test_yapi():
    from tools.js_bol import BOLUMLER
    assert any(ad == "10r-donem-notlari.js" for ad, _ in BOLUMLER)
    # Transkriptin geri kalanına dokunmuyor.
    assert 'api("/api/transcript", {replace: false' in NOT
    # Tek özet: kaydetme sonucu Program sayfasındaki kartla aynı satırlar.
    k = (JS / "08-kilitler-ve-ders-penceresi.js").read_text(encoding="utf-8")
    assert k.count("notSonrasiSatirlari(f)") == 2 and "notSonrasiSatirlari(f)" in NOT


def test_ceviriler():
    for s in ("Dönem notlarınız", "Notları gir", "Notlarınız kaydedildi", "Kalan notları gir", "Notlar geri alındı",
              "Notları seçtikçe ortalamanız burada hesaplanır."):
        assert s in ceviri.TAM, s


_CANLI = r'''
import sys, json, tempfile, threading
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright
HAZIR = "() => typeof SETUP !== 'undefined' && !!SETUP"
SOR = "q => { const c = asistanCevapla(q); return c && [c.bas, c.git && c.git.ad]; }"
ISLER = "() => [...document.querySelectorAll('.bgisler li')].map(x => x.innerText)"
def sayfa(b, adres, z, w=390):
    c = b.new_context(viewport={"width": w, "height": 844}, locale="tr-TR", timezone_id="Europe/Istanbul")
    pg = c.new_page(); hata = []
    pg.on("pageerror", lambda e: hata.append(str(e)[:200]))
    pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu', '2099-01-01')")
    pg.clock.set_fixed_time(z); pg.goto(adres, wait_until="networkidle"); pg.wait_for_function(HAZIR)
    return pg, hata
def bahar():
    """Katalog bahara geçmiş, güz programı kayıtlı öğrenci."""
    kok = vitrin.kur(Path(tempfile.mkdtemp()))
    from itucap import db, student as ST, config, declared, server
    u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u); con = db.connect(config.REF_DB, "schema.sql")
    crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
    ST.save_picks(u, sid, "202710", [(k, crn[k]) for k in ("GEO 321E", "BLG 223E", "BLG 252E")]); u.commit(); u.close(); con.close()
    p = kok / "config" / "settings.toml"; p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
    declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
    h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{h.server_address[1]}/", h
out = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    adres, h = vitrin.ac(kayitli=True)
    # Son final 14 Ocak: ertesi güne kadar yapılacak iş değil.
    for g in ("10", "18"):
        pg, hata = sayfa(b, adres, f"2027-01-{g}T10:00:00+03:00"); out["is" + g] = pg.evaluate(ISLER)
    pg.click(".bgisler button:has-text('Notları gir')")
    dersler = pg.evaluate("[...document.querySelectorAll('select[data-dn]')].map(x => x.dataset.dn)"); out["dersler"] = dersler
    pg.click("#dnKaydet"); out["bos"] = pg.inner_text("#dnDurum")
    for k, n in zip(dersler, ["AA", "FF", "BB+", "VF", "BL", "CC"]): pg.select_option(f'select[data-dn="{k}"]', n)
    out["onizleme"] = pg.evaluate("(() => { const r = donemNotHesap(donemNotlari().dersler, DONEM_NOT); return [r.gno, r.ikinci, r.n]; })()")
    out["tasma"] = pg.evaluate("(() => { const d = document.querySelector('#detail') || document.querySelector('dialog[open]'); return d.scrollWidth - d.clientWidth; })()")
    pg.click("#dnKaydet"); pg.wait_for_selector("#dnGeri", timeout=20000)
    out["motor"] = pg.evaluate("(() => { const i = DATA.gpa.secondGpa[0]; return [DATA.gpa.value, yuvarla2(i.points / i.credits)]; })()")
    out["sonuc"] = pg.inner_text("#detailBody"); out["kart"] = pg.evaluate("document.querySelector('#notSonrasi').hidden")
    out["ort"] = pg.evaluate(SOR, "dönem ortalamam kaç"); out["kod"] = pg.evaluate(SOR, f"{dersler[0]} notum kaç")
    # Not değişince eski not düşülüyor: önizleme yine motorla aynı.
    pg.click("#dnKalan"); pg.select_option(f'select[data-dn="{dersler[1]}"]', "BA")
    out["onizleme2"] = pg.evaluate("donemNotHesap(donemNotlari().dersler, DONEM_NOT).gno")
    pg.click("#dnKaydet"); pg.wait_for_selector("#dnGeri", timeout=20000); out["motor2"] = pg.evaluate("DATA.gpa.value")
    pg.click("#dnGeri"); pg.wait_for_selector("select[data-dn]", timeout=20000)
    out["geri"] = [pg.evaluate("DATA.gpa.value"), pg.evaluate(f"kayitliNot({json.dumps(dersler[1])})")]
    out["sor"] = {q: pg.evaluate(SOR, q) for q in ("notlarım açıklandı", "güz notlarını gir", "notlar açıklandı mı",
                  "BLG 223E notum kaç olmalı", "transkriptimi yükle")}
    pg.evaluate("detayKapat(); document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(300)
    pg.evaluate("donemNotDialog()"); pg.wait_for_timeout(200); out["en"] = pg.inner_text("#detailBody"); out["hata"] = hata; h.shutdown()

    adres, h = bahar(); pg, hata = sayfa(b, adres, "2027-01-20T10:00:00+03:00", 1280)
    pg.evaluate("gorunumAc('schedSection')"); pg.click("#ydNotlar")
    for k in ("GEO 321E", "BLG 223E", "BLG 252E"): pg.select_option(f'select[data-dn="{k}"]', "BB")
    pg.click("#dnKaydet"); pg.wait_for_selector("#dnDonem", timeout=20000); out["b_sonuc"] = pg.inner_text("#detailBody")
    pg.click("#dnDonem"); pg.wait_for_selector("#dnDonem", state="detached", timeout=20000)
    out["b_donem"] = [pg.evaluate("DATA.yeniDonem"), pg.evaluate("document.activeElement.id")]
    pg.click("#dnSonra"); pg.wait_for_timeout(300); out["b_gorunum"] = pg.evaluate("GORUNUM"); out["hata"] += hata
    h.shutdown(); b.close()
print(json.dumps(out))
'''


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı yok")
    assert r.returncode == 0, r.stderr[-2500:]
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == [] and o["tasma"] <= 0, (o["hata"], o["tasma"])
    assert not any("notu girilmedi" in x for x in o["is10"]) and o["is18"][0].startswith("8 dersin notu girilmedi"), (o["is10"], o["is18"])
    assert len(o["dersler"]) == 8 and o["bos"] == "Önce en az bir dersin notunu seçin."
    # Önizleme ile motor aynı sayı: FF ve VF sıfır, BL ortalama dışı.
    assert o["onizleme"][:2] == o["motor"] and o["onizleme"][2] == 6, (o["onizleme"], o["motor"])
    assert o["onizleme2"] == o["motor2"] and o["geri"] == [o["motor"][0], "FF"], (o["onizleme2"], o["motor2"], o["geri"])
    for s in ("Notlarınız kaydedildi", "Yeni geçilen (4)", "Kalınan (2)", "GNO (tahmini)", "Notu beklenen 2 ders:", "Geri al"):
        assert s in o["sonuc"], (s, o["sonuc"])
    assert o["kart"] is True                                   # aynı özet Program sayfasında yinelenmiyor
    assert o["ort"][0].startswith("Güz dönem ortalamanız") and o["kod"][0].endswith("notunuz AA."), (o["ort"], o["kod"])
    s = o["sor"]
    assert s["notlarım açıklandı"][1] == s["güz notlarını gir"][1] == "Notları gir", s
    assert "son giriş günü 20 Ocak" in s["notlar açıklandı mı"][0] and s["transkriptimi yükle"][1] == "Notlarımı gir", s
    assert "kayıtlı bir notunuz yok" not in (s["BLG 223E notum kaç olmalı"] or [""])[0], s
    assert "Your grades this term" in o["en"] and "GPA" in o["en"] and "This term" in o["en"], o["en"]
    for tr in ("kredi", "seçin", "Bu dönem", "Hepsini"):
        assert tr not in o["en"], (tr, o["en"])
    # Katalog bahardayken: bütün notlar tamam → sonraki yarıyıl → yeni dönemin programı.
    assert "Dönemin bütün notları tamam" in o["b_sonuc"] and "Yeni dönemin programını kur" in o["b_sonuc"], o["b_sonuc"]
    assert o["b_donem"] == [None, "dnSonra"] and o["b_gorunum"] == "schedSection", (o["b_donem"], o["b_gorunum"])
