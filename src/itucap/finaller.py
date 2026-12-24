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

from . import db, takvim_kapsami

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
def _aralik(term: str) -> tuple[str, str]:
    """★ Faz 253 — dönemin sınav satırlarının tarih sınırları.

    Bahar kataloğu güz finalleri sürerken geliyor; tabloda o hafta güzün
    sınavları duruyor ve CRN'ler dönemler arasında yeniden kullanılıyor.
    Bahar şubesine güz sınavı yazılmasın. Dönem verilmemişse ya da takvimi
    bilinmiyorsa sınır yok (eski davranış)."""
    a = takvim_kapsami.final_araligi(term) if term else None
    return (a[0].isoformat(), a[1].isoformat()) if a else ("", "9999")


def by_crn(con: sqlite3.Connection, term: str = "") -> dict[str, list[dict]]:
    """CRN → sınav oturumları (tarih sırasıyla). Tablo yoksa boş sözlük —
    eski katalogla açılan site de çalışmalı."""
    try:
        rows = con.execute(
            "SELECT crn, exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam WHERE exam_date BETWEEN ? AND ?"
            " ORDER BY exam_date, start_min", _aralik(term)).fetchall()
    except sqlite3.OperationalError:
        return {}
    out: dict[str, list[dict]] = {}
    for crn, d, s, e, k, p, t in rows:
        out.setdefault(crn, []).append(
            {"date": d, "start": s, "end": e, "kind": k, "place": p or "",
             "tba": bool(t)})
    return out


def oturumlar(con: sqlite3.Connection, crn: str, term: str = "") -> list[dict]:
    """Tek şube (CRN'den yükle / katalog araması bu yoldan geliyor)."""
    try:
        rows = con.execute(
            "SELECT exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam WHERE crn=? AND exam_date BETWEEN ? AND ?"
            " ORDER BY exam_date, start_min", (crn, *_aralik(term))).fetchall()
    except sqlite3.OperationalError:
        return []
    return [{"date": d, "start": s, "end": e, "kind": k, "place": p or "", "tba": bool(t)}
            for d, s, e, k, p, t in rows]


def ozet(con: sqlite3.Connection, term: str = "") -> dict | None:
    """Ne zaman çekildi, kaç şube. Arayüz "son güncelleme" yazmak için."""
    try:
        r = con.execute("SELECT COUNT(DISTINCT crn), MIN(exam_date), MAX(exam_date)"
                        " FROM final_exam WHERE exam_date BETWEEN ? AND ?", _aralik(term)).fetchone()
        t = con.execute("SELECT MAX(fetched_at) FROM final_exam_run").fetchone()[0]
    except sqlite3.OperationalError:
        return None
    if not r or not r[0]:
        return None
    return {"crns": r[0], "first": r[1], "last": r[2], "fetched": t}


# ------------------------------------------------- sınav yoğunluğu ve çalışma
def _fin_date(raw: str | None):
    from datetime import date
    if not raw:
        return None
    try:
        return date.fromisoformat(str(raw).strip()[:10])
    except ValueError:
        return None


def _norm_final_items(finals_list) -> list[dict]:
    """Düz sınav satırlarını veya {course, finals:[...]} öbeklerini düzleştirir."""
    out: list[dict] = []
    for item in finals_list or ():
        if not isinstance(item, dict):
            continue
        course = str(item.get("course") or item.get("course_code") or "").strip()
        ects = item.get("ects")
        diff = item.get("difficulty")
        nested = item.get("finals")
        if isinstance(nested, list):
            for s in nested:
                if isinstance(s, dict):
                    merged = dict(s)
                    if course and not merged.get("course"):
                        merged["course"] = course
                    if ects is not None and merged.get("ects") is None:
                        merged["ects"] = ects
                    if diff is not None and merged.get("difficulty") is None:
                        merged["difficulty"] = diff
                    out.append(merged)
            continue
        out.append(dict(item))
    return out


def final_yogunluk_analizi(finals_list) -> dict:
    """Seçilen derslerin final takvimindeki çakışma, aynı gün ve sıkışıklık analizi."""
    items = _norm_final_items(finals_list)
    gecerli: list[tuple[dict, object]] = []
    gorulen: set[tuple[str, str, int | None, int | None]] = set()
    for it in items:
        d = _fin_date(it.get("date") or it.get("exam_date"))
        if d is None:
            continue
        course = str(it.get("course") or "").strip()
        start = it.get("start") if it.get("start") is not None else it.get("start_min")
        end = it.get("end") if it.get("end") is not None else it.get("end_min")
        key = (course, d.isoformat(), start, end)
        if key in gorulen:
            continue
        gorulen.add(key)
        gecerli.append(({
            "course": course,
            "date": d.isoformat(),
            "start": int(start) if start is not None else None,
            "end": int(end) if end is not None else None,
            "kind": str(it.get("kind") or "final"),
            "place": str(it.get("place") or ""),
        }, d))

    cakisan: list[dict] = []
    by_day: dict[str, list[dict]] = {}
    day_objs: dict[str, object] = {}
    for entry, dobj in gecerli:
        by_day.setdefault(entry["date"], []).append(entry)
        day_objs[entry["date"]] = dobj

    for date_iso, rows in sorted(by_day.items()):
        for i in range(len(rows)):
            for j in range(i + 1, len(rows)):
                a, b = rows[i], rows[j]
                if a["course"] and a["course"] == b["course"]:
                    continue
                sa, ea = a["start"], a["end"]
                sb, eb = b["start"], b["end"]
                if sa is not None and ea is not None and sb is not None and eb is not None:
                    if sa < eb and sb < ea:
                        cakisan.append({
                            "date": date_iso,
                            "courses": [a["course"], b["course"]],
                            "a": a["course"],
                            "b": b["course"],
                            "start": max(sa, sb),
                            "end": min(ea, eb),
                        })

    ayni_gun: list[dict] = []
    for date_iso, rows in sorted(by_day.items()):
        dersler = list(dict.fromkeys(r["course"] or "?" for r in rows))
        if len(rows) >= 2 and (len(dersler) >= 2 or not all(r["course"] for r in rows)):
            ayni_gun.append({
                "date": date_iso,
                "courses": dersler,
                "count": len(rows),
            })

    sikisik: list[dict] = []
    sorted_days = sorted(day_objs.keys())
    for k in range(len(sorted_days) - 1):
        d1_iso, d2_iso = sorted_days[k], sorted_days[k + 1]
        gap = (day_objs[d2_iso] - day_objs[d1_iso]).days
        if gap == 1:
            c1 = [r["course"] for r in by_day[d1_iso] if r["course"]]
            c2 = [r["course"] for r in by_day[d2_iso] if r["course"]]
            sikisik.append({
                "dates": [d1_iso, d2_iso],
                "courses": list(dict.fromkeys([*c1, *c2])),
                "gapDays": 1,
            })

    puan = 0
    puan += len(cakisan) * 40
    puan += sum(max(1, x["count"] - 1) * 25 for x in ayni_gun)
    puan += len(sikisik) * 10
    puan = min(100, puan)
    seviye = (
        "kritik" if cakisan or puan >= 50
        else "yogun" if puan >= 25
        else "orta" if puan >= 10
        else "rahat"
    )
    return {
        "cakisan": cakisan,
        "ayniGun": ayni_gun,
        "sikisik": sikisik,
        "yogunlukPuani": puan,
        "level": seviye,
        "totalExams": len(gecerli),
    }


def final_calisma_plani(finals_list, bugun_iso: str, gunluk_saat: float = 6.0) -> dict:
    """Sınava kalan gün ve ağırlığa göre günlük çalışma dağıtımı üretir."""
    from datetime import date, timedelta

    bugun = _fin_date(bugun_iso) or date.today()
    kapasite = max(0.5, float(gunluk_saat or 6.0))
    items = _norm_final_items(finals_list)

    ders_bilgi: dict[str, dict] = {}
    for it in items:
        d = _fin_date(it.get("date") or it.get("exam_date"))
        course = str(it.get("course") or "").strip()
        if d is None or not course or d < bugun:
            continue
        ects = float(it.get("ects") or 5.0)
        diff_raw = it.get("difficulty")
        diff = float(diff_raw.get("level") if isinstance(diff_raw, dict) else (diff_raw or 2.5))
        hedef = round(max(4.0, ects * 1.5 + max(0.0, diff - 2.0) * 2.0), 1)
        onceki = ders_bilgi.get(course)
        if onceki is None or d < onceki["date"]:
            ders_bilgi[course] = {
                "course": course,
                "date": d,
                "target": hedef,
                "remaining": hedef,
                "allocated": 0.0,
            }

    if not ders_bilgi:
        return {"gunler": [], "dersOzet": [], "gunlukSaat": kapasite, "toplamSaat": 0.0}

    son_sinav = max(x["date"] for x in ders_bilgi.values())
    toplam_gun = max(1, (son_sinav - bugun).days + 1)
    gunler: list[dict] = []

    for offset in range(toplam_gun):
        gun = bugun + timedelta(days=offset)
        aktif = [
            x for x in ders_bilgi.values()
            if x["remaining"] > 1e-6 and (x["date"] > gun or (x["date"] == gun == bugun))
        ]
        if not aktif:
            continue
        agirlik = {
            x["course"]: x["remaining"] / max(1, (x["date"] - gun).days)
            for x in aktif
        }
        top_w = sum(agirlik.values())
        butce = min(kapasite, sum(x["remaining"] for x in aktif))
        if top_w <= 0 or butce <= 0:
            continue

        aktif_sirali = sorted(aktif, key=lambda x: (x["date"], -x["remaining"], x["course"]))
        kalan_butce = butce
        gorevler: list[dict] = []
        for idx, x in enumerate(aktif_sirali):
            if idx == len(aktif_sirali) - 1:
                pay = min(x["remaining"], kalan_butce)
            else:
                pay = butce * (agirlik[x["course"]] / top_w)
                pay = min(x["remaining"], kalan_butce, round(pay * 4.0) / 4.0)
            pay = round(max(0.0, pay), 2)
            if pay <= 0:
                continue
            x["remaining"] = round(max(0.0, x["remaining"] - pay), 2)
            x["allocated"] = round(x["allocated"] + pay, 2)
            kalan_butce = round(max(0.0, kalan_butce - pay), 2)
            gorevler.append({
                "course": x["course"],
                "hours": pay,
                "daysLeft": max(0, (x["date"] - gun).days),
            })
        if gorevler:
            gunler.append({
                "date": gun.isoformat(),
                "hours": round(sum(t["hours"] for t in gorevler), 2),
                "tasks": gorevler,
            })

    ders_ozet = [
        {
            "course": x["course"],
            "date": x["date"].isoformat(),
            "plannedHours": round(x["allocated"], 2),
            "targetHours": round(x["target"], 2),
            "coverage": round(min(1.0, x["allocated"] / x["target"]), 2) if x["target"] else 1.0,
        }
        for x in sorted(ders_bilgi.values(), key=lambda x: (x["date"], x["course"]))
    ]
    return {
        "gunler": gunler,
        "dersOzet": ders_ozet,
        "gunlukSaat": kapasite,
        "toplamSaat": round(sum(g["hours"] for g in gunler), 2),
    }
