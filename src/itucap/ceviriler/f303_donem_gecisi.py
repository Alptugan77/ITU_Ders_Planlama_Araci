"""Faz 303 — dönem geçişi; yol haritasında kalan Türkçe metinler."""

TAM = {
    "mevcut sınır": "current limit",
    "— anadal bitişi": "— major finish",
    "Bu yarıyılın şubeleri henüz ilan edilmedi; ders saatlerinin yıldan yıla korunduğu varsayıldı":
        "This semester's sections haven't been announced yet; class times are assumed to stay the same from year to year",
    "Bu dersin önşartı planlarda bulunmamaktadır; önşartın sağlandığı veya muafiyet olduğu varsayıldı":
        "This course's prerequisite isn't in your plans; it's assumed you meet it or are exempt",
    "Yol haritası yeni dönemde de iki yarıyılı biliyor": "The roadmap knows both semesters after the switch too",
    "Bahar programı ilan edilince güz şubelerinin saatleri siliniyordu ve yol haritası güz dönemlerini saatsiz planlıyordu. Artık biten dönemin saatleri saklanıyor: gelecek güz, bu güzün saatleriyle çakışmasız kuruluyor.":
        "When the spring schedule came out, the fall class times used to be dropped and the roadmap planned fall terms without them. The finished term's times are now kept, so next fall is planned around this fall's times without clashes.",
}
SOZCUK: dict[str, str] = {}
_D = [("Güz", "Fall"), ("Bahar", "Spring")]
KALIPLAR: list[tuple[str, str]] = [
    *[(rf"^(\d{{4}}-\d{{4}}) {t} şube saatleriyle çakışmasız program kurulabiliyor$",
       f"a clash-free timetable can be built with the $1 {e} section times") for t, e in _D],
    *[(rf"^CRN'ler (\d{{4}}-\d{{4}}) {t} dönemindir; kayıtta kullanılamaz\.$",
       f"The CRNs are from $1 {e}; you can't register with them.") for t, e in _D],
    (r"^CRN'ler bu dönemindir; kayıtta kullanılamaz\.$", "The CRNs are from this term; you can't register with them."),
    (r"^(\d{1,2}) (Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık) (Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar) dersleri$",
     "$3 $1 $2 classes"),
    (r"^(\d+) dersin dış önşartı varsayıldı$", "outside prerequisites assumed for $1 courses"),
    (r"^önşart varsayıldı: (.+)$", "prerequisite assumed: $1"),
]
