"""Faz 236 — program yan paneli: tek uyarı kutusu, "Diğer işlemler" menüsü."""
TAM = {
    "Diğer işlemler": "More actions",
}
KALIPLAR = [
    (r"^⚠ (\d+) uyarı$", "⚠ $1 warnings"),
    (r"^(\d+) kredi plan dışı$", "$1 credits outside the plan"),
    (r"^([A-ZÇĞİÖŞÜ]{2,4} \d{3}[A-Z]?) dolu$", "$1 full"),
    (r"^([A-ZÇĞİÖŞÜ]{2,4} \d{3}[A-Z]?) tekrar$", "$1 retake"),
]
