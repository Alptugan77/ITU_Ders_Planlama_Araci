"""★★ Faz 163 — kaydedilen programın denetimi (sıralı listenin 2. maddesi).

Kaydedilen program yalnız (ders, CRN) çiftleriydi. Veri tazelendikçe
(kayıt haftasında her gün, yeni dönemin şubeleri ilan edilince) şube
kaldırılabiliyor, saati ya da dersliği değişebiliyor, kontenjanı doluyor;
İTÜ CRN'leri her dönem yeniden dağıttığı için aynı CRN başka bir derse de
geçebiliyor. Araç bunların hiçbirini söylemiyordu: kart yalnız "şube bu
dönemin verisinde bulunmamaktadır" diyordu ve "Programa yükle" bulunamayan
dersi SESSİZCE düşürüyordu.

Artık kayıt anında her şubenin saatleri de saklanıyor (`saved_pick.slots`,
`saved_alt.slots`) ve program her açılışta güncel katalogla karşılaştırılıyor.

Sorun türleri (`tur`):
* ``yok``        — CRN katalogda yok (şube kaldırılmış ya da dönem değişmiş)
* ``baska_ders`` — CRN artık başka bir derse ait
* ``saat``       — saatler kayıttan sonra değişmiş (yalnız saklı saat varsa)
* ``dolu``       — kontenjan dolu (veri tarihine göre)
* ``cakisma``    — güncel saatlerle programdaki başka bir dersle çakışıyor
* ``onsart``     — önceki dönemin geçilemeyen dersi bunun önşartı (Faz 254;
  öğrencinin notlarına baktığı için `server._onsart_dusen` ekliyor)

Yerine geçebilecek şube ARAYÜZDE bulunuyor: adayların şubeleri bölüm/program
kısıtından zaten geçmiş durumda; burada bir kez daha süzmek iki ayrı kural
demek olurdu.
"""
from __future__ import annotations

import json
import sqlite3

from .normalize import normalize_course_code

# (gün, başlangıç dk, bitiş dk)
Saat = tuple[int, int, int]


def saatler(con: sqlite3.Connection, crn: str) -> list[Saat]:
    return [(int(d), int(b), int(s)) for d, b, s in con.execute(
        """SELECT day_of_week, start_min, end_min FROM lesson_meeting
           WHERE crn=? AND day_of_week IS NOT NULL AND start_min IS NOT NULL
           ORDER BY day_of_week, start_min""", (str(crn),))]


def anlik_goruntu(con: sqlite3.Connection, crns) -> dict[str, str]:
    """Kayıt anındaki saatler, CRN → JSON metni ([[gün, baş, bit], …])."""
    return {str(c): json.dumps(saatler(con, c)) for c in crns if c}


def _cakisir(a: list[Saat], b: list[Saat]) -> bool:
    return any(x[0] == y[0] and x[1] < y[2] and y[1] < x[2] for x in a for y in b)


def _dil_kok(kod: str) -> str:
    """BLG 223E ve BLG 223 aynı dersin iki dili: CRN'in sahibini karşılaştırırken
    yalnız dil farkı sorun sayılmıyor."""
    k = normalize_course_code(kod) or ""
    return k[:-1] if k.endswith("E") and k[-2:-1].isdigit() else k


def denetle(con: sqlite3.Connection, picks: list[dict]) -> list[dict]:
    """`picks` = [{course, crn, slots?}] → sorun listesi (boşsa sorun yok).

    Her sorun: {tur, course, crn, ...}. ``saat`` için `eski`/`yeni`,
    ``baska_ders`` için `simdiki`, ``cakisma`` için `ile` (öbür ders),
    ``dolu`` için `capacity`/`enrolled`.
    """
    sorunlar: list[dict] = []
    guncel: dict[str, list[Saat]] = {}
    for p in picks:
        course, crn = str(p.get("course") or ""), str(p.get("crn") or "")
        if not crn:
            continue
        row = con.execute(
            "SELECT course_code, capacity, enrolled FROM lesson WHERE crn=?",
            (crn,)).fetchone()
        if row is None:
            sorunlar.append({"tur": "yok", "course": course, "crn": crn})
            continue
        if _dil_kok(row[0]) != _dil_kok(course):
            sorunlar.append({"tur": "baska_ders", "course": course, "crn": crn,
                             "simdiki": row[0]})
            continue
        simdi = saatler(con, crn)
        guncel[course] = simdi
        eski_metin = p.get("slots")
        if eski_metin:
            try:
                eski = [tuple(int(x) for x in s) for s in json.loads(eski_metin)]
            except (ValueError, TypeError):
                eski = None
            if eski is not None and sorted(eski) != sorted(simdi):
                sorunlar.append({"tur": "saat", "course": course, "crn": crn,
                                 "eski": [list(s) for s in eski],
                                 "yeni": [list(s) for s in simdi]})
        kap, yaz = int(row[1] or 0), int(row[2] or 0)
        if kap > 0 and yaz >= kap:
            sorunlar.append({"tur": "dolu", "course": course, "crn": crn,
                             "capacity": kap, "enrolled": yaz})
    dersler = list(guncel)
    for i, a in enumerate(dersler):
        for b in dersler[i + 1:]:
            if _cakisir(guncel[a], guncel[b]):
                crn_a = next(str(p["crn"]) for p in picks if p.get("course") == a)
                sorunlar.append({"tur": "cakisma", "course": a, "crn": crn_a, "ile": b})
    return sorunlar
