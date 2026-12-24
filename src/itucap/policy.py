"""FAZ 7 — Mevzuat kısıtları: önşart metninde YAZMAYAN kurallar.

Bir dersin alınabilirliği yalnız `course.prereq_raw`'dan çıkmıyor. Bazı kısıtlar
yönetmelikte durur, ders kataloğunda görünmez. En somut örneği **bitirme
çalışması**: önşart alanı boş olabilir ama belli bir krediyi tamamlamadan
alınamaz.

Bu kuralları koda gömmüyoruz. `config/kurallar.toml` içinde beyan ediliyorlar
ki mevzuat değişince kod değil yapılandırma değişsin — ve kullanıcı hangi
kuralın kendisine uygulandığını dosyayı açıp görebilsin.

⚠️ Aynı ayrım burada da geçerli: **muafiyet krediye sayılmaz.** Muaf sayılan
ders önşartı açar (bkz. `rules.prereq_view`) ama kazanılmış kredi değildir.
Bitirme eşiği gerçek notlardan hesaplanır.
"""
from __future__ import annotations

import fnmatch
import re
import sqlite3
import tomllib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Mapping

from . import config
from .prereq import CONDITIONAL_PASS, GRADE_POINTS
from .rules import passed

DEFAULT_PATH = config.ROOT / "config" / "kurallar.toml"


# ★★ Faz 91 — kural dosyaları bir anlık görüntüde 50 kez AYRIŞTIRILIYORDU
# (yol haritası istek başına 12 kez kuruluyor ve her kurulum kuralları
# baştan okuyor). Metin her seferinde okunuyor (ucuz), ayrıştırma sonucu
# METNE göre saklanıyor: dosya değişince anahtar da değişir — zaman
# damgasına güvenilmiyor (Linux'ta kaba; testler dosyayı hızla yeniden
# yazıyor). Çağırana DERİN KOPYA veriliyor, saklanan değer değişmesin.
_TOML_ONBELLEK: dict = {}


def _toml_oku(path) -> dict:
    import copy
    metin = path.read_text(encoding="utf-8")
    anahtar = (str(path), metin)
    if anahtar not in _TOML_ONBELLEK:
        if len(_TOML_ONBELLEK) > 64:
            _TOML_ONBELLEK.clear()
        _TOML_ONBELLEK[anahtar] = tomllib.loads(metin)
    return copy.deepcopy(_TOML_ONBELLEK[anahtar])


# Beyan yoksa uygulanan varsayılan. İTÜ lisans yönetmeliği: bitirme çalışmasına
# başlayabilmek için asgari kredi şartı vardır. Kullanıcı teyidi (21.08.2026):
# **95 kredi**. Kod kalıbı 4901/4902 İTÜ'de bitirme çalışması I/II demektir.
DEFAULT_RULES = [
    {
        "ad": "Bitirme çalışması",
        "min_kredi": 95.0,
        "kalip": ["* 4901", "* 4901E", "* 4902", "* 4902E"],
        # ★ Ölçüm: katalogda adında bitirme/graduation geçen 97 ders var,
        # kod kalıbı bunların yalnız 9'unu kapsıyordu (baskın kod 492/492E).
        "ad_kalip": ["bitirme", "graduation"],
        "aciklama": "Bitirme çalışmasına başlamak için en az 95 kredi gerekir.",
    }
]


@dataclass(frozen=True)
class CreditRule:
    name: str
    min_credits: float
    courses: tuple[str, ...] = ()      # açık ders kodları
    patterns: tuple[str, ...] = ()     # 'GEO 49*' gibi kalıplar
    # ★★ AD KALIBI (ilk kullanıcı incelemesi D1, 24.08.2026).
    #
    # Ölçüm: katalogda adında "bitirme"/"graduation" geçen **97** ders var.
    # Kural yalnız `4901/4902` kodlarını tanıyordu ve bunların **9**'unu
    # kapsıyordu. Baskın kodlar `492` (43) ve `492E` (38).
    #
    # Somut sonucu: 3. dönemdeki, hiç ders geçmemiş bir BLGE öğrencisine
    # ÖNERİ 1'de `BLG 492E — Graduation Project` çıkıyordu (puan 47.5) —
    # aynı sayfadaki mevzuat paneli "0 / 95 kredi · 95 kredi eksik" derken.
    #
    # ⚠️ Kalıbı `* 492` diye genişletmedim: o kodda adı "Tasarım Projesi"
    # olan **20** ders daha var ve beyan edilen kural "bitirme projesi"
    # diyor. Beyan edilmiş bir kuralı, kapsadığını doğrulamadığım derslere
    # genişletmek bu projede yapmamaya çalıştığımız şeyin ta kendisi.
    # Ad üzerinden eşleşmek hem kesin hem beyana sadık.
    name_patterns: tuple[str, ...] = ()
    note: str = ""

    def matches(self, course_code: str, course_name: str = "") -> bool:
        code = course_code.upper().strip()
        if code in {c.upper().strip() for c in self.courses}:
            return True
        if any(fnmatch.fnmatch(code, p.upper().strip()) for p in self.patterns):
            return True
        if course_name and self.name_patterns:
            ad = course_name.casefold()
            return any(p.casefold() in ad for p in self.name_patterns if p)
        return False


@dataclass
class CreditVerdict:
    """Kredi eşiği sonucu. `ok=False` ise ders bu dönem alınamaz."""
    ok: bool
    rule: CreditRule | None = None
    have: float = 0.0

    @property
    def missing(self) -> float:
        return 0.0 if self.ok or self.rule is None else round(
            self.rule.min_credits - self.have, 1)

    def __bool__(self) -> bool:
        return self.ok


def load_rules(path: Path | None = None) -> list[CreditRule]:
    """`config/kurallar.toml` -> kurallar. Dosya yoksa varsayılana düşer."""
    path = DEFAULT_PATH if path is None else path
    blocks = DEFAULT_RULES
    if path.exists():
        raw = _toml_oku(path)
        declared = raw.get("kredi_esigi") or []
        if declared:
            blocks = declared
    out = []
    for b in blocks:
        out.append(CreditRule(
            name=str(b.get("ad") or "kredi eşiği"),
            min_credits=float(b.get("min_kredi") or 0),
            courses=tuple(b.get("dersler") or ()),
            patterns=tuple(b.get("kalip") or ()),
            name_patterns=tuple(b.get("ad_kalip") or ()),
            note=str(b.get("aciklama") or ""),
        ))
    return [r for r in out if r.min_credits > 0]


# --------------------------------------------- KATALOGDA İLAN EDİLEN TABAN
# ★★ FAZ 37 — ölçüm (02.09.2026).
#
# `course.class_restriction` sütunu itu-helper'ın `courses.psv` dosyasındaki
# 7. alandan geliyor ve kaynak onu "Sınıf Kısıtı" diye adlandırıyor. Ama
# taşıdığı değerler sınıf değil, **kredi**:
#
#     'Yok'  4335 ders      '95,00'  437      '60,00'  45      '30,00'  15
#
# İTÜ'de sınıf zaten kazanılmış krediyle belirleniyor; alan bir KREDİ TABANI.
# Doğrulaması elimizde: kullanıcının 21.08.2026'da beyan ettiği "bitirme
# projesi 95 kredi altı alınamaz" kuralı, katalogda tam olarak `95,00` diye
# duruyor — beyan ile kaynak birbirini tutuyor.
#
# ⚠️ Ölçülen boşluk: beyan edilmiş kural (kod + ad kalıbı) katalogda tabanı
# olan **498** dersin yalnız **173**'ünü tanıyordu. Kalan **325** ders
# motorun kör noktasındaydı — 268'i 95, 41'i 60, 15'i 30 kredilik. Yani
# 40 kredilik bir öğrenciye `CEV 461E` (30) ya da `END 441E` (95)
# önerilebiliyordu; kayıt gününde reddedilecek bir ders.
#
# ★ Tahmin ETMİYORUZ: sayı kaynakta yazıyor, biz yalnız okuyoruz. Yine de
# yorumu (sınıf değil kredi) bizim olduğu için kural KAPATILABİLİR
# (`config/kurallar.toml` → `[katalog_kredi_kosulu] kullan = false`) ve
# elediği her ders darboğaz raporunda KREDİ EŞİĞİ olarak görünüyor.
CATALOG_RULE_NAME = "Katalog kredi koşulu"


@dataclass(frozen=True)
class CatalogRule:
    """Katalogdan okunan derse özel kredi tabanının açılıp kapanması."""
    enabled: bool = True
    verified: bool = False
    source: str = ""
    note: str = ""


DEFAULT_CATALOG_RULE = CatalogRule(
    enabled=True, verified=False,
    source="İTÜ Helper ders kataloğu, “Sınıf Kısıtı” sütunu",
    note="Katalog bu ders için asgari kredi ilan etmiş.",
)


def parse_catalog_floor(raw: str | None) -> float | None:
    """`'95,00'` -> 95.0 · `'Yok'`/boş -> None · ayrıştırılamayan -> None.

    ⚠️ Ayrıştırılamayan değer sessizce 0 sayılmaz, **yok** sayılır: kaynakta
    7 derste bu alan kaymış ve içinde ders adı var (`BLG 210` →
    'Mikroişlemci Sistemleri'). Bir ders adını krediye çevirmeye kalkmak
    uydurma bir eşik üretirdi. Bozuk değerler `quality` raporunda ayrıca
    sayılıyor ki sessiz kalmasınlar.
    """
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or text.casefold() in ("yok", "none", "-"):
        return None
    # '95,00' (TR ondalık) ve '95.00' (nokta) — ikisi de gelebilir.
    if not re.fullmatch(r"\d{1,3}(?:[.,]\d{1,2})?", text):
        return None
    try:
        value = float(text.replace(",", "."))
    except ValueError:
        return None
    return value if value > 0 else None


def load_catalog_rule(path: Path | None = None) -> CatalogRule:
    """`[katalog_kredi_kosulu]` bloğu. Blok yoksa varsayılan (AÇIK)."""
    path = DEFAULT_PATH if path is None else path
    if not path.exists():
        return DEFAULT_CATALOG_RULE
    raw = _toml_oku(path)
    block = raw.get("katalog_kredi_kosulu")
    if block is None:
        return DEFAULT_CATALOG_RULE
    return CatalogRule(
        enabled=bool(block.get("kullan", True)),
        verified=bool(block.get("dogrulandi", False)),
        source=str(block.get("kaynak") or DEFAULT_CATALOG_RULE.source),
        note=str(block.get("aciklama") or DEFAULT_CATALOG_RULE.note),
    )


def catalog_rule_for(raw: str | None,
                     rule: CatalogRule | None = None) -> CreditRule | None:
    """Katalog değerinden derse özel `CreditRule` — kapalıysa None.

    ⚠️ Ayar önce DEĞİL sonra okunuyor: derslerin ~%95'inde alan boş, o
    yüzden `kurallar.toml`'a yalnız gerçekten tabanı olan ders için
    bakılıyor. Kural nesnesi verilmezse dosyadan okunur — çağıranı
    zorunlu tutmasaydık `kullan = false` beyanı, ayarı taşımayan bir
    çağrı yüzünden sessizce yok sayılabilirdi.
    """
    floor = parse_catalog_floor(raw)
    if floor is None:
        return None
    rule = load_catalog_rule() if rule is None else rule
    if not rule.enabled:
        return None
    return CreditRule(name=CATALOG_RULE_NAME, min_credits=floor,
                      note=rule.note)


# --------------------------------------------------------------- kredi sayımı
def earned_credits(con: sqlite3.Connection, grades: Mapping[str, str]) -> float:
    """Geçilen derslerden kazanılan toplam İTÜ kredisi.

    Not: transkriptte olup katalogda bulunmayan eski dersler 0 kredi sayılır.
    Bu, eşiği **olduğundan zor** gösterir — güvenli yön. Kaç dersin kredisinin
    bilinmediği `credit_report` ile ayrıca raporlanıyor ki sessiz kalmasın.
    """
    total = 0.0
    for code, grade in grades.items():
        if not passed(grade):
            continue
        row = con.execute("SELECT credits FROM course WHERE code=?", (code,)).fetchone()
        total += float((row[0] if row else 0) or 0)
    return round(total, 1)


def unknown_credit_courses(con: sqlite3.Connection,
                           grades: Mapping[str, str]) -> list[str]:
    """Geçilmiş ama kredisi bilinmeyen dersler — eşik hesabını eksik bırakırlar."""
    out = []
    for code, grade in grades.items():
        if not passed(grade):
            continue
        row = con.execute("SELECT credits FROM course WHERE code=?", (code,)).fetchone()
        if row is None or not row[0]:
            out.append(code)
    return sorted(out)


# ------------------------------------------------------------------ GNO
# ★ GNO'ya SAYILMAYAN işaretler — yönetmelik MADDE 20:
# "BL, E, BZ veya M olan dersler hariç".
#
#   BL = kredisiz dersten başarılı   -> geçti, ortalamaya girmez
#   BZ = kredisiz dersten başarısız  -> kaldı, ortalamaya girmez
#   M / MU = muaf                    -> sayılmış, ortalamaya girmez
#   T  = dersten çekilme             -> ders alınmamış sayılıyor
#   E  = tasarım projesi tamamlanmadı
#
# BL/M'yi 4.00, BZ/T'yi 0.00 sayan bir hesap GNO'yu bozar: ilki şişirir ve
# "eşiği geçiyorsun" der, ikincisi haksız yere düşürür. Hepsi dışarıda.
# (`GRADE_POINTS` içindeki değerler ÖNŞART karşılaştırması için — BL geçer
# sayılmalı ki staj önşartı açılsın. İki bağlam ayrı.)
GPA_EXCLUDED = {"BL", "BZ", "M", "MU", "T", "E"}

# 0 kredili derste kullanılabilecek notlar — arayüz bunları öne çıkarıyor.
PASS_FAIL_GRADES = ("BL", "BZ")


@dataclass
class Gpa:
    value: float                       # ağırlıklı ortalama
    credits: float                     # ortalamaya giren kredi
    counted: int                       # ortalamaya giren ders sayısı
    skipped_no_credit: list[str] = field(default_factory=list)
    skipped_not_graded: list[str] = field(default_factory=list)
    uncertain: list[str] = field(default_factory=list)
    # ★ MADDE 20'de "şartlı başarmış" sayılan notlar (DC+…DD). Mezuniyette
    # sayılmaları GNO şartına bağlı; şart HENÜZ DOĞRULANMADI, o yüzden motor
    # bir kural uygulamıyor — yalnız hangi dersler olduğunu söylüyor.
    conditional: list[str] = field(default_factory=list)
    # ★ Faz 57 — yuvarlanmamış not puanı toplamı (Σ puan × kredi). GNO hedefi
    # `value × credits`tan hesaplansaydı 2 haneli yuvarlama 100+ kredide
    # gereken dönem ortalamasını 0.05'e kadar kaydırırdı.
    points: float = 0.0

    @property
    def partial(self) -> bool:
        """Hesabın eksik olduğu biliniyor mu? Arayüz bunu SÖYLEMEK zorunda."""
        return bool(self.skipped_no_credit or self.uncertain)


def gpa(con: sqlite3.Connection, graded: Mapping[str, str],
        uncertain: Iterable[str] = ()) -> Gpa:
    """Transkriptten ağırlıklı GNO.

    ⚠️ Bu bir **tahmin**, OBS'nin resmi GNO'su değil. Üç kaynaktan sapabilir:
    kredisi bilinmeyen ders, notu girilmemiş ders, ve tekrar edilen derste
    hangi notun sayıldığı. Üçü de ayrıca raporlanıyor ki arayüz sayıyı
    olduğundan kesin göstermesin.

    ★★ Faz 68 — NOTU GİRİLMEMİŞ DERS ORTALAMAYA GİRMİYOR. Önşart için DD
    varsaymak doğru (en kötü durum; "MIN CC" yanlışlıkla sağlanmaz), ama
    GNO'ya DD yazmak ÖLÇÜLMEMİŞ bir sayı üretiyordu: gerçek sitede plandan
    tikleyen 5. yarıyıl öğrencisi 26 notsuz dersle "GNO 1.00" gördü, bütün
    eşikler ✗, kredi sınırı 22'ye düştü. Artık GNO yalnız notu bilinen
    derslerden; hiç yoksa `counted == 0` → arayüz "bilinmiyor" diyor.
    """
    unknown_grade = set(uncertain)
    total_points = total_credits = 0.0
    counted = 0
    no_credit: list[str] = []
    not_graded: list[str] = []
    conditional: list[str] = []
    for code, grade in graded.items():
        if code in unknown_grade:
            continue                     # notu bilinmiyor → ortalamaya girmez
        g = str(grade or "").upper()
        if g in GPA_EXCLUDED or g not in GRADE_POINTS:
            not_graded.append(code)
            continue
        row = con.execute("SELECT credits FROM course WHERE code=?", (code,)).fetchone()
        credits = float((row[0] if row else 0) or 0)
        if credits <= 0:
            no_credit.append(code)       # 0 kredili ders GNO'ya girmez
            continue
        total_points += GRADE_POINTS[g] * credits
        total_credits += credits
        counted += 1
        if g in CONDITIONAL_PASS:
            conditional.append(code)
    value = round(total_points / total_credits, 2) if total_credits else 0.0
    return Gpa(value, round(total_credits, 1), counted,
               sorted(no_credit), sorted(not_graded),
               sorted(unknown_grade & set(graded)),
               sorted(conditional), round(total_points, 4))


@dataclass(frozen=True)
class Threshold:
    key: str
    label: str
    minimum: float
    verified: bool
    note: str = ""
    # Hangi programa uygulanır: "cap" · "yandal" · "genel" (ikisi de).
    program: str = "genel"
    # Ne zaman bakılır: "basvuru" · "devam" · "mezuniyet" · "" (belirsiz).
    kind: str = ""
    # Madde 19/k gibi "bir defaya mahsus altına düşülebilir" toleransı.
    tolerance: int = 0
    source: str = ""

    def applies_to(self, program: str) -> bool:
        """`program` bu eşiğin kapsamında mı? 'genel' her şeye uyar."""
        return self.program in ("genel", "") or program in ("genel", "") \
            or self.program == program


def load_thresholds(path: Path | None = None,
                    program: str | None = None,
                    kind: str | None = None) -> list[Threshold]:
    """GNO eşikleri — `config/kurallar.toml` içindeki `[[gno_esigi]]`.

    ★ `dogrulandi = false` olan eşik arayüzde **doğrulanmamış** diye
    işaretleniyor. Mevzuattan teyit edilmemiş bir sayıyı kesinmiş gibi
    göstermek, bu projede kaçındığımız tam olarak bu hata.

    `program`/`kind` verilirse yalnız eşleşenler döner. Eşiğin kendi
    `program`ı yazılmamışsa "genel" sayılır ve elenmez — eski beyanlar
    böylece çalışmaya devam eder.
    """
    path = DEFAULT_PATH if path is None else path
    blocks = []
    if path.exists():
        blocks = _toml_oku(path).get("gno_esigi") or []
    out = []
    for b in blocks:
        try:
            minimum = float(b.get("min_gno"))
        except (TypeError, ValueError):
            continue
        try:
            tol = int(b.get("tolerans") or 0)
        except (TypeError, ValueError):
            tol = 0
        t = Threshold(
            key=str(b.get("anahtar") or b.get("ad") or "gno"),
            label=str(b.get("ad") or "GNO eşiği"),
            minimum=minimum,
            verified=bool(b.get("dogrulandi")),
            note=str(b.get("aciklama") or ""),
            program=str(b.get("program") or "genel"),
            kind=str(b.get("tur") or ""),
            tolerance=tol,
            source=str(b.get("kaynak") or ""),
        )
        if program is not None and not t.applies_to(program):
            continue
        if kind is not None and t.kind and t.kind != kind:
            continue
        out.append(t)
    return out


# ------------------------------------------------------ şartlı başarı (M.20/2-b)
@dataclass(frozen=True)
class ConditionalRule:
    """MADDE 20/2-b'nin "şartlı başarmış"ı ve MADDE 31/1'deki şartı.

    ★ İki soruyu ayrı tutuyor:
      * **Ders tamamlandı mı?** → evet, şartlı not geçer sayılır (`passes`).
      * **Mezun olunabilir mi?** → genel ortalama `graduation_min_gpa`
        düzeyine çıkmışsa.

    İkisini tek soruya indirmek iki yönde de hata üretirdi: dersi haksız yere
    kapatmak ya da mezuniyeti haksız yere açmak.
    """
    grades: tuple[str, ...] = CONDITIONAL_PASS
    passes: bool = True
    graduation_min_gpa: float | None = None
    verified: bool = False
    source: str = ""


def load_conditional(path: Path | None = None) -> ConditionalRule:
    path = DEFAULT_PATH if path is None else path
    block: Mapping = {}
    if path.exists():
        block = _toml_oku(path).get("sartli_basari") or {}
    grades = tuple(str(g).upper() for g in (block.get("notlar") or CONDITIONAL_PASS))
    try:
        min_gpa = float(block["mezuniyet_min_gno"])
    except (KeyError, TypeError, ValueError):
        min_gpa = None
    return ConditionalRule(
        grades=grades or CONDITIONAL_PASS,
        passes=bool(block.get("gecer", True)),
        graduation_min_gpa=min_gpa,
        verified=bool(block.get("dogrulandi")),
        source=str(block.get("kaynak") or ""),
    )


@dataclass(frozen=True)
class MaxDuration:
    """Azami öğrenim süresi — yarıyıl cinsinden (Faz 59)."""
    semesters: int
    verified: bool
    source: str = ""
    note: str = ""


def load_max_duration(path: Path | None = None) -> MaxDuration | None:
    """`[azami_sure]` — beyan edilmemişse None: süre UYDURULMUYOR.

    ⚠️ `dogrulandi = false` iken arayüz sayıyı ⚠ ile gösteriyor; eşiklerle
    (`load_thresholds`) aynı kural.
    """
    path = DEFAULT_PATH if path is None else path
    if not path.exists():
        return None
    block = _toml_oku(path).get("azami_sure") or {}
    try:
        n = int(block["yariyil"])
    except (KeyError, TypeError, ValueError):
        return None
    if n <= 0:
        return None
    return MaxDuration(n, bool(block.get("dogrulandi")), str(block.get("kaynak") or ""),
                       str(block.get("aciklama") or ""))


# ------------------------------------------------- dönem kredi yükü (MADDE 17)
# İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 17 (Değişik: RG 22/07/2022-31900)
#
# (1) ... birinci yarıyıl öğrencileri ve **ÇAP öğrencileri** ile son sınıf
#     öğrencileri hariç olmak üzere, gözetim listesinde bulunmayan öğrencilerin
#     kredi yükü **en az 13, en çok 22 kredi** olmak zorundadır.
#
# (2) a) Daha fazla kredi almak isteyen öğrencilerden; **25 kredi dahil** en az
#     **2.25** GNO, **25 kredinin üzerinde** en az **3.00** GNO aranır.
#
# İki fıkra AYRI şeyler söylüyor ve bunu karıştırmamak önemli:
#   * (1) bir BANT (13–22) ve ÇAP öğrencisi bu banttan MUAF.
#   * (2) bandın üstüne çıkmanın GNO şartı ve "her öğrenci" diyor — muafiyet yok.
# Yani ÇAP öğrencisinin alt sınırı yok ama üst sınırı GNO'suna bağlı.


@dataclass(frozen=True)
class LoadBand:
    """GNO'ya bağlı bir kredi tavanı basamağı."""
    label: str
    max_credits: float
    min_gpa: float


@dataclass
class LoadLimit:
    minimum: float          # 0 = alt sınır uygulanmıyor (muaf)
    maximum: float
    reasons: list[str] = field(default_factory=list)
    exempt_from_minimum: bool = False
    verified: bool = True
    source: str = ""
    next_band: LoadBand | None = None      # bir üst basamak ve şartı


def load_bands(path: Path | None = None) -> tuple[list[LoadBand], dict]:
    """`[[kredi_yuku]]` basamakları + `[kredi_yuku_bant]` alt/üst bandı."""
    path = DEFAULT_PATH if path is None else path
    raw = {}
    if path.exists():
        raw = _toml_oku(path)
    bands = []
    for b in raw.get("kredi_yuku") or []:
        try:
            bands.append(LoadBand(str(b.get("ad") or ""),
                                  float(b.get("max_kredi")),
                                  float(b.get("min_gno") or 0)))
        except (TypeError, ValueError):
            continue
    bands.sort(key=lambda b: b.max_credits)
    return bands, raw.get("kredi_yuku_bant") or {}


# ------------------------------------------------- gözetim listesi (MADDE 21)
@dataclass(frozen=True)
class Gozetim:
    esik: dict             # {sınıf: GNO eşiği}
    max_kredi: float
    verified: bool
    source: str


def load_gozetim(path: Path | None = None) -> Gozetim | None:
    """`[gozetim]` — beyan edilmemişse None (eşik uydurulmuyor)."""
    path = DEFAULT_PATH if path is None else path
    if not path.exists():
        return None
    b = _toml_oku(path).get("gozetim") or {}
    try:
        esik = {int(k): float(v) for k, v in (b.get("esik") or {}).items()}
    except (TypeError, ValueError):
        return None
    if not esik:
        return None
    return Gozetim(esik, float(b.get("max_kredi") or 0), bool(b.get("dogrulandi")),
                   str(b.get("kaynak") or ""))


def sinif(yariyil: int) -> int:
    """Beyan edilen yarıyıldan sınıf: 1–2 → 1, 3–4 → 2, 5–6 → 3, 7+ → 4.

    ⚠️ Yalnız YEDEK (Faz 258): yönetmelikte sınıf yarıyılla değil, planda
    tamamlanan krediyle tanımlı (`sinif_durumu`)."""
    return max(1, min(4, (int(yariyil or 0) + 1) // 2))


# ------------------------------------------------- sınıf (MADDE 15/1), Faz 258
def load_sinif(path: Path | None = None) -> tuple[list[float], bool, str]:
    """`[sinif]` — ([2., 3., 4. sınıfın kredi eşiği], doğrulandı, kaynak).
    Beyan edilmemişse boş liste."""
    path = DEFAULT_PATH if path is None else path
    b = (_toml_oku(path).get("sinif") or {}) if path.exists() else {}
    try:
        esik = [float(b["esik"][str(n)]) for n in (2, 3, 4)]
    except (KeyError, TypeError, ValueError):
        return [], False, ""
    return esik, bool(b.get("dogrulandi")), str(b.get("kaynak") or "")


def sinif_durumu(plan_kredisi: float | None, yariyil: int,
                 path: Path | None = None) -> dict | None:
    """★ Faz 258 — öğrencinin sınıfı, öğretim planından tamamladığı krediyle.

    `plan_kredisi` None = transkript girilmemiş. O zaman yalnız ilk iki
    yarıyıl için söylenebilir (30 krediyi tamamlamış olamaz); sonrası
    bilinmiyor ve None dönüyor — yarıyıldan tahmin edilmiyor."""
    esik, _, kaynak = load_sinif(path)
    if not esik:
        return None
    if plan_kredisi is None:
        if int(yariyil or 0) not in (1, 2):
            return None
        return {"no": 1, "kredi": None, "esik": esik, "sonraki": esik[0],
                "dayanak": "yariyil", "source": kaynak}
    no = 1 + sum(plan_kredisi + 1e-9 >= e for e in esik)
    return {"no": no, "kredi": round(plan_kredisi, 1), "esik": esik,
            "sonraki": esik[no - 1] if no < 4 else None,
            "dayanak": "kredi", "source": kaynak}


def gozetim_durumu(gpa_value: float, counted: float, yariyil: int,
                   path: Path | None = None, sinif_no: int | None = None) -> dict | None:
    """★ Faz 166 — akademik durum (MADDE 21). Not girilmemişse ya da
    yarıyıl bilinmiyorsa None: GNO 0.00 bir ölçüm değil.

    `sinif_no` verilirse (krediden bulunan sınıf, Faz 258) eşik ondan;
    verilmezse beyan edilen yarıyıldan."""
    g = load_gozetim(path)
    if g is None or not counted or not (yariyil or sinif_no):
        return None
    s = sinif_no or sinif(yariyil)
    esik = g.esik.get(s, max(g.esik.values()))
    sonraki = g.esik.get(s + 1)
    return {
        "sinif": s, "yariyil": int(yariyil or 0), "esik": esik, "gpa": round(gpa_value, 2),
        "gozetim": gpa_value + 1e-9 < esik,
        "pay": round(gpa_value - esik, 2),
        "sonrakiEsik": sonraki if sonraki is not None and sonraki != esik else None,
        "maxKredi": g.max_kredi, "verified": g.verified, "source": g.source,
        "dayanak": "kredi" if sinif_no else "yariyil",
    }


def load_limit(gpa_value: float, second_kind: str = "cap",
               first_term: bool = False, final_year: bool = False,
               path: Path | None = None, gozetim: bool = False,
               gozetim_max: float = 0, gno_var: bool = True) -> LoadLimit | None:
    """Yönetmeliğe göre bu dönem alabileceğin en az / en çok kredi.

    `gno_var=False` (Faz 261): harf notu yok. Sayı aynı (en düşük bant), gerekçe
    "GNO 0.00 → …" demiyor; ekran bunu bir dipnotla düzeltiyordu.

    `None` dönerse kural beyan edilmemiş demektir — arayüz hiçbir şey iddia
    etmez. Sessizce bir sayı uydurmaktan iyidir.
    """
    bands, band_cfg = load_bands(path)
    if not bands and not band_cfg:
        return None

    reasons: list[str] = []
    allowed = 0.0
    nxt: LoadBand | None = None
    for band in bands:
        if gpa_value + 1e-9 >= band.min_gpa:
            allowed = max(allowed, band.max_credits)
        elif nxt is None:
            nxt = band
    if bands and allowed:
        hit = max((b for b in bands if b.max_credits == allowed),
                  key=lambda b: b.min_gpa)
        reasons.append((f"GNO {gpa_value:.2f} → en fazla {allowed:g} kredi" if gno_var
                        else f"GNO bilinmediğinden en fazla {allowed:g} kredi")
                       + (f" ({hit.label})" if hit.label else ""))
    if nxt:
        reasons.append(f"{nxt.max_credits:g} krediye çıkmak için GNO ≥ "
                       f"{nxt.min_gpa:.2f} gerekmektedir")

    minimum = float(band_cfg.get("min_kredi") or 0)
    exempt = False
    exemptions = {str(x).lower() for x in (band_cfg.get("muaf") or [])}
    if second_kind == "cap" and "cap" in exemptions:
        exempt, why = True, "ÇAP öğrencisi"
    elif second_kind == "yandal" and "yandal" in exemptions:
        exempt, why = True, "yandal öğrencisi"
    elif first_term and "birinci_yariyil" in exemptions:
        exempt, why = True, "birinci yarıyıl"
    elif final_year and "son_sinif" in exemptions:
        exempt, why = True, "son sınıf"
    if exempt:
        reasons.append(f"alt sınır uygulanmaz ({why})")
        minimum = 0.0
    elif minimum:
        reasons.append(f"alt sınır {minimum:g} kredi")

    band_max = float(band_cfg.get("max_kredi") or 0)
    if band_max and not allowed:
        allowed = band_max
    # ★ Faz 166 — gözetim listesi (MADDE 21/2): en çok 18 kredi; MADDE 17/1
    # bandı "gözetim listesinde bulunmayan" öğrenciler için, alt sınır yok.
    if gozetim and gozetim_max:
        allowed = min(allowed or band_max, gozetim_max)
        nxt = None
        reasons[:] = [f"gözetim listesi → en fazla {gozetim_max:g} kredi (MADDE 21/2)"]
        minimum, exempt = 0.0, True
    return LoadLimit(minimum=minimum, maximum=allowed or band_max,
                     reasons=reasons, exempt_from_minimum=exempt,
                     verified=bool(band_cfg.get("dogrulandi")),
                     source=("İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 21/2"
                             if gozetim and gozetim_max else str(band_cfg.get("kaynak") or "")),
                     next_band=nxt)


# ------------------------------------------------------------------ kontrol
def check(course_code: str, credits_have: float,
          rules: list[CreditRule] | None = None,
          course_name: str = "",
          catalog_raw: str | None = None,
          catalog_rule: CatalogRule | None = None) -> CreditVerdict:
    """Bu ders, kazanılmış krediyle alınabilir mi?

    Birden fazla kural eşleşirse **en katısı** uygulanır.

    ⚠️ `course_name` isteğe bağlı ve VARSAYILAN BOŞ: ad verilmezse eski
    davranış aynen sürüyor. Ad kalıbı olan kurallar yalnız ad geldiğinde
    devreye giriyor — çağıranı zorunlu tutmak, adı olmayan yerlerde sessizce
    "kural yok" demeye çevirirdi.

    ★ `catalog_raw` (Faz 37) dersin `course.class_restriction` değeri. Aynı
    gerekçeyle isteğe bağlı: vermeyen çağıran eski davranışı görür. Verilirse
    katalogda İLAN EDİLMİŞ taban da yarışa girer ve en katısı kazanır —
    beyan edilmiş kural ile katalog çelişirse **daha katı olan** uygulanır,
    çünkü ikisinden birini seçmek elimizde olmayan bir bilgi gerektirir.
    """
    hits = [r for r in (rules if rules is not None else load_rules())
            if r.matches(course_code, course_name)]
    from_catalog = catalog_rule_for(catalog_raw, catalog_rule)
    if from_catalog is not None:
        hits = [*hits, from_catalog]
    if not hits:
        return CreditVerdict(True)
    strictest = max(hits, key=lambda r: r.min_credits)
    if credits_have + 1e-9 >= strictest.min_credits:
        return CreditVerdict(True, strictest, credits_have)
    return CreditVerdict(False, strictest, credits_have)


def describe(rules: list[CreditRule] | None = None) -> str:
    rules = rules if rules is not None else load_rules()
    if not rules:
        return "Kredi eşiği kuralı tanımlı değil."
    lines = ["KREDİ EŞİĞİ KURALLARI"]
    for r in rules:
        what = ", ".join([*r.courses, *r.patterns]) or "-"
        lines.append(f"  {r.name}: en az {r.min_credits:g} kredi  ({what})")
        if r.note:
            lines.append(f"    {r.note}")
    return "\n".join(lines)


# ------------------------------- ikinci anadaldan asgari yarıyıl kredisi
# ÇAP/Yandal Yönergesi:
#   "İkinci anadala 3. yarıyılda başlayan öğrenci her yarıyıl en az 6,
#    5. yarıyılda başlayan öğrenci ise her yarıyıl en az 9 kredilik ders
#    almak zorundadır. … talep etmesi halinde … ÇAP Koordinatörünün uygun
#    görüşü ve Fakülte Yönetim Kurulu Kararı ile … yarıya kadar
#    düşürülebilir."
#
# ★ MADDE 17'deki banttan BAŞKA bir kural. Karıştırmak tehlikeli:
#     MADDE 17/1 → TOPLAM yük bandı (13–22); ÇAP öğrencisi MUAF.
#     bu kural   → yalnız İKİNCİ ANADALDAN alınacak asgari kredi.
#   ÇAP öğrencisinin toplam alt sınırı yok ama ikinci anadal tarafında
#   TABANI var. "ÇAP muaf" diye bunu da atlamak, öğrenciyi ÇAP'tan ilişik
#   kesilmeye götürebilirdi.

@dataclass(frozen=True)
class FloorRelief:
    """Tabanı indirme hakkı — KENDİLİĞİNDEN uygulanmaz."""
    ratio: float                       # "yarıya kadar" → 0.5
    conditions: tuple[str, ...] = ()
    deadline: str = ""
    automatic: bool = False
    verified: bool = False
    source: str = ""

    def reduced(self, minimum: float) -> float:
        return round(minimum * self.ratio, 2)


@dataclass(frozen=True)
class SecondFloor:
    """Bu yarıyıl ikinci anadaldan alınması gereken asgari kredi."""
    minimum: float
    start_term: int
    verified: bool = False
    source: str = ""
    relief: FloorRelief | None = None

    def satisfied_by(self, credits: float) -> bool:
        return credits + 1e-9 >= self.minimum

    @property
    def relieved_minimum(self) -> float | None:
        """İndirim ONAYLANIRSA taban ne olurdu? Onaylanmış varsaymıyoruz."""
        return self.relief.reduced(self.minimum) if self.relief else None


def load_relief(path: Path | None = None) -> FloorRelief | None:
    path = DEFAULT_PATH if path is None else path
    if not path.exists():
        return None
    block = _toml_oku(path).get(
        "ikinci_anadal_taban_indirim") or {}
    try:
        ratio = float(block["oran"])
    except (KeyError, TypeError, ValueError):
        return None
    return FloorRelief(
        ratio=ratio,
        conditions=tuple(str(c) for c in (block.get("kosullar") or [])),
        deadline=str(block.get("son_tarih") or ""),
        # ⚠️ Varsayılan False. Yönerge "düşürülebilir" diyor, "düşürülür"
        # demiyor; şartı ve süresi var. Kendiliğinden uygulamak, alınmamış
        # bir kurul kararını alınmış saymak olurdu.
        automatic=bool(block.get("otomatik", False)),
        verified=bool(block.get("dogrulandi")),
        source=str(block.get("kaynak") or ""),
    )


def second_floor(start_term: int, path: Path | None = None) -> SecondFloor | None:
    """ÇAP'a `start_term`. yarıyılda başlayan öğrencinin yarıyıl tabanı.

    ★ `start_term` **başladığın** yarıyıl, bulunduğun değil. Beyan
    edilmemişse (0) `None` döner — motor hiçbir taban iddia etmez. Yanlış
    bir taban iki yönde de zarar: uydurulmuş bir kuralla "az aldın" demek,
    ya da gerçek tabanı atlayıp ilişik kesilmesine götürmek.

    Beyan edilen yarıyıl tam eşleşmiyorsa **en yakın küçük** basamak
    uygulanır (yönerge 3 ve 5'i sayıyor; 4. yarıyılda başlayan için 3'ün
    tabanı, 6'da başlayan için 5'inki). Yukarı yuvarlamak, yönergenin
    söylemediği bir yükümlülük yaratırdı.
    """
    path = DEFAULT_PATH if path is None else path
    if not path.exists() or not start_term:
        return None
    blocks = _toml_oku(path).get(
        "ikinci_anadal_taban") or []
    tiers: list[tuple[int, float, bool, str]] = []
    for b in blocks:
        try:
            tiers.append((int(b["baslangic_yariyili"]), float(b["min_kredi"]),
                          bool(b.get("dogrulandi")), str(b.get("kaynak") or "")))
        except (KeyError, TypeError, ValueError):
            continue
    if not tiers:
        return None
    tiers.sort()
    hit = None
    for term, minimum, verified, source in tiers:
        if start_term >= term:
            hit = (term, minimum, verified, source)
    if hit is None:
        # Beyan edilen en küçük basamağın altında başlamış — yönerge bu
        # durumu saymıyor, biz de uydurmuyoruz.
        return None
    term, minimum, verified, source = hit
    return SecondFloor(minimum=minimum, start_term=term, verified=verified,
                       source=source, relief=load_relief(path))


def ingilizce_kredi_durumu(con: sqlite3.Connection, plan_id: int | None,
                           program_code: str, grades: Mapping[str, str],
                           equivalences=None, path: Path | None = None) -> dict | None:
    """%30 veya %100 İngilizce programda İngilizce ('E') ders kredi oranı (Faz 177)."""
    if not plan_id:
        return None
    prow = con.execute(
        "SELECT program_code, plan_type FROM plan WHERE id=?", (plan_id,)
    ).fetchone()
    if prow is None:
        return None
    plan_prog = str(prow[0] or "").upper()
    plan_tip = str(prow[1] or "").lower()
    if plan_tip not in ("lisans", "cap"):
        return None
    prog = (program_code or plan_prog).strip().upper()
    if not prog:
        return None
    kip = "yuzde100" if prog.endswith("E") else "yuzde30"

    from . import rules as R

    path = DEFAULT_PATH if path is None else path
    min_oran = 0.30
    verified = True
    source = "İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 14/4 ve 31/1"
    turkce_onek: tuple[str, ...] = ("ATA", "TUR")
    if path.exists():
        blk = _toml_oku(path).get("ingilizce_kredi_orani") or {}
        try:
            min_oran = float(blk.get("yuzde30_min_oran", 0.30))
        except (TypeError, ValueError):
            min_oran = 0.30
        verified = bool(blk.get("dogrulandi", True))
        source = str(blk.get("kaynak") or source)
        onekler = blk.get("turkce_zorunlu_onekler")
        if isinstance(onekler, list):
            turkce_onek = tuple(str(o).strip().upper() for o in onekler if str(o).strip())

    def turkce_zorunlu(kod: str | None) -> bool:
        # ★ Faz 188 — MADDE 14/4 ve 31/1: %100 programında "Türkçe verilmesi
        # zorunlu dersler hariç" tamamı İngilizce. ATA/TUR bu oranın dışında;
        # yoksa %100 öğrencisi TUR 101/102 yüzünden hiç "tamam" olamıyordu.
        return kip == "yuzde100" and bool(kod) and \
            str(kod).strip().upper().split(" ")[0] in turkce_onek

    dil_harita = {str(r[0]): r[1] for r in con.execute("SELECT code, language FROM course")}
    havuz_sec = {}
    for sid, kod in con.execute(
            """SELECT po.slot_id, po.course_code FROM pool_option po
               JOIN plan_slot ps ON ps.id = po.slot_id WHERE ps.plan_id=?""",
            (plan_id,)):
        havuz_sec.setdefault(int(sid), []).append(str(kod))

    eqs = list(equivalences) if equivalences is not None else R.load_equivalences(con)
    slots = con.execute(
        """SELECT ps.id, ps.slot_kind, ps.course_code,
                  COALESCE(ps.credits, ps.credits_min, c.credits) AS kr,
                  c.language AS lang
           FROM plan_slot ps LEFT JOIN course c ON c.code = ps.course_code
           WHERE ps.plan_id=?""",
        (plan_id,),
    ).fetchall()

    havuz = R.havuz_yukleri(con, plan_id)      # Faz 257
    kredi_harita: dict[str, float] = {}
    yaklasik = False
    toplam_kredi = 0.0
    ing_tamam = 0.0
    ing_zorunlu_kalan = 0.0
    ing_secmeli_havuz = 0.0
    for sid, kind, code, kr_raw, lang in slots:
        kr = float(kr_raw or 0.0)
        sonuc = R.slot_satisfied(con, sid, grades, eqs)
        if kr <= 0 and int(sid) in havuz:
            # ★ Faz 257 — kredisi planda yazmayan seçmeli 0 sayılıyordu: oranın
            # paydası yalnız zorunlu derslerdi. Geçilen dersin kendi kredisi,
            # açık yuvada havuzun değeri (`rules.havuz_yukleri`).
            if not kredi_harita:
                kredi_harita = {str(r[0]): float(r[1] or 0) for r in con.execute(
                    "SELECT code, credits FROM course")}
            alinan = kredi_harita.get(sonuc.course or "", 0.0) if sonuc.satisfied else 0.0
            yuk = havuz[int(sid)]
            kr = alinan or float(yuk.kredi or 0.0)
            yaklasik |= not (alinan or yuk.kredi_kesin)
        if kr <= 0 or turkce_zorunlu(code):
            continue
        toplam_kredi += kr
        if sonuc.satisfied and sonuc.course:
            d_lang = dil_harita.get(sonuc.course, lang)
            if R.ingilizce_ders_mi(sonuc.course, d_lang):
                ing_tamam += kr
        elif kind == "REQUIRED" and code:
            if R.ingilizce_ders_mi(code, lang):
                ing_zorunlu_kalan += kr
        else:
            secenekler = havuz_sec.get(int(sid), [])
            if secenekler:
                ing_var = any(R.ingilizce_ders_mi(c, dil_harita.get(c)) for c in secenekler)
                hepsi_ing = all(R.ingilizce_ders_mi(c, dil_harita.get(c)) for c in secenekler)
                if hepsi_ing:
                    ing_zorunlu_kalan += kr
                elif ing_var:
                    ing_secmeli_havuz += kr

    if toplam_kredi <= 0:
        return None
    hedef_kredi = round(toplam_kredi * min_oran, 1) if kip == "yuzde30" else round(toplam_kredi, 1)
    garanti = round(ing_tamam + ing_zorunlu_kalan, 1)
    secmeli_gerekli = round(max(0.0, hedef_kredi - garanti), 1)
    oran = round(100.0 * ing_tamam / toplam_kredi, 1)
    return {
        "mode": kip,
        "minRatio": min_oran if kip == "yuzde30" else 1.0,
        "totalCredits": round(toplam_kredi, 1),
        "estimated": yaklasik,                    # Faz 257 — toplam ≈
        "englishDone": round(ing_tamam, 1),
        "currentRatio": oran,
        "targetCredits": hedef_kredi if kip == "yuzde30" else None,
        "guaranteedEnglish": garanti,
        "electiveEnglishPoolCredits": round(ing_secmeli_havuz, 1),
        "electiveEnglishNeeded": secmeli_gerekli if kip == "yuzde30" else 0.0,
        "ok": (ing_tamam + 1e-9 >= hedef_kredi) if kip == "yuzde30" else (ing_tamam + 1e-9 >= toplam_kredi),
        "verified": verified,
        "source": source,
    }


def staj_bitirme_ozeti(con: sqlite3.Connection, grades: Mapping[str, str],
                       plan_courses: Iterable[str], have_credits: float,
                       path: Path | None = None) -> dict:
    """Bitirme çalışması (4901/4902) kredi kapısı ve zorunlu staj özeti (Faz 177)."""
    path = DEFAULT_PATH if path is None else path
    toplam_gun = 45
    staj_min_kr = 30.0
    bitirme_min_kr = 95.0
    verified = False
    source = "Lisans Yönetmeliği MADDE 15/5, 31/1 (staj) ve 15/1-c, 18/1 (95 kredi = 4. sınıf; Tasarım Projesi 7./8. yarıyıl); iş günü fakülte staj esaslarında"
    note = ("Zorunlu staj iş günü sayısı fakülte ve bölüme göre değişir (yönetmelik "
            "fakülte esaslarına bırakır). 95 kredi dördüncü sınıf eşiğidir; bitirme "
            "dersinin kesin ön koşulu bölümün planındadır. Planlı yaz okulu ile tam "
            "zamanlı yaz stajı aynı yazda çakışabilir.")
    if path.exists():
        blk = _toml_oku(path).get("staj_ve_bitirme") or {}
        try:
            toplam_gun = int(blk.get("toplam_is_gunu", 45))
            staj_min_kr = float(blk.get("oneri_min_kredi", 30.0))
            bitirme_min_kr = float(blk.get("bitirme_min_kredi", 95.0))
        except (TypeError, ValueError):
            pass
        verified = bool(blk.get("dogrulandi", False))
        source = str(blk.get("kaynak") or source)
        note = str(blk.get("aciklama") or note)

    bitirme_rules = [r for r in load_rules(path) if r.min_credits >= 90]
    names = {r[0]: r[1] or "" for r in con.execute("SELECT code, name FROM course")}
    bitirme_all = sorted({
        c for c in plan_courses
        if any(r.matches(c, names.get(c, "")) for r in bitirme_rules)
    })
    bitirme_done = [c for c in bitirme_all if passed(grades.get(c))]
    return {
        "defaultDays": toplam_gun,
        "internshipMinCredits": staj_min_kr,
        "internshipEligibleNow": have_credits + 1e-9 >= staj_min_kr,
        "bitirmeMinCredits": bitirme_min_kr,
        "bitirmeReady": have_credits + 1e-9 >= bitirme_min_kr,
        "bitirmeMissing": round(max(0.0, bitirme_min_kr - have_credits), 1),
        "bitirmeCourses": bitirme_all[:8],
        "bitirmeDone": bitirme_done,
        "verified": verified,
        "source": source,
        "note": note,
    }

