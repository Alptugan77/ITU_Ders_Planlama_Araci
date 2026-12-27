"""FAZ 3+4 — Öğrenci verisi: kayıt, transkript girişi, slot eşlemesi.

Gizlilik (WP1.9): bu modülün yazdığı her şey `data/user.sqlite3` içindedir —
referans veriden AYRI dosya, `.gitignore` kapsamında. OBS şifresi hiç istenmez.

Transkript girişi ELLE yapılır. Yazma yükünü azaltmak için `template()` planından
hazır bir kontrol listesi üretir; kullanıcı yalnızca not sütununu doldurur.
"""
from __future__ import annotations

import base64
import binascii
import re
import sqlite3
from dataclasses import dataclass
from pathlib import Path

from . import config, db
from .normalize import normalize_course_code
from .prereq import GRADE_POINTS, PASSING_MIN

# 'MAT 103E AA' | 'MAT103E,AA' | 'MAT 103E' | 'MAT 103E  BA+  2024-2025 Güz'
# ★ Not deseni ARTI notları da almalı (BA+, CC+ …) ve tek harfli
#   işaretleri de (M, T, E) — yönetmelik MADDE 20.
# ★★ Faz 79 — not parçası bir AYRAÇLA bitmeli (`_NOT_SONU`). Eskiden
# "TUR 121 Türk Dili I 0 2 BL" satırında "Türk"ün "T"si (ü ASCII değil) not
# sanılıyordu: T = dersten çekilme → ders BAŞARISIZ kaydediliyor ve yeniden
# öneriliyordu (gerçek sitede, 7. yarıyıl öğrencisi). "Mühendislik" → "M"
# (muaf) aynı tuzak. Not ancak ardından boşluk, satır sonu ya da , ; |
# geliyorsa not.
_NOT_SONU = r"(?=$|[\s,;|])"
_LINE_RE = re.compile(
    r"^\s*(?P<code>[A-ZÇĞİÖŞÜ]{2,4}\s*\d{3,4}[A-Za-z]{0,2})"
    r"(?:\s*[,;|\t ]\s*(?P<grade>(?:[A-Za-z]{1,2}\+?|--|\?)" + _NOT_SONU + r")?)?"
    r"(?P<rest>.*)$",
    re.IGNORECASE,      # elle girişte küçük harf normal: 'mat 103e cc'
)
# Aynı desen ama satır başına BAĞLI DEĞİL: '(havuz: ...) -> GEO 413E AA' gibi
# kullanıcı yazımlarında kodu metnin içinden yakalamak için.
_LINE_SEARCH_RE = re.compile(
    r"\b(?P<code>[A-ZÇĞİÖŞÜ]{2,4}\s*\d{3,4}[A-Za-z]{0,2})"
    r"(?:\s*[,;|\t ]\s*(?P<grade>(?:[A-Za-z]{1,2}\+?|--|\?)" + _NOT_SONU + r")?)?"
    r"(?P<rest>.*)$",
    re.IGNORECASE,
)
IN_PROGRESS_MARKS = {"--", "?", "DEVAM", "ALIYORUM", "IP"}


@dataclass
class Entry:
    course_code: str
    grade: str | None
    status: str            # 'PASSED' | 'FAILED' | 'IN_PROGRESS'
    grade_known: bool
    note: str = ""


def make_entry(code: str, grade: str | None, note: str = "") -> Entry | None:
    """(ders, not) çiftinden kayıt — **tek karar noktası**.

    Hem metin girişi (`parse_line`) hem arayüz formu buradan geçiyor. İkisinin
    ayrı kural yazması, aynı girdinin nereden girildiğine göre farklı sonuç
    vermesi demek olurdu (Faz 8).
    """
    code = normalize_course_code(code)
    if not code:
        return None
    raw = (grade or "").strip().upper()
    if raw in IN_PROGRESS_MARKS or note.strip().upper() in IN_PROGRESS_MARKS:
        return Entry(code, None, "IN_PROGRESS", False, note)
    if not raw:
        # Not verilmedi -> "geçtim" varsayılır ama EN KÖTÜ DURUM (DD) alınır.
        # Böylece MIN CC gibi eşiklerde yanlışlıkla "alabilirsin" denmez.
        return Entry(code, "DD", "PASSED", False, note)
    if raw not in GRADE_POINTS:
        return Entry(code, None, "IN_PROGRESS", False, f"bilinmeyen not: {raw}")
    status = "PASSED" if GRADE_POINTS[raw] >= PASSING_MIN else "FAILED"
    return Entry(code, raw, status, True, note)


# ★★ NOT SATIRIN SONUNDA (hata: ilk kullanıcı incelemesi A1, 24.08.2026).
#
# Gerçek bir OBS not dökümü sütunlu:
#
#     MAT 103E    Mathematics I         4.0   6.0   BB
#
# Eski ayrıştırıcı notu KODDAN SONRAKİ ilk sözcükten okuyordu; o sözcük not
# değil, İngilizce ders adının ilk iki harfi ("Ma"). Sonuç: BB/CB/DC gibi
# gerçek notlar "bilinmeyen not" olup **devam ediyor**a düşüyordu. GNO
# hesaplanamıyor, kredi tavanı en altta kilitleniyor, geçilmiş dersler
# yeniden öneriliyordu — ve hiçbir uyarı çıkmıyordu.
#
# ⚠️ Sondan en çok 4 parçaya bakıyoruz: OBS satırında not son sütun, ondan
# önce kredi/AKTS sayıları var. Daha geriye gitmek ders adının içindeki
# harfleri (ör. "E") not sanma riskini açardı.
_NOT_ARAMA_DERINLIK = 4


def _sondaki_not(text: str) -> str | None:
    """Satırın SONUNDAN geçerli bir not ara; yoksa None."""
    parcalar = [p.strip(" .,;|") for p in text.replace("\t", " ").split()]
    for token in reversed(parcalar[-_NOT_ARAMA_DERINLIK:]):
        buyuk = token.upper()
        if buyuk in GRADE_POINTS or buyuk in IN_PROGRESS_MARKS:
            return buyuk
    return None


def parse_line(line: str) -> Entry | None:
    """Tek satırı çözer. Yorum (#) ve boş satır -> None."""
    return _cozumle(line)[0]


def _cozumle(line: str) -> tuple[Entry | None, str]:
    """(kayıt, uyarı). Uyarı boşsa şüpheli bir şey yok.

    ⚠️ "Not okunamadı" SESSİZ olmamalı — projenin kendi kuralı bu:
    bilinmeyen, bilinen gibi gösterilmez. Burada tersi oluyordu, BİLİNEN
    (BB) bilinmeyene çevriliyordu.
    """
    text = line.split("#", 1)[0].strip()
    if not text:
        return None, ""
    m = _LINE_RE.match(text)
    if not m:
        # Şablondaki havuz satırını kullanıcı '... -> GEO 413E AA' diye
        # doldurabiliyor. Baştan eşleşmezse metin içinde ilk ders kodunu ara.
        m = _LINE_SEARCH_RE.search(text)
    if not m:
        return None, ""
    kod = m.group("code")
    yakin = (m.group("grade") or "").strip()
    kalan = (m.group("rest") or "").strip()

    # 1) Kodun hemen ardındaki parça GERÇEKTEN bir notsa onu al — kısa
    #    biçim ("MAT 103E AA") böyle yazılıyor ve en güvenilir olanı bu.
    if yakin and (yakin.upper() in GRADE_POINTS
                  or yakin.upper() in IN_PROGRESS_MARKS):
        return make_entry(kod, yakin, kalan), ""

    # 2) Değilse satırın SONUNA bak — sütunlu döküm böyle.
    sondan = _sondaki_not(text)
    if sondan:
        return make_entry(kod, sondan, ""), ""

    # 3) Hiçbir yerde not yok. Satır yalnız koddan ibaretse bu normal
    #    (şablon / tik listesi). Ama satırda BAŞKA metin varsa, orada bir
    #    not vardı da okuyamadık olabilir — söylüyoruz.
    kalan_metin = (yakin + " " + kalan).strip()
    entry = make_entry(kod, None, "")
    if kalan_metin:
        return entry, (f"{normalize_course_code(kod)}: not okunamadı, "
                       f"başarılı (DD) olarak sayıldı — satır: {text[:70]}")
    return entry, ""


def parse_text(text: str) -> tuple[list[Entry], list[str]]:
    """Çok satırlı girdi -> (kayıtlar, çözülemeyen satırlar).

    ⚠️ Eski imza korunuyor (iki değer): çağıranların hepsini aynı anda
    değiştirmek yerine uyarılar `parse_report` ile alınıyor.
    """
    entries, bad, _ = parse_report(text)
    return entries, bad


def parse_report(text: str) -> tuple[list[Entry], list[str], list[str]]:
    """(kayıtlar, çözülemeyen satırlar, uyarılar).

    ★ Arayüz UYGULAMADAN ÖNCE özet göstermek için bunu kullanıyor: "10 ders
    bulundu · 8 satır atlandı · 2 dersin notu okunamadı". Eskiden `parse_text`
    zaten `bad` döndürüyordu ama arayüz onu hiç kullanmıyordu.
    """
    entries: list[Entry] = []
    bad: list[str] = []
    uyarilar: list[str] = []
    for line in text.splitlines():
        if not line.split("#", 1)[0].strip():
            continue
        entry, uyari = _cozumle(line)
        if entry is None:
            bad.append(line.strip())
        else:
            entries.append(entry)
            if uyari:
                uyarilar.append(uyari)
    return entries, bad, uyarilar


# ------------------------------------------------------------------ kayıtlar
def ensure_student(ucon: sqlite3.Connection, label: str = "ben") -> int:
    row = ucon.execute("SELECT id FROM student WHERE label=?", (label,)).fetchone()
    if row:
        return row[0]
    cur = ucon.execute("INSERT INTO student(label, created_at) VALUES (?,?)",
                       (label, db.now()))
    ucon.commit()
    return cur.lastrowid


def enroll(ucon: sqlite3.Connection, student_id: int, plan_id: int, role: str,
           program_code: str) -> None:
    ucon.execute(
        """INSERT OR REPLACE INTO student_enrollment(student_id,plan_id,role,program_code)
           VALUES (?,?,?,?)""", (student_id, plan_id, role, program_code))
    ucon.commit()


def enrollments(ucon: sqlite3.Connection, student_id: int) -> list[sqlite3.Row]:
    return ucon.execute(
        """SELECT * FROM student_enrollment WHERE student_id=?
           ORDER BY CASE role WHEN 'ANADAL' THEN 0 WHEN 'CAP' THEN 1 ELSE 2 END""",
        (student_id,)).fetchall()


def add_entries(ucon: sqlite3.Connection, student_id: int, entries: list[Entry],
                term: str = "", replace: bool = False) -> int:
    if replace:
        ucon.execute("DELETE FROM earned_course WHERE student_id=?", (student_id,))
    for entry in entries:
        ucon.execute(
            """INSERT INTO earned_course(student_id,course_code,grade,term,status,source)
               VALUES (?,?,?,?,?,?)
               ON CONFLICT(student_id,course_code,term) DO UPDATE SET
                 grade=excluded.grade, status=excluded.status, source=excluded.source""",
            (student_id, entry.course_code, entry.grade, term, entry.status,
             _source_of(entry)),
        )
    ucon.commit()
    return len(entries)


def _source_of(entry: "Entry") -> str:
    """Kaynak etiketi. 'Devam ediyor' ile 'notu bilinmiyor' AYRI şeylerdir."""
    if entry.status == "IN_PROGRESS":
        return "manual-inprogress"
    return "manual" if entry.grade_known else "manual-nograde"


def grades(ucon: sqlite3.Connection, student_id: int,
           include_in_progress: bool = False) -> dict[str, str]:
    """Kural motoruna verilecek {ders: not} sözlüğü.

    Devam eden dersler varsayılan olarak DIŞARIDA — 'MIN FF' (dersi almış olmak)
    isteyen önşartlar için include_in_progress=True ile çağrılır.
    """
    query = "SELECT course_code, grade, status FROM earned_course WHERE student_id=?"
    out: dict[str, str] = {}
    for code, grade, status in ucon.execute(query, (student_id,)):
        if status == "PASSED" and grade:
            out[code] = grade
        elif status == "IN_PROGRESS" and include_in_progress:
            out[code] = "FF"          # alınmış ama başarı yok
    return out


def in_progress(ucon: sqlite3.Connection, student_id: int) -> set[str]:
    """★ Bu dönem ALDIĞIN dersler.

    Geçilmiş değiller, ama tekrar önerilmemeleri gerekiyor: motor bunları
    'henüz geçmemiş' diye adaya koyuyordu ve zaten programında olan dersi
    tekrar öneriyordu (21.08.2026'da bulundu).
    """
    return {r[0] for r in ucon.execute(
        "SELECT course_code FROM earned_course WHERE student_id=? AND status='IN_PROGRESS'",
        (student_id,))}


def graded(ucon: sqlite3.Connection, student_id: int) -> dict[str, str]:
    """GNO hesabı için {ders: not} — kalınan dersler DAHİL.

    Aynı ders birden çok kez alınmışsa **en yüksek** not sayılıyor: tekrar
    alan öğrenci notunu yükseltmiştir. (İTÜ'de son alınan not geçerlidir;
    dönem bilgisi transkriptte her zaman olmadığı için en yüksek notu
    kullanmak pratikte aynı sonucu veriyor ve dönemsiz girişte de çalışıyor.)
    """
    best: dict[str, str] = {}
    for code, grade, status in ucon.execute(
        """SELECT course_code, grade, status FROM earned_course WHERE student_id=?""",
        (student_id,)
    ):
        if status == "IN_PROGRESS" or not grade:
            continue
        have = best.get(code)
        if have is None or GRADE_POINTS.get(grade.upper(), -1) > GRADE_POINTS.get(have, -1):
            best[code] = grade.upper()
    return best


def uncertain_grades(ucon: sqlite3.Connection, student_id: int) -> list[str]:
    """Notu girilmemiş, DD varsayılan dersler — eşik hesabında riskli olanlar."""
    return [r[0] for r in ucon.execute(
        "SELECT course_code FROM earned_course WHERE student_id=? AND source='manual-nograde'"
        " ORDER BY course_code", (student_id,))]


def backup(ucon: sqlite3.Connection, student_id: int,
           stamp: str | None = None) -> Path | None:
    """★ Transkripti dosyaya yedekler; silici yazmadan ÖNCE çağrılır.

    Bu projedeki tek geri döndürülemez veri elle girilmiş transkript: OBS'den
    yeniden çekilemiyor, kullanıcı tek tek yazdı. Arayüzdeki "Kaydet" tam
    listeyi yazıyor (`replace=True`) — bir hata ya da yanlış tıklama her şeyi
    silebilirdi. Yedek ucuz, kayıp pahalı.

    Yedekler `data/yedek/` altında ve `.gitignore` kapsamında (kişisel veri).
    """
    rows = ucon.execute(
        """SELECT course_code, grade, status FROM earned_course
           WHERE student_id=? ORDER BY course_code""", (student_id,)).fetchall()
    if not rows:
        return None            # boş transkriptin yedeği anlamsız
    stamp = stamp or __import__("datetime").datetime.now().strftime("%Y%m%d-%H%M%S")
    folder = config.DATA_DIR / "yedek"
    folder.mkdir(parents=True, exist_ok=True)
    # ★ Damga saniye çözünürlüklü; aynı saniyede iki silici yazma olursa
    # ikinci yedek birinciyi SESSİZCE eziyordu — tam da önlemesi gereken
    # kaybı yaratıyordu (22.08.2026, test yakaladı).
    dest = folder / f"transkript-{stamp}.txt"
    n = 2
    while dest.exists():
        dest = folder / f"transkript-{stamp}-{n}.txt"
        n += 1
    lines = [f"# itucap transkript yedeği — {stamp}",
             "# geri yüklemek için:  make transcript FILE=" + str(dest), ""]
    for code, grade, status in rows:
        mark = "--" if status == "IN_PROGRESS" else (grade or "")
        lines.append(f"{code} {mark}".rstrip())
    dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return dest


def prune_backups(keep: int = 20) -> int:
    """Eski yedekleri budar — klasör sonsuza kadar büyümesin."""
    folder = config.DATA_DIR / "yedek"
    if not folder.exists():
        return 0
    files = sorted(folder.glob("transkript-*.txt"), reverse=True)
    for path in files[keep:]:
        path.unlink(missing_ok=True)
    return max(0, len(files) - keep)


def backups() -> list[dict]:
    """Mevcut yedekler, yeniden eskiye."""
    folder = config.DATA_DIR / "yedek"
    if not folder.exists():
        return []
    out = []
    for path in sorted(folder.glob("transkript-*.txt"), reverse=True):
        entries, _bad = parse_text(path.read_text(encoding="utf-8"))
        out.append({"file": path.name, "courses": len(entries),
                    "stamp": path.stem.replace("transkript-", "")})
    return out


def restore(ucon: sqlite3.Connection, student_id: int, name: str) -> int:
    """Bir yedeği geri yükler.

    ★ Geri yükleme de silici bir yazma — ÖNCE mevcut hâlin yedeklenir.
    Yanlış yedeği seçen kullanıcı iki kez kaybetmesin.
    """
    folder = config.DATA_DIR / "yedek"
    path = folder / Path(name).name          # dizin çıkışı yok
    if path.parent != folder or not path.exists():
        raise ValueError(f"yedek bulunamadı: {name}")
    entries, _bad = parse_text(path.read_text(encoding="utf-8"))
    if not entries:
        raise ValueError("yedek boş görünüyor, geri yüklenmedi")
    backup(ucon, student_id)
    add_entries(ucon, student_id, entries, replace=True)
    return len(entries)


def clear(ucon: sqlite3.Connection, student_id: int) -> int:
    cur = ucon.execute("DELETE FROM earned_course WHERE student_id=?", (student_id,))
    ucon.commit()
    return cur.rowcount


# ------------------------------------------------------------------- şablon
def template(con: sqlite3.Connection, plan_ids: list[int]) -> str:
    """Planlardan hazır kontrol listesi üretir — kullanıcı sadece not yazar.

    Elle giriş yükünü ders kodu YAZMAKTAN not yazmaya indirir.
    """
    lines = [
        "# İTÜ ÇAP — transkript girişi",
        "#",
        "# Tüm dersler # ile KAPALI geliyor. ALDIĞIN derslerin başındaki '# ' işaretini",
        "# sil ve notunu yaz. Almadıklarına dokunma.",
        "#",
        "#   MAT 103E AA      -> geçildi, notu biliniyor",
        "#   MAT 103E         -> geçildi ama not bilinmiyor (en kötü durum DD sayılır)",
        "#   MAT 103E --      -> hâlâ alıyorum",
        "#   # MAT 103E       -> hiç almadım (öyle kalsın)",
        "#",
        "# Kaydet, sonra:  make transcript FILE=<bu dosya>",
        "",
    ]
    for plan_id in plan_ids:
        plan = con.execute(
            "SELECT title, plan_type, program_code FROM plan WHERE id=?", (plan_id,)).fetchone()
        if plan is None:
            continue
        lines += ["", f"# ===== {plan['program_code']} — {plan['title']} =====", ""]
        rows = con.execute(
            """SELECT term_no, slot_kind, course_code, pool_label_raw, ects
               FROM plan_slot WHERE plan_id=?
               ORDER BY term_no IS NULL, term_no, position""", (plan_id,)).fetchall()
        current_term = object()
        for row in rows:
            if row["term_no"] != current_term:
                current_term = row["term_no"]
                header = ("dönemsiz" if current_term is None
                          else f"{current_term}. yarıyıl")
                lines.append(f"\n# --- {header} ---")
            if row["slot_kind"] == "REQUIRED":
                name = con.execute("SELECT name FROM course WHERE code=?",
                                   (row["course_code"],)).fetchone()
                label = (name[0] if name else "")[:34]
                lines.append(f"# {row['course_code']:<11}          # {label}")
            else:
                # Kod satırın BAŞINA gelmeli; açıklama '#' sonrasında kalsın.
                lines.append(f"# ...........          "
                             f"# ↑ SEÇMELİ havuz: {row['pool_label_raw']} "
                             f"— aldığın dersin kodunu noktaların yerine yaz")
    lines += [
        "",
        "# --- plan dışı aldığın dersler (varsa buraya ekle) ---",
        "",
    ]
    return "\n".join(lines) + "\n"


def write_template(con: sqlite3.Connection, plan_ids: list[int],
                   dest: Path | None = None, overwrite: bool = False) -> Path:
    """Şablonu yazar. Dolu bir dosyanın ÜZERİNE YAZMAZ.

    Kullanıcı saatlerce not girdikten sonra `make student`'ı tekrar çalıştırırsa
    emeği gitmesin diye yanına '-yeni' ekli bir dosya açılır.
    """
    dest = dest or config.ROOT / "transkript.txt"
    if dest.exists() and not overwrite:
        dest = dest.with_name(f"{dest.stem}-yeni{dest.suffix}")
    dest.write_text(template(con, plan_ids), encoding="utf-8")
    return dest


# ------------------------------------------------- kaydedilmiş program (Faz 10)
# ★★ FAZ 140 — KAYITLAR DÖNEMİYLE SAKLANIYOR.
#
# Program `settings.term` anahtarıyla saklanıyordu. Statik sitede kimse `term`
# girmiyor: anahtar BOŞ (`""`) kalıyordu ve Güz'de kaydedilen program Bahar'da
# da "kaydedilen program" olarak açılacaktı. İTÜ CRN'leri her dönem yeniden
# dağıtıldığından eski CRN Bahar'da BAŞKA bir şubeye denk gelebilir.
#
# Artık çağıran taraf gerçek dönemi veriyor (`ui.kayit_donemi`). Eski, dönemsiz
# satırlar silinmiyor: kaydedildikleri günden (`saved_at`) dönemleri
# çıkarılıyor. Tarih geçiş ayına düşüyorsa (Ocak, Haziran–Ağustos) dönem
# bilinmiyor; o satır eskisi gibi "bu dönem"in sayılıyor — tahmin uydurmuyoruz.

def _satir_donemi(satir_donemi: str, saved_at: str) -> str:
    """Satırın etkin dönemi: yazılıysa o, değilse kaydedildiği günün dönemi
    (bilinmiyorsa ``""``)."""
    if satir_donemi:
        return str(satir_donemi)
    return config.donem_kodu_tarihten(saved_at or "") if saved_at else ""


def kayit_eslesir(satir_donemi: str, saved_at: str, term: str) -> bool:
    """Bu satır `term` döneminin kaydı mı?

    Dönemi yazılı satır yalnız kendi dönemine aittir. Dönemsiz (eski) satırın
    dönemi kaydedildiği günden çıkarılır; çıkarılamıyorsa her döneme açık
    sayılır (eski davranış)."""
    if satir_donemi:
        return str(satir_donemi) == str(term or "")
    etkin = _satir_donemi("", saved_at)
    return not etkin or not term or etkin == str(term)


def _eski_satirlari_sil(ucon: sqlite3.Connection, tablo: str, student_id: int,
                        term: str, ek: str = "", ek_deger: tuple = ()) -> int:
    """`term`e ait DÖNEMSİZ satırları siler (yeni kayıt onların yerine geçer)."""
    if not term:
        return 0
    silinen = 0
    for (saved_at,) in ucon.execute(
            f"SELECT DISTINCT saved_at FROM {tablo} WHERE student_id=? AND term=''{ek}",
            (student_id, *ek_deger)).fetchall():
        if kayit_eslesir("", saved_at, term):
            silinen += ucon.execute(
                f"DELETE FROM {tablo} WHERE student_id=? AND term='' AND saved_at IS ?{ek}",
                (student_id, saved_at, *ek_deger)).rowcount
    return silinen


def save_picks(ucon: sqlite3.Connection, student_id: int, term: str,
               picks: list[tuple[str, str]], slots: dict[str, str] | None = None) -> int:
    """Arayüzde kurduğun programı saklar. `picks` = [(ders, crn), ...]

    Motorun ÖNERİSİ ile SENİN seçimin ayrı şeyler: öneri her `refresh`'te
    yeniden hesaplanıyor, seçim ise senin kararın ve kalıcı olmalı.
    """
    ucon.execute("DELETE FROM saved_pick WHERE student_id=? AND term=?",
                 (student_id, term))
    _eski_satirlari_sil(ucon, "saved_pick", student_id, term)
    now = __import__("datetime").datetime.now().isoformat(timespec="seconds")
    for i, (course, crn) in enumerate(picks):
        code = normalize_course_code(course)
        if not code or not crn:
            continue
        # ★ Faz 163 — kayıt anındaki saatler: veri tazelenince "saati değişti"
        # diyebilmek için (kayit_denetimi).
        ucon.execute(
            """INSERT OR REPLACE INTO saved_pick
               (student_id, term, course_code, crn, position, saved_at, slots)
               VALUES (?,?,?,?,?,?,?)""",
            (student_id, term, code, str(crn), i, now, (slots or {}).get(str(crn))))
    ucon.commit()
    return len(picks)


def load_picks(ucon: sqlite3.Connection, student_id: int, term: str) -> dict:
    rows = [r for r in ucon.execute(
        """SELECT course_code, crn, saved_at, term, slots FROM saved_pick
           WHERE student_id=? ORDER BY term DESC, position""",
        (student_id,)).fetchall() if kayit_eslesir(r[3], r[2], term)]
    # Hem dönemli hem dönemsiz satır eşleşirse dönemli olan (yeni kayıt) geçerli.
    if any(r[3] for r in rows):
        rows = [r for r in rows if r[3]]
    # ★ Faz 163 — kayıt anındaki saatler ayrı: `picks` biçimi değişmesin.
    return {"savedAt": rows[0][2] if rows else "",
            "picks": [{"course": r[0], "crn": r[1]} for r in rows],
            "slots": {r[1]: r[4] for r in rows if r[4]}}


def onceki_program(ucon: sqlite3.Connection, student_id: int, term: str) -> dict | None:
    """★ Faz 140 — `term`den ÖNCEKİ en son dönemin kaydedilen programı.

    "Güz bitti; Güz programındaki derslerin notu girildi mi?" sorusunun
    girdisi. Dönemi bilinmeyen eski satır hiçbir döneme atanmıyor."""
    if len(str(term or "")) != 6:
        return None
    donemler: dict[str, dict] = {}
    for code, saved_at, satir_donemi, crn in ucon.execute(
            """SELECT course_code, saved_at, term, crn FROM saved_pick
               WHERE student_id=? ORDER BY position""", (student_id,)):
        etkin = _satir_donemi(satir_donemi, saved_at)
        if len(etkin) != 6 or etkin >= str(term):
            continue
        d = donemler.setdefault(etkin, {"term": etkin, "savedAt": saved_at,
                                        "courses": [], "picks": []})
        if code not in d["courses"]:
            d["courses"].append(code)
            d["picks"].append((code, str(crn or "")))        # Faz 253
    if not donemler:
        return None
    return donemler[max(donemler)]


ALT_MAX = 5          # Faz 77 — dönem başına en çok alternatif program
ALT_AD_UZUNLUK = 40


def save_alt(ucon: sqlite3.Connection, student_id: int, term: str, name: str,
             picks: list[tuple[str, str]], slots: dict[str, str] | None = None) -> str:
    """Faz 77 — adıyla bir ALTERNATİF program saklar (aynı ad varsa üzerine).

    Ana program (`save_picks`) ayrı ve dokunulmuyor. Boş ad, boş program ve
    sınırın üstündeki yeni alternatif `ValueError` — sessizce kırpmak ya da
    en eskisini silmek kullanıcının verisini habersiz değiştirirdi.
    """
    ad = " ".join(str(name or "").split())[:ALT_AD_UZUNLUK]
    if not ad:
        raise ValueError("alternatif programın adı boş olamaz")
    ciftler = [(normalize_course_code(c), str(crn or "").strip()) for c, crn in picks]
    ciftler = [(c, crn) for c, crn in ciftler if c and crn]
    if not ciftler:
        raise ValueError("programda ders bulunmadığından alternatif kaydedilemez")
    adlar = {a["name"] for a in load_alts(ucon, student_id, term)}
    if ad not in adlar and len(adlar) >= ALT_MAX:
        raise ValueError(f"en çok {ALT_MAX} alternatif program kaydedilebilir; "
                         "önce birini siliniz")
    ucon.execute("DELETE FROM saved_alt WHERE student_id=? AND term=? AND name=?",
                 (student_id, term, ad))
    _eski_satirlari_sil(ucon, "saved_alt", student_id, term, " AND name=?", (ad,))
    now = __import__("datetime").datetime.now().isoformat(timespec="seconds")
    for i, (course, crn) in enumerate(ciftler):
        ucon.execute(
            """INSERT OR REPLACE INTO saved_alt
               (student_id, term, name, course_code, crn, position, saved_at, slots)
               VALUES (?,?,?,?,?,?,?,?)""",
            (student_id, term, ad, course, crn, i, now, (slots or {}).get(crn)))
    ucon.commit()
    return ad


def load_alts(ucon: sqlite3.Connection, student_id: int, term: str) -> list[dict]:
    """Faz 77 — alternatif programlar, kaydedildikleri sırayla."""
    out: dict[str, dict] = {}
    for ad, course, crn, when, satir_donemi, slots in ucon.execute(
            """SELECT name, course_code, crn, saved_at, term, slots FROM saved_alt
               WHERE student_id=? ORDER BY saved_at, name, position""",
            (student_id,)):
        if not kayit_eslesir(satir_donemi, when, term):
            continue
        a = out.setdefault(ad, {"name": ad, "savedAt": when, "picks": [], "slots": {}})
        a["picks"].append({"course": course, "crn": crn})
        if slots:
            a["slots"][crn] = slots
    return list(out.values())


def delete_alt(ucon: sqlite3.Connection, student_id: int, term: str, name: str) -> int:
    cur = ucon.execute("DELETE FROM saved_alt WHERE student_id=? AND term=? AND name=?",
                       (student_id, term, str(name or "")))
    n = cur.rowcount + _eski_satirlari_sil(ucon, "saved_alt", student_id, term,
                                           " AND name=?", (str(name or ""),))
    ucon.commit()
    return n


def clear_picks(ucon: sqlite3.Connection, student_id: int, term: str) -> int:
    cur = ucon.execute("DELETE FROM saved_pick WHERE student_id=? AND term=?",
                       (student_id, term))
    n = cur.rowcount + _eski_satirlari_sil(ucon, "saved_pick", student_id, term)
    ucon.commit()
    return n


# ★ Faz 176 — istemci tarafındaki JSON/tercih anahtarlarının SQLite karşılığı.
YEREL_ANAHTARLAR: tuple[str, ...] = (
    "devam", "kisiselTarihler", "donemPuan", "planNotlari",
    "kayitKontrol", "dersNotlari", "secmeliIstek", "mesgulTurleri",
    "notSenaryo", "notSenaryoTekrar", "dersRenk", "stajKayit", "haftalikCalisma",
    "calismaKartlar", "calismaSure",
    "intibak", "yatayTahmin", "yazPlan", "ringDurak", "bosDerslik",
    "tema", "tasarim", "dil", "izgaraYogunluk", "kayitDenetimKapali", "sade", "kademeDizi", "kayitEksik",
)
_YEREL_KUME = frozenset(YEREL_ANAHTARLAR)
KV_MAX_LEN = 512_000


def load_kv(ucon: sqlite3.Connection, student_id: int) -> dict[str, str]:
    """`user_kv` tablosundan istemci anahtarlarını okur."""
    try:
        rows = ucon.execute(
            "SELECT key, value FROM user_kv WHERE student_id=?",
            (student_id,),
        ).fetchall()
    except sqlite3.Error:
        return {}
    return {str(k): str(v) for k, v in rows if k in _YEREL_KUME and v is not None}


def save_kv(ucon: sqlite3.Connection, student_id: int, items: dict) -> dict[str, str]:
    """İzinli `YEREL_ANAHTARLAR` değerlerini `user_kv` tablosuna yazar/siler."""
    if not isinstance(items, dict):
        raise ValueError("geçersiz kv nesnesi")
    now = __import__("datetime").datetime.now().isoformat(timespec="seconds")
    for k, v in items.items():
        if k not in _YEREL_KUME:
            raise ValueError(f"bilinmeyen istemci anahtarı: {k}")
        if v is None:
            ucon.execute("DELETE FROM user_kv WHERE student_id=? AND key=?",
                         (student_id, k))
        elif isinstance(v, str):
            if len(v) > KV_MAX_LEN:
                raise ValueError(f"değer çok büyük ({k})")
            ucon.execute(
                """INSERT INTO user_kv(student_id, key, value, updated_at)
                   VALUES (?,?,?,?)
                   ON CONFLICT(student_id, key) DO UPDATE SET
                     value=excluded.value, updated_at=excluded.updated_at""",
                (student_id, k, v, now),
            )
        else:
            raise ValueError(f"metin bekleniyordu ({k})")
    ucon.commit()
    return load_kv(ucon, student_id)


# ★ Faz 178 / Faz 232 — Kaydedilen dersler için hafta bazlı görsel/dosya materyalleri.
MATERYAL_MAX_BAYT = 10 * 1024 * 1024
MATERYAL_TOPLAM_SINIR = 150 * 1024 * 1024
_MATERYAL_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,64}$")


def _materyal_id_gecerli(mat_id: str) -> str:
    temiz = str(mat_id or "").strip()
    if not _MATERYAL_ID_RE.fullmatch(temiz):
        raise ValueError("geçersiz materyal kimliği")
    return temiz


def _dosya_adi_temizle(ad: str) -> str:
    temiz = str(ad or "").replace("\\", "/").split("/")[-1]
    temiz = "".join(c for c in temiz if ord(c) >= 32).strip()
    return (temiz or "dosya")[:160]


def save_material(ucon: sqlite3.Connection, student_id: int, *,
                  mat_id: str, term: str, course_code: str, week_no: int,
                  file_name: str, mime_type: str, data_b64: str) -> dict:
    """Ders/hafta bazlı ikili materyali (`course_material`) doğrular ve kaydeder."""
    mid = _materyal_id_gecerli(mat_id)
    try:
        hafta = int(week_no)
    except (TypeError, ValueError) as exc:
        raise ValueError("geçersiz hafta numarası") from exc
    if not (0 <= hafta <= 16):
        raise ValueError("hafta 0–16 arasında olmalıdır")
    ders = normalize_course_code(course_code) or str(course_code or "").strip().upper()
    if not ders:
        raise ValueError("ders kodu boş olamaz")
    donem = str(term or "donemsiz").strip()[:24] or "donemsiz"
    ad = _dosya_adi_temizle(file_name)
    mime = (str(mime_type or "application/octet-stream").strip()[:120]
            or "application/octet-stream")
    b64 = str(data_b64 or "").strip()
    if b64.startswith("data:") and "," in b64:
        b64 = b64.split(",", 1)[1]
    if not b64:
        raise ValueError("dosya içeriği boş")
    try:
        ham = base64.b64decode(b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("geçersiz dosya verisi (base64)") from exc
    if not ham or len(ham) > MATERYAL_MAX_BAYT:
        raise ValueError(
            f"dosya boyutu sınırı aşıyor (en çok {MATERYAL_MAX_BAYT // (1024 * 1024)} MB)"
        )
    mevcut = ucon.execute(
        "SELECT COALESCE(SUM(byte_size), 0) FROM course_material WHERE student_id=? AND id<>?",
        (student_id, mid),
    ).fetchone()[0] or 0
    if mevcut + len(ham) > MATERYAL_TOPLAM_SINIR:
        raise ValueError(
            f"toplam çalışma dosya sınırı aşıyor (en çok {MATERYAL_TOPLAM_SINIR // (1024 * 1024)} MB)"
        )
    now = __import__("datetime").datetime.now().isoformat(timespec="seconds")
    ucon.execute(
        """INSERT INTO course_material
           (id, student_id, term, course_code, week_no, file_name, mime_type,
            byte_size, data, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET
             term=excluded.term, course_code=excluded.course_code,
             week_no=excluded.week_no, file_name=excluded.file_name,
             mime_type=excluded.mime_type, byte_size=excluded.byte_size,
             data=excluded.data, created_at=excluded.created_at""",
        (mid, student_id, donem, ders, hafta, ad, mime, len(ham), ham, now),
    )
    ucon.commit()
    return {"id": mid, "course": ders, "week": hafta, "name": ad,
            "mime": mime, "size": len(ham), "createdAt": now}


def load_material(ucon: sqlite3.Connection, student_id: int, mat_id: str) -> dict | None:
    """Kimliği verilen materyali ikili içeriğiyle (`dataB64`) döndürür."""
    mid = _materyal_id_gecerli(mat_id)
    row = ucon.execute(
        """SELECT id, term, course_code, week_no, file_name, mime_type,
                  byte_size, data, created_at
           FROM course_material WHERE student_id=? AND id=?""",
        (student_id, mid),
    ).fetchone()
    if row is None:
        return None
    return {
        "id": str(row[0]),
        "term": str(row[1]),
        "course": str(row[2]),
        "week": int(row[3]),
        "name": str(row[4]),
        "mime": str(row[5]),
        "size": int(row[6]),
        "dataB64": base64.b64encode(bytes(row[7])).decode("ascii"),
        "createdAt": str(row[8]),
    }


def delete_material(ucon: sqlite3.Connection, student_id: int, mat_id: str) -> bool:
    """Kimliği verilen materyali siler."""
    mid = _materyal_id_gecerli(mat_id)
    cur = ucon.execute(
        "DELETE FROM course_material WHERE student_id=? AND id=?",
        (student_id, mid),
    )
    ucon.commit()
    return cur.rowcount > 0


def list_materials(ucon: sqlite3.Connection, student_id: int, term: str = "") -> list[dict]:
    """Kayıtlı materyallerin ikili içerik dışındaki üstverilerini listeler."""
    q = """SELECT id, term, course_code, week_no, file_name, mime_type, byte_size, created_at
           FROM course_material WHERE student_id=?"""
    params: list = [student_id]
    if term:
        q += " AND term=?"
        params.append(str(term))
    q += " ORDER BY week_no, created_at, id"
    return [
        {
            "id": str(r[0]), "term": str(r[1]), "course": str(r[2]),
            "week": int(r[3]), "name": str(r[4]), "mime": str(r[5]),
            "size": int(r[6]), "createdAt": str(r[7]),
        }
        for r in ucon.execute(q, params).fetchall()
    ]


def _haftalik_calisma_idleri(ucon: sqlite3.Connection, student_id: int) -> set[str] | None:
    """`user_kv` içindeki `haftalikCalisma` kaydından etkin materyal kimliklerini çıkarır."""
    import json
    kv = load_kv(ucon, student_id)
    if "haftalikCalisma" not in kv:
        return None
    try:
        veri = json.loads(kv["haftalikCalisma"] or "{}")
    except (ValueError, TypeError):
        return None
    if not isinstance(veri, dict):
        return None
    out: set[str] = set()
    for donem in veri.values():
        if not isinstance(donem, dict):
            continue
        for ders in donem.values():
            weeks = (ders or {}).get("weeks") if isinstance(ders, dict) else None
            if not isinstance(weeks, dict):
                continue
            for w in weeks.values():
                for d in ((w or {}).get("dosyalar") if isinstance(w, dict) else None) or []:
                    if isinstance(d, dict) and d.get("id"):
                        out.add(str(d["id"]))
    return out


def material_storage_stats(ucon: sqlite3.Connection, student_id: int,
                           active_ids: set[str] | list[str] | tuple[str, ...] | None = None) -> dict:
    """Çalışma dosyalarının toplam kullanımını ve varsa yetim kayıtları özetler."""
    rows = ucon.execute(
        "SELECT id, byte_size FROM course_material WHERE student_id=? ORDER BY id",
        (student_id,),
    ).fetchall()
    toplam = sum(int(r[1] or 0) for r in rows)
    aktif = ({str(x) for x in active_ids if x}
             if active_ids is not None else _haftalik_calisma_idleri(ucon, student_id))
    yetimler: list[str] = []
    yetim_bayt = 0
    if aktif is not None:
        for r in rows:
            mid, b = str(r[0]), int(r[1] or 0)
            if mid not in aktif:
                yetimler.append(mid)
                yetim_bayt += b
    return {
        "count": len(rows),
        "totalBytes": toplam,
        "limitBytes": MATERYAL_TOPLAM_SINIR,
        "orphanCount": len(yetimler),
        "orphanBytes": yetim_bayt,
        "orphanIds": yetimler,
    }


def prune_orphan_materials(ucon: sqlite3.Connection, student_id: int,
                           active_ids: set[str] | list[str] | tuple[str, ...] | None = None) -> dict:
    """Artık referans verilmeyen yetim çalışma dosyalarını temizler."""
    oz = material_storage_stats(ucon, student_id, active_ids=active_ids)
    yetimler = oz["orphanIds"]
    if not yetimler:
        return {"deletedCount": 0, "freedBytes": 0, "deletedIds": []}
    marks = ",".join("?" * len(yetimler))
    ucon.execute(
        f"DELETE FROM course_material WHERE student_id=? AND id IN ({marks})",
        [student_id, *yetimler],
    )
    ucon.commit()
    return {
        "deletedCount": len(yetimler),
        "freedBytes": oz["orphanBytes"],
        "deletedIds": yetimler,
    }
