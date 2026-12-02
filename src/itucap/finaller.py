"""FAZ 150 — Final sınav takvimi: AYRIŞTIRMA, SAKLAMA, OKUMA.

Kullanıcı (02.12.2026): *"also the finals are announced publicly and they
never crash so just implement a finals schedule too"*. İTÜ final
programını herkese açık yayınlıyor ve sınavlar birbiriyle çakışmayacak
biçimde yerleştiriliyor; yani burada çakışma denetimi YOK, iş öğrencinin
KENDİ derslerinin sınav gününü/saatini/yerini tek yerde göstermek.

★★ Bu modül `sources/` altında DEĞİL (bkz. `notlar.py` baş notu): arayüz
bunu okuyor ve `tools/site_kur.py` tarayıcıya yalnız `ENGINE` listesini
kopyalıyor. Ağa dokunan tek fonksiyon `sources/obs_final.py`de. Ayrıştırma
standart kütüphanenin `html.parser`ı ile — `selectolax` tarayıcıda yok.

## Kaynak (keşif 02.12.2026, `docs/obs-endpoints.md` §6)

    GET /public/FinalTakvimi/FinalTakvimiByDersBransKodu           (sayfa)
    GET /public/FinalTakvimi/SearchFinalTakvimiByDersBransKodu
        ?DersBransKoduId=3                                          (BLG)

Sayfadaki `<select name="DersBransKoduId">` 422 branş kodu listeliyor;
arama ucu o branşın bütün şubelerinin final satırlarını bir HTML tablosu
parçası olarak dönüyor. Token, cookie, `Referer` gerekmiyor. Anahtar
**CRN** — katalogdaki `lesson.crn` ile aynı uzay (ölçüldü: BLG 113E 12462,
MAT 103 10173, ING 105 15122 üçü de katalogda).

## ⚠️ Tuzaklar (hepsi ölçüldü)

1. **Dil `Accept-Language`a göre.** `tr` → "Final Sınavı", "Cuma",
   "08 Ocak 2027"; `en` → "Final Exam", "Friday", "08 January 2027".
   `ObsClient` `tr,en` gönderiyor; ayrıştırıcı İKİSİNİ de okuyor.
2. **Bir CRN'in birden çok satırı olabilir.** ING 105'te 9 şubenin iki
   oturumu var (cumartesi yazılı + pazar). Anahtar (crn, tarih, başlangıç).
3. **"Yayınlanmadı" da HTTP 200.** Final ilan edilmemiş branş tablosuz bir
   `<b>…have not been published.</b>` dönüyor. `parse` bunu `NotPublished`
   olarak AYIRIYOR — sessiz sıfır, bu projede tekrar tekrar canımızı yakan
   hata biçimi.
4. **Yer çoğu zaman ilan edilmemiş.** "İlgili Bölümce Açıklanacak" (bölüm
   duyuracak). Bunu bir yer adı gibi basmıyoruz; `place=None` +
   `place_tba=1`. Birden çok derslik `<br />` ile ayrılıyor.
5. **Sınav türü iki tane:** "Final Sınavı/Final Exam" ve ek sınav
   ("Additional Exam"). Ek sınav şubesinin (Faz 111) ders saati yok ama
   sınav tarihi burada var.
"""
from __future__ import annotations

import datetime as dt
import re
import sqlite3
from dataclasses import dataclass
from html import unescape
from html.parser import HTMLParser

from . import db

AYLAR = {
    # Türkçe
    "ocak": 1, "şubat": 2, "subat": 2, "mart": 3, "nisan": 4, "mayıs": 5,
    "mayis": 5, "haziran": 6, "temmuz": 7, "ağustos": 8, "agustos": 8,
    "eylül": 9, "eylul": 9, "ekim": 10, "kasım": 11, "kasim": 11, "aralık": 12,
    "aralik": 12,
    # İngilizce
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11,
    "december": 12,
}

# Bölüm ilan edecek — yer DEĞİL. (TR kaynakta da bu metin; EN'de de aynı.)
_TBA = re.compile(r"ilgili\s+bölümce\s+açıklanacak|to be announced", re.I)
_YOK = re.compile(r"not been published|yayınlanmamış|yayınlanmadı|bulunamadı", re.I)
_SAAT = re.compile(r"^\s*(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})\s*$")


class NotPublished(Exception):
    """Branşın final takvimi henüz yayınlanmamış (kaynak bunu 200 ile söylüyor)."""


@dataclass(frozen=True)
class FinalExam:
    crn: str
    course_code: str          # 'BLG 113E'
    exam_date: str            # ISO '2027-01-08'
    start_min: int            # 540 = 09:00
    end_min: int
    kind: str                 # 'final' | 'ek'
    place: str | None         # 'Ayazağa/… Z-19 · …' — ilan edilmemişse None
    place_tba: bool


# ------------------------------------------------------------------ ayrıştır
class _Tablo(HTMLParser):
    """`<tbody>` satırlarını hücre listesi olarak toplar; `<br>` → satır sonu."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows: list[list[str]] = []
        self._row: list[str] | None = None
        self._cell: list[str] | None = None
        self._in_body = False

    def handle_starttag(self, tag, attrs):
        if tag == "tbody":
            self._in_body = True
        elif tag == "tr" and self._in_body:
            self._row = []
        elif tag == "td" and self._row is not None:
            self._cell = []
        elif tag == "br" and self._cell is not None:
            self._cell.append("\n")

    def handle_endtag(self, tag):
        if tag == "td" and self._row is not None and self._cell is not None:
            self._row.append("".join(self._cell))
            self._cell = None
        elif tag == "tr" and self._row is not None:
            if self._row:
                self.rows.append(self._row)
            self._row = None

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)


def tarih(metin: str) -> str:
    """'08 Ocak 2027' / '08 January 2027' → '2027-01-08'. Okunamazsa ValueError."""
    parca = metin.strip().split()
    if len(parca) != 3:
        raise ValueError(f"tarih okunamadı: {metin!r}")
    gun, ay, yil = parca
    ay_no = AYLAR.get(ay.lower().replace("i̇", "i"))
    if not ay_no:
        raise ValueError(f"ay okunamadı: {metin!r}")
    return dt.date(int(yil), ay_no, int(gun)).isoformat()


def saat(metin: str) -> tuple[int, int]:
    m = _SAAT.match(metin)
    if not m:
        raise ValueError(f"saat okunamadı: {metin!r}")
    a, b, c, d = map(int, m.groups())
    return a * 60 + b, c * 60 + d


def _yer(metin: str) -> tuple[str | None, bool]:
    """Derslik listesi. İlan edilmemiş parçalar atılır, kalan yoksa None."""
    tba = False
    yerler = []
    for s in (x.strip() for x in metin.split("\n")):
        if not s:
            continue
        if _TBA.search(s):
            tba = True
            continue
        if s not in yerler:
            yerler.append(s)
    return (" · ".join(yerler) or None), (tba and not yerler)


def parse(html: str) -> list[FinalExam]:
    """Arama ucunun cevabı → satırlar. Tablo yoksa `NotPublished`.

    ⚠️ Okunamayan satır SESSİZCE atlanmıyor: `ValueError` yükseliyor ve
    çağıran onu sayıyor. Biçim değişirse "0 sınav" yerine hata görünür.
    """
    p = _Tablo()
    p.feed(html)
    if not p.rows:
        if _YOK.search(unescape(html)) or "<table" not in html:
            raise NotPublished
        return []
    out = []
    for r in p.rows:
        if len(r) < 10:
            raise ValueError(f"beklenmeyen sütun sayısı {len(r)}: {r[:3]}")
        crn, brans, no, _ad, _hoca, tur, yer, _gun, sa, gun_tarih = (c.strip() for c in r[:10])
        bas, bit = saat(sa)
        place, tba = _yer(r[6])
        out.append(FinalExam(
            crn=crn, course_code=f"{brans} {no}".strip(),
            exam_date=tarih(gun_tarih), start_min=bas, end_min=bit,
            kind="final" if "final" in tur.lower() else "ek",
            place=place, place_tba=tba))
    return out


class _Secenek(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out: list[tuple[str, str]] = []
        self._in = False
        self._val: str | None = None
        self._txt: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "select" and a.get("name") == "DersBransKoduId":
            self._in = True
        elif tag == "option" and self._in:
            self._val, self._txt = a.get("value") or "", []

    def handle_endtag(self, tag):
        if tag == "option" and self._val is not None:
            kod = "".join(self._txt).strip()
            if self._val.strip().isdigit() and kod:
                self.out.append((self._val.strip(), kod))
            self._val = None
        elif tag == "select":
            self._in = False

    def handle_data(self, data):
        if self._val is not None:
            self._txt.append(data)


def parse_branches(html: str) -> list[tuple[str, str]]:
    """Sayfadaki seçim kutusu → [(id, 'BLG'), …]. Boşsa ValueError."""
    p = _Secenek()
    p.feed(html)
    if not p.out:
        raise ValueError("branş listesi bulunamadı (sayfa yapısı değişmiş olabilir)")
    return p.out


# -------------------------------------------------------------------- sakla
def store(con: sqlite3.Connection, branch: str, rows: list[FinalExam],
          status: str = "ok") -> None:
    """Branşın satırlarını YENİLE. Önceki çekimin satırları silinir: final
    programı ilan edildikten sonra güncellenebiliyor (yer, saat)."""
    con.execute("DELETE FROM final_exam WHERE branch=?", (branch,))
    con.executemany(
        "INSERT OR REPLACE INTO final_exam(crn, course_code, exam_date, start_min,"
        " end_min, kind, place, place_tba, branch) VALUES (?,?,?,?,?,?,?,?,?)",
        [(r.crn, r.course_code, r.exam_date, r.start_min, r.end_min, r.kind,
          r.place, int(r.place_tba), branch) for r in rows])
    con.execute(
        "INSERT OR REPLACE INTO final_exam_run(branch, status, rows, fetched_at)"
        " VALUES (?,?,?,?)", (branch, status, len(rows), db.now()))
    con.commit()


# -------------------------------------------------------------------- oku
def by_crn(con: sqlite3.Connection) -> dict[str, list[dict]]:
    """CRN → sınav oturumları (tarih sırasıyla). Tablo yoksa boş sözlük —
    eski katalogla açılan site de çalışmalı."""
    try:
        rows = con.execute(
            "SELECT crn, exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam ORDER BY exam_date, start_min").fetchall()
    except sqlite3.OperationalError:
        return {}
    out: dict[str, list[dict]] = {}
    for crn, d, s, e, k, p, t in rows:
        out.setdefault(crn, []).append(
            {"date": d, "start": s, "end": e, "kind": k, "place": p or "",
             "tba": bool(t)})
    return out


def oturumlar(con: sqlite3.Connection, crn: str) -> list[dict]:
    """Tek şube (CRN'den yükle / katalog araması bu yoldan geliyor)."""
    try:
        rows = con.execute(
            "SELECT exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam WHERE crn=? ORDER BY exam_date, start_min", (crn,)).fetchall()
    except sqlite3.OperationalError:
        return []
    return [{"date": d, "start": s, "end": e, "kind": k, "place": p or "", "tba": bool(t)}
            for d, s, e, k, p, t in rows]


def ozet(con: sqlite3.Connection) -> dict | None:
    """Ne zaman çekildi, kaç şube. Arayüz "son güncelleme" yazmak için."""
    try:
        r = con.execute("SELECT COUNT(DISTINCT crn), MIN(exam_date), MAX(exam_date)"
                        " FROM final_exam").fetchone()
        t = con.execute("SELECT MAX(fetched_at) FROM final_exam_run").fetchone()[0]
    except sqlite3.OperationalError:
        return None
    if not r or not r[0]:
        return None
    return {"crns": r[0], "first": r[1], "last": r[2], "fetched": t}
