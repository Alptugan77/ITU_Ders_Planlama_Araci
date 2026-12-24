"""Simgelerin geometrisi — TEK KAYNAK (Faz 154, 275).

İki simge var, ikisi de aynı dört şekille çiziliyor:

* **"ari"** — uygulama simgesi (Faz 275). Kullanıcı (24.12.2026): *"can you
  also create arı themed logos too"*, sonra *"the name and main function is
  ders planlama aracı so design accordingly"*; dört turdan **"petek gözünün
  çevresinde uçan arı"**yı seçti. Yol bir petek gözü: uçulan kısım düz çizgi,
  kalanı nokta (mezuniyete ilerleme); içinde haftanın üç ders bloğu. Ana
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
Eğriler (arının gövdesi, altıgenin köşesi, kepin alt kenarı) nokta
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
# Yol: sivri tepeli altıgen; alt köşenin solundan başlayıp saat yönünde.
_YX, _YY, _YR, _YKOSE = 250, 300, 178, 40
UCULAN = 0.575                                       # düz çizginin payı
_KALAN = (0.722, 0.788, 0.853, 0.913)                # noktaların yoldaki yeri
# İçindeki ders blokları: x, üst, alt, renk.
_DERSLER = [(166, 284, 378, "anadal"), (222, 306, 410, "cap"), (278, 306, 362, "beyaz")]
# Arı: merkez, ölçek, eğim (derece); gövde birim çizimde 300 uzun.
_ARI = (318, 190, 0.80, 10)
_ARA = 18                                            # arının çevresindeki boşluk


def _don(nok: list[tuple], cx: float, cy: float, k: float, derece: float) -> list[tuple]:
    t = math.radians(derece)
    c, s = math.cos(t), math.sin(t)
    return [(cx + k * (x * c - y * s), cy + k * (x * s + y * c)) for x, y in nok]


def _elips(cx: float, cy: float, a: float, b: float, derece: float, n: int = 32) -> list[tuple]:
    return _don([(a * math.cos(2 * math.pi * i / n), b * math.sin(2 * math.pi * i / n))
                 for i in range(n)], cx, cy, 1, derece)


def _altigen_yol() -> list[tuple]:
    """Köşeleri yuvarlak altıgen, alt köşeden başlayan kapalı yol."""
    kose = [(_YX + _YR * math.sin(a), _YY - _YR * math.cos(a))
            for a in (math.pi * i / 3 for i in range(3, 9))]
    out = []
    for i, (x, y) in enumerate(kose):
        uc = []
        for kx, ky in (kose[i - 1], kose[(i + 1) % 6]):
            t = _YKOSE / math.tan(math.pi / 3) / math.dist((kx, ky), (x, y))
            uc.append((x + (kx - x) * t, y + (ky - y) * t))
        for a in (0, .25, .5, .75, 1):
            out.append(tuple((1 - a) ** 2 * uc[0][e] + 2 * a * (1 - a) * (x, y)[e] + a * a * uc[1][e]
                             for e in (0, 1)))
    # Alt köşenin yayı ikiye bölünüyor: yol yayın bitiminde başlasın.
    return out[4:] + out[:5]


def _yolda(yol: list[tuple], pay: float) -> tuple[int, tuple]:
    """Yolun `pay` kadarındaki nokta ve o noktadan önceki köşe sayısı."""
    uzun = [math.dist(a, b) for a, b in zip(yol, yol[1:], strict=False)]
    kalan = pay * sum(uzun)
    for i, u in enumerate(uzun):
        if kalan <= u:
            a, b = yol[i], yol[i + 1]
            return i + 1, tuple(a[e] + (b[e] - a[e]) * kalan / u for e in (0, 1))
        kalan -= u
    return len(yol), yol[-1]


def _yari_boy(x: float) -> float:
    """Gövdenin x'teki yarı kalınlığı (−150 kuyruk .. 150 baş): kuyruğa
    doğru sivrilen yumurta."""
    if abs(x) >= 150:
        return 0.0
    return 104 * math.sqrt(1 - (x / 150) ** 2) * (1 - 0.26 * (1 - (x + 150) / 300) ** 1.6)


def _serit(sol: float, sag: float, bombe: float = 30, n: int = 14) -> list[tuple]:
    """Gövdenin `sol`..`sag` arasındaki şeridi; kenarları başa doğru bombeli.
    Kenar x = k + bombe·(1 − (y/tepe)²); gövdenin dışına taşan yer kenara iner."""
    tepe = max(_yari_boy(x) for x in range(-150, 151))

    def kenar(k: float) -> list[tuple]:
        nok = []
        for i in range(n + 1):
            v = -1 + 2 * i / n                       # −1 üst .. 1 alt
            # Kenarın gövdeyle kesiştiği yükseklik (üst ve alt simetrik).
            y0, y1 = 0.0, tepe
            for _ in range(30):
                y = (y0 + y1) / 2
                x = k + bombe * (1 - (y / tepe) ** 2)
                y0, y1 = (y, y1) if y < _yari_boy(x) else (y0, y)
            y = v * y0
            nok.append((k + bombe * (1 - (y / tepe) ** 2), y))
        return nok

    def cevre(x0: float, x1: float, yon: int) -> list[tuple]:
        # Başın ucunda gövde dik iniyor: orada noktalar sıklaşıyor.
        return [(x, yon * _yari_boy(x)) for x in
                (x0 + (x1 - x0) * math.sin(math.pi / 2 * i / n) for i in range(1, n))]

    if sol <= -150:                                  # kuyruk
        s = kenar(sag)
        ust = cevre(s[0][0], -150, -1)
        return s[::-1] + ust + [(-150, 0)] + [(x, -y) for x, y in reversed(ust)]
    a = kenar(sol)
    if sag >= 150:                                   # baş
        ust = cevre(a[0][0], 150, -1)
        return a[::-1] + ust + [(150, 0)] + [(x, -y) for x, y in reversed(ust)]
    b = kenar(sag)
    ara = [(x, -_yari_boy(x)) for x in
           (a[0][0] + (b[0][0] - a[0][0]) * i / 4 for i in range(1, 4))]
    return a[::-1] + ara + b + [(x, -y) for x, y in reversed(ara)]


def _ham_ari() -> list[tuple]:
    yol = _altigen_yol()
    i, uc = _yolda(yol, UCULAN)
    sek: list[tuple] = [("cizgi", yol[:i] + [uc], 36, "beyaz")]
    sek += [("daire", *_yolda(yol, pay)[1], 14.5, "beyaz") for pay in _KALAN]
    sek += [("rect", x, u, 44, a - u, 13, r) for x, u, a, r in _DERSLER]

    def T(nok):
        return _don(nok, *_ARI)
    k = _ARI[2]
    sek += [("poly", T(_elips(-82, -112, 40, 74, -46)), "arkakanat"),
            ("poly", T(_elips(-12, -134, 50, 84, -16)), "beyaz")]
    # Gövdenin çevresindeki boşluk, kanatlardan ve yoldan ayırıyor.
    n = 24
    ust = [(-x, -_yari_boy(x)) for x in (150 * math.cos(math.pi * j / n) for j in range(n + 1))]
    ust = [(-x, y) for x, y in ust]
    sek.append(("poly", T([(x * (1 + _ARA / 150), y * (1 + _ARA / 110))
                           for x, y in ust + [(x, -y) for x, y in reversed(ust[1:-1])]]), "zemin"))
    # Duyargalar: birer karesel eğri, ucunda top.
    for a, b, c in (((84, -84), (92, -138), (132, -146)), ((116, -62), (134, -104), (178, -104))):
        egri = [tuple((1 - t) ** 2 * a[e] + 2 * t * (1 - t) * b[e] + t * t * c[e] for e in (0, 1))
                for t in (j / 8 for j in range(9))]
        sek += [("cizgi", T(egri), 13 * k, "bal"), ("daire", *T([c])[0], 14 * k, "bal")]
    sek += [("poly", T(_serit(-190, -116, 26)), "bal"), ("poly", T(_serit(-82, -34)), "bal"),
            ("poly", T(_serit(-4, 200)), "bal"), ("daire", *T([(92, -14)])[0], 17 * k, "goz")]
    # Kanat ucu ile yolun alt ucu, duyarga ile yolun sol kenarı ortalanıyor.
    return [_tasi(s, 0.93, -12, 5) for s in sek]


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


def _yuvarlat(v, basamak: int):
    if isinstance(v, (int, float)):
        return round(v, basamak)
    return [(round(x, basamak), round(y, basamak)) for x, y in v] if isinstance(v, list) else v


def sekiller(olcek: float = 1.0, ad: str = "ari") -> list[tuple]:
    """Şekiller, 512 tabanında, görünür içerik merkezde. `olcek` < 1 içeriği
    merkeze doğru küçültür (maskable simgenin güvenli dairesi için).
    "ari" eğri dolu: onda bir birim yetiyor, sayfada daha az yer tutuyor."""
    ham, basamak = {"ari": (_ham_ari, 1), "bloklar": (_ham_bloklar, 2)}[ad]
    return [tuple(_yuvarlat(v, basamak) for v in _tasi(s, olcek, 0, 0)) for s in ham()]


def renkler(ad: str = "ari") -> dict[str, str]:
    """Simgenin renkleri — görünümden bağımsız (simge her yerde aynı).

    "ari": Arı görünümünün balı, koyu kahvesi ve gündüz anadal petrolü; ders
    blokları o görünümün gece tonları.
    "bloklar": zemin gündüz lacivert; veri renkleri gece tonları (koyu
    zeminde gündüz tonları kararıyor). `bos` beyazın lacivert üstünde %15'i —
    boş saat ve halkanın izi; `kepgolge` kepin gövdesi (laciverdin açığı)."""
    if ad == "ari":
        return {"zemin": "#00707A", "bal": "#FFBF1F", "goz": "#241B08", "beyaz": "#FFFFFF",
                "arkakanat": "#CFE9EA", "anadal": "#6CD3DA", "cap": "#FF9DBD"}
    r = {ad_: (g, d) for ad_, g, d, _ in TASARIM.RENKLER}
    return {"zemin": r["seal"][1], "anadal": r["anadal"][0], "cap": r["cap"][0],
            "beyaz": "#FFFFFF", "bos": "#3F659D", "kepgolge": "#5A7DB3"}
