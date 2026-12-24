"""Faz 254 — notlar açıklanmadan planlama: geçilmiş sayılan dersler."""

TAM = {
    "Önerilerin dayandığı varsayım": "What the suggestions assume",
    "Geçilmemiş sayılan:": "Counted as not passed:",
    "Değiştir": "Change",
    "Geçeceğinizi düşündüğünüz dersler": "Courses you expect to pass",
    "İşareti kaldırılan ders yeniden önerilir; onu önşart isteyen dersler alınamaz görünür. "
    "Not girilince bu varsayım kalkar. GNO ve ilerleme etkilenmez.":
        "If you clear a course it's suggested again, and courses that need it show as blocked. "
        "The assumption goes away once you enter a grade. Your GPA and progress don't change.",
    "öneriler yenilendi": "suggestions updated",
    "geçilmiş sayılıyor": "assumed passed",
    "Notu bekleniyor · geçilmiş sayılıyor": "Waiting for a grade · assumed passed",
    "Önşartı olan bu dersin notu henüz girilmedi; geçilmiş sayıldığı için öneriliyor":
        "This prerequisite has no grade yet; the course is suggested on the assumption that you pass it",
    "dersin sonucu girilmemiştir. GNO, ilerleme ve öneriler ancak notlar girilince kesinleşir.":
        "courses have no result yet. Your GPA, progress and suggestions are only final once grades are in.",
    "Geçen dönemin sonucu bu dersleri etkiledi. Programı yeniden kurup kaydediniz.":
        "Last term's results affect these courses. Rebuild your timetable and save it again.",
    "Notlar açıklanmadan baharı planlayın": "Plan spring before your grades are out",
    "Bahar programı açıklandığında güz notlarınız henüz yok. Güz dersleriniz artık geçilmiş sayılıyor: aynı dersler "
    "yeniden önerilmiyor, onlara bağlı bahar dersleri de listede. Kalabileceğinizi düşündüğünüz dersi "
    "“Değiştir” ile ayırın.":
        "Your fall grades aren't out yet when the spring timetable is published. Your fall courses now count as passed: "
        "they aren't suggested again, and the spring courses that depend on them are on the list. Use “Change” to mark "
        "a course you might fail.",
}
# Kademe satırı (Faz 131) İngilizcede Türkçe kalıyordu.
for _tr, _en in (("bu dönem açılmamış", "not offered this term"), ("şubeleri programa kapalı", "sections closed to your program"),
                 ("yalnız ek sınav açılmış", "only an extra exam is offered"), ("kredi eşiği dolmamış", "not enough credits yet")):
    TAM[f"önşartı tamam · {_tr}"] = f"prerequisites met · {_en}"
    TAM[f"Önşartı tamam · {_tr}"] = f"Prerequisites met · {_en}"
KALIPLAR = [
    (r"^Kaydedilen programda 1 dersin önşartı eksik kaldı$", "1 course in your saved timetable is missing a prerequisite"),
    (r"^Kaydedilen programda (\d+) dersin önşartı eksik kaldı$",
     "$1 courses in your saved timetable are missing a prerequisite"),
    (r"^önşartı eksik: (.+); bu dönem alınamaz$", "missing prerequisite: $1; you can't take it this term"),
    (r"^Notu girilmeyen (\d+) ders \((\d{4}-\d{4} \S+)\) önerilerde geçilmiş sayılıyor\.$",
     "Suggestions assume you pass the $1 courses still waiting for a grade ($2)."),
    (r"^Notu girilmeyen (\d+) ders \((\d{4}-\d{4} \S+)\) önerilerde geçilmemiş sayılıyor\.$",
     "Suggestions count the $1 courses still waiting for a grade ($2) as not passed."),
    (r"^((?:[A-ZÇĞİÖŞÜ]{2,5} \d{3}\S*(?:, )?)+) geçilirse$", "if you pass $1"),
    (r"^Finallerin son günü (\d{1,2}) (\S+); notlar açıklanınca transkriptinizi yükleyiniz \(PDF ya da metin\)\.$",
     "Finals end on $2 $1; upload your transcript (PDF or text) once grades are out."),
]
