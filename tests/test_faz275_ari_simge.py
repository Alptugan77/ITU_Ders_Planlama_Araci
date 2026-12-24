"""Faz 275 — Arı simgesi: petekten yapılmış arı uygulama simgesi oldu.

Faz 154'ün "bloklar" simgesi öteki görünümlerin üst çubuğunda duruyor.
Bkz. docs/faz275-ari-simge.md.
"""
import re

from itucap import simge_sekli as S, ui as UI


def _isik(h: str) -> float:
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def test_SIMGE_uc_serit_iki_kanat_ve_simetrik():
    sek = S.sekiller()
    assert len([s for s in sek if s[0] == "poly" and s[-1] == "bal"]) == 3
    kanat = [s[1] for s in sek if s[-1] == "kanat"]
    assert len(kanat) == 2
    # Sol yarı sağ yarının aynası.
    for renk in ("bal", "kanat"):
        x = [q[0] for s in sek if s[0] == "poly" and s[-1] == renk for q in s[1]]
        assert abs(min(x) + max(x) - 512) < 0.1, renk


def test_SERITLER_16_pikselde_ayri():
    """Sekme simgesinde (16 px) şerit de aralık da en az yarım piksel."""
    y = sorted((min(q[1] for q in s[1]), max(q[1] for q in s[1]))
               for s in S.sekiller() if s[0] == "poly" and s[-1] == "bal")
    px = 512 / 16
    assert all(b - a > px for a, b in y)
    assert all(y[i + 1][0] - y[i][1] > px / 2 for i in range(2))


def test_RENKLER_zeminden_ayriliyor():
    r = S.renkler()
    for ad in ("bal", "kanat"):
        a, b = sorted((_isik(r[ad]), _isik(r["zemin"])))
        assert (b + 0.05) / (a + 0.05) >= 7, ad


def test_UST_CUBUK_gorunume_gore_tek_simge():
    html = UI.render({})
    i = html.index('<span class="adsimge"')
    parca = html[i:html.index("</span>", i)]
    assert re.findall(r'class="s-(\w+)"', parca) == list(S.ADLAR)
    assert (':root[data-tasarim="ari"] .adsimge .s-bloklar,'
            ':root:not([data-tasarim="ari"]) .adsimge .s-ari{display:none}') in html
