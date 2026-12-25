"""Faz 287 — not girişi ve mezuniyet töreni günleri, yenilikler girişi."""

TAM = {
    "Güz harf notlarının son giriş günü (17:00)": "Deadline for entering fall letter grades (17:00)",
    "Bahar harf notlarının son giriş günü (12:00)": "Deadline for entering spring letter grades (12:00)",
    "Mezuniyet töreni": "Graduation ceremony",
    "Soru kutusu daha çok soruyu cevaplıyor": "The question box answers more questions",
    "Notların son giriş günü, mazeret sınavı, harç, öğrenci belgesi, not itirazı, kayıt dondurma, kütüphane, tatiller… Finallerin ne zaman olduğunu sormak için artık programınızı kaydetmeniz gerekmiyor.":
        "Grade deadlines, make-up exams, fees, student certificates, grade objections, freezing your studies, the library, holidays… You no longer need a saved timetable to ask when finals are.",
}
# Takvimde ve kalıp sonuçlarında da çevrilsinler.
SOZCUK = {k: TAM[k] for k in list(TAM)[:3]}
KALIPLAR: list[tuple[str, str]] = []
