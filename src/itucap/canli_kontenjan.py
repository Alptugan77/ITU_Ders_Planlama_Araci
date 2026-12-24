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


def _satirlar(metin: str) -> dict[str, list[str]]:
    """{crn: alanlar} — başlık ve bozuk satırlar atlanıyor."""
    out: dict[str, list[str]] = {}
    for satir in str(metin or "").splitlines():
        r = [c.strip() for c in satir.split("|")]
        if len(r) >= 10 and r[0].isdigit():
            out[r[0]] = r
    return out


def oku(metin: str) -> dict[str, tuple[int | None, int | None]]:
    """`lessons.psv` metninden {crn: (kontenjan, yazılan)}."""
    return {crn: (_int(r[8]), _int(r[9])) for crn, r in _satirlar(metin).items()}


def _bos(kap, yaz) -> int | None:
    return None if kap is None else max(0, kap - (yaz or 0))


def izlenenler(con: sqlite3.Connection, satirlar: dict[str, list[str]],
               crnler=(), dersler=(), programlar=()) -> list[dict]:
    """★ Faz 262 — programdaki CRN'ler ve İZLENEN derslerin bütün şubeleri.

    Dönen satır: `{crn, course, bos, once, yeni}`. `once`: yayımlanan
    katalogdaki boş yer; `yeni`: şube katalogda yok (sonradan açılmış) —
    "bu dönem açılmamış" dersi izleyen öğrencinin beklediği tam da bu.

    İzlenen derste `bos`/`once` öğrencinin ALABİLECEĞİ yer: şube onun
    programına kapalıysa 0 (liste ilan edilmemişse, "-", yine 0). Kendi
    programındaki CRN'de bu bakılmıyor; dilekçeyle alınmış olabilir.
    Ek sınav şubeleri ders değil (Faz 111). `uygula` YAZMADAN önce çağrılıyor.
    """
    from .normalize import kendi_program_kodlari, normalize_course_code
    from .recommend import sinav_turu
    benim = {str(c) for c in crnler or ()}
    ders = {normalize_course_code(str(d)) for d in dersler or ()} - {None, ""}
    kendi = kendi_program_kodlari(programlar)
    out = []
    for crn, r in satirlar.items():
        kod = normalize_course_code(r[1]) or r[1]
        if crn not in benim and (kod not in ders or sinav_turu(r[2])):
            continue
        k = con.execute("SELECT capacity, enrolled FROM lesson WHERE crn=?", (crn,)).fetchone()
        bos = _bos(_int(r[8]), _int(r[9])) or 0
        once = (_bos(k[0], k[1]) or 0) if k else 0
        if crn not in benim:
            acik = {p.strip().upper() for p in (r[10] if len(r) > 10 else "").split(",")} - {""}
            if acik and not acik & kendi:
                bos = 0
            eski = {p[0] for p in con.execute(
                "SELECT program_code FROM lesson_allowed_program WHERE crn=?", (crn,))}
            if eski and not eski & kendi:
                once = 0
        out.append({"crn": crn, "course": kod, "bos": bos, "once": once, "yeni": k is None})
    return sorted(out, key=lambda x: (x["course"], x["crn"]))


def uygula(con: sqlite3.Connection, metin: str, simdi: str | None = None, *,
           crnler=(), dersler=(), programlar=()) -> dict:
    """Kontenjanı katalogdaki şubelere yaz; ne olduğunu söyle.

    Döner: `{"durum": "tamam" | "baska_donem" | "bos", "ortak", "katalog",
    "degisen", "acilan": [crn], "dolan": [crn], "zaman"}`. `acilan`: yeri
    yokken (0 boş) yeri olan şubeler; `dolan`: tersi. `crnler`/`dersler`
    verilirse `izlenen` de (bkz. `izlenenler`).
    """
    satirlar = _satirlar(metin)
    yeni = {crn: (_int(r[8]), _int(r[9])) for crn, r in satirlar.items()}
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
    if crnler or dersler:
        out["izlenen"] = izlenenler(con, satirlar, crnler, dersler, programlar)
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
