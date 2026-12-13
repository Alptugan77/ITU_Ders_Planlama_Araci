"""GNO kurtarma ve ders tekrarı stratejisi — tamamen yerel (SQLite/stdlib)."""
from __future__ import annotations

import sqlite3
from typing import Iterable

from . import policy as POL
from . import student as S
from .prereq import CONDITIONAL_PASS, GRADE_POINTS

_KALAN_NOTLAR = frozenset({"FF", "VF", "FD", "BZ"})


def analiz(
    con: sqlite3.Connection,
    ucon: sqlite3.Connection,
    student_id: int,
    *,
    hedef_gno: float | None = None,
    hedef_not: str = "BA",
    acik_kodlar: Iterable[str] | None = None,
) -> dict:
    """Kredi ve not bazında en yüksek GNO kazancını veren ders tekrar planı."""
    target_grade = str(hedef_not or "BA").strip().upper()
    if target_grade not in GRADE_POINTS or target_grade in POL.GPA_EXCLUDED:
        target_grade = "BA"
    target_pts = float(GRADE_POINTS[target_grade])

    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    mevcut = POL.gpa(con, graded, uncertain)

    if acik_kodlar is not None:
        acik_set = {str(c).strip().upper() for c in acik_kodlar if str(c).strip()}
    else:
        try:
            acik_set = {
                str(r[0]).strip().upper()
                for r in con.execute(
                    "SELECT DISTINCT course_code FROM lesson WHERE course_code IS NOT NULL"
                )
            }
        except sqlite3.Error:
            acik_set = set()

    meta: dict[str, tuple[str, float, float]] = {}
    for code, name, cr, ects in con.execute("SELECT code, name, credits, ects FROM course"):
        meta[str(code).strip().upper()] = (
            str(name or ""),
            float(cr or 0.0),
            float(ects or 0.0),
        )

    adaylar: list[dict] = []
    for code, raw_g in graded.items():
        cg = str(raw_g or "").strip().upper()
        if cg in POL.GPA_EXCLUDED or cg not in GRADE_POINTS:
            continue
        norm = str(code).strip().upper()
        name, cr, ects = meta.get(norm, ("", 0.0, 0.0))
        if cr <= 0:
            continue
        cur_pts = float(GRADE_POINTS[cg])
        if cur_pts + 1e-9 >= target_pts:
            continue
        sim = dict(graded)
        sim[code] = target_grade
        after = POL.gpa(con, sim, [u for u in uncertain if u != code])
        delta = round(after.value - mevcut.value, 3)
        adaylar.append({
            "course": code,
            "name": name,
            "credits": round(cr, 1),
            "ects": round(ects, 1),
            "currentGrade": cg,
            "currentPoints": cur_pts,
            "targetGrade": target_grade,
            "targetPoints": target_pts,
            "newGpa": round(after.value, 2),
            "delta": delta,
            "failed": cg in _KALAN_NOTLAR,
            "conditional": cg in CONDITIONAL_PASS,
            "offered": norm in acik_set,
        })

    adaylar.sort(key=lambda a: (-a["delta"], -int(a["failed"]), -a["credits"], a["course"]))

    all_sim = dict(graded)
    for a in adaylar:
        all_sim[a["course"]] = target_grade
    tavan = POL.gpa(
        con,
        all_sim,
        [u for u in uncertain if u not in {a["course"] for a in adaylar}],
    )

    goal = round(float(hedef_gno), 2) if hedef_gno is not None else None
    onerilen: list[dict] = []
    reached = goal is None or mevcut.value + 1e-9 >= goal
    if goal is not None and not reached and adaylar:
        run_grades = dict(graded)
        run_uncertain = list(uncertain)
        for a in adaylar:
            run_grades[a["course"]] = target_grade
            if a["course"] in run_uncertain:
                run_uncertain = [u for u in run_uncertain if u != a["course"]]
            cum = POL.gpa(con, run_grades, run_uncertain)
            onerilen.append({
                **a,
                "cumGpa": round(cum.value, 2),
                "cumDelta": round(cum.value - mevcut.value, 3),
            })
            if cum.value + 1e-9 >= goal:
                reached = True
                break

    ek_kredi: float | None = None
    if goal is not None and goal > mevcut.value + 1e-9 and mevcut.credits > 0 and target_pts > goal:
        gerek = (goal * mevcut.credits - mevcut.points) / (target_pts - goal)
        ek_kredi = round(max(0.0, gerek), 1)

    return {
        "mevcutGno": round(mevcut.value, 2),
        "mevcutKredi": round(mevcut.credits, 1),
        "hedefGno": goal,
        "hedefNot": target_grade,
        "hedefeUlasildi": reached,
        "ulasabilecegiEnYuksekGno": round(tavan.value, 2),
        "ekYeniDersKredisi": ek_kredi,
        "adaylar": adaylar,
        "onerilenPlan": onerilen,
    }
