"""★★ FAZ 147 — öbür mevsimin GEÇEN YILKİ şube saatleri.

Kullanıcı (02.12.2026): "can you find the course schedule for last spring
term to accurately create a roadmap that considers course clashes".

OBS ve itu-helper yalnız AKTİF dönemin şubelerini yayınlıyor; itu-helper
`data` deposunun geçmişi de silinmiş ("Cleared History", 02.12.2026). Güz'deyken
Bahar'ın saatleri bilinmediği için yol haritası Bahar dönemlerinde çakışmaya
bakamıyordu. `keepdying/itu-web-archive` (MIT) OBS ders programını üç ayda bir
dal (branş) dal CSV olarak arşivliyor; 2026-04-15 görüntüsü 2025-2026 Bahar.

Bu modül arşivden öbür mevsimin EN SON görüntüsünü seçip `ref_*` tablolarına
yazıyor. Şubeler ALINAMAZ — yalnız "ders saatleri yıldan yıla çoğunlukla
korunur" varsayımıyla saat tahmini (bkz. `recommend.load_ref_sections`).

★ Faz 303 — katalog yeni döneme geçerken BİTEN dönemin şubeleri buraya
taşınıyor (`arsivle`). Otomatik geçiş (`donem-izle`) yalnız şubeleri
tazeliyor; arşiv adımı koşmadığından bahara geçince elde geçen baharın
saatleri kalıyor, güz dönemleri saatsiz planlanıyordu. Elimizdeki güz hem
daha yeni hem ağ istemiyor.
"""
from __future__ import annotations

import csv
import io
import json
import sqlite3
from pathlib import Path

from .. import config, db
from ..normalize import (
    day_to_index,
    normalize_course_code,
    obs_code_to_program,
    parse_time_range,
)

ARSIV_RAW = "https://raw.githubusercontent.com/keepdying/itu-web-archive/main/public"


def donem_tarihten(tarih: str) -> str:
    """Arşiv görüntüsünün tarihi → dönem kodu; belirsizse BOŞ.

    Şubat–Mayıs: o yılın Bahar'ı (`2026-04-15` → `202620`).
    Ekim–Aralık: bir sonraki yıl kodlu Güz (`2025-10-15` → `202610`).
    Ocak, Haziran–Eylül: dönem geçişi ya da yaz okulu — kullanılmıyor.
    """
    try:
        yil, ay = int(tarih[:4]), int(tarih[5:7])
    except (TypeError, ValueError):
        return ""
    if 2 <= ay <= 5:
        return f"{yil}20"
    if 10 <= ay <= 12:
        return f"{yil + 1}10"
    return ""


def gorunum_sec(tarihler: list[str], term: str) -> tuple[str, str] | None:
    """`term`in ÖBÜR mevsiminin, `term`den önceki en son görüntüsü.

    202710 (Güz) → Bahar görüntüleri içinden en yenisi (2026-04-15, 202620).
    Aynı dönemin birden çok görüntüsü varsa en geç tarihli olan (ekle-sil
    sonrası, kesinleşmiş saatler)."""
    if not term or term[4:] not in ("10", "20"):
        return None
    obur = "20" if term[4:] == "10" else "10"
    adaylar = [(donem_tarihten(t), t) for t in tarihler]
    adaylar = [(k, t) for k, t in adaylar if k and k[4:] == obur and k < term]
    if not adaylar:
        return None
    kod, tarih = max(adaylar)
    return tarih, kod


def parse_csv(metin: str) -> list[dict]:
    """Arşiv CSV'si (OBS ders programı tablosu, İngilizce başlık):
    ,CRN,Course Code,Course Title,Teaching Method,Instructor,Building,Day,
    Time,Room,Capacity,Enrolled,Reservation…,Major Restriction,…

    Çok oturumlu şubeler Day/Time alanlarında BOŞLUKLA ayrılmış değer taşır
    (itu-helper `lessons.psv` ile aynı)."""
    out = []
    for r in csv.DictReader(io.StringIO(metin)):
        crn = (r.get("CRN") or "").strip()
        kod = normalize_course_code(r.get("Course Code") or "")
        if not crn or not kod:
            continue
        gunler = (r.get("Day") or "").split()
        saatler = (r.get("Time") or "").split()
        oturum = []
        for i, gun in enumerate(gunler):
            idx = day_to_index(gun)
            rng = parse_time_range(saatler[i] if i < len(saatler) else "")
            if idx is not None and rng is not None:
                oturum.append((idx, rng[0], rng[1]))
        progs = sorted({obs_code_to_program(p) for p in
                        (r.get("Major Restriction") or "").split(",")
                        if p.strip() and p.strip() != "-"})
        out.append({"crn": crn, "course": kod,
                    "method": (r.get("Teaching Method") or "").strip() or None,
                    "meetings": oturum, "programs": progs})
    return out


def store(con: sqlite3.Connection, term: str, tarih: str, satirlar: list[dict]) -> int:
    """Dönemin satırlarını YENİLE; öbür dönemlerinkileri sil (tek görüntü
    yetiyor, katalog büyümesin)."""
    for tablo in ("ref_lesson", "ref_meeting", "ref_allowed_program"):
        con.execute(f"DELETE FROM {tablo}")
    gorulen = set()
    for s in satirlar:
        if s["crn"] in gorulen:
            continue
        gorulen.add(s["crn"])
        con.execute("INSERT INTO ref_lesson(term, crn, course_code, teaching_method, snapshot)"
                    " VALUES (?,?,?,?,?)", (term, s["crn"], s["course"], s["method"], tarih))
        con.executemany("INSERT INTO ref_meeting(term, crn, day_of_week, start_min, end_min, building, room)"
                        " VALUES (?,?,?,?,?,?,?)", [(term, s["crn"], *(*m, None, None)[:5]) for m in s["meetings"]])
        con.executemany("INSERT OR IGNORE INTO ref_allowed_program(term, crn, program_code)"
                        " VALUES (?,?,?)", [(term, s["crn"], p) for p in s["programs"]])
    con.commit()
    return len(gorulen)


def katalogdaki(con: sqlite3.Connection, term: str) -> tuple[str, list[dict]]:
    """Katalogtaki `term` şubeleri `store`un beklediği biçimde + çekildikleri gün."""
    oturum: dict[str, list] = {}
    for crn, *m in con.execute("SELECT crn, day_of_week, start_min, end_min, building, room"
                               " FROM lesson_meeting WHERE day_of_week IS NOT NULL AND start_min IS NOT NULL"
                               " ORDER BY crn, day_of_week, start_min"):
        oturum.setdefault(str(crn), []).append(tuple(m))
    prog: dict[str, list] = {}
    for crn, p in con.execute("SELECT crn, program_code FROM lesson_allowed_program"):
        prog.setdefault(str(crn), []).append(p)
    satirlar, gun = [], ""
    for crn, kod, yontem, an in con.execute(
            "SELECT crn, course_code, teaching_method, updated_at FROM lesson WHERE term=?", (term,)):
        gun = max(gun, str(an or "")[:10])
        satirlar.append({"crn": str(crn), "course": kod, "method": yontem,
                         "meetings": oturum.get(str(crn), []), "programs": prog.get(str(crn), [])})
    return gun, satirlar


def arsivlenir(term: str) -> bool:
    """Yaz okulu arşivlenmiyor: yol haritası onun saatlerini kullanmıyor,
    yazarsa baharınkileri silerdi."""
    return str(term)[4:] in ("10", "20")


def arsivle(con: sqlite3.Connection, term: str, gun: str, satirlar: list[dict]) -> int:
    """★ Faz 303 — biten güz ya da bahar, öbür mevsimin saat kaynağı oluyor."""
    return store(con, term, gun, satirlar) if arsivlenir(term) and satirlar else 0


def _indir_json(url: str, hedef: Path, ua: str):
    """Arşivin listesi. ★ Faz 307 — sunucu dolu ya da kapalıysa son inen liste geçerli."""
    from ..http import download                     # httpx — Pyodide'e girmiyor
    try:
        download(url, hedef, ua)
    except Exception as exc:                         # noqa: BLE001
        if not hedef.exists():
            raise
        print(f"⚠️ {hedef.name} indirilemedi ({exc}); son inen kullanılıyor", flush=True)
    return json.loads(hedef.read_text(encoding="utf-8"))


def fetch_and_store(con: sqlite3.Connection, settings: config.Settings, term: str,
                    dest: Path | None = None) -> dict:
    """Görüntüyü seç, branş CSV'lerini indir, yükle. Branş listesi arşivin
    kendi `course_codes.json`ı; olmayan branş (o tarihte açılmamış) atlanır."""
    from ..http import download
    dest = dest or config.DATA_DIR / "onceki_donem"
    dest.mkdir(parents=True, exist_ok=True)
    ua = settings.user_agent
    tarihler = [d.get("value") for d in _indir_json(
        f"{ARSIV_RAW}/dates.json", dest / "dates.json", ua) if isinstance(d, dict)]
    secim = gorunum_sec([t for t in tarihler if t], term)
    if not secim:
        return {"donem": "", "tarih": "", "sube": 0, "brans": 0}
    tarih, kod = secim
    for t, gun, n in con.execute("SELECT term, MAX(snapshot), COUNT(*) FROM ref_lesson GROUP BY term").fetchall():
        if t and t[4:] == kod[4:] and (t, gun or "") > (kod, tarih):
            return {"donem": t, "tarih": gun, "sube": n, "brans": 0}      # Faz 303: katalogdan saklanan daha yeni
    branslar = [d.get("value") for d in _indir_json(
        f"{ARSIV_RAW}/course_codes.json", dest / "course_codes.json", ua)
        if isinstance(d, dict) and str(d.get("value") or "").isalpha()]
    satirlar, n = [], 0
    for b in branslar:
        yol = dest / tarih / f"{b}.csv"
        try:
            if not yol.exists():                     # geçmiş görüntü değişmez (Faz 307: önbellekten)
                download(f"{ARSIV_RAW}/{tarih}/{b}.csv", yol, ua)
        except Exception:                            # noqa: BLE001 — 404: o tarihte yok
            continue
        satirlar += parse_csv(yol.read_text(encoding="utf-8"))
        n += 1
    if not satirlar:
        return {"donem": kod, "tarih": tarih, "sube": 0, "brans": 0}
    with db.run_step(con, "onceki_donem") as box:
        box["rows"] = store(con, kod, tarih, satirlar)
        box["message"] = f"{kod} ({tarih}), {n} branş"
    return {"donem": kod, "tarih": tarih, "sube": box["rows"], "brans": n}
