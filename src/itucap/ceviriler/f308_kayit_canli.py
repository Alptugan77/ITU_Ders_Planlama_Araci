"""Faz 308 — kayıt gününde kontenjan kendiliğinden güncel."""

TAM = {
    "Güncel kontenjan alınamadı.": "Couldn't get the current seat numbers.",
    "Programınızdaki şube doldu": "A section in your timetable is full",
    "Kayıt gününde kontenjan kendiliğinden güncel": "Seat numbers stay current by themselves on registration days",
    "Kayıt ve ekle-bırak günlerinde kontenjan açılışta ve ekran açıkken beş dakikada bir alınıyor; sayının saati yanında yazıyor. Programınızdaki bir şube dolarsa haber veriliyor.":
        "On registration and add/drop days seat numbers are fetched when you open the app and every five minutes while it's on screen, with their time next to them. You're told if a section in your timetable fills up.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Kontenjan (.+) itibarıyla\.$", "Seats as of $1."),
    (r"^Kaynak (\d+) dakikadır değişmedi\.$", "The source hasn't changed for $1 minutes."),
    (r"^Programınızda dolan: (.+)$", "Now full in your timetable: $1"),
]
