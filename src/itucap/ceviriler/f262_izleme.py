"""Faz 262 — kontenjan izleme sitede."""
TAM = {
    "Yeni şube açıldı": "New section opened",
    "yeni şube açıldı": "new section opened",
    "İzlediğiniz derste yer açılınca ya da yeni şube eklenince haber verilir.":
        "You're told when a seat opens or a new section is added in a course you watch.",
    "Site bir sekmede açıkken beş dakikada bir bakılır.": "Checked every five minutes while the site is open in a tab.",
    "Bu ders izleniyor; yer açılınca bildirim gelecek.": "You're watching this course; you'll get a notification when a seat opens.",
    "Bu ders izleniyor. Bildirimler kapalı; yer açılınca yalnız sitede yazar.":
        "You're watching this course. Notifications are off, so an open seat is only shown on the site.",
    "Bildirimleri aç": "Turn on notifications",
    "bu dönem şubesi yok": "no section this term",
    "henüz bakılmadı": "not checked yet",
    "İzlediğiniz dersler": "Courses you watch",
    "İzlediğiniz ders yok. Bir dersin penceresindeki “Kontenjanı izle” düğmesiyle eklenir.":
        "You aren't watching any course. Add one with the “Watch quota” button in a course's window.",
    "Son bakış:": "Last checked:",
    "“Kontenjanı izle” artık sitede çalışıyor": "“Watch quota” now works on the website",
    "Dolu ya da açılmamış bir dersi izleyin: yer açılınca veya yeni şube eklenince site haber verir. Kontenjanı yenilemek artık kaydetmediğiniz programı da silmiyor.":
        "Watch a course that is full or not offered: the site tells you when a seat opens or a new section is added. Refreshing seats no longer wipes a timetable you haven't saved.",
}
KALIPLAR = [
    (r"^\((\d+) boş\)$", "($1 open)"),
    (r"^Yer açıldı: (.+)$", "Seats opened: $1"),
    (r"^izlediğiniz derste yer açıldı: (.+)$", "seats opened in a course you watch: $1"),
    (r"^İzlediğim dersler \((\d+)\)$", "Courses I watch ($1)"),
    (r"^(\S+ \S+) izleniyor$", "Watching $1"),
    (r"^(\S+ \S+) artık izlenmiyor$", "No longer watching $1"),
    (r"^1 şubede (\d+) boş yer$", "$1 open seats in 1 section"),
    (r"^(\d+) şubede (\d+) boş yer$", "$2 open seats in $1 sections"),
    (r"^1 şube, yer yok$", "1 section, no seats"),
    (r"^(\d+) şube, yer yok$", "$1 sections, no seats"),
]
