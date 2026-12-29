"""Faz 321 — önşartı öğrencinin planında olmayan zorunlu ders."""

TAM = {
    "önşartı bölüme sorun": "ask about the prerequisite",
    "Bu önşart planınızdaki hiçbir dersle sağlanmıyor. Kayıt sistemi dersi kabul etmeyebilir; kayıttan önce bölümünüze sorunuz.":
        "No course in your plan meets this prerequisite. Registration may refuse the course; ask your department before you register.",
    "Önşartı planınızda olmayan ders artık gizlenmiyor": "A course is no longer hidden when its prerequisite isn't in your plan",
    "Bitirme projeniz, planınızda yer almayan bir önşart yüzünden “alınamaz” görünüyordu. Artık öneriliyor; yanında eksik önşart ve “bölüme sorun” uyarısı yazıyor.":
        "Your final project looked impossible to take because of a prerequisite that isn't in your plan. It is now suggested, with the missing prerequisite and an “ask your department” note beside it.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^([A-Z]{2,4} \d{3,4}\S*) önşartı planınızda yok$", r"prerequisite \1 isn't in your plan"),
    (r"^(\S+ \S+) veya (\S+ \S+) önşartı planınızda yok$", r"prerequisite \1 or \2 isn't in your plan"),
    (r"^.+(?:,| veya) .+ önşartı planınızda yok$", "several prerequisites aren't in your plan"),
]
