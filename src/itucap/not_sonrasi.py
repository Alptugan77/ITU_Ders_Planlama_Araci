"""★ Faz 164 — NOTLAR GELİNCE: transkript değişince ne değişti?

Dönem sonunda öğrenci notlarını girer (elle, yapıştırarak ya da PDF ile) ve
sayfa sessizce yeniden kurulur. Hangi dersin geçildiği, hangisinde kalındığı,
GNO'nun ve dönem kredi sınırının nasıl değiştiği hiçbir yerde birlikte
görünmüyordu — öğrenci bunları ayrı panellerde kendisi karşılaştırıyordu.

Bu modül transkript yazan her uçtan ÖNCE ve SONRA aynı küçük özeti alıp
farkını çıkarıyor. Tam raporu (≈1.5 sn) iki kez kurmuyoruz: yalnız notlar,
GNO, kazanılan kredi ve yönetmelik tavanı. Mezuniyet tahminindeki değişimi
arayüz eski ve yeni yol haritasından kendisi okuyor.
"""
from __future__ import annotations

import sqlite3

from . import policy as POL
from . import rules as R
from . import student as S
from .sinif import sinif_no


def durum(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
          settings, plan_id: int | None = None) -> dict:
    """Farkı çıkarılacak küçük özet. `collect` ile AYNI kaynaklar ve kurallar:
    GNO `POL.gpa`, kredi `POL.earned_credits`, tavan `POL.load_limit`."""
    notlu = S.graded(ucon, student_id)
    gecen = S.grades(ucon, student_id)
    g = POL.gpa(con, notlu, S.uncertain_grades(ucon, student_id))
    ikinci = "cap" if "cap" in (settings.second_kinds or ()) else settings.second_kind
    donem = int(settings.donem or 0)
    sinif = sinif_no(con, ucon, notlu, gecen, settings, donem, plan_id)          # Faz 258
    gz = POL.gozetim_durumu(g.value, g.counted, donem, sinif_no=sinif)
    yuk = (POL.load_limit(g.value, second_kind=ikinci, gozetim=bool(gz and gz["gozetim"]),
                          gozetim_max=(gz or {}).get("maxKredi") or 0)
           if g.counted else None)
    return {
        "graded": dict(notlu),
        "taking": sorted(S.in_progress(ucon, student_id)),
        "gpa": round(g.value, 2) if g.counted else None,
        "credits": round(POL.earned_credits(con, gecen), 1),
        "maxLoad": yuk.maximum if yuk else None,
        "gozetim": bool(gz and gz["gozetim"]) if gz else None,          # Faz 166
        "sinif": sinif if g.counted else None,
    }


def fark(con: sqlite3.Connection, once: dict, sonra: dict) -> dict | None:
    """İki özet arasındaki fark; hiçbir şey değişmediyse `None`."""
    a, b = once.get("graded") or {}, sonra.get("graded") or {}
    adlar: dict[str, str] = {}
    kodlar = sorted(set(a) | set(b))
    if kodlar:
        yer = ",".join("?" * len(kodlar))
        adlar = {r[0]: r[1] or "" for r in con.execute(
            f"SELECT code, name FROM course WHERE code IN ({yer})", kodlar)}

    def satir(kod, eski=None, yeni=None):
        return {"course": kod, "title": adlar.get(kod, ""), "old": eski, "grade": yeni}

    gecilen, kalinan, degisen = [], [], []
    for kod in sorted(b):
        eski, yeni = a.get(kod), b[kod]
        if eski == yeni:
            continue
        if R.passed(yeni) and not R.passed(eski):
            gecilen.append(satir(kod, eski, yeni))
        elif not R.passed(yeni):
            kalinan.append(satir(kod, eski, yeni))
        else:
            degisen.append(satir(kod, eski, yeni))
    silinen = [satir(k, a[k]) for k in sorted(set(a) - set(b))]
    # "Devam ediyor" işaretli olup sonucu girilmemiş dersler: bir sonraki
    # adımın ne olduğunu söylemek için.
    bekleyen = [k for k in sonra.get("taking") or [] if k not in b]

    def cift(alan):
        x, y = once.get(alan), sonra.get(alan)
        return None if x == y else {"old": x, "new": y}

    out = {
        "passed": gecilen, "failed": kalinan, "changed": degisen, "removed": silinen,
        "gpa": cift("gpa"), "credits": cift("credits"), "maxLoad": cift("maxLoad"),
        "gozetim": cift("gozetim"), "sinif": cift("sinif"),
        "stillTaking": bekleyen,
    }
    if not any(out[k] for k in ("passed", "failed", "changed", "removed",
                                "gpa", "credits", "maxLoad", "gozetim", "sinif")):
        return None
    return out
