"""Faz 234 — üst çubukta veri çipi."""
TAM = {
    "Veri tarihi bilinmiyor": "Data date unknown",
    "Veri tarihi, açık şube sayısı ve dönem yükü sınırı": "Data date, open sections and term credit limit",
}
KALIPLAR = [
    (r"^Veri: bugün (\d\d:\d\d)$", "Data: today $1"),
    (r"^Veri: dün (\d\d:\d\d)$", "Data: yesterday $1"),
    (r"^Veri: (\d+) gün önce$", "Data: $1 days ago"),
    (r"^Veri: (.+)$", "Data: $1"),
]
