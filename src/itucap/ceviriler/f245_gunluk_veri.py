"""Faz 245 — günlük veri: final yeri/saati değişikliği."""
_AY = r"(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)"
TAM = {
    "Gördüm": "Got it",
    "Site, final yerleri gibi her gün değişen bilgileri GitHub'daki herkese açık bir dosyadan okur; bu "
    "istekte size ait bilgi bulunmaz.":
        "The site reads information that changes daily, such as exam rooms, from a public file on GitHub; that "
        "request contains nothing about you.",
    "final yeri kaldırıldı; yeniden açıklanacak": "final exam room withdrawn; a new one will be announced",
    "Final yerleri her gün tazeleniyor": "Exam rooms refresh every day",
    "Final günü, saati ve yeri artık site yeniden yayınlanmadan, her sabah OBS'den alınıyor. Kaydettiğiniz "
    "programdaki bir sınavın yeri açıklanır ya da saati değişirse Bugün ekranı bunu yazar.":
        "Exam dates, times and rooms now come from OBS every morning, without waiting for a new site release. If a "
        "room is announced or a time changes for an exam in your saved timetable, Today tells you.",
}
KALIPLAR = [
    (rf"^final günü ya da saati değişti: (\d{{1,2}}) {_AY} (\d\d:\d\d)$", "final exam moved: $1 $2, $3"),
    (r"^final yeri açıklandı: (.+)$", "final exam room announced: $1"),
    (r"^final yeri değişti: (.+)$", "final exam room changed: $1"),
]
