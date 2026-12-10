"""★★ FAZ 198 — KAYIT HAFTASI KONTENJAN ARŞİVİ.

Kayıt günü kontenjanlar dakikalar içinde doluyor; ama bu dönemin nasıl
dolduğu dönem bitince kayboluyor. Gelecek dönem "BLG 335E geçen bahar kayıt
açıldıktan 40 dakika sonra doldu" diyebilmek için kayıt penceresinde
kontenjanların zaman serisi gerekiyor.

Kaynak: itu-helper `lessons.psv` (OBS Ders Programı'ndan 5 dakikada bir
tazelenen, `canli_kontenjan.KAYNAK_URL`). Akış (`.github/workflows/
kontenjan-arsivi.yml`) kayıt penceresinde 30 dakikada bir çalışır ve
`kontenjan-arsivi` dalına yazar (ana dal ve sürümler kirlenmez).

Biçim (dal kökünde, dönem başına dizin, örn. `202720/`):

* `GG.csv` (gün başına, ör. `2027-01-26.csv`): `zaman,crn,kontenjan,yazilan`.
  Günün ilk satırları **tam görüntü**, sonrası yalnız **değişen** şubeler.
* `son.json`: son görüntü ({crn: [kontenjan, yazılan]}) ve zamanı; bir
  sonraki koşu farkı buna göre yazar.
* `ozet.json`: şube başına ilk dolma zamanı, arşiv başladığında zaten
  dolu mu, pencere boyunca en az boş yer ve son görüntü (`ozetle`).

Kişisel veri yok: yalnız CRN ve sayılar.

⚠️ Pencereler elle güncellenir (`PENCERELER`): akademik takvim ilan edilince
yeni kayıt dönemi eklenir. `tests/test_faz198_kontenjan_arsivi.py` bahar
penceresini arayüzdeki `KAYIT_TAKVIMI` ile karşılaştırıyor.
"""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .canli_kontenjan import oku

TR = timezone(timedelta(hours=3))

# (dönem kodu, ilk kayıt günü, ekle-bırak sonu) — İTÜ saatiyle, uçlar dahil.
PENCERELER = [
    ("202720", "2027-01-26", "2027-02-12"),     # 2026-27 Bahar (KAYIT_TAKVIMI)
]


def pencere(an: datetime) -> str | None:
    """`an` bir kayıt penceresindeyse o dönemin kodu, değilse None."""
    gun = an.astimezone(TR).date().isoformat()
    for kod, bas, son in PENCERELER:
        if bas <= gun <= son:
            return kod
    return None


def fark(onceki: dict[str, list], simdi: dict[str, tuple]) -> dict[str, tuple]:
    """Değişen ya da yeni şubeler. Kaybolan şube (silinen CRN) kontenjan 0
    olarak yazılır ki seri "kapandı"yı görsün."""
    out = {crn: v for crn, v in simdi.items() if tuple(onceki.get(crn) or ()) != tuple(v)}
    for crn in onceki:
        if crn not in simdi:
            out[crn] = (0, onceki[crn][1])
    return out


def arsivle(kok: Path, metin: str, an: datetime | None = None,
            donem: str | None = None) -> dict:
    """Bir görüntüyü arşive ekler. Döner: {"durum", "donem", "satir", "dosya"}.

    `durum`: "pencere_disi" | "bos" | "yazildi" | "degisiklik_yok"."""
    an = an or datetime.now(timezone.utc)
    donem = donem or pencere(an)
    if not donem:
        return {"durum": "pencere_disi", "donem": None, "satir": 0, "dosya": ""}
    simdi = {c: v for c, v in oku(metin).items() if v[0] is not None}
    if not simdi:
        return {"durum": "bos", "donem": donem, "satir": 0, "dosya": ""}
    dizin = Path(kok) / donem
    dizin.mkdir(parents=True, exist_ok=True)
    gun = an.astimezone(TR).date().isoformat()
    gunluk = dizin / f"{gun}.csv"
    son_yol = dizin / "son.json"
    son = json.loads(son_yol.read_text(encoding="utf-8")) if son_yol.exists() else {}
    yazilacak = simdi if not gunluk.exists() else fark(son.get("subeler") or {}, simdi)
    zaman = an.astimezone(TR).isoformat(timespec="minutes")
    if yazilacak:
        yeni = not gunluk.exists()
        with gunluk.open("a", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            if yeni:
                w.writerow(["zaman", "crn", "kontenjan", "yazilan"])
            for crn in sorted(yazilacak, key=lambda c: int(c) if c.isdigit() else 0):
                kap, yaz = yazilacak[crn]
                w.writerow([zaman, crn, kap, "" if yaz is None else yaz])
    son_yol.write_text(json.dumps({"zaman": zaman, "subeler": {c: list(v) for c, v in simdi.items()}},
                                  separators=(",", ":")), encoding="utf-8")
    # ★ Faz 211 — CRN → (ders, hoca). Gelecek yıl CRN'ler değişiyor; "geçen
    # bahar bu ders ne kadar sürede doldu" ancak ders koduyla eşlenebilir.
    dersler_yol = dizin / "dersler.json"
    dersler = json.loads(dersler_yol.read_text(encoding="utf-8")) if dersler_yol.exists() else {}
    dersler.update(dersleri_oku(metin))
    dersler_yol.write_text(json.dumps(dict(sorted(dersler.items())), ensure_ascii=False,
                                      separators=(",", ":")), encoding="utf-8")
    return {"durum": "yazildi" if yazilacak else "degisiklik_yok", "donem": donem,
            "satir": len(yazilacak), "dosya": gunluk.name}


def seriler(dizin: Path) -> dict[str, list[tuple[str, int, int | None]]]:
    """Dönem dizininden şube başına zaman serisi [(zaman, kontenjan, yazılan)]."""
    out: dict[str, list] = {}
    for yol in sorted(Path(dizin).glob("????-??-??.csv")):
        for r in csv.DictReader(io.StringIO(yol.read_text(encoding="utf-8"))):
            yaz = int(r["yazilan"]) if r["yazilan"] else None
            out.setdefault(r["crn"], []).append((r["zaman"], int(r["kontenjan"]), yaz))
    return out


def ozetle(dizin: Path) -> dict:
    """Şube başına `[doldu, bastaDolu, enAzBos, sonKontenjan, sonYazilan]`:
    ilk dolma zamanı (yoksa null), arşivin ilk görüntüsünde zaten dolu mu,
    pencerede en az boş yer, son görüntü. `ozet.json`a yazar (liste biçimi,
    ~3700 şubede dosya küçük kalsın)."""
    sube = {}
    tum = seriler(dizin)
    ilk = min((seri[0][0] for seri in tum.values() if seri), default=None)
    for crn, seri in tum.items():
        doldu = next((z for z, k, y in seri if k > 0 and y is not None and y >= k), None)
        bos = [k - y for z, k, y in seri if y is not None and k > 0]
        sube[crn] = [doldu, bool(doldu and doldu == seri[0][0]),
                     min(bos) if bos else None, seri[-1][1], seri[-1][2]]
    ozet = {"alanlar": ["doldu", "bastaDolu", "enAzBos", "sonKontenjan", "sonYazilan"],
            "ilk": ilk, "subeler": sube, "toplam": len(sube),
            "dolan": sum(1 for v in sube.values() if v[0] and not v[1]),
            "bastaDolu": sum(1 for v in sube.values() if v[1])}
    (Path(dizin) / "ozet.json").write_text(json.dumps(ozet, ensure_ascii=False,
                                                      separators=(",", ":")), encoding="utf-8")
    return ozet


# ----------------------------------------------------- ★ Faz 211: doluş geçmişi
def dersleri_oku(metin: str) -> dict[str, list[str]]:
    """`lessons.psv` metninden {crn: [ders kodu, öğretim üyesi]}."""
    out: dict[str, list[str]] = {}
    for satir in str(metin or "").splitlines():
        r = [c.strip() for c in satir.split("|")]
        if len(r) >= 10 and r[0].isdigit() and r[1]:
            out[r[0]] = [r[1], r[3]]
    return out


def _dakika(bas: str, son: str) -> int:
    a, b = datetime.fromisoformat(bas), datetime.fromisoformat(son)
    return max(0, round((b - a).total_seconds() / 60))


def dolma_gecmisi(dizin: Path) -> dict | None:
    """Bir dönemin arşivinden doluş geçmişi (sitede ve uygulamada gösterilen).

    `crn`: {crn: [dakika, bastaDolu, enAzBos]} — dakika: arşivin ilk
    görüntüsünden (kayıt penceresinin başı) şubenin ilk dolduğu görüntüye;
    30 dakikalık görüntülerden, yani en fazla 30 dk sapmalı.
    `ders`: {kod: [şube, pencerede dolan, başta dolu, medyan dakika, en hızlı]}.
    Arşivde görüntü yoksa None."""
    dizin = Path(dizin)
    if not any(dizin.glob("????-??-??.csv")):
        return None
    ozet = ozetle(dizin)
    ilk = ozet.get("ilk")
    yol = dizin / "dersler.json"
    dersler = json.loads(yol.read_text(encoding="utf-8")) if yol.exists() else {}
    crn: dict[str, list] = {}
    gruplar: dict[str, list] = {}
    for c, (doldu, basta, en_az, _k, _y) in ozet["subeler"].items():
        dk = _dakika(ilk, doldu) if doldu and not basta and ilk else None
        crn[c] = [dk, int(bool(basta)), en_az]
        kod = (dersler.get(c) or [None])[0]
        if kod:
            gruplar.setdefault(kod, []).append((dk, bool(basta)))
    ders = {}
    for kod, xs in sorted(gruplar.items()):
        dks = sorted(d for d, b in xs if d is not None)
        ders[kod] = [len(xs), len(dks), sum(1 for _, b in xs if b),
                     dks[len(dks) // 2] if dks else None, dks[0] if dks else None]
    return {"ilk": ilk, "crn": crn, "ders": ders}


def gecmis(kok: Path, donem: str) -> dict:
    """Bu dönemin ve geçen yılın aynı döneminin doluş geçmişi (hangisi varsa)."""
    out: dict[str, dict] = {}
    if donem and donem.isdigit():
        for t in (donem, str(int(donem) - 100)):
            d = Path(kok) / t
            if d.is_dir():
                g = dolma_gecmisi(d)
                if g:
                    out[t] = g
    return {"donem": donem, "donemler": out}
