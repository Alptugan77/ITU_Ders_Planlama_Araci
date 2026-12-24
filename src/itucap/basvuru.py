"""FAZ 12 — "Bu programa başvurabilir miyim?"

Yapılacaklar 1.3. Parçaların hepsi zaten vardı ve ayrı ayrı duruyordu:

* GNO ve kredi hesabı           (Faz 9)
* mevzuat eşikleri              (`config/kurallar.toml`, Faz 12'de doğrulandı)
* bütün programların planları    (Faz 10)
* bir plandaki ilerleme          (`rules.plan_progress`)

Eksik olan, bunları birleştirip tek cümle kurmaktı: *"şu programlara
başvurabilirsin, şunlarda şu kadar iş kalır."*

────────────────────────────────────────────────────────────────────────────
Bu modülün üç kuralı var; üçü de aynı sebeple: **bilinmeyeni bilinen gibi
göstermemek.**

1.  **Hesaplanamayan şart "sağlandı" sayılmaz.** Yönerge Madde 15 başvuru
    için "anadal başarı sıralamasında üst %20" şartı koyuyor. Sıralama
    verisi bizde YOK ve OBS'den de çekilmiyor. Bu şart `ok=None` ile
    "buradan bakılamaz" olarak döner — sessizce atlansaydı araç, öğrenciye
    karşılamadığı bir şartı karşılıyormuş gibi gösterebilirdi.

2.  **ÇAP planı yoksa ÇAP tahmini yapılmaz.** Bir programın *lisans* planı
    elimizde olabilir ama ÇAP planı olmayabilir (ÇAP planı lisansın küçük
    bir alt kümesidir — BLG'de 59.5'e karşı ~140 kredi). Lisans planından
    "ÇAP'ta şu kadar kalır" demek, sayıyı iki katından fazla şişirirdi.
    Böyle programlar `missing_plan=True` ile ayrı listelenir.

3.  **Zaten alınmış ders sayılır, ama muafiyet krediye sayılmaz.** Projede
    baştan beri geçerli olan ayrım; burada da `plan_progress` üzerinden
    aynı kural işliyor.
"""
from __future__ import annotations

import math
import re
import sqlite3
from dataclasses import dataclass, field

from .normalize import base_program_code, merge_language_variants, strip_accents
from . import policy as POL
from . import rules as R
from . import student as S

# Yönerge Madde 15/22 — başvuru penceresi. Kredi aralığı hangi yarıyıla
# başvurulabileceğini belirliyor.
#   30–59.99 kredi (2. sınıf)  → 3. yarıyıl
#   60–94.99 kredi (3. sınıf)  → 5. yarıyıl
# Üst sınır ÇAP için 94.99; yandalda yönerge yalnız alt sınır veriyor.
CAP_CREDIT_MIN = 30.0
CAP_CREDIT_MAX = 94.99
YANDAL_CREDIT_MIN = 30.0


@dataclass(frozen=True)
class Check:
    """Tek bir başvuru şartı.

    `ok` üç değerli: True (sağlanıyor) · False (sağlanmıyor) ·
    **None (buradan bakılamaz)**. Üçüncüsü olmasaydı, kontrol edemediğimiz
    şartı ya sağlanmış ya sağlanmamış saymak zorunda kalırdık; ikisi de
    yanlış cevap.
    """
    key: str
    label: str
    ok: bool | None
    detail: str = ""
    source: str = ""

    @property
    def blocking(self) -> bool:
        return self.ok is False


@dataclass(frozen=True)
class Option:
    """Başvurulabilecek bir program ve orada zaten sayılan dersler.

    ⚠️ Burada **kredi yok** ve bu bilinçli. 22.08.2026'da kullanıcı kalan
    kredinin yanlış çıktığını bildirdi; sebebi bulundu (bkz. `survey`):
    kullanıcının kendi ÇAP'ı için beyan ettiği denklikler bütün programların
    planlarına uygulanıyordu, "tamamlanan" şişiyordu. Denklik kapsamı
    düzeltildi ama kalan kredi hâlâ havuz slotlarının nasıl sayıldığına
    bağlı bir tahmin. Duramayacağımız bir sayıyı göstermiyoruz —
    `already` (kod eşleşmesi) sağlam, o kalıyor.
    """
    program_code: str
    program_name: str
    plan_id: int | None = None
    plan_title: str = ""
    plan_iteration: str = ""
    host: str = ""
    missing_plan: bool = False
    slots_total: int = 0
    already: list[str] = field(default_factory=list)

    @property
    def already_count(self) -> int:
        return len(self.already)


@dataclass(frozen=True)
class Survey:
    kind: str                      # 'cap' | 'yandal'
    checks: list[Check]
    options: list[Option]
    missing: list[Option]          # planı çekilmemiş programlar
    gpa: float = 0.0
    credits: float = 0.0
    anadal: str = ""
    # ★ Bu plan tipinden katalogda HİÇ plan var mı?
    #
    # 22.08.2026'da doğrulandı: OBS `PlanTipiKodu=yandal` isteğini kabul
    # ediyor ve "Akademik programa bağlı ders planı bulunmamaktadır" diyor.
    # 128 programın hiçbirinde yandal planı yok — uç çalışıyor, VERİ yok.
    #
    # Bu ayrım arayüz için kritik: "henüz çekilmedi" ile "yayınlanmamış"
    # farklı şeyler. Birincisinde kullanıcıya `make all-plans` demek doğru,
    # ikincisinde YANLIŞ — çalıştırsa da bir şey gelmeyecek, boşuna uğraşır.
    plan_type_available: bool = True
    # Başka anadalların ÇAP planı olduğu için elenen plan sayısı.
    # ★ Eleyen kural kendini göstermek zorunda — sessizce süzülen bir liste
    # "İTÜ'de bu kadar ÇAP varmış" diye yanlış bir izlenim bırakırdı.
    other_host: int = 0

    @property
    def eligible(self) -> bool:
        """Bilinen hiçbir şart düşmüyorsa True.

        ⚠️ "Başvurabilirsin" demek DEĞİL — `unknown` boş değilse bakılamayan
        şart var. Arayüz ikisini birlikte göstermek zorunda.
        """
        return not any(c.blocking for c in self.checks)

    @property
    def unknown(self) -> list[Check]:
        return [c for c in self.checks if c.ok is None]


def _checks(kind: str, gpa_value: float, credits: float,
            rules_path=None, has_data: bool = True,
            gpa_known: bool | None = None, donem: int = 0) -> list[Check]:
    """`has_data=False` → transkript girilmemiş: hiçbir şart DEĞERLENDİRİLMEZ.

    ★ 23.08.2026: transkript yokken GNO 0.00 çıkıyor ve bütün şartlar ✗
    işaretleniyordu — ekran "başvuramazsın" diyordu. Oysa bilinen bir şey yok.
    Veri yokluğunu başarısızlık gibi göstermek, bu araçtaki en pahalı hata
    türünün ta kendisi.
    """
    out: list[Check] = []
    yok = "Transkript girilmediğinden bu şart değerlendirilememektedir."
    # ★ Faz 68 — dersler girilmiş ama hiçbirinin notu yoksa GNO bilinmiyor;
    # kredi penceresi yine değerlendirilebilir (başarılan kredi biliniyor).
    gpa_known = has_data if gpa_known is None else (has_data and gpa_known)
    notsuz = ("Harf notu girilmiş ders bulunmadığından GNO bilinmemekte ve bu "
              "şart değerlendirilememektedir.")
    for t in POL.load_thresholds(path=rules_path, program=kind, kind="basvuru"):
        out.append(Check(
            key=t.key, label=t.label,
            ok=(gpa_value + 1e-9 >= t.minimum) if gpa_known else None,
            detail=(f"GNO {gpa_value:.2f} / gereken {t.minimum:.2f}" if gpa_known
                    else f"{yok if not has_data else notsuz} Gereken: {t.minimum:.2f}"),
            source=t.source or t.note,
        ))

    lo = CAP_CREDIT_MIN if kind == "cap" else YANDAL_CREDIT_MIN
    hi = CAP_CREDIT_MAX if kind == "cap" else None
    if not has_data:
        ok, detail = None, (yok + (f" Pencere: {lo:g}–{hi:g}" if hi
                                   else f" En az: {lo:g}"))
    elif hi is None:
        ok = credits + 1e-9 >= lo
        detail = f"{credits:g} kredi / en az {lo:g}"
    else:
        ok = lo - 1e-9 <= credits <= hi + 1e-9
        detail = f"{credits:g} kredi / pencere {lo:g}–{hi:g}"
    out.append(Check("kredi_penceresi", "Başvuru kredi penceresi", ok, detail,
                     "ÇAP/Yandal Yönergesi Madde 15 / 22"))

    # ★ Faz 260 — başvuru yarıyılı (Madde 15/a ve 22/b): en erken 3., en geç 5.
    # yarıyıl başında. 8. yarıyıldaki öğrenciye "yandal koşullarını
    # karşılıyorsunuz" deniyordu. 5. yarıyılda düzensiz öğrenci (bir yarıyıl
    # fazlası sayılıyor) hâlâ başvurabilir: orada karar öğrencide. 1. yarıyılda
    # başvuru daha açılmıyor; ne ✓ ne ✗. Transkript yokken de ✓ yok: tek bilinen
    # şart yarıyıl olunca ekran "şartlar sağlanıyor" derdi (Faz 84).
    if donem:
        kural = "başvuru en erken 3., en geç 5. yarıyıl başında yapılır"
        out.append(Check("yariyil", "Başvuru yarıyılı",
                         False if donem > 5 else None if donem in (1, 5) or not has_data else True,
                         f"{donem}. yarıyıldasınız; {kural}.",
                         "ÇAP/Yandal Yönergesi Madde 15 / 22"))

    # ★ Hesaplanamayan şart. Sıralama verisi ne bizde var ne OBS'den geliyor.
    if kind == "cap":
        out.append(Check(
            "siralama", "Anadal başarı sıralamasında üst %20", None,
            "Sıralama verisi bu araçta bulunmamaktadır; OBS'den veya bölümden öğrenilebilir.",
            "ÇAP/Yandal Yönergesi Madde 15"))
    else:
        out.append(Check(
            "onceki_dersler", "Başvurulan yarıyıla kadarki TÜM dersler başarılmış",
            None,
            "Hangi derslerin 'o yarıyıla kadar' sayıldığı kayıt yılına bağlıdır; "
            "transkriptte başarısız ders varsa danışmanınıza danışınız.",
            "ÇAP/Yandal Yönergesi Madde 22/a"))
    return out


def best_plan(rows, anadal: str = "") -> object | None:
    """Aynı programın birden çok iterasyonundan GEÇERLİ olanı seç.

    OBS aynı ÇAP çifti için yıl aralığı başına ayrı plan tutuyor:

        TUMMUH_BLG … 2013-2014 / Güz Dönemi Öncesi
        TUMMUH_BLG … 2013-2014 / Güz ile 2018-2019 / Güz Dönemleri Arası
        TUMMUH_BLG … 2018-2019 / Güz Dönemi Sonrası      ← yürürlükte olan

    `id` sırasına güvenmek yanlıştı: id'ler OBS'nin iç sayacı, kronolojik
    değil.

    ★ Faz 92: seçim `plans.en_guncel_satir` ile YAPILIYOR — program
    seçildiğinde kullanılan planı seçen işlevle aynı. Burada ayrı bir
    sıralama vardı ve bazı çiftlerde başka iterasyonu seçiyordu; pencere bir
    planın derslerini sayıp seçimde başkasını kullanıyordu.
    """
    from . import plans as P
    return P.en_guncel_satir(rows, anadal)


def host_matches(host: str | None, anadal: str, anadal_name: str = "") -> bool:
    """Bu ÇAP planı BU anadalın öğrencisine açık mı?

    ★ ÇAP planları (anadal, hedef) ÇİFTİNE göre tanımlı: `TUMMUH_BLG`,
    `INS_MAK`, `MIM_FK_END`… `host_program_code` çiftin ANADAL yanı.

    Kullanıcı 22.08.2026'da haklı olarak şunu söyledi: listede başka
    bölümlerin ÇAP planları görünüyordu. `INS_MAK` planı İnşaat
    öğrencisinin planı; Harita öğrencisi ona başvuramaz. Onu listelemek,
    var olmayan bir seçenek göstermekti.
    """
    host = (host or "").upper()
    if not host:
        return False                      # host bilinmiyorsa iddia etmiyoruz
    anadal = (anadal or "").upper()
    # ★ Faz 92: ÇAP planları dil eşinin TABAN koduyla tanımlı ("BLG_EHB");
    # BLGE öğrencisi için de geçerli (OBS listesi ikisini birlikte yazıyor).
    if host in (anadal, base_program_code(anadal)):
        return True
    if host in UMBRELLA:
        return UMBRELLA[host](anadal_name or "")
    return False


def _fold(text: str) -> str:
    """Türkçe-güvenli karşılaştırma anahtarı.

    ⚠️ `"Mühendisliği".upper()` Python'da **"MÜHENDISLIĞI"** verir — noktalı
    `i`, noktasız `I`'ya döner. "MÜHENDİSL" arayan bir kontrol bu yüzden
    hiçbir mühendislik programını tutmuyordu (ilk yazımda tam bu oldu).
    Aksanları düşürüp küçük harfe indirmek iki yönde de güvenli.
    """
    return strip_accents(text).lower()


# Programın kendisi olmayan "şemsiye" host kodları. Bir ÇAP planı bu kodla
# tanımlıysa tek bir bölümün değil, bir GRUBUN öğrencilerine açıktır.
# Gruba kimin girdiğini program ADINDAN çıkarıyoruz — kod listesini elle
# tutmak, yeni bölüm açıldığında sessizce yanlışa düşerdi.
UMBRELLA = {
    "TUMMUH": lambda name: "muhendis" in _fold(name),      # tüm mühendislik
    "MIM_FK": lambda name: "mimarl" in _fold(name) or "tasarim" in _fold(name),
}


def survey(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
           kind: str = "cap", exclude: set[str] | None = None,
           anadal: str = "", rules_path=None, donem: int = 0) -> Survey:
    """Başvurulabilecek programlar ve orada zaten sayılan dersler.

    `exclude` — zaten kayıtlı olunan programlar (anadal, mevcut ÇAP).
    `anadal`  — öğrencinin anadal kodu. Verilirse YALNIZ o anadala açık
                planlar listelenir (bkz. `host_matches`).

    ★ Denklik kapsamı: kullanıcının `denklikler.toml`'da beyan ettiği
    denklikler KENDİ ÇAP'ı için geçerlidir — Fakülte Yönetim Kurulu kararı
    o çifte özeldir. Onları her programın planına uygulamak "tamamlandı"
    sayısını şişiriyordu; başvurmadığın bir programda saydırılmamış bir
    dersi saydırılmış göstermek, aracın vermemesi gereken cevap. Burada
    yalnız **birebir ders kodu** eşleşmesi sayılıyor.
    """
    kind = kind if kind in ("cap", "yandal") else "cap"
    exclude = {c for c in (exclude or set()) if c}

    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    gpa = POL.gpa(con, graded, uncertain)
    have_credits = POL.earned_credits(con, graded)
    passed_codes = {c for c, g in graded.items() if R.passed(g)}
    # ★ Faz 92: İngilizce şubede geçilen ders Türkçe kodlu slotu da doldurur
    # (yalnız bu yön — bkz. rules.ingilizce_esi). Eş, planın ~1000 kodu için
    # değil, geçilmiş ~25 ders için bir kez soruluyor.
    esi_gecilen = {es: c for c in passed_codes
                   if c.endswith("E") and (es := R.dil_esi(con, c))}

    checks = _checks(kind, gpa.value, have_credits, rules_path,
                     has_data=bool(graded), gpa_known=bool(gpa.counted), donem=donem)

    # ★ Yandal programları LİSANS PROGRAMI DEĞİL: 'ECN_YD' (Economics Minor),
    # 'ECN' lisans programından ayrı bir şey ve `level='YD'` ile saklanıyor.
    # Tek seviyeye bakmak, yandal taramasında hiçbir program bulamamak
    # demekti — arayüz "yandal yok" diyordu, oysa vardı.
    seviye = "YD" if kind == "yandal" else "LS"
    from .plans import program_adlari
    names = program_adlari(con, seviye)          # Faz 151: dil eşinin adı da
    if not names and kind == "yandal":
        # Program tablosu henüz doldurulmamışsa planların kendisinden türet;
        # ad yoksa kod gösterilir — boş liste göstermekten iyi.
        names = {r[0]: (r[1] or r[0]) for r in con.execute(
            """SELECT p.program_code, COALESCE(pr.name, p.title)
               FROM plan p LEFT JOIN program pr ON pr.code = p.program_code
               WHERE p.plan_type='yandal' AND p.program_code IS NOT NULL""")}
    anadal = (anadal or "").upper()
    anadal_name = names.get(anadal, "")

    # ★★ Faz 92 — KENDİ BÖLÜMÜNÜN ÖBÜR DİLDEKİ PROGRAMI SEÇENEK DEĞİL.
    # Gerçek katalogda BLGE öğrencisine "BLG" ÇAP seçeneği çıkıyordu
    # ("TUMMUH_BLG" planının ev sahibi "Tüm Mühendislik" — BLGE dahil her
    # mühendislik anadalıyla eşleşiyor) ve "22 slottan 5'i sayılıyor" diye
    # cazip görünüyordu. Kendi bölümünde çift anadal yapılmaz. `exclude`
    # yalnız birebir kodu eliyordu; dil eşi (BLG/BLGE) geçiyordu.
    # ⚠️ Eş, son harften TAHMİN edilmiyor: iki kod da katalogda lisans
    # programı olmalı ve adları "(İngilizce)" dışında AYNI olmalı (ölçüldü:
    # katalogdaki 37 X/XE çiftinin 37'si aynı bölüm).
    ls_ad = {r[0]: r[1] for r in con.execute(
        "SELECT code, name FROM program WHERE level='LS'")}

    def _dilsiz(ad: str) -> str:
        return " ".join(re.sub(r"\((İngilizce|English)\)", " ", ad or "").split()).lower()

    def _dil_esi(a: str, b: str) -> bool:
        if not a or not b or a == b:
            return False
        if base_program_code(a) != base_program_code(b):
            return False
        na, nb = ls_ad.get(a), ls_ad.get(b)
        return bool(na and nb) and _dilsiz(na) == _dilsiz(nb)

    kendi = {k for k in (anadal, *exclude) if k}

    # Katalogda bu tipten hiç plan var mı? (host süzmesinden ÖNCE bakılıyor:
    # "sana açık plan yok" ile "bu tipte hiç plan yok" ayrı sorular.)
    plan_type_available = bool(con.execute(
        "SELECT 1 FROM plan WHERE plan_type=? LIMIT 1", (kind,)).fetchone())

    # ★★ Faz 92 — "SANA AÇIK Mİ" SORUSUNUN CEVABI OBS'DE YAZILI.
    # Tarama bunu plan KODUNDAN (`host_program_code`) tahmin ediyordu; program
    # seçilince kullanılan plan ise (`plans.ikinci_plan`) OBS'nin "İlişkili
    # Programlar" listesine bakıyordu. İkisi gerçek katalogda 1073 (anadal,
    # hedef) çiftinde ayrışıyordu. Örnek: BLG öğrencisine EHB için
    # "TUMMUH_EHB" gösteriliyordu — OBS o planın listesinde BLG'yi yazmıyor;
    # BLG'ninki "BLG_EHB". Pencere bir planın derslerini sayıyor, seçilince
    # başka bir plan kullanılıyordu. BLGE öğrencisi ise "BLG" ev sahipli 27
    # planın hiçbirini görmüyordu (kod BLGE ≠ BLG).
    # Artık: listesi olan planda liste KESİN; listesi çekilmemiş planda (eski
    # veri) koddan tahmin sürüyor.
    acik_planlar: set[int] = set()
    listeli: set[int] = set()
    if kind == "cap" and anadal:
        from . import plans as P
        acik_planlar, listeli = P.ev_sahibi_suzgeci(con, "cap", anadal)

    by_program: dict[str, list] = {}
    other_host = 0
    for row in con.execute(
            """SELECT id, program_code, title, iteration, host_program_code, source
               FROM plan WHERE plan_type=? AND program_code IS NOT NULL""",
            (kind,)):
        # ★ Host süzmesi yalnız ÇAP'ta anlamlı: ÇAP planı (anadal, hedef)
        # çiftine bağlı. Yandal programı herkese açık, bir çifte bağlı değil —
        # süzseydik hepsi elenirdi.
        if kind == "cap" and anadal:
            if row["id"] in listeli:
                uygun = row["id"] in acik_planlar
            else:
                uygun = host_matches(row["host_program_code"], anadal, anadal_name)
            if not uygun:
                other_host += 1
                continue
        by_program.setdefault(row["program_code"], []).append(row)

    plans = {code: best_plan(rows, anadal) for code, rows in by_program.items()}

    # ★ Faz 92 — PLANI OLAN AMA ADI KATALOGDA OLMAYAN PROGRAM DÜŞMÜYOR.
    # Liste `program` tablosundaki adlardan kuruluyordu; ECN, SEC, VBA ve
    # YZV'nin ÇAP planı var ama o tabloda satırı yok (bkz. server C3 notu).
    # Tarama bu yüzden örneğin BLG öğrencisine YZV'yi HİÇ göstermiyordu —
    # ayarlardaki ÇAP listesi ise gösteriyordu. Ad uydurulmuyor: boş kalıyor,
    # arayüz "adı katalogda yok" yazıyor.
    for code in plans:
        names.setdefault(code, "")

    # ★ Dil varyantı tekleştirme (kullanıcı isteği 23.08.2026): ÇAP/yandal
    # seçiminde BLG ile BLGE ayrımı YOK — plan bölüme tanımlı, dile değil.
    # İkisini ayrı satır göstermek, kullanıcıya olmayan bir seçim yaptırıyordu.
    # ⚠️ Yalnız ikisi de listede varsa; 'HTAE'nin 'HTA' diye bir eşi yok.
    goster = set(merge_language_variants(names))
    for kod in list(names):
        if kod not in goster and kod in plans and base_program_code(kod) not in plans:
            goster.add(kod)          # eşinin PLANI yoksa varyantı gizlemeyiz

    options: list[Option] = []
    missing: list[Option] = []
    for code, name in sorted(names.items()):
        if code in exclude or code not in goster or any(_dil_esi(code, k) for k in kendi):
            continue
        row = plans.get(code)
        if row is None:
            # ★ Lisans planından ÇAP tahmini YAPMIYORUZ — bkz. modül başlığı.
            missing.append(Option(code, name, missing_plan=True))
            continue
        # ★ Öbür dilin kodu da sayılır: İngilizce şubede alınmış ders,
        # Türkçe kodla yazılmış slotu doldurur (bkz. rules.plan_codes).
        slot_codes = R.plan_codes(con, row["id"])
        total = con.execute("SELECT COUNT(*) FROM plan_slot WHERE plan_id=?",
                            (row["id"],)).fetchone()[0]
        options.append(Option(
            program_code=code, program_name=name, plan_id=row["id"],
            plan_title=row["title"] or "",
            plan_iteration=row["iteration"] or "",
            host=row["host_program_code"] or "",
            slots_total=total,
            already=sorted({c for c in slot_codes if c in passed_codes}
                           | {esi_gecilen[c] for c in slot_codes if c in esi_gecilen}),
        ))

    # Zaten en çok dersi sayılan program önce — kalan işin tek sağlam ölçüsü.
    options.sort(key=lambda o: (-len(o.already), o.slots_total, o.program_code))
    missing.sort(key=lambda o: o.program_code)
    return Survey(kind=kind, checks=checks, options=options, missing=missing,
                  gpa=gpa.value, credits=have_credits, anadal=anadal,
                  other_host=other_host,
                  plan_type_available=plan_type_available)


# ★★ Faz 191 — "BU DÖNEM PROGRAMINA UYAN" DERSLER (liste 09.12.2026, madde 3).
# Başvuru penceresi programları sayılan derse (Faz 12) ve tahmini bitişe
# (Faz 59) göre sıralıyordu. Eksik soru: "bu programın derslerinden bu dönem
# kaç tanesini, şimdiki haftalık programımı bozmadan alabilirdim?" Bu,
# programın ÖĞRENCİYE uyup uymadığının en somut ölçüsü: ders saatleri sabit,
# önşart ve şube bilgisi katalogda.
#
# Kurallar:
# * Yalnız planın DERS slotları (havuz/seçmeli slotu değil: havuzun hangi
#   dersi sayılacağı programdan programa değişiyor, bkz. `Option`).
# * Slot zaten geçilmişse (dil eşi dahil) sayılmaz; haftalık programda zaten
#   olan ders de (`bu`) sayılmaz.
# * "Açık" = bu dönem katalogda şubesi var (ek sınav şubesi hariç, Faz 111).
# * "Uyan" = açık + önşartı sağlanıyor + en az bir şubesi verilen dolu
#   saatlerle (`dolu`: programdaki dersler ve meşgul bloklar) çakışmıyor.
#   Saati olmayan (çevrimiçi/ilansız) şube çakışmaz sayılıyor ama ayrıca
#   sayılıyor (`saatsiz`), çünkü sonradan saat alabilir.
# * Önşartı çözülemeyen ders "uyan" sayılmıyor (`onsartBilinmiyor`); bilinmeyeni
#   sağlanmış saymıyoruz.
def bu_donem_uyumu(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
                   plan_ids: list[int], dolu: list[dict] | None = None,
                   bu: list[str] | None = None) -> dict:
    from . import recommend as REC
    from .rules import Status

    graded = S.graded(ucon, student_id)
    passed = {c for c, g in graded.items() if R.passed(g)}
    passed |= {es for c in list(passed) if (es := R.dil_esi(con, c))}
    bu_set = {str(c).upper() for c in (bu or []) if c}
    bloklar = []
    for d in dolu or []:
        try:
            bloklar.append((int(d["day"]), int(d["start"]), int(d["end"])))
        except (KeyError, TypeError, ValueError):
            continue

    # Tek sorgu (statik sitede Pyodide'da da hızlı): şube başına buluşmalar.
    sube_bul: dict[str, list[tuple[int, int, int]]] = {}
    sube_ders: dict[str, str] = {}
    for crn, kod, yontem, g, b, e in con.execute(
            """SELECT l.crn, l.course_code, l.teaching_method,
                      m.day_of_week, m.start_min, m.end_min
                 FROM lesson l LEFT JOIN lesson_meeting m ON m.crn = l.crn"""):
        if REC.sinav_turu(yontem):
            continue
        sube_ders[crn] = (kod or "").upper()
        ms = sube_bul.setdefault(crn, [])
        if g is not None and b is not None and e is not None:
            ms.append((int(g), int(b), int(e)))
    subeler: dict[str, list[list[tuple[int, int, int]]]] = {}
    for crn, kod in sube_ders.items():
        subeler.setdefault(kod, []).append(sube_bul[crn])

    def cakisir(ms):
        return any(g == bg and b < be and bb < e for g, b, e in ms for bg, bb, be in bloklar)

    onsart: dict[str, object] = {}

    def onsart_ok(kod: str):
        if kod not in onsart:
            onsart[kod] = R.can_take(con, kod, graded).status
        return onsart[kod]

    out: dict[str, dict] = {}
    for pid in [int(p) for p in plan_ids if p][:80]:
        acik = uyan = saatsiz = engelli = bilinmiyor = 0
        ornek: list[str] = []
        for kod, alt in con.execute(
                """SELECT course_code, alt_course_codes FROM plan_slot
                   WHERE plan_id=? AND course_code IS NOT NULL""", (pid,)):
            kodlar = [k for k in [kod, *(alt or "").split(",")] if k]
            kodlar += [es for k in list(kodlar) if (es := R.ingilizce_esi(con, k))]
            kodlar = list(dict.fromkeys(k.upper() for k in kodlar))
            if any(k in passed or k in bu_set for k in kodlar):
                continue
            acilan = [k for k in kodlar if subeler.get(k)]
            if not acilan:
                continue
            acik += 1
            durum = [onsart_ok(k) for k in acilan]
            if Status.OK not in durum:
                if Status.UNKNOWN in durum:
                    bilinmiyor += 1
                else:
                    engelli += 1
                continue
            uygun = [k for k, st in zip(acilan, durum, strict=True) if st == Status.OK]
            sube = [ms for k in uygun for ms in subeler[k] if not cakisir(ms)]
            if not sube:
                continue
            uyan += 1
            if all(not ms for ms in sube):
                saatsiz += 1
            if len(ornek) < 5:
                ornek.append(uygun[0])
        out[str(pid)] = {"acik": acik, "uyan": uyan, "saatsiz": saatsiz,
                         "onsartEngelli": engelli, "onsartBilinmiyor": bilinmiyor,
                         "ornek": ornek}
    return out


def to_json(s: Survey, limit: int = 60) -> dict:
    """Arayüzün beklediği biçim. ⚠️ Kredi alanı YOK — bkz. `Option`."""
    return {
        "kind": s.kind,
        "gpa": s.gpa,
        "credits": s.credits,
        "anadal": s.anadal,
        "eligible": s.eligible,
        "checks": [{"key": c.key, "label": c.label, "ok": c.ok,
                    "detail": c.detail, "source": c.source} for c in s.checks],
        "unknownCount": len(s.unknown),
        "options": [{
            "code": o.program_code, "name": o.program_name,
            "planId": o.plan_id, "planTitle": o.plan_title,
            "iteration": o.plan_iteration, "host": o.host,
            "slotsTotal": o.slots_total,
            "already": o.already[:12], "alreadyCount": o.already_count,
        } for o in s.options[:limit]],
        "optionCount": len(s.options),
        "otherHost": s.other_host,
        "planTypeAvailable": s.plan_type_available,
        "missing": [{"code": o.program_code, "name": o.program_name}
                    for o in s.missing],
        "missingCount": len(s.missing),
    }


def describe(s: Survey) -> str:
    """Komut satırı çıktısı."""
    label = "ÇAP" if s.kind == "cap" else "YANDAL"
    who = f" · anadal {s.anadal}" if s.anadal else ""
    out = [f"{label} BAŞVURUSU — GNO {s.gpa:.2f} · {s.credits:g} kredi{who}", ""]
    for c in s.checks:
        mark = "—" if c.ok is None else ("✅" if c.ok else "❌")
        out.append(f"  {mark} {c.label}")
        if c.detail:
            out.append(f"       {c.detail}")
    out.append("")
    if not s.eligible:
        out.append("  Bilinen şartlardan en az biri sağlanmıyor.")
    elif s.unknown:
        out.append(f"  Bakılabilen şartlar tamam; {len(s.unknown)} şart "
                   f"bu araçtan doğrulanamıyor.")
    else:
        out.append("  Bakılabilen tüm şartlar sağlanıyor.")
    out.append("")

    if s.options:
        out.append(f"SANA AÇIK {label} PROGRAMLARI ({len(s.options)})")
        out.append(f"  {'KOD':<8} {'DERS':>5} {'SAYILAN':>8}  AD")
        for o in s.options[:20]:
            out.append(f"  {o.program_code:<8} {o.slots_total:>5} "
                       f"{o.already_count:>8}  {o.program_name[:44]}")
        out.append("")
        out.append("  'SAYILAN' = bu planda birebir kodu tutan, geçtiğin ders.")
        out.append("  ⚠️ Kalan KREDİ yazmıyoruz: havuz slotlarının nasıl sayıldığı")
        out.append("     programdan programa değişiyor, duramayacağımız bir sayı olurdu.")
    if s.other_host:
        out.append("")
        out.append(f"  ({s.other_host} plan başka anadalların ÇAP'ı olduğu için "
                   f"listelenmedi.)")
    if not s.plan_type_available:
        out.append("")
        out.append(f"⚠️  Katalogda HİÇ {label.lower()} planı yok.")
        out.append("   OBS bu plan tipini tanıyor ama plan yayınlamıyor")
        out.append("   ('Akademik programa bağlı ders planı bulunmamaktadır').")
        out.append("   `make all-plans` bunu DEĞİŞTİRMEZ — çekilecek veri yok.")
        out.append("   Yandal düşünüyorsan bölümünden plan iste.")
    elif s.missing:
        out.append("")
        out.append(f"PLANI ÇEKİLMEMİŞ ({len(s.missing)} program) — "
                   f"`make all-plans` bunları doldurur.")
        out.append("  " + ", ".join(o.program_code for o in s.missing[:25])
                   + (" …" if len(s.missing) > 25 else ""))
    return "\n".join(out)


def yatay_survey(con: sqlite3.Connection, ucon: sqlite3.Connection, student_id: int,
                 exclude: set[str] | None = None, anadal: str = "",
                 donem: int = 0, current_term_credits: float = 18.0,
                 rules_path=None) -> dict:
    """Kurum içi yatay geçiş başvuru ve ders saydırma simülatörü (Faz 177)."""
    graded = S.graded(ucon, student_id)
    uncertain = S.uncertain_grades(ucon, student_id)
    gpa = POL.gpa(con, graded, uncertain)
    have_credits = POL.earned_credits(con, graded)
    has_data = bool(graded)
    gpa_known = bool(has_data and gpa.counted)

    path = POL.DEFAULT_PATH if rules_path is None else rules_path
    min_gno = 2.50
    min_kredi = 30.0
    max_kredi = 94.99
    verified = False
    source = "Lisans Yönetmeliği MADDE 12; YÖK Yatay Geçiş Yönetmeliği (RG 24/4/2010-27561) ve İTÜ Senato esasları"
    if path.exists():
        raw_cfg = POL._toml_oku(path)
        yg = raw_cfg.get("yatay_gecis") or {}
        if yg:
            try:
                min_gno = float(yg.get("min_gno", min_gno))
                min_kredi = float(yg.get("min_kredi", min_kredi))
                max_kredi = float(yg.get("max_kredi", max_kredi))
            except (TypeError, ValueError):
                pass
            verified = bool(yg.get("dogrulandi", False))
            source = str(yg.get("kaynak") or source)
        else:
            ts = POL.load_thresholds(path=path, program="yatay", kind="basvuru")
            if ts:
                min_gno = ts[0].minimum
                verified = ts[0].verified
                source = ts[0].source or source

    yok_msg = "Transkript girilmediğinden bu şart değerlendirilememektedir."
    notsuz = ("Harf notu girilmiş ders bulunmadığından GNO bilinmemekte ve bu "
              "şart değerlendirilememektedir.")
    checks: list[Check] = [
        Check(
            key="yatay_gno",
            label="Kurum içi yatay geçiş asgari GNO",
            ok=(gpa.value + 1e-9 >= min_gno) if gpa_known else None,
            detail=(
                f"GNO {gpa.value:.2f} / yol gösterici alt sınır {min_gno:.2f}"
                + ("" if verified else " (bölüme göre değişebilir)")
                if gpa_known
                else f"{yok_msg if not has_data else notsuz} Alt sınır: {min_gno:.2f}"
            ),
            source=source,
        ),
        Check(
            key="kredi_penceresi",
            label="Başvuru kredi aralığı",
            ok=(min_kredi - 1e-9 <= have_credits <= max_kredi + 1e-9) if has_data else None,
            detail=(f"{have_credits:g} kredi / aralık {min_kredi:g}–{max_kredi:g}"
                    if has_data else f"{yok_msg} Aralık: {min_kredi:g}–{max_kredi:g}"),
            source=source,
        ),
        Check(
            key="osym_taban",
            label="ÖSYM / YKS merkezi yerleştirme puanı ve kontenjan şartı",
            ok=None,
            detail="Kurum içi yatay geçişte yerleşilen yılki ÖSYM taban puanı ve bölüm kontenjanı aranır; bu araçtan doğrulanamaz.",
            source=source,
        ),
        Check(
            key="dil_yeterlilik",
            label="İngilizce yeterlilik şartı (%30 / %100 İngilizce programlar)",
            ok=None,
            detail="Hedef programın İngilizce hazırlık/yeterlilik şartı ÖİDB tarafından ayrıca denetlenir.",
            source=source,
        ),
    ]

    targets = []
    if gpa_known and current_term_credits > 0:
        for t in (2.50, 3.00, 3.25):
            needed = round(
                (t * (gpa.credits + current_term_credits) - gpa.points) / current_term_credits, 2
            )
            targets.append({
                "targetGpa": t,
                "neededTermGpa": needed,
                "alreadyMet": needed <= 0.0,
                "reachable": needed <= 4.0,
            })

    official_eq = R.load_equivalences(con, include_cap=False, ucon=None)
    gecilen = {c: g for c, g in graded.items() if R.passed(g)}
    expanded, _ = R.expand_with_equivalences(gecilen, official_eq)
    passed_codes = {c for c, g in expanded.items() if R.passed(g)}
    passed_codes |= {
        es for c in list(passed_codes)
        if c.endswith("E") and (es := R.dil_esi(con, c))
    }

    from .plans import program_adlari
    names = program_adlari(con, "LS")
    anadal = (anadal or "").upper()
    by_prog: dict[str, list] = {}
    for row in con.execute(
            """SELECT id, program_code, title, iteration, host_program_code, source
               FROM plan WHERE plan_type='lisans' AND program_code IS NOT NULL"""):
        pcode = str(row["program_code"] or "").upper()
        if not pcode or pcode == anadal:
            continue
        by_prog.setdefault(pcode, []).append(row)

    options: list[dict] = []
    course_credits = {
        str(r[0]): float(r[1] or 0.0)
        for r in con.execute("SELECT code, credits FROM course WHERE credits IS NOT NULL")
    }
    for code, rows in sorted(by_prog.items()):
        best = best_plan(rows, code)
        if best is None:
            continue
        pid = best["id"]
        slot_rows = con.execute(
            """SELECT ps.id, ps.slot_kind, ps.course_code, ps.alt_course_codes,
                      COALESCE(ps.credits, ps.credits_min, c.credits) AS kr
               FROM plan_slot ps LEFT JOIN course c ON c.code = ps.course_code
               WHERE ps.plan_id=?""",
            (pid,),
        ).fetchall()
        already: list[str] = []
        matched_credits = 0.0
        for srow in slot_rows:
            if srow["slot_kind"] == "REQUIRED":
                for sc in R.slot_codes(srow, con):
                    if sc in passed_codes:
                        already.append(srow["course_code"] or sc)
                        matched_credits += float(srow["kr"] or course_credits.get(sc, 0.0) or 0.0)
                        break
            else:
                # ★ Faz 256 — kendi notlarıyla: genişletilmiş sözlükte dersin
                # iki yazımı iki ders gibi iki yuva doldururdu.
                res = R.slot_satisfied(con, srow["id"], gecilen, official_eq)
                if res.satisfied and res.course:
                    already.append(res.course)
                    matched_credits += float(srow["kr"] or course_credits.get(res.course, 0.0) or 0.0)
        slots_total = len(slot_rows)
        rem_slots = max(0, slots_total - len(already))
        est_terms = math.ceil(rem_slots / 6) if rem_slots > 0 else 0
        options.append({
            "code": code,
            "name": names.get(code, ""),
            "planId": pid,
            "planTitle": best["title"] or "",
            "iteration": best["iteration"] or "",
            "slotsTotal": slots_total,
            "already": sorted(set(already))[:16],
            "alreadyCount": len(already),
            "transferredCredits": round(matched_credits, 1),
            "estimatedTermsLeft": est_terms,
        })

    options.sort(key=lambda o: (-o["alreadyCount"], -o["transferredCredits"], o["code"]))
    return {
        "kind": "yatay",
        "gpa": gpa.value,
        "gpaCredits": round(gpa.credits, 1),
        "gpaPoints": round(gpa.points, 2),
        "credits": have_credits,
        "anadal": anadal,
        "donem": donem,
        "eligible": not any(c.blocking for c in checks),
        "checks": [
            {"key": c.key, "label": c.label, "ok": c.ok, "detail": c.detail, "source": c.source}
            for c in checks
        ],
        "unknownCount": sum(1 for c in checks if c.ok is None),
        "targetTermGpa": targets,
        "options": options[:80],
        "optionCount": len(options),
    }

