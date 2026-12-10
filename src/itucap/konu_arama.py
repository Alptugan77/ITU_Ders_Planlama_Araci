"""★ FAZ 209 — Konuya göre ders arama (liste 10.12.2026, madde 1).

Faz 196 OBS ders katalog formlarını (tanım + 14 haftalık konu, TR ve EN)
getirdi ama yalnız bir dersin penceresinde gösteriyordu. Öğrenci çoğu zaman
tersini soruyor: "makine öğrenmesi işleyen hangi seçmeli var?". Bu modül
aramanın dizinini kuruyor; aramanın kendisi tarayıcıda (`konuAra`, JS) —
dizin bir kez iniyor, sonra her harf yerel.

Dizin satırı: `{"k": "BLG 223", "c": ["BLG 223", "BLG 223E"],
"ad": [tr, en], "t": [tanım tr, tanım en], "h": [[hafta, tr, en], …]}`.
Yalnız dolu formlar (iskelet form aramada gürültü olurdu).

* Yerel sürüm: `/api/konudizin` katalogdan kurar.
* Yayınlanan site: katalog her açılışta iniyor, içerik oraya girmiyor
  (Faz 196); `site_kur` dizini `ders-icerik/dizin.json` olarak yazıyor ve
  sayfa onu yalnız arama penceresi açılınca indiriyor.
"""
from __future__ import annotations

import sqlite3

from . import ders_katalog as DK

DIZIN_DOSYASI = "dizin.json"


def _iki(v: dict, alan: str) -> list[str]:
    x = v.get(alan) or {}
    if not isinstance(x, dict):
        return ["", ""]
    return [str(x.get("tr") or ""), str(x.get("en") or "")]


def satir(v: dict) -> dict | None:
    """Bir formun dizin satırı; boş formda None."""
    if not v or not v.get("dolu") or not v.get("anahtar"):
        return None
    tr = {h["hafta"]: h.get("konu") or "" for h in (v.get("haftalar") or {}).get("tr") or []}
    en = {h["hafta"]: h.get("konu") or "" for h in (v.get("haftalar") or {}).get("en") or []}
    haftalar = [[n, tr.get(n, ""), en.get(n, "")] for n in sorted(set(tr) | set(en))
                if tr.get(n) or en.get(n)]
    return {"k": v["anahtar"], "c": list(v.get("kodlar") or [v["anahtar"]]),
            "ad": _iki(v, "ad"), "t": _iki(v, "tanim"), "h": haftalar}


def dizin_kur(brans_dosyalari: dict[str, dict]) -> list[dict]:
    """`ders_katalog.brans_dosyalari` çıktısından, anahtara göre sıralı."""
    out = []
    for dersler in brans_dosyalari.values():
        for v in dersler.values():
            s = satir(v)
            if s:
                out.append(s)
    return sorted(out, key=lambda s: s["k"])


def dizin(con: sqlite3.Connection) -> list[dict]:
    return dizin_kur(DK.brans_dosyalari(con))


def ders_bilgisi(con: sqlite3.Connection, kodlar: list[str], rol_of: dict[str, str]) -> dict:
    """Arama sonucundaki kodlar için: bu dönem açık şube sayısı ve plandaki rol.

    `rol_of`: kod → ANADAL / CAP / YANDAL (havuz seçenekleri dahil). Ek sınav
    şubeleri sayılmıyor (Faz 111)."""
    kodlar = [str(k) for k in kodlar if k][:200]
    if not kodlar:
        return {}
    yer = ",".join("?" * len(kodlar))
    subeler = dict(con.execute(
        f"""SELECT course_code, COUNT(*) FROM lesson
            WHERE course_code IN ({yer})
              AND COALESCE(teaching_method, '') NOT IN ('Ek Sınav', 'Sınırsız Sınav')
            GROUP BY course_code""", kodlar).fetchall())
    return {k: {"subeler": int(subeler.get(k, 0)), "rol": rol_of.get(k, "PLAN_DISI")}
            for k in kodlar}
