"""Faz 302 — iki dönemin arasında Bugün."""

TAM = {
    "Gelecek dönemi planla": "Plan next term",
    "Yeni dönemin ilk dersi": "First class of the new term",
    "Kaydolduğunuz dersleri girince günleriniz, sınavlarınız ve devamsızlıklarınız burada görünür.":
        "Enter the courses you registered for, and your days, exams and absences show up here.",
    "Yeni dönemin tarihleri ilan edilince burada görünür.": "The dates of the new term appear here once they are announced.",
    "Dönem arasında Bugün kayda sayıyor": "Between terms, Today counts down to registration",
    "Finaller bitince ilk satır kaydınız: kaç gün kaldığı, saatiniz ve programınızın hazır olup olmadığı. Kayıttan sonra yeni dönemin ilk dersi, yazın sıradaki resmî tarih yazıyor. Örnek sorular da döneme göre değişiyor.":
        "Once finals are over, the first card is your registration: how many days are left, your time slot and whether your timetable is ready. After registration it shows the first class of the new term, and in summer the next official date. The example questions change with the season too.",
}
SOZCUK: dict[str, str] = {}
_D = [("Güz", "Fall"), ("Bahar", "Spring")]
KALIPLAR: list[tuple[str, str]] = [
    *[(rf"^{t} ders programı araca henüz gelmedi\.$", f"The {e.lower()} course schedule isn't in the tool yet.") for t, e in _D],
    *[(rf"^{t} ders programı (\d{{1,2}}) (\S+) günü ilan ediliyor\.$", f"The {e.lower()} course schedule comes out on $2 $1.") for t, e in _D],
    *[(rf"^{t} derslerinizi girin$", f"Enter your {e.lower()} courses") for t, e in _D],
    (r"^Yeni dönemin ders programı araca henüz gelmedi\.$", "The new course schedule isn't in the tool yet."),
]
