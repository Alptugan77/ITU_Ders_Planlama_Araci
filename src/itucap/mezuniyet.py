"""Mezuniyet denetim listesi — tamamen yerel (SQLite/stdlib)."""
from __future__ import annotations

import sqlite3
from typing import Iterable

from . import policy as POL
from . import prereq as P
from . import rules as R
from . import student as S


def _norm(code: str | None) -> str:
    return " ".join(str(code or "").strip().upper().split())


def _plan_listesi(ucon: sqlite3.Connection, student_id: int, settings) -> list[tuple[str, str, int]]:
    rows: list[tuple[str, str, int]] = []
    gorulen: set[tuple[str, int]] = set()
    try:
        for r in S.enrollments(ucon, student_id):
            pid = int(r["plan_id"])
            role = str(r["role"] or "ANADAL").upper()
            prog = str(r["program_code"] or "").upper()
            if pid and (role, pid) not in gorulen:
                gorulen.add((role, pid))
                rows.append((role, prog, pid))
    except sqlite3.Error:
        pass

    if not rows and settings is not None:
        aday = [("ANADAL", str(getattr(settings, "anadal_program", "") or "").upper(),
                 getattr(settings, "anadal_plan_id", None))]
        kinds = getattr(settings, "second_kinds", ()) or ()
        if "cap" in kinds or getattr(settings, "second_kind", "") == "cap":
            aday.append(("CAP", str(getattr(settings, "cap_program", "") or "").upper(),
                         getattr(settings, "cap_plan_id", None)))
        if "yandal" in kinds or getattr(settings, "second_kind", "") == "yandal":
            aday.append(("YANDAL", str(getattr(settings, "yandal_program", "") or "").upper(),
                         getattr(settings, "yandal_plan_id", None)))
        for role, prog, pid in aday:
            if pid and (role, int(pid)) not in gorulen:
                gorulen.add((role, int(pid)))
                rows.append((role, prog, int(pid)))
    return rows


def denetle(
    con: sqlite3.Connection,
    ucon: sqlite3.Connection,
    student_id: int,
    settings=None,
    *,
    staj_tamam: int = 0,
    staj_hedef: int = 0,
    secili_kodlar: Iterable[str] = (),
) -> dict:
    """Tüm mezuniyet koşullarını program bazında denetler."""
    grades = S.grades(ucon, student_id)
    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    secili_set = {_norm(c) for c in (secili_kodlar or ()) if _norm(c)}

    eval_grades = dict(grades)
    for sc in secili_set:
        if sc not in eval_grades:
            eval_grades[sc] = "DD"

    equivalences = R.load_equivalences(con, ucon=ucon)
    gpa_res = POL.gpa(con, graded, uncertain)
    have_credits = POL.earned_credits(con, eval_grades)

    thresholds = POL.load_thresholds()
    cond_rule = POL.load_conditional()
    planlar = _plan_listesi(ucon, student_id, settings)

    program_rapor: list[dict] = []
    checks: list[dict] = []
    tum_ders_kodlari: set[str] = set()
    hazir = bool(planlar)

    for role, prog_hint, plan_id in planlar:
        prow = con.execute(
            "SELECT id, program_code, title, plan_type FROM plan WHERE id=?",
            (plan_id,),
        ).fetchone()
        if prow is None:
            continue
        prog_code = (prog_hint or str(prow[1] or "")).strip().upper()
        title = str(prow[2] or prog_code)
        stats = R.plan_progress(con, plan_id, eval_grades, equivalences)
        open_slots = stats["open_slots"]

        acik_zorunlu: list[str] = []
        acik_havuz: list[dict] = []
        if open_slots:
            placeholders = ",".join("?" * len(open_slots))
            for sid_row, skind, scode, slabel, scats, sterm in con.execute(
                f"""SELECT id, slot_kind, course_code, pool_label_raw, pool_category, term_no
                    FROM plan_slot WHERE id IN ({placeholders})
                    ORDER BY term_no IS NULL, term_no, position""",
                open_slots,
            ):
                if skind == "REQUIRED" and scode:
                    acik_zorunlu.append(str(scode))
                else:
                    acik_havuz.append({
                        "slotId": int(sid_row),
                        "label": str(slabel or scats or "Seçmeli"),
                        "category": str(scats or ""),
                        "termNo": sterm,
                    })

        plan_kodlar = R.plan_codes(con, plan_id) if hasattr(R, "plan_codes") else set()
        if not plan_kodlar:
            plan_kodlar = {
                str(r[0]) for r in con.execute(
                    "SELECT course_code FROM plan_slot WHERE plan_id=? AND course_code IS NOT NULL",
                    (plan_id,),
                )
            }
        tum_ders_kodlari |= plan_kodlar

        eng = POL.ingilizce_kredi_durumu(con, plan_id, prog_code, eval_grades, equivalences)
        bitirme = POL.staj_bitirme_ozeti(con, eval_grades, plan_kodlar, have_credits)

        slot_ok = stats["slots_done"] >= stats["slots_total"] and stats["slots_total"] > 0
        if not slot_ok:
            hazir = False
        checks.append({
            "id": f"slots-{role.lower()}-{plan_id}",
            "role": role,
            "program": prog_code,
            "label": f"{prog_code} ({role}) ders planı",
            "status": "ok" if slot_ok else "missing",
            "done": stats["slots_done"],
            "total": stats["slots_total"],
            "detail": (
                f"{stats['slots_done']}/{stats['slots_total']} yuva tamam"
                + ("" if slot_ok else f" ({len(acik_zorunlu)} zorunlu, {len(acik_havuz)} seçmeli kaldı)")
            ),
            "verified": True,
        })

        if eng is not None:
            if not eng["ok"]:
                hazir = False
            oran_pct = round(eng["minRatio"] * 100)
            checks.append({
                "id": f"english-{role.lower()}-{plan_id}",
                "role": role,
                "program": prog_code,
                "label": f"{prog_code} %{oran_pct} İngilizce kredi oranı",
                "status": "ok" if eng["ok"] else "missing",
                "done": eng["englishDone"],
                "total": eng["targetCredits"] or eng["totalCredits"],
                "detail": f"%{eng['currentRatio']} ({eng['englishDone']:g} / {eng['totalCredits']:g} kredi)",
                "verified": eng.get("verified", True),
                "source": eng.get("source", ""),
            })

        if bitirme.get("bitirmeCourses"):
            bit_ok = bool(bitirme["bitirmeDone"]) and len(bitirme["bitirmeDone"]) >= len(bitirme["bitirmeCourses"])
            if not bit_ok:
                hazir = False
            checks.append({
                "id": f"bitirme-{role.lower()}-{plan_id}",
                "role": role,
                "program": prog_code,
                "label": f"{prog_code} bitirme çalışması",
                "status": "ok" if bit_ok else "missing",
                "done": len(bitirme["bitirmeDone"]),
                "total": len(bitirme["bitirmeCourses"]),
                "detail": (
                    f"{len(bitirme['bitirmeDone'])}/{len(bitirme['bitirmeCourses'])} tamam · "
                    f"{bitirme['bitirmeMinCredits']:g} kredi eşiği "
                    + ("sağlanıyor" if bitirme["bitirmeReady"] else f"({bitirme['bitirmeMissing']:g} kr eksik)")
                ),
                "verified": bool(bitirme.get("verified")),
                "source": bitirme.get("source", ""),
            })

        # ÇAP için ikinci anadalın kendi GNO'su (>= 2.00)
        cap_gpa_val: float | None = None
        if role == "CAP":
            cap_graded = {
                c: g for c, g in graded.items()
                if _norm(c) in {_norm(x) for x in plan_kodlar}
            }
            if cap_graded:
                cap_gpa = POL.gpa(con, cap_graded)
                cap_gpa_val = round(cap_gpa.value, 2) if cap_gpa.counted else None

        program_rapor.append({
            "role": role,
            "program": prog_code,
            "planId": int(plan_id),
            "title": title,
            "percent": stats["percent"],
            "slotsDone": stats["slots_done"],
            "slotsTotal": stats["slots_total"],
            "openRequired": acik_zorunlu,
            "openPools": acik_havuz,
            "creditsDone": stats["credits_done"],
            "creditsTotal": stats["credits_total"],
            "ectsDone": stats["ects_done"],
            "ectsTotal": stats["ects_total"],
            "englishRatio": eng,
            "bitirme": bitirme,
            "ownGpa": cap_gpa_val,
        })

    # GNO eşikleri
    genel_t = next(
        (t for t in thresholds if t.kind == "mezuniyet" and t.program in ("genel", "")),
        None,
    )
    genel_min = genel_t.minimum if genel_t else 2.00
    gpa_known = gpa_res.counted > 0
    gpa_ok = gpa_known and (gpa_res.value + 1e-9 >= genel_min)
    if not gpa_ok:
        hazir = False
    checks.append({
        "id": "gpa-genel",
        "role": "GENEL",
        "label": f"Genel GNO ≥ {genel_min:.2f}",
        "status": "ok" if gpa_ok else ("unknown" if not gpa_known else "missing"),
        "done": round(gpa_res.value, 2),
        "total": genel_min,
        "detail": (
            "Not girilmediği için GNO hesaplanamıyor" if not gpa_known
            else f"GNO {gpa_res.value:.2f} / {genel_min:.2f} ({gpa_res.credits:g} kr)"
        ),
        "verified": genel_t.verified if genel_t else True,
        "source": genel_t.source if genel_t else "MADDE 31/1",
    })

    if any(p["role"] == "CAP" for p in program_rapor):
        cap_uni = next(
            (t for t in thresholds if t.program == "cap" and t.kind == "mezuniyet" and t.minimum >= 2.4),
            None,
        )
        cap_uni_min = cap_uni.minimum if cap_uni else 2.50
        cap_uni_ok = gpa_known and (gpa_res.value + 1e-9 >= cap_uni_min)
        if not cap_uni_ok:
            hazir = False
        checks.append({
            "id": "gpa-cap-uni",
            "role": "CAP",
            "label": f"ÇAP mezuniyeti — üniversite GNO ≥ {cap_uni_min:.2f}",
            "status": "ok" if cap_uni_ok else ("unknown" if not gpa_known else "missing"),
            "done": round(gpa_res.value, 2),
            "total": cap_uni_min,
            "detail": (
                f"GNO {gpa_res.value:.2f} / {cap_uni_min:.2f}"
                if gpa_known else "Not girilmedi"
            ),
            "verified": cap_uni.verified if cap_uni else True,
            "source": cap_uni.source if cap_uni else "ÇAP/Yandal Yönergesi Madde 18",
        })

        cap_prog = next((p for p in program_rapor if p["role"] == "CAP"), None)
        cap_own_t = next(
            (t for t in thresholds if t.program == "cap" and t.kind == "mezuniyet" and t.minimum <= 2.1),
            None,
        )
        cap_own_min = cap_own_t.minimum if cap_own_t else 2.00
        own_val = cap_prog["ownGpa"] if cap_prog else None
        own_ok = own_val is not None and (own_val + 1e-9 >= cap_own_min)
        if own_val is not None and not own_ok:
            hazir = False
        checks.append({
            "id": "gpa-cap-own",
            "role": "CAP",
            "label": f"ÇAP ikinci anadal GNO ≥ {cap_own_min:.2f}",
            "status": "ok" if own_ok else ("unknown" if own_val is None else "missing"),
            "done": own_val if own_val is not None else 0.0,
            "total": cap_own_min,
            "detail": f"ÇAP dersleri GNO {own_val:.2f}" if own_val is not None else "ÇAP notlu ders yok",
            "verified": cap_own_t.verified if cap_own_t else True,
            "source": cap_own_t.source if cap_own_t else "ÇAP/Yandal Yönergesi Madde 18",
        })

    # Koşullu ders riski (DD/DC altında GNO < 2.00 ise mezuniyete engel)
    cond_courses = sorted(c for c, g in graded.items() if str(g).upper() in P.CONDITIONAL_PASS)
    cond_limit = (
        cond_rule.graduation_min_gpa
        if (cond_rule and cond_rule.graduation_min_gpa is not None)
        else 2.00
    )
    if cond_courses and gpa_known and gpa_res.value + 1e-9 < cond_limit:
        hazir = False
        checks.append({
            "id": "conditional-pass",
            "role": "GENEL",
            "label": f"Şartlı geçilen dersler ({len(cond_courses)} ders)",
            "status": "missing",
            "done": 0,
            "total": len(cond_courses),
            "detail": f"GNO < {cond_limit:.2f} iken şartlı dersler ({', '.join(cond_courses[:4])}) mezuniyete engeldir",
            "verified": cond_rule.verified if cond_rule else True,
            "source": cond_rule.source if cond_rule else "MADDE 20/2-b + 31/1",
        })

    # Staj durumu
    tamam_gun = max(0, int(staj_tamam or 0))
    hedef_gun = max(0, int(staj_hedef or 0))
    genel_staj = POL.staj_bitirme_ozeti(con, eval_grades, tum_ders_kodlari, have_credits)
    if hedef_gun > 0:
        staj_ok = tamam_gun >= hedef_gun
        if not staj_ok:
            hazir = False
        staj_status = "ok" if staj_ok else "missing"
        staj_detail = f"{tamam_gun} / {hedef_gun} iş günü"
    else:
        staj_ok = None
        staj_status = "unknown"
        staj_detail = (
            f"{tamam_gun} gün girildi; fakülte zorunlu gün hedefi beyan edilmedi "
            f"(ör. yaygın değer {genel_staj['defaultDays']} gün)"
        )
    checks.append({
        "id": "internship",
        "role": "GENEL",
        "label": "Zorunlu staj günü",
        "status": staj_status,
        "done": tamam_gun,
        "total": hedef_gun,
        "detail": staj_detail,
        "verified": bool(hedef_gun > 0),
        "source": genel_staj.get("source", ""),
    })

    return {
        "hazir": hazir,
        "gpa": round(gpa_res.value, 2),
        "countedCredits": round(gpa_res.credits, 1),
        "earnedCredits": round(have_credits, 1),
        "programs": program_rapor,
        "checks": checks,
        "conditionalCourses": cond_courses,
        "internship": {
            "doneDays": tamam_gun,
            "targetDays": hedef_gun,
            "defaultDays": genel_staj["defaultDays"],
            "ok": staj_ok,
            "minCredits": genel_staj["internshipMinCredits"],
        },
        "simulatedWith": sorted(secili_set),
    }
