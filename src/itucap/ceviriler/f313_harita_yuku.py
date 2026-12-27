"""Faz 313 — yol haritasının varsayılan dönem yükü."""

TAM = {
    "Yol haritası olağan yükle kuruluyor": "The roadmap now uses a normal load",
    "Dönem başına 40 kredi yerine 22 kredi (ikinci programınız varsa 25). Mezuniyet tahmininiz bir iki dönem ileri gidebilir; sınırınızla hesaplayan düğme bitiş kartlarının altında.":
        "22 credits per term instead of 40 (25 with a second programme). Your graduation estimate may move a term or two later; the button below the finish cards uses your own limit instead.",
    "Olağan yüke dön": "Back to the normal load",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Sınırınız olan ([\d.]+) krediyle hesapla$", "Recalculate with your limit of $1 credits"),
    (r"^Her dönem en fazla ([\d.]+) kredi \(olağan yük\) alınacağı varsayılmıştır; GNO değiştiğinde sınır da değişebilir\.$",
     "At most $1 credits per term (a normal load) are assumed; the limit may change with your GPA."),
]
