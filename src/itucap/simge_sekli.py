"""Uygulama simgesinin geometrisi — TEK KAYNAK (Faz 154).

Kullanıcı (03.12.2026): *"also can you change the icon show me different
options for me to chose from try to design simple but understandable
icon/logo"*. Seçenekler `Claude outputs/f154-*.png`'de; kullanıcı haftalık
blokları mezuniyet kepiyle birleştirmeyi, sonra "bloklar + kep rozeti"ni ve
onun **"İlerleme halkası"** halini seçti: üç gün sütununda ders blokları
(anadal, beyaz, ÇAP rengi, boş saat); sağ üstte beyaz yuvarlak rozette
lacivert kep, rozetin çevresinde dörtte üçü dolu yeşil bir halka —
mezuniyete doğru ilerleme.

Eskiden geometri iki yerde yazılıydı (`tools/simge_uret.py` BLOKLAR ve
`ui.py` SIMGE_BLOKLAR, bir test ikisini karşılaştırıyordu). Artık şekil
listesi burada; üreteç (SVG/PNG) ve program resminin köşesindeki küçük simge
(ui.py, tuval) aynı listeyi çiziyor.

Şekiller 512 tabanında, `olcek` ile merkeze doğru küçülüyor:
    ("rect",   x, y, g, h, köşe, renk)
    ("poly",   [(x, y), ...], renk)
    ("cizgi",  [(x, y), ...], kalınlık, renk)   # yuvarlak uç ve dönüş
    ("daire",  cx, cy, r, renk)
Eğriler (kepin alt kenarı, halka yayı) nokta dizisine açılıyor; böylece üç
çizici de (SVG, Pillow, tuval) yalnız bu dört şekli biliyor. Renk bir AD
(`renkler()` anahtarı) — tasarım sistemi değişince simge kendiliğinden uyuyor.
`zemin` renkli şekiller rozetin çevresindeki boşluk: zeminle aynı, görünmüyor.
"""
from __future__ import annotations

import math

from . import tasarim as TASARIM

# Görünür içerik 96..459 × 53..416 tasarlandı; merkeze kaydırılıyor.
_DX, _DY = -21.5, 21.5
_SUTUN = 82
_BLOKLAR = [  # (x, üst, alt, renk)
    (96, 96, 276, "anadal"), (96, 300, 416, "bos"),
    (192, 96, 168, "bos"), (192, 192, 416, "beyaz"),
    (288, 260, 416, "cap"),
]
_KOSE = 20
# Rozet: merkez, iç yarıçap; halkanın doluluğu.
_RX, _RY, _R = 366, 146, 82
ILERLEME = 0.72


def _kep(cx: float, cy: float, k: float) -> list[tuple]:
    """Mezuniyet kepi; birim çizim (−90..90) `k` ile ölçekli."""
    def P(x, y):
        return (cx + x * k, cy + y * k)
    # Alt gövde: düz kenarlar + yarım elips taban (nokta dizisi).
    govde = [P(-52, 4), P(-52, 34)]
    govde += [P(-52 * math.cos(t), 34 + 28 * math.sin(t))
              for t in (math.pi * i / 12 for i in range(1, 12))]
    govde += [P(52, 34), P(52, 4), P(0, 26)]
    return [
        ("poly", govde, "kepgolge"),
        ("poly", [P(0, -40), P(90, -4), P(0, 32), P(-90, -4)], "zemin"),
        ("cizgi", [P(0, -4), P(66, 10), P(66, 48)], 8 * k, "cap"),
        ("daire", *P(66, 54), 10 * k, "cap"),
    ]


def _ham() -> list[tuple]:
    sek: list[tuple] = [("rect", x, u, _SUTUN, a - u, _KOSE, r) for x, u, a, r in _BLOKLAR]
    sek += [("daire", _RX, _RY, _R + 22, "zemin"),      # bloklardan ayıran boşluk
            ("daire", _RX, _RY, _R + 11, "bos"),        # halkanın izi
            ("daire", _RX, _RY, _R, "beyaz")]
    yr = _R + 4
    yay = [(_RX + yr * math.sin(2 * math.pi * ILERLEME * i / 36),
            _RY - yr * math.cos(2 * math.pi * ILERLEME * i / 36)) for i in range(37)]
    sek.append(("cizgi", yay, 14, "anadal"))
    sek += _kep(_RX, _RY - 2, 0.84)
    return sek


def sekiller(olcek: float = 1.0) -> list[tuple]:
    """Şekiller, 512 tabanında, görünür içerik merkezde. `olcek` < 1 içeriği
    merkeze doğru küçültür (maskable simgenin güvenli dairesi için)."""
    def p(x, y):
        return (round(256 + (x + _DX - 256) * olcek, 2), round(256 + (y + _DY - 256) * olcek, 2))

    def u(v):
        return round(v * olcek, 2)

    out: list[tuple] = []
    for s in _ham():
        if s[0] == "rect":
            out.append(("rect", *p(s[1], s[2]), u(s[3]), u(s[4]), u(s[5]), s[6]))
        elif s[0] == "poly":
            out.append(("poly", [p(*q) for q in s[1]], s[2]))
        elif s[0] == "cizgi":
            out.append(("cizgi", [p(*q) for q in s[1]], u(s[2]), s[3]))
        else:
            out.append(("daire", *p(s[1], s[2]), u(s[3]), s[4]))
    return out


def renkler() -> dict[str, str]:
    """Simgenin renkleri — temadan bağımsız (simge her yerde aynı).
    Zemin gündüz lacivert; veri renkleri gece tonları (koyu zeminde gündüz
    tonları kararıyor). `bos` beyazın lacivert üstünde %15'i — boş saat ve
    halkanın izi; `kepgolge` kepin gövdesi (laciverdin açığı)."""
    r = {ad: (g, d) for ad, g, d, _ in TASARIM.RENKLER}
    return {"zemin": r["seal"][1], "anadal": r["anadal"][0], "cap": r["cap"][0],
            "beyaz": "#FFFFFF", "bos": "#3F659D", "kepgolge": "#5A7DB3"}
