"""Faz 223 — Ayazağa ring saatleri."""
TAM = {
    "Ring saatleri": "Ring bus times",
    "Ayazağa yerleşke içi ring: duraktan sıradaki seferler ve dersten önceki son sefer.":
        "Ayazağa campus ring bus: next departures from your stop and the last one before your class.",
    "Ayazağa ring saatleri": "Ayazağa ring bus times",
    "Duraktan sıradaki ring seferleri ve sıradaki dersinizden önceki son sefer (İTÜ Mobil'deki hafta içi tablosu).":
        "Next ring departures from your stop and the last one before your next class (the weekday table in İTÜ Mobil).",
    "Durak": "Stop",
    "İMKB (Vadi) yurtları": "İMKB (Vadi) dorms",
    "Gölet yurtları (MED-B)": "Gölet dorms (MED-B)",
    "KYK Mühendishane yurdu önü": "In front of KYK Mühendishane dorm",
    "Arı Kapı (metro) önü": "In front of Arı Gate (metro)",
    "01:45 seferi 02:00'de Kütüphane önündeki durakta.": "The 01:45 bus is at the stop in front of the Library at 02:00.",
    "Bugün hafta sonu: hafta sonu tarifesi bilinmiyor; aşağıdaki saatler hafta içi içindir.":
        "It's the weekend: the weekend timetable isn't known; the times below are for weekdays.",
    "Şu an sürekli ring": "Continuous ring right now",
    "Sıradaki seferler:": "Next departures:",
    "Bugün bu duraktan başka sefer yok.": "No more departures from this stop today.",
    "Sıradaki dersiniz": "Your next class",
    "dersten önce bu duraktan sefer yok.": "no bus from this stop before the class.",
    "o saatte sürekli ring var.": "the ring runs continuously at that time.",
    "Bütün seferler": "All departures",
    "07:30–09:30 sürekli ring": "07:30–09:30 continuous ring",
    "13:10–14:10 öğle molası, 17:50–18:50 akşam molası.": "13:10–14:10 lunch break, 17:50–18:50 dinner break.",
    "Yerleşkeler arası süreler doğrulanmamış tahminlerdir; resmî bir kaynaktan alınmadı.":
        "Travel times between campuses are unverified estimates; they don't come from an official source.",
}
KALIPLAR = [
    (r"^(\d\d:\d\d)'a kadar$", "until $1"),
    (r"^dersten en az (\d+) dk önceki son sefer$", "last bus at least $1 min before class"),
    (r"^Kaynak: İTÜ Mobil uygulamasındaki ring tablosu \(hafta içi, Aralık 2026\)\. Yalnız Ayazağa yerleşke içi ring\. "
     r"Duraklar arası yolculuk süresi ve hafta sonu tarifesi bilinmiyor; (\d+) dk pay bir kabuldür\. Güncel saatler için İTÜ Mobil esastır\.$",
     "Source: the ring table in the İTÜ Mobil app (weekdays, December 2026). Ayazağa in-campus ring only. "
     "Travel time between stops and the weekend timetable aren't known; the $1 min margin is an assumption. İTÜ Mobil is authoritative for current times."),
]
