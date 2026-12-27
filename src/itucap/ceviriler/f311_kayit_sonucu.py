"""Faz 311 — kayıttan sonra: hangi dersleri aldınız."""

TAM = {
    "Kayıt günleri bitti": "Registration days are over",
    "Hangi dersleri aldınız?": "Which courses did you get?",
    "Programınız cevabınıza göre güncellenir, alamadığınız dersler için boş yer aranır.":
        "Your timetable is updated to match, and free seats are looked up for the ones you missed.",
    "Aldıklarımı işaretle": "Tick the ones I got",
    "Hepsini aldım": "I got all of them",
    "Alamadığım var": "I missed some",
    "Alamadığınız derslerin işaretini kaldırın. Programınızdan çıkarlar; ekle-bırak bitene kadar Bugün’de onlar için boş yer aranır.":
        "Untick the courses you didn't get. They leave your timetable, and until add/drop ends Today looks for free seats in them.",
    "Başka ders ya da şube aldım": "I got a different course or section",
    "Başka bir ders aldım": "I got a different course",
    "Hiçbirini alamadım": "I got none of them",
    "Dersleriniz doğrulandı": "Your courses are confirmed",
    "Hangi dersleri aldığınızı işaretleyin": "Tick the courses you got",
    "Alamadığınız dersler": "Courses you didn't get",
    "Programınıza sığan açık şube yok.": "No open section fits your timetable.",
    "Aldım": "Got it",
    "Vazgeçtim": "Not needed",
    "Kayıttan sonra hangi dersleri aldığınızı soruyor": "Asks which courses you got after registration",
    "Kayıt günleri bitince Bugün tek soru soruyor. Alamadığınız dersler programınızdan, finallerden ve devam takibinden çıkıyor; ekle-bırak bitene kadar onlar için programınıza sığan boş yer aranıyor.":
        "When registration days end, Today asks one question. The courses you missed leave your timetable, finals and attendance, and until add/drop ends free seats that fit your timetable are looked up for them.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d+) dersten (\d+) tanesi girildi\.$", "$2 of $1 courses entered."),
    (r"^1 ders aldım$", "I got 1 course"),
    (r"^(\d+) ders aldım$", "I got $1 courses"),
    (r"^(\d+) ders kaldı, (\d+) ders için boş yer aranıyor$", "Courses kept: $1. Looking for free seats for the other $2."),
    (r"^Ekle-bırak (.+) günü bitiyor\.$", "Add/drop ends on $1."),
    (r"^Ekle-bırak (.+)\.$", "Add/drop: $1."),
    (r"^(\S+ \S+) dersini aldım$", "I got $1"),
    (r"^(\S+ \S+) dersinden vazgeç$", "Stop looking for $1"),
    (r"^(\S+ \S+) listeden çıkarıldı$", "$1 removed from the list"),
    (r"^(\S+ \S+) programınıza eklendi$", "$1 added to your timetable"),
]
