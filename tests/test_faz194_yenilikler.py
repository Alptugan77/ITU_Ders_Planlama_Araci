"""Faz 194 — "Yenilikler" şeridi ve penceresi."""
from __future__ import annotations

import re

from itucap import ceviri
from itucap import ui as UI

K = UI.kaynak()


def _girisler():
    i = K.index("const YENILIKLER = [")
    blok = K[i:K.index("\n];", i)]
    return re.findall(r'tarih: "(\d{4}-\d\d-\d\d)", faz: (\d+), baslik: "([^"]+)",\s*metin: "([^"]+)",\s*ac: "([^"]*)"', blok)


def test_girisler_en_yeni_ustte_ve_tam():
    g = _girisler()
    assert len(g) >= 5
    tarihler = [x[0] for x in g]
    assert tarihler == sorted(tarihler, reverse=True)


def test_ac_hedefi_var():
    """Her `ac` ya bir görünüm kimliği ya da kaynakta tanımlı bir pencere işlevi."""
    gorunumler = set(re.findall(r'\["([a-zA-Z]+Section|panels|setupbar)", "', K))
    for _, _, _, _, ac in _girisler():
        if not ac:
            continue
        assert ac in gorunumler or f"function {ac}(" in K, ac


def test_yeni_kullaniciya_gosterilmiyor_ve_kayit():
    i = K.index("function yenilikGorulen(")
    f = K[i:K.index("\n}\n", i)]
    assert "DATA.onboarding" in f and 'localStorage_set("yenilikGoruldu"' in f
    assert "YENILIK_PENCERE_GUN" in f
    assert "renderYenilikler();       // Faz 194" in K
    assert 'id="yenilikBtn"' in K          # Faz 233: şerit yerine düğme


def test_ingilizce_karsiliklar():
    tam = ceviri.paket()["tam"]
    for _, _, baslik, metin, _ in _girisler():
        assert baslik in tam, baslik
        assert " ".join(metin.split()) in tam, metin
    for t in ("Yenilikler",):
        assert t in tam
