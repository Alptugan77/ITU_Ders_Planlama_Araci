"""Faz 208 — sitede yedek hatırlatıcı."""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import ui as UI

K = UI.kaynak()
KOK = Path(__file__).resolve().parents[1]


def _blok() -> str:
    i = K.index("const YEDEK_HATIR_GUN")
    return K[i:K.index("function _yedekBugun(", i)]


def _karar(**o):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    temel = {"ders": 10, "sonYedek": "", "sonYedekDers": None, "ertele": "", "bugun": "2026-12-10"}
    temel.update(o)
    betik = _blok() + f"\nconsole.log(JSON.stringify(yedekHatirlatmaDurumu({json.dumps(temel)})));"
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_veri_yoksa_hatirlatmaz():
    assert _karar(ders=0) is None


def test_hic_yedek_yoksa():
    assert _karar() == {"neden": "hic", "gun": 0}


def test_yeni_yedek_ve_ayni_ders_sayisi_sessiz():
    assert _karar(sonYedek="2026-12-01T10:00:00Z", sonYedekDers=10) is None


def test_ders_sayisi_degisince():
    assert _karar(sonYedek="2026-12-08T10:00:00Z", sonYedekDers=8) == {"neden": "degisti", "gun": 2}


def test_otuz_gunden_eski():
    assert _karar(sonYedek="2026-11-10T10:00:00Z", sonYedekDers=10) == {"neden": "eski", "gun": 30}
    assert _karar(sonYedek="2026-11-11T10:00:00Z", sonYedekDers=10) is None


def test_ertele_gunune_kadar_sessiz():
    assert _karar(ertele="2026-12-15") is None
    assert _karar(ertele="2026-12-10") == {"neden": "hic", "gun": 0}


def test_eski_kayitta_ders_sayisi_yoksa_yalniz_sure():
    assert _karar(sonYedek="2026-12-01T10:00:00Z", sonYedekDers=None) is None


def test_baglanti_yalniz_sitede_tek_bildirim():
    i = K.index("function renderYedekHatir(")
    f = K[i:K.index("\n}\n", i)]
    assert "siteMi()" in f and "heroDuruyor" in f
    # Faz 233: yenilikler artık şerit değil (üst çubuk düğmesi).
    for s in ("#yeniDonem", "#notSonrasi", "#kayitDenetim"):
        assert s in f
    # öbür şeritler çizildikten SONRA çağrılıyor
    a = K.index("renderYeniDonem();        // Faz 140")
    assert K.index("renderYedekHatir();", a) > a
    assert 'id="yedekHatir"' in K


def test_indirme_kaydediliyor_ve_yedege_girmiyor():
    app = (KOK / "web" / "app.js").read_text(encoding="utf-8")
    assert 'new CustomEvent("itucap-yedek-indi")' in app
    assert 'window.addEventListener("itucap-yedek-indi"' in K
    i = app.index("const YEDEK_YEREL_ANAHTARLAR = [")
    liste = app[i:app.index("];", i)]
    for k in ("sonYedek", "yedekErtele"):
        assert f'"{k}"' not in liste, k


def test_ingilizce():
    tam = ceviri.paket()["tam"]
    for t in ("Verilerinizin yedeği yok", "Son yedekten sonra dersleriniz değişti", "Yedek indir",
              "Sonra hatırlat", "Verileriniz yalnızca bu tarayıcıda; tarayıcı verisi silinirse kaybolur."):
        assert t in tam, t
    assert any(k == r"^Son yedek (\d+) gün önce$" for k, _ in ceviri.paket()["kaliplar"])
