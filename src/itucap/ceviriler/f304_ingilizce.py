"""Faz 304 — gerçek katalogla gezilince İngilizcede Türkçe kalan metinler."""

_K = r"([A-ZÇĞİÖŞÜ]{2,4} \d{3,4}[A-Z]*)"
_N = r"([\d.]+)"
_D = (("Güz", "Fall"), ("Bahar", "Spring"), ("Yaz", "Summer"))

TAM = {
    "geçmiş not ortalaması": "past grade average",
    "boş kontenjan": "free seats",
    "seçiniz": "choose",
    "geçmişteki ortanca not": "past median grade",
    "— yerine şu açık derslerden biri alınabilir:": "— one of these open courses can be taken instead:",
    "planı OBS'de görüntüle": "view the plan on OBS",
    "yük yoğun olabilir": "the load may be heavy",
    "— dönem yükü çok ağır; ders sayısının azaltılması değerlendirilebilir": "— very heavy term; consider taking fewer courses",
    "İkinci anadal programının kendi not ortalaması en az 2.00.": "The second major's own average must be at least 2.00.",
    "Az veriye dayanmaktadır.": "Based on little data.",
    "İkinci anadal yarıyıl tabanı hesaplanamamaktadır.": "The double major's minimum credits per semester can't be worked out.",
    "Yönerge, ÇAP'a 3. yarıyılda başlayan öğrenci için her dönem en az 6, 5. yarıyılda başlayan öğrenci için en az 9 kredi şartı öngörmektedir; ancak başlanan yarıyıl belirtilmemiştir. Bu bilgi “Dönem” düğmesinden girilebilir.":
        "The directive asks for at least 6 credits a semester if you started the double major in semester 3, and at least 9 if you started in semester 5, but the semester you started isn't set. You can enter it with the “Semester” button.",
    "eşik henüz hesaplanamamaktadır (—):": "thresholds can't be worked out yet (—):",
    "ÇAP planında harf notlu ders bulunmadığından ikinci anadal ortalaması henüz hesaplanamamaktadır.":
        "There are no letter-graded courses in the double major plan yet, so its average can't be worked out.",
    "Dersin olağan yarıyılı dışında dersi çoğunlukla tekrar alan öğrenciler aldığından bu dağılım dersin olağan dönemini yansıtmayabilir.":
        "Outside the course's usual semester most students are retaking it, so this may not reflect a normal term.",
    "Bütün sayfalar İngilizcede de tam": "Every page is complete in English too",
    "Gerçek katalogla üç farklı bölümün öğrencisi olarak bütün sayfalar ve pencereler gezildi; İngilizcede Türkçe kalan metinler çevrildi, bina ve ders adlarının ortasındaki “ve” artık “and” olmuyor.":
        "Every page and window was checked with the real catalogue as a student of three different departments: the texts that stayed Turkish in English are translated, and the “ve” inside building and course names no longer turns into “and”.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^KATEGORİSİZ (\d+/\d+)$", "UNCATEGORISED $1"),
    (r"^derslik (\S+)$", "room $1"),
    (r"^ayrıca 1 seçmeli yuva$", "plus 1 elective slot"),
    (r"^1 ders plan içinden bir önşarta bağlıdır$", "1 course depends on a prerequisite in the plan"),
    (r"^1 önşart plan dışındandır$", "1 prerequisite is outside the plan"),
    (r"^ayrıca (\d+) seçmeli yuva$", "plus $1 elective slots"),
    (r"^(\d+) ders plan içinden bir önşarta bağlıdır$", "$1 courses depend on a prerequisite in the plan"),
    (r"^(\d+) önşart plan dışındandır$", "$1 prerequisites are outside the plan"),
    (rf"^{_K} (\d{{1,2}}) (Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)$", "$1 $3 $2"),
    (rf"^{_K} · eski (\S+) \({_N} kr\)$", "$1 · old $2 ($3 cr)"),
    (rf"^{_K} · eski (\S+) \({_N} kr\) — (.+)$", "$1 · old $2 ($3 cr) — $4"),
    *[(rf"^⚠ Bu ders için {a} dönemine ait dağılım bulunmamaktadır; {b} dönemi gösterilmektedir\.$",
       f"⚠ There's no {a_en} distribution for this course; {b_en} is shown.") for a, a_en in _D for b, b_en in _D if a != b],
    (rf"^Bu dönem alınamaz — en az {_N} kredi gerekir, tamamlanan {_N}\.$",
     "Can't be taken this term — at least $1 credits needed, $2 completed."),
    (rf"^en az {_N} kredi gerekir, tamamlanan {_N}$", "at least $1 credits needed, $2 completed"),
    (r"^eksik: (.+) — (.+) bu dönem açılmamıştır; resmî denkliği (.+) açılmıştır, ancak önşartı tamamlanmadan alınamaz "
     r"\(alındığında dilekçesiz .+ yerine sayılır\)$",
     "missing: $1 — $2 isn't offered this term; its official equivalent $3 is, but you need the prerequisite first "
     "(once taken, it counts as $2 without a petition)"),
    (r"^ÇAP mezuniyeti — ikinci anadal ortalaması ≥ ([\d.]+) (✓|✗|—)( ⚠)?( ¹)?$", "Double major graduation — second major average ≥ $1 $2$3$4"),
]
