"""Faz 175 — 12 yeni özellik doğrulaması (#1–#12) ve dokunma hedefi kontrolleri."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

from itucap import ceviri
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
_HTML = Path(UI.__file__).read_text(encoding="utf-8")


def _js_parca(bas: str, son: str) -> str:
    i = _HTML.index(bas)
    j = _HTML.index(son, i)
    return _HTML[i:j]


def test_takvim_yogunluk_ve_bina_gecis_ve_kontenjan_fark_node():
    """#2 yoğunluk analizi, #6 Ayazağa bina yürüme geçişi, #7 kontenjan açılma farkı, #9 güvenli URL."""
    mod = _js_parca("/* --- #1 Kayıt günü takip listesi", "function renderSaved(){")
    senaryo = r"""
    const DATA = {term: "202610"};
    const depo = {};
    const localStorage_get = k => depo[k] || null;
    const localStorage_set = (k, v) => { depo[k] = String(v); };

    // #1 Kayıt kontrol
    kayitKontrolAyarla("13601", true);
    const k1 = kayitKontrolAl("13601");
    kayitKontrolAyarla("13601", false);
    const k2 = kayitKontrolAl("13601");

    // #2 Yoğunluk & aynı gün çakışma
    const yog = takvimYogunlukAnalizi([
      {date: "2026-11-10", title: "Vize 1", course: "BLG 223E", done: false},
      {date: "2026-11-10", title: "Vize 1", course: "MAT 271E", done: false},
      {date: "2026-11-12", title: "Ödev 2", course: "GEO 315E", done: false},
      {date: "2026-11-14", title: "Quiz", course: "BLG 252E", done: true},
    ]);

    // #6 Ayazağa bina geçişi (EEB -> INB, 1 dk ara, 11 dk yürüme)
    const bina = binaGecisAnalizi([
      {cand: {course: "BLG 223E"}, sec: {online: false, meetings: [{day: 1, start: 510, end: 689, building: "EEB", campus: "Ayazağa"}]}},
      {cand: {course: "GEO 315E"}, sec: {online: false, meetings: [{day: 1, start: 690, end: 809, building: "INB", campus: "Ayazağa"}]}},
      {cand: {course: "GEO 351E"}, sec: {online: false, meetings: [{day: 1, start: 900, end: 1020, building: "MED", campus: "Ayazağa"}]}},
    ]);

    // #7 Kontenjan farkı
    const kf = kontenjanFarkHesapla(
      {"10001": {course: "BLG 223E", free: 0}, "10002": {course: "MAT 271E", free: 10}},
      {"10001": {course: "BLG 223E", free: 3}, "10002": {course: "MAT 271E", free: 2}},
      new Set(["BLG 223E", "MAT 271E"])
    );

    // #9 Güvenli URL & ders notu
    const xssUrl = guvenliUrl("javascript:alert(1)");
    const okUrl = guvenliUrl("https://ninova.itu.edu.tr/ders/1");
    dersNotuKaydet("BLG 223E", {ninova: okUrl, syllabus: xssUrl, ofis: "Çar 14:00", not: "Lab %20"});
    const dn = dersNotuGetir("BLG 223E");

    // #10 Seçmeli istek listesi
    const $ = () => null;
    const is1 = secmeliIstekDegistir("ITB 201E");
    const is2 = secmeliIstekMi("ITB 201E");
    const is3 = secmeliIstekDegistir("ITB 201E");

    // #12 Meşgul blok türü
    mesgulTurKaydet(5, 810, 1050, "staj");
    const bt = mesgulTurGetir({ok: true, day: 5, start: 810, end: 1050});

    console.log(JSON.stringify({k1, k2, yog, bina, kf, xssUrl, okUrl, dn, is1, is2, is3, bt}));
    """
    out = subprocess.check_output(["node", "-e", mod + "\n" + senaryo], text=True)
    res = json.loads(out)

    assert res["k1"] is True and res["k2"] is False
    assert len(res["yog"]["ayniGun"]) == 1 and res["yog"]["ayniGun"][0]["date"] == "2026-11-10"
    assert len(res["yog"]["yogunHaftalar"]) == 1 and res["yog"]["yogunHaftalar"][0]["sayi"] == 3
    assert len(res["bina"]) == 1 and res["bina"][0]["nereden"] == "EEB" and res["bina"][0]["nereye"] == "INB"
    assert res["bina"][0]["yurumeDk"] == 11
    assert [x["tur"] for x in res["kf"]] == ["acildi", "azaldi"]
    assert res["xssUrl"] == "" and res["okUrl"] == "https://ninova.itu.edu.tr/ders/1"
    assert res["dn"]["ninova"] == "https://ninova.itu.edu.tr/ders/1" and res["dn"]["syllabus"] == ""
    assert res["is1"] is True and res["is2"] is True and res["is3"] is False
    assert res["bt"] == "staj"


def test_yedek_allowlist_ve_arayuz_baglantilari():
    """Tüm 12 yeni özellik UI'da bağlı ve yedek anahtarları ui.py ile web/app.js'te birebir aynı."""
    app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")
    m_ui = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", _HTML)
    m_app = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", app_js)
    assert m_ui and m_app
    k_ui = re.findall(r'"([^"]+)"', m_ui.group(1))
    k_app = re.findall(r'"([^"]+)"', m_app.group(1))
    assert k_ui == k_app
    for key in ("kayitKontrol", "dersNotlari", "secmeliIstek", "mesgulTurleri"):
        assert key in k_ui

    for marker in (
        'id="kgListe"',            # #1
        'id="tkYogunluk"',         # #2
        'id="cekilmeBtn"',         # #3
        'id="zincirEtki"',         # #4
        'id="devamRiskSerit"',     # #5
        'binaGecisAnalizi',        # #6
        'id="kontenjanFark"',      # #7
        'id="arkGrupEkle"',        # #8
        'dersNotuBolumuHTML',      # #9
        'id="candIstekWrap"',      # #10
        'id="resimDonemOzeti"',    # #11
        'id="icsMesgulDahil"',     # #12
        'id="fTur"',               # #12
    ):
        assert marker in _HTML, f"Eksik bağlantı: {marker}"

    # Dokunma hedefleri (test_faz46_kabuk >=24px, test_faz50_telefon >=34px)
    assert "width:24px;height:24px" in _HTML
    assert ".ibtn{width:34px;height:34px}" in _HTML
    assert "min-height:36px" in _HTML


def test_faz175_ingilizce_ceviriler():
    """Faz 175'in yeni metinleri İngilizce sözlükte mevcut."""
    pak = ceviri.paket()
    for tr in (
        "CRN listesi ve kayıt takibi",
        "Sınav / teslim yoğunluk uyarısı",
        "Çekilme (W) simüle et",
        "Dersten çekilirsem (W) ne olur?",
        "Bugünün dersleri — hızlı devam işareti",
        "Bina geçiş süreleri",
        "Gruba ekle",
        "Ders bağlantıları ve notlar",
        "★ istek listem",
        "Dönem özeti (PDF)",
        "Staj / İş",
        "Kulüp",
    ):
        assert tr in pak["tam"], f"Eksik çeviri: {tr}"


def test_statik_kabuk_js_ve_apply_saglam():
    """Statik site kabuğunda (site_kur.kabuk) ana <script> bozulmamalı ve __ITUCAP_APPLY__ tanımlı kalmalı."""
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import site_kur

    html = site_kur.kabuk(UI)
    assert html.count("<body>") == 1
    assert html.count("</body>") == 1
    # Ana inline <script> bloğu Cloudflare beacon tarafından bölünmemiş olmalı
    scripts = re.findall(r"<script>([\s\S]*?)</script>", html)
    ana = [s for s in scripts if "__ITUCAP_APPLY__" in s]
    assert len(ana) == 1, "window.__ITUCAP_APPLY__ ana <script> bloğunda tek seferde olmalı"
    assert "beacon.min.js" not in ana[0]
    r = subprocess.run(["node", "--check", "-"], input=ana[0], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, f"Statik kabuk JS sözdizimi hatası: {r.stderr[:1000]}"

