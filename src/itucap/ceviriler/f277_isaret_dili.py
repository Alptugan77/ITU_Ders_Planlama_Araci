"""Faz 277 — Program bloklarındaki işaretler ve sıkışık geçiş çizimi."""

TAM = {
    "dolu şube": "full section",
    "sıkışık geçiş": "tight transfer",
    "saate kilitli": "locked to time",
    "kontenjan dolu": "section full",
}
KALIPLAR = [
    # Bloğun ipucu: ders · öğretim üyesi · yer … · işaretlerin nedeni.
    *[(rf"^(.+) · {tr}{dolu_tr} · önceki ders (\S+) \((\d+) dk ara\)$", f"$1 · {en}{dolu_en} · previous class ${n} (${n + 1} min gap)")
      for tr, en, n in ((r"derslik OBS'de bildirilmemiş", "room not given on OBS", 2), (r"derslik (\S+)", "room $2", 3))
      for dolu_tr, dolu_en in ((" · kontenjan dolu", " · section full"), ("", ""))],                  # Faz 304
    (r"^(.+) · kontenjan dolu · önceki ders (\S+) \((\d+) dk ara\)$", "$1 · section full · previous class $2 ($3 min gap)"),
    (r"^(.+) · önceki ders (\S+) \((\d+) dk ara\)$", "$1 · previous class $2 ($3 min gap)"),
    (r"^(.+) · kontenjan dolu$", "$1 · section full"),
    (r"^(\d+) dk ara$", "$1 min gap"),
    (r"^~(\d+) dk yürüme$", "~$1 min walk"),
]
