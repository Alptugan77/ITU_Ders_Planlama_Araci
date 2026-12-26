"""Faz 294 — önşart haritası telefonda ve anadalda."""

TAM = {
    "Haritası gösterilen program": "Program shown on the map",
    "Her kademe en az bir dönem sürer; kademe sayısı programın tamamlanabileceği en kısa süreyi gösterir.":
        "Each tier takes at least one term; the number of tiers is the shortest time the program can be finished in.",
    "gösterir: yukarıdaki ders geçilmeden aşağıdaki alınamaz. Bir derse basıldığında yalnızca o dersin zinciri "
    "kalır, ikinci basışta hepsi geri gelir. Zincirin zaten gösterdiği dolaylı önşartlar için ayrıca çizgi çizilmez.":
        "between courses: you can't take the lower course before passing the upper one. Press a course to keep only its chain; press "
        "it again to bring everything back. Indirect prerequisites that the chain already shows get no extra line.",
    "Plan içinde önşart bağı olmayan 1 ders": "1 course with no prerequisite link inside the plan",
    # Ayrıntı ve etki panelleri: eskiden İngilizcede de Türkçe kalıyordu
    "Plan dışı önşart:": "Prerequisite outside the plan:",
    "yok ·": "none ·",
    "Bu ders ertelenirse veya başarısız olunursa arkasındaki": "If you postpone or fail this course,",
    "kademelik zincir bir sonraki döneme kayar.": "tier(s) of courses behind it move one term later.",
    # Yenilikler
    "Önşart haritası telefonda da, anadalda da": "The prerequisite map: now on the phone and for your major too",
    "Kademeler sayfası telefonda da bilgisayardaki gibi: dersler satır satır, aralarında önşart hatları. Anadalınızın "
    "dersleri de aynı haritada; birbirine bağlı dersler yan yana duruyor. Bir derse basınca zinciri kalıyor, ayrıntısı "
    "altta açılıyor.":
        "The Tiers page now looks the same on the phone as on the computer: courses in rows with prerequisite lines "
        "between them. Your major's courses are on the map too, with linked courses kept together. Press a course to "
        "keep only its chain; its details open at the bottom.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d{4}) Güz$", "Fall $1"),
    (r"^(\d{4}) Bahar$", "Spring $1"),
    (r"^Önce gerekenler \((\d+)\):$", "Prerequisites ($1):"),
    (r"^Bu dersin açtıkları \((\d+)\):$", "Unlocks ($1):"),
    (r"^· Kademe (\d+) · ([\d.]+) kredi$", "· Tier $1 · $2 credits"),
    (r"^· Kademe (\d+) · ([\d.]+) kredi · en fazla 1 kademe zincir açar$", "· Tier $1 · $2 credits · unlocks 1 more tier"),
    (r"^· Kademe (\d+) · ([\d.]+) kredi · en fazla (\d+) kademe zincir açar$",
     "· Tier $1 · $2 credits · unlocks up to $3 more tiers"),
    (r"^Plan içinde önşart bağı olmayan (\d+) ders$", "$1 courses with no prerequisite link inside the plan"),
]
# Kartın ipucu (ders adı + neden): anadal haritaya girince birinci sınıfta da çıkıyor.
for _tr, _en in (("bu dönem açılmamış", "not offered this term"),
                 ("yalnız ek sınav açılmış", "only an extra exam is offered"),
                 ("şubeleri programa kapalı", "sections closed to your program"),
                 ("kredi eşiği dolmamış", "not enough credits yet")):
    KALIPLAR.append((rf"^(.+) — önşartı tamam; {_tr}$", f"$1 — prerequisites met; {_en}"))
