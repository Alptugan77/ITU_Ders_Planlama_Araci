"""Faz 154 — yeni simge: bloklar + kep rozeti, ilerleme halkası.

Geometri tek yerde (`itucap.simge_sekli`); üreteç ve program resmi oradan
çiziyor. Bkz. docs/faz154-simge.md.
"""

from itucap import simge_sekli as S, ui as UI

K = UI.kaynak()


def test_SEKIL_turleri_ve_renkleri_bilinen():
    for ad in S.ADLAR:
        renk = S.renkler(ad)
        for s in S.sekiller(ad=ad):
            assert s[0] in {"rect", "poly", "cizgi", "daire"}, s[0]
            assert s[-1] in renk, (ad, s[-1])


def test_SIMGE_bloklar_kep_ve_halka():
    sek = S.sekiller(ad="bloklar")
    # Üç gün sütunu, farklı boyda bloklar.
    bloklar = [s for s in sek if s[0] == "rect"]
    assert len({round(s[1]) for s in bloklar}) == 3 and len(bloklar) >= 5
    # Rozet beyaz, kep lacivert, halka yeşil ve dörtte üçe yakın dolu.
    assert any(s[0] == "daire" and s[-1] == "beyaz" for s in sek)
    assert any(s[0] == "poly" and s[-1] == "zemin" for s in sek), "kepin üstü"
    assert 0.5 < S.ILERLEME < 1
    assert any(s[0] == "cizgi" and s[-1] == "anadal" for s in sek), "ilerleme halkası"


def test_TUVAL_dort_seklin_hepsini_ciziyor():
    i = K.index("SIMGE_BLOK.forEach((s) =>")
    govde = K[i:K.index("});", i)]
    for parca in ('s[0] === "rect"', 's[0] === "daire"', 's[0] === "poly"', "c.stroke()"):
        assert parca in govde, parca
    assert "SIMGE_BLOKLAR" not in K, "eski ikinci kopya geri gelmiş"
