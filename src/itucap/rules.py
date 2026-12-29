"""FAZ 2 — Kural motoru: alınabilirlik, denklik grafı, slot karşılanması.

İki soruya cevap verir:

    alinabilir(ders)          -> Verdict(OK | ENGELLI | BILINMIYOR, eksikler)
    karsilanir_mi(slot)       -> Fulfilment(karşılandı mı, hangi dersle, hangi denklikle)

Tasarım ilkesi: **belirsizliği gizleme.** Önşart metni çözülemediyse motor
"önşartı yok" demez, `BILINMIYOR` döner ve arayüz kullanıcıyı danışmanına
yönlendirir. Sessizce yanlış cevap vermek, cevap verememekten kötüdür.
"""
from __future__ import annotations

import re
import sqlite3
from collections import Counter
from dataclasses import dataclass, field
from enum import Enum
from typing import Iterable, Mapping, NamedTuple

from .prereq import GRADE_POINTS, PASSING_MIN, Node, parse
from . import istek as IST


class Status(str, Enum):
    OK = "OK"                    # önşartlar sağlanıyor
    BLOCKED = "ENGELLI"          # eksik önşart var
    UNKNOWN = "BILINMIYOR"       # önşart verisi çözülemedi -> danışmana sor


@dataclass
class Verdict:
    status: Status
    missing: list[tuple[str, str]] = field(default_factory=list)   # (ders, min not)
    note: str | None = None

    def __bool__(self) -> bool:
        return self.status is Status.OK


def prereq_view(grades: Mapping[str, str]) -> dict[str, str]:
    """Önşart değerlendirmesi için notlara muafiyetleri ekler.

    ⚠️ Bu görünüm SADECE önşart kontrolünde kullanılır. Muaf sayılan bir ders
    GEÇİLMİŞ değildir — plan slotunu doldurmaz, AKTS'ye sayılmaz. İkisini
    karıştırmak ilerlemeyi olduğundan iyi gösterirdi.
    """
    from .declared import code_migration_groups, waiver_grades

    view = dict(waiver_grades())
    view.update(grades)          # gerçek notlar muafiyeti EZER
    # ★★ Faz 104 — beyan edilmiş KOD GÖÇÜ: yeni kodu geçen, eski kodu isteyen
    # önşartı karşılar (ve tersi). BLGE 2024-25 planıyla okuyan öğrenci
    # BBF 203E'yi geçiyordu ama BBF 301E/302E'nin önşartı "BLG 252E" diyordu:
    # 5. dönemin iki ana dersi engelli, program yarı boş kalıyordu. Yalnız
    # önşart görünümünde — plan slotu doldurmaz (muafiyetlerle aynı ilke).
    # İkisi de varsa İYİ olanı: eski kodla FF, yeni kodla BB alan öğrenci.
    # Faz 105: beyanlar zincir kurabildiği için GRUP olarak (bkz.
    # `declared.code_migration_groups`).
    for grup in set(code_migration_groups().values()):
        notlar = [view[k] for k in grup if k in view]
        if notlar:
            iyi = max(notlar, key=lambda g: GRADE_POINTS.get(str(g).upper(), -1.0))
            for k in grup:
                view[k] = iyi
    return view


def passed(grade: str | None) -> bool:
    return grade is not None and GRADE_POINTS.get(str(grade).upper(), -1.0) >= PASSING_MIN


# --------------------------------------------------------------- denklik grafı
@dataclass(frozen=True)
class Equivalence:
    id: int
    target: str
    sources: tuple[tuple[str, str], ...]     # ((ders, min_not), ...) — HEPSİ gerekli
    confidence: str
    applies_to_cap: bool
    note: str | None = None


# ★ Kullanıcı DB'sinden gelen denkliklerin id'leri bu kadar ötelenir.
# İki ayrı dosyada ikisi de 1'den başlıyor; ötelemezsek `via_equivalence`
# yanlış denkliğe işaret ederdi — "bu ders şu denklikle sayıldı" derken
# BAŞKA bir denkliği göstermek, sessizce yanlış cevap vermenin ta kendisi.
BEYAN_ID_OFSET = 1_000_000_000


def _denklik_oku(con: sqlite3.Connection, include_cap: bool,
                 ofset: int = 0, yalniz_beyan: bool = False,
                 beyan_haric: bool = False) -> list[Equivalence]:
    out: list[Equivalence] = []
    # ★ Faz 110 — TEK sorgu. Denklik başına ayrı kaynak sorgusu 3183 resmî
    # denklikte çağrı başına ~40 ms tutuyordu; gerçek BLGE kurulumunda 14
    # çağrı = 0.59 sn (kurulumun %20'si). Sıra eskisiyle aynı: denklik id'si,
    # içinde kaynak kodu (eski sorgu birincil anahtar dizinini kullanıyordu).
    try:
        rows = list(con.execute(
            """SELECT e.id, e.target_course, e.confidence, e.applies_to_cap, e.note_raw,
                      s.course_code, s.min_grade
                 FROM equivalence e JOIN equivalence_source s ON s.equivalence_id = e.id
                ORDER BY e.id, s.course_code"""))
    except sqlite3.Error:
        # Tablo yoksa (eski kullanıcı DB'si) denklik yok demektir — çökmüyoruz.
        return out
    kaynaklar: dict[int, list] = {}
    satir: dict[int, tuple] = {}
    for row in rows:
        if include_cap and not row[3]:
            continue
        beyan = row[2] == "user_declared"
        if yalniz_beyan and not beyan:
            continue
        if beyan_haric and beyan:
            continue
        satir.setdefault(row[0], row)
        kaynaklar.setdefault(row[0], []).append((row[5], row[6] or "DD"))
    for eid, row in satir.items():
        out.append(Equivalence(eid + ofset, row[1], tuple(kaynaklar[eid]),
                               row[2], bool(row[3]), row[4]))
    return out


def load_equivalences(con: sqlite3.Connection, include_cap: bool = True,
                      ucon: sqlite3.Connection | None = None) -> list[Equivalence]:
    """Resmî denklikler katalogdan, BEYAN denklikleri kullanıcı DB'sinden.

    ★★ Faz 28 (inceleme B5). Beyanlar `reference.sqlite3`'e yazılıyordu ve
    `declared.py` "bunlar kişisel veri değil" diyordu; oysa
    `tools/gizlilik_denetimi.py` yayınlanan katalogda `user_declared`
    görürse HATA veriyordu. Aynı soruya iki kaynak farklı cevap veriyordu —
    ve denetim haklıydı: "şu dersim şunun yerine saysın" beyanı, hangi
    dersleri aldığını ve neye başvurduğunu ele veriyor.

    ⚠️ Referans DB'deki `user_declared` satırları HER DURUMDA yok sayılıyor
    — göç etmemiş eski dosyalarda kalıntı olabilirler ve oradan okumak,
    yayınlanan siteye kişisel beyan sızdırmanın yolu olurdu. Kayıp yok:
    beyanların asıl kaynağı `config/denklikler.toml` ve `declared.apply`
    açılışta onu kullanıcı DB'sine yeniden uyguluyor.

    ⚠️ `ucon` verilmezse beyanlar OKUNMAZ. Yayınlanan site için DOĞRU
    davranış (orada kişisel dosya zaten yok).
    """
    # ★ Faz 128 — istek boyunca bir kez (bir sayfa durumunda 12 okuma, ~0,17 sn).
    # Çağırana KOPYA dönüyor: listeyi değiştiren çağıran öbürlerini bozmasın.
    # Yazma uçları istek bağlamının DIŞINDA çalışıyor (bkz. `istek`), yeni
    # beyan bir sonraki durumda okunuyor.
    from . import istek as IST

    def oku():
        out = _denklik_oku(con, include_cap, beyan_haric=True)
        if ucon is not None:
            out += _denklik_oku(ucon, include_cap, ofset=BEYAN_ID_OFSET,
                                yalniz_beyan=True)
        return out
    return list(IST.bellek(("denklikler", id(con), include_cap,
                            id(ucon) if ucon is not None else None), oku))


_KOD_PARCA = re.compile(r"^([A-ZÇĞİÖŞÜ]{2,4} \d{3,4})(E?)([A-Z]*)$")


def ingilizce_kod(code: str) -> str:
    """Kodun İngilizce yazımı: 'BLG 252' → 'BLG 252E', 'FIZ 101L' → 'FIZ 101EL'
    (dil eki laboratuvar ekinden ÖNCE — katalogda FIZ 101EL). Zaten E'liyse
    ya da biçim tanınmıyorsa kodun kendisi."""
    m = _KOD_PARCA.match(code or "")
    if not m:
        return code
    kok, _e, ek = m.groups()
    return f"{kok}E{ek}"


def _dil_yazimlari(eq: Equivalence) -> list[tuple[str, tuple[tuple[str, str], ...]]]:
    """Denkliğin uygulanacağı (hedef, kaynaklar) yazımları.

    ★★ Faz 110 — resmî sayfa (OBS DersPlanDenklikleri) kodları DİLDEN
    BAĞIMSIZ, taban biçimde yazıyor ("BBF 203 ≡ BLG 252"; 3183 kaynağın
    hiçbiri E'li değil). Motor birebir eşleştirdiği için İngilizce programdaki
    öğrencide (BBF 203E, BLG 252E) HİÇBİR resmî denklik tetiklenmiyordu —
    katalogdaki hedeflerin 1117'si yalnız E'li kodla var.
    Kural: DİL KORUNUR. Kaynaklar İngilizce yazımlarıyla sağlanırsa hedefin
    İngilizce yazımı kazanılır; Türkçe ise Türkçesi. Türkçe ders İngilizce
    anadal yuvasını doldurmaz (Faz 92 ilkesi: dil serbestliği yalnız
    ÇAP/yandal slotunda, `slot_codes`). Karışık dilli çok kaynaklı denklik
    tetiklenmez (ihtiyatlı).
    Kullanıcı BEYANLARI kodu tam yazıldığı gibi — beyan kendi dilini seçiyor."""
    yazim = [(eq.target, eq.sources)]
    if eq.confidence == "official":
        en = (ingilizce_kod(eq.target),
              tuple((ingilizce_kod(c), g) for c, g in eq.sources))
        if en != yazim[0]:
            yazim.append(en)
    return yazim


# ★★ Faz 110 — HIZ. 3183 resmî denklik iki dilde 6366 yazım; `slot_satisfied`
# her plan yuvası için genişletme istiyor (gerçek BLGE profilinde bir kurulumda
# 1724 çağrı) ve her çağrı bütün listeyi tur tur tarıyordu: kurulum 5.9 sn →
# 28.6 sn. İki önlem, SONUÇ AYNI:
#   * yazımlar ve "kaynak kod → yazımlar" dizini liste başına BİR kez kurulur
#     (liste nesnesine göre; önbellek listeyi TUTAR, kimlik yeniden
#     kullanılamaz — uzunluk ve uçlar da denetlenir: yerinde eklenen liste
#     yeniden kurulur);
#   * aynı not seti + aynı yazım kümesi için sonuç önbellekte (kopya döner).
#     Sonuç, üretildiği yazım listesinin KENDİSİYLE saklanır ve kimliği
#     denetlenir; eskimiş bir kurulumun sonucu dönemez.
_YAZIM_ONBELLEK: list = []          # [(liste, (uzunluk, ilk, son), yazımlar, dizin)]
# ★ Faz 128 — kimlik tutmazsa İÇERİĞE göre (aynı denklikler, başka liste
# nesnesi: istek içinde kopyalanan liste dizini baştan kurduruyordu).
_YAZIM_ICERIK: dict = {}            # tuple(denklikler) → (yazımlar, dizin)
_GENIS_ONBELLEK: dict = {}          # anahtar → (yazımlar, notlar, via)


def _yazim_dizini(eqs: list) -> tuple[list, dict]:
    imza = (len(eqs), eqs[0] if eqs else None, eqs[-1] if eqs else None)
    for i, (liste, im, yazimlar, dizin) in enumerate(_YAZIM_ONBELLEK):
        if liste is eqs:
            if im[0] == imza[0] and im[1] is imza[1] and im[2] is imza[2]:
                return yazimlar, dizin
            del _YAZIM_ONBELLEK[i]      # liste yerinde değişmiş: yeniden kur
            break
    icerik = tuple(eqs)
    hazir = _YAZIM_ICERIK.get(icerik)
    if hazir is not None:
        if len(_YAZIM_ONBELLEK) >= 8:
            _YAZIM_ONBELLEK.pop(0)
        _YAZIM_ONBELLEK.append((eqs, imza, *hazir))
        return hazir
    yazimlar = [(eq.id, hedef, kaynaklar)
                for eq in eqs for hedef, kaynaklar in _dil_yazimlari(eq)]
    dizin: dict[str, list[int]] = {}
    for n, (_id, _h, kaynaklar) in enumerate(yazimlar):
        for kod, _g in kaynaklar:
            dizin.setdefault(kod, []).append(n)
    if len(_YAZIM_ONBELLEK) >= 8:
        _YAZIM_ONBELLEK.pop(0)
        _GENIS_ONBELLEK.clear()
    _YAZIM_ONBELLEK.append((eqs, imza, yazimlar, dizin))
    if len(_YAZIM_ICERIK) >= 8:
        _YAZIM_ICERIK.clear()
    _YAZIM_ICERIK[icerik] = (yazimlar, dizin)
    return yazimlar, dizin


def expand_with_equivalences(
    grades: Mapping[str, str],
    equivalences: Iterable[Equivalence],
    max_rounds: int = 10,
) -> tuple[dict[str, str], dict[str, int]]:
    """Denklikleri TRANSİTİF olarak uygular.

    {A,B} -> C ve {C} -> D varsa, A+B alan öğrenci D'yi de almış sayılır.
    Sabit noktaya kadar döner (en fazla max_rounds, döngüye karşı emniyet).
    Resmî denklikler iki dilde de (bkz. `_dil_yazimlari`).

    Her turda yalnız bir önceki turda kazanılan (ya da notu yükselen) kodlara
    dokunan yazımlar denenir.

    ★★ Faz 110 — NOT: öğrencinin ulaşabildiği EN İYİ not. Bir yazım, kaynaklarının
    en düşük notunu verir; hedefe birden çok yoldan varılıyorsa (ya da hedefi
    kendisi almış ama denk dersten daha iyi geçmişse — FF alıp denğini BB ile
    geçen) iyisi kalır. Eşitlikte ham not. Monoton bir sabit nokta: sonuç
    listenin SIRASINDAN bağımsız (eski "ilk bulunan" kuralında 300 rastgele
    transkriptin 5'inde not sıraya göre değişiyordu). Kod göçü görünümünün
    (`prereq_view`, Faz 104) kuralıyla aynı. Genişletilmiş notlar yalnız
    önşart/slot/harita için; not ORTALAMASI ham notlardan (`policy.gpa`).

    Dönüş: (genişletilmiş notlar, ders -> hangi denklik id'siyle kazanıldı)
    """
    result, via, _kaynak = _genislet(grades, equivalences, max_rounds)
    return dict(result), dict(via)


def _genislet(grades: Mapping[str, str], equivalences: Iterable[Equivalence],
              max_rounds: int = 10) -> tuple[dict, dict, dict]:
    """`expand_with_equivalences`ın gövdesi + `{hedef: kaynak kodlar}` (Faz 256).

    ⚠️ Dönen sözlükler önbellekteki nesneler: çağıran değiştirmemeli."""
    eqs = equivalences if isinstance(equivalences, list) else list(equivalences)
    if not eqs:
        return dict(grades), {}, {}
    yazimlar, dizin = _yazim_dizini(eqs)
    anahtar = (id(yazimlar), max_rounds,
               frozenset((k, str(v)) for k, v in grades.items()))
    hazir = _GENIS_ONBELLEK.get(anahtar)
    if hazir is not None and hazir[0] is yazimlar:
        return hazir[1], hazir[2], hazir[3]

    result = dict(grades)
    via: dict[str, int] = {}
    kaynak: dict[str, tuple[str, ...]] = {}
    yeni = set(result)
    for _ in range(max_rounds):
        adaylar = sorted({n for kod in yeni for n in dizin.get(kod, ())})
        yeni = set()
        for n in adaylar:
            eq_id, target, sources = yazimlar[n]
            got = []
            for code, min_grade in sources:
                have = result.get(code)
                need = GRADE_POINTS.get(min_grade.upper(), PASSING_MIN)
                if have is None or GRADE_POINTS.get(str(have).upper(), -1.0) < need:
                    got = None
                    break
                got.append(str(have).upper())
            if not got:
                continue
            # denklikle kazanılan derse, kaynakların EN DÜŞÜK notunu ver
            aday = min(got, key=lambda g: GRADE_POINTS.get(g, 0.0))
            eski = result.get(target)
            if eski is not None and (GRADE_POINTS.get(aday, -1.0)
                                     <= GRADE_POINTS.get(str(eski).upper(), -1.0)):
                continue
            result[target] = aday
            via[target] = eq_id
            kaynak[target] = tuple(kod for kod, _g in sources)
            yeni.add(target)
        if not yeni:
            break
    if len(_GENIS_ONBELLEK) > 4096:
        _GENIS_ONBELLEK.clear()
    _GENIS_ONBELLEK[anahtar] = (yazimlar, result, via, kaynak)
    return result, via, kaynak


# ------------------------------------------------------------- alınabilirlik
def can_take(con: sqlite3.Connection, course_code: str,
             grades: Mapping[str, str]) -> Verdict:
    """Bu ders, elimizdeki notlarla alınabilir mi?"""
    row = con.execute(
        "SELECT reason FROM prereq_unparsed WHERE course_code=?", (course_code,)).fetchone()
    if row:
        return Verdict(Status.UNKNOWN, note=f"önşart verisi çözülemedi: {row[0]}")

    raw = con.execute("SELECT prereq_raw FROM course WHERE code=?", (course_code,)).fetchone()
    if raw is None:
        return Verdict(Status.UNKNOWN, note="ders course tablosunda yok")
    tree = parse(raw[0]).tree
    if tree is None:
        return Verdict(Status.OK)                    # önşartı yok
    grades = prereq_view(grades)
    if tree.satisfied(grades):
        return Verdict(Status.OK)
    missing = [(n.course, n.min_grade) for n in tree.missing(grades)]
    return Verdict(Status.BLOCKED, missing=missing)


def can_take_tree(tree: Node | None, grades: Mapping[str, str]) -> Verdict:
    """Ağaç zaten belleğe alınmışsa DB'ye gitmeyen sürüm (öneri motoru için)."""
    if tree is None:
        return Verdict(Status.OK)
    if tree.satisfied(grades):
        return Verdict(Status.OK)
    return Verdict(Status.BLOCKED,
                   missing=[(n.course, n.min_grade) for n in tree.missing(grades)])


# ------------------------------------------------------------ slot karşılanma
def dil_esi(con: sqlite3.Connection | None, code: str | None) -> str | None:
    """Dersin öbür dildeki kodu ('EHB 222' ↔ 'EHB 222E') — yalnız katalogda
    GERÇEKTEN varsa ve kredisi aynıysa.

    ★★ Faz 92. `alt_course_codes` eşi yalnız İKİ KOD AYNI PLANDA yazılıysa
    taşıyor. OBS'nin ÇAP planları çoğunlukla Türkçe kod yazıyor ("BLG_EHB":
    EHB 222); BLGE öğrencisi aynı dersi anadalında İngilizce almış (EHB 222E).
    Ders geçilmişti ama ÇAP paneli 0/16 diyor, "EHB 222 — bu dönem şube
    açılmamıştır" diye engel gösteriyor, ÇAP ortalamasına almıyordu. BLG
    öğrencisinin geçtiği EHB 222 ise iki planı da dolduruyordu — aynı ders,
    dile göre farklı sonuç.
    ⚠️ Eş körlemesine türetilmiyor: katalogda olmalı; iki kredi de biliniyor
    ve farklıysa aynı ders olduğundan emin değiliz (obs_plan'daki kuralla
    aynı; ölçüm: 2809 çiftin 2807'sinde kredi ve AKTS birebir aynı).
    ⚠️ Yalnız ÇAP/yandal planlarında kullanılıyor (bkz. `dil_serbest`).
    """
    code = (code or "").strip()
    if con is None or not code:
        return None
    # Bir istekte aynı kod defalarca soruluyor (her slot denetimi) — istek
    # önbelleği (Faz 91).
    return IST.bellek(("dil_esi", id(con), code), lambda: _dil_esi(con, code))


def takma_adlar(con: sqlite3.Connection | None, code: str,
                equivalences=None) -> frozenset[str]:
    """Önşart metinlerinde bu dersin YERİNE GEÇEN kodlar (kendisi dahil).

    ★★ Faz 116. "Açtıkları" sayımı önşart metnindeki kodu birebir arıyordu.
    Plan dersi yeni koduyla (BBF 203E), önşartlar eski koduyla (BLG 252E)
    yazılıyor: BLGE planında BBF 202E/204E/301E "0 dersin önşartı", BBF 203E
    "1" görünüyordu — öneri puanı ve "bunu almazsan kapalı kalan dersler"
    listesi bu yeni kodlu dersleri küçümsüyordu. Dahil edilenler, önşart
    denetiminin zaten kabul ettikleri: dil eşi (`dil_esi`), beyan edilmiş kod
    göçü (`prereq_view`), resmî/beyan denklikle karşılanan kodlar
    (`expand_with_equivalences`)."""
    code = (code or "").strip()
    if not code:
        return frozenset()
    from .declared import code_migration_groups
    goc = code_migration_groups()
    adlar = {code}
    es = dil_esi(con, code)
    if es:
        adlar.add(es)
    for k in list(adlar):
        adlar |= set(goc.get(k, ()))
    if equivalences:
        for k in list(adlar):
            adlar |= set(expand_with_equivalences({k: "AA"}, equivalences)[0])
    return frozenset(adlar)


def acilan_hedefler(unlock_map: Mapping[str, Iterable[str]], adlar: Iterable[str]) -> set[str]:
    """`adlar`dan herhangi birini önşartında anan dersler (adların kendisi hariç)."""
    adlar = set(adlar)
    return {h for a in adlar for h in unlock_map.get(a, ())} - adlar


def ingilizce_esi(con: sqlite3.Connection | None, code: str | None) -> str | None:
    """Türkçe kodun İngilizce eşi ('EHB 222' → 'EHB 222E'); İngilizce kodda None.

    ★ YÖN ÖNEMLİ. İngilizce şubede alınan ders Türkçe kodlu slotu doldurur —
    araç bunu zaten kabul ediyordu (bkz. obs_plan'ın TR/E birleştirmesi,
    öneri motorunun "iki dilin şubesi" notu). TERSİ belirsiz: Türkçe ders
    İngilizce dersin yerine geçmeyebilir (Faz 10, HTA/HTAE ilkesi) — orada
    `discover` "dil eki farklı" diye DÜŞÜK güvenli öneri yapıyor, karar
    kullanıcının. Slot eşleştirmesi bu yüzden yalnız bu yönü kullanıyor.
    """
    code = (code or "").strip()
    # Faz 320 — laboratuvarda dil eki sonda değil ("KIM 104EL"): yalnız son harfe
    # bakınca İngilizce lab "Türkçe kod" sayılıyor, yuvasını Türkçe lab kapatıyordu.
    m = _KOD_PARCA.match(code)
    if not code or code.endswith("E") or (m and m.group(2)):
        return None
    return dil_esi(con, code)


def ingilizce_ders_mi(code: str | None, language: str | None = None) -> bool:
    """Ders İngilizce mi? Dil sütunu öncelikli; yoksa kodun dil ekine ('E'/'EL') bakar."""
    # ★ "İ".casefold() → "i̇" (i + birleşik nokta): önce Türkçe büyük İ'yi indir.
    dil = (language or "").strip().replace("İ", "i").casefold()
    if dil:
        if "ingilizce" in dil or "english" in dil:
            return True
        if "türkçe" in dil or "turkce" in dil or "turkish" in dil:
            return False
    m = _KOD_PARCA.match((code or "").strip().upper())
    return bool(m and m.group(2) == "E")


def _dil_esi(con: sqlite3.Connection, code: str) -> str | None:
    # ★ Faz 113 — laboratuvar eki dil ekinden SONRA: 'FIZ 101L' ↔ 'FIZ 101EL'.
    # Eskiden 'FIZ 101LE' aranıyordu (yok): lab dersinin eşi hiç bulunmuyordu,
    # yol haritası "FIZ 101L veya FIZ 101EL" önşartında Türkçe kodu dış ders
    # sayıp geçilmiş varsayıyordu (BLG 4901E kartı: "önşart varsayıldı:
    # FIZ 101L, FIZ 102L" — öğrenci FIZ 101EL'i geçmişti).
    m = _KOD_PARCA.match(code)
    if m and m.group(3):
        kok, e, ek = m.groups()
        es = f"{kok}{ek}" if e else f"{kok}E{ek}"
    else:
        es = code[:-1] if code.endswith("E") else code + "E"
    kredi = dict(con.execute("SELECT code, credits FROM course WHERE code IN (?, ?)",
                             (code, es)).fetchall())
    if es not in kredi:
        return None
    a, b = kredi.get(code), kredi[es]
    if a is not None and b is not None and abs(float(a) - float(b)) > 0.01:
        return None
    return es


def dil_serbest(plan_type: str | None) -> bool:
    """Bu plan türünde dersin öbür dildeki kodu da sayılır mı?

    ★ ÇAP/yandal planı BÖLÜME tanımlı, dile değil (bkz.
    normalize.base_program_code): OBS aynı "BLG_EHB" planını BLG'ye de BLGE'ye
    de veriyor. Anadal (lisans) planında ise dil programın kendi kuralı —
    İngilizce programın zorunlu dersini Türkçe şubenin karşılayıp
    karşılamadığını araç bilemez. Bilmediğini "tamamlandı" diye göstermek,
    öğrenciye saymayan bir dersi atlatmak olurdu; orada planın kendi yazdığı
    eşler (`alt_course_codes`) ve bölümün KENDİSİNE açtığı İngilizce şubeler
    sayılıyor (Faz 320, `yuva_esi`).
    """
    return (plan_type or "") in ("cap", "yandal")


def _ing_subeler(con: sqlite3.Connection) -> dict[str, list[tuple[str, str | None]]]:
    """İngilizce kod → şubeleri: (crn, dönem); dönemi None olan bu dönemin şubesi."""
    out: dict[str, list[tuple[str, str | None]]] = {}
    for sorgu in ("SELECT course_code, crn, NULL FROM lesson",
                  "SELECT course_code, crn, term FROM ref_lesson"):
        try:
            for kod, crn, donem in con.execute(sorgu):
                if kod and "E" in kod.split()[-1]:                 # 'BLG 223E', 'FIZ 101EL'
                    out.setdefault(kod, []).append((crn, donem))
        except sqlite3.OperationalError:          # eski katalogda arşiv tablosu yok
            continue
    return out


def _programa_acildi(con: sqlite3.Connection, code: str, program: str) -> bool:
    """`code`un bu dönem ya da arşivde TAM BU programa açılmış şubesi var mı?

    ⚠️ Hız: izin tablolarının ikisi de 60 bin satırı aşıyor ve tek dizinleri
    CRN'le başlıyor. "Programa açılan bütün dersler" sorgusu 8 ms; yatay geçiş
    listesi 122 programı, denklik önerileri her seçmeli dersi sorduğundan bir
    tıklama 1 saniyeden 30 saniyeye çıkmıştı. CRN'den sormak dizinden okuyor."""
    subeler = IST.bellek(("ing_subeler", id(con)), lambda: _ing_subeler(con))
    for crn, donem in subeler.get(code, ()):
        tablo, kosul = (("lesson_allowed_program", "") if donem is None
                        else ("ref_allowed_program", " AND term=?"))
        try:
            if con.execute(f"SELECT 1 FROM {tablo} WHERE crn=? AND program_code IN (?, ?){kosul} "
                           "LIMIT 1", (crn, program, f"{program}_LS",
                                       *((donem,) if donem else ()))).fetchone():
                return True
        except sqlite3.OperationalError:
            continue
    return False


def yuva_esi(con: sqlite3.Connection, plan_id: int | None, code: str | None) -> str | None:
    """★★ Faz 320 — bu planda Türkçe kodun yerine sayılan İNGİLİZCE eş (yoksa None).

    ÇAP/yandal: katalogdaki eş (Faz 92). ANADAL: eşin şubesi TAM OLARAK bu
    programa açılmışsa. Türkçe Bilgisayar Mühendisliği'nin planı "BLG 223"
    yazıyor, ama açılan ve "alabilecek programlar" listesinde BLG yazan tek
    şube BLG 223E: dersi bölüm öğrencisine böyle veriyor. Araç yalnız koda
    bakınca "bu dönem şube açılmamıştır" diyor, BLG 223E'yi geçen öğrenciye
    dersi boş gösteriyordu (ölçüm: 40 Türkçe programda 115 plan dersi).
    ⚠️ Kanıt şube listesidir, ad benzerliği değil. Şubesi yalnız İngilizce
    programa (BLGE) açık olan eş sayılmıyor; ters yön (İngilizce plan dersi,
    Türkçe şube) hiç sayılmıyor."""
    es = ingilizce_esi(con, code)
    if es is None or plan_id is None:
        return None
    plan = IST.bellek(("plan_tur", id(con), plan_id), lambda: con.execute(
        "SELECT plan_type, program_code FROM plan WHERE id=?", (plan_id,)).fetchone())
    if plan is None:
        return None
    if dil_serbest(plan[0]):
        return es
    acik = IST.bellek(("programa_acildi", id(con), es, plan[1]),
                      lambda: _programa_acildi(con, es, plan[1] or ""))
    return es if acik else None


def yuva_kodlari(con: sqlite3.Connection, plan_id: int | None, row) -> list[str]:
    """Zorunlu yuvayı dolduran bütün kodlar: planın yazdıkları + `yuva_esi`."""
    out = slot_codes(row)
    for code in list(out):
        es = yuva_esi(con, plan_id, code)
        if es and es not in out:
            out.append(es)
    return out


def slot_codes(row, con: sqlite3.Connection | None = None) -> list[str]:
    """Bir REQUIRED slotun plandaki kodları: ana kod + öbür dildeki karşılığı.

    `row` içinde `course_code` ve `alt_course_codes` bulunmalı. Eski taramalarda
    `alt_course_codes` yok/NULL — o zaman tek elemanlı liste döner, davranış
    değişmez.

    `con` verilirse Türkçe kodun katalogdaki İngilizce eşi de eklenir (bkz.
    `ingilizce_esi` — yalnız bu yön). Çağıran yalnız ÇAP/yandal slotu için
    veriyor (bkz. `dil_serbest`); planı bilen çağıran `yuva_kodlari` kullanmalı.
    """
    try:
        main = row["course_code"]
        alt = row["alt_course_codes"]
    except (IndexError, KeyError, TypeError):
        main, alt = (row[1] if len(row) > 1 else None), None
    out = [c for c in [main] if c]
    for code in filter(None, (alt or "").split(",")):
        if code not in out:
            out.append(code)
    if con is not None:
        for code in list(out):
            es = ingilizce_esi(con, code)
            if es and es not in out:
                out.append(es)
    return out


def plan_codes(con: sqlite3.Connection, *plan_ids: int | None,
               pools: bool = False, esler: bool = False) -> set[str]:
    """Planlardaki bütün ders kodları — ÖBÜR DİLİN kodu dahil.

    Tek yerde topladık çünkü aynı sorgu üç yerde ayrı ayrı yazılıydı ve
    `alt_course_codes` eklenince üçünü birden düzeltmek gerekti. Biri unutulsaydı
    (ör. ÇAP ortalaması) İngilizce şubede alınan ders sessizce hesap dışı kalırdı.

    `esler=True`: Türkçe kodların KATALOGDAKİ İngilizce eşi de (bkz.
    `ingilizce_esi`) —
    "bu ders bu planda sayılır mı" soranlar için (ÇAP ortalaması, başvuru
    taraması). Varsayılan kapalı: "planındaki dersler" listesini gezip her
    birine ayrı uyarı yazan yerler (katalog tabanı) eşi ikinci bir ders sanır.
    """
    ids = [p for p in plan_ids if p]
    if not ids:
        return set()
    marks = ",".join("?" * len(ids))
    out: set[str] = set()
    for row in con.execute(
            f"""SELECT course_code, alt_course_codes FROM plan_slot
                WHERE plan_id IN ({marks}) AND course_code IS NOT NULL""", ids):
        out.add(row[0])
        out |= {c for c in (row[1] or "").split(",") if c}
    if esler:
        out |= {es for es in (ingilizce_esi(con, c) for c in list(out)) if es}
    if pools:
        out |= {r[0] for r in con.execute(
            f"""SELECT po.course_code FROM pool_option po JOIN plan_slot ps
                ON ps.id = po.slot_id WHERE ps.plan_id IN ({marks})""", ids)}
    return out


@dataclass
class Fulfilment:
    satisfied: bool
    course: str | None = None            # slotu dolduran ders
    via_equivalence: int | None = None   # doğrudan ise None
    candidates: list[str] = field(default_factory=list)   # havuzda uygun olanlar


class Yuvalar(dict):
    """{yuva id: Fulfilment}; `fazla`: seçmeli havuzda olup yuvası kalmadığı
    için bu planda sayılmayan geçilmiş dersler."""
    fazla: tuple[str, ...] = ()


def slot_satisfied(con: sqlite3.Connection, slot_id: int, grades: Mapping[str, str],
                   equivalences: Iterable[Equivalence] | None = None) -> Fulfilment:
    """Bir plan slotu geçilen derslerle karşılanıyor mu?

    `grades` öğrencinin KENDİ notları olmalı (denklikle genişletilmemiş): bir
    dersin iki yazımı iki ders gibi sayılmasın (Faz 256, `plan_yuvalari`)."""
    slot = con.execute("SELECT plan_id FROM plan_slot WHERE id=?", (slot_id,)).fetchone()
    if slot is None:
        return Fulfilment(False)
    return plan_yuvalari(con, slot[0], grades, equivalences)[slot_id]


def plan_yuvalari(con: sqlite3.Connection, plan_id: int | None, grades: Mapping[str, str],
                  equivalences: Iterable[Equivalence] | None = None) -> Yuvalar:
    """Planın BÜTÜN yuvaları: hangi geçilen ders hangi yuvayı dolduruyor.

    ★★ Faz 256 — BİR DERS BİR YUVA DOLDURUR. Eskiden her yuva tek başına
    soruluyordu ("seçeneklerinden biri geçildi mi?"). Seçmeli havuzlar
    örtüşüyor: 127 lisans planının 112'sinde aynı ders birden çok yuvada
    seçenek (EHB'de 7 yuvada). Bir MT seçmelisini geçen EHB öğrencisinin
    bütün MT yuvaları "tamam" görünüyor, ilerleme olduğundan yüksek çıkıyor,
    son iki yarıyılın seçmelileri ne aday listesine ne yol haritasına
    giriyordu. Kayıt önerisinde aynı kural Faz 81'den beri vardı
    (`recommend.yuva_ata`); geçilen derslerde yoktu.

    Kural:
      * Zorunlu yuva eskisi gibi: kodu (ya da eşi/denkliği) geçildiyse dolu.
        Onu dolduran ders seçmeli yuvaya ayrıca sayılmaz.
      * Seçmeli yuvalar en çok yuvayı dolduran eşleştirmeyle (Kuhn), ERKEN
        yarıyıldan başlanarak doluyor: hangi yuvanın açık kalacağı belirsizse
        açık kalan, sıradaki (ileri) yarıyılın yuvası.
      * Dersin kimliği öğrencinin aldığı ders: denklikle ya da öbür dil
        koduyla birkaç koda sayılan tek ders, tek ders.
    ⚠️ Yalnız plan İÇİNDE. ÇAP ve anadal ayrı planlar; ortak ders ikisinde de
    sayılır (Yönerge), çağrı plan başına.
    """
    eqs = (equivalences if isinstance(equivalences, list)
           else list(equivalences or []))
    anahtar = ("plan_yuvalari", id(con), plan_id,
               frozenset((k, str(v)) for k, v in grades.items()),
               id(_yazim_dizini(eqs)[0]) if eqs else 0)
    return IST.bellek(anahtar, lambda: _plan_yuvalari(con, plan_id, grades, eqs))


def _yuva_satirlari(con: sqlite3.Connection, plan_id: int | None) -> tuple[list, dict]:
    satirlar = con.execute(
        """SELECT s.id AS id, s.slot_kind AS slot_kind, s.course_code AS course_code,
                  s.alt_course_codes AS alt_course_codes, p.plan_type AS plan_type
           FROM plan_slot s LEFT JOIN plan p ON p.id = s.plan_id
           WHERE s.plan_id IS ? ORDER BY s.term_no IS NULL, s.term_no, s.position, s.id""",
        (plan_id,)).fetchall()
    havuz: dict[int, list[str]] = {}
    for sid, kod in con.execute(
            """SELECT po.slot_id, po.course_code FROM pool_option po
               JOIN plan_slot s ON s.id = po.slot_id WHERE s.plan_id IS ?
               ORDER BY po.rowid""", (plan_id,)):
        havuz.setdefault(sid, []).append(kod)
    return satirlar, havuz


def _plan_yuvalari(con, plan_id, grades, eqs) -> Yuvalar:
    expanded, via, kaynak = _genislet(grades, eqs) if eqs else (grades, {}, {})
    satirlar, havuz = IST.bellek(("yuva_satirlari", id(con), plan_id),
                                 lambda: _yuva_satirlari(con, plan_id))
    tekil: dict[str, str] = {}

    def ders(kod: str) -> str:
        """Aynı dersin iki dilini de geçen öğrencide ikisi tek ders."""
        if kod not in tekil:
            m = _KOD_PARCA.match(kod)
            es = (dil_esi(con, kod)
                  if m and any(k != kod and (n := _KOD_PARCA.match(k))
                               and n.group(1) == m.group(1) for k in grades) else None)
            tekil[kod] = min(kod, es) if es and passed(grades.get(es)) else kod
        return tekil[kod]

    def kokler(kod: str, yol: tuple = ()) -> list[frozenset]:
        """`kod`u geçilmiş saydıran, öğrencinin aldığı ders kümeleri."""
        out = [frozenset((ders(kod),))] if passed(grades.get(kod)) else []
        if kod in kaynak and kod not in yol:
            birlesim: frozenset = frozenset()
            for k in kaynak[kod]:
                alt = kokler(k, (*yol, kod))
                if not alt:
                    break
                birlesim |= alt[0]
            else:
                if birlesim not in out:
                    out.append(birlesim)
        return out

    sonuc = Yuvalar()
    kullanilan: set[str] = set()
    secmeli: list[tuple[int, list[str], list[str]]] = []
    for s in satirlar:
        if s[1] != "REQUIRED":
            options = havuz.get(s[0], [])
            secmeli.append((s[0], options, [c for c in options if passed(expanded.get(c))]))
            continue
        # ★ Aynı dersin Türkçe/İngilizce kodu (EEF 110 / EEF 110E): plan ikisini
        # birden yazıyor, öğrenci BİRİNİ alıyor. Yalnız ilkine bakmak, İngilizce
        # şubeyi almış öğrenciye dersi hiç almamış muamelesi yapardı.
        # ★ Faz 92/320: dersin İngilizce eşi de (bkz. yuva_esi).
        kodlar = yuva_kodlari(con, plan_id, {"course_code": s[2], "alt_course_codes": s[3]})
        kod = next((c for c in kodlar if passed(expanded.get(c))), None)
        if kod is None:
            sonuc[s[0]] = Fulfilment(False)
            continue
        sonuc[s[0]] = Fulfilment(True, kod, via.get(kod))
        kullanilan |= next(iter(kokler(kod)), frozenset((kod,)))

    # Seçmeli yuva ↔ ders eşleştirmesi. Birkaç dersin BİRLİKTE karşıladığı
    # kod (A+B → C) ilk dersiyle temsil ediliyor.
    kenar: dict[int, dict[str, str]] = {}          # yuva → {ders: seçenek kodu}
    for sid, _o, hits in secmeli:
        k = kenar.setdefault(sid, {})
        for kod in sorted(hits, key=lambda c: c in via):      # kendi koduyla geçilen önce
            for kume in kokler(kod) or [frozenset((kod,))]:
                if not (kume & kullanilan):
                    k.setdefault(min(kume), kod)
    sahip: dict[str, int] = {}                     # ders → yuva

    def dene(sid: int, gorulen: set) -> bool:
        for d in kenar[sid]:
            if d in gorulen:
                continue
            gorulen.add(d)
            if d not in sahip or dene(sahip[d], gorulen):
                sahip[d] = sid
                return True
        return False

    for sid, _o, _h in secmeli:
        dene(sid, set())
    dolduran = {sid: d for d, sid in sahip.items()}
    for sid, options, hits in secmeli:
        if sid in dolduran:
            kod = kenar[sid][dolduran[sid]]
            sonuc[sid] = Fulfilment(True, kod, via.get(kod), candidates=hits)
        else:
            sonuc[sid] = Fulfilment(False, candidates=options)
    sonuc.fazla = tuple(sorted({d for k in kenar.values() for d in k} - set(sahip)))
    return sonuc


# ------------------------------------------------------------ seçmeli yükü
class HavuzYuku(NamedTuple):
    """Seçmeli yuvanın kredisi ve AKTS'si; `kesin` değilse seçeneklerin en sık
    değeri. Hiç bilinmiyorsa None."""
    kredi: float | None
    akts: float | None
    kredi_kesin: bool
    akts_kesin: bool


def havuz_yukleri(con: sqlite3.Connection, plan_id: int | None) -> dict[int, HavuzYuku]:
    """★★ Faz 257 — planda yazmayan seçmeli kredisi, havuzun kendisinden.

    İTÜ Helper kaynaklı planlar (127 lisans planının 126'sı) seçmeli yuvaların
    kredisini ve AKTS'sini taşımıyor; yuvalar 0 sayılıyordu. EHB planı 128
    yerine 80 kredi, 243 yerine 154 AKTS görünüyor, yüzde ve İngilizce kredi
    oranı yalnız zorunlu derslerden çıkıyordu.

    Değer: seçenekler hep aynıysa o (kesin), değilse EN SIK görülen (≈).
    Ölçüm (24.12.2026): OBS'nin değeri açıkça yazdığı 2007 kredi ve 1196 AKTS
    yuvasının HEPSİNDE en sık değer yazılanla aynı. Eşitlikte küçük olan."""
    return IST.bellek(("havuz_yukleri", id(con), plan_id),
                      lambda: _havuz_yukleri(con, plan_id))


def _en_sik(degerler: list[float]) -> tuple[float | None, bool]:
    if not degerler:
        return None, False
    sayim = Counter(degerler)
    ust = max(sayim.values())
    return min(d for d, n in sayim.items() if n == ust), len(sayim) == 1


def _havuz_yukleri(con, plan_id) -> dict[int, HavuzYuku]:
    planda: dict[int, tuple] = {}
    kredi: dict[int, list[float]] = {}
    akts: dict[int, list[float]] = {}
    for sid, pk, pa, ck, ca in con.execute(
            """SELECT s.id, COALESCE(s.credits, s.credits_min), s.ects, c.credits, c.ects
               FROM plan_slot s LEFT JOIN pool_option po ON po.slot_id = s.id
               LEFT JOIN course c ON c.code = po.course_code
               WHERE s.plan_id IS ? AND s.slot_kind <> 'REQUIRED'""", (plan_id,)):
        planda[sid] = (pk, pa)
        if ck:
            kredi.setdefault(sid, []).append(float(ck))
        if ca:
            akts.setdefault(sid, []).append(float(ca))
    out = {}
    for sid, (pk, pa) in planda.items():
        k, kk = (float(pk), True) if pk else _en_sik(kredi.get(sid, []))
        a, ak = (float(pa), True) if pa else _en_sik(akts.get(sid, []))
        out[sid] = HavuzYuku(k, a, kk, ak)
    return out


# ------------------------------------------------------------ bulunduğun dönem
def infer_term(con: sqlite3.Connection, plan_id: int | None,
               grades: Mapping[str, str],
               equivalences: Iterable[Equivalence] | None = None) -> int:
    """Öğrencinin kaçıncı dönemde olduğunun **tahmini**.

    Ölçüt: geçilmiş slotların en derin `term_no`'su. 5. dönem dersini geçmiş
    biri en az 5. dönemdedir.

    ⚠️ Bu bir tahmin, kayıt kaydı değil. Kayıt donduran, yaz okulu okuyan ya da
    alttan çok ders taşıyan öğrencide şaşar. O yüzden arayüz hangi değerin
    kullanıldığını **yazıyor** ve `config/settings.toml` içinden `donem` ile
    ezilebiliyor. Sessizce tahmin edip yanlış listelemek en kötüsü olurdu.
    """
    if plan_id is None:
        return 0
    equivalences = list(equivalences or [])
    best = 0
    for row in con.execute(
        """SELECT id, term_no FROM plan_slot
           WHERE plan_id=? AND term_no IS NOT NULL""", (plan_id,)
    ):
        if row[1] > best and slot_satisfied(con, row[0], grades, equivalences).satisfied:
            best = row[1]
    return best


# --------------------------------------------------------------- ilerleme
def plan_progress(con: sqlite3.Connection, plan_id: int, grades: Mapping[str, str],
                  equivalences: Iterable[Equivalence] | None = None) -> dict:
    """Bir plandaki ilerleme. ÇAP ve anadal için AYRI çağrılır (kredi karışmasın)."""
    # AKTS önce slottan, yoksa ders kataloğundan. itu-helper kaynaklı planlarda
    # slot AKTS'si yok; katalog olmadan anadal toplamı 0 görünüyordu.
    slots = con.execute(
        """SELECT ps.id, ps.slot_kind, ps.course_code, ps.pool_category,
                  COALESCE(ps.ects, c.ects)       AS ects,
                  COALESCE(ps.credits, c.credits) AS credits
           FROM plan_slot ps
           LEFT JOIN course c ON c.code = ps.course_code
           WHERE ps.plan_id=?""", (plan_id,)).fetchall()
    equivalences = list(equivalences or [])
    done = ects_done = ects_total = cr_done = cr_total = 0
    by_category: dict[str, list[int]] = {}
    open_slots: list[int] = []
    slot_courses: dict[int, str] = {}      # Faz 295 — dolu yuvayı hangi ders doldurdu
    open_required = 0
    yuvalar = plan_yuvalari(con, plan_id, grades, equivalences)
    havuz = havuz_yukleri(con, plan_id)
    yaklasik = False

    for slot in slots:
        ects = slot["ects"] or 0.0
        credits = slot["credits"] or 0.0
        result = yuvalar[slot[0]]
        # ★ Faz 257 — planda yazmayan seçmeli: geçilen dersin kendi yükü,
        # açık yuvada havuzun değeri.
        yuk = havuz.get(slot[0])
        if yuk is not None and not (slot["ects"] and slot["credits"]):
            alinan = con.execute("SELECT ects, credits FROM course WHERE code=?",
                                 (result.course,)).fetchone() if result.satisfied else None
            if not slot["ects"]:
                ects = float((alinan and alinan[0]) or yuk.akts or 0.0)
                yaklasik |= not (yuk.akts_kesin or (alinan and alinan[0]))
            if not slot["credits"]:
                credits = float((alinan and alinan[1]) or yuk.kredi or 0.0)
                yaklasik |= not (yuk.kredi_kesin or (alinan and alinan[1]))
        ects_total += ects
        cr_total += credits
        key = slot[3] or ("ZORUNLU" if slot[1] == "REQUIRED" else "-")
        bucket = by_category.setdefault(key, [0, 0])
        bucket[1] += 1
        if result.satisfied:
            done += 1
            slot_courses[slot[0]] = result.course or ""
            ects_done += ects
            cr_done += credits
            bucket[0] += 1
        else:
            open_slots.append(slot[0])
            if slot[1] == "REQUIRED":
                open_required += 1

    return {
        "plan_id": plan_id,
        "slots_done": done,
        "slots_total": len(slots),
        "open_required": open_required,
        "ects_done": round(ects_done, 1),
        "ects_total": round(ects_total, 1),
        "credits_done": round(cr_done, 1),
        "credits_total": round(cr_total, 1),
        # ★ Faz 123 — yüzde AKTS AĞIRLIKLI (kullanıcı isteği 28.09.2026:
        # "ilerleme durumunu AKTS'ye göre hesaplar mısın"). Yuva sayısı 2 AKTS'lik
        # dersle 7,5 AKTS'lik bitirme çalışmasını eşit sayıyordu; mezuniyet
        # şartı AKTS. Planda hiç AKTS yoksa yuva sayısına düşülüyor ve
        # `percent_basis` bunu söylüyor.
        "percent": (round(100 * ects_done / ects_total, 1) if ects_total
                    else round(100 * done / len(slots), 1) if slots else 0.0),
        "percent_basis": "akts" if ects_total else "slot",
        "percent_slots": round(100 * done / len(slots), 1) if slots else 0.0,
        "by_category": {k: tuple(v) for k, v in sorted(by_category.items())},
        "open_slots": open_slots,
        "slot_courses": slot_courses,
        "estimated": yaklasik,                 # Faz 257 — toplamlar ≈
        "surplus": list(yuvalar.fazla),        # Faz 256 — yuvası kalmayan seçmeli
    }
