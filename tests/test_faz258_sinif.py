"""Faz 258 — sınıf plan kredisinden (MADDE 15/1), kayıt saati, 13 kredilik alt sınır.

Faz 166 "yönetmelik sınıfı tanımlamıyor" deyip yarıyıldan çıkarıyordu; ÇAP
öğrencisine kendi sınıfının kayıt saati yazılıyordu (ÖİDB: 4. sınıf saati).
"""
import json
import re
import subprocess
import sys
import tomllib
from pathlib import Path

import pytest

from itucap import ceviri, db
from itucap import policy as POL
from itucap import sinif as SN

KOK = Path(__file__).resolve().parents[1]


def test_kural():
    esik, dogru, kaynak = POL.load_sinif()
    assert esik == [30, 60, 95] and dogru and "MADDE 15/1" in kaynak


@pytest.mark.parametrize("kredi,no,sonraki", [(0, 1, 30), (29.5, 1, 30), (30, 2, 60), (59.9, 2, 60), (60, 3, 95), (95, 4, None), (140, 4, None)])
def test_krediden(kredi, no, sonraki):
    s = POL.sinif_durumu(kredi, 1)                 # yarıyıl önemsiz
    assert (s["no"], s["sonraki"], s["dayanak"]) == (no, sonraki, "kredi")


def test_transkript_yok():
    assert POL.sinif_durumu(None, 1)["no"] == 1 and POL.sinif_durumu(None, 2)["dayanak"] == "yariyil"
    assert POL.sinif_durumu(None, 3) is None and POL.sinif_durumu(None, 0) is None


def test_gozetim_esigi_krediden():
    # 6. yarıyıl ama 95 kredi: 4. sınıf eşiği (2.00)
    d = POL.gozetim_durumu(1.95, 95, 6, sinif_no=4)
    assert (d["sinif"], d["esik"], d["gozetim"], d["dayanak"]) == (4, 2.00, True, "kredi")
    assert POL.gozetim_durumu(1.95, 70, 6)["gozetim"] is False          # sınıf verilmezse eski yol


class _Ayar:
    def __init__(self, program="BLG", cap="", turler=()):
        self.anadal_program, self.cap_program, self.second_kinds = program, cap, turler


@pytest.fixture
def con(tmp_path):
    c = db.connect(tmp_path / "r.sqlite3", "schema.sql")
    c.executemany("INSERT INTO program(code, name, level) VALUES (?,?,'LS')",
                  [("BLG", "Bilgisayar Mühendisliği"), ("CES", "Bilgisayar Mühendisliği (İngilizce) UOLP (Saraybosna-IUS)")])
    return c


def test_kayit_istisnalari(con):
    f = SN.ogrenci_sinifi
    s = f(con, {"MAT 103": "AA"}, _Ayar(), 5, 72.0)
    assert (s["no"], s["kayitNeden"]) == (3, "")
    s = f(con, {"MAT 103": "AA"}, _Ayar(cap="END", turler=("cap",)), 5, 72.0)
    assert (s["no"], s["kayitNeden"]) == (3, "cap")
    # Yandal öğrencisi ilk anadalının sınıfıyla; ÇAP türü seçili ama program yoksa istisna yok.
    assert f(con, {"MAT 103": "AA"}, _Ayar(cap="", turler=("yandal",)), 5, 72.0)["kayitNeden"] == ""
    assert f(con, {}, _Ayar(cap="", turler=("cap",)), 5, 0) is None
    # UOLP planı yalnız İTÜ yarıyılları: kredi değil yarıyıl.
    s = f(con, {"MAT 103": "AA"}, _Ayar("CES"), 7, 12.0)
    assert (s["no"], s["dayanak"], s["kayitNeden"]) == (4, "yariyil", "uolp")
    assert f(con, {}, _Ayar(), 1, 0)["no"] == 1


def test_alt_sinir_muaflari():
    kaynak = __import__("itucap.ui", fromlist=["kaynak"]).kaynak()
    assert "first_term=donem == 1" in kaynak and 'final_year=bool(sinif and sinif["no"] == 4)' in kaynak
    assert POL.load_limit(2.5, "yok", final_year=True).minimum == 0


def test_guz_tarihleri():
    k = {x["aciklama"]: (x["bas"], x["son"]) for x in tomllib.loads((KOK / "config/akademik-takvim.toml").read_text(encoding="utf-8"))["kayit"]}
    assert k["Güz ekle-bırak"] == ("2026-09-28", "2026-10-09")
    assert k["Güz dersten çekilme (transkriptte T)"] == ("2026-10-12", "2026-10-16")
    kayit = [ad for ad in k if ad.startswith("Güz kaydı")]
    assert len(kayit) == 3 and all(ad in ceviri.TAM or re.match(r"Güz kaydı: ", ad) for ad in kayit), kayit


def test_ceviriler():
    for s in ("ÇAP: 4. sınıf saati", "UOLP: 4. sınıf saati", "Güz ekle-bırak", "Sınıfınız artık kredinizden"):
        assert s in ceviri.TAM, s


_CANLI = r'''
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
CEVAP = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].filter(Boolean).join(' | ') : ''; }"
OZEL = """([s, an]) => { const e = DATA.sinif; DATA.sinif = s; const [y, a, d] = an.split('-').map(Number);
  const x = {tarih: new Date(y, a - 1, d), dk: 540}; const k = kayitSinifi(x), g = kayitGunum(an, x); DATA.sinif = e;
  return [k && [k.no, k.neden, k.kosullu], g && [g.iso, g.saat, g.yazi]]; }"""
S = lambda **k: {"no": 1, "kredi": 0, "esik": [30, 60, 95], "kayitNeden": "", **k}
out, hata = {}, []
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1280, "height": 900}, timezone_id="Europe/Istanbul", locale="tr-TR")
    pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-24T10:00:00+03:00"))
    pg.add_init_script("localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(400)
    out["sinif"] = pg.evaluate("DATA.sinif"); out["kayit"] = pg.evaluate(CEVAP, "kayıt günüm ne zaman")
    out["bugun"] = pg.evaluate("bugunYaklasan(SIMDI(), [], 60).filter(x => x.ad === 'Ders kaydınız').map(x => [x.iso, x.saat, x.yer])")
    out["kredi"] = pg.evaluate("bugunDersleri().reduce((a, p) => a + (p.cand.credits || 0), 0)")
    ek = out["kredi"]
    out["ozel"] = {ad: pg.evaluate(OZEL, [s, "2026-12-24"]) for ad, s in {
        "birinci": S(kredi=None), "ikinci": S(no=2, kredi=30), "ucuncu": S(no=2, kredi=60 - ek), "dorduncu": S(no=4, kredi=100),
        "uolp": S(kayitNeden="uolp"), "yok": None}.items()}
    pg.evaluate("gorunumAc('creditSection')"); pg.wait_for_timeout(300)
    out["dayanak"] = pg.locator("#akademikDurum").text_content()
    pg.click("#dilBtn"); pg.wait_for_timeout(400)
    out["en"] = [pg.locator("#akademikDurum").text_content(), pg.evaluate(CEVAP, "when is my registration")]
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
    # Örnek öğrenci ÇAP'lı: sınıfı ne olursa olsun 4. sınıf saati.
    assert o["sinif"]["kayitNeden"] == "cap" and o["sinif"]["dayanak"] == "kredi"
    assert "26 Ocak" in o["kayit"] and "10:00–13:00" in o["kayit"] and "ÇAP öğrencileri 4. sınıf saatinde" in o["kayit"], o["kayit"]
    assert o["bugun"] == [["2027-01-26", "10:00–13:00", "ÇAP: 4. sınıf saati"]]
    ogle, sabah = "14:00–17:00", "10:00–13:00"
    assert o["ozel"]["birinci"] == [[1, "", False], ["2027-01-27", "14:00'ten itibaren", "1. sınıf"]]
    if o["kredi"] and o["kredi"] < 30:
        assert o["ozel"]["ikinci"] == [[2, "", False], ["2027-01-27", sabah, "2. sınıf"]]
        assert o["ozel"]["ucuncu"] == [[3, "", True], ["2027-01-26", ogle, "3. sınıf, bu dönemi geçerseniz"]]
    assert o["ozel"]["dorduncu"][1] == ["2027-01-26", sabah, "4. sınıf"]
    assert o["ozel"]["uolp"][1] == ["2027-01-26", sabah, "UOLP: 4. sınıf saati"] and o["ozel"]["yok"] == [None, None]
    assert "planda tamamlanan krediden belirlenir" in o["dayanak"], o["dayanak"]
    assert "Your year comes from your completed plan credits" in o["en"][0] and "Double-major students register in the 4th-year slot" in o["en"][1], o["en"]
