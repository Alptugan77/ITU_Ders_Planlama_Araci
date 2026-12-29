"""Faz 325 — yarıyılda açık ders azken daha dolu haftaya geçiş."""

TAM = {
    "Yarıyılınızda açık ders azsa daha dolu hafta tek dokunuşta":
        "Few courses open in your semester? A fuller week is one tap away",
    "Yarıyılınızın derslerinden azı açıksa haftalık program bunu söylüyor; tek düğmeyle üst yarıyıl derslerini de içeren öneriye geçiyorsunuz.":
        "If only a few of your semester's courses are open, the weekly timetable says so. One button switches to a suggestion that includes courses from later semesters.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Yarıyılınızdan ve alttan alınabilecek dersler bu dönem ([\d.,]+) kredi tutuyor\.$",
     r"Courses you can take from this semester and earlier ones add up to $1 credits this term."),
    (r"^Üst yarıyıllarla ([\d.,]+) kredilik öneriyi göster$", r"Show the $1-credit suggestion with later semesters"),
]
