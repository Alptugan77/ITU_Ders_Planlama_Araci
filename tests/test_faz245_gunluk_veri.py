"""Faz 245 — veri sağlığı: takvim adresi tek yerde, plan yoklaması doğru kodla,
final yerleri her gün.

22.12.2026: haftalık alarm (issue #136) iki kaynağı bozuk sayıyordu. Biri
gerçekti (İTÜ takvim tablosunu taşımış, eski adres 404), öteki yoklamanın
kendi hatasıydı ("BLG" yerine "BLG_LS"). Günlük `yeni-veri` akışı ise 404'ü
yutup "yeni takvim yok" diyordu.
"""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, config, db, finaller
from itucap import gunluk_veri as GV
from itucap import kaynak_denetimi as KD
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
WF = ROOT / ".github" / "workflows"
TAKVIM = {"202710": {"final": ["2027-01-02", "2027-01-17"]}}


def test_takvim_adresi_TEK_yerde():
    yerler = [p for d in ("src", "tools") for p in (ROOT / d).rglob("*.py")
              if "AkademikTakvimTablo.php" in p.read_text(encoding="utf-8")]
    assert [p.name for p in yerler] == ["config.py"], yerler
    assert "/TR/akademik-takvim/" in config.TAKVIM_TABLO
    assert config.DIS_BAGLANTILAR["akademikTakvim"]["url"] == config.TAKVIM_TABLO


def test_plan_yoklamasi_gercek_program_kodunu_soruyor(monkeypatch):
    from itucap.sources import obs_plan as OP
    sorulan = []
    monkeypatch.setattr(OP, "list_plans", lambda c, tip, kod: sorulan.append((tip, kod)) or [])
    KD.obs_plan(None)
    assert sorulan == [("lisans", "BLG_LS")]


def test_takvim_okunamazsa_SESSIZ_kalmiyor(monkeypatch, tmp_path, capsys):
    """404 "yeni takvim yok" gibi görünmüyor: ayrı çıktı ve uyarı."""
    import argparse

    import httpx

    from itucap import pipeline
    cikti = tmp_path / "cikti"
    monkeypatch.setenv("GITHUB_OUTPUT", str(cikti))

    def bozuk(url, **kw):
        return httpx.Response(404, request=httpx.Request("GET", url))
    monkeypatch.setattr(httpx, "get", bozuk)
    assert pipeline.cmd_yeni_veri(argparse.Namespace(sadece="takvim")) == 0
    s = json.loads(capsys.readouterr().out)
    assert s["yeni_takvim"] == [] and "404" in s["takvim_hata"]
    satir = [x for x in cikti.read_text(encoding="utf-8").splitlines() if x.startswith("takvim_hata=")]
    assert len(satir) == 1 and "404" in satir[0]
    # Yıl içermeyen (yapısı değişmiş) sayfa da hata.
    monkeypatch.setattr(httpx, "get", lambda url, **kw: httpx.Response(200, text="<p>bakım</p>", request=httpx.Request("GET", url)))
    pipeline.cmd_yeni_veri(argparse.Namespace(sadece="takvim"))
    assert "akademik yıl yok" in json.loads(capsys.readouterr().out)["takvim_hata"]
    assert "::warning title=Akademik takvim okunamadı::" in (WF / "yeni-veri.yml").read_text(encoding="utf-8")


def test_final_zamani():
    z = lambda g: GV.final_zamani("202710", dt.date.fromisoformat(g), TAKVIM)          # noqa: E731
    assert [z("2026-11-17"), z("2026-11-18"), z("2026-12-22"), z("2027-01-31"), z("2027-02-01")] \
        == [False, True, True, True, False]
    assert not GV.final_zamani("202810", dt.date(2026, 12, 22), TAKVIM)                 # takvimi yok


def _katalog(yol, *, cekim, tarih="2027-01-08"):
    con = db.connect(yol, "schema.sql")
    for crn, kod in (("1", "BLG 223E"), ("2", "GEO 321E")):
        con.execute("INSERT INTO lesson(crn, course_code, term) VALUES (?,?,'202710')", (crn, kod))
    for crn, kod, yer in (("1", "BLG 223E", "EEB 5101"), ("2", "GEO 321E", None)):
        finaller.store(con, kod[:3], [finaller.FinalExam(crn, kod, tarih, 900, 1020, "final", yer, yer is None)])
    con.execute("UPDATE final_exam_run SET fetched_at=?", (cekim,))
    con.commit()
    return con


def test_finaller_json(tmp_path):
    bugun = dt.date(2026, 12, 22)
    con = _katalog(tmp_path / "a.sqlite3", cekim="2026-12-22T03:20:00+00:00")
    v, _ = GV.finaller_json(con, "202710", bugun, TAKVIM)
    assert v["term"] == "202710" and v["brans"] == 2
    assert v["finaller"] == {"1": [["2027-01-08", 900, 1020, "final", "EEB 5101", 0]],
                             "2": [["2027-01-08", 900, 1020, "final", "", 1]]}
    GV.yaz(tmp_path / "k" / "finaller.json", v)
    assert json.loads((tmp_path / "k" / "finaller.json").read_text(encoding="utf-8")) == v


def test_eski_cekim_BUGUNUN_verisi_diye_yayinlanmiyor(tmp_path):
    con = _katalog(tmp_path / "a.sqlite3", cekim="2026-12-10T03:20:00+00:00")
    v, neden = GV.finaller_json(con, "202710", dt.date(2026, 12, 22), TAKVIM)
    assert v is None and "0/2" in neden


def test_BASKA_DONEMIN_finali_yazilmiyor(tmp_path):
    """CRN'ler dönemler arasında yeniden kullanılıyor."""
    con = _katalog(tmp_path / "a.sqlite3", cekim="2026-12-22T03:20:00+00:00", tarih="2026-06-08")
    v, neden = GV.finaller_json(con, "202710", dt.date(2026, 12, 22), TAKVIM)
    assert v is None and "başka dönemin" in neden


def test_akis():
    wf = (WF / "gunluk-veri.yml").read_text(encoding="utf-8")
    assert "python -m itucap.pipeline gunluk-veri --kok gunluk" in wf
    assert "HEAD:refs/heads/gunluk-veri" in wf and "contents: write" in wf
    assert "gunluk-veri/" in config.GUNLUK_VERI_RAW
    # Yalnız sitede ve yalnız gerekirken istek.
    i = JS.index("async function gunlukTazele(")
    govde = JS[i:JS.index("\n}\n", i)]
    assert govde.index("if(!siteMi()") < govde.index("gunlukDosya(") and "gunlukFinalGerekli(" in govde
    assert "Final yerleri her gün tazeleniyor" in ceviri.paket()["tam"]


_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
KUR = '''() => { DATA.savedPicks = {savedAt: '2026-10-01T10:00', slots: {},
    picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))};
  DATA.canRefresh = false; DATA.gunlukVeri = location.origin + '/gunluk-deneme/';
  startFromSaved(); renderDevam(); renderSaved(); GORUNUM = ''; renderSecNav(); }'''
ISLER = "[...document.querySelectorAll('#bugunBody .bgisler .acil')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())"
r = {"hata": [], "istek": 0}
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(timezone_id="Europe/Istanbul", viewport={"width": 1280, "height": 900}).new_page()
    pg.on("pageerror", lambda e: r["hata"].append(str(e)))
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-22T10:20:00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000)
    pg.evaluate(KUR); pg.wait_for_timeout(100)
    r["once"] = pg.evaluate(ISLER)
    crn = pg.evaluate("bugunDersleri().find(p => p.cand.course === 'GEO 321E').sec.crn")
    crn2 = pg.evaluate("bugunDersleri().find(p => p.cand.course === 'BLG 223E').sec.crn")
    veri = {"term": pg.evaluate("DATA.term"), "zaman": "2026-12-22T03:20:00Z", "finaller": {
        crn: [["2027-01-06", 720, 840, "final", "MED A21", 0]], crn2: [["2027-01-09", 600, 720, "final", "EEB 5101", 0]]}}
    def cevap(route):
        r["istek"] += 1
        route.fulfill(status=200, content_type="application/json", body=json.dumps(veri))
    pg.route("**/gunluk-deneme/finaller.json", cevap)
    pg.evaluate("GUNLUK.alindi = 0; gunlukTazele()"); pg.wait_for_timeout(300)
    r["isler"] = pg.evaluate(ISLER)
    r["yaklasan"] = pg.inner_text("#bugunBody .bgyak")
    r["cevap"] = pg.evaluate("asistanCevapla('GEO 321E finali nerede').satir[0]")
    pg.evaluate("gunlukTazele()"); pg.wait_for_timeout(100)
    pg.evaluate("applyState({candidates: DATA.candidates})"); pg.wait_for_timeout(100)
    r["sonra"] = pg.evaluate("bugunDersleri().find(p => p.cand.course === 'GEO 321E').sec.finals[0].place")
    pg.evaluate("gorunumAc('bugunSection')")
    pg.click("#bugunBody .bgisler .acil button"); pg.wait_for_timeout(100)
    r["gorulen"] = pg.evaluate(ISLER)
    # Başka dönemin dosyası: hiçbir şey değişmiyor.
    veri["term"] = "202720"; veri["finaller"][crn][0][4] = "YANLIS"
    pg.evaluate("GUNLUK.alindi = 0; gunlukTazele()"); pg.wait_for_timeout(200)
    r["yanlis"] = pg.evaluate("JSON.stringify(DATA.candidates).includes('YANLIS')")
    # Dosya yoksa sessiz.
    pg.unroute("**/gunluk-deneme/finaller.json")
    pg.evaluate("GUNLUK.alindi = 0; gunlukTazele()"); pg.wait_for_timeout(200)
    pg.click("#dilBtn"); pg.wait_for_timeout(200)
    r["en"] = pg.inner_text("#bugunBody .bgisler")
    b.close()
h.shutdown()
print(json.dumps(r, ensure_ascii=False))
"""


def test_CANLI_final_yeri_aciklaninca_bugunde():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["once"] == []                                           # ilk görülen final sessiz
    assert r["istek"] == 2                                           # altı saat içinde ikinci istek yok
    assert any("GEO 321E final yeri açıklandı: MED A21" in x for x in r["isler"]), r["isler"]
    assert any("BLG 223E final günü ya da saati değişti: 9 Ocak 10:00" in x for x in r["isler"]), r["isler"]
    assert "MED A21" in r["yaklasan"] and "MED A21" in r["cevap"]
    assert r["sonra"] == "MED A21"                                   # yeni durum günlük dosyayı silmiyor
    assert len(r["gorulen"]) == len(r["isler"]) - 1
    assert r["yanlis"] is False
    assert "final exam" in r["en"], r["en"]
