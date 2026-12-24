"""Faz 172 — Hoca tercihi & süzgeci (#2), Dönem içi puan & final hedefi (#3),
Tam yedek (#4) ve Sıkı/Rahat ızgara görünümü (#12).
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess

import pytest

from itucap import ceviri as CEV
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
KAYNAK = UI.kaynak()
APP_JS = (KOK / "web" / "app.js").read_text(encoding="utf-8")


def _js_fn(ad: str, kaynak: str = KAYNAK) -> str:
    m = re.search(r"(?:async )?function " + ad + r"\((.*?)\)\{(.*?)\n\}", kaynak, re.S)
    assert m, f"{ad} bulunamadı"
    return m.group(0)


# ===================================================== 1. Hoca süzgeci & tercihi
def test_HOCA_suzgeci_ve_tercih_yardimcilari_mevcut():
    assert 'id="candHoca"' in KAYNAK
    assert 'id="hocaSecici"' in KAYNAK
    assert 'data-hoca-tercih="iste"' in KAYNAK
    assert 'data-hoca-tercih="kacin"' in KAYNAK
    assert "hocaRozet(section.instructor)" in _js_fn("optionRow")
    assert "hocaRozet(s.instructor)" in _js_fn("mevcutSube")
    fc = _js_fn("filteredCandidates")
    assert 'FILT.hoca === "__ISTENEN__"' in fc
    assert 'FILT.hoca === "__KACINILMAYAN__"' in fc


def test_HOCA_eslesme_mantigi_python_ile_tutarli():
    if not shutil.which("node"):
        pytest.skip("node yok")
    kod = "\n".join([
        _js_fn("hocaNormalize"),
        _js_fn("hocaListesindeMi"),
        """
        const res = [
          hocaListesindeMi("FEZA BUZLUCA", ["buzluca"]),
          hocaListesindeMi("Şule Itır Satoğlu", ["şule itır"]),
          hocaListesindeMi("Ali Veli", [""]),
          hocaListesindeMi("", ["ali"]),
          hocaListesindeMi("Ahmet Yılmaz", ["Mehmet"]),
        ];
        console.log(JSON.stringify(res));
        """,
    ])
    r = subprocess.run(["node", "-e", kod], capture_output=True, text=True, check=True)
    assert json.loads(r.stdout) == [True, True, False, False, False]


# ===================================================== 2. Dönem içi puan & final hedefi
def test_DONEM_PUAN_hesabi_ve_baraj_kurallari():
    if not shutil.which("node"):
        pytest.skip("node yok")
    esikler = re.search(r"const DP_ESIKLER = \[.*?\];", KAYNAK, re.S).group(0)
    kod = "\n".join([
        esikler,
        _js_fn("donemPuanHesapla"),
        """
        // Vize %40'tan 70 -> 28 puan. Final %60 bekleniyor. Baraj 40.
        const h1 = donemPuanHesapla({
          baraj: 40,
          bilesenler: [
            {ad: "Vize", agirlik: 40, puan: 70, final: false},
            {ad: "Final", agirlik: 60, puan: "", final: true},
          ],
        });
        // BB (70) -> (70 - 28)*100/60 = 70.0; DD (50) -> (50 - 28)*100/60 = 36.67 < baraj 40 -> baraj!
        // AA (85) -> (85 - 28)*100/60 = 95.0
        const o1 = {
          kazanilan: h1.kazanilan,
          kalan: h1.kalanAgirlik,
          bb: h1.gereken(70),
          dd: h1.gereken(50),
          aa: h1.gereken(85),
          imkansiz: h1.gereken(95),
        };
        // Final baraj altında (35 < 40) -> toplam yüksek olsa bile baraj altı (FF)
        const h2 = donemPuanHesapla({
          baraj: 40,
          bilesenler: [
            {ad: "Vize", agirlik: 50, puan: 100, final: false},
            {ad: "Final", agirlik: 50, puan: 35, final: true},
          ],
        });
        const o2 = {barajAlti: h2.barajAlti, harf: h2.tahminiHarf, dd: h2.gereken(50)};
        // Tümü notlu, baraj üstü -> tahmini harf BB
        const h3 = donemPuanHesapla({
          baraj: 40,
          bilesenler: [
            {ad: "Vize", agirlik: 40, puan: 75, final: false},
            {ad: "Final", agirlik: 60, puan: 70, final: true},
          ],
        });
        const o3 = {kazanilan: h3.kazanilan, harf: h3.tahminiHarf, bb: h3.gereken(70)};
        console.log(JSON.stringify({o1, o2, o3}));
        """,
    ])
    r = subprocess.run(["node", "-e", kod], capture_output=True, text=True, check=True)
    d = json.loads(r.stdout)
    assert d["o1"]["kazanilan"] == pytest.approx(28.0)
    assert d["o1"]["kalan"] == pytest.approx(60.0)
    assert d["o1"]["bb"]["durum"] == "gerekli"
    assert d["o1"]["bb"]["deger"] == pytest.approx(70.0)
    assert d["o1"]["dd"]["durum"] == "baraj"
    assert d["o1"]["dd"]["deger"] == pytest.approx(40.0)
    assert d["o1"]["aa"]["durum"] == "gerekli"
    assert d["o1"]["aa"]["deger"] == pytest.approx(95.0)
    assert d["o1"]["imkansiz"]["durum"] == "imkansiz"
    assert d["o2"]["barajAlti"] is True
    assert d["o2"]["harf"] == "FF"
    assert d["o2"]["dd"]["durum"] == "imkansiz"
    assert d["o3"]["kazanilan"] == pytest.approx(72.0)
    assert d["o3"]["harf"] == "BB"
    assert d["o3"]["bb"]["durum"] == "tamam"


def test_DONEM_PUAN_arayuz_ogeleri_mevcut():
    assert 'id="donemPuanBody"' in KAYNAK
    assert "renderDonemPuan();" in KAYNAK
    assert 'id="dpAcBtn"' in KAYNAK
    assert 'id="dpTakvimAktar"' in KAYNAK
    assert 'id="dpSenaryoAktar"' in KAYNAK


# ===================================================== 3. Tam yedek (IndexedDB + localStorage)
def test_TAM_YEDEK_yerel_anahtarlar_web_ve_ui_eslesiyor():
    m_ui = re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[(.*?)\];", KAYNAK, re.S)
    m_app = re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[(.*?)\];", APP_JS, re.S)
    assert m_ui and m_app
    k_ui = re.findall(r'"([^"]+)"', m_ui.group(1))
    k_app = re.findall(r'"([^"]+)"', m_app.group(1))
    assert k_ui == k_app
    for zorunlu in ("devam", "kisiselTarihler", "donemPuan", "notSenaryo", "izgaraYogunluk"):
        assert zorunlu in k_ui
    assert "yedek.yerel" in APP_JS
    assert "yerelVeriKutusu" in KAYNAK


def test_YEREL_YEDEK_dogrulama_bilinmeyen_alani_reddeder():
    if not shutil.which("node"):
        pytest.skip("node yok")
    anahtar = re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[.*?\];", KAYNAK, re.S).group(0)
    kod = "\n".join([
        anahtar,
        _js_fn("yerelVeriOzet"),
        _js_fn("yerelVeriOku"),
        """
        const iyi = yerelVeriOku(JSON.stringify({
          tur: "itucap-tarayici-yedek", surum: 1, tarih: "2026-12-04T00:00:00Z",
          yerel: {
            devam: JSON.stringify({"202610": {"MAT 103E": {d: {}}}}),
            kisiselTarihler: JSON.stringify([{id: "1", baslik: "Vize"}]),
            donemPuan: JSON.stringify({"MAT 103E": {baraj: 40, bilesenler: []}}),
          },
        }));
        let kotuHata = "";
        try{
          yerelVeriOku(JSON.stringify({
            tur: "itucap-tarayici-yedek", surum: 1,
            yerel: {devam: "{}", gelecekAlan: 1},
          }));
        }catch(e){ kotuHata = e.message; }
        console.log(JSON.stringify({ozet: iyi.ozet, kotuHata}));
        """,
    ])
    r = subprocess.run(["node", "-e", kod], capture_output=True, text=True, check=True)
    d = json.loads(r.stdout)
    assert d["ozet"]["devamSayi"] == 1
    assert d["ozet"]["takvimSayi"] == 1
    assert d["ozet"]["puanSayi"] == 1
    assert "bozuk" in d["kotuHata"]             # Faz 267: bilinmeyen alan değil, bozuk değer durduruyor


# ===================================================== 4. Sıkı / Rahat ızgara görünümü
def test_IZGARA_yogunluk_anahtari_ve_wcag_tabani():
    assert 'id="gridYogunluk"' in KAYNAK
    assert 'data-yogunluk="rahat"' in KAYNAK
    assert 'data-yogunluk="siki"' in KAYNAK
    assert 'localStorage_set("izgaraYogunluk"' in KAYNAK
    # Sıkı kip hücre yüksekliği WCAG 2.2 AA 2.5.8 tabanından (var(--hit-min) = 24px) küçük olmamalı.
    assert 'table.grid[data-yogunluk="siki"] td{height:var(--hit-min)' in KAYNAK


# ===================================================== 5. Çeviri ve veri yaşı kapsamı
def test_CEVIRI_faz172_ve_veri_yasi_dun():
    p = CEV.paket()
    for tr in ("Rahat", "Sıkı", "Tüm hocalar", "Tercih edilen hocalar",
               "Dönem içi puan ve final hedefi", "Tam yedek indir", "Duvar kâğıdı"):
        assert tr in p["tam"], f"TAM sözlüğünde eksik: {tr}"
    kaliplar = p["kaliplar"]
    assert any(re.match(k, "şube/kontenjan verisi dün tazelendi (03.12.2026 19:27)")
               for k, _ in kaliplar)
    assert any(re.match(k, "şube/kontenjan verisi 3 gün önce tazelendi (01.12.2026 10:00)")
               for k, _ in kaliplar)
    assert "Pencereyi kapat" in p["tam"]
    assert "Yedekten yükle…" in p["tam"]


def test_HER_PENCEREDE_sol_ust_kapat_x_dugmesi():
    dialoglar = re.findall(r"<dialog\b[^>]*>.*?</dialog>", KAYNAK, re.S)
    assert len(dialoglar) == 5                               # Faz 271: temaDlg
    for dlg in dialoglar:
        assert 'class="dlgx"' in dlg
        assert 'aria-label="Pencereyi kapat">×</button>' in dlg
    assert ".dlgx{position:absolute;top:var(--sp-3);left:var(--sp-3)" in KAYNAK
    assert 'd.querySelectorAll(".dlgx").forEach(x => x.addEventListener("click", () => d.close()));' in KAYNAK

