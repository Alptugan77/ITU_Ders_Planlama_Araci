"""Faz 253 — katalog yeni döneme geçince önceki dönemin finalleri."""

TAM = {
    "Programı kur": "Build a timetable",
    "Açıklanan notları gir": "Enter the grades that are out",
    "(bekleniyor)": "(waiting)",
    "Bu dönem için kaydedilmiş program ya da not yok.": "No saved timetable or notes for this term.",
    "Finaller bahar programı açıklanınca kaybolmuyor": "Finals stay when the spring timetable arrives",
    "Bahar ders programı 4 Ocak'ta, finallerin ortasında açıklanıyor. Sınav günleriniz, yerleri, çalışma planınız ve "
    "haftalık çalışma notlarınız finaller bitene kadar yerinde duruyor. Haftalık çalışmada geçmiş dönemlerin notları "
    "da seçilebiliyor.":
        "The spring timetable is published on 4 January, in the middle of finals. Your exam dates, rooms, study plan and "
        "weekly study notes now stay in place until finals are over. Weekly study also lets you open notes from past "
        "terms.",
}
KALIPLAR = [
    (r"^sınav · (\d+ \S+) – (\d+ \S+) · ilk sınav$", "exams · $1 – $2 · first"),
    (r"^Final sınavları \((\d{4}-\d{4} \S+)\)$", "Final exams ($1)"),
    (r"^((?!Sonra: |Notlar ve ).+) için programı kurunuz; kayıt tarihleri Kayıt günü bölümündedir\.$",
     "Build your $1 timetable; registration dates are under Registration day."),
]
