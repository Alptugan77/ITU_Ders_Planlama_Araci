"""★★ FAZ 186 — CANLI KONTENJAN (statik site, kayıt haftası).

Site kataloğu dönem başında yayımlanıyor (Faz 180 ile kayıt mevsiminde
günde bir). Kayıt günü kontenjan dakikalar içinde değişiyor; sitenin
söyleyebildiği tek şey "OBS'ye bakınız" idi.

itu-helper `lessons.psv`'yi OBS Ders Programı'ndan **5 dakikada bir**
tazeliyor (itu-helper/data-updater, `refresh_lessons.yml`, 02:00–23:59) ve
raw.githubusercontent.com dosyayı `Access-Control-Allow-Origin: *` ile
veriyor. Tarayıcı dosyayı kendisi alıyor (sitede OBS'ye istek yok, sunucu
yok) ve bu modül YALNIZ kontenjan ile yazılan sayısını katalogdaki şubelere
yazıyor. Saat, derslik, hoca değişmiyor: onlar yayımlanan katalogda ve
denetlenmiş (Faz 180 ayrıca günde bir yeniden yayımlıyor).

⚠️ Dosya başka dönemin olabilir: itu-helper yeni döneme geçince CRN'ler
değişiyor. Katalogdaki CRN'lerin yarısından azı dosyada varsa HİÇBİR şey
yazılmıyor ve bu söyleniyor — başka dönemin sayısını bu dönemin şubesine
yazmak, hiç yazmamaktan kötü.

⚠️ Tarayıcıya gidiyor (`tools/site_kur.py` ENGINE): yalnız stdlib.
"""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone

KAYNAK_URL = "https://raw.githubusercontent.com/itu-helper/data/main/lessons.psv"
ESIK = 0.5          # katalog CRN'lerinin en az bu kadarı dosyada olmalı


def _int(v: str) -> int | None:
    try:
        return int(str(v).strip())
    except (TypeError, ValueError):
        return None


def oku(metin: str) -> dict[str, tuple[int | None, int | None]]:
    """`lessons.psv` metninden {crn: (kontenjan, yazılan)}."""
    out: dict[str, tuple[int | None, int | None]] = {}
    for satir in str(metin or "").splitlines():
        if not satir.strip():
            continue
        r = [c.strip() for c in satir.split("|")]
        if len(r) < 10 or not r[0].isdigit():
            continue                     # başlık ya da bozuk satır
        out[r[0]] = (_int(r[8]), _int(r[9]))
    return out


def _bos(kap, yaz) -> int | None:
    return None if kap is None else max(0, kap - (yaz or 0))


def uygula(con: sqlite3.Connection, metin: str, simdi: str | None = None) -> dict:
    """Kontenjanı katalogdaki şubelere yaz; ne olduğunu söyle.

    Döner: `{"durum": "tamam" | "baska_donem" | "bos", "ortak", "katalog",
    "degisen", "acilan": [crn], "dolan": [crn], "zaman"}`. `acilan`: yeri
    yokken (0 boş) yeri olan şubeler; `dolan`: tersi.
    """
    yeni = oku(metin)
    simdi = simdi or datetime.now(timezone.utc).isoformat(timespec="seconds")
    eski = {str(r[0]): (r[1], r[2]) for r in con.execute(
        "SELECT crn, capacity, enrolled FROM lesson")}
    ortak = [c for c in eski if c in yeni]
    out = {"ortak": len(ortak), "katalog": len(eski), "dosya": len(yeni),
           "degisen": 0, "acilan": [], "dolan": [], "zaman": simdi}
    if not yeni:
        return {**out, "durum": "bos"}
    if not eski or len(ortak) < ESIK * len(eski):
        return {**out, "durum": "baska_donem"}
    for crn in ortak:
        kap, yaz = yeni[crn]
        if kap is None:
            continue                     # sayı okunamadı: eskisi kalıyor
        e_kap, e_yaz = eski[crn]
        if (kap, yaz) != (e_kap, e_yaz):
            out["degisen"] += 1
            once, sonra = _bos(e_kap, e_yaz), _bos(kap, yaz)
            if once == 0 and sonra:
                out["acilan"].append(crn)
            elif once and sonra == 0:
                out["dolan"].append(crn)
        # Değişmese de damga yenileniyor: "veri ne zaman tazelendi" sorusunun
        # cevabı artık bu an (`ui._veri_yasi` MAX(updated_at) okuyor).
        con.execute("UPDATE lesson SET capacity=?, enrolled=?, updated_at=? WHERE crn=?",
                    (kap, yaz, simdi, crn))
    con.commit()
    return {**out, "durum": "tamam"}
