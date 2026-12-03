#!/usr/bin/env python3
"""Uygulama simgesi — ana ekrana ekleme, sekme simgesi (Faz 130, 135, 154).

    python tools/simge_uret.py          # src/itucap/simge/ altını yeniden yazar

★ Faz 154 — "Bloklar + kep rozeti, ilerleme halkası": lacivert zeminde üç
gün sütunu (anadal/ÇAP renginde, beyaz ve boş saat blokları); sağ üstte
beyaz yuvarlak rozette lacivert mezuniyet kepi, çevresinde dörtte üçü dolu
yeşil halka. Yazı yok: 16 px'te harf okunmuyor, bloklar ve rozet okunuyor.
Gölge yok, degrade yok.

★ Tek kaynak: geometri `itucap.simge_sekli`; SVG, PNG'ler ve program
resminin köşesindeki küçük simge oradan çıkıyor.

Köşe: sekme simgesi ve `any` simgeler yuvarlak kare (köşe = boyun %20'si,
dışı saydam). Apple simgesi ve maskable TAM KARE — iOS ve Android kendi
maskesini uyguluyor; saydam köşe orada siyah görünürdü.

PNG'ler depoya işleniyor (Pillow yalnız bu betiğe gerekiyor; site kurulumu ve
uygulama Pillow'suz çalışıyor). `tests/test_faz130_simge.py` dosyaların bu
betiğin çıktısıyla aynı olduğunu doğruluyor.
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HEDEF = ROOT / "src" / "itucap" / "simge"
sys.path.insert(0, str(ROOT / "src"))
from itucap import simge_sekli as S  # noqa: E402

RENK = S.renkler()
SEAL = RENK["zemin"]                    # Faz 153: ITÜ laciverti
ANADAL, CAP, BEYAZ, SOLUK = RENK["anadal"], RENK["cap"], RENK["beyaz"], RENK["bos"]
ZEMIN_KOSE = 0.2                        # yuvarlak karenin köşesi / boy

# Maskable: Android simgeyi daire/damla biçiminde kırpıyor; güvenli bölge
# merkezdeki %80'lik daire (yarıçap 0,4·boy). `any` ölçeğinde blokların dış
# köşeleri merkezden 0,5·boy uzakta; 0,78 ile hepsi içeride (test_faz130).
MASKABLE = 0.78


def _g(v: float) -> str:
    return f"{v:g}"


def svg(olcek: float = 1.0, yuvarlak: bool = True) -> str:
    rx = f' rx="{_g(512 * ZEMIN_KOSE)}"' if yuvarlak else ""
    govde = []
    for s in S.sekiller(olcek):
        if s[0] == "rect":
            _, x, y, g, h, k, r = s
            govde.append(f'<rect x="{_g(x)}" y="{_g(y)}" width="{_g(g)}" height="{_g(h)}" '
                         f'rx="{_g(k)}" fill="{RENK[r]}"/>')
        elif s[0] == "poly":
            nok = " ".join(f"{_g(x)},{_g(y)}" for x, y in s[1])
            govde.append(f'<polygon points="{nok}" fill="{RENK[s[2]]}"/>')
        elif s[0] == "cizgi":
            nok = " ".join(f"{_g(x)},{_g(y)}" for x, y in s[1])
            govde.append(f'<polyline points="{nok}" fill="none" stroke="{RENK[s[3]]}" '
                         f'stroke-width="{_g(s[2])}" stroke-linecap="round" '
                         'stroke-linejoin="round"/>')
        else:
            govde.append(f'<circle cx="{_g(s[1])}" cy="{_g(s[2])}" r="{_g(s[3])}" '
                         f'fill="{RENK[s[4]]}"/>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
            f'<rect width="512" height="512"{rx} fill="{SEAL}"/>{"".join(govde)}</svg>\n')


def png(boy: int, olcek: float = 1.0, yuvarlak: bool = True) -> bytes:
    from PIL import Image, ImageDraw
    ss = 4                                   # kenar yumuşatma: 4x çiz, küçült
    B = boy * ss
    k = B / 512
    im = Image.new("RGBA", (B, B), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if yuvarlak:
        d.rounded_rectangle([0, 0, B - 1, B - 1], radius=round(B * ZEMIN_KOSE), fill=SEAL)
    else:
        d.rectangle([0, 0, B, B], fill=SEAL)
    for s in S.sekiller(olcek):
        if s[0] == "rect":
            _, x, y, g, h, kose, r = s
            d.rounded_rectangle([round(x * k), round(y * k), round((x + g) * k) - 1,
                                 round((y + h) * k) - 1], radius=round(kose * k), fill=RENK[r])
        elif s[0] == "poly":
            d.polygon([(x * k, y * k) for x, y in s[1]], fill=RENK[s[2]])
        elif s[0] == "cizgi":
            nok = [(x * k, y * k) for x, y in s[1]]
            w = s[2] * k
            d.line(nok, fill=RENK[s[3]], width=round(w), joint="curve")
            for x, y in nok:                 # yuvarlak uç
                d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=RENK[s[3]])
        else:
            _, cx, cy, r, c = s
            d.ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k], fill=RENK[c])
    im = im.resize((boy, boy), Image.LANCZOS)
    tampon = io.BytesIO()
    im.save(tampon, "PNG", optimize=True)
    return tampon.getvalue()


DOSYALAR = {
    "favicon.svg": lambda: svg().encode(),
    "icon-192.png": lambda: png(192),
    "icon-512.png": lambda: png(512),
    "icon-maskable-512.png": lambda: png(512, MASKABLE, yuvarlak=False),
    "apple-touch-icon.png": lambda: png(180, yuvarlak=False),
    "favicon-32.png": lambda: png(32),
}


def main() -> None:
    HEDEF.mkdir(parents=True, exist_ok=True)
    for ad, uret in DOSYALAR.items():
        (HEDEF / ad).write_bytes(uret())
        print(f"   {ad}")
    print(f"✅ {HEDEF}")


if __name__ == "__main__":
    main()
