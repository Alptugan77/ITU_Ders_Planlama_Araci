"""Faz 309 — dolan şubenin yerine ne gelir."""

TAM = {
    "Dolan şube için öneri": "Suggestion for the full section",
    "programdan çıkar": "leaves the timetable",
    "yerine": "replaced by",
    "öbür derse yer açar": "makes room for the other course",
    "açık şubesi yok, yeri başka derse gerekiyor": "no open section; another course needs its time",
    "için programınıza sığan açık şube yok.": "has no open section that fits your timetable.",
    "Yer açılınca haber verilecek.": "You'll be told when a seat opens.",
    "Yer açılınca haber ver": "Tell me when a seat opens",
    "Programı böyle değiştir": "Change my timetable like this",
    "Program değişti ve kaydedildi": "Timetable changed and saved",
    "Değişiklik geri alındı": "Change undone",
    "kayıt günü değişikliği": "registration day change",
    "Dolan şubenin yerine ne geleceği hazır": "A replacement is ready when a section fills up",
    "Programınızdaki şubeler dolunca araç en az değişiklikle yeni programı hesaplıyor: dersin öbür şubesi, gerekiyorsa başka bir dersin saati ya da aynı havuzdan bir ders. Girdiğiniz CRN'ler yerinde kalıyor; tek dokunuşla uygulanıp kaydediliyor.":
        "When sections in your timetable fill up, the tool works out a new timetable with the fewest changes: another section of the course, a different time for another course if needed, or a course from the same pool. CRNs you've already entered stay; one tap applies and saves it.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Dolan (\d+) şube için öneri$", "Suggestion for $1 full sections"),
    (r"^(\S+ \S+) dersini izle$", "Watch $1"),
    (r"^(.+) → CRN (\d+) \(kopyalandı\)$", "$1 → CRN $2 (copied)"),
]
