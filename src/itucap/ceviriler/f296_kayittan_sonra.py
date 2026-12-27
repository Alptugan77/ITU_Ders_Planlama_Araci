"""Faz 296 — kayıttan sonra Program sayfası: finallerde önce sınavlar."""

TAM = {
    "Final programı": "Exam schedule",
    "Önerileri göster": "Show suggestions",
    "Kaydedilen programa dön": "Back to the saved schedule",
    "Haftalık ders programı": "Weekly class schedule",
    "hepsi bitti": "all done",
    "Program sayfası finallerde sınavlarla açılıyor": "During finals the schedule page opens with your exams",
    "Finaller başlayınca Program sayfasında önce kalan sınavlarınız, aralarındaki boş günler ve sınav yerleri geliyor; haftalık dersler bir düğmenin ardında. Ders ekleme bittikten sonra öneriler, doluluk ve kayıt düğmeleri de çekiliyor; “Önerileri göster” hepsini geri getiriyor.":
        "Once finals begin, the schedule page first shows your remaining exams, the free days between them and the exam rooms; weekly classes are behind a button. After add/drop ends, suggestions, seat counts and registration buttons step back too; “Show suggestions” brings them all back.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^sınav kaldı · sıradaki$", "exams left · next one"),
    (r"^sınav · (\d+ \S+) – (\d+ \S+) ·$", "exams · $1 – $2 ·"),
    (r"^1 boş gün$", "1 free day"),
    (r"^(\d+) boş gün$", "$1 free days"),
    (r"^Biten (\d+) sınav$", "Finished exams ($1)"),
    (r"^son ders günü (\d+) (\S+)$", "last day of classes $1 $2"),
    (r"^1 ders ·$", "1 course ·"),
    (r"^(\d+) ders ·$", "$1 courses ·"),
]
