"""Faz 144 — yeni dönem şubesi izleyicisi (denetim N2).

★ Sorun: yayındaki katalog güz şubeleriyle (202710) duruyor. Bahar şubeleri
itu-helper'da göründüğünde katalogu birinin kendi makinesinde `make refresh`
ile tazeleyip sürüm olarak yüklemesi gerekiyordu; kimse hatırlamazsa kayıt
gününe güz şubeleriyle girilirdi.

Bu modül tek bir soruyu cevaplar: *itu-helper'daki şubeler, katalogtaki
dönemin şubeleri mi, yoksa YENİ bir dönemin mi?*

Ölçü: (CRN, ders kodu) çiftlerinin Jaccard benzerliği. Aynı dönem içinde
itu-helper yalnız kontenjan/hoca/saat günceller, çiftler büyük ölçüde aynı
kalır (02.12.2026 ölçümü: 0.89). Yeni dönemde CRN'ler yeniden dağıtılır ve
ders karması değişir (güzün MAT 103E'si yerine baharın MAT 104E'si), çiftlerin
çoğu yenilenir. Eşik 0.5.

⚠️ Yarım dosya koruması: çok az şube içeren bir dosya (itu-helper'ın
kazıyıcısı yarıda kesildiyse) "yeni dönem" sayılmaz; `EN_AZ_SUBE`.

✔ Dönem kodu TARİHTEN değil katalogtan türetilir: bahar şubeleri Ocak'ta
ilan ediliyor ve `config.donem_kodu_tarihten` Ocak için boş döner. Yeni
dönem = katalogtaki dönemin bir sonrakisi.
"""
from __future__ import annotations

import sqlite3
from dataclasses import asdict, dataclass
from pathlib import Path

from .sources.ituhelper import normalize_course_code, read_psv

ESIK = 0.5
EN_AZ_SUBE = 1000


def sonraki_donem(kod: str) -> str:
    """`202710` → `202720` → `202730` → `202810`. Çözemezse boş."""
    kod = str(kod or "")
    if len(kod) != 6 or not kod.isdigit():
        return ""
    yil, yari = int(kod[:4]), kod[4:]
    return {"10": f"{yil}20", "20": f"{yil}30", "30": f"{yil + 1}10"}.get(yari, "")


def psv_ciftleri(yol: Path) -> set[tuple[str, str]]:
    """itu-helper `lessons.psv` → {(CRN, ders kodu)}."""
    return {(r[0], normalize_course_code(r[1]))
            for r in read_psv(yol) if len(r) > 1 and r[0].isdigit()}


def katalog_ciftleri(con: sqlite3.Connection) -> set[tuple[str, str]]:
    return {(str(crn), kod) for crn, kod in con.execute("SELECT crn, course_code FROM lesson")}


def katalog_donemi(con: sqlite3.Connection) -> str:
    """Katalogtaki şubelerin TEK dönemi; birden çok ya da hiç yoksa boş."""
    donemler = [str(r[0]) for r in con.execute(
        "SELECT DISTINCT term FROM lesson WHERE term IS NOT NULL AND term != ''")]
    return donemler[0] if len(donemler) == 1 else ""


def benzerlik(a: set, b: set) -> float:
    if not a and not b:
        return 1.0
    return len(a & b) / len(a | b)


@dataclass
class Karar:
    yeni_donem: bool
    katalog_donemi: str
    yeni_kod: str
    benzerlik: float
    katalog_sube: int
    kaynak_sube: int
    neden: str

    def sozluk(self) -> dict:
        return asdict(self)


def karar_ver(kaynak: set, katalog: set, katalog_kodu: str) -> Karar:
    """Saf karar: ağ ve disk yok, test edilebilir."""
    b = round(benzerlik(kaynak, katalog), 3)
    ortak = dict(katalog_donemi=katalog_kodu, benzerlik=b,
                 katalog_sube=len(katalog), kaynak_sube=len(kaynak))
    if len(kaynak) < EN_AZ_SUBE:
        return Karar(False, yeni_kod="", neden=f"kaynakta yalnız {len(kaynak)} şube; "
                     f"yarım dosya olabilir (en az {EN_AZ_SUBE})", **ortak)
    if b >= ESIK:
        return Karar(False, yeni_kod="", neden=f"aynı dönem (benzerlik {b} ≥ {ESIK})", **ortak)
    yeni = sonraki_donem(katalog_kodu)
    if not yeni:
        return Karar(False, yeni_kod="", neden="katalogun dönemi belirsiz; elle bakılmalı", **ortak)
    return Karar(True, yeni_kod=yeni, neden=f"yeni dönem (benzerlik {b} < {ESIK})", **ortak)


def eski_donem_finallerini_sil(con: sqlite3.Connection) -> int:
    """Dönem değişince final takvimi tablolarını boşaltır; silinen satır sayısı."""
    try:
        n = con.execute("SELECT COUNT(*) FROM final_exam").fetchone()[0]
        con.execute("DELETE FROM final_exam")
        con.execute("DELETE FROM final_exam_run")
    except sqlite3.OperationalError:            # eski şema: tablo yok
        return 0
    con.commit()
    return n
