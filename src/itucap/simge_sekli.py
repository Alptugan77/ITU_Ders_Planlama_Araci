"""Simgelerin geometrisi — TEK KAYNAK (Faz 154, 275).

İki simge var, ikisi de aynı dört şekille çiziliyor:

* **"ari"** — uygulama simgesi (Faz 275). Kullanıcı (24.12.2026): *"can you
  also create arı themed logos too"*. Petekten yapılmış arı: gövde ve iki
  kanat aynı altıgen göz; gövdedeki şeritler zeminin görünen aralığı. Ana
  ekran, sekme simgesi, program resminin köşesi ve Arı görünümünün üst çubuğu.
* **"bloklar"** — Faz 154'ün simgesi: üç gün sütununda ders blokları, sağ
  üstte kepli rozet, çevresinde dörtte üçü dolu halka. Öteki görünümlerin üst
  çubuğunda duruyor. Kullanıcı (03.12.2026): *"also can you change the icon
  show me different options for me to chose from try to design simple but
  understandable icon/logo"*.

Üreteç (`tools/simge_uret.py`: SVG/PNG), üst çubuk (ui.py) ve program
resminin köşesi (tuval) aynı listeyi çiziyor.

Şekiller 512 tabanında, `olcek` ile merkeze doğru küçülüyor:
    ("rect",   x, y, g, h, köşe, renk)
    ("poly",   [(x, y), ...], renk)
    ("cizgi",  [(x, y), ...], kalınlık, renk)   # yuvarlak uç ve dönüş
    ("daire",  cx, cy, r, renk)
Eğriler (altıgenin yuvarlak köşesi, kepin alt kenarı, halka yayı) nokta
dizisine açılıyor; böylece üç çizici de (SVG, Pillow, tuval) yalnız bu dört
şekli biliyor. Renk bir AD (`renkler()` anahtarı). `zemin` renkli şekiller
boşluk açıyor: zeminle aynı, görünmüyor.
"""
from __future__ import annotations

import math

from . import tasarim as TASARIM

ADLAR = ("ari", "bloklar")

# --- "bloklar" (Faz 154) ---------------------------------------------------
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


def _ham_bloklar() -> list[tuple]:
    sek: list[tuple] = [("rect", x, u, _SUTUN, a - u, _KOSE, r) for x, u, a, r in _BLOKLAR]
    sek += [("daire", _RX, _RY, _R + 22, "zemin"),      # bloklardan ayıran boşluk
            ("daire", _RX, _RY, _R + 11, "bos"),        # halkanın izi
            ("daire", _RX, _RY, _R, "beyaz")]
    yr = _R + 4
    yay = [(_RX + yr * math.sin(2 * math.pi * ILERLEME * i / 36),
            _RY - yr * math.cos(2 * math.pi * ILERLEME * i / 36)) for i in range(37)]
    sek.append(("cizgi", yay, 14, "anadal"))
    sek += _kep(_RX, _RY - 2, 0.84)
    return [_tasi(s, 1.0, _DX, _DY) for s in sek]


# --- "ari" (Faz 275) -------------------------------------------------------
# Gövde: düz tepeli altıgen, üç şerit; kanatlar aynı altıgenin küçüğü.
_AX, _AY, _AR = 256, 308, 135.8
_ARALIK = 24.2                                       # şeritlerin arası
_KANAT = (139.5, 115.3, 80)                          # gövdeden dx, dy; yarıçap


def _altigen(cx: float, cy: float, r: float) -> list[tuple]:
    h = r * math.sqrt(3) / 2
    return [(cx + r, cy), (cx + r / 2, cy + h), (cx - r / 2, cy + h),
            (cx - r, cy), (cx - r / 2, cy - h), (cx + r / 2, cy - h)]


def _yuvarla(nok: list[tuple], yaricap: list[float], adim: int = 4) -> list[tuple]:
    """Çokgenin köşelerini yuvarlatır; `yaricap` köşe başına."""
    out = []
    for i, ((x, y), r) in enumerate(zip(nok, yaricap)):
        a, b = nok[i - 1], nok[(i + 1) % len(nok)]
        la, lb = math.dist(a, (x, y)), math.dist(b, (x, y))
        ua, ub = ((a[0] - x) / la, (a[1] - y) / la), ((b[0] - x) / lb, (b[1] - y) / lb)
        yarim = math.acos(max(-1.0, min(1.0, ua[0] * ub[0] + ua[1] * ub[1]))) / 2
        t = min(r / math.tan(yarim), la / 2, lb / 2)
        p, q = (x + ua[0] * t, y + ua[1] * t), (x + ub[0] * t, y + ub[1] * t)
        for k in range(adim + 1):
            s = k / adim
            out.append(tuple((1 - s) ** 2 * p[e] + 2 * s * (1 - s) * (x, y)[e] + s * s * q[e]
                             for e in (0, 1)))
    return out


def _ham_ari() -> list[tuple]:
    sek: list[tuple] = []
    dx, dy, kr = _KANAT
    for yon in (-1, 1):
        sek.append(("poly", _yuvarla(_altigen(_AX + yon * dx, _AY - dy, kr), [16.7] * 6), "kanat"))
        # Duyarga: gövdenin altından çıkıyor, iki kırıkla dışa dönüyor.
        sek.append(("cizgi", [(_AX + yon * u, _AY - v)
                              for u, v in ((27.9, 111.6), (35.3, 165.5), (57.7, 191.6))], 14.9, "bal"))
        sek.append(("daire", _AX + yon * 59.5, _AY - 193.4, 15.8, "bal"))
    sek.append(("poly", _yuvarla(_altigen(_AX, _AY, _AR + 18.6), [22.3] * 6), "zemin"))
    h = _AR * math.sqrt(3) / 2
    kalin = (2 * h - 2 * _ARALIK) / 3
    ust, alt = kalin / 2, h - kalin                  # orta ve dış şeridin kenarı (merkezden)

    def en(v: float) -> float:                       # altıgenin yarı eni, merkezden v uzakta
        return _AR - abs(v) / math.sqrt(3)

    dis = [(en(h), h), (en(alt), alt), (-en(alt), alt), (-en(h), h)]
    orta = [(_AR, 0), (en(ust), ust), (-en(ust), ust), (-_AR, 0), (-en(ust), -ust), (en(ust), -ust)]
    for nok, kose in (([(x, -y) for x, y in dis], [22.3, 4, 4, 22.3]),
                      (orta, [22.3, 4, 4, 22.3, 4, 4]), (dis, [22.3, 4, 4, 22.3])):
        sek.append(("poly", _yuvarla([(_AX + x, _AY + y) for x, y in nok], kose), "bal"))
    return sek


def _tasi(s: tuple, k: float, dx: float, dy: float) -> tuple:
    """Şekli merkeze göre `k` ile ölçekler, sonra kaydırır."""
    def p(x, y):
        return (256 + (x - 256) * k + dx, 256 + (y - 256) * k + dy)
    if s[0] == "rect":
        return ("rect", *p(s[1], s[2]), s[3] * k, s[4] * k, s[5] * k, s[6])
    if s[0] == "poly":
        return ("poly", [p(*q) for q in s[1]], s[2])
    if s[0] == "cizgi":
        return ("cizgi", [p(*q) for q in s[1]], s[2] * k, s[3])
    return ("daire", *p(s[1], s[2]), s[3] * k, s[4])


def _yuvarlak_sayi(v):
    if isinstance(v, (int, float)):
        return round(v, 2)
    return [(round(x, 2), round(y, 2)) for x, y in v] if isinstance(v, list) else v


def sekiller(olcek: float = 1.0, ad: str = "ari") -> list[tuple]:
    """Şekiller, 512 tabanında, görünür içerik merkezde. `olcek` < 1 içeriği
    merkeze doğru küçültür (maskable simgenin güvenli dairesi için)."""
    ham = {"ari": _ham_ari, "bloklar": _ham_bloklar}[ad]()
    return [tuple(_yuvarlak_sayi(v) for v in _tasi(s, olcek, 0, 0)) for s in ham]


def renkler(ad: str = "ari") -> dict[str, str]:
    """Simgenin renkleri — görünümden bağımsız (simge her yerde aynı).

    "ari": Arı görünümünün balı ve koyu kahvesi; iki rengin arası 10:1,
    16 px'te de ayrılıyor.
    "bloklar": zemin gündüz lacivert; veri renkleri gece tonları (koyu
    zeminde gündüz tonları kararıyor). `bos` beyazın lacivert üstünde %15'i —
    boş saat ve halkanın izi; `kepgolge` kepin gövdesi (laciverdin açığı)."""
    if ad == "ari":
        return {"zemin": "#241B08", "bal": "#FFBF1F", "kanat": "#FFFFFF"}
    r = {ad_: (g, d) for ad_, g, d, _ in TASARIM.RENKLER}
    return {"zemin": r["seal"][1], "anadal": r["anadal"][0], "cap": r["cap"][0],
            "beyaz": "#FFFFFF", "bos": "#3F659D", "kepgolge": "#5A7DB3"}
