"""Faz 277 — Program bloklarındaki işaretler ve sıkışık geçiş çizimi."""

TAM = {
    "dolu şube": "full section",
    "sıkışık geçiş": "tight transfer",
    "saate kilitli": "locked to time",
    "kontenjan dolu": "section full",
}
KALIPLAR = [
    # Bloğun ipucu: ders · öğretim üyesi · yer … · işaretlerin nedeni.
    (r"^(.+) · kontenjan dolu · önceki ders (\S+) \((\d+) dk ara\)$", "$1 · section full · previous class $2 ($3 min gap)"),
    (r"^(.+) · önceki ders (\S+) \((\d+) dk ara\)$", "$1 · previous class $2 ($3 min gap)"),
    (r"^(.+) · kontenjan dolu$", "$1 · section full"),
    (r"^(\d+) dk ara$", "$1 min gap"),
    (r"^~(\d+) dk yürüme$", "~$1 min walk"),
]
