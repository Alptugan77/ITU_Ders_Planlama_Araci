"""★ FAZ 212 — yılda bir gelen verinin kendiliğinden alınması (liste 10.12.2026, madde 5).

İki veri elle bekleniyordu (`docs/acik-isler.md`, "Takvime bağlı"):

* **Not dağılımları.** Bir dönemin harf notu dağılımları dönem bitip notlar
  açıklandıktan sonra OBS'de yayınlanıyor (Güz 2026 → Şubat 2027). Katalog
  sürümü ise ancak biri `make notdagilimi` çalıştırırsa yenileniyordu.
* **Akademik takvim.** İTÜ yeni yılın takvimini yaz başında ilan ediyor;
  `AKADEMIK_TAKVIM` / `KAYIT_TAKVIMI` (arayüz JS) elle giriliyor. Eklenmezse
  yoklama, haftalık çalışma ve `.ics` tarihleri tahmine düşüyor (Faz 184).

Bu modül yalnız KARAR veriyor (ağa dokunan kısım `pipeline yeni-veri`de):
`yeni-veri.yml` her gün bir istekle bakıyor; not dağılımı geldiyse çekip yeni
katalog sürümü açıyor, takvim geldiyse bir issue açıyor (takvim tablosu
okunup koda girilmeden önce bir insan bakmalı: tatiller, kayıt saatleri).
"""
from __future__ import annotations

import re
import sqlite3

# Yoklamada sorulan dersler: her dönem açılan, kalabalık, dağılımı hep
# yayınlanan dersler. Biri yetiyor; ikincisi yedek.
YOKLAMA_DERSLERI = ("MAT 103E", "FIZ 101E")


def son_biten_donem(katalog_kodu: str) -> str:
    """Katalogdaki dönemden önceki DÜZENLİ dönem (yaz atlanıyor).

    `202720` (2026-27 bahar) → `202710`; `202710` → `202620`; `202730` → `202720`."""
    k = str(katalog_kodu or "")
    if len(k) != 6 or not k.isdigit():
        return ""
    yil, yari = int(k[:4]), k[4:]
    return {"10": f"{yil - 1}20", "20": f"{yil}10", "30": f"{yil}20"}.get(yari, "")


def notlar_var_mi(con: sqlite3.Connection, donem: str) -> bool:
    try:
        return con.execute("SELECT 1 FROM grade_distribution WHERE term = ? LIMIT 1",
                           (donem,)).fetchone() is not None
    except sqlite3.OperationalError:
        return False


def guncellenecek_dersler(con: sqlite3.Connection) -> list[str]:
    """`notdagilimi --guncelle` kapsamı: dağılımı daha önce bulunmuş her ders
    (takma ad tablosu) + bu dönem açık şubesi olan dersler. Kişisel plan
    gerekmiyor: akış ayar dosyası olmadan çalışıyor."""
    kodlar: set[str] = set()
    for sorgu in ("SELECT course_code FROM grade_distribution_alias",
                  "SELECT DISTINCT course_code FROM lesson WHERE course_code IS NOT NULL"):
        try:
            kodlar |= {r[0] for r in con.execute(sorgu) if r[0]}
        except sqlite3.OperationalError:
            pass
    return sorted(kodlar)


def takvim_yeni_yillar(sayfadaki_yillar: list[str], takvim_donemleri: set[str]) -> list[str]:
    """Sayfada ilan edilmiş ama araçta olmayan akademik yıllar.

    "2027-2028" yılının güz kodu `202810`. Araçtaki en yeni güzden ESKİ yıllar
    sayılmıyor (sayfa geçmiş yılları da listeliyor)."""
    en_yeni = max((int(d[:4]) for d in takvim_donemleri if d.endswith("10")), default=0)
    out = []
    for y in sorted(set(sayfadaki_yillar)):
        m = re.fullmatch(r"(20\d\d)-(20\d\d)", y)
        if not m or int(m.group(2)) != int(m.group(1)) + 1:
            continue
        guz = int(m.group(2))
        if guz > en_yeni and f"{guz}10" not in takvim_donemleri:
            out.append(y)
    return out


def takvim_yillari(sayfa_metni: str) -> list[str]:
    """Takvim sayfasındaki "2026-2027" biçimli akademik yıllar."""
    return sorted({f"{a}-{b}" for a, b in re.findall(r"(20\d\d)\s*[-–]\s*(20\d\d)", sayfa_metni or "")})
