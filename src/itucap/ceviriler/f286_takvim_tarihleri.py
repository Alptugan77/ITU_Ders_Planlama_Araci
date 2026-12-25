"""Faz 286 — akademik takvimin kayıt dışındaki tarihleri."""

TAM = {
    "Güz final programı ilan edilir": "Fall finals schedule is announced",
    "Bahar final programı ilan edilir": "Spring finals schedule is announced",
    "Finale giremeyecek öğrencilerin listesi ilan edilir": "List of students who can't sit the finals is announced",
    "Güz final mazeret sınavları": "Fall make-up finals",
    "Bahar final mazeret sınavları": "Spring make-up finals",
    "Güz bitirme projesi sınavı": "Fall graduation project exam",
    "Bahar bitirme projesi sınavı": "Spring graduation project exam",
    "Bahar katkı payı ve öğrenim ücreti ödemesi": "Spring tuition and contribution fee payment",
    "Yaz okulu ders programı ilan edilir": "Summer school course schedule is announced",
    "Yaz okulu kaydı": "Summer school registration",
    "Yaz okulu ekle-bırak": "Summer school add/drop",
    "Yaz okulu ücret ödemesi": "Summer school fee payment",
    "Resmî tarihler": "Official dates",
    "Yaz okulu dersleri": "Summer school classes",
    "Yaz okulu sınavları": "Summer school exams",
    "Yılbaşı tatili": "New Year holiday",
    "Emek ve Dayanışma Günü": "Labour and Solidarity Day",
    "Atatürk'ü Anma, Gençlik ve Spor Bayramı": "Youth and Sports Day",
    "Demokrasi ve Millî Birlik Günü": "Democracy and National Unity Day",
    "Takvimde mazeret sınavları ve ödeme günleri de var": "The calendar now has make-up exams and payment dates",
    "Finale giremeyecekler listesi, mazeret sınavları, katkı payı ödemesi ve yaz okulu tarihleri İTÜ akademik takviminden eklendi. Yaklaşanlarda, takvimde ve telefona aktarılan dosyada görünüyor.":
        "The list of students who can't sit finals, make-up exams, fee payment and summer school dates come from ITU's academic calendar. They appear in Coming up, the calendar and the file you add to your phone.",
}
_TATIL = "Yılbaşı tatili|Atatürk'ü Anma, Gençlik ve Spor Bayramı|Emek ve Dayanışma Günü|Demokrasi ve Millî Birlik Günü"
_AD = [k for k in TAM if k.split(" ")[0].rstrip(":") in ("Güz", "Bahar", "Yaz", "Finale") and "." not in k]
# Kalıp sonucunda da çevrilsinler ("Güz final mazeret sınavları (18–20 Ocak)").
SOZCUK = {k: TAM[k] for k in [*_AD, *_TATIL.split("|")]}
KALIPLAR = [
    (rf"^({_TATIL}) \((.+)\): ders yok$", "$1 ($2): no classes"),
    (rf"^({_TATIL}) \(ders yok\)$", "$1 (no classes)"),
    (rf"^({'|'.join(_AD)}) \((.+)\)$", "$1 ($2)"),
]
