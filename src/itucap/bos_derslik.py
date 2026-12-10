"""FAZ 189 — Boş derslik bulucu.

Kullanıcı listesi (09.12.2026, madde 1): bir bina ve bir saat seç (ya da
"şimdi"), o saatte dersi OLMAYAN derslikleri gör. Katalogda her şubenin
buluşmasında bina ve derslik var (`lesson_meeting.building/room`); yeni bir
veri gerekmiyor.

★★ Dürüstlük sınırı: katalog yalnız DÖNEMLİK ders programını biliyor.
Sınav, etkinlik, telafi dersi, kulüp rezervasyonu ve kilitli kapı burada
yok. Arayüz bunu "boş" değil "programlı ders yok" diye söylüyor; sonuç bir
tahmin, garanti değil.

Kurallar (hepsi ölçüldü, 202710 kataloğu, 3869 buluşma):

* Derslik adı `--` ya da boşsa derslik ilan edilmemiş (1447 buluşma). Bu
  buluşmaların hangi derslikte olduğu bilinmiyor; o binada ilan edilmemiş
  bir ders sürüyorsa sonuç ona göre İŞARETLENİYOR (`ilansiz`), çünkü
  "boş" görünen bir derslik aslında o ders olabilir.
* `undeclared` bina kodu bir bina değil.
* Çevrimiçi ("Virtual") ve sınav şubeleri (Faz 111) derslik tutmuyor.
* Derslik listesi katalogdan çıkıyor: dönem boyunca hiç dersi olmayan
  derslik bilinmiyor ve listelenmiyor.
"""
from __future__ import annotations

import sqlite3

GUN_SONU = 24 * 60
_BOS_ODA = {"", "--", "-", "---"}
_BINA_DEGIL = {"", "undeclared", "--"}


def _gecerli_oda(oda: str | None) -> bool:
    return (oda or "").strip() not in _BOS_ODA


def _sinav_ya_da_cevrimici(yontem: str | None) -> bool:
    y = (yontem or "").lower()
    return "virtual" in y or "online" in y or "sınav" in y or "exam" in y


def bulusmalar(con: sqlite3.Connection) -> list[dict]:
    """Derslik tutan bütün buluşmalar (bina, derslik, gün, başlangıç, bitiş)."""
    out = []
    for bina, oda, gun, bas, bit, yontem, kod in con.execute(
        """SELECT m.building, m.room, m.day_of_week, m.start_min, m.end_min,
                  l.teaching_method, l.course_code
             FROM lesson_meeting m JOIN lesson l ON l.crn = m.crn
            WHERE m.day_of_week IS NOT NULL AND m.start_min IS NOT NULL
              AND m.end_min IS NOT NULL"""):
        bina = (bina or "").strip()
        if bina in _BINA_DEGIL or _sinav_ya_da_cevrimici(yontem):
            continue
        out.append({"bina": bina, "oda": (oda or "").strip(), "gun": int(gun),
                    "bas": int(bas), "bit": int(bit), "ders": kod or ""})
    return out


def bos_derslikler(con: sqlite3.Connection, gun: int, dakika: int,
                   bina: str | None = None, en_az: int = 0) -> dict:
    """`gun` (1=Pzt) ve `dakika` (gece yarısından beri) anında boş derslikler.

    Dönüş: bina başına derslik listesi. Her derslik için `kadar` = o gün
    sıradaki dersin başladığı dakika (yoksa None → gün sonuna kadar boş),
    `sure` = kaç dakika boş. `en_az` dakikadan kısa boşluklar elenir.
    Dolu derslikler de sayılıyor (`dolu`) ki "binada 40 derslik var, 3'ü boş"
    denebilsin.
    """
    if not 1 <= int(gun) <= 7:
        raise ValueError("gün 1–7 arasında olmalı")
    if not 0 <= int(dakika) < GUN_SONU:
        raise ValueError("saat 00:00–23:59 arasında olmalı")
    gun, dakika = int(gun), int(dakika)
    hepsi = bulusmalar(con)
    adlar = {k: (a or "", c or "") for k, a, c in
             con.execute("SELECT code, name, campus FROM building")}

    odalar: dict[tuple[str, str], list[dict]] = {}
    ilansiz: dict[str, list[str]] = {}
    for m in hepsi:
        if bina and m["bina"] != bina:
            continue
        if not _gecerli_oda(m["oda"]):
            if m["gun"] == gun and m["bas"] <= dakika < m["bit"]:
                ilansiz.setdefault(m["bina"], []).append(m["ders"])
            continue
        odalar.setdefault((m["bina"], m["oda"]), []).append(m)

    binalar: dict[str, dict] = {}
    for (b, oda), ms in odalar.items():
        bugun = sorted((x for x in ms if x["gun"] == gun), key=lambda x: x["bas"])
        suren = next((x for x in bugun if x["bas"] <= dakika < x["bit"]), None)
        kayit = binalar.setdefault(b, {
            "kod": b, "ad": adlar.get(b, ("", ""))[0], "kampus": adlar.get(b, ("", ""))[1],
            "bos": [], "dolu": 0,
            "ilansiz": sorted(set(ilansiz.get(b, []))),
        })
        if suren:
            kayit["dolu"] += 1
            continue
        sonraki = next((x for x in bugun if x["bas"] > dakika), None)
        kadar = sonraki["bas"] if sonraki else None
        sure = (kadar if kadar is not None else GUN_SONU) - dakika
        if sure < en_az:
            continue
        kayit["bos"].append({"oda": oda, "kadar": kadar, "sure": sure,
                             "sonraki": sonraki["ders"] if sonraki else "",
                             # Haftada kaç ders saati: az kullanılan derslik
                             # (ör. laboratuvar) genelde kilitli olabilir.
                             "hafta": len(ms)})

    for k in binalar.values():
        # Uzun boşluk önce; aynıysa derslik adına göre (A101 < A102).
        k["bos"].sort(key=lambda x: (-x["sure"], x["oda"]))
    liste = sorted(binalar.values(), key=lambda k: (-len(k["bos"]), k["kod"]))
    return {"gun": gun, "dakika": dakika, "bina": bina or "",
            "binalar": liste,
            "bosToplam": sum(len(k["bos"]) for k in liste),
            "odaToplam": sum(len(k["bos"]) + k["dolu"] for k in liste)}


def bina_listesi(con: sqlite3.Connection) -> list[dict]:
    """Derslik bilgisi olan binalar (seçim kutusu için), derslik sayısıyla."""
    say: dict[str, set[str]] = {}
    for m in bulusmalar(con):
        if _gecerli_oda(m["oda"]):
            say.setdefault(m["bina"], set()).add(m["oda"])
    adlar = {k: (a or "", c or "") for k, a, c in
             con.execute("SELECT code, name, campus FROM building")}
    return sorted(({"kod": b, "ad": adlar.get(b, ("", ""))[0],
                    "kampus": adlar.get(b, ("", ""))[1], "oda": len(o)}
                   for b, o in say.items()), key=lambda x: x["kod"])
