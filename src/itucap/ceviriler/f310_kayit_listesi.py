"""Faz 310 — kayıt günü listesi."""

TAM = {
    "Bütün CRN'leri kopyala": "Copy all CRNs",
    "Kayıt tarihleri": "Registration dates",
    "Buna geç": "Switch",
    "aynı havuzdan": "from the same pool",
    "Kayıt günü listesi yarıya indi": "The registration-day list is half as long",
    "Liste girilecek ilk CRN'yle başlıyor: her ders tek satır, yedek şubeleri kendi altında. Denetim ve tarihler kapalı duruyor; şube değiştirince değişiklik hemen kaydediliyor.":
        "The list starts with the first CRN to enter: one row per course, with its backup sections underneath. The check and the dates stay folded, and switching a section is saved right away.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d+) / (\d+) girildi$", "$1 / $2 entered"),
    (r"^Yedek \((\d+)\)$", "Backups ($1)"),
    (r"^(\S+ \S+) yedekleri \((\d+)\)$", "Backups for $1 ($2)"),
    (r"^(\d+) şube daha var\.$", "$1 more sections."),
    (r"^(\d+) şube daha var \((\d+) tanesi dolu\)\.$", "$1 more sections ($2 full)."),
    (r"^(.+) → (\S+ \S+) CRN (\d+) \(kopyalandı\)$", "$1 → $2 CRN $3 (copied)"),
]
