"""Faz 193 — hata bildir / öneri gönder."""
from __future__ import annotations

import re

from itucap import ceviri, config
from itucap import ui as UI


def _fn(ad: str) -> str:
    k = UI.kaynak()
    i = k.index(f"function {ad}(")
    return k[i:k.index("\n}\n", i)]


def test_baglanti_tek_yerde():
    L = config.DIS_BAGLANTILAR["geriBildirim"]
    assert L["url"].startswith("https://github.com/") and L["url"].endswith("/issues/new")
    assert "(DATA.links || {}).geriBildirim" in _fn("geriBildirimAdresi")


def test_teshiste_kisisel_veri_yok():
    """Teşhis yalnız ortam bilgisi okuyor: not, ders, CRN, plan, transkript yok."""
    f = _fn("geriBildirimTeshis")
    for yasak in ("sel", "picks(", "DATA.gpa", "DATA.savedPicks", "transcript", "crn", "DATA.roadmap",
                  "DATA.credits", "kisiselTarihler", "devam"):
        assert yasak not in f, yasak
    assert "JS_HATALARI" in f and "navigator.userAgent" in f


def test_hata_tamponu_sinirli_ve_sorgusuz():
    k = UI.kaynak()
    i = k.index("function jsHatasiKaydet(")
    f = k[i:k.index("\n}\n", i)]
    assert 'split("?")[0]' in f and "JS_HATALARI.length > 10" in f
    assert 'window.addEventListener("error"' in k and '"unhandledrejection"' in k


def test_giris_noktalari():
    k = UI.kaynak()
    assert 'id="geriBildirimBtn"' in k
    # Faz 202: palet ve Araçlar görünümü aynı `ARACLAR` kaydından okuyor.
    assert re.search(r'ad: "Hata bildir / öneri gönder", ac: \(\) => geriBildirimDialog\(\)', k)
    assert 'gb.onclick = () => geriBildirimDialog()' in k      # Faz 252: olay nesnesi "tür" sanılmasın


def test_adres_uzunlugu_kirpiliyor_ve_yeni_sekme():
    f = _fn("geriBildirimAdresi")
    assert ".slice(0, 6000)" in f and "encodeURIComponent" in f
    d = _fn("geriBildirimDialog")
    assert 'target="_blank" rel="noopener noreferrer"' in d


def test_ingilizce():
    tam = ceviri.paket()["tam"]
    for t in ("Hata bildir / öneri gönder", "GitHub'da bildir", "Metni kopyala",
              "Ne oldu? Ne bekliyordunuz?", "Gönderilecek metin"):
        assert t in tam, t
