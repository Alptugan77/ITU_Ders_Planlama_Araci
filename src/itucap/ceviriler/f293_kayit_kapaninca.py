"""Faz 293 — ekle-bırak bitince sayfalar gelecek döneme bakıyor."""

_AY = "Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık"

TAM = {
    "sıradaki dönem": "next term",
    "Ders taşı": "Move courses",
    "Ders kaydınız:": "Your registration:",
    "Gelecek dönemin planı": "Next term's plan",
    "Kalan finaller için günlük çalışma planı çıkarın": "Make a daily study plan for your remaining finals",
    "Yol haritası sıradaki dönemle başlıyor": "The roadmap starts with your next term",
    "Ekle-bırak bitince yol haritasında önce gelecek dönemin dersleri ve kayıt gününüz geliyor; artık alınamayacak dersleri önermiyor. Aday dersler sayfası da listenin kapanan döneme ait olduğunu yazıyor.":
        "Once add/drop is over, the roadmap opens with next term's courses and your registration day, and it stops suggesting courses you can no longer add. The course list also says that it belongs to the term that has closed.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (rf"^Bu döneme ders ekleme (\d+) ({_AY}) günü bitti; liste o dönemin dersleri\.$",
     "Adding courses for this term ended on $1 $2; the list shows that term's courses."),
]
