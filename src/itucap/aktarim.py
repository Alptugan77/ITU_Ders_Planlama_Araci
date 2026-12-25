"""★★ Faz 267 — cihazlar arası aktarımın motor yarısı.

Şifreli QR/bağlantı eskiden arayüzde, eldeki alanlardan toplanıyordu:
bölüm, dönem, transkript, seçili CRN'ler. Öğrencinin girdiği ama o listede
olmayan her şey yolda SESSİZCE kayboluyordu: kilitler, meşgul saatler,
tercihler, izlenen dersler, alternatif programlar, denklik beyanları, yol
haritasında sabitlenenler, değişim dersleri, önceki dönemin programı. Notu
bilinmeyen ders de öbür cihazda kesin "DD" oluyordu.

Şimdi paketi motor topluyor. Ayarlar tek tek SAYILMIYOR: düzenlenebilir
bütün anahtarlar (`config._EDITABLE`) taranıyor, varsayılandan farklı olan
pakete giriyor. Yarın eklenen ayar kendiliğinden taşınır.

⚠️ Paket dışarıdan geliyor (bağlantı, QR). Uygulamadan ÖNCE bütünü
doğrulanıyor; tek alan bozuksa hiçbir şey yazılmıyor. Çalışma dosyaları
(görsel, PDF) bir QR koda sığmaz; onlar yedek dosyasıyla taşınıyor.
"""
from __future__ import annotations

import sqlite3
import tomllib

from . import config, declared
from . import student as S
from .normalize import normalize_course_code

SURUM = 2
_DURUM = {"P": "PASSED", "F": "FAILED", "I": "IN_PROGRESS"}
_HARF = {v: k for k, v in _DURUM.items()}
_KAYNAK = ("manual", "manual-inprogress", "manual-nograde", "transcript_pdf", "paste")

# Sınırlar gerçek bir öğrencinin çok üstünde; amaç bozuk ya da kötü niyetli
# bir paketin veritabanını şişirmesini önlemek.
_DERS_AZAMI, _PROGRAM_AZAMI, _SATIR_AZAMI = 500, 80, 40
_LISTE_AZAMI, _METIN_AZAMI, _DENKLIK_AZAMI = 400, 400, 60_000


# ------------------------------------------------------------------ toplama
def _ayarlar() -> dict:
    """Varsayılandan farklı, düzenlenebilir ayarlar."""
    simdi, bos = config.Settings.load(), config.Settings()
    out = {}
    for k in sorted(config._EDITABLE):
        v = getattr(simdi, k)
        if v is not None and v != getattr(bos, k):
            out[k] = v
    return out


def _gruplu(satirlar) -> list[list]:
    """`(anahtar…, ders, crn, saatler)` satırlarını anahtara göre toplar."""
    out: dict[tuple, list] = {}
    for *anahtar, ders, crn, saatler in satirlar:
        out.setdefault(tuple(a or "" for a in anahtar), []).append(
            [ders, str(crn or ""), saatler or ""])
    return [[*k, v] for k, v in out.items()]


def topla(ucon: sqlite3.Connection, sid: int) -> dict:
    """Bu cihazdaki kaydın, tarayıcıda tutulanlar dışındaki BÜTÜNÜ."""
    try:
        denk = declared.DEFAULT_PATH.read_text(encoding="utf-8")
    except OSError:
        denk = ""
    return {
        "surum": SURUM,
        "ayar": _ayarlar(),
        "ders": [[k, n, d or "", _HARF.get(s, "P"), kaynak or ""]
                 for k, n, d, s, kaynak in ucon.execute(
                     """SELECT course_code, grade, term, status, source
                        FROM earned_course WHERE student_id=? ORDER BY id""", (sid,))],
        "secim": _gruplu(ucon.execute(
            """SELECT term, saved_at, course_code, crn, slots FROM saved_pick
               WHERE student_id=? ORDER BY term, saved_at, position""", (sid,))),
        "alt": _gruplu(ucon.execute(
            """SELECT term, name, saved_at, course_code, crn, slots FROM saved_alt
               WHERE student_id=? ORDER BY saved_at, name, position""", (sid,))),
        # Beyan yoksa dosya yalnız yorumlardan oluşabiliyor; onu taşımak
        # QR kodu boşuna büyütürdü.
        "denk": denk if _denklik_oku(denk) else "",
    }


# ----------------------------------------------------------------- doğrulama
def _hata(ne: str) -> ValueError:
    return ValueError(f"aktarım paketi okunamadı: {ne}")


def _metin(v, azami: int = _METIN_AZAMI) -> str:
    if not isinstance(v, str) or len(v) > azami or any(ord(c) < 32 for c in v):
        raise _hata("metin alanı")
    return v


def _liste(v, azami: int) -> list:
    if not isinstance(v, list) or len(v) > azami:
        raise _hata("liste")
    return v


def _ayar_degeri(k: str, v):
    """Değerin türü, ayarın varsayılanının türüyle aynı olmalı."""
    ornek = getattr(config.Settings(), k)
    if isinstance(ornek, bool):
        if isinstance(v, bool):
            return v
    elif isinstance(ornek, list):
        tam = k == "tercih_bos_gunler"
        return [int(x) if tam and isinstance(x, int) else _metin(x)
                for x in _liste(v, _LISTE_AZAMI)]
    elif isinstance(ornek, str):
        return _metin(v)
    elif isinstance(v, (int, float)) and not isinstance(v, bool) and abs(v) < 1e12:
        # `None` varsayılanlılar plan kimliği (tam sayı); kalanlar sayı.
        return float(v) if isinstance(ornek, float) else int(v)
    raise _hata(k)


def _denklik_oku(metin: str) -> dict:
    try:
        return tomllib.loads(metin)
    except tomllib.TOMLDecodeError:
        return {}


def _program(satir, n_anahtar: int) -> tuple:
    """`[anahtar…, [[ders, crn, saatler], …]]`"""
    satir = _liste(satir, n_anahtar + 1)
    if len(satir) != n_anahtar + 1:
        raise _hata("kayıtlı program")
    dersler = []
    for d in _liste(satir[-1], _SATIR_AZAMI):
        d = _liste(d, 3)
        kod = normalize_course_code(_metin(d[0])) if len(d) == 3 else ""
        if not kod:
            raise _hata("kayıtlı program")
        dersler.append((kod, _metin(d[1]), _metin(d[2], 4000) or None))
    return (*(_metin(a) for a in satir[:-1]), dersler)


def dogrula(paket) -> dict:
    """Paketin temizlenmiş hâli; bozuksa `ValueError`. Hiçbir şey yazmaz."""
    if not isinstance(paket, dict) or paket.get("surum") != SURUM:
        raise _hata("sürüm")
    ayar = paket.get("ayar")
    if not isinstance(ayar, dict):
        raise _hata("ayarlar")
    dersler = []
    for d in _liste(paket.get("ders"), _DERS_AZAMI):
        if len(_liste(d, 5)) != 5:
            raise _hata("transkript")
        kod, durum = normalize_course_code(_metin(d[0])), _DURUM.get(d[3])
        if not kod or not durum:
            raise _hata("transkript")
        # Dönem boşsa "" (NULL değil): UNIQUE(ders, dönem) NULL'da işlemiyor.
        dersler.append((kod, None if d[1] is None else _metin(d[1], 8),
                        _metin(d[2], 24), durum,
                        d[4] if d[4] in _KAYNAK else "manual"))
    denk = paket.get("denk")
    if not isinstance(denk, str) or len(denk) > _DENKLIK_AZAMI \
            or (denk and not _denklik_oku(denk)):
        raise _hata("denklik beyanları")
    return {
        # Bu sürümün bilmediği ayar (paket daha yeni bir sürümden) atlanıyor.
        "ayar": {k: _ayar_degeri(k, v) for k, v in ayar.items()
                 if k in config._EDITABLE},
        "ders": dersler,
        "secim": [_program(s, 2) for s in _liste(paket.get("secim"), _PROGRAM_AZAMI)],
        "alt": [_program(s, 3) for s in _liste(paket.get("alt"), _PROGRAM_AZAMI)],
        "denk": denk,
    }


# ------------------------------------------------------------------ uygulama
def uygula(ucon: sqlite3.Connection, sid: int, temiz: dict) -> None:
    """Bu cihazdaki kaydın YERİNE paketi koyar (`dogrula`dan geçmiş paket).

    Karıştırmıyoruz: iki cihazın transkripti birleşse, birinde silinen ders
    öbüründen geri gelirdi. Yedek geri yüklemenin kuralı da bu.
    """
    try:
        for tablo in ("earned_course", "saved_pick", "saved_alt"):
            ucon.execute(f"DELETE FROM {tablo} WHERE student_id=?", (sid,))
        ucon.executemany(
            """INSERT OR REPLACE INTO earned_course
               (student_id, course_code, grade, term, status, source)
               VALUES (?,?,?,?,?,?)""", [(sid, *d) for d in temiz["ders"]])
        for donem, zaman, dersler in temiz["secim"]:
            ucon.executemany(
                """INSERT OR REPLACE INTO saved_pick
                   (student_id, term, course_code, crn, position, saved_at, slots)
                   VALUES (?,?,?,?,?,?,?)""",
                [(sid, donem, k, crn, i, zaman, s)
                 for i, (k, crn, s) in enumerate(dersler)])
        for donem, ad, zaman, dersler in temiz["alt"]:
            ucon.executemany(
                """INSERT OR REPLACE INTO saved_alt
                   (student_id, term, name, course_code, crn, position, saved_at, slots)
                   VALUES (?,?,?,?,?,?,?,?)""",
                [(sid, donem, ad[:S.ALT_AD_UZUNLUK], k, crn, i, zaman, s)
                 for i, (k, crn, s) in enumerate(dersler)])
        ucon.commit()
    except sqlite3.Error:
        ucon.rollback()
        raise
    # Pakette olmayan ayar varsayılana dönüyor: bu cihazın eski kilidi, öbür
    # cihazın programında yaşamaya devam etmesin. `None` TOML'da yok; plan
    # kimliğinde 0 = "seçilmedi" (Settings.plan_id_of).
    bos, simdi = config.Settings(), config.Settings.load()
    degerler = dict(temiz["ayar"])
    for k in config._EDITABLE - set(degerler):
        if getattr(simdi, k) != getattr(bos, k):
            degerler[k] = 0 if getattr(bos, k) is None else getattr(bos, k)
    if degerler:
        config.update_settings(degerler)
    _denklik_yaz(temiz["denk"])
    declared.apply(ucon)


def _denklik_yaz(metin: str) -> None:
    yol = declared.DEFAULT_PATH
    eski = yol.read_text(encoding="utf-8") if yol.exists() else ""
    if eski == metin:
        return
    if _denklik_oku(eski):
        # Elle yazılmış notlar içerebilir; silmek yerine yanına bırak.
        yol.with_suffix(yol.suffix + ".onceki").write_text(eski, encoding="utf-8")
    yol.write_text(metin, encoding="utf-8")
