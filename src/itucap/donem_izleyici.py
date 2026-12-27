"""Faz 144 — yeni dönem şubesi izleyicisi (denetim N2).

★ Sorun: yayındaki katalog güz şubeleriyle (202710) duruyor. Bahar şubeleri
itu-helper'da göründüğünde katalogu birinin kendi makinesinde `make refresh`
ile tazeleyip sürüm olarak yüklemesi gerekiyordu; kimse hatırlamazsa kayıt
gününe güz şubeleriyle girilirdi.

Bu modül tek bir soruyu cevaplar: *itu-helper'daki şubeler, katalogtaki
dönemin şubeleri mi, yoksa YENİ bir dönemin mi?*

Ölçü: (CRN, ders kodu) çiftlerinin Jaccard benzerliği. Aynı dönem içinde
itu-helper yalnız kontenjan/hoca/saat günceller, çiftler büyük ölçüde aynı
kalır (02.12.2026 ölçümü: 0.89). Yeni dönemde CRN'ler yeniden dağıtılır ve
ders karması değişir (güzün MAT 103E'si yerine baharın MAT 104E'si), çiftlerin
çoğu yenilenir. Eşik 0.5.

⚠️ Yarım dosya koruması: çok az şube içeren bir dosya (itu-helper'ın
kazıyıcısı yarıda kesildiyse) "yeni dönem" sayılmaz; `EN_AZ_SUBE`.
★ Faz 303 — 1.000'i geçen yarım dosya da var: 3.740 şubenin 1.200'ü gelirse
benzerlik 0,32 oluyor ve dönem ortasında "bahar geldi" deniyordu. Yarım
dosyanın şubeleri katalogda ZATEN var (`ORTAK_PAY`); yeni dönemin CRN'leri
ise yeniden dağıtılmış. Aynı dönemde şubelerin çoğu birden kaybolursa
(`KALAN_PAY`) güncelleme de yayınlanmıyor. Tersi de var: program parça parça
ilan edilirse katalog küçük başlar, ertesi gün üç katına çıkar; katalogdaki
şubeler duruyorsa bu yeni dönem değil, aynı dönemin büyümesi.

✔ Dönem kodu TARİHTEN değil katalogtan türetilir: bahar şubeleri Ocak'ta
ilan ediliyor ve `config.donem_kodu_tarihten` Ocak için boş döner. Yeni
dönem = katalogtaki dönemin bir sonrakisi. Tek istisna yaz: itu-helper yaz
okulunu vermezse bahardan sonra gelen şubeler güzündür (`ILAN`, Faz 303).
Takvimde ilan zamanı olmayan bir dönem yayınlanmaz, uyarı verir.
"""
from __future__ import annotations

import sqlite3
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path

from .normalize import day_to_index, parse_time_range
from .sources.ituhelper import normalize_course_code, read_psv

ESIK = 0.5
EN_AZ_SUBE = 1000
ORTAK_PAY = 0.5      # iki taraftan birinin bu kadarı ötekinde de varsa aynı dönem
KALAN_PAY = 0.7      # aynı dönemde şube sayısı bunun altına inerse dosya yarım
# Dönem programları ne zaman ilan ediliyor (ay, gün): geniş pencere. 2026-27:
# bahar 4 Ocak, yaz okulu haziran, güz ağustos ortası.
ILAN = {"10": ((7, 15), (11, 15)), "20": ((12, 1), (3, 31)), "30": ((4, 15), (8, 9))}


def sonraki_donem(kod: str) -> str:
    """`202710` → `202720` → `202730` → `202810`. Çözemezse boş."""
    kod = str(kod or "")
    if len(kod) != 6 or not kod.isdigit():
        return ""
    yil, yari = int(kod[:4]), kod[4:]
    return {"10": f"{yil}20", "20": f"{yil}30", "30": f"{yil + 1}10"}.get(yari, "")


def ilan_zamani(kod: str, gun: date) -> bool:
    """`kod` döneminin programı `gun`de ilan edilmiş olabilir mi?"""
    bas, son = ILAN[kod[4:]]
    a = (gun.month, gun.day)
    return bas <= a <= son if bas <= son else a >= bas or a <= son


def yeni_donem_kodu(katalog_kodu: str, gun: date) -> str:
    """Katalogtan sonra gelen ve `gun`de ilan edilebilecek dönem; yoksa boş."""
    yeni = sonraki_donem(katalog_kodu)
    if yeni and not ilan_zamani(yeni, gun) and yeni[4:] == "30":
        yeni = sonraki_donem(yeni)
    return yeni if yeni and ilan_zamani(yeni, gun) else ""


def psv_ciftleri(yol: Path) -> set[tuple[str, str]]:
    """itu-helper `lessons.psv` → {(CRN, ders kodu)}."""
    return {(r[0], normalize_course_code(r[1]))
            for r in read_psv(yol) if len(r) > 1 and r[0].isdigit()}


def katalog_ciftleri(con: sqlite3.Connection) -> set[tuple[str, str]]:
    return {(str(crn), kod) for crn, kod in con.execute("SELECT crn, course_code FROM lesson")}


def katalog_donemi(con: sqlite3.Connection) -> str:
    """Katalogtaki şubelerin TEK dönemi; birden çok ya da hiç yoksa boş."""
    donemler = [str(r[0]) for r in con.execute(
        "SELECT DISTINCT term FROM lesson WHERE term IS NOT NULL AND term != ''")]
    return donemler[0] if len(donemler) == 1 else ""


def benzerlik(a: set, b: set) -> float:
    if not a and not b:
        return 1.0
    return len(a & b) / len(a | b)


@dataclass
class Karar:
    yeni_donem: bool
    katalog_donemi: str
    yeni_kod: str
    benzerlik: float
    katalog_sube: int
    kaynak_sube: int
    neden: str
    uyari: bool = False                 # yayın yok ama biri bakmalı
    ayni: bool = False                  # kaynak katalogla aynı dönemin tam dosyası

    def sozluk(self) -> dict:
        return asdict(self)


def karar_ver(kaynak: set, katalog: set, katalog_kodu: str, bugun: date | None = None) -> Karar:
    """Saf karar: ağ ve disk yok, test edilebilir. `bugun` verilirse dönemin
    ilan zamanı da aranıyor (Faz 303)."""
    b = round(benzerlik(kaynak, katalog), 3)
    ortak = dict(katalog_donemi=katalog_kodu, benzerlik=b,
                 katalog_sube=len(katalog), kaynak_sube=len(kaynak))
    if len(kaynak) < EN_AZ_SUBE:
        return Karar(False, yeni_kod="", neden=f"kaynakta yalnız {len(kaynak)} şube; "
                     f"yarım dosya olabilir (en az {EN_AZ_SUBE})", uyari=True, **ortak)
    if b >= ESIK:
        return Karar(False, yeni_kod="", neden=f"aynı dönem (benzerlik {b} ≥ {ESIK})", ayni=True, **ortak)
    kesisen = len(kaynak & katalog)
    if katalog and kesisen >= ORTAK_PAY * len(katalog):
        return Karar(False, yeni_kod="", neden=f"aynı dönem büyümüş ({len(katalog)} şubeden "
                     f"{len(kaynak)} şubeye)", ayni=True, **ortak)
    pay = kesisen / len(kaynak)
    if pay >= ORTAK_PAY:
        return Karar(False, yeni_kod="", neden=f"kaynaktaki {len(kaynak)} şubenin %{pay * 100:.0f}'i "
                     f"katalogda zaten var ({len(katalog)} şube); yarım dosya", uyari=True, **ortak)
    yeni = sonraki_donem(katalog_kodu)
    if not yeni:
        return Karar(False, yeni_kod="", neden="katalogun dönemi belirsiz; elle bakılmalı",
                     uyari=True, **ortak)
    if bugun:
        yeni = yeni_donem_kodu(katalog_kodu, bugun)
        if not yeni:
            return Karar(False, yeni_kod="", neden=f"şubeler değişmiş (benzerlik {b}) ama {bugun} "
                         "yeni dönem ilan zamanı değil; elle bakılmalı", uyari=True, **ortak)
    return Karar(True, yeni_kod=yeni, neden=f"yeni dönem (benzerlik {b} < {ESIK})", **ortak)


def eski_donem_finallerini_sil(con: sqlite3.Connection) -> int:
    """Dönem değişince final takvimi tablolarını boşaltır; silinen satır sayısı."""
    try:
        n = con.execute("SELECT COUNT(*) FROM final_exam").fetchone()[0]
        con.execute("DELETE FROM final_exam")
        con.execute("DELETE FROM final_exam_run")
    except sqlite3.OperationalError:            # eski şema: tablo yok
        return 0
    con.commit()
    return n


# ===================================================================
# ★★ FAZ 180 — AYNI DÖNEMİN DEĞİŞİKLİKLERİ
#
# Faz 144 yalnız YENİ dönemi yayınlıyordu; aynı dönemde "hiçbir şey
# yapmaz". 09.12.2026 ölçümü: yayındaki güz katalogu 05.10.2026'dan,
# itu-helper'daki çiftlerin %11'i o günden beri değişmiş (benzerlik 0.893),
# yani iki aydır kapanan/açılan şube, saat, derslik ve kontenjan siteye
# hiç ulaşmadı. Baharda daha kötüsü olurdu: 4 Ocak'taki ilk anlık görüntü
# kayda (26–27 Ocak) ve ekle-bırak'a kadar DONUK kalırdı ve Faz 163'ün
# "kayıtlı programın tazelenen veriyle denetimi" hiç tetiklenmezdi.
#
# Ölçü: CRN başına YAPI imzası (ders, hoca, kontenjan, oturumlar). Yazılan
# öğrenci sayısı imzada YOK (her gün değişir); kayıt mevsiminde ayrıca
# sayılıyor. Yayın sıklığı: kayıt mevsiminde (bkz. `kayit_mevsimi`) her gün,
# başka zaman haftada bir (pazartesi) — değişiklik varsa.
# ===================================================================

Imza = tuple


def _oturumlar(gunler, saatler, derslikler) -> tuple:
    out = []
    for i, gun in enumerate(gunler):
        rng = parse_time_range(saatler[i] if i < len(saatler) else "")
        idx = day_to_index(gun)
        if idx is None or rng is None:
            continue
        oda = derslikler[i] if i < len(derslikler) else ""
        out.append((idx, rng[0], rng[1], oda or ""))
    return tuple(sorted(out))


def _sayi(x) -> int | None:
    try:
        return int(str(x).strip())
    except (TypeError, ValueError):
        return None


def psv_imzalari(yol: Path) -> dict[str, tuple[Imza, int | None]]:
    """itu-helper `lessons.psv` → {CRN: (yapı imzası, yazılan)}.

    Sütunlar: CRN|Ders|Yöntem|Hoca|Bina|Gün|Saat|Derslik|Kontenjan|Yazılan|Programlar
    """
    out = {}
    for r in read_psv(yol):
        r = r + [""] * (11 - len(r))
        if not r[0].isdigit():
            continue
        imza = (normalize_course_code(r[1]), r[3] or "", _sayi(r[8]),
                _oturumlar(r[5].split(), r[6].split(), r[7].split()))
        out[r[0]] = (imza, _sayi(r[9]))
    return out


def katalog_imzalari(con: sqlite3.Connection) -> dict[str, tuple[Imza, int | None]]:
    """Katalog (`lesson` + `lesson_meeting`) → `psv_imzalari` ile AYNI biçim."""
    ot: dict[str, list] = {}
    try:
        for crn, g, b, e, oda in con.execute(
                "SELECT crn, day_of_week, start_min, end_min, room FROM lesson_meeting"):
            ot.setdefault(str(crn), []).append((g, b, e, oda or ""))
    except sqlite3.OperationalError:            # eski/yalın şema
        pass
    out = {}
    for crn, kod, hoca, kont, yaz in con.execute(
            "SELECT crn, course_code, instructor, capacity, enrolled FROM lesson"):
        imza = (kod, hoca or "", _sayi(kont), tuple(sorted(ot.get(str(crn), []))))
        out[str(crn)] = (imza, _sayi(yaz))
    return out


def kayit_mevsimi(gun: date) -> bool:
    """Programların ilan edilip kayıt + ekle-bırak'ın sürdüğü haftalar.

    İTÜ takvimi (2026-27): bahar programı 4 Ocak, kayıt 26–29 Ocak,
    ekle-bırak 1–12 Şubat; güz programı ağustos ortası, ekle-bırak ekim
    başına kadar. Tarihler yıldan yıla birkaç gün kayıyor; pencere bilerek
    geniş tutuldu (fazladan bir yayın zararsız, kaçan bir hafta zararlı).
    """
    ay, g = gun.month, gun.day
    return (ay == 1 or (ay == 2 and g <= 20)
            or (ay == 8 and g >= 15) or ay == 9 or (ay == 10 and g <= 10))


@dataclass
class Guncelleme:
    guncelle: bool
    degisen_sube: int          # açılan + kapanan + yapısı değişen
    yazilan_degisen: int       # yalnız yazılan sayısı değişen
    neden: str
    uyari: bool = False

    def sozluk(self) -> dict:
        return asdict(self)


def guncelleme_karari(kaynak: dict, katalog: dict, bugun: date) -> Guncelleme:
    """Saf karar (aynı dönem varsayılarak çağrılır): yeniden yayınlansın mı?"""
    acilan = kaynak.keys() - katalog.keys()
    kapanan = katalog.keys() - kaynak.keys()
    ortak = kaynak.keys() & katalog.keys()
    yapi = sum(1 for c in ortak if kaynak[c][0] != katalog[c][0])
    yazilan = sum(1 for c in ortak if kaynak[c][0] == katalog[c][0]
                  and kaynak[c][1] != katalog[c][1])
    n = len(acilan) + len(kapanan) + yapi
    if len(kaynak) < EN_AZ_SUBE:
        return Guncelleme(False, n, yazilan, f"kaynakta yalnız {len(kaynak)} şube; yarım dosya olabilir", True)
    if len(kaynak) < KALAN_PAY * len(katalog):
        return Guncelleme(False, n, yazilan, f"{len(katalog)} şubeden {len(kaynak)} tanesi geldi; "
                          "yarım dosya olabilir", True)
    ozet = f"{len(acilan)} açılan, {len(kapanan)} kapanan, {yapi} değişen şube"
    if kayit_mevsimi(bugun):
        if n or yazilan:
            return Guncelleme(True, n, yazilan,
                              f"kayıt mevsimi: {ozet}, {yazilan} şubede yalnız yazılan sayısı")
        return Guncelleme(False, 0, 0, "kayıt mevsimi: değişiklik yok")
    if not n:
        return Guncelleme(False, 0, yazilan, "değişiklik yok (yazılan sayıları hariç)")
    if bugun.weekday() != 0:
        return Guncelleme(False, n, yazilan, f"{ozet}; mevsim dışı, pazartesi yayınlanacak")
    return Guncelleme(True, n, yazilan, f"haftalık: {ozet}")
