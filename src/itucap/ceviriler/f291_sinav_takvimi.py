"""Faz 291 — Vize ve teslim takvimi önce tarihleri gösteriyor."""

TAM = {
    "Yaklaşan tarihler": "Upcoming dates",
    "Süzülen tarihler": "Filtered dates",
    "Süz": "Filter",
    "+ Tarih ekle": "+ Add a date",
    "+ Bu güne ekle": "+ Add to this day",
    "Yoğun hafta:": "Busy week:",
    "saati çakışıyor": "times overlap",
    "Türe göre süz": "Filter by type",
    "Aylık takvimde göster": "Show in the monthly calendar",
    "Kayıt güncellendi": "Entry updated",
    "Kayıt silindi": "Entry deleted",
    "Tamamlandı olarak işaretlendi": "Marked as done",
    "Yeniden açıldı": "Marked as not done",
    "Takvime eklendi": "Added to the calendar",
    "Yaklaşan sınav ya da teslim yok. “+ Tarih ekle” ile vize ve ödevlerinizi yazabilirsiniz.":
        "No upcoming exams or deadlines. Use “+ Add a date” to enter your midterms and assignments.",
    "Sınav takvimi tarihlerinizle açılıyor": "The exam calendar opens with your dates",
    "Finaller, vizeler ve teslimler gün gün sıralı; aynı güne düşenler ve yoğun haftalar yanında yazıyor. Ekleme formu “+ Tarih ekle” düğmesinde, telefonda aylık takvim renk çizgileriyle.":
        "Finals, midterms and deadlines are listed day by day, with a note for days that have more than one and for busy weeks. The form is behind “+ Add a date”, and on phones the monthly calendar uses coloured bars.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^, (\d+) sınav/teslim$", ", $1 exams/deadlines"),
    (r"^(\d+) sınav/teslim$", "$1 exams/deadlines"),
    (r"^aynı gün (\d+) kayıt$", "$1 on the same day"),
]
