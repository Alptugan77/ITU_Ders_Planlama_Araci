"""★★ FAZ 245 — GÜNLÜK VERİ: site yayını beklemeden değişen bilgiler.

Site kataloğu yalnız yeniden yayınlanınca tazeleniyor (son yayın haftalar
önce olabilir). Final yerleri ise dönemin son haftalarında gün gün
açıklanıyor: 22.12.2026'da "İlgili Bölümce Açıklanacak" yazan sınavın yeri
OBS'de belli olsa da sitede görünmüyordu.

Akış (`.github/workflows/gunluk-veri.yml`) her sabah bu modülle küçük JSON
dosyaları üretip `gunluk-veri` dalına yazıyor; tarayıcı dosyayı
raw.githubusercontent.com'dan okuyor (canlı kontenjanla aynı yol, Faz 186).
Sitenin yeniden yayınlanması gerekmiyor.

Dosya `finaller.json`:
    {"term": "202710", "zaman": "…Z", "brans": 350,
     "finaller": {"12462": [["2027-01-08", 900, 1020, "final", "yer", 0]]}}

⚠️ **CRN dönemler arasında yeniden kullanılıyor.** Dosya dönemini taşıyor ve
yalnız o dönemin final aralığına düşen satırlar yazılıyor; tarayıcı da
dönemi tutmayan dosyayı yok sayıyor. Aksi hâlde Şubat'ta bahar şubesine güz
finali yazılırdı.
⚠️ **Eski veri yeninin üstüne yazılmıyor.** OBS kapalıysa katalogdaki eski
satırlar "bugünün verisi" gibi yayınlanmaz: çekim bugün yapılmamışsa ya da
branşların yarısından azı okunduysa dosya olduğu gibi kalıyor.
"""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from pathlib import Path

from . import takvim_kapsami

# Finaller ilk sınavdan bu kadar gün önce çekilmeye başlanıyor; ek sınav ve
# ertelenenler için sonrasında da biraz pay var.
FINAL_ONCE_GUN = 45
FINAL_PAY_GUN = 14


def _simdi() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def final_araligi(term: str, takvim: dict[str, dict] | None = None) -> tuple[dt.date, dt.date] | None:
    """Dönemin final satırlarının düşebileceği tarih aralığı; takvim yoksa None."""
    ak = takvim_kapsami.yukle()[0] if takvim is None else takvim
    f = (ak.get(str(term)) or {}).get("final") or []
    if len(f) != 2:
        return None
    pay = dt.timedelta(days=FINAL_PAY_GUN)
    return dt.date.fromisoformat(f[0]) - pay, dt.date.fromisoformat(f[1]) + pay


def final_zamani(term: str, bugun: dt.date, takvim: dict[str, dict] | None = None) -> bool:
    """Bugün bu dönemin finallerini çekmeye değer mi?"""
    a = final_araligi(term, takvim)
    if not a:
        return False
    ilk = a[0] + dt.timedelta(days=FINAL_PAY_GUN)
    return ilk - dt.timedelta(days=FINAL_ONCE_GUN) <= bugun <= a[1]


def finaller_json(con: sqlite3.Connection, term: str, bugun: dt.date,
                  takvim: dict[str, dict] | None = None) -> tuple[dict | None, str]:
    """`final_exam` tablosundan dosya içeriği; yayınlanmayacaksa (None, neden)."""
    aralik = final_araligi(term, takvim)
    if not aralik:
        return None, f"{term} akademik takvimde yok"
    try:
        kosu = con.execute(
            "SELECT status, COUNT(*) FROM final_exam_run WHERE fetched_at >= ? GROUP BY status",
            (bugun.isoformat(),)).fetchall()
        brans = con.execute(
            "SELECT COUNT(DISTINCT substr(course_code, 1, instr(course_code || ' ', ' ') - 1))"
            " FROM lesson WHERE course_code IS NOT NULL").fetchone()[0]
    except sqlite3.OperationalError as e:
        return None, f"tablo yok: {e}"
    okunan = sum(n for _, n in kosu)
    if not okunan or okunan * 2 < brans:
        return None, f"bugün yalnız {okunan}/{brans} branş okundu"
    out: dict[str, list] = {}
    disarida = 0
    for crn, d, s, e, k, p, t in con.execute(
            "SELECT crn, exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam ORDER BY crn, exam_date, start_min"):
        if not aralik[0].isoformat() <= d <= aralik[1].isoformat():
            disarida += 1
            continue
        out.setdefault(str(crn), []).append([d, s, e, k, p or "", int(bool(t))])
    if not out:
        return None, f"{term} aralığında final satırı yok ({disarida} satır başka dönemin)"
    return {"term": str(term), "zaman": _simdi(), "brans": okunan, "finaller": out}, ""


def yaz(yol: Path, veri: dict) -> None:
    """Dosyayı yaz. İçerik aynı kalsa da `zaman` yenileniyor: "bu sabah
    bakıldı, değişmemiş" ile "günlerdir bakılmadı" ayrı şeyler."""
    yol.parent.mkdir(parents=True, exist_ok=True)
    yol.write_text(json.dumps(veri, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
