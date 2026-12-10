"""★ FAZ 222 — geçmiş dönemlerin hocaları (keepdying/itu-web-archive, MIT).

Arşivin her dönemi için EN SON görüntüsü (ekle-sil sonrası) seçiliyor; son
`EN_FAZLA` dönem, katalogdaki dönemden ÖNCEKİLER. Geçmiş görüntüler
değişmediği için indirilen CSV diskte varsa yeniden indirilmiyor (CI'da
`actions/cache` bu klasörü tutuyor).
"""
from __future__ import annotations

import csv
import io
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .. import config, db
from .. import gecmis_hoca as GH
from ..normalize import normalize_course_code
from .onceki_donem import ARSIV_RAW, _indir_json, donem_tarihten

EN_FAZLA = 6                       # ~3 yıl
SINAV = ("Ek Sınav", "Sınırsız Sınav")


def donemler_sec(tarihler: list[str], term: str, en_fazla: int = EN_FAZLA) -> list[tuple[str, str]]:
    """[(dönem kodu, görüntü tarihi)], yeniden eskiye: `term`den önceki dönemler,
    her birinin en geç görüntüsü."""
    son: dict[str, str] = {}
    for t in tarihler:
        k = donem_tarihten(t)
        if k and (not term or k < term) and t > son.get(k, ""):
            son[k] = t
    return sorted(son.items(), reverse=True)[:en_fazla]


def sayilar(metin: str) -> dict[tuple[str, str], int]:
    """Bir branş CSV'si → (ders, hoca) → şube sayısı. Ek sınav ve hocasız
    ("-", boş) şubeler sayılmıyor; aynı CRN bir kez."""
    out: dict[tuple[str, str], int] = {}
    gorulen = set()
    for r in csv.DictReader(io.StringIO(metin)):
        crn = (r.get("CRN") or "").strip()
        kod = normalize_course_code(r.get("Course Code") or "")
        hoca = " ".join((r.get("Instructor") or "").split())
        if not crn or not kod or crn in gorulen or hoca in ("", "-"):
            continue
        if (r.get("Teaching Method") or "").strip() in SINAV:
            continue
        gorulen.add(crn)
        out[(kod, hoca)] = out.get((kod, hoca), 0) + 1
    return out


def fetch_and_store(con: sqlite3.Connection, settings: config.Settings, term: str,
                    dest: Path | None = None) -> dict:
    from ..http import download                     # httpx — Pyodide'e girmiyor
    dest = dest or config.DATA_DIR / "onceki_donem"
    dest.mkdir(parents=True, exist_ok=True)
    ua = settings.user_agent
    tarihler = [d.get("value") for d in _indir_json(
        f"{ARSIV_RAW}/dates.json", dest / "dates.json", ua) if isinstance(d, dict)]
    secim = donemler_sec([t for t in tarihler if t], term)
    branslar = [d.get("value") for d in _indir_json(
        f"{ARSIV_RAW}/course_codes.json", dest / "course_codes.json", ua)
        if isinstance(d, dict) and str(d.get("value") or "").isalpha()]
    ozet = {"donemler": [], "satir": 0}
    with db.run_step(con, "gecmis_hoca") as box:
        def indir(yol: Path, url: str) -> Path | None:
            if yol.exists():
                return yol
            try:
                return download(url, yol, ua)
            except Exception:                        # noqa: BLE001 — 404: o tarihte yok
                yol.unlink(missing_ok=True)
                return None

        for kod, tarih in secim:
            toplam: dict[tuple[str, str], int] = {}
            # Statik dosyalar (raw.githubusercontent); 8 eşzamanlı istek.
            with ThreadPoolExecutor(8) as ex:
                yollar = list(ex.map(indir, [dest / tarih / f"{b}.csv" for b in branslar],
                                     [f"{ARSIV_RAW}/{tarih}/{b}.csv" for b in branslar]))
            for yol in yollar:
                if yol is None:
                    continue
                for k, v in sayilar(yol.read_text(encoding="utf-8")).items():
                    toplam[k] = toplam.get(k, 0) + v
            if toplam:
                ozet["satir"] += GH.kaydet(con, kod, toplam)
                ozet["donemler"].append(f"{kod} ({tarih})")
        # Seçimden düşen eski dönemler silinsin (katalog büyümesin).
        if ozet["donemler"]:
            tut = [k for k, _ in secim]
            con.execute(f"DELETE FROM gecmis_hoca WHERE term NOT IN ({','.join('?' * len(tut))})", tut)
        con.commit()
        box["rows"] = ozet["satir"]
        box["message"] = ", ".join(ozet["donemler"]) or "uygun görüntü yok"
    return ozet
