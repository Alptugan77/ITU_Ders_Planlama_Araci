"""FAZ 10 — Denklik keşfi: "bunu zaten almışsın" demek.

Kullanıcı 21.08.2026'da şunu söyledi: *"eşliği olanlar otomatik geçildi
sayılsın, mesela ben BBF 103 aldım."*

Motor bunu Faz 2'den beri yapabiliyor (`rules.expand_with_equivalences`) ama
bir şartla: **denkliğin tanımlı olması.** D3'te ölçtük, OBS bu çift için hiç
denklik yayınlamamış. Yani mekanizma vardı, veri yoktu; kullanıcının her
denkliği elle `config/denklikler.toml`'a yazması gerekiyordu.

Bu modül eksik parçayı dolduruyor: **aday denklikleri buluyor.**

    BBF 103E  "Discrete Mathematics"  3 kredi   (aldın)
    BLG 112E  "Discrete Mathematics"  3 kredi   (ÇAP planında)
    -> aynı ad, aynı kredi

## ★ Neden otomatik UYGULAMIYORUZ

Ad eşleşmesi tek başına zayıf: katalogda "Fluid Mechanics" adını taşıyan
17 ayrı ders var (ölçüldü). Yanlış bir denkliği sessizce uygulamak, bu
projedeki en kötü hata olurdu — öğrenci tamamlamadığı bir şartı tamamlanmış
sanar, dersi almaz, mezun olamaz.

O yüzden buradaki iş **öneri**: aday bulunur, güven seviyesi hesaplanır,
gerekçesi yazılır. Uygulamak tek tık ama **kullanıcının tıkı**.

Aramayı dar tutmak da güvenliğin parçası: yalnız (a) transkriptinde geçilmiş
dersler ile (b) planlarının HENÜZ DOLMAMIŞ slotları karşılaştırılıyor. 4600
derslik katalogda kör arama yapmıyoruz.
"""
from __future__ import annotations

import itertools
import re
import sqlite3
from dataclasses import dataclass, field

from . import rules as R
from . import student as S

# Güven seviyeleri — arayüz bunlara göre renklendiriyor ve
# "yüksek güvenlileri kabul et" düğmesi yalnız HIGH'ları alıyor.
HIGH, MEDIUM, LOW = "yuksek", "orta", "dusuk"


def normalize_name(name: str | None) -> str:
    """Ders adını karşılaştırılabilir hale getirir.

    Noktalama, çoklu boşluk ve yaygın kısaltmalar temizleniyor. Roma rakamı
    eki (I / II / III) KORUNUYOR — 'Fluid Mechanics I' ile 'Fluid Mechanics II'
    aynı ders değil ve bu ayrımı kaybetmek yanlış denklik üretirdi.
    """
    text = (name or "").lower().strip()
    text = text.replace("&", " and ")
    text = re.sub(r"[^0-9a-zçğıöşü]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


@dataclass
class Suggestion:
    source: str              # senin aldığın ders
    source_name: str
    source_grade: str
    target: str              # planındaki ders
    target_name: str
    plan_role: str           # 'ANADAL' | 'CAP' | 'YANDAL'
    confidence: str
    reasons: list[str]
    source_credits: float | None = None
    target_credits: float | None = None
    # ★ Faz 167 — çok kaynaklı aday: HEPSİ birlikte hedefi sağlar (AND).
    # Tek kaynaklıda boş; `kaynaklar` ikisini de tek listeye çeviriyor.
    sources: list[str] = field(default_factory=list)

    def key(self) -> tuple[str, str]:
        return (self.source, self.target)

    @property
    def kaynaklar(self) -> list[str]:
        return self.sources or [self.source]


def _course_rows(con) -> dict:
    return {r["code"]: r for r in con.execute(
        "SELECT code, name, credits, ects FROM course")}


def _open_slot_courses(con, plan_id: int, grades, equivalences) -> set[str]:
    """Planın DOLMAMIŞ slotlarındaki ders kodları (havuz seçenekleri dahil)."""
    out: set[str] = set()
    for slot in con.execute(
        "SELECT id, slot_kind, course_code FROM plan_slot WHERE plan_id=?", (plan_id,)
    ):
        if R.slot_satisfied(con, slot["id"], grades, equivalences).satisfied:
            continue
        if slot["course_code"]:
            out.add(slot["course_code"])
        out.update(r[0] for r in con.execute(
            "SELECT course_code FROM pool_option WHERE slot_id=?", (slot["id"],)))
    return {c for c in out if c}


def suggest(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
            plans: list[tuple[int | None, str]]) -> list[Suggestion]:
    """Aday denklikler: aldığın ders ↔ planındaki dolmamış slot.

    `plans` = [(plan_id, rol), ...]
    """
    grades = S.grades(ucon, student_id)
    if not grades:
        return []
    equivalences = R.load_equivalences(con, ucon=ucon)
    expanded, _ = R.expand_with_equivalences(grades, equivalences)
    already = {(s, e.target) for e in equivalences for s, _g in e.sources}
    courses = _course_rows(con)

    # aldığın dersleri ada göre indeksle
    by_name: dict[str, list[str]] = {}
    for code in grades:
        row = courses.get(code)
        key = normalize_name(row["name"] if row else "")
        if len(key) >= 6:                    # 'staj' gibi kısa adlar ayırt etmiyor
            by_name.setdefault(key, []).append(code)

    out: list[Suggestion] = []
    seen: set[tuple[str, str]] = set()
    for plan_id, role in plans:
        if plan_id is None:
            continue
        for target in sorted(_open_slot_courses(con, plan_id, grades, equivalences)):
            if R.passed(expanded.get(target)):
                continue                     # zaten denklikle kazanılmış
            trow = courses.get(target)
            if trow is None:
                continue
            key = normalize_name(trow["name"])
            for source in by_name.get(key, []):
                if source == target or (source, target) in already:
                    continue
                if (source, target) in seen:
                    continue
                seen.add((source, target))
                out.append(_build(source, target, courses, grades, role))
        out.extend(_coklu(con, plan_id, role, grades, equivalences, expanded, courses,
                          already, seen))
    order = {HIGH: 0, MEDIUM: 1, LOW: 2}
    out.sort(key=lambda s: (order[s.confidence], s.target))
    return out


# ★★ FAZ 167 — ÇOK KAYNAKLI DENKLİK KEŞFİ (yapilacaklar 1.2).
#
# Motor `{A + B} → T` denkliğini Faz 2'den beri uyguluyor ama keşif yalnız
# tek kaynak arıyordu. En sık örnek ders + laboratuvar ikilisi: bir planda
# "Physics I" (5 kredi) tek ders, ötekinde "Physics I" (3) + "Physics I
# Laboratory" (2). Öğrenci ikisini geçmiş, hedef plan yine "eksik" diyor.
#
# Kural DAR tutuldu (katalogda ölçüldü 03.12.2026: tüm ders çiftlerinde 126
# aday; öğrenci başına yalnız GEÇİLMİŞ dersler arasında aranıyor):
#   * hedefin adı, kaynakların lab/uygulama sözcükleri atılmış adıyla AYNI,
#   * kaynaklardan TAM BİRİ lab/uygulama dersi,
#   * kredi toplamı hedefin kredisine eşit; AKTS biliniyorsa o da eşit.
# Asla "yüksek güven" değil: toplu "tümünü uygula" bunları almıyor.
_LAB = re.compile(r"\b(lab|labs|laboratuvar[ıi]?|laboratory|uygulamas[ıi]|uygulama|"
                  r"practice|practicum)\b")


def _lab_koku(name: str | None) -> tuple[str, bool]:
    n = normalize_name(name)
    lab = bool(_LAB.search(n))
    return re.sub(r"\s+", " ", _LAB.sub(" ", n)).strip(), lab


def _coklu(con, plan_id, role, grades, equivalences, expanded, courses,
           already, seen) -> list[Suggestion]:
    gecilen: dict[str, list[tuple[str, bool]]] = {}
    for code, grade in grades.items():
        row = courses.get(code)
        if row is None or not R.passed(grade):
            continue
        kok, lab = _lab_koku(row["name"])
        if len(kok) >= 6:
            gecilen.setdefault(kok, []).append((code, lab))
    out: list[Suggestion] = []
    for target in sorted(_open_slot_courses(con, plan_id, grades, equivalences)):
        trow = courses.get(target)
        if trow is None or R.passed(expanded.get(target)):
            continue
        tk, tlab = _lab_koku(trow["name"])
        tc, te = float(trow["credits"] or 0), float(trow["ects"] or 0)
        if tlab or not tc:
            continue
        for (a, al), (b, bl) in itertools.combinations(
                sorted(gecilen.get(tk, [])), 2):
            if al == bl or target in (a, b):
                continue
            if (a, target) in already or (b, target) in already:
                continue                    # biri zaten tek başına denk
            anahtar = (f"{a}+{b}", target)
            if anahtar in seen:
                continue
            ra, rb = courses[a], courses[b]
            ca, cb = float(ra["credits"] or 0), float(rb["credits"] or 0)
            if not (ca and cb) or abs(ca + cb - tc) > 0.01:
                continue
            ea, eb = float(ra["ects"] or 0), float(rb["ects"] or 0)
            akts_bilinir = bool(ea and eb and te)
            if akts_bilinir and abs(ea + eb - te) > 0.01:
                continue
            seen.add(anahtar)
            ders, labd = (a, b) if bl else (b, a)
            if ders != a:
                ca, cb, ea, eb = cb, ca, eb, ea
            reasons = ["ders + laboratuvar", "aynı ders adı",
                       f"toplam kredi {ca:g} + {cb:g} = {tc:g}"]
            confidence = MEDIUM
            if akts_bilinir:
                reasons.append(f"toplam AKTS {ea:g} + {eb:g} = {te:g}")
            else:
                reasons.append("AKTS bilinmiyor")
                confidence = LOW
            if len({x.endswith("E") for x in (ders, target)}) > 1:
                reasons.append("dil eki farklı (biri İngilizce)")
                confidence = LOW
            out.append(Suggestion(
                source=ders,
                source_name=f"{courses[ders]['name'] or ''} + {courses[labd]['name'] or ''}",
                source_grade=f"{grades.get(ders, '')} + {grades.get(labd, '')}",
                target=target, target_name=trow["name"] or "", plan_role=role,
                confidence=confidence, reasons=reasons,
                source_credits=ca + cb, target_credits=tc, sources=[ders, labd]))
    return out


def _build(source, target, courses, grades, role) -> Suggestion:
    srow, trow = courses.get(source), courses.get(target)
    sc = float(srow["credits"] or 0) if srow else 0.0
    tc = float(trow["credits"] or 0) if trow else 0.0
    reasons = ["aynı ders adı"]
    confidence = MEDIUM

    # ★★ Faz 108 — AKTS de (kullanıcı 27.09.2026: "akts veya kredi farklıysa
    # denklik olmuyor"). Eskiden yalnız krediye bakılıyordu: kredisi aynı,
    # AKTS'si farklı çift "yüksek güven" alıyor ve "tümünü uygula" ile toplu
    # uygulanabiliyordu. AKTS bilinmiyorsa (katalogda ~%20) karar krediyle.
    sa = float(srow["ects"] or 0) if srow else 0.0
    ta = float(trow["ects"] or 0) if trow else 0.0
    akts_farkli = bool(sa and ta and abs(sa - ta) >= 0.01)
    if sc and tc and abs(sc - tc) < 0.01 and akts_farkli:
        reasons.append(f"aynı kredi ({sc:g})")
        reasons.append(f"AKTS farklı: {sa:g} ≠ {ta:g}")
        confidence = LOW
    elif sc and tc and abs(sc - tc) < 0.01:
        reasons.append(f"aynı kredi ({sc:g})")
        if sa and ta:
            reasons.append(f"aynı AKTS ({sa:g})")
        confidence = HIGH
    elif sc and tc:
        reasons.append(f"kredi farklı: {sc:g} ≠ {tc:g}")
        confidence = LOW
    else:
        reasons.append("kredi bilinmiyor")
        confidence = LOW

    # ★ Aynı ders numarası güçlü bir işaret: 'MAT 210' ile 'GEO 210' gibi.
    if _number(source) and _number(source) == _number(target):
        reasons.append("aynı ders numarası")
    # Dil eki uyuşmazlığı zayıflatıcı: Türkçe ders İngilizce şubenin yerine
    # geçmeyebilir (bu projede HTA/HTAE ayrımında da aynı ilke geçerli).
    if source.endswith("E") != target.endswith("E"):
        reasons.append("dil eki farklı (biri İngilizce)")
        confidence = LOW if confidence == HIGH else confidence

    return Suggestion(
        source=source, source_name=(srow["name"] if srow else "") or "",
        source_grade=str(grades.get(source, "")),
        target=target, target_name=(trow["name"] if trow else "") or "",
        plan_role=role, confidence=confidence, reasons=reasons,
        source_credits=sc or None, target_credits=tc or None)


def _number(code: str) -> str:
    m = re.search(r"(\d{3,4})", code or "")
    return m.group(1) if m else ""


def format_suggestions(items: list[Suggestion]) -> str:
    if not items:
        return ("Aday denklik bulunamadı.\n"
                "(Transkriptindeki dersler ile planlarının açık slotları "
                "arasında ad eşleşmesi arıyoruz.)")
    labels = {HIGH: "YÜKSEK GÜVEN", MEDIUM: "ORTA GÜVEN", LOW: "DÜŞÜK GÜVEN"}
    lines = [f"DENKLİK ÖNERİLERİ ({len(items)})", ""]
    current = None
    for s in items:
        if s.confidence != current:
            current = s.confidence
            lines.append(f"— {labels[current]} —")
        lines.append(f"  {' + '.join(s.kaynaklar):<11} → {s.target:<11} [{s.plan_role}]  "
                     f"{s.source_name[:34]}")
        lines.append(f"  {'':<11}   {', '.join(s.reasons)}")
    lines += ["", "Uygulamak için:",
              "  python -m itucap.pipeline equivalence add "
              "--target '<plandaki>' --sources '<aldığın>'",
              "ya da `make app` içindeki Denklikler panelinden tek tıkla."]
    return "\n".join(lines)
