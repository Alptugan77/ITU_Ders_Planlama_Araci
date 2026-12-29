"""Faz 326 — İngilizce cümlede ders kodu yerine "\\1" yazıyordu.

Kalıpların karşılığı JavaScript biçiminde ("$1"); Python alışkanlığıyla yazılmış
"\\1" olduğu gibi ekrana çıkıyor. "Derslerimi gir" sayfasında yayındaydı:
"\\1 courses, \\2 credits".
"""
import re

import pytest

from itucap import ceviri as C


def test_KARSILIKLAR_javascript_biciminde():
    kotu = [(a, b) for a, b in C.KALIPLAR if isinstance(b, str) and re.search(r"\\\d", b)]
    assert kotu == [], "karşılıkta $1 yazılmalı"


def test_KARSILIKTAKI_her_obek_kalipta_var():
    kotu = []
    for a, b in C.KALIPLAR:
        if not isinstance(b, str):
            continue
        n = re.compile(a).groups
        # "$10" onuncu öbek yoksa "$1" + "0" (kalipUygula, Faz 304).
        for no in re.findall(r"\$(\d\d?)", b):
            if int(no) > n and int(no[0]) > n:
                kotu.append((a, b))
    assert kotu == []


@pytest.mark.parametrize("tr,en", [
    ("5 ders, 12 kredi", "5 courses, 12 credits"),
    ("1 ders, 3 kredi", "1 course, 3 credits"),
    ("1 ders kaydedildi", "1 course saved"),
    ("BLG 223E dersini çıkar", "Remove BLG 223E"),
    ("BLG 223 dersinin İngilizce şubesi", "English section of BLG 223"),
    ("saat ilan edilmemiş · A. Er", "time not announced · A. Er"),
])
def test_ORNEKLER(tr, en):
    """Sıradaki ilk eşleşen kalıp, `kalipUygula` gibi."""
    m, b = next((m, b) for a, b in C.KALIPLAR if (m := re.match(a, tr)))
    assert re.sub(r"\$(\d)", lambda x: m[int(x[1])], b) == en
