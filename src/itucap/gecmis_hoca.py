"""★ FAZ 222 — Dersi geçmiş dönemlerde kimler verdi.

OBS yalnız AKTİF dönemin şubelerini (ve hocalarını) gösteriyor. Öğrenci
"bu dersi genelde kim veriyor, bu dönemki hoca yeni mi" diye soruyor;
Faz 172 hoca tercihi de yalnız bu dönemin adlarını biliyordu.
`keepdying/itu-web-archive` (MIT, Faz 147) OBS ders programını üç ayda bir
arşivliyor; her dönemin son görüntüsünden ders → hoca → şube sayısı
çıkarılıyor (`sources/gecmis_hoca.py`, `pipeline gecmis-hocalar`).

Tablo `gecmis_hoca(course_code, term, instructor, sube)`. Hoca adları OBS'de
herkese açık; öğrenci verisi yok. Ek sınav şubeleri sayılmıyor (Faz 111).

Statik site: katalog her açılışta indiği için tablo oraya girmiyor; `site_kur`
branş başına `gecmis-hoca/BRANŞ.json` yazıyor (ders penceresi açılınca iner).
Dosya biçimi: `{"BLG 223E": [["202620", [["Ad Soyad", 2], …]], …]}` — dönem
yeniden eskiye, hoca şube sayısına göre.
"""
from __future__ import annotations

import sqlite3

TABLO = """CREATE TABLE IF NOT EXISTS gecmis_hoca (
    course_code TEXT NOT NULL,
    term        TEXT NOT NULL,
    instructor  TEXT NOT NULL,
    sube        INTEGER NOT NULL,
    PRIMARY KEY (course_code, term, instructor)
)"""
SITE_DIZIN = "gecmis-hoca"


def tablo_kur(con: sqlite3.Connection) -> None:
    con.execute(TABLO)


def kaydet(con: sqlite3.Connection, term: str, sayilar: dict[tuple[str, str], int]) -> int:
    """Bir dönemin (ders, hoca) → şube sayılarını YENİLE."""
    tablo_kur(con)
    con.execute("DELETE FROM gecmis_hoca WHERE term=?", (term,))
    con.executemany("INSERT INTO gecmis_hoca(course_code, term, instructor, sube) VALUES (?,?,?,?)",
                    [(k, term, h, n) for (k, h), n in sayilar.items()])
    return len(sayilar)


def _bicimle(satirlar) -> dict[str, list]:
    out: dict[str, dict[str, list]] = {}
    for kod, term, hoca, sube in satirlar:
        out.setdefault(kod, {}).setdefault(term, []).append([hoca, int(sube)])
    return {kod: [[t, sorted(h, key=lambda x: (-x[1], x[0]))]
                  for t, h in sorted(d.items(), reverse=True)]
            for kod, d in out.items()}


def getir(con: sqlite3.Connection, kod: str) -> list:
    """Bir dersin geçmişi; tablo yoksa ya da ders yoksa []."""
    try:
        r = con.execute("SELECT course_code, term, instructor, sube FROM gecmis_hoca"
                        " WHERE course_code=?", (kod,)).fetchall()
    except sqlite3.OperationalError:
        return []
    return _bicimle(r).get(kod, [])


def brans_dosyalari(con: sqlite3.Connection) -> dict[str, dict]:
    """Branş → {ders: geçmiş}; tablo yoksa {}."""
    try:
        r = con.execute("SELECT course_code, term, instructor, sube FROM gecmis_hoca").fetchall()
    except sqlite3.OperationalError:
        return {}
    out: dict[str, dict] = {}
    for kod, v in _bicimle(r).items():
        out.setdefault(kod.split()[0], {})[kod] = v
    return out
