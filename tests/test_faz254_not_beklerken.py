"""Faz 254 — güz notları açıklanmadan bahar planlaması.

Bahar programı 4 Ocak'ta, kayıt 26 Ocak'ta; güz notları arada açıklanıyor.
Notu girilmeyen güz dersi "alınmamış" sayıldığı için araç aynı dersleri
yeniden öneriyor, onlara bağlı bahar derslerini önşarttan kapatıyordu.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, config
from itucap import recommend as REC
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()

_KUR = r'''
import sys, json, tempfile, datetime as dt
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="varsayim-")))
from itucap import db, student as ST, config, declared, server
u = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(u)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
GUZ = ["BLG 223E", "BLG 252E", "BLG 222E", "GEO 315E", "GEO 331E"]
def kaydet(term, dersler): ST.save_picks(u, sid, term, [(k, crn[k]) for k in dersler])
kaydet("202710", GUZ)
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
st = server.State(label="ben")
'''

_ARKA = _KUR + r'''
def ozet(d):
    m = {x["key"]: x for x in d["modes"]}["all"]
    return {"aday": {c["course"]: c["assumes"] for c in m["candidates"]},
            "oneri": [p["course"] for p in m["schedules"][0]["picks"]],
            "engel": {b["course"]: b["reason"] for b in d["blockers"]},
            "yol": [i.get("course") for t in d["roadmap"]["terms"] for i in t["items"]],
            "kademe": {c["course"]: [c["status"], c["assumed"]] for g in d["tierGroups"] for t in g["tiers"] for c in t["courses"]},
            "olgu": [d["gpa"]["value"], d["credits"]["earned"], [x["percent"] for x in d["panels"]]],
            "varsayim": d["varsayim"], "kayit": [x for x in d["savedCheck"]["main"] if x["tur"] == "onsart"],
            "yeni": [e["course"] for e in (d["yeniDonem"] or {}).get("eksik", [])]}
o = {"hepsi": ozet(st.snapshot())}
o["kalir"] = ozet(st.dispatch("/api/varsayim", {"kalan": ["BLG 223E"]}))
o["ayar"] = st.settings().gecmez_say
for kotu in (["MAT 210E"], "BLG 223E"):
    try: st.dispatch("/api/varsayim", {"kalan": kotu}); o["kabul"] = kotu
    except ValueError: pass
st.dispatch("/api/yenidonem/kapat", {}); o["kapali"] = ozet(st.snapshot())
st.dispatch("/api/varsayim", {"kalan": []})
kaydet("202720", ["GEO 341E", "BLG 317E"]); o["kayitli"] = ozet(st.snapshot())
o["kaldi"] = ozet(st.dispatch("/api/transcript", {"items": [{"course": "BLG 223E", "grade": "FF"}, {"course": "BLG 252E", "grade": "BB"}], "replace": False}))
o["bitti"] = ozet(st.dispatch("/api/transcript", {"items": [{"course": k, "grade": "CC"} for k in GUZ], "replace": False}))
print(json.dumps(o))
'''


def _kos(betik):
    r = subprocess.run([sys.executable, "-c", betik], capture_output=True, text=True, timeout=200, cwd=KOK)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    return json.loads(r.stdout.strip().splitlines()[-1])


@pytest.fixture(scope="module")
def arka():
    return _kos(_ARKA)


GUZ = {"BLG 223E", "BLG 252E", "BLG 222E", "GEO 315E", "GEO 331E"}


def test_VARSAYIM_girilmis_not_ustun():
    f = REC.varsayilan_notlar
    assert f({"A": "BB"}, {"A": True, "B": True, "C": False}) == {"A": "BB", "B": "CC"}
    assert f({"A": "BB"}, None) == {"A": "BB"}


def test_GUZ_DERSI_yeniden_onerilmiyor(arka):
    h = arka["hepsi"]
    assert not GUZ & (set(h["aday"]) | set(h["yol"]) | set(h["engel"]))
    assert {"BLG 311E", "BLG 317E"} <= set(h["aday"]) and "BLG 311E" in h["oneri"]   # önşartı güz dersi
    assert h["aday"]["BLG 317E"] == ["BLG 223E"] and h["aday"]["GEO 341E"] == []
    assert h["kademe"]["BLG 223E"] == ["DONE", True] and h["kademe"]["BLG 102E"] == ["DONE", False]
    assert set(h["yeni"]) == GUZ                                           # kart yine sonucu soruyor


def test_KALABILECEGIM_ders_yeniden_oneriliyor(arka):
    k = arka["kalir"]
    assert "BLG 223E" in k["aday"] and "BLG 223E" in k["yol"]
    assert k["engel"]["BLG 317E"] == k["engel"]["BLG 311E"] == "ONSART"
    assert "BLG 252E" not in k["aday"]
    assert [c["course"] for c in k["varsayim"]["courses"] if not c["gecer"]] == ["BLG 223E"]
    assert arka["ayar"] == ["BLG 223E@202710"] and "kabul" not in arka


def test_OLGULAR_varsayimdan_etkilenmiyor(arka):
    """GNO, tamamlanan kredi ve ilerleme yalnız girilmiş notlardan."""
    assert arka["hepsi"]["olgu"] == arka["kalir"]["olgu"]
    assert arka["bitti"]["olgu"][1] == arka["hepsi"]["olgu"][1] + 15


def test_KART_kapaninca_varsayim_suruyor(arka):
    assert arka["kapali"]["yeni"] == [] and arka["kapali"]["varsayim"] == arka["kalir"]["varsayim"]


def test_NOT_gelince_varsayim_kalkiyor_kayitli_program_uyariyor(arka):
    assert arka["kayitli"]["kayit"] == []
    k = arka["kaldi"]
    assert {c["course"] for c in k["varsayim"]["courses"]} == GUZ - {"BLG 223E", "BLG 252E"}
    assert "BLG 223E" in k["aday"] and [(x["course"], x["eksik"]) for x in k["kayit"]] == [("BLG 317E", ["BLG 223E"])]
    assert arka["bitti"]["varsayim"] is None and arka["bitti"]["kayit"] == []
    assert arka["bitti"]["aday"]["BLG 317E"] == []


def test_AYAR_temizleniyor():
    s = config.Settings(gecmez_say=["blg 223e@202710", "saçma", "BLG 223E@202710"])
    assert config.sabit_temizle(s.gecmez_say) == ["BLG 223E@202710"]


def test_CEVIRI():
    tam, kal = ceviri.paket()["tam"], ceviri.paket()["kaliplar"]
    m = re.search(r"faz: 254, baslik: \"(.+?)\",\s+metin: \"(.+?)\"", JS)
    assert m and m[1] in tam and m[2] in tam
    for metin in ("Notu girilmeyen 8 ders (2026-2027 Güz) önerilerde geçilmiş sayılıyor.", "BLG 223E, FIZ 101EL geçilirse",
                  "önşartı eksik: BLG 223E; bu dönem alınamaz", "Kaydedilen programda 2 dersin önşartı eksik kaldı"):
        assert any(re.search(k[0], metin) for k in kal), metin
    assert "alınmamış sayılır ve yeniden önerilir" not in JS


_CANLI = _KUR + r'''
import threading
u.close(); con.close()
h = server.build(st, host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
from playwright.sync_api import sync_playwright
CEVAP = "q => { const c = asistanCevapla(q); return c ? [c.bas, ...(c.satir || [])].join(' | ') : ''; }"
out, hata = {}, []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Europe/Istanbul", locale="tr-TR")
    pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2027-01-05T10:20:00+03:00"))
    pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(400)
    GOR = "g => { gorunumAc(g, true); return document.querySelector('#varsayim').checkVisibility(); }"
    out["gorunum"] = {g: pg.evaluate(GOR, g) for g in ("bugunSection", "creditSection", "roadmapSection", "blockSection", "candSection")}
    out["metin"] = pg.inner_text("#varsayim summary"); out["liste"] = pg.inner_text("#candSection")
    out["sor"] = [pg.evaluate(CEVAP, q) for q in ("BLG 317E alabilir miyim", "BLG 223E alabilir miyim", "gelecek dönem ne almalıyım", "hangi dersleri almalıyım")]
    pg.click("#varsayim summary"); pg.uncheck('#varsayim [data-vs="BLG 223E"]'); pg.click("#vsKaydet")
    pg.wait_for_function("() => candOf('BLG 223E')", timeout=20000); pg.wait_for_timeout(200)
    out["sonra"] = [pg.inner_text("#varsayim summary"), pg.evaluate("GORUNUM"), pg.evaluate("document.activeElement.closest('#varsayim') !== null"),
                    pg.evaluate("document.documentElement.scrollWidth <= innerWidth")]
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


def test_CANLI():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    v = _kos(_CANLI)
    assert v["hata"] == []
    o = v["o"]
    assert o["gorunum"] == {"bugunSection": False, "creditSection": False, "roadmapSection": True, "blockSection": True, "candSection": True}
    assert "Notu girilmeyen 5 ders (2026-2027 Güz) önerilerde geçilmiş sayılıyor." in o["metin"] and "Değiştir" in o["metin"]
    assert "BLG 223E geçilirse" in o["liste"]
    alinir, guz, yol, ne = o["sor"]
    assert "Evet" in alinir and "geçilmiş sayıldı" in alinir and "notu henüz girilmedi" in guz
    assert "5 ders geçilmiş sayıldı" in yol and "5 ders geçilmiş sayıldı" in ne
    assert "Geçilmemiş sayılan: BLG 223E" in o["sonra"][0] and o["sonra"][1:] == ["candSection", True, True]
