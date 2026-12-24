"""Faz 275 — Arı simgesi: petek gözünün çevresinde uçan arı uygulama simgesi oldu.

Faz 154'ün "bloklar" simgesi öteki görünümlerin üst çubuğunda duruyor.
Bkz. docs/faz275-ari-simge.md.
"""
import io
import re
import sys

import pytest

from itucap import simge_sekli as S, ui as UI


def _isik(h: str) -> float:
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def _kontrast(a: str, b: str) -> float:
    x, y = sorted((_isik(a), _isik(b)))
    return (y + 0.05) / (x + 0.05)


def test_SIMGE_ari_yol_ve_ders_bloklari():
    sek = S.sekiller()
    # Üç ders bloğu, üç ayrı renk ve boyda: haftalık program.
    blok = [s for s in sek if s[0] == "rect"]
    assert len({s[-1] for s in blok}) == 3 and len({s[4] for s in blok}) == 3
    # Yol: uçulan kısım tek düz çizgi, kalanı nokta; yarıdan çoğu uçulmuş.
    assert len([s for s in sek if s[0] == "cizgi" and s[-1] == "beyaz"]) == 1
    assert len([s for s in sek if s[0] == "daire" and s[-1] == "beyaz"]) == 4
    assert 0.5 < S.UCULAN < 1
    # Gövde üç şerit; göz arının üstünde, en son çiziliyor.
    assert len([s for s in sek if s[0] == "poly" and s[-1] == "bal"]) == 3
    assert sek[-1][-1] == "goz"


def test_NOKTALAR_arinin_ve_cizginin_disinda():
    """Kalan yolun noktaları ne gövdenin altında kalsın ne çizgiye değsin."""
    sek = S.sekiller()
    nokta = [s for s in sek if s[0] == "daire" and s[-1] == "beyaz"]
    bosluk = next(s[1] for s in sek if s[0] == "poly" and s[-1] == "zemin")
    cizgi = next(s for s in sek if s[0] == "cizgi" and s[-1] == "beyaz")
    for _, x, y, r, _ in nokta:
        assert min(((x - a) ** 2 + (y - b) ** 2) ** .5 for a, b in bosluk) > r
        assert min(((x - a) ** 2 + (y - b) ** 2) ** .5 for a, b in cizgi[1]) > r + cizgi[2] / 2


def test_RENKLER_zeminden_ayriliyor():
    """Metin dışı öğe: 3:1 (WCAG 1.4.11). Göz balın üstünde duruyor."""
    r = S.renkler()
    for ad in ("bal", "beyaz", "arkakanat", "anadal", "cap"):
        assert _kontrast(r[ad], r["zemin"]) >= 2.995, ad
    assert _kontrast(r["goz"], r["bal"]) >= 7


def test_SEKME_boyunda_ari_ve_yol_secilir():
    """16 px'te arının balı ve yolun beyazı hâlâ kendi renginde pikseller."""
    Image = pytest.importorskip("PIL.Image")
    sys.path.insert(0, str(UI.SIMGE_DIZINI.parents[2] / "tools"))
    try:
        import simge_uret as U
    finally:
        sys.path.pop(0)
    im = Image.open(io.BytesIO(U.png(16))).convert("RGB")
    pik = [im.getpixel((x, y)) for x in range(16) for y in range(16)]

    def yakin(h: str) -> int:
        c = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
        return sum(max(abs(a - b) for a, b in zip(p, c)) < 60 for p in pik)
    r = S.renkler()
    assert yakin(r["bal"]) >= 12 and yakin(r["beyaz"]) >= 8


def test_UST_CUBUK_gorunume_gore_tek_simge():
    html = UI.render({})
    i = html.index('<span class="adsimge"')
    parca = html[i:html.index("</span>", i)]
    assert re.findall(r'class="s-(\w+)"', parca) == list(S.ADLAR)
    assert (':root[data-tasarim="ari"] .adsimge .s-bloklar,'
            ':root:not([data-tasarim="ari"]) .adsimge .s-ari{display:none}') in html
