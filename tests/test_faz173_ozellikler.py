"""Faz 173 — Toplu vize/ödev içe aktarma (#9), plan etiketleri/notları (#11) ve arayüz sadeleştirme."""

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


def test_toplu_takvim_coz_node():
    """CSV, noktalı virgül, sekme, GG/AA/YYYY, YYYY-AA-GG, tür tahmini ve hatalı satır ayrımı."""
    tarih_js = _js_parca("function isoToDmy(iso){", "function kisiselTarihler(){")
    toplu_js = _js_parca("function topluTakvimTurCoz(s){", "function topluTakvimDialog(){")
    senaryo = r"""
    const girdi = [
      "Ders, Başlık, Tarih, Ağırlık, Saat, Tür, Yer",
      "blg 223e, 1. Vize, 14/11/2026, 25%, 10:00, Vize, MED A11",
      "MAT 271E; Ödev 1; 25.11.2026; 15; 23:59",
      "FIZ 101E\tLab Raporu\t2026-12-01\t10%\t9:30\tFEB B102",
      "Proje Teslimi, 10/12/2026, 20%",
      "BLG 212E, Bozuk Tarih, 31/02/2026",
      "Eksik",
      "# yorum satırı",
      ""
    ].join("\n");
    const r = topluTakvimCoz(girdi);
    console.log(JSON.stringify(r));
    """
    out = subprocess.check_output(
        ["node", "-e", tarih_js + "\n" + toplu_js + "\n" + senaryo],
        text=True,
    )
    res = json.loads(out)
    assert len(res["gecerli"]) == 4
    assert len(res["hatali"]) == 2

    a, b, c, d = res["gecerli"]
    assert a == {
        "course": "BLG 223E",
        "title": "1. Vize",
        "date": "2026-11-14",
        "time": "10:00",
        "kind": "vize",
        "weight": 25,
        "place": "MED A11",
    }
    assert b["course"] == "MAT 271E" and b["kind"] == "odev" and b["date"] == "2026-11-25"
    assert b["weight"] == 15 and b["time"] == "23:59"
    assert c["course"] == "FIZ 101E" and c["kind"] == "lab" and c["date"] == "2026-12-01"
    assert c["time"] == "09:30" and c["place"] == "FEB B102"
    assert d["course"] == "" and d["kind"] == "proje" and d["date"] == "2026-12-10" and d["weight"] == 20


def test_plan_notlari_node():
    """Plan etiketleri ve notları kaydedilir, HTML kaçar ve temizlenince silinir."""
    not_js = _js_parca("const PLAN_ETIKETLERI =", "function planNotDialog(")
    senaryo = r"""
    const depo = {};
    const localStorage_get = k => depo[k] || null;
    const localStorage_set = (k, v) => { depo[k] = String(v); };
    const esc = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    planNotuKaydet("__ANA__", {etiketler: ["Cuma boş", "Cuma boş", "Hafif yük"], not: "BLG <223E> yedek"});
    const okunan = planNotuGetir("__ANA__");
    const html = planNotuHTML("__ANA__");
    planNotuKaydet("__ANA__", {etiketler: [], not: ""});
    const temiz = planNotuGetir("__ANA__");
    console.log(JSON.stringify({okunan, html, temiz, kalanAnahtar: Object.keys(JSON.parse(depo.planNotlari))}));
    """
    out = subprocess.check_output(["node", "-e", not_js + "\n" + senaryo], text=True)
    res = json.loads(out)
    assert res["okunan"] == {"etiketler": ["Cuma boş", "Hafif yük"], "not": "BLG <223E> yedek"}
    assert "plannotchip" in res["html"] and "BLG &lt;223E&gt; yedek" in res["html"]
    assert res["temiz"] == {"etiketler": [], "not": ""}
    assert res["kalanAnahtar"] == []


def test_yedek_izin_listesi_plan_notlarini_icerir():
    """planNotlari anahtarı hem ui.py hem web/app.js yedek listesinde yer alır."""
    app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")
    m_ui = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", _HTML)
    m_app = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", app_js)
    assert m_ui and m_app
    k_ui = re.findall(r'"([^"]+)"', m_ui.group(1))
    k_app = re.findall(r'"([^"]+)"', m_app.group(1))
    assert "planNotlari" in k_ui
    assert k_ui == k_app


def test_arayuz_sadelestirme_ve_baglantilar():
    """Katlanabilir bölümler, bilgi (i) düğmeleri, toplu içe aktar, karşılaştırma not satırı ve mobil düzeltmeler."""
    assert 'id="tkTopluBtn"' in _HTML
    assert "topluTakvimDialog" in _HTML
    assert 'id="dpKatli"' in _HTML
    assert "let DP_ACIK = false;" in _HTML
    assert "renderDonemPuan(course, true)" in _HTML
    assert 'satir("Etiket ve not"' in _HTML
    assert '<details class="hafiflet">' in _HTML
    assert ".nskaydir{overflow-x:auto;max-width:100%}" in _HTML
    assert ".dlgx{width:44px;height:44px}" in _HTML
    assert "const bilgiDugmeHTML =" in _HTML
    assert 'data-ibilgi="candBilgi"' in _HTML
    assert 'data-ibilgi="devamBilgi"' in _HTML
    assert 'data-ibilgi="schedBilgi"' in _HTML
    assert 'data-ibilgi="roadmapBilgi"' in _HTML
    assert 'data-ibilgi="tierBilgi"' in _HTML
    assert 'bilgiDugmeHTML("tkBilgi"' in _HTML
    assert 'bilgiDugmeHTML("gpaBilgi"' in _HTML
    assert 'bilgiDugmeHTML("gnoHedefBilgi"' in _HTML
    assert 'bilgiDugmeHTML("nsBilgi"' in _HTML
    assert 'class="tkekalan"' in _HTML


def test_faz173_ingilizce_ceviriler():
    """Yeni Faz 173/174 metinlerinin tamamı İngilizce sözlükte karşılık bulur."""
    paket = ceviri.paket()
    for tr in [
        "Etiket / not",
        "Plan etiketi ve notu",
        "Hızlı etiketler",
        "Cuma boş",
        "Sabah yok",
        "Güvenli kontenjan",
        "Tercih edilen hocalar",
        "Hafif yük",
        "Etiket ve not",
        "Toplu içe aktar",
        "Toplu vize / ödev içe aktar",
        "CSV / TXT dosyası seç",
        "Örnek doldur",
        "Ağırlıkları dönem içi puan hesaplayıcıya da aktar",
        "Açıklamayı göster",
        "Kullanım ipuçları",
        "GNO açıklaması",
        "Hesaplama açıklaması",
        "Not senaryosu açıklaması",
        "Takvim açıklaması",
        "Ayrıntılar (yer, ağırlık %, not)",
        "Biçim kılavuzu",
    ]:
        assert tr in paket["tam"], f"Eksik çeviri: {tr}"
