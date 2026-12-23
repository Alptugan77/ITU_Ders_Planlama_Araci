"""Faz 243 — Bugün görünümü."""
_AY = r"(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)"
_GUN = r"(Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar)"

TAM = {
    "Yarın": "Tomorrow",
    "ders yok": "no classes",
    "GNO": "GPA",
    "Şu an derstesiniz": "You're in class now",
    "Bugünkü dersleriniz bitti": "Today's classes are over",
    "Bugün dersiniz yok": "No classes today",
    "Bugünün dersleri": "Today's classes",
    "Yarının dersleri": "Tomorrow's classes",
    "finali": "final exam",
    "Final sınavı": "Final exam",
    "Ders kaydınız": "Your course registration",
    "14:00'ten itibaren": "from 14:00",
    "Yapılacaklar": "To do",
    "Yaklaşanlar": "Coming up",
    "Durumunuz": "Where you stand",
    "Tahmini mezuniyet": "Estimated graduation",
    "bitti": "done",
    "İşaretle": "Mark",
    "Plan oluştur": "Make a plan",
    "Çalış": "Study",
    "devamsızlık sınırı aşıldı": "absence limit exceeded",
    "devamsızlık hakkı kalmadı": "no absences left",
    "Finaller yaklaşıyor: günlük çalışma planı çıkarın": "Finals are coming up: make a daily study plan",
    "Kayıt yaklaşıyor: gelecek dönemin derslerini belirleyin":
        "Registration is coming up: decide on next term's courses",
    "Programınızı kaydedin": "Save your timetable",
    "Kaydettiğiniz programın dersleri, sınavları ve devamsızlıkları her gün burada görünür.":
        "Classes, exams and absences from your saved timetable appear here every day.",
    "Tamamlandı olarak işaretlendi": "Marked as done",
    "Bugün: her şey tek ekranda": "Today: everything on one screen",
    "Programınızı kaydettiyseniz site artık “Bugün” ile açılır: sıradaki ders ve yeri, yoklama, "
    "yapılacaklar, sınavlar, teslimler, kayıt gününüz ve mezuniyet durumunuz.":
        "If you've saved a timetable, the site now opens on “Today”: your next class and room, attendance, "
        "to-dos, exams, deadlines, your registration slot and graduation status.",
    "Her gün": "Every day",
    ": sıradaki ders ve dersliği, yoklama işareti, yapılacaklar, yaklaşan sınav, teslim ve kayıt "
    "günleri. Programınızı kaydettiğinizde site bu ekranla açılır.":
        ": your next class and room, attendance, to-dos, and upcoming exams, deadlines and registration "
        "dates. Once you save a timetable, the site opens on this screen.",
}

KALIPLAR = [
    (rf"^(\d{{1,2}}) {_AY} {_GUN}$", "$3, $1 $2"),
    (r"^(\d+)\. ders haftası$", "Week $1 of classes"),
    (rf"^dersler (\d{{1,2}}) {_AY} günü bitiyor$", "classes end on $1 $2"),
    (r"^(\d+) dk sonra$", "in $1 min"),
    (r"^(\d+) sa sonra$", "in $1 h"),
    (r"^(\d+) sa (\d+) dk sonra$", "in $1 h $2 min"),
    (r"^(\d+) gün sonra$", "in $1 days"),
    (r"^bitiş (\d\d:\d\d)$", "ends $1"),
    (rf"^(\d{{1,2}}) {_AY} gününe kadar$", "until $1 $2"),
    (rf"^{_GUN} dersleri$", "$1 classes"),
    (r"^son (\d+) devamsızlık hakkı$", "$1 absences left"),
    (r"^Son 7 günde (\d+) dersin yoklaması işaretlenmedi$", "Attendance not marked for $1 classes in the last 7 days"),
    (r"^(\d+) çalışma kartı tekrar bekliyor$", "$1 flashcards due for review"),
    (r"^(\S+ \S+) yoklaması$", "$1 attendance"),
]
