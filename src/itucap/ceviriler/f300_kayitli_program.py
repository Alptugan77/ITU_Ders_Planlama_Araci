"""Faz 300 — Kaydedilen program: ders başına bir satır."""

TAM = {
    "Kaydedildi": "Saved",
    "Kaydedilen program kısaldı": "The saved timetable page is shorter",
    "Kaydedilen programda her ders tek satır: adı, saatleri ve CRN'si. Satıra basınca dersin penceresi açılıyor, çalışma düğmesi yanında.":
        "Every course in your saved timetable is now one line with its name, times and CRN. Tap the line to open the course; the study button is next to it.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Kaydedildi: (\d+ \S+ \d{4})(, \d\d:\d\d)?$", "Saved: $1$2"),
    (r"^Çalışma \((\d+)\)$", "Study ($1)"),
]
