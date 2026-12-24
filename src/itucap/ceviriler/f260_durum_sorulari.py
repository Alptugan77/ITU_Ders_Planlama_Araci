"""Faz 260 — duruma göre cevaplar (10h), başvuru koşullarının ayrıntıları.

10h'nin kendi cümleleri `iki(tr, en)` ile yazılıyor; burada motordan gelen
metinler (ÇAP ve yandal koşulları) var."""

TAM = {
    "Arama kutusu durumunuza göre cevap veriyor": "The search box answers for your situation",
    "Hangi dersleri tekrar almalıyım, okulu uzatır mıyım, alttan dersim var mı, azami sürem ne kadar, CRN nedir: "
    "arama kutusu bunlara da cevap veriyor. Gözetim listesindeyseniz Bugün ekranında sınırınız ve çıkış yolunuz "
    "yazıyor. ÇAP ve yandal koşullarına başvuru yarıyılı eklendi.":
        "Which courses should I retake, will I graduate on time, do I have courses left from earlier terms, how long "
        "do I have, what is a CRN: the search box answers these too. If you're on the watch list, Today shows your "
        "limit and the way out. Double major and minor requirements now include the application semester.",
    "ÇAP başvurusu": "Double major application",
    "Yandal başvurusu": "Minor application",
    "Başvuru kredi penceresi": "Credits when you apply",
    "Başvuru yarıyılı": "Semester when you apply",
    "Anadal başarı sıralamasında üst %20": "Top 20% of your program",
    "Sıralama verisi bu araçta bulunmamaktadır; OBS'den veya bölümden öğrenilebilir.":
        "The tool has no ranking data; ask your department or check OBS.",
    "Başvurulan yarıyıla kadarki TÜM dersler başarılmış": "Every course up to that semester passed",
    "Hangi derslerin 'o yarıyıla kadar' sayıldığı kayıt yılına bağlıdır; transkriptte başarısız ders varsa "
    "danışmanınıza danışınız.":
        "Which courses count depends on your entry year; if you have a failed course, ask your adviser.",
}

_YOK = {"Transkript girilmediğinden bu şart değerlendirilememektedir.": "Add your grades to check this.",
        "Harf notu girilmiş ders bulunmadığından GNO bilinmemekte ve bu şart değerlendirilememektedir.":
            "Your GPA isn't known until you add letter grades."}

KALIPLAR: list = [
    (r"^GNO (\d\.\d\d) / gereken (\d\.\d\d)$", "GPA $1 / needs $2"),
    (r"^([\d.]+) kredi / en az ([\d.]+)$", "$1 credits / at least $2"),
    (r"^([\d.]+) kredi / pencere ([\d.]+–[\d.]+)$", "$1 credits / between $2"),
    (r"^(\d+)\. yarıyıldasınız; başvuru en erken 3\., en geç 5\. yarıyıl başında yapılır\.$",
     "You're in semester $1; you can apply at the start of the 3rd semester at the earliest, the 5th at the latest."),
]
for _tr, _en in _YOK.items():
    _k = _tr.replace(".", r"\.")
    KALIPLAR += [(rf"^{_k} Gereken: (\d\.\d\d)$", f"{_en} Needed: $1"),
                 (rf"^{_k} En az: ([\d.]+)$", f"{_en} At least: $1"),
                 (rf"^{_k} Pencere: ([\d.]+–[\d.]+)$", f"{_en} Between: $1")]

# Başvuru bölümünün iki satırlık özeti: durum · program sayısı (09'daki `renderBasvuru`).
_DURUM = [
    ("bir şart sağlanmamaktadır", "one condition isn't met"),
    (r"şartlar değerlendirilememektedir", "the conditions can't be checked yet"),
    (r"şartlar değerlendirilememektedir \(başarılan dersler girilmemiştir\)", "the conditions can't be checked yet (no passed courses added)"),
    (r"denetlenebilen şartlar sağlanmaktadır · 1 şart bu araçla denetlenemez", "checkable conditions are met · 1 can't be checked here"),
    (r"denetlenebilen şartlar sağlanmaktadır · (\d+) şart bu araçla denetlenemez", "checkable conditions are met · $1 can't be checked here"),
    (r"denetlenebilen tüm şartlar sağlanmaktadır", "all checkable conditions are met"),
]
_SAYI = [
    ("OBS'de plan yayımlanmamıştır", "no plan published on OBS"), ("1 program açık", "1 program open"),
    (r"(\d+) program açık", "$N programs open"), ("uygun plan bulunmamaktadır", "no matching plan"),
    (r"(\d+) lisans programı tarandı", "$N undergraduate programs checked"), ("uygun program bulunmamaktadır", "no matching program"),
]
_NOT = (r" · başvuru penceresi genellikle 3\. yarıyıldan \(30 kredi\) itibaren açılır; şu an (\d+)\. dönemdesiniz",
        " · applications usually open from the 3rd semester (30 credits); you're in semester $N")
for _d, _de in _DURUM:
    for _ek, _eke in (("", ""), _NOT) if "değerlendirilememektedir" in _d else (("", ""),):
        for _s, _se in _SAYI:
            _n = (_d + _ek).count("(\\d+)")
            KALIPLAR.append((f"^{_d}{_ek} · {_s}$", f"{_de}{_eke.replace('$N', '$1')} · {_se.replace('$N', f'${_n + 1}')}"))
