"""Faz 297 — sınav soruları, sorunun devamı ("peki yarın?")."""

TAM = {
    "Öğrenci kimliğiniz ve resmî bir kimlik yanınızda olsun; ilk 30 dakikadan sonra sınava kimse alınmıyor.":
        "Bring your student ID and an official ID; nobody is let in after the first 30 minutes.",
    "Sınav kuralları": "Exam rules",
    "Sınav Uygulama Yönergesi": "ITU exam rules",
    "kimlik, geç kalma, telefon ve hesap makinesi kuralları": "ID, late arrival, phone and calculator rules",
    "Burslar ve Yurtlar Koordinatörlüğü": "Scholarships and Dormitories Office",
    "yurt ve burs duyuruları": "dorm and scholarship announcements",
    "Soru kutusu “peki yarın?” demenizi anlıyor": "The question box understands “what about tomorrow?”",
    "Cevaptan sonra yalnız değişeni yazmanız yeterli: “peki cuma?”, “ya BLG 223E?”. Final haftası soruları da kısa cevaplanıyor: bugün sınav var mı, kaç finalim kaldı, en zor finalim hangisi, sınava geç kalırsam ne olur, hesap makinesi serbest mi.":
        "After an answer, just type what changes: “what about Friday?”, “and BLG 223E?”. Finals questions get short answers too: is there an exam today, how many finals are left, which one is hardest, what if I'm late, are calculators allowed.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = []
