"""★★ FAZ 199 — GEÇİŞ İNTİBAKI: yatay geçiş / DGS ile gelen öğrencinin eski
derslerini İTÜ planına eşleştirme önerisi.

Kaynak: **İTÜ Muafiyet ve İntibak İşlemleri Yönergesi** (Senato 26.05.2017 /
653, son değişiklik 25.06.2026 / 915) ve ekindeki **Not Dönüşüm Tablosu**
(Senato 28.09.2023 / 845). İkisi de
https://www.sis.itu.edu.tr/TR/mevzuat/ altında; 09.12.2026'da cihaz
tarayıcısıyla okundu.

Denetlenen hükümler:

* 5/1, 6/2 başvuru İTÜ'de ders almaya başlamadan önce; sonradan yapılamaz,
* 5/6, 8/3 ön lisansta alınan dersler MAT, FIZ, KIM, ING havuz derslerine
            sayılmaz (DGS),
* 5/7      ATA ve TUR hariç en çok 5 akademik yıl önce alınmış olmalı,
* 6/3      ATA/TUR hariç kredi **eşit ya da yüksek**; zorunlu/seçmeli ve dil
           fark etmez; içerik uyumu komisyonca incelenir,
* 6/4      ATA/TUR: kredi aranmaz, not CC ya da üstü,
* 6/7      not tabloya göre **CC ya da üstü**; kredisiz (BL) derse BL/Geçti
           kabul; adın aynı olması gerekmez,
* 6/8      birden çok ders bir derse sayılırsa ağırlıklı ortalaması alınır,
* 6/9      bir ders birden çok derse sayılmaz (Fizik ve Kimya teori + lab
           hariç),
* 6/11     muaf kredi planın toplam kredisinin **%50**'sini geçemez; aşarsa
           en yüksek nottan başlanır, eşitse kredisi yüksek olan.

⚠️ Karar komisyonun ve yönetim kurulunun: bu modül yalnız ADAY eşleşme ve
kural denetimi üretir. İçerik uyumunu ad benzerliğinden tahmin eder.

Saf modül: plan satırlarını çağıran verir. Tarayıcıda da (Pyodide) çalışır.
"""
from __future__ import annotations

import re
import unicodedata

KAYNAK = "İTÜ Muafiyet ve İntibak İşlemleri Yönergesi (Senato 26.05.2017/653, değ. 25.06.2026/915)"
AZAMI_ORAN = 0.5            # md. 6/11
AZAMI_YIL = 5               # md. 5/7
ASGARI = "CC"               # md. 6/7
DGS_YASAK = ("MAT", "FIZ", "KIM", "ING")      # md. 5/6, 8/3
SURESIZ = ("ATA", "TUR")                      # md. 5/7, 6/3–6/4

NOT_DEGERI = {"AA": 4.0, "BA+": 3.75, "BA": 3.5, "BB+": 3.25, "BB": 3.0, "CB+": 2.75,
              "CB": 2.5, "CC+": 2.25, "CC": 2.0, "DC+": 1.75, "DC": 1.5, "DD+": 1.25,
              "DD": 1.0, "FF": 0.0}
# Not Dönüşüm Tablosu: 4'lük aralıkların alt sınırı (yukarıdan aşağı).
_DORTLUK = [(4.0, "AA"), (3.75, "BA+"), (3.5, "BA"), (3.25, "BB+"), (3.0, "BB"),
            (2.75, "CB+"), (2.5, "CB"), (2.25, "CC+"), (2.0, "CC"), (1.75, "DC+"),
            (1.5, "DC"), (1.25, "DD+"), (1.0, "DD")]
_BESLIK = {5: "AA", 4: "BB", 3: "CB", 2: "CC", 1: "DC"}
_SOZEL = {"excellent": "AA", "very good": "BA", "good": "BB", "good-satisfactory": "CB",
          "satisfactory": "CC", "satisfactory-pass": "DC", "pass": "DD", "fail": "FF"}
_BASARILI = {"bl", "başarılı", "basarili", "geçti", "gecti", "g", "p", "s", "passed"}


def itu_notu(deger: str, olcek: str = "harf") -> str | None:
    """Eski kurumun notu → İTÜ harf notu (Not Dönüşüm Tablosu). "BL" =
    başarılı (kredisiz ders). Çevrilemiyorsa None (md. 5/3: işlem yapılmaz)."""
    s = str(deger or "").strip()
    if not s:
        return None
    k = s.upper().replace(" ", "")
    if k in NOT_DEGERI:
        return k
    if s.lower() in _BASARILI:
        return "BL"
    if s.lower() in _SOZEL:
        return _SOZEL[s.lower()]
    try:
        x = float(s.replace(",", "."))
    except ValueError:
        return None
    if olcek == "5":
        return _BESLIK.get(int(x)) if x == int(x) else None
    if olcek == "4" or (olcek == "harf" and 0 <= x <= 4):
        if x > 4:
            return None
        return next((h for alt, h in _DORTLUK if x + 1e-9 >= alt), "FF")
    return None       # 100'lük: güncel YÖK tablosu gerekir; belgedeki 4'lük karşılığı girilmeli


def gecer_mi(harf: str | None) -> bool:
    return harf == "BL" or (harf in NOT_DEGERI and NOT_DEGERI[harf] >= NOT_DEGERI[ASGARI])


# ------------------------------------------------------------- girdi
_KOD = re.compile(r"^[A-ZÇĞİÖŞÜ]{2,5}\s?\d{3,4}[A-Z]{0,2}$")
_YIL = re.compile(r"^(19|20)\d\d(\s*[-/]\s*(19|20)?\d\d)?$")


def satirlari_oku(metin: str) -> list[dict]:
    """Yapıştırılan transkript satırları: sekme, `;` ya da `|` ile ayrılmış
    `[kod] ad kredi not [yıl]`. Okunamayan satır `hata` ile döner."""
    out = []
    for ham in str(metin or "").splitlines():
        if not ham.strip():
            continue
        alan = [a.strip() for a in re.split(r"\t|;|\|", ham) if a.strip()]
        d = {"ham": ham.strip(), "kod": "", "ad": "", "kredi": None, "not": "", "yil": None}
        kalan = []
        for a in alan:
            if not d["kod"] and not d["ad"] and _KOD.match(a.upper()):
                d["kod"] = re.sub(r"\s+", " ", a.upper())
            elif _YIL.match(a) and d["yil"] is None:
                d["yil"] = int(a[:4])
            else:
                kalan.append(a)
        sayilar = []
        for a in kalan:
            try:
                sayilar.append((a, float(a.replace(",", "."))))
            except ValueError:
                if not d["ad"] and not itu_notu(a) and len(a) > 2:
                    d["ad"] = a
                elif not d["not"]:
                    d["not"] = a
        if sayilar:
            d["kredi"] = sayilar[0][1]
            if len(sayilar) > 1 and not d["not"]:
                d["not"] = sayilar[1][0]
        if not d["ad"] or d["kredi"] is None or not d["not"]:
            d["hata"] = "ad, kredi ve not okunamadı"
        out.append(d)
    return out


# ------------------------------------------------------------- benzerlik
_DUR = {"ve", "and", "of", "the", "ile", "icin", "to", "in", "for", "a", "an", "de", "da"}
_ROMA = {"i": "1", "ii": "2", "iii": "3", "iv": "4"}


# Türkçe ders adı sözcüğü → İngilizce karşılığı (katalogda yalnız İngilizce
# adı olan derslerle eşleşebilsin). Ekli biçimler kök önekle yakalanıyor.
_TR_EN = {"matematik": "mathematics", "fizik": "physics", "kimya": "chemistry",
          "laboratuvar": "laboratory", "giris": "introduction", "veri": "data",
          "yapilar": "structures", "algoritma": "algorithms", "olasilik": "probability",
          "istatistik": "statistics", "diferansiyel": "differential", "denklem": "equations",
          "lineer": "linear", "dogrusal": "linear", "cebir": "algebra", "programlama": "programming",
          "bilgisayar": "computer", "muhendislig": "engineering", "elektrik": "electrical",
          "elektronik": "electronics", "devre": "circuits", "mekanig": "mechanics",
          "mekanik": "mechanics", "termodinamik": "thermodynamics", "ekonomi": "economics",
          "malzeme": "materials", "sayisal": "numerical", "yontem": "methods", "analiz": "analysis",
          "cizim": "drawing", "teknik": "technical", "ingilizce": "english", "isaret": "signals",
          "sistem": "systems", "ag": "networks", "isletim": "operating", "nesne": "object",
          "yonelimli": "oriented", "ayrik": "discrete", "mantik": "logic", "tasarim": "design",
          "akiskanlar": "fluid", "statik": "statics", "dinamik": "dynamics", "olcme": "measurement",
          "ileri": "advanced", "temel": "basic", "uygulama": "applications", "kuram": "theory",
          "teori": "theory", "yazilim": "software", "veritabani": "database",
          "genel": "general", "tarih": "history", "turk": "turkish", "dili": "language",
          "fiziksel": "physical", "organik": "organic", "biyoloji": "biology"}


def _sade(s: str) -> list[str]:
    s = (s or "").replace("İ", "i").replace("I", "ı").lower()
    s = unicodedata.normalize("NFKD", s.replace("ı", "i"))
    s = "".join(c for c in s if not unicodedata.combining(c))
    sozler = re.findall(r"[a-z]+|\d+", s)
    out = []
    for w in sozler:
        if w in _DUR:
            continue
        w = _ROMA.get(w, w)
        kok = next((k for k in _TR_EN if len(k) >= 3 and w.startswith(k)), None)
        out.append(_TR_EN[kok] if kok else w)
    return out


def benzerlik(a: str, b: str) -> float:
    """Ad benzerliği (0–1): sözcüklerde Dice katsayısı. Sayılar (I/II, 1/2)
    Dice'a girmez ama uyuşmazsa sıfır: Matematik I ≠ Matematik II, ve yalnız
    "I" ortak diye Fizik I ≈ Matematik I olmaz."""
    x, y = _sade(a), _sade(b)
    nx, ny = {w for w in x if w.isdigit()}, {w for w in y if w.isdigit()}
    if nx != ny:
        return 0.0
    kx, ky = {w for w in x if not w.isdigit()}, {w for w in y if not w.isdigit()}
    if not kx or not ky:
        return 0.0
    # Katalog adları kısaltılmış ya da bitişik ("Fizik I Lab", "Lineer
    # Cebirve Uygulamaları", "Intr. to Inf. Syst."): biri öbürünün başıysa
    # (en az 3 harf) aynı sözcük sayılır.
    def tutar(w: str, kume: set[str]) -> bool:
        return any(w == v or (min(len(w), len(v)) >= 3 and (w.startswith(v) or v.startswith(w)))
                   for v in kume)
    az, cok = (kx, ky) if len(kx) <= len(ky) else (ky, kx)
    eslesen = sum(1 for w in az if tutar(w, cok))
    return 2 * eslesen / (len(kx) + len(ky))


def kod_sade(kod: str) -> str:
    """'FİZ 101' / 'fiz101' → 'FIZ101' (Türkçe harf ve boşluk farkı yok)."""
    return "".join(_sade(kod)).upper()


# ------------------------------------------------------------- eşleştir
def _brans(kod: str) -> str:
    return (kod or "").split(" ")[0]


def adaylar(ders: dict, plan: list[dict], en_cok: int = 3) -> list[dict]:
    """Plan dersleri arasından en benzer `en_cok` aday. `plan` satırı:
    {code, names: [TR, EN…], credits, term}."""
    out = []
    for p in plan:
        skor = max((benzerlik(ders.get("ad", ""), n) for n in p.get("names") or []), default=0.0)
        # Aynı kod yalnız İTÜ içinden gelende anlamlı (başka kurumun MAT 101'i
        # başka ders olabilir): adı da tutuyorsa küçük bir artı.
        if skor and ders.get("kod") and kod_sade(ders["kod"]) in {
                kod_sade(c) for c in p.get("codes", [p["code"]])}:
            skor = min(1.0, skor + 0.2)
        if skor >= 0.34:
            out.append({"code": p["code"], "name": (p.get("names") or [""])[-1],
                        "credits": p.get("credits"), "term": p.get("term"), "skor": round(skor, 2)})
    out.sort(key=lambda c: (-c["skor"], c["term"] or 99, c["code"]))
    return out[:en_cok]


def _bulgu(durum, madde, metin):
    return {"durum": durum, "madde": madde, "metin": metin}


def degerlendir(dersler: list[dict], plan: list[dict], *, olcek: str = "harf",
                tur: str = "yatay", bu_yil: int | None = None,
                secim: dict | None = None, plan_kredi: float | None = None) -> dict:
    """Eski dersleri plana eşleştirir ve yönergeye göre denetler.

    `dersler`: `satirlari_oku` çıktısı (`onlisans`: bool eklenebilir).
    `tur`: "yatay" | "dgs" (DGS'de bütün dersler ön lisans sayılır).
    `secim`: {sıra: plan kodu | ""} — öğrencinin elle seçtiği hedef.
    """
    secim = {str(k): v for k, v in (secim or {}).items()}
    plan_kod = {p["code"]: p for p in plan}
    satirlar = []
    # 1) Aday ve varsayılan hedef: en yüksek benzerlik, hedef başına bir ders.
    kullanilan: set[str] = set()
    sirali = sorted(range(len(dersler)), key=lambda i: -max(
        [a["skor"] for a in adaylar(dersler[i], plan, 1)] or [0]))
    hedef: dict[int, str] = {}
    for i in sirali:
        d = dersler[i]
        if d.get("hata"):
            continue
        if str(i) in secim:
            hedef[i] = secim[str(i)] or ""
            continue
        for a in adaylar(d, plan):
            if a["skor"] >= 0.5 and a["code"] not in kullanilan:
                hedef[i] = a["code"]
                kullanilan.add(a["code"])
                break
    # 2) Satır denetimi.
    hedef_sayisi: dict[str, list[int]] = {}
    for i, h in hedef.items():
        if h:
            hedef_sayisi.setdefault(h, []).append(i)
    for i, d in enumerate(dersler):
        harf = itu_notu(d.get("not"), olcek)
        b: list[dict] = []
        h = hedef.get(i, "")
        p = plan_kod.get(h)
        onlisans = tur == "dgs" or bool(d.get("onlisans"))
        if d.get("hata"):
            b.append(_bulgu("hata", "", "Satır okunamadı: ad, kredi ve not gerekli."))
        elif harf is None:
            b.append(_bulgu("hata", "5/3", "Not, dönüşüm tablosunda karşılığı olmadığı için "
                                           "çevrilemedi (100'lük not ise belgedeki 4'lük "
                                           "karşılığını girin)."))
        elif not gecer_mi(harf):
            b.append(_bulgu("hata", "6/7", f"İTÜ karşılığı {harf}; intibak için en az CC gerekir."))
        if p and harf == "BL" and (p.get("credits") or 0) > 0:
            b.append(_bulgu("hata", "6/7", "Geçti/BL notu yalnız İTÜ'de kredisiz (BL) "
                                           "değerlendirilen derse sayılır."))
        if p:
            brans = _brans(h)
            if brans not in SURESIZ and d.get("kredi") is not None and p.get("credits") \
                    and d["kredi"] + 1e-9 < p["credits"]:
                b.append(_bulgu("hata", "6/3", f"Kredi {d['kredi']:g}, İTÜ dersi {p['credits']:g}; "
                                               "eşit ya da yüksek olmalı."))
            if onlisans and brans in DGS_YASAK:
                b.append(_bulgu("hata", "5/6", f"Ön lisans dersleri {', '.join(DGS_YASAK)} kodlu "
                                               "havuz derslerine sayılmaz."))
            if bu_yil and d.get("yil") and brans not in SURESIZ and bu_yil - d["yil"] > AZAMI_YIL:
                b.append(_bulgu("hata", "5/7", f"{d['yil']}'de alınmış; ATA ve TUR dışında en çok "
                                               f"{AZAMI_YIL} akademik yıl öncesi sayılır."))
            if brans in SURESIZ:
                b.append(_bulgu("bilgi", "6/4", "ATA ve TUR: kredi aranmaz, not CC ya da üstü."))
            if len(hedef_sayisi.get(h, [])) > 1:
                b.append(_bulgu("bilgi", "6/8", "Birden çok ders bu derse sayılıyor; notların "
                                                "ağırlıklı ortalaması alınır."))
        satirlar.append({**d, "sira": i, "ituNot": harf, "hedef": h,
                         "hedefAd": (p.get("names") or [""])[-1] if p else "",
                         "hedefKredi": p.get("credits") if p else None,
                         "hedefDonem": p.get("term") if p else None,
                         "adaylar": [] if d.get("hata") else adaylar(d, plan),
                         "bulgular": b,
                         "gecerli": bool(p) and not any(x["durum"] == "hata" for x in b)})
    # 3) %50 sınırı: en yüksek nottan başla, eşitse kredi.
    if plan_kredi is None:
        plan_kredi = sum(p.get("credits") or 0 for p in plan)
    genel = [_bulgu("bilgi", "5/1", "Başvuru, İTÜ'de ders almaya başlamadan önceki dönemde "
                                    "ilan edilen tarihlerde yapılır; sonradan intibak istenemez."),
             _bulgu("bilgi", "6/3", "İçerik uyumuna komisyon karar verir; eşleşmeler ad "
                                    "benzerliğinden önerilmiştir.")]
    muaf, sayilan_hedef = 0.0, set()
    sira = sorted((s for s in satirlar if s["gecerli"]),
                  key=lambda s: (-NOT_DEGERI.get(s["ituNot"], 4.0), -(s.get("kredi") or 0)))
    for s in sira:
        if s["hedef"] in sayilan_hedef:
            continue
        k = s["hedefKredi"] or 0
        if plan_kredi and muaf + k > AZAMI_ORAN * plan_kredi + 1e-9:
            s["gecerli"] = False
            s["bulgular"].append(_bulgu("uyari", "6/11", "Muaf kredi planın %50'sini aşıyor; "
                                                         "daha yüksek notlu dersler önce sayıldı."))
            continue
        muaf += k
        sayilan_hedef.add(s["hedef"])
    # 4) Dönem kapsamı.
    donem: dict[int, list[float]] = {}
    for p in plan:
        if p.get("term"):
            t = donem.setdefault(int(p["term"]), [0.0, 0.0])
            t[1] += p.get("credits") or 0
            if p["code"] in sayilan_hedef:
                t[0] += p.get("credits") or 0
    kapsam = [{"donem": t, "muaf": round(v[0], 2), "toplam": round(v[1], 2)}
              for t, v in sorted(donem.items())]
    tam = 0
    for k in kapsam:
        if k["toplam"] and k["muaf"] >= 0.5 * k["toplam"]:
            tam += 1
        else:
            break
    return {"dersler": satirlar, "genel": genel, "muafKredi": round(muaf, 2),
            "planKredi": round(plan_kredi, 2), "azamiOran": AZAMI_ORAN,
            "kapsam": kapsam, "tahminiYariyil": tam + 1, "kaynak": KAYNAK}


def plan_satirlari(con, plan_id: int) -> list[dict]:
    """Planın zorunlu dersleri: kod, TR/EN adlar (öbür dil ikizinden), kredi, dönem."""
    out = []
    for term, kod, alt in con.execute(
            """SELECT term_no, course_code, alt_course_codes FROM plan_slot
               WHERE plan_id=? AND slot_kind='REQUIRED' AND course_code IS NOT NULL
               ORDER BY term_no, position""", (plan_id,)):
        kodlar = [kod] + [k.strip() for k in (alt or "").split(",") if k.strip()]
        # Öbür dil ikizi: numaradan sonraki E (FIZ 101EL ↔ FIZ 101L, BLG 223E ↔ BLG 223).
        ikiz = (re.sub(r"(\d{3})E", r"\1", kod, count=1) if re.search(r"\d{3}E", kod)
                else re.sub(r"(\d{3})", r"\1E", kod, count=1))
        adlar, kredi = [], None
        for k in [ikiz, *kodlar]:
            r = con.execute("SELECT name, credits FROM course WHERE code=?", (k,)).fetchone()
            if r and r[0]:
                adlar.append(r[0])
                if k in kodlar and kredi is None:
                    kredi = r[1]
        out.append({"code": kod, "codes": kodlar + [ikiz], "names": adlar,
                    "credits": kredi, "term": term})
    return out


def plan_toplam_kredi(con, plan_id: int) -> float:
    """md. 6/11 paydası: planın bütün dersleri, seçmeli havuzlar en düşük
    kredileriyle (aralıklı havuzda alt sınır: muaf oranı olduğundan büyük
    görünmesin diye değil, sınırı temkinli tutmak için). Kredisi planda
    yazmayan havuz `rules.havuz_yukleri`nden (Faz 257): 0 sayılınca payda
    küçülüyor, muaf oranı ve yerleşilecek sınıf olduğundan yüksek çıkıyordu."""
    from . import rules as R
    havuz = R.havuz_yukleri(con, plan_id)
    toplam = 0.0
    for sid, kind, kod, kr, kmin in con.execute(
            "SELECT id, slot_kind, course_code, credits, credits_min FROM plan_slot WHERE plan_id=?",
            (plan_id,)):
        if kind == "REQUIRED" and kod:
            r = con.execute("SELECT credits FROM course WHERE code=?", (kod,)).fetchone()
            toplam += (r[0] if r and r[0] else 0) or 0
        else:
            toplam += kr or kmin or (havuz[sid].kredi if sid in havuz else 0) or 0
    return round(toplam, 2)
