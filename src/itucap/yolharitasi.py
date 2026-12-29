"""Mezuniyet yol haritası — çok dönemli plan (Faz 57, yol haritası §2.1).

Araç bugüne kadar **bu dönemi** planlıyordu. "ÇAP kaç dönemde biter"
sorusuna kademe sayısıyla bir *alt sınır* veriyordu (Kademeler görünümü),
bir *plan* vermiyordu. Bu modül kalan dersleri gelecek dönemlere
yerleştiriyor ve her program için tahmini bitiş dönemini söylüyor.

⚠️ Bu bir PLAN, kehanet değil. Aracın ana kuralı burada en çok zorlanıyor:
gelecek dönemlerin arzı (hangi ders açılacak, kaç şube, kaç kontenjan)
bilinmiyor. O yüzden:

* her varsayım `varsayimlar` listesinde AÇIKÇA dönüyor ve arayüz onları
  planın ÜSTÜNDE yazıyor;
* mevsim (Güz/Bahar) TAHMİN EDİLMİYOR, planlardan OKUNUYOR: anadal dersinin
  mevsimi kendi planındaki dönemin tek/çiftliği; ÇAP/yandal dersininki, o
  programın LİSANS planında aynı dersin dönemi. İkisi de bulunamazsa
  (Faz 58) dersin GEÇMİŞ not dağılımına bakılıyor (`gecmis_mevsimleri`);
  o da yoksa ders "her dönem açılır" sayılıyor ve bu SAYILIP yazılıyor;
* yerleştirilemeyen ders sessizce düşmüyor: `yerlesmeyen` listesinde
  sebebiyle duruyor (planlarında olmayan bir önşart, kredi eşiği, ufuk);
* ★ Faz 82 — SAAT: bu dönemle AYNI mevsimdeki gelecek dönemlerde (Güz ise
  sonraki Güz'ler) dersler, bu dönemin şube saatleriyle ÇAKIŞMASIZ bir program
  kurulabiliyorsa aynı döneme konuyor; kurulamıyorsa ders sonraki uygun
  döneme kalıyor. Öbür mevsimin saati bilinmiyor — orada denetim yok ve
  kart bunu söylüyor.
* kontenjan, şube, saat çakışması (öbür mevsimde) YOK — bunlar yalnız bu dönem için
  hesaplanabiliyor. Plan bunu da yazıyor.

Kurallar (hepsi motorun var olan parçalarından):
* önşart ağacı `prereq.parsed_trees` — yerleştirilmiş ders o dönemin
  sonunda geçilmiş sayılıyor;
* kredi eşiği (bitirme projesi ≥95 kredi gibi) `policy.check` — birikmiş
  kredi dönem dönem büyüyor;
* dönem kredi sınırı: bugünkü sınır (`max_load`);
* ÇAP yarıyıl tabanı (`policy.second_floor`) varsa her dönem önce ÇAP
  dersleriyle doldurulmaya çalışılıyor; tutmuyorsa dönem bunu söylüyor.

⚠️ Pyodide paketine giriyor (`site_kur.ENGINE`): tarama bağımlılığı yok,
import anında dosya okumuyor.
"""
from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass, field
from typing import Iterable, Mapping

from . import config
from . import policy as POL
from . import recommend as REC
from . import prereq as P
from . import rules as R

UFUK = 12           # en çok kaç dönem ileri (6 yıl)
GECER = "AA"        # yerleştirilen ders "geçildi" sayılırken verilen not

# ★ Faz 58 — geçmiş dağılımda GERÇEK açılışı bütünlemeciden ayıran eşik.
# Güz dersinin Bahar dağılımı çoğunlukla birkaç bütünlemeci demek (Faz 38b:
# BLG 212 Baharda n=2, ikisi de FF). "Notu var" = "açıldı" saysaydık her
# Güz dersi Baharda da açılır görünürdü.
GECMIS_TABAN = 5    # bir yarıyılda en az bu kadar notlu öğrenci
GECMIS_ORAN = 0.25  # ve o akademik yılın en kalabalık yarıyılının en az ¼'ü


@dataclass
class Birim:
    """Yerleştirilecek bir plan birimi: zorunlu ders ya da seçmeli havuz."""
    anahtar: str
    ders: str                      # ders kodu; havuzda boş
    kodlar: set[str]               # dersi karşılayan bütün kodlar (dil eşi)
    ad: str
    kredi: float
    roller: set[str]
    donem_no: int | None           # planın kaçıncı dönemi (anadal)
    havuz: str = ""                # seçmeli havuzun adı
    mevsim: str | None = None      # '10' Güz, '20' Bahar, None bilinmiyor
    ek_mevsim: str | None = None   # bu dönem şubesi VAR → o mevsimde de açılıyor
    mevsim_kaynagi: str = ""       # 'plan' | 'lisans' | 'gecmis' | ''
    ek_mevsim_kaynagi: str = ""    # 'sube' (bu dönem şubesi) | 'gecmis' | 'secenek' (havuz)
    denk_mevsim: dict[str, str] = field(default_factory=dict)   # Faz 319 — mevsim → açık denk ders
    es_kodlar: set[str] = field(default_factory=set)   # Faz 320 — `kodlar`ın planda yazmayan İngilizce eşleri
    obur_yarida: bool = False      # Faz 319 — bu dönem planın yazmadığı yarıyıl: yalnız kalan yere
    gecmis: dict | None = None     # `gecmis_mevsimleri` sonucu
    dis_onsart: list[str] = field(default_factory=list)   # varsayılan dış önşartlar
    en_erken: int = 1              # en erken dönem indeksi (0 = bu dönem)
    yukseklik: int = 0             # arkasından gelen en uzun zincir
    yer: int | None = None         # yerleştirildiği dönem indeksi
    notlar: list[str] = field(default_factory=list)
    akts: float | None = None      # Faz 156 — planın ya da kataloğun AKTS'si; yoksa None
    akts_yaklasik: bool = False    # Faz 257 — havuzun en sık AKTS'si


def _akts_toplamlari(donemler: list[dict]) -> list[dict]:
    """★ Faz 156 — dönemin AKTS toplamı. AKTS'si bilinmeyen ders (havuz
    yuvası, katalogda AKTS'siz ders) toplamı tahmin ettirmiyor: `ectsUnknown`
    kaç dersin sayılmadığını söylüyor, arayüz "en az" diye yazıyor. Havuzun en
    sık AKTS'siyle sayılan varsa "yaklaşık" (Faz 257)."""
    for d in donemler:
        bilinen = [float(i["ects"]) for i in d.get("items") or [] if i.get("ects")]
        d["ects"] = round(sum(bilinen), 1)
        d["ectsUnknown"] = len(d.get("items") or []) - len(bilinen)
        d["ectsApprox"] = any(i.get("ectsApprox") for i in d.get("items") or [])
    return donemler


def sonraki_donem(kod: str) -> str:
    """`202610` → `202620` → `202710`. Yaz (`30`) planlamaya girmiyor."""
    yil, ek = int(kod[:4]), kod[4:]
    return f"{yil}20" if ek == "10" else f"{yil + 1}10"


def bos_siralari(term: str, kodlar, ufuk: int = 0) -> list[int]:
    """Faz 146 — kaydedilen boş dönem KODLARI → haritanın sıraları (1 = gelecek
    dönem). Geçmişte kalan, yaz ya da ufkun dışındaki kodlar düşer."""
    if not (term and len(str(term)) == 6 and str(term)[4:] in ("10", "20")):
        return []
    istenen = {str(k) for k in (kodlar or [])}
    out, kod = [], str(term)
    for t in range(1, (ufuk or UFUK) + 1):
        kod = sonraki_donem(kod)
        if kod in istenen:
            out.append(t)
    return out


def sabit_siralari(term: str, girdiler, ufuk: int = 0) -> dict[str, int]:
    """★ Faz 149 — kaydedilen sabitler (`"GEO 401E@202720"`) → ders kodu →
    harita sırası. Geçmişte kalan ya da ufkun dışındaki dönem düşer."""
    out: dict[str, int] = {}
    for g in girdiler or []:
        ders, _, kod = str(g).rpartition("@")
        if ders and kod:
            sira = bos_siralari(term, [kod], ufuk)
            if sira:
                out[ders] = sira[0]
    return out


def degisim_siralari(term: str, girdiler, bos_kodlar, ufuk: int = 0) -> list[dict]:
    """★ Faz 169 — kaydedilen değişim dersleri (metin ya da `config.degisim_coz`)
    → haritanın sırası eklenmiş kayıtlar. Yalnız KAYITLI BOŞ dönemdeki girdi
    uygulanıyor (`t`); öbürleri `t=None` ile dönüyor ki arayüz nedenini
    söyleyebilsin. `bos_kodlar=None`: süzme yok (senaryo kendi boş
    dönemleriyle süzüyor; `_kur` yalnız boş dönemdeki girdiyi uyguluyor)."""
    bos = None if bos_kodlar is None else {str(k) for k in bos_kodlar}
    out = []
    for g in girdiler or []:
        e = g if isinstance(g, dict) else config.degisim_coz(g)
        if not e:
            continue
        sira = bos_siralari(term, [e["donem"]], ufuk)
        out.append(dict(e, t=(sira[0] if sira and (bos is None or e["donem"] in bos)
                              else None)))
    return out


def _mevsim(donem_no: int | None) -> str | None:
    if not donem_no:
        return None
    return "10" if donem_no % 2 else "20"


def _lisans_mevsimi(con: sqlite3.Connection, program: str, kodlar: set[str]):
    """ÇAP/yandal dersinin mevsimi — ev sahibi programın LİSANS planından.

    ★ Faz 128 — program başına bir DİZİN (kod → ilk satırın sırası ve dönemi),
    istek boyunca bir kez. Eskiden her ders için planın bütün satırları
    taranıyordu; harita bir istekte 48 kez kurulunca ~0,5 sn. Sonuç aynı:
    kodlardan biriyle eşleşen İLK satırın dönemi."""
    if not program:
        return None
    from . import istek as IST

    def dizin():
        out: dict[str, tuple[int, int]] = {}
        for i, row in enumerate(con.execute(
                """SELECT ps.course_code, ps.alt_course_codes, ps.term_no
                   FROM plan_slot ps JOIN plan p ON p.id = ps.plan_id
                   WHERE p.program_code=? AND p.plan_type='lisans'
                     AND ps.term_no IS NOT NULL""", (program,))):
            for k in R.slot_codes(row):
                out.setdefault(k, (i, row["term_no"]))
        return out
    d = IST.bellek(("lisans_mevsim_dizini", id(con), program), dizin)
    bulunan = [d[k] for k in kodlar if k in d]
    return _mevsim(min(bulunan)[1]) if bulunan else None


def gecmis_donemleri(gecmis: dict | None, en_cok: int = 6) -> list[dict]:
    """Faz 83 — not dağılımında dersin GÖRÜNDÜĞÜ dönemler, yeniden eskiye.

    Kullanıcı 24.09.2026: "geçmişteki not dağılımlarından derslerin hangi
    dönemlerde açıldığı ile ilgili küçük bir bilgi geç, doğruluğunun belirsiz
    olduğunu belirterek". Mevsim kararı (`gecmis_mevsimleri`) eşikli; bu liste
    HAM veriyi gösteriyor (öğrenci sayısıyla) ki az öğrencili dönem — çoğunlukla
    tekrar/bütünleme sınıfı — kendi sayısıyla görünsün. Yorum çağıranda:
    kesin değildir.
    """
    if not gecmis:
        return []
    return [{"term": t, "label": config.donem_adi(t) or t, "n": n}
            for t, n in sorted(gecmis.get("terms", {}).items(), reverse=True)
            if n > 0][:en_cok]


def dis_gruplari(con, agac, gorunum: Mapping[str, str], dis: set[str]) -> list[str]:
    """Varsayılan dış önşart — yalnız GERÇEKTEN eksik olan dallar.

    ★ Faz 113 (kullanıcı 28.09.2026: "önşart varsayımları da yanlış
    çalışıyor"). Eskiden ağaçtaki BÜTÜN dış dersler yazılıyordu: BLG 4901E
    kartı "önşart varsayıldı: FIZ 101L, FIZ 102L" diyordu, oysa o dallar
    öğrencinin geçtiği FIZ 101EL/102EL ile zaten sağlanıyordu; asıl varsayılan
    MAT 210 hiç görünmüyordu (kart ilk ikisini gösteriyor). "Veya" dalları da
    ayrı ayrı sayılıyordu (BBF 304E: MAT 271, MAT 271E, ECN 301E, YZV 231,
    YZV 231E — beşi birden varsayılmış gibi).
    Artık: karşılanmamış her dal için, onu sağlayabilecek dış dersler TEK
    grup; "veya" ile birleşik, dil eşleri "MAT 210(E)" diye tek yazılıyor."""
    def yurut(n) -> list[set[str]]:
        if n.satisfied(gorunum):
            return []
        if n.kind == "LEAF":
            return [{n.course}] if n.course in dis else []
        alt = [g for c in n.children for g in yurut(c)]
        if n.kind == "AND":
            return alt
        birlesik = set().union(*alt) if alt else set()
        return [birlesik] if birlesik else []

    def yaz(grup: set[str]) -> str:
        kalan, parca = set(grup), []
        for k in sorted(grup):
            if k not in kalan:
                continue
            es = R.dil_esi(con, k)
            if es and es in kalan:
                tr, en = (k, es) if R.ingilizce_kod(k) == es else (es, k)
                parca.append(f"{tr}(E)" if en == tr + "E" else f"{tr} / {en}")
                kalan.discard(es)
            else:
                parca.append(k)
            kalan.discard(k)
        return " veya ".join(parca)

    gorulen, out = set(), []
    for g in yurut(agac):
        metin = yaz(g)
        if metin not in gorulen:
            gorulen.add(metin)
            out.append(metin)
    return out


def plan_disi_onsart(con: sqlite3.Connection, plan_ids: Iterable[int], agac,
                     notlar: Mapping[str, str], equivalences: list | None) -> list[str]:
    """★★ Faz 321 — dersin önünde YALNIZ öğrencinin hiçbir planında olmayan
    önşart kaldıysa o önşart(lar), yoksa [].

    BLGE planını harfiyen izleyen son sınıf öğrencisinde bitirme projesi
    BLG 4901E "önşart eksik: MAT 210" diye alınamayanlardaydı; MAT 210 planda
    yok (yerini MAT 271E aldı), yani plan öğrenciye bu önşartı hiç vermiyor.
    Harita aynı dersi "önşart varsayıldı" diye yerleştiriyordu: iki ekran ayrı
    konuşuyordu. `notlar` denklikle genişletilmiş notlar.
    ⚠️ Planın bir dersiyle (seçmeli havuz, dil eşi, kod göçü, resmî denklik
    dahil) sağlanabilen önşart plan dışı DEĞİL: öğrenci onu alacak."""
    from . import istek as IST
    from .declared import code_migration_groups
    if agac is None:
        return []
    kimlik = tuple(p for p in plan_ids if p)

    def erisilen() -> dict[str, str]:
        kodlar = R.plan_codes(con, *kimlik, pools=True)
        goc = code_migration_groups()
        for k in list(kodlar):
            es = R.dil_esi(con, k)
            kodlar |= {es} if es else set()
            kodlar |= goc.get(k, frozenset()) | (goc.get(es, frozenset()) if es else frozenset())
        g = dict.fromkeys(kodlar, GECER)
        return R.expand_with_equivalences(g, equivalences)[0] if equivalences else g
    # Liste değerin yanında saklanıyor: bırakılan listenin `id`si yeni bir listeye
    # geçebilir, başka denkliklerin sonucu okunurdu.
    plan = IST.bellek(("plan_erisimi", id(con), kimlik, id(equivalences)),
                      lambda: (erisilen(), equivalences))[0]
    gecilen = {k: g for k, g in notlar.items() if R.passed(g)}
    simdi = R.prereq_view(notlar)
    if agac.satisfied(simdi) or agac.satisfied(R.prereq_view({**plan, **gecilen})):
        return []
    dis = {c for c in agac.courses() if c not in plan and c not in gecilen
           and R.dil_esi(con, c) not in plan}
    if not agac.satisfied(R.prereq_view({**notlar, **dict.fromkeys(dis, GECER)})):
        return []
    return dis_gruplari(con, agac, simdi, dis)


def bu_donem_okutulan(con: sqlite3.Connection) -> set[str]:
    """Bu dönem şubesi olan dersler.

    ★ Faz 111 — ek/sınırsız sınav şubesi SAYILMIYOR: her dönem açılabiliyor ve
    dersin o dönem okutulduğunu göstermiyor (azami süreyi dolduranın sınav
    hakkı, 2547 s. Kanun m. 44/c). Saymak, bahar dersine "Güz'de de açılıyor"
    dedirtirdi (gerçek katalog: BLG 322E, BLG 354E)."""
    return {r[0] for r in con.execute("SELECT course_code, teaching_method FROM lesson")
            if r[0] and not REC.sinav_turu(r[1])}


def ref_okutulan(con: sqlite3.Connection, ref_term: str) -> set[str]:
    """★ Faz 147 — geçen yılın öbür mevsiminde şubesi olan dersler (sınav
    hakkı şubesi sayılmıyor, bkz. `bu_donem_okutulan`)."""
    try:
        return {r[0] for r in con.execute(
            "SELECT course_code, teaching_method FROM ref_lesson WHERE term=?", (ref_term,))
            if r[0] and not REC.sinav_turu(r[1])}
    except sqlite3.OperationalError:
        return set()


def programa_acik(con: sqlite3.Connection, programlar: Iterable[str],
                  ref_term: str | None = None) -> set[str]:
    """★ Faz 319 — şubesi bu programlara açık olan dersler: bu dönem, `ref_term`
    verilirse o dönemin arşivi. Sınav hakkı şubesi sayılmıyor."""
    # Faz 322 — kardeş program (BLG ↔ BLGE) değil: şubesi yalnız Türkçe
    # programa açık dersi İngilizce programın öğrencisi alamıyor.
    kodlar = sorted({k for p in programlar for k in (p.upper(), f"{p.upper()}_LS")})
    tablo = ("ref_lesson l JOIN ref_allowed_program a ON a.crn=l.crn AND a.term=l.term" if ref_term
             else "lesson l JOIN lesson_allowed_program a ON a.crn=l.crn")
    try:
        return {r[0] for r in con.execute(
            f"SELECT DISTINCT l.course_code, l.teaching_method FROM {tablo} WHERE "
            f"a.program_code IN ({','.join('?' * len(kodlar))})" + (" AND l.term=?" if ref_term else ""),
            (*kodlar, *([ref_term] if ref_term else ()))) if r[0] and not REC.sinav_turu(r[1])}
    except sqlite3.OperationalError:
        return set()


def tek_ders_denkleri(con: sqlite3.Connection, equivalences: list) -> dict[str, list[str]]:
    """★ Faz 319 — plan dersi → onu TEK BAŞINA sayan resmî denk dersler (dil
    korunuyor). "Yabancı Öğr. İçin Türk Dili" öneride olduğu gibi yok (Faz 117)."""
    yabanci = {r[0] for r in con.execute("SELECT code, name FROM course")
               if "yabancı öğr" in (r[1] or "").lower()}
    out: dict[str, list[str]] = {}
    for e in equivalences:
        if e.confidence == "official" and len(e.sources) == 1:
            for hedef, kaynaklar in R._dil_yazimlari(e):
                if kaynaklar[0][0] not in yabanci:
                    out.setdefault(hedef, []).append(kaynaklar[0][0])
    return out


def gecmis_mevsimleri(con: sqlite3.Connection, kodlar: Iterable[str]) -> dict | None:
    """Faz 58 — dersin geçmiş not dağılımından GERÇEKTEN verildiği yarıyıllar.

    Kaynak (Faz 38) tek istekte bir akademik yılın BÜTÜN yarıyıllarını
    veriyor; o yıl verisi olan bir derste bir yarıyılın hiç görünmemesi,
    o yarıyıl not açıklanmadığı demek. Bu yüzden karşılaştırma yıl içinde:
    bir Güz/Bahar yarıyılı, `GECMIS_TABAN` öğrenciyi ve o yılın en kalabalık
    yarıyılının `GECMIS_ORAN`ını geçiyorsa "verildi" sayılıyor. Yaz ayrı:
    yalnız `GECMIS_TABAN`.

    Döner: {"seasons": {'10','20'} alt kümesi, "summer": [{term, label, n}],
    "terms": {term: n}} — dağılımı hiç olmayan derste None (TAHMİN YOK).
    ⚠️ "Geçen yıl açıldı" ≠ "bu yıl açılacak"; çağıran bunu varsayım olarak
    yazmak zorunda.
    """
    from . import notlar
    anahtarlar = sorted({a for a in (notlar.lookup(con, k) for k in kodlar) if a})
    if not anahtarlar:
        return None
    isaret = ",".join("?" * len(anahtarlar))
    sayilar: dict[str, int] = {}
    for term, n in con.execute(
            f"""SELECT term, SUM(students) FROM grade_distribution
                WHERE course_key IN ({isaret}) GROUP BY term""", anahtarlar):
        sayilar[str(term)] = int(n or 0)
    if not sayilar:
        return None
    mevsimler: set[str] = set()
    yaz = []
    for yil in sorted({t[:4] for t in sayilar}):
        duzenli = {m: sayilar.get(yil + m, 0) for m in ("10", "20")}
        ust = max(duzenli.values())
        for m, n in duzenli.items():
            if n >= GECMIS_TABAN and n >= GECMIS_ORAN * ust:
                mevsimler.add(m)
        n = sayilar.get(yil + "30", 0)
        if n >= GECMIS_TABAN:
            yaz.append({"term": yil + "30", "label": config.donem_adi(yil + "30")
                        or yil + "30", "n": n})
    return {"seasons": mevsimler, "summer": yaz, "terms": sayilar}


def _birimler(con, planlar, grades, equivalences, names) -> list[Birim]:
    """Planların HENÜZ KARŞILANMAMIŞ slotları — aynı ders iki planda tek birim."""
    out: dict[str, Birim] = {}
    kod_to_anahtar: dict[str, str] = {}
    for plan in planlar:
        rows = con.execute(
            """SELECT ps.id, ps.slot_kind, ps.course_code, ps.alt_course_codes,
                      ps.pool_label_raw, ps.pool_category, ps.term_no,
                      COALESCE(ps.credits, ps.credits_min, c.credits) AS kredi,
                      COALESCE(ps.ects, c.ects) AS akts
               FROM plan_slot ps LEFT JOIN course c ON c.code = ps.course_code
               WHERE ps.plan_id=? ORDER BY ps.position""", (plan["planId"],)).fetchall()
        for row in rows:
            if R.slot_satisfied(con, row["id"], grades, equivalences).satisfied:
                continue
            kredi = float(row["kredi"] or 0)
            if row["slot_kind"] == "REQUIRED" and row["course_code"]:
                # ★ Faz 92/320: dersin sayılan İngilizce eşi de — anadalın
                # EHB 222E'si ile ÇAP'ın EHB 222'si AYNI ders, iki ayrı dönemde
                # iki kez planlanmamalı.
                kodlar = set(R.yuva_kodlari(con, plan["planId"], row))
                eski = next((kod_to_anahtar[k] for k in kodlar if k in kod_to_anahtar), None)
                if eski:                       # aynı ders başka planda da var
                    out[eski].roller.add(plan["role"])
                    continue
                b = Birim(row["course_code"], row["course_code"], kodlar,
                          names.get(row["course_code"], ""), kredi, {plan["role"]},
                          row["term_no"], es_kodlar=kodlar - set(R.slot_codes(row)))
                for k in kodlar:
                    kod_to_anahtar[k] = b.anahtar
            else:
                etiket = row["pool_label_raw"] or row["pool_category"] or "Seçmeli"
                # ★ Faz 257 — planda yazmayan kredi havuzun en sık kredisi
                # (hiç bilinmiyorsa 3).
                yuk = R.havuz_yukleri(con, plan["planId"])[row["id"]]
                b = Birim(f"havuz:{row['id']}", "", set(), etiket, yuk.kredi or 3.0,
                          {plan["role"]}, row["term_no"], havuz=etiket)
                b._slot = row["id"]            # type: ignore[attr-defined]
                # Faz 69 — kredisi kesin olmayan havuzu, onu kullanan hesap
                # (kalan derslerde gereken ortalama) söylüyor.
                b._kredi_varsayildi = not yuk.kredi_kesin   # type: ignore[attr-defined]
            b._plan = plan                     # type: ignore[attr-defined]
            # Faz 156 — AKTS: plan satırı ya da katalog. Havuz yuvasında plan
            # çoğu zaman yazmıyor; seçeneklerin en sık AKTS'si, hepsi aynı
            # değilse "yaklaşık" işaretiyle (Faz 257).
            from . import notlar as _ND
            havuz = R.havuz_yukleri(con, plan["planId"]).get(row["id"])
            akts = row["akts"] or (havuz.akts if havuz
                                   else _ND.ders_aktsi(con, row["course_code"]))
            b.akts = float(akts) if akts else None
            b.akts_yaklasik = bool(havuz and havuz.akts and not havuz.akts_kesin)
            out[b.anahtar] = b
    return list(out.values())


def ortak_program(con: sqlite3.Connection, program: str) -> str | None:
    """Faz 63 — UOLP (uluslararası ortak lisans) programıysa ortak üniversite.

    Gerçek katalogda 20 program böyle ("… UOLP (Saraybosna-IUS)"): planı
    YALNIZ İTÜ'de alınan dersleri içeriyor (BES 3.–6., CES 5.–8. yarıyıl).
    Ortak üniversitedeki dönemler veride yok; haritanın "son İTÜ dersi"
    mezuniyet değil. Adı OBS'nin program listesinden — başka işaret yok.
    """
    row = con.execute("SELECT name FROM program WHERE code=?", (program or "",)).fetchone()
    ad = (row[0] if row else "") or ""
    if "UOLP" not in ad:
        return None
    m = re.search(r"UOLP\s*\(([^)]+)\)", ad)
    return m.group(1).strip() if m else "ortak üniversite"


# ★★ Faz 118 — YOL HARİTASI ÖNCELİĞİ (kullanıcı isteği 28.09.2026: "yol
# haritasında anadala öncelik ver veya ikisini en kısa sürede bitir gibi bir
# ayar"). Harita her dönemi tek bir sırayla dolduruyordu: en uzun zinciri
# başlatan ders önce (kritik yol). Bu sezgisel bir kural; iki programın hangi
# bitişinin önemli olduğunu bilmiyor. Artık AYAR:
#   birlikte — iki programın BİRLİKTE (sonuncusunun) bitişi en erken olsun;
#   anadal   — önce anadalın bitişi en erken olsun, ÇAP/yandal onu
#              geciktirmeden en erken bitsin.
# Nasıl: aynı harita birkaç YERLEŞTİRME SIRASIYLA kuruluyor (`SIRALAR`) ve
# ayarın ölçütüne göre en iyisi seçiliyor. Tek sırayı "anadal önce" diye
# sabitlemek yetmiyordu: anadalı hiç öne çekmeyip ÇAP'ı geciktiren (yani her
# iki bitiş açısından da KÖTÜ) bir plan gösterebilirdi.
ONCELIKLER = ("birlikte", "anadal")
SIRALAR = ("kritik", "anadal_once", "ikinci_once")
ONCELIK_METNI = {
    "birlikte": ("Öncelik: programların birlikte en kısa sürede tamamlanması. Dersler üç "
                 "farklı sırayla (en uzun önşart zinciri önce, anadal önce, ikinci program "
                 "önce) yerleştirilmiş; en geç biten programı en erkene alan yerleşim "
                 "seçilmiştir."),
    "anadal": ("Öncelik: anadal. Dersler üç farklı sırayla (en uzun önşart zinciri önce, "
               "anadal önce, ikinci program önce) yerleştirilmiş; anadalı en erken bitiren "
               "yerleşim seçilmiş, eşitlik durumunda ikinci programı en erken bitiren "
               "tercih edilmiştir."),
}


def sira_anahtari(sira: str):
    """Bir dönemde alınabilir birimlerin sırası.

    kritik      — en uzun zinciri başlatan önce, sonra yarıyılın kendi dersleri
                  (Faz 319), planın dönem sırası, zorunlu ders havuzdan önce;
    anadal_once — anadal birimleri önce (ortak ders anadal sayılıyor), kendi
                  içinde kritik sıra;
    ikinci_once — ÇAP/yandal birimleri önce, kendi içinde kritik sıra.
    Adlar ayar adlarından (`ONCELIKLER`) AYRI: "anadal" ayarı üç sırayı
    deniyor, "anadal_once" tek bir sıra.
    ÇAP yarıyıl tabanı her sırada ÖNCE doldurulmaya çalışılıyor (yönerge).
    """
    def kritik(b):
        return (-b.yukseklik, b.obur_yarida, b.donem_no or 99, bool(b.havuz), b.anahtar)
    if sira == "anadal_once":
        return lambda b: ("ANADAL" not in b.roller, *kritik(b))
    if sira == "ikinci_once":
        return lambda b: (not (b.roller - {"ANADAL"}), *kritik(b))
    return kritik


def _bitis_ozeti(h: dict) -> dict:
    """Bir haritanın program başına bitişi — sıra seçimi ve arayüz için."""
    return {p["role"]: {"index": (p.get("finish") or {}).get("index"),
                        "label": (p.get("finish") or {}).get("label"),
                        "finishSemester": p.get("finishSemester"),
                        "unplaced": p.get("unplaced") or 0}
            for p in h.get("programs") or []}


def _olcut(h: dict, oncelik: str, sira: str) -> tuple:
    """Küçük olan iyi. Yerleşmeyen ders her şeyden önce: bitişi hesaplanamayan
    bir planı "daha erken biten" diye seçmek yanlış olurdu."""
    ozet = _bitis_ozeti(h)
    ufuk_disi = 10 ** 3

    def bitis(r):
        v = ozet[r]["index"]
        return ufuk_disi if v is None else v
    roller = list(ozet)
    toplam_yerlesmeyen = sum(o["unplaced"] for o in ozet.values())
    en_gec = max((bitis(r) for r in roller), default=0)
    toplam = sum(bitis(r) for r in roller)
    tercih = (("anadal_once", "kritik", "ikinci_once") if oncelik == "anadal"
              else SIRALAR).index(sira)
    if oncelik == "anadal" and "ANADAL" in ozet:
        return (ozet["ANADAL"]["unplaced"], bitis("ANADAL"), toplam_yerlesmeyen,
                en_gec, toplam, tercih)
    return (toplam_yerlesmeyen, en_gec, toplam, tercih)


def _sondaki_boslari_at(donemler: list[dict]) -> list[dict]:
    son = max((d["index"] for d in donemler if d["current"] or d["items"]), default=0)
    return [d for d in donemler if d["index"] <= son]


def kur(con: sqlite3.Connection, grades: Mapping[str, str], planlar: list[dict], *,
        term: str, donem: int, max_load: float, bu_donem: Iterable[dict],
        bu_donem_kaynagi: str = "", equivalences=None,
        taban: POL.SecondFloor | None = None, ufuk: int = UFUK,
        yaz: str | None = None, bos: Iterable[int] = (), mesgul: Iterable = (),
        zor_siniri: int | None = None, oncelik: str = "birlikte",
        yuk_notu: str = "mevcut sınır", sabit: Mapping[str, int] | None = None,
        yaz_donemleri: Iterable[str] = (), yaz_yuk: float = 9.0,
        degisim: Iterable[dict] = ()) -> dict:
    """Yol haritası.

    `planlar`: `[{"planId", "role", "label", "program"}]` — anadal önce.
    `bu_donem`: bu dönem alınacağı varsayılan dersler `[{"course", "credits",
    "slotId", "role"}]` (kaydedilen program ya da açılıştaki öneri).
    `yaz` (Faz 58): İLK yaz okulunda alınacağı varsayılan tek ders — "ya
    yazın alsaydım" sorusu için. İlk yaz, ilk Bahar'dan sonra gelen yaz:
    bu dönem Güz'se bir sonraki Bahar'ın arkası.
    `yaz_donemleri` (Faz 161): planlı yaz okulu dönem kodları (örn. `["202730"]`).
    Her seçilen yaz okuluna önşartı ve kredi eşiği tutan dersler `yaz_yuk`
    (varsayılan 9 kredi) sınırına kadar yerleştirilir; geçmişte yaz okulunda
    açıldığı bilinen dersler önceliklidir.
    `bos` (Faz 61): hiç İTÜ dersi alınmayacak dönemlerin sırası (1 = gelecek
    dönem) — Erasmus, staj, izin. Yarıyıl sayısına DAHİL sayılıyor.
    `zor_siniri` (Faz 89): bir döneme en çok bu kadar "zor" ders (tahmini
    zorluk kademesi ≥ 4, yani genel puan ≥ 6) konur; fazlası sonraki uygun
    döneme kalır. Senaryo — "zor dersleri dağıtırsam ne zaman biterim".
    `oncelik` (Faz 118): `ONCELIKLER`'den biri (ayar) — iki program varsa
    harita `SIRALAR`'ın hepsiyle kurulup ayarın ölçütüne göre en iyisi
    dönüyor; `SIRALAR`'dan biri verilirse YALNIZ o sıra (türetilen
    haritalar ana haritanın seçtiği sırayı böyle tekrar kullanıyor — aynı
    kıyas tabanı, üç kat maliyet yok).
    `sabit` (Faz 149): öğrencinin elle sabitlediği dersler, ders kodu → dönem
    sırası (1 = gelecek dönem). Ders o döneme KONUYOR (önşart, mevsim, kredi
    sınırı tutmasa da) ve tutmayan her şey `pinIssues` olarak yazılıyor —
    "GEO 401E'yi Bahar'da alırsam ne bozulur" sorusu.
    `degisim` (Faz 169): değişim (Erasmus) dönemi öğrenim anlaşması,
    `degisim_siralari` çıktısı. Boş dönemde, eşlenen plan dersi (ya da
    havuz yuvası) o dönemde tanınmış sayılıyor: önşart zinciri ondan sonra
    açılıyor, sonraki dönemlere konmuyor.

    ⚠️ Bağlantının `row_factory`si çağıranın; burada geçici değişip geri
    konuyor (sunucu `Row`, testler düz demet kullanıyor).
    """
    if oncelik not in ONCELIKLER and oncelik not in SIRALAR:
        raise ValueError(f"yol haritası önceliği geçersiz: {oncelik!r}")
    bu_donem = [dict(p) for p in bu_donem]
    equivalences = equivalences if isinstance(equivalences, list) else list(equivalences or [])
    yaz_kodlari = tuple(sorted({str(k) for k in (yaz_donemleri or ())
                                if len(str(k)) == 6 and str(k).endswith("30")}))
    eski = con.row_factory
    con.row_factory = sqlite3.Row
    try:
        def tek(sira: str, taban_saatli: bool = False) -> dict:
            return _kur(con, grades, planlar, term=term, donem=donem, max_load=max_load,
                        bu_donem=bu_donem, bu_donem_kaynagi=bu_donem_kaynagi,
                        equivalences=equivalences, taban=taban, ufuk=ufuk, yaz=yaz,
                        bos=frozenset(int(x) for x in bos), mesgul=tuple(mesgul),
                        zor_siniri=zor_siniri, sira=sira, yuk_notu=yuk_notu,
                        taban_saatli=taban_saatli,
                        sabit={str(k): int(v) for k, v in (sabit or {}).items()},
                        yaz_donemleri=frozenset(yaz_kodlari), yaz_yuk=yaz_yuk,
                        degisim=degisim)
        if oncelik in SIRALAR:
            h = tek(oncelik)
            h["priority"] = {"setting": None, "order": oncelik, "options": None}
            return h
        if len({p.get("role") for p in planlar}) < 2:
            # Tek program: sıra bitişi değiştirmiyor, üç kez kurmaya gerek yok.
            h = tek("kritik")
            h["priority"] = {"setting": oncelik, "order": "kritik", "options": None}
            return h
        # ★ Faz 122 — ÇAP tabanı varsa her sıra iki taban kuralıyla: eski
        # (sıradaki ilk ÇAP dersleri) ve saatli (öndeki derse yer bırakan).
        # Yalnız saatliyi koymak 383 gerçek çiftin ~%3'ünde sonucu
        # kötüleştiriyordu; ikisi de aday olunca seçilen hiçbir zaman kötü değil.
        varyant = [(s, False) for s in SIRALAR] + ([(s, True) for s in SIRALAR] if taban else [])
        haritalar = {v: tek(*v) for v in varyant}
        secim = {o: min(varyant, key=lambda v: _olcut(haritalar[v], o, v[0]) + (v[1],))
                 for o in ONCELIKLER}
        h = haritalar[secim[oncelik]]
        h["assumptions"].append(ONCELIK_METNI[oncelik] + (
            " ÇAP yarıyıl kredi tabanı her sırada uygulanmıştır." if taban else ""))
        # Öbür ayarın sonucu da DÖNÜYOR (zaten kuruldu): arayüz "anadala
        # öncelik verilseydi anadal X'te, ÇAP Y'de biterdi" diyebiliyor.
        h["priority"] = {"setting": oncelik, "order": secim[oncelik][0],
                         "floorByTime": secim[oncelik][1],
                         "options": {o: {"order": v[0], "floorByTime": v[1],
                                         "finish": _bitis_ozeti(haritalar[v])}
                                     for o, v in secim.items()}}
        return h
    finally:
        con.row_factory = eski


def _havuz_mevsimleri(con, planlar, birimler, izinli_acik, alinan: set[str]) -> dict[int, set[str]]:
    """★★ Faz 319 — boş seçmeli yuva → dersi BULUNAN mevsimler. Aynı havuzu
    paylaşan yuvaların hepsine yetecek kadar farklı ders gerekiyor (dilin iki
    kodu tek ders); alınmış ders sayılmıyor. Hangi ders seçileceği belli
    olmadığından tek ders varken yuvayı o mevsime taşımak acele olurdu."""
    from . import istek as IST

    def oku(plan_id) -> dict[int, frozenset]:
        ham: dict[int, set] = {}
        for sid, kod in con.execute("""SELECT po.slot_id, po.course_code FROM pool_option po
                JOIN plan_slot s ON s.id = po.slot_id WHERE s.plan_id=?""", (plan_id,)):
            ham.setdefault(int(sid), set()).add(kod)
        return {k: frozenset(v) for k, v in ham.items()}
    secenek: dict[int, frozenset] = {}
    for p in planlar:
        secenek.update(IST.bellek(("havuz_secenekleri", id(con), p["planId"]),
                                  lambda i=p["planId"]: oku(i)))
    bos = [b._slot for b in birimler if b.havuz and b.yer is None]
    out: dict[int, set[str]] = {}
    for sid in bos:
        kodlar = secenek.get(sid, frozenset())
        gerek = max(2, sum(1 for x in bos if secenek.get(x) == kodlar))
        for m in ("10", "20"):
            if len({k.removesuffix("E") for k in kodlar & izinli_acik(m) if k not in alinan}) >= gerek:
                out.setdefault(sid, set()).add(m)
    return out


def _kur(con, grades, planlar, *, term, donem, max_load, bu_donem, bu_donem_kaynagi,
         mesgul=(), zor_siniri=None, sira="kritik", yuk_notu="mevcut sınır",
         taban_saatli=False, sabit=None,
         equivalences, taban, ufuk, yaz=None, bos=frozenset(),
         yaz_donemleri=frozenset(), yaz_yuk=9.0, degisim=()) -> dict:
    sabit = dict(sabit or {})
    degisim = [dict(e) for e in (degisim or ())]
    degisim_t: dict[int, list[dict]] = {}
    for e in degisim:
        e["placed"] = False
        if e.get("t") in bos:
            degisim_t.setdefault(e["t"], []).append(e)
    # ★ Faz 118 — liste KOPYALANMIYOR (yalnız okunuyor): `rules` denklik
    # dizinini liste nesnesine göre önbelleğe alıyor; her kurulumda yeni bir
    # kopya, 3183 denkliğin dizinini her seferinde baştan kurduruyordu
    # (gerçek katalogda kurulum başına ~25 ms, ölçüldü).
    equivalences = equivalences if isinstance(equivalences, list) else list(equivalences or [])
    from . import istek as IST
    # ★ Faz 91 — istek boyunca bir kez (harita bir istekte 12 kez kuruluyor).
    names = IST.bellek(("ders_adlari", id(con)), lambda: {
        r[0]: r[1] for r in con.execute("SELECT code, name FROM course")})
    aktsler = IST.bellek(("ders_aktsleri", id(con)), lambda: {         # Faz 156
        r[0]: float(r[1]) for r in con.execute(
            "SELECT code, ects FROM course WHERE ects IS NOT NULL AND ects > 0")})
    # ★ Faz 118 — bunlar da istek boyunca bir kez: öncelik ayarı haritayı
    # birkaç sırayla kuruyor (`SIRALAR`), her kurulum aynı tabloları okuyordu.
    siniflama = IST.bellek(("sinif_kisiti", id(con)), lambda: {
        r[0]: r[1] for r in con.execute(
            "SELECT code, class_restriction FROM course WHERE class_restriction IS NOT NULL")})
    kurallar, katalog_kurali = POL.load_rules(), POL.load_catalog_rule()
    agaclar = P.parsed_trees(con)
    okunamayan = IST.bellek(("okunamayan_onsart", id(con)), lambda: {
        r[0] for r in con.execute("SELECT course_code FROM prereq_unparsed")})
    # ★ Faz 185 — kredi eşiği: hangi kuralların derse uyduğu krediye bağlı
    # değil, yalnız ders koduna (ad kalıpları, katalog kısıtı). Eşleşme
    # her dönem × her birim için baştan yapılıyordu (bir anlık görüntüde
    # ~30 bin `POL.check`); en katı eşik ders başına bir kez bulunup istek
    # boyunca saklanıyor, karşılaştırma `POL.check` ile aynı.
    esikler = IST.bellek(("kredi_esigi", id(con)), dict)

    def kredi_tamam(ders: str, kredi_var: float) -> bool:
        if ders not in esikler:
            v = POL.check(ders, float("inf"), kurallar, names.get(ders, ""),
                          siniflama.get(ders), katalog_kurali)
            esikler[ders] = v.rule.min_credits if v.rule is not None else None
        e = esikler[ders]
        return e is None or kredi_var + 1e-9 >= e

    birimler = _birimler(con, planlar, grades, equivalences, names)
    bu_donem = [dict(p) for p in bu_donem]

    # ---------------------------------------------- 0. bu dönem (dönem 0)
    alinan_kodlar = {p["course"] for p in bu_donem}
    alinan_slot = {p.get("slotId") for p in bu_donem if p.get("slotId")}
    # ★★ Faz 318 — BU DÖNEM RESMÎ DENKLİKLE ALINAN DERS DE PLAN DERSİNİ
    # KARŞILIYOR. Öneri ARC 209E'nin yerine şubesi açık olan MIM 209E'yi koyuyor
    # (Faz 117); harita yalnız aynı kodu aradığı için ARC 209E'yi bir de
    # gelecek Güz'e yazıyordu: ders iki kez, mezuniyet bir iki dönem geç.
    # Yuva (`slot_satisfied`) hangi genişletmeyle doluyorsa burada da o.
    kapanan = alinan_kodlar
    if equivalences and alinan_kodlar:
        acik_not = R.expand_with_equivalences(
            {**grades, **{k: GECER for k in alinan_kodlar}}, equivalences)[0]
        kapanan = {k for k, g in acik_not.items() if R.passed(g)} | alinan_kodlar
    for b in birimler:
        if b.ders and b.kodlar & kapanan:
            b.yer = 0
        elif b.havuz and getattr(b, "_slot", None) in alinan_slot:
            b.yer = 0

    # ---------------------------------------------- 1. mevsim ve en erken dönem
    # ★ Bu dönemin şubeleri VERİ: planı "Bahar" dese de bu Güz şubesi olan
    # ders Güz'de de açılıyor (vitrinde MAT 210E: plan 4. dönem, bu Güz iki
    # şube). Yalnız plana bakmak onu gereksiz yere bir dönem kaydırıyordu.
    acik = IST.bellek(("bu_donem_okutulan", id(con)), lambda: bu_donem_okutulan(con))
    # Faz 147 — öbür mevsimin geçen yılki şubeleri (yalnız ÖBÜR mevsim).
    _obur = {"10": "20", "20": "10"}.get(term[4:], "")
    ref_term = REC.ref_donemleri(con).get(_obur)
    ref_mevsim = _obur if ref_term else ""
    acik_ref = IST.bellek(("ref_okutulan", id(con), ref_term),
                          lambda: ref_okutulan(con, ref_term)) if ref_term else set()
    ref_brans = {k.split(" ")[0] for k in acik_ref}
    bilinmeyen_mevsim = gecmisten = 0
    # Faz 319 — programa açık dersler mevsim mevsim; denkler; havuzun mevsimleri.
    programlar = tuple(sorted({str(p.get("program") or "") for p in planlar} - {""}))

    def izinli_acik(mevsim: str) -> set[str]:
        rt = None if mevsim == term[4:] else ref_term
        if mevsim != term[4:] and not rt:
            return set()
        return IST.bellek(("programa_acik", id(con), programlar, rt),
                          lambda: programa_acik(con, programlar, rt))
    denkler = IST.bellek(("tek_ders_denkleri", id(con), len(equivalences)),
                         lambda: tek_ders_denkleri(con, equivalences)) if equivalences else {}
    mevsim_havuz = _havuz_mevsimleri(con, planlar, birimler, izinli_acik,
                                     {k for k, g in grades.items() if R.passed(g)} | alinan_kodlar)
    for b in birimler:
        plan = b._plan                                  # type: ignore[attr-defined]
        if b.donem_no:
            b.mevsim, b.mevsim_kaynagi = _mevsim(b.donem_no), "plan"
        elif b.ders:
            m = _lisans_mevsimi(con, plan.get("program", ""), b.kodlar)
            if not m:
                # ★★ Faz 125 — TAKMA ADLA (kullanıcının verisi, 29.09.2026).
                # ÇAP planı eski kodu yazıyor (BLG 317E, BLG 311E), bölümün
                # güncel lisans planı yeni kodu (BBF 302E …): mevsim plandan
                # bulunamıyor, geçmişten tahmin ediliyor ya da "her dönem
                # açılır" varsayılıyordu. Resmî denklik, kod göçü ve dil eşiyle
                # (`takma_adlar`, önşart denetiminin kabul ettikleri) aranıyor.
                adlar = set().union(*(R.takma_adlar(con, k, equivalences) for k in b.kodlar))
                if adlar - b.kodlar:
                    m = _lisans_mevsimi(con, plan.get("program", ""), adlar)
            if m:
                b.mevsim, b.mevsim_kaynagi = m, "lisans"
        if b.mevsim and b.kodlar & acik and term[4:] != b.mevsim:
            b.ek_mevsim, b.ek_mevsim_kaynagi = term[4:], "sube"
        # ★★ Faz 147 — geçen yılın öbür mevsim şubeleri: planlar susarken
        # dersin hangi yarıyılda açıldığını söylüyor (ÇAP dersi BLG 311E gibi).
        # Bu dönem şubesi + geçen yılın öbür mevsimi = iki yarıyılı da bilen tek
        # kaynak; ikisinde de varsa "her iki dönem", birinde varsa o dönem.
        if ref_mevsim and b.ders:
            bu_var, ref_var = bool(b.kodlar & acik), bool(b.kodlar & acik_ref)
            # Yokluktan sonuç yalnız branşı arşivde VARSA (arşivde olmayan
            # branşın dersi "yalnız Güz" sayılmasın).
            if bu_var and not ref_var and not any(k.split(" ")[0] in ref_brans for k in b.kodlar):
                bu_var = False
            if b.mevsim is None and not b.mevsim_kaynagi and (bu_var or ref_var):
                b.mevsim_kaynagi = "onceki"
                b.mevsim = None if (bu_var and ref_var) else (ref_mevsim if ref_var else term[4:])
            elif b.mevsim and b.mevsim != ref_mevsim and ref_var and not b.ek_mevsim:
                b.ek_mevsim, b.ek_mevsim_kaynagi = ref_mevsim, "onceki"
        # ★ Faz 58 — geçmiş: planlar susuyorsa mevsim, konuşuyorsa ek mevsim.
        # Plan ile geçmiş çelişirse ikisi de açık sayılıyor ve NOT düşülüyor —
        # hangisinin doğru olduğunu bilmiyoruz, birini seçmek uydurmak olurdu.
        # Faz 185 — istek boyunca ders başına bir kez (harita bir anlık
        # görüntüde ~60 kez kuruluyor; sonuç yalnız okunuyor).
        b.gecmis = (IST.bellek(("gecmis_mevsim", id(con), frozenset(b.kodlar)),
                               lambda k=b.kodlar: gecmis_mevsimleri(con, k))
                    if b.ders else None)
        g = (b.gecmis or {}).get("seasons") or set()
        if g and b.yer is None and b.mevsim_kaynagi != "onceki":
            if b.mevsim is None:
                b.mevsim_kaynagi = "gecmis"
                b.mevsim = next(iter(g)) if len(g) == 1 else None
                gecmisten += 1
            elif not b.ek_mevsim and (g - {b.mevsim}):
                b.ek_mevsim, b.ek_mevsim_kaynagi = next(iter(g - {b.mevsim})), "gecmis"
                gecmisten += 1
        # ★★ Faz 319 — ÖBÜR MEVSİMDE DE ALINABİLENLER. 128 programda planını
        # izleyen öğrencinin 7. yarıyılında 105 haritanın 59'u mezuniyeti geç
        # gösteriyordu: "7. yarıyıl seçmelisi" yalnız Güz'e konuyordu, oysa aynı
        # havuzun dersleri Bahar'da da açılıyor; ATA 101 yalnız Güz sayılıyordu,
        # oysa öneri onun yerine iki yarıyılda da açılan ATA 121'i veriyor.
        if b.yer is None and b.mevsim and not b.ek_mevsim:
            diger = "20" if b.mevsim == "10" else "10"
            var = izinli_acik(diger)
            if b.havuz and diger in mevsim_havuz.get(b._slot, ()):   # type: ignore[attr-defined]
                b.ek_mevsim, b.ek_mevsim_kaynagi = diger, "secenek"
            elif b.ders and var:
                denk = next((d for k in sorted(b.kodlar) for d in denkler.get(k, ()) if d in var), "")
                if denk:
                    b.ek_mevsim, b.ek_mevsim_kaynagi = diger, "denk"
        if b.ders and b.yer is None:
            for m in {b.mevsim, b.ek_mevsim} - {None}:
                var = izinli_acik(m)
                if var and b.kodlar & var:
                    if not (b.kodlar - b.es_kodlar) & var:                 # Faz 320
                        b.denk_mevsim[m] = min(b.es_kodlar & var)
                elif var:
                    denk = next((d for k in sorted(b.kodlar) for d in denkler.get(k, ()) if d in var), "")
                    if denk:
                        b.denk_mevsim[m] = denk
        if b.mevsim is None and not b.mevsim_kaynagi and b.yer is None:
            bilinmeyen_mevsim += 1
        # Anadal dersi planındaki dönemden ÖNCE konmuyor (planın sırası);
        # alttan kalan (donem_no < donem) hemen gelecek döneme.
        if donem and b.donem_no and plan.get("role") == "ANADAL":
            b.en_erken = max(1, b.donem_no - donem)

    # ---------------------------------------------- 2. zincir yüksekliği
    kod_birim = {k: b for b in birimler for k in b.kodlar}

    # ★ Faz 128 — önşart ağaçlarının kodları istek boyunca bir kez; bağımlılar
    # tek geçişte (eskiden her birim için bütün ağaçlar yeniden geziliyordu:
    # kullanıcının verisinde bir istekte 2544 çağrı, ~0,7 sn). Sıra aynı:
    # `birimler` sırası.
    agac_kodlari = IST.bellek(("agac_kodlari", id(con)), lambda: {
        k: frozenset(a.courses()) for k, a in agaclar.items() if a})
    kod_sahipleri: dict[str, list[int]] = {}
    for i, b in enumerate(birimler):
        for k in b.kodlar:
            kod_sahipleri.setdefault(k, []).append(i)
    _bagimli: dict[str, list[int]] = {}
    for j, x in enumerate(birimler):
        if not x.ders or not agaclar.get(x.ders):
            continue
        for i in {i for c in agac_kodlari.get(x.ders, ()) for i in kod_sahipleri.get(c, ())}:
            if i != j:
                _bagimli.setdefault(birimler[i].anahtar, []).append(j)

    def bagimlilar(b: Birim) -> list[Birim]:
        return [birimler[j] for j in sorted(set(_bagimli.get(b.anahtar, ())))]

    yukseklik: dict[str, int] = {}

    def yuksek(b: Birim, yol: frozenset = frozenset()) -> int:
        if b.anahtar in yukseklik:
            return yukseklik[b.anahtar]
        if b.anahtar in yol:
            return 1
        v = 1 + max((yuksek(x, yol | {b.anahtar}) for x in bagimlilar(b)), default=0)
        yukseklik[b.anahtar] = v
        return v

    for b in birimler:
        b.yukseklik = yuksek(b)
    kalan = [b for b in birimler if b.yer is None]
    # ★★ Faz 169 — değişim dersinin karşılığı AYRILIYOR: önceki bir döneme
    # konsaydı anlaşmadaki ders "karşılığı yok" görünürdü. Havuz adında her
    # girdi ayrı bir yuva alıyor.
    ayrilan: dict[int, tuple] = {}
    for t_, girdiler in sorted(degisim_t.items()):
        for e in girdiler:
            h = e["hedef"]
            b = next((x for x in kalan if id(x) not in ayrilan and (
                (x.ders and (x.ders == h or h in x.kodlar))
                or (not x.ders and x.havuz == h))), None)
            if b is not None:
                ayrilan[id(b)] = (b, e, t_)
    zincir = max((b.yukseklik for b in kalan), default=0)

    # ---------------------------------------------- 3. dönem dönem yerleştir
    # ★ Faz 106 — önşartta RESMÎ DENKLİKLER de sayılıyor (öneri motoru
    # `candidates`/`cap_blockers` gibi: `expand_with_equivalences`). Eskiden
    # harita ham transkripte bakıyordu: denklikle karşılanan ders plan slotunu
    # dolduruyor ama onu isteyen dersin önşartını açmıyordu — iki ekran farklı.
    genis, _ = R.expand_with_equivalences(grades, equivalences)
    gecilen = {c for c, g in genis.items() if R.passed(g)}
    varsayilan = set(gecilen) | alinan_kodlar
    # ★★ DIŞ ÖNŞART (24.09.2026, gerçek katalogla ölçüldü). Önşartın istediği
    # ders HİÇBİR planında yoksa (ING 201 dil dersi, MAT 210 ↔ yeni kodu gibi
    # kod göçleri — fikirler §1.1) ders eskiden HİÇ yerleşmiyordu ve tek bir
    # böyle ders bütün programın bitişini "hesaplanamadı" yapıyordu: BLG+EHB
    # öğrencisinde iki programın ikisi de. Bu dersler öğrencide çoğunlukla
    # geçilmiş, muaf ya da başka kodla alınmış. Okunamayan önşartla AYNI
    # kural: yerleşiyor, hangi dış dersin VARSAYILDIĞI derste ve varsayım
    # kutusunda yazıyor. Ancak dış ders varsayılınca da tutmuyorsa (planlı
    # bir ders eksik) ders bekliyor.
    dis = set()
    for b in birimler:
        a = agaclar.get(b.ders) if b.ders else None
        if a is not None:
            dis |= a.courses()
    dis -= set(kod_birim) | varsayilan
    # ★★ Faz 98 — PLANDAKİ DERSİN DİL EŞİ "DIŞ" DEĞİL (kullanıcı 25.09.2026:
    # "BLG 4902E'nin önşartı BLG 4901E ama sistem BLG 4901'i aldım sayıyor ve
    # ikisini aynı döneme öneriyor"). Önşart "BLG 4901 MIN BB veya BLG 4901E
    # MIN BB"; BLGE planında yalnız BLG 4901E var, Türkçe "BLG 4901" hiçbir
    # planda yok → dış sayılıp GEÇİLMİŞ varsayılıyordu ve "veya" hep
    # sağlanıyordu: BLG 4902E, BLG 4901E'den ÖNCEKİ döneme bile yerleşiyordu.
    # Dış kuralı "hiçbir planda olmayan ders" (ING 201, kod göçü) içindi;
    # katalogda eşi planda olan kod aynı dersin öbür dili — plandan alınacak.
    # ⚠️ Yalnız YERLEŞECEK birimlere bakmak yetmiyor: BLG 4901E işaretlenip
    # (geçilmiş) birim olmaktan çıkınca "BLG 4901" yine dış sayılıyordu. Bütün
    # plan kodlarına bakılıyor.
    plan_kodlari = R.plan_codes(con, *(p["planId"] for p in planlar), pools=True)
    dis = {c for c in dis if R.dil_esi(con, c) not in plan_kodlari}
    # ★ Faz 104 — aynı sebeple: beyan edilmiş kod göçünün yeni kodu plandaysa
    # eski kod "dış" değil (BLG 252E → BBF 203E). Dış sayılınca geçilmiş
    # varsayılıyor ve BBF 301E, BBF 203E'den önceki döneme yerleşebiliyordu.
    from .declared import code_migration_groups
    goc = code_migration_groups()
    dis = {c for c in dis if not ((goc.get(c, frozenset()) | goc.get(R.dil_esi(con, c) or "", frozenset()))
                                  & plan_kodlari)}
    # ★★ Faz 114 — aynı sebeple: plandaki bir dersten RESMÎ DENKLİKLE
    # kazanılan kod dış değil. Gerçek katalogda 127 lisans planında dış
    # sayılan 4294 önşart kodunun 1499'u planın kendi derslerinden denklikle
    # kazanılıyordu (BLG planı BLG 231E koyuyor, önşart "BLG 221" diyor;
    # resmî liste BLG 231 ≡ BLG 221). Dış sayılınca geçilmiş varsayılıyor,
    # ders onu açan plan dersinden ÖNCE yerleşebiliyor ve kartta yanlış bir
    # "önşart varsayıldı" yazıyordu. Artık plan dersi yerleşince görünüm
    # denkliği uyguluyor (`gorunum`), sıra kendiliğinden doğru kuruluyor.
    # ⚠️ Yalnız BELİRLİ DERS olarak yerleşecek birimlerden (`kod_birim`), plan
    # kodlarının hepsinden DEĞİL: havuz seçenekleri hiç tek tek yerleşmiyor.
    # İlk denemede havuz seçeneğinin denkliği MTO 316'yı "dış değil" yaptı,
    # ama hiçbir zaman sağlanmadı: MTO 4901/4902 yerleşemedi (IBM, MTO, ENTE).
    if equivalences:
        plan_genis = R.expand_with_equivalences({k: GECER for k in kod_birim},
                                                equivalences)[0]
        dis = {c for c in dis if c not in plan_genis
               and (R.dil_esi(con, c) or "") not in plan_genis}
    # ★★ Faz 98 — GEÇİLMİŞ DERSİN GERÇEK NOTU. Görünüm her geçilen derse "AA"
    # veriyordu; DD ile geçilmiş (ya da notsuz işaretlenip DD sayılan)
    # BLG 4901E, "MIN BB" isteyen BLG 4902E'yi açıyordu. Bu dönemin önerileri
    # gerçek notla bakıp dersi engelliyordu — iki ekran çelişiyordu. Yalnız
    # yerleştirilen (gelecekte alınacak) dersler "AA" varsayılıyor.
    gercek_not = {c: str(g).upper() for c, g in genis.items() if R.passed(g)}

    plan_yolu = {k for k, b in kod_birim.items() if b.ders}   # tek tek yerleşecekler

    _gorunum: dict = {}

    def gorunum(kodlar, varsayim=frozenset()):
        # ★ Faz 118 — aynı dönemde her birim aynı görünümü istiyor; denklik
        # genişletmesi ve önşart görünümü bir kez hesaplanıyor. Görünüm
        # yalnız OKUNUYOR (`agac.satisfied`/`missing`), paylaşmak güvenli.
        anahtar = (frozenset(kodlar), frozenset(varsayim))
        if anahtar not in _gorunum:
            _gorunum[anahtar] = _gorunum_kur(kodlar, varsayim)
        return _gorunum[anahtar]

    def _gorunum_kur(kodlar, varsayim):
        v = {c: GECER for c in kodlar}
        v.update({c: g for c, g in gercek_not.items() if c in v})
        if equivalences:                         # Faz 114: yerleşenin denkliği de
            v = R.expand_with_equivalences(v, equivalences)[0]
        # ⚠️ Dış varsayım denklikten SONRA ekleniyor: varsayılan dış dersten
        # denklik zinciri kurulmaz. Kurulsaydı HTAE'de dış JDF 122 (≡ GEO 103)
        # GEO 114E'yi, plandaki GEO 103E'den ÖNCE ve kartta hiçbir varsayım
        # yazmadan açıyordu.
        v.update({c: GECER for c in varsayim if c not in v})
        return R.prereq_view(v)

    # ★ Faz 185 — aynı ağaç aynı görünümde aynı cevabı veriyor; görünümler
    # `_gorunum`da yaşadığı için kimlikleri bu kurulum boyunca sabit.
    _sag: dict = {}

    def sagla(agac, g) -> bool:
        anahtar = (id(agac), id(g))
        if anahtar not in _sag:
            _sag[anahtar] = agac.satisfied(g)
        return _sag[anahtar]

    def onsart_tamam(b: Birim, agac) -> bool:
        if agac is None or sagla(agac, gorunum(varsayilan)):
            b.dis_onsart = []
            return True
        # ★★ Faz 114 — plan yolu ÖNCE. Önşart planın kendi dersleriyle
        # (henüz yerleşmemiş olanlar dahil) sağlanabiliyorsa dış varsayım
        # YAPILMIYOR; ders plan dersini bekliyor. Eskiden dış ders hemen
        # varsayılıyordu: BIOE'de ING 201A, planın ING 112A'sından önce
        # ("ING 101 varsayıldı"), JEO'da JEO 4901 JEO 359'dan önce yerleşiyordu.
        if sagla(agac, gorunum(varsayilan | plan_yolu)):
            return False
        if sagla(agac, gorunum(varsayilan, dis)):
            b.dis_onsart = dis_gruplari(con, agac, gorunum(varsayilan), dis)
            return True
        return False
    # ★★ Faz 85 — tahmini zorluk (not ortalamasından). Yerleşimi ETKİLEMİYOR;
    # yalnız kartta "bu dönemde kaç zor ders" okunabilsin diye taşınıyor.
    from . import notlar as ND
    _zk: dict = {}

    def zorluk_ozeti(kod):
        if not kod:
            return None
        if kod not in _zk:
            try:
                z = ND.zorluk(con, kod)
            except Exception:                                  # noqa: BLE001
                z = None
            _zk[kod] = ({k: z.get(k) for k in ("level", "label", "score", "passScore",
                                             "gradeScore", "passRate", "mean", "n",
                                             "gradeOverall", "ects", "ectsEffect",
                                             "termLabels", "lowData")}
                        if z and z.get("level") else None)
        return _zk[kod]

    # ★ Faz 102 — kalemin AKTS'si: kartta dönem zorluğu AKTS'yi yük olarak
    # topluyor. Havuz yuvasında slotun AKTS'si; bilinmiyorsa None (arayüz
    # krediden tahmin ediyor ve bunu yazıyor).
    _ak: dict = {}

    def akts_of(kod, slot=None):
        anahtar = kod or f"slot:{slot}"
        if anahtar not in _ak:
            if kod:
                _ak[anahtar] = ND.ders_aktsi(con, kod)
            elif slot:
                r = con.execute("SELECT ects FROM plan_slot WHERE id=?", (slot,)).fetchone()
                _ak[anahtar] = float(r[0]) if r and r[0] else None
            else:
                _ak[anahtar] = None
        return _ak[anahtar]

    kazanilan = POL.earned_credits(con, grades) + sum(
        float(p.get("credits") or 0) for p in bu_donem)
    donemler = [{"code": term, "label": config.donem_adi(term) or term,
                 "index": 0, "current": True, "credits": round(sum(
                     float(p.get("credits") or 0) for p in bu_donem), 1),
                 "items": [{"course": p["course"], "name": names.get(p["course"], ""),
                            "credits": p.get("credits") or 0,
                            "ects": (aktsler.get(p["course"])
                                     or akts_of(p["course"], p.get("slotId"))),  # Faz 156/102
                            "roles": [p.get("role") or ""], "pool": "",
                            # Faz 79 — havuz yuvası; istek üzerine kurulan
                            # haritalar (senaryo, ÇAP seçenekleri) geri gönderiyor.
                            "slotId": p.get("slotId") or 0,
                            "difficulty": zorluk_ozeti(p["course"])}     # Faz 85
                           for p in sorted(bu_donem, key=lambda x: x["course"])],
                 "floorGap": None}]

    # ★ Faz 58 — YAZ OKULU. Mevsim ve "plandaki dönemden önce değil" kuralı
    # yazda uygulanmıyor (yaz okulu tam da öne almak için kullanılıyor);
    # önşart ve kredi eşiği uygulanıyor. Yaz dersi, önündeki Bahar'ın
    # sırasını alıyor: bir sonraki Güz'de geçilmiş sayılıyor.
    yaz_sonuc: dict | None = None
    yaz_sinir = max(1.0, min(12.0, float(yaz_yuk or 9.0)))
    planli_yazlar: list[dict] = []

    def yaz_yerlestir(t: int, bahar: str) -> None:
        nonlocal yaz_sonuc, kazanilan
        if not yaz or yaz_sonuc is not None:
            return
        kod_yaz = bahar[:4] + "30"
        b = next((x for x in birimler if x.ders and yaz in x.kodlar), None)
        if b is None or b.yer is not None:
            yaz_sonuc = {"course": yaz, "placed": False,
                         "reason": ("planlarda kalan dersler arasında değil" if b is None
                                    else "bu dönem alınmaktadır" if b.yer == 0
                                    else "yaz okulundan önceki döneme zaten yerleşmektedir")}
            return
        agac = agaclar.get(b.ders)
        hazir = b.ders in okunamayan or onsart_tamam(b, agac)
        if not hazir or not kredi_tamam(b.ders, kazanilan):
            yaz_sonuc = {"course": b.ders, "placed": False,
                         "reason": "önşartı veya kredi eşiği o yaza kadar sağlanmamaktadır"}
            return
        b.yer = t
        varsayilan.update(b.kodlar)
        kazanilan += b.kredi
        yaz_sonuc = {"course": b.ders, "placed": True, "index": t, "code": kod_yaz,
                     "label": config.donem_adi(kod_yaz) or kod_yaz}
        donemler.append({
            "code": kod_yaz, "label": yaz_sonuc["label"], "index": t, "current": False,
            "summer": True, "credits": b.kredi, "floorGap": None,
            "items": [{"course": b.ders, "name": b.ad, "credits": b.kredi, "ects": b.akts,
                       "roles": sorted(b.roller), "pool": "", "season": "30",
                       "seasonSource": "yaz", "chain": b.yukseklik,
                       "unparsed": b.ders in okunamayan}]})

    def yaz_donemi_yerlestir(t: int, bahar: str) -> None:
        """Faz 161 — planlı yaz okulu dönemi (en çok `yaz_sinir` kredi).

        Geçmiş not dağılımında yaz okulunda açıldığı bilinen dersler önce
        yerleştirilir; yaz geçmişi olmayan dersler ancak boş kredi kalırsa
        eklenir ve `summerVerified: False` ile açıkça işaretlenir."""
        nonlocal kazanilan
        kod_yaz = bahar[:4] + "30"
        if kod_yaz not in yaz_donemleri:
            return
        adaylar = [
            b for b in birimler
            if b.yer is None and b.ders and b.ders not in sabit and id(b) not in ayrilan
            and (b.ders in okunamayan or onsart_tamam(b, agaclar.get(b.ders)))
            and kredi_tamam(b.ders, kazanilan)
        ]
        # Geçmişte yaz okulunda açılmış olanlar önce, sonra kritik yol derinliği.
        adaylar.sort(key=lambda b: (
            0 if (b.gecmis and b.gecmis.get("summer")) else 1,
            -b.yukseklik,
            b.donem_no or 99,
            b.anahtar,
        ))
        secilen_yaz: list[Birim] = []
        toplam_yaz = 0.0
        for b in adaylar:
            if toplam_yaz + b.kredi <= yaz_sinir + 1e-9:
                secilen_yaz.append(b)
                toplam_yaz += b.kredi
        if not secilen_yaz:
            return
        for b in secilen_yaz:
            b.yer = t
            varsayilan.update(b.kodlar)
        kazanilan += toplam_yaz
        etiket_yaz = config.donem_adi(kod_yaz) or kod_yaz
        belirsiz = sum(1 for b in secilen_yaz if not (b.gecmis and b.gecmis.get("summer")))
        planli_yazlar.append({"code": kod_yaz, "label": etiket_yaz,
                              "count": len(secilen_yaz), "unverified": belirsiz})
        donemler.append({
            "code": kod_yaz, "label": etiket_yaz, "index": t, "current": False,
            "summer": True, "plannedSummer": True, "credits": round(toplam_yaz, 1),
            "floorGap": None,
            "items": [{
                "course": b.ders, "name": b.ad, "credits": b.kredi,
                "ects": (b.akts if b.akts is not None
                         else akts_of(b.ders, getattr(b, "_slot", None))),
                "roles": sorted(b.roller), "pool": "", "season": "30",
                "seasonSource": "yaz", "chain": b.yukseklik,
                "unparsed": b.ders in okunamayan,
                "externalPrereq": b.dis_onsart,
                "past": gecmis_donemleri(b.gecmis),
                "difficulty": zorluk_ozeti(b.ders),
                "summerVerified": bool(b.gecmis and b.gecmis.get("summer")),
            } for b in secilen_yaz],
        })

    if term[4:] == "20":
        yaz_yerlestir(0, term)
        if yaz_donemleri:
            yaz_donemi_yerlestir(0, term)

    # ---------------------------------------------- ★★ Faz 82 — saat gerçekliği
    # Kullanıcı: "yol haritasında derslerin saatlerinin toplamı alabileceğim
    # saatlere sığmıyor gibi geldi, biraz imkânsız bir tahmin". Harita her
    # dönemi yalnız KREDİ sınırına kadar dolduruyordu; o derslerin aynı hafta
    # içinde çakışmadan alınıp alınamayacağına hiç bakmıyordu. Bu dönemin
    # şube saatleri aynı mevsimin sonraki dönemleri için en iyi bilgi
    # (İTÜ'de ders saatleri yıldan yıla çoğunlukla korunuyor) — o dönemlerde
    # bir ders ancak çakışmasız bir şube kombinasyonu varsa konuyor.
    # Saati hiç bilinmeyen ders (bu dönem şubesi yok) denetimi DARALTMIYOR:
    # bilinmeyen, bilinen gibi gösterilmez — kısıt da uydurulmaz.
    izinli = {str(p.get("program") or "").upper() for p in planlar if p.get("program")}
    _subeler: dict = {}
    # ★★ Faz 147 — öbür mevsim: geçen yılın şube saatleri (katalogda varsa).
    # Kaynak `rk`: None → bu dönemin şubeleri; dönem kodu → o dönemin arşivi.
    ref_kodu = REC.ref_donemleri(con)

    def _ham(ders: str, rk) -> list:
        if rk is None:
            return [s for s in REC.load_sections(con, ders, izinli) if s.meetings]
        return [s for s in REC.load_ref_sections(con, ders, izinli, rk) if s.meetings]

    def subeler(ders: str, rk=None) -> list:
        """Saatli şubeler; MEŞGUL saatlerinle çakışanlar sayılmıyor."""
        if (ders, rk) not in _subeler:
            hepsi = _ham(ders, rk)
            _subeler[(ders, rk)] = (hepsi, [s for s in hepsi if not any(
                REC.section_conflict(s, m) for m in mesgul)])
        return _subeler[(ders, rk)][1] if _subeler[(ders, rk)][0] else []

    def saatli(ders: str, rk=None) -> bool:
        subeler(ders, rk)
        return bool(_subeler[(ders, rk)][0])

    # ★ Haftalık saat bütçesi — BÜTÜN dönemlerde (öbür mevsimde de). Ders
    # penceresi Pzt–Cum 08:30–17:30 (2700 dk) eksi meşgul saatlerin bu
    # penceredeki kısmı. Dersin haftalık saati: bu dönem şubesi varsa en kısa
    # şubesinin toplamı, yoksa kredisi × ölçülen dakika/kredi oranı (şubesi
    # olan derslerin ortancası; ölçülemezse 60). Sığmayan ders sonraki
    # döneme — meşgul saat yoksa bu sınır pratikte hiç bağlamıyor.
    PENCERE = (510, 1050)
    bos_dk = 5 * (PENCERE[1] - PENCERE[0]) - sum(
        max(0, min(m.end, PENCERE[1]) - max(m.start, PENCERE[0]))
        for s in mesgul for m in s.meetings if 1 <= m.day <= 5)
    _dk: dict = {}

    def ders_dk(ders: str) -> int | None:
        if ders not in _dk:
            hepsi = [s for s in REC.load_sections(con, ders, izinli) if s.meetings] \
                if ders else []
            if ders and not hepsi:                 # Faz 147 — bu dönem yoksa geçen yıl
                hepsi = [s for rk in ref_kodu.values() for s in _ham(ders, rk)]
            _dk[ders] = min((sum(m.end - m.start for m in s.meetings) for s in hepsi),
                            default=None)
        return _dk[ders]

    oranlar = sorted(ders_dk(b.ders) / b.kredi for b in birimler
                     if b.ders and b.kredi and ders_dk(b.ders))
    dk_kredi = oranlar[len(oranlar) // 2] if oranlar else 60.0

    def haftalik_dk(b) -> float:
        d = ders_dk(b.ders) if b.ders else None
        return float(d) if d is not None else b.kredi * dk_kredi

    _sigar: dict = {}

    def cakismasiz(dersler: list, rk=None) -> bool:
        anahtar = (frozenset(dersler), rk)
        if anahtar in _sigar:
            return _sigar[anahtar]
        # Saatli ama meşgul saatler yüzünden HİÇ şubesi kalmayan ders: sığmaz.
        if any(saatli(d, rk) and not subeler(d, rk) for d in dersler):
            _sigar[anahtar] = False
            return False
        listeler = sorted((subeler(d, rk) for d in dersler if subeler(d, rk)), key=len)
        butce = [20000]

        def ara(i: int, secili: list) -> bool:
            if i == len(listeler):
                return True
            for s in listeler[i]:
                butce[0] -= 1
                if butce[0] < 0:
                    return True                  # bütçe bitti → bilinmiyor, kısıtlama yok
                if not any(REC.section_conflict(s, x) for x in secili):
                    secili.append(s)
                    if ara(i + 1, secili):
                        return True
                    secili.pop()
            return False

        _sigar[anahtar] = ara(0, [])
        return _sigar[anahtar]

    def alinabilir(b: Birim, t: int, kod: str, kredi_var: float) -> bool:
        if t < b.en_erken:
            return False
        if b.mevsim and kod[4:] not in (b.mevsim, b.ek_mevsim):
            return False
        if not b.ders:
            return True                      # havuz: hangi ders seçileceği bilinmiyor
        if b.ders in okunamayan:
            return True                      # önşart okunamadı — notla işaretleniyor
        if not onsart_tamam(b, agaclar.get(b.ders)):
            return False
        return kredi_tamam(b.ders, kredi_var)

    kod = term
    hep_saat, hep_butce = set(), set()          # Faz 82 — gerekçe için
    hep_zor: set = set()                        # Faz 89

    def sabit_sorunlari(b: Birim, t: int, kod: str, kredi_var: float) -> list[str]:
        """★ Faz 149 — sabitlenen ders bu dönemde neden normalde konmazdı."""
        out = []
        if b.mevsim and kod[4:] not in (b.mevsim, b.ek_mevsim):
            out.append(f"ders {'Güz' if b.mevsim == '10' else 'Bahar'} yarıyılında açılmaktadır")
        if t < b.en_erken:
            out.append("planındaki yarıyıldan önceye konmuştur")
        agac = agaclar.get(b.ders)
        if b.ders not in okunamayan and agac is not None and not onsart_tamam(b, agac):
            eksik = sorted({n.course for n in agac.missing(gorunum(varsayilan))})
            out.append("önşartı bu döneme kadar tamamlanmamaktadır"
                       + (": " + ", ".join(eksik[:3]) if eksik else ""))
        if not kredi_tamam(b.ders, kredi_var):
            out.append("kredi eşiği bu döneme kadar sağlanmamaktadır")
        return out

    def zor_mu(ders) -> bool:
        z = zorluk_ozeti(ders) if ders else None
        return bool(z and z["level"] >= 4)

    _tum_kurslar = list(con.execute("SELECT code, prereq_raw FROM course"))
    _plan_birim_kodlari = {k for b in birimler for k in b.kodlar}
    _es_harita = P.coreq_map(
        (b.ders for b in birimler if b.ders),
        (r[0] for r in _tum_kurslar),
        {r[0]: r[1] for r in _tum_kurslar if r[1]},
    )

    def _es_hazir(b: Birim, mevcut: list[Birim]) -> bool:
        if not b.ders:
            return True
        reqs = _es_harita.get(b.ders)
        if not reqs:
            return True
        alindi = gorunum(varsayilan | {k for x in mevcut for k in x.kodlar})
        for rq in reqs:
            if rq in _plan_birim_kodlari and rq not in alindi:
                return False
        return True

    def _es_sirala(liste: list[Birim]) -> list[Birim]:
        if not _es_harita or len(liste) < 2:
            return liste
        idx_of: dict[str, list[int]] = {}
        for i, b in enumerate(liste):
            for k in b.kodlar:
                idx_of.setdefault(k, []).append(i)
        n = len(liste)
        indeg = [0] * n
        deps: list[list[int]] = [[] for _ in range(n)]
        has_edge = False
        for i, b in enumerate(liste):
            if not b.ders:
                continue
            for rq in _es_harita.get(b.ders, ()):
                for j in idx_of.get(rq, ()):
                    if j != i:
                        deps[j].append(i)
                        indeg[i] += 1
                        has_edge = True
        if not has_edge:
            return liste
        import heapq
        q = [i for i in range(n) if indeg[i] == 0]
        heapq.heapify(q)
        sirali: list[Birim] = []
        seen = [False] * n
        while q:
            i = heapq.heappop(q)
            seen[i] = True
            sirali.append(liste[i])
            for nxt in deps[i]:
                indeg[nxt] -= 1
                if indeg[nxt] == 0:
                    heapq.heappush(q, nxt)
        for i in range(n):
            if not seen[i]:
                sirali.append(liste[i])
        return sirali

    for t in range(1, ufuk + 1):
        kod = sonraki_donem(kod)
        if not kalan:
            break
        if t in bos:
            # ★ Faz 61 — BOŞ DÖNEM (Erasmus, staj, izin): o dönem İTÜ dersi yok.
            # Kart takvimde KALIYOR ("boş bıraktın") — atmak planı kısa gösterirdi.
            # ÇAP tabanı eksiği burada yazılmıyor: kararı sen verdin, yönergedeki
            # istisnayı (izinli dönem) danışmanın bilir; plan onu uydurmuyor.
            # ★★ Faz 169 — değişim dönemi: öğrenim anlaşmasındaki ders, eşlendiği
            # plan dersini (ya da havuz yuvasını) bu dönemde karşılıyor.
            taninan = []
            for b, e, t_ in ayrilan.values():
                if t_ != t or b.yer is not None:
                    continue
                b.yer = t
                varsayilan |= b.kodlar
                e["placed"] = True
                taninan.append((b, e))
            kazanilan += sum(b.kredi for b, _ in taninan)
            kalan = [b for b in kalan if b.yer is None]
            donemler.append({"code": kod, "label": config.donem_adi(kod) or kod,
                             "index": t, "current": False,
                             "credits": round(sum(b.kredi for b, _ in taninan), 1),
                             "items": [{"course": b.ders, "name": b.ad, "credits": b.kredi,
                                        "roles": sorted(b.roller), "pool": b.havuz,
                                        "ects": (b.akts if b.akts is not None
                                                 else akts_of(b.ders, getattr(b, "_slot", None))),
                                        "ectsApprox": b.akts_yaklasik,
                                        "exchange": {"name": e["ad"], "ects": e["akts"]}}
                                       for b, e in taninan],
                             "floorGap": None, "skipped": True,
                             "exchange": bool(degisim_t.get(t))})
            if kod[4:] == "20" and yaz:
                yaz_yerlestir(t, kod)
                kalan = [b for b in kalan if b.yer is None]
            continue
        # ★★ Faz 149 — elle sabitlenen ders yalnız kendi dönemine konuyor.
        sabit_burada = [b for b in kalan if b.ders and sabit.get(b.ders) == t]
        uygun = [b for b in kalan if not (b.ders and b.ders in sabit) and id(b) not in ayrilan
                 and alinabilir(b, t, kod, kazanilan)]
        saat_bilinir = kod[4:] == term[4:]          # Faz 82 — aynı mevsim
        # ★★ Faz 147 — öbür mevsimde geçen yılın şubeleri varsa onlarla.
        rk = None if saat_bilinir else ref_kodu.get(kod[4:])
        if rk:
            saat_bilinir = True
        ertelenen_saat: list = []
        saat_rakip: dict = {}                   # Faz 121 — neyle çakıştı
        ertelenen_butce: list = []
        ertelenen_zor: list = []                # Faz 89
        # Öncelik: en uzun zinciri başlatan önce (kritik yol), sonra planın
        # dönem sırası, zorunlu ders seçmeli havuzdan önce.
        # ★ Faz 319 — öbür yarıyıla da konabilen ders, o yarıyılın KENDİ
        # derslerinden sonra: önce konunca yalnız Bahar'da açılan ders bir yıl
        # kayıyordu.
        for b in uygun:
            b.obur_yarida = (b.ek_mevsim == kod[4:] and b.ek_mevsim_kaynagi in ("secenek", "denk"))
        uygun.sort(key=sira_anahtari(sira))
        uygun = _es_sirala(uygun)
        secilen, toplam, cap_kredi = [], 0.0, 0.0

        def al(b: Birim, _secilen=secilen) -> None:
            nonlocal toplam, cap_kredi
            _secilen.append(b)
            toplam += b.kredi
            if "CAP" in b.roller:
                cap_kredi += b.kredi

        def zora_sigar(b: Birim, _secilen=secilen, _ert=ertelenen_zor) -> bool:
            """★ Faz 89 — senaryo: bu dönemde zor ders sınırı dolmadı mı.
            Havuz (ders belli değil) ve verisiz ders sayılmıyor — zorluğu
            bilinmeyen ders "zor" diye ertelenmez."""
            if not zor_siniri or not zor_mu(b.ders):
                return True
            if sum(1 for x in _secilen if zor_mu(x.ders)) < zor_siniri:
                return True
            _ert.append(b.ders)
            return False

        def saate_sigar(b: Birim, _secilen=secilen, _ert_butce=ertelenen_butce,
                        _saat_bilinir=saat_bilinir, _rk=rk,
                        _ert_saat=ertelenen_saat, _rakip=saat_rakip) -> bool:
            """Faz 82 — b eklenince (1) haftalık saat bütçesi aşılmıyor mu,
            (2) aynı mevsimde çakışmasız program kurulabiliyor mu."""
            if sum(haftalik_dk(x) for x in _secilen) + haftalik_dk(b) > bos_dk + 1e-9:
                _ert_butce.append(b.ders or b.havuz)
                return False
            if not _saat_bilinir or not b.ders or not saatli(b.ders, _rk):
                return True
            ok = cakismasiz([x.ders for x in _secilen if x.ders and saatli(x.ders, _rk)]
                            + [b.ders], _rk)
            if not ok:
                _ert_saat.append(b.ders)
                # ★ Faz 121 — "neyle?" (kullanıcı: "GEO 307E ... ile ne
                # çakışıyor"). Bütün şubeleri b'nin bütün şubeleriyle çakışan,
                # yani b ile ASLA birlikte alınamayan dersler yazılıyor. Tek
                # başına zorunlu çakışma yoksa (üçlü kombinasyon) liste boş
                # kalıyor ve kart yalnız "saat çakışması" diyor.
                _rakip[b.ders] = sorted(
                    x.ders for x in _secilen if x.ders and saatli(x.ders, _rk)
                    and all(REC.section_conflict(p, q)
                            for p in subeler(b.ders, _rk) for q in subeler(x.ders, _rk)))
            return ok

        # ★★ Faz 149 — sabitlenenler ÖNCE ve koşulsuz; tutmayanlar yazılıyor.
        sabit_sorun: dict = {}
        for b in sabit_burada:
            sabit_sorun[b.ders] = sabit_sorunlari(b, t, kod, kazanilan)
            al(b)
        donem_sorun = []
        if sabit_burada and toplam > max_load + 1e-9:
            donem_sorun.append(f"sabitlenen derslerle dönem {toplam:g} kredi; "
                               f"sınır {max_load:g} kredidir")
        if sabit_burada and saat_bilinir:
            saatliler = [b.ders for b in sabit_burada if saatli(b.ders, rk)]
            if len(saatliler) > 1 and not cakismasiz(saatliler, rk):
                donem_sorun.append("sabitlenen dersler arasında çakışmasız şube kombinasyonu yoktur")
        # İki geçiş: ÇAP yarıyıl tabanı varsa önce ÇAP dersleri TABAN
        # DOLANA KADAR (öncelik sırasıyla), sonra herkes öncelik sırasıyla.
        # Hepsini ÇAP'a vermek anadalın kritik yolunu gereksiz geciktirirdi.
        if taban:
            # ★★ Faz 122 — taban geçişi saate bakmadan en öndeki ÇAP dersini
            # alıyordu. Kullanıcının verisinde (HTAE + BLG ÇAP) 2027-2028 Güz
            # tabanı BLG 223E ile dolduruluyordu; BLG 223E'nin tek saati GEO
            # 227E ve GEO 403E'nin tek saatleriyle çakışıyor ve ikisi bir yıl
            # kayıyordu. Oysa aynı dönemin öbür ÇAP dersleri (BLG 335E, 4901E,
            # 317E) tabanı dolduruyordu. Artık önce, sırada DAHA ÖNDEKİ bir
            # dersle kesin çakışmayan ÇAP dersleri; taban yine dolmuyorsa eski
            # kural (taban yönergeden, önce o).
            def one_engel(b: Birim, _saat_bilinir=saat_bilinir,
                          _rk=rk, _uygun=uygun) -> bool:
                if not _saat_bilinir or not b.ders or not saatli(b.ders, _rk):
                    return False
                for x in _uygun:
                    if x is b:
                        return False
                    if ("CAP" not in x.roller and x.ders and saatli(x.ders, _rk)
                            and all(REC.section_conflict(p, q) for p in subeler(b.ders, _rk)
                                    for q in subeler(x.ders, _rk))):
                        return True
                return False
            for gecis in ((True, False) if taban_saatli else (False,)):
                for b in uygun:
                    if cap_kredi + 1e-9 >= taban.minimum:
                        break
                    if ("CAP" in b.roller and b not in secilen
                            and (not gecis or not one_engel(b))
                            and _es_hazir(b, secilen)
                            and toplam + b.kredi <= max_load + 1e-9
                            and zora_sigar(b) and saate_sigar(b)):
                        al(b)
        for b in uygun:
            if (b not in secilen and b.ders not in ertelenen_saat
                    and _es_hazir(b, secilen)
                    and toplam + b.kredi <= max_load + 1e-9
                    and zora_sigar(b) and saate_sigar(b)):
                al(b)
        for b in secilen:
            b.yer = t
            varsayilan |= b.kodlar
        hep_saat.update(ertelenen_saat)
        hep_butce.update(x for x in ertelenen_butce if x)
        hep_zor.update(ertelenen_zor)
        kazanilan += toplam
        kalan = [b for b in kalan if b.yer is None]
        # Taban eksiği yalnız ÇAP SÜRERKEN söyleniyor: son ÇAP döneminde
        # kalan kredi tabanın altındaysa fazlasını almak zaten imkânsız.
        cap_kalan = any("CAP" in b.roller for b in kalan)
        donemler.append({
            "code": kod, "label": config.donem_adi(kod) or kod, "index": t,
            "current": False, "credits": round(toplam, 1),
            "items": [{"course": b.ders, "name": b.ad, "credits": b.kredi,
                       "ects": (b.akts if b.akts is not None
                                else akts_of(b.ders, getattr(b, "_slot", None))),  # Faz 156/102
                       "ectsApprox": b.akts_yaklasik,
                       "roles": sorted(b.roller), "pool": b.havuz,
                       "season": b.mevsim, "seasonSource": b.mevsim_kaynagi,
                       "alsoSeason": b.ek_mevsim,
                       "alsoSeasonSource": b.ek_mevsim_kaynagi,
                       "openAs": b.denk_mevsim.get(kod[4:], ""),           # Faz 319
                       "openAsTwin": b.denk_mevsim.get(kod[4:]) in b.es_kodlar,   # Faz 320
                       "chain": b.yukseklik,
                       "unparsed": b.ders in okunamayan,
                       "externalPrereq": b.dis_onsart,
                       "past": gecmis_donemleri(b.gecmis),                 # Faz 83
                       "difficulty": zorluk_ozeti(b.ders),                 # Faz 85
                       "pinned": b.ders in sabit_sorun,                    # Faz 149
                       "pinIssues": sabit_sorun.get(b.ders) or []}
                      for b in secilen],
            "pinIssues": donem_sorun,                                     # Faz 149
            # Faz 82 — saat denetimi: "var" (aynı mevsim, çakışmasız program
            # bulundu) / "yok" (öbür mevsim, saat bilinmiyor).
            # Faz 147 — "onceki": öbür mevsim, geçen yılın şube saatleriyle.
            "timeCheck": ("onceki" if rk else "var") if saat_bilinir else "yok",
            "timeSource": (config.donem_adi(rk) or rk) if rk else None,
            "timeDeferred": sorted(set(ertelenen_saat)),
            "timeDeferredWith": {k: v for k, v in saat_rakip.items() if v},   # Faz 121
            "hourDeferred": sorted(set(x for x in ertelenen_butce if x)),
            "hardDeferred": sorted(set(ertelenen_zor)),                   # Faz 89
            "weeklyMinutes": round(sum(haftalik_dk(b) for b in secilen)),
            "availableMinutes": bos_dk,
            # ÇAP tabanı tutmuyorsa SÖYLENİYOR (yeterli alınabilir ÇAP dersi yok).
            "floorGap": (round(taban.minimum - cap_kredi, 1)
                         if taban and cap_kalan and cap_kredi < taban.minimum else None),
        })
        if kod[4:] == "20" and yaz:
            yaz_yerlestir(t, kod)
            kalan = [b for b in kalan if b.yer is None]
        if kod[4:] == "20" and yaz_donemleri:
            yaz_donemi_yerlestir(t, kod)
            kalan = [b for b in kalan if b.yer is None]

    # ---------------------------------------------- 4. yerleşmeyenler — sebebiyle
    yerlesmeyen = []
    for b in kalan:
        sebep = f"{ufuk} dönem içinde yerleştirilemedi"
        agac = agaclar.get(b.ders) if b.ders else None
        if agac is not None:
            eksik = sorted({n.course for n in agac.missing(gorunum(varsayilan))})
            # Faz 98: eksik ders GEÇİLMİŞ ama notu yetmiyorsa bunu söyle —
            # "planlarda bulunmayan" demek yanlış olurdu.
            notu_yetmeyen = sorted(c for c in eksik if c in gercek_not)
            if notu_yetmeyen:
                need = {n.course: n.min_grade for n in agac.missing(gorunum(varsayilan))}
                sebep = ("önşartın istediği not sağlanmamaktadır: " + ", ".join(
                    f"{c} (en az {need.get(c) or 'DD'}, kayıtlı not {gercek_not[c]})"
                    for c in notu_yetmeyen[:3])
                    + ". Notu girilmemiş ders DD sayılır; notunuzu girerseniz "
                      "harita yeniden hesaplanır")
                eksik = []
            if eksik:
                # Faz 82 — önşart PLANDA ama kendisi yerleştirilemediyse bu
                # "planlarda bulunmayan" değil (meşgul saatlerle görülen hata).
                kalan_kod = {k for x in kalan for k in x.kodlar}
                if set(eksik) <= kalan_kod:
                    sebep = ("önşartı yerleştirilemeyen ders(ler)e bağlıdır: "
                             + ", ".join(eksik[:4]))
                else:
                    sebep = ("önşartı planlarda bulunmayan ders(ler)dir: "
                             + ", ".join(eksik[:4]))
        if b.ders and not kredi_tamam(b.ders, kazanilan):
            sebep = "kredi eşiği sağlanmamaktadır"
        # ★ Faz 82 — saat gerekçeleri, en somutundan.
        elif b.ders and mesgul and saatli(b.ders) and not subeler(b.ders):
            sebep = ("bu dönemin bütün şubeleri meşgul saatlerinizle çakışmaktadır; "
                     "ders saatleri yıldan yıla korunursa aynı yarıyılda da alınamaz")
        elif b.ders and b.ders in hep_saat:
            sebep = "her denendiği dönemde öbür derslerle saat çakışması oluşmaktadır"
        elif (b.ders or b.havuz) in hep_butce:
            sebep = "haftalık boş saat (meşgul saatler dışında) yetmemektedir"
        elif b.ders and b.ders in hep_zor:
            sebep = (f"dönem başına en çok {zor_siniri} zor ders senaryosunda "
                     f"{ufuk} dönem içinde yerleştirilememiştir")
        if b.ders and b.ders in sabit:
            # ★ Faz 149 — sabitlenen dönem boşsa ya da ufkun dışındaysa.
            sebep = ("sabitlediğiniz dönem boş bırakılmıştır" if sabit[b.ders] in bos
                     else "sabitlediğiniz dönem planlama ufkunun dışındadır")
        yerlesmeyen.append({"course": b.ders, "name": b.ad, "pool": b.havuz,
                            "credits": b.kredi, "roles": sorted(b.roller),
                            "reason": sebep})

    # ---------------------------------------------- 5. program başına bitiş
    # Anadalın PLANDAKİ bitişi: planın son dönemi − bulunduğun dönem. Dönem
    # bilinmiyorsa hesaplanmıyor (tahmin etmiyoruz).
    kodlar_sirali = [term]
    for _ in range(ufuk):
        kodlar_sirali.append(sonraki_donem(kodlar_sirali[-1]))

    def etiket(i: int) -> dict:
        return {"index": i, "code": kodlar_sirali[i],
                "label": config.donem_adi(kodlar_sirali[i]) or kodlar_sirali[i]}

    programlar, ortaklar = [], []
    for plan in planlar:
        rol = plan["role"]
        onun = [b for b in birimler if rol in b.roller]
        kalmayan = [b for b in onun if b.yer is None]
        son = max((b.yer for b in onun if b.yer is not None), default=None)
        son_donem = None
        if rol == "ANADAL" and donem:
            son_donem = con.execute("SELECT MAX(term_no) FROM plan_slot WHERE plan_id=?",
                                    (plan["planId"],)).fetchone()[0]
        nominal = (etiket(max(0, son_donem - donem))
                   if son_donem and 0 <= son_donem - donem <= ufuk else None)
        # ★ Faz 63 — ortak programda bitiş, plandaki bitiş ve yarıyıl YOK:
        # ortak üniversitedeki dönemler bilinmiyor; son İTÜ dersini mezuniyet
        # gibi göstermek (ve azami süreye vurmak) uydurma olurdu.
        ortak = ortak_program(con, plan.get("program", ""))
        if ortak:
            ortaklar.append(ortak)
        # Ortak program (UOLP) / 30% İngilizce projeksiyonu
        ing_proj = None
        if rol == "ANADAL" and not str(plan.get("program") or "").upper().endswith("E"):
            ing_plan = round(sum(
                b.kredi for b in onun
                if b.ders and R.ingilizce_ders_mi(b.ders) and b.yer is not None
            ), 1)
            ing_proj = {"plannedFuture": ing_plan}
        programlar.append({
            "role": rol, "label": plan.get("label") or rol,
            "nominal": None if ortak else nominal,
            "program": plan.get("program", ""),
            "remaining": len(onun), "remainingCredits": round(sum(b.kredi for b in onun), 1),
            # Faz 156 — kalan AKTS; bilinmeyen tahmin edilmiyor, sayısı ayrı.
            "remainingEcts": round(sum(b.akts or 0 for b in onun), 1),
            "remainingEctsUnknown": sum(1 for b in onun if not b.akts),
            "remainingEctsApprox": any(b.akts_yaklasik for b in onun),   # Faz 257
            "finish": None if ortak or kalmayan or son is None else etiket(son),
            "jointDegree": ortak,
            # Faz 59 — bitişin öğrencinin kaçıncı yarıyılı olduğu (yaz sayılmıyor;
            # bu dönem = `donem`). Dönem bilinmiyorsa None — tahmin yok.
            "finishSemester": (donem + son if donem and not ortak and not kalmayan
                               and son is not None else None),
            "unplaced": len(kalmayan),
            # Dış önşartı VARSAYILARAK yerleşen ders sayısı — bitiş buna bağlı.
            "externalAssumed": sum(1 for b in onun if b.yer not in (None, 0) and b.dis_onsart),
            "chain": max((b.yukseklik for b in onun if b.yer != 0), default=0),
            **({"englishProjected": ing_proj} if ing_proj is not None else {}),
        })

    # En uzun zincirin kendisi — "neden bu kadar sürüyor"un cevabı.
    en_uzun = []
    bas = max((b for b in birimler if b.yer != 0), key=lambda b: b.yukseklik, default=None)
    while bas is not None and bas.ders:
        en_uzun.append(bas.ders)
        sonraki = [x for x in bagimlilar(bas) if x.yer != 0]
        bas = max(sonraki, key=lambda b: b.yukseklik, default=None)

    # Bu dönem alınmayan, arkasından zincir gelen dersler — "bu dönem
    # alırsan ne değişir" sorusunun adayları (çağıran yeniden kurup ölçüyor).
    baslar = [{"course": b.ders, "chain": b.yukseklik, "roles": sorted(b.roller),
               "credits": b.kredi}
              for b in sorted(birimler, key=lambda b: -b.yukseklik)
              if b.ders and b.yer != 0]

    varsayimlar = [
        "Planlanan her dersin ilk denemede başarıyla tamamlanacağı varsayılmıştır.",
        f"Bu dönem: {bu_donem_kaynagi or 'seçili program'} alınmış kabul edilmiştir.",
        f"Her dönem en fazla {max_load:g} kredi ({yuk_notu}) alınacağı varsayılmıştır; "
        "GNO değiştiğinde sınır da değişebilir.",
        "Derslerin, plandaki dönemin yarıyılında açılacağı varsayılmıştır (tek dönem: Güz, "
        "çift dönem: Bahar); ÇAP/yandal dersinin yarıyılı ilgili programın lisans planından "
        "alınmıştır. Bu dönem şubesi bulunan dersin bu yarıyılda da açılacağı kabul edilmiştir.",
        f"Saat çakışması: {config.donem_adi(term).split()[-1] if config.donem_adi(term) else 'bu'} "
        "dönemlerinde bu dönemin şube saatleri esas alınarak her döneme çakışmasız bir "
        "programın kurulabileceği dersler konmuştur (ders saatlerinin yıldan yıla korunduğu "
        "varsayılmıştır); " + (
            f"öbür yarıyılda en son şube saatleri ({config.donem_adi(ref_kodu[obur]) or ref_kodu[obur]}) "
            "esas alınmıştır; bu şubeler yeni dönemde değişebilir. "
            if (obur := ("20" if term[4:] == "10" else "10")) in ref_kodu
            else "öbür yarıyılın saatleri bilinmediğinden orada denetlenmemiştir. ")
        + "Kontenjan dikkate alınmamıştır. Yaz okulu hesaba katılmamıştır.",
        *([f"Meşgul saatleriniz (haftada {round((2700 - bos_dk) / 60)} saat, "
           "Pzt–Cum 08:30–17:30 içinde) dikkate alınmıştır: bu saatlerle çakışan şubeler "
           "sayılmamış, her dönemin ders saati kalan boş saatlere sığdırılmıştır."]
          if mesgul else []),
        "Seçmeli havuzdan hangi dersin seçileceği bilinmediğinden havuz dersleri için önşart "
        "aranmamıştır.",
        "Derslerin yanındaki \u201cgeçmişte\u201d bilgisi OBS not dağılımından türetilmiştir; "
        "yalnızca not açıklanmış dönemleri gösterir ve az öğrencili dönem çoğunlukla tekrar "
        "veya bütünleme sınıfıdır. Doğruluğu belirsizdir: dersin ileride aynı dönemlerde "
        "açılacağı kesin değildir.",
    ]
    dis_var = [b for b in birimler if b.yer not in (None, 0) and b.dis_onsart]
    if dis_var:
        ornek = sorted({k for b in dis_var for k in b.dis_onsart})[:4]
        varsayimlar.append(
            f"{len(dis_var)} dersin önşartı planlarında olmayan derslerden "
            f"({', '.join(ornek)}{'…' if len({k for b in dis_var for k in b.dis_onsart}) > 4 else ''})"
            "; bu derslerin başarıldığı, muaf olunduğu veya başka bir kodla alındığı "
            "varsayılmıştır. Aksi durumda transkripte eklenmesi veya danışmana danışılması "
            "önerilir.")
    if bos:
        varsayimlar.append(
            f"{len(bos)} dönem boş bırakılmıştır (Erasmus/staj/izin): bu dönemlerde İTÜ "
            "dersi planlanmamış ve dönemler yarıyıl sayısına dahil edilmiştir. Kayıt dondurma "
            "yarıyıl sayısına dahil edilmeyebilir; yurt dışında alınan derslerin denkliği bu "
            "hesapta yer almamaktadır.")
    if zor_siniri:
        varsayimlar.append(
            f"Her döneme en çok {zor_siniri} zor ders (tahmini zorluk 10 üzerinden 6 ve "
            "üstü) konmuştur; fazlası sonraki uygun döneme bırakılmıştır. Zorluk geçmiş not "
            "dağılımından tahmindir; zorluğu bilinmeyen dersler ve seçmeli havuzlar sınıra "
            "sayılmamıştır.")
    if gecmisten:
        varsayimlar.append(
            f"{gecmisten} dersin açıldığı yarıyıl geçmiş not dağılımından belirlenmiştir: "
            f"yalnızca düzenli bir sınıfın (en az {GECMIS_TABAN} öğrenci ve o yılın en "
            f"kalabalık yarıyılının %{GECMIS_ORAN * 100:.0f}'i) bulunduğu yarıyıl esas "
            "alınmıştır. Dersin geçen yıl açılmış olması bu yıl da açılacağı anlamına gelmez.")
    if ortaklar:
        varsayimlar.append(
            f"⚠ Ortak program (UOLP · {', '.join(ortaklar)}): planda yalnızca İTÜ'de alınan "
            "dersler yer almaktadır; ortak üniversitedeki dönemler bu veride bulunmamaktadır. "
            "Dersler ardışık İTÜ dönemlerine yerleştirilmiş, bitiş tahmini yapılmamıştır. "
            "Hangi yarıyılların İTÜ'de geçeceği için danışmanınıza başvurunuz.")
    if planli_yazlar:
        belirsiz_top = sum(y["unverified"] for y in planli_yazlar)
        varsayimlar.append(
            f"Planlı yaz okulu ({', '.join(y['label'] for y in planli_yazlar)}): "
            f"her yaz en çok {yaz_sinir:g} kredi alınacağı varsayılmıştır; geçmişte "
            "yaz okulunda açıldığı bilinen dersler önceliklidir."
            + (f" ⚠ {belirsiz_top} dersin geçmiş yaz okulu kaydı bulunmamaktadır; "
               "açılıp açılmayacağı kesin değildir." if belirsiz_top else ""))
    obur_yari = sum(1 for d in donemler if not d.get("summer") for b in birimler
                    if d["index"] and b.yer == d["index"] and d["code"][4:] == b.ek_mevsim
                    and b.ek_mevsim_kaynagi in ("secenek", "denk"))
    if obur_yari:
        varsayimlar.append(f"{obur_yari} ders plandakinden öbür yarıyıla konmuştur; seçmeli havuzunda "
                           "veya resmî denkliğinde o yarıyılda da programınıza açık şube bulunmaktadır.")
    if bilinmeyen_mevsim:
        varsayimlar.append(f"⚠ {bilinmeyen_mevsim} dersin açıldığı yarıyıl hiçbir planda ve "
                           "geçmiş not dağılımında bulunamamıştır; bu derslerin her dönem "
                           "açılacağı varsayılmıştır.")
    return {
        "term": term, "maxLoad": max_load, "source": bu_donem_kaynagi,
        # ⚠️ Boş dönem ATILMIYOR (yalnız sondakiler): Bahar'da açılan bir dersi
        # bekleyen Güz dönemi planın bir parçası — atmak takvimi olduğundan
        # kısa gösterirdi.
        "terms": _akts_toplamlari(_sondaki_boslari_at(donemler)),
        "programs": programlar, "unplaced": yerlesmeyen,
        "chain": zincir, "longest": en_uzun, "heads": baslar,
        "unknownSeason": bilinmeyen_mevsim,
        "summer": yaz_sonuc,
        "plannedSummers": planli_yazlar,
        "summerInternshipNote": bool(planli_yazlar),
        # Geçmişte YAZ okulunda gerçekten açılmış, bu dönem alınmayan dersler —
        # "yazın alırsan ne değişir" sorusunun adayları (çağıran ölçüyor).
        "summerCandidates": [
            {"course": b.ders, "name": b.ad, "credits": b.kredi, "chain": b.yukseklik,
             "roles": sorted(b.roller), "history": b.gecmis["summer"]}
            for b in sorted(birimler, key=lambda b: (-b.yukseklik, b.anahtar))
            if b.ders and b.yer != 0 and b.gecmis and b.gecmis["summer"]],
        "floor": ({"minimum": taban.minimum, "verified": taban.verified}
                  if taban else None),
        "exchange": [{k: e.get(k) for k in ("donem", "akts", "hedef", "ad", "t", "placed")}
                     for e in degisim],                                     # Faz 169
        "assumptions": varsayimlar,
    }


# ★★ FAZ 158 — YOL HARİTASINDAKİ BİR DÖNEMİN OLASI HAFTALIK PROGRAMI.
# Kullanıcı 03.12.2026: "can you also add the ability to click in roadmap for
# a possible weekly schedule for next semesters". Harita bir dönemin dersleri
# için çakışmasız bir şube kombinasyonu olup olmadığına zaten bakıyor (Faz 82,
# 147); bu işlev o kombinasyonun KENDİSİNİ döndürüyor. Kaynak haritanınkiyle
# aynı: aynı mevsimse bu dönemin şubeleri, öbür mevsimse geçen yılın arşivi.
# Bu bir TAHMİN — şubeler o dönem yeniden ilan edilecek; ekranda yazıyor.
OLASI_BUTCE = 20000


def olasi_program(con: sqlite3.Connection, term: str, kod: str, dersler: Iterable[str],
                  izinli: set[str], mesgul: Iterable = (),
                  denkler: dict[str, list[str]] | None = None) -> dict:
    """`kod` döneminde `dersler` için çakışmasız (ya da en çok dersi
    yerleştiren) bir şube kombinasyonu.

    Dönüş: `{"source": "bu" | "onceki" | None, "refTerm", "sections":
    [{course, crn, method, meetings: [{day, start, end, room, building}],
    for?}], "noTime": [saati bilinmeyen dersler], "clash": [sığmayan dersler],
    "substitutes": [{course, with}], "triedEquivalents": {ders: [denkler]},
    "complete": bool}`. Meşgul saatlerle
    çakışan şube kullanılmıyor.

    ★ Faz 160 — `denkler` (hedef → resmî tek kaynaklı denkleri): şube saati
    bilinmeyen bir dersin yerine, saati bilinen bir denk dersin şubeleri
    aday oluyor. Hangi denk seçileceğine arama karar veriyor (öbür derslerle
    çakışmayan); seçilen şubede `for` asıl dersi, `substitutes` eşleşmeyi
    söylüyor. Dönemde zaten olan ders denk olarak kullanılmıyor.
    """
    dersler = list(dict.fromkeys(d for d in dersler if d))
    mesgul = list(mesgul)
    denkler = denkler or {}
    if kod[4:] == term[4:]:
        kaynak, rk = "bu", None
    else:
        rk = REC.ref_donemleri(con).get(kod[4:])
        kaynak = "onceki" if rk else None
    out = {"source": kaynak, "refTerm": rk, "sections": [], "noTime": [], "clash": [],
           "substitutes": [], "triedEquivalents": {}, "complete": False}
    if kaynak is None:
        out["noTime"] = dersler
        return out

    def subeler(ders):
        ham = (REC.load_sections(con, ders, izinli) if rk is None
               else REC.load_ref_sections(con, ders, izinli, rk))
        return [s for s in ham if s.meetings
                and not any(REC.section_conflict(s, m) for m in mesgul)], bool(
            [s for s in ham if s.meetings])

    adaylar = []
    denenen: dict[str, list[str]] = {}           # saati bilinen denkleri
    for d in dersler:
        liste, saatli = subeler(d)
        if not liste and not saatli:
            # Saati bilinmiyor: denklerinden saati bilinenler aday.
            for k in dict.fromkeys(denkler.get(d, ())):
                if k in dersler:
                    continue
                dl, ds = subeler(k)
                liste += dl
                saatli = saatli or ds
                if ds:
                    denenen.setdefault(d, []).append(k)
        if liste:
            adaylar.append((d, liste))
        elif saatli:
            out["clash"].append(d)               # yalnız meşgul saatlerle çakışan şubeler
        else:
            out["noTime"].append(d)
    adaylar.sort(key=lambda x: len(x[1]))
    en_iyi: list = []
    butce = [OLASI_BUTCE]

    def puan(secim: list) -> tuple[int, int]:
        return len(secim), -sum(1 for d, x in secim if x.course != d)

    def ara(i: int, secili: list) -> None:
        """En çok dersi yerleştiren kombinasyon; eşitlikte DENK yerine asıl
        dersi yerleştiren (denk ders, asıl dersi yerinden etmesin). Hepsi
        sığınca durur. `secili`: (asıl ders, şube) çiftleri."""
        if puan(secili) > puan(en_iyi):
            en_iyi[:] = list(secili)
        tavan = len(secili) + (len(adaylar) - i)
        if (i == len(adaylar) or butce[0] <= 0 or len(en_iyi) == len(adaylar)
                or tavan < len(en_iyi) or (tavan == len(en_iyi) and not puan(en_iyi)[1])):
            return
        asil = adaylar[i][0]
        for s in adaylar[i][1]:
            butce[0] -= 1
            if not any(s.course == x.course or REC.section_conflict(s, x)
                       for _, x in secili):
                secili.append((asil, s))
                ara(i + 1, secili)
                secili.pop()
                if len(en_iyi) == len(adaylar):
                    return
        ara(i + 1, secili)                       # bu ders sığmıyor: onsuz dene

    ara(0, [])
    yer = {d for d, _ in en_iyi}
    out["clash"] += [d for d, _ in adaylar if d not in yer]
    out["complete"] = not out["clash"] and not out["noTime"]
    # Yerleşemeyen dersin denendiği denkler: "çakışıyor" derken neyin
    # denendiğini söylemek için.
    out["triedEquivalents"] = {d: denenen[d] for d in out["clash"] if d in denenen}
    out["substitutes"] = [{"course": d, "with": s.course}
                          for d, s in sorted(en_iyi, key=lambda x: x[0]) if s.course != d]
    out["sections"] = [{
        "course": s.course, "crn": s.crn, "method": s.method,
        "meetings": [{"day": m.day, "start": m.start, "end": m.end,
                      "room": m.room, "building": m.building} for m in s.meetings],
        **({"for": d} if s.course != d else {}),
    } for d, s in sorted(en_iyi, key=lambda x: x[1].course)]
    return out
