"""Faz 240 — Araçlar sayfasında arama ve son kullanılanlar."""
TAM = {
    "Araç ara: yaz okulu, takvim, dilekçe…": "Search tools: summer school, calendar, petition…",
    "Araçlarda ara": "Search tools",
    "Son kullandıklarınız": "Recently used",
    "Tam eşleşme yok; yakın sonuçlar.": "No exact match; close results.",
    "Eşleşen araç yok. Ders ya da CRN arıyorsanız üstteki Ara (⌘K) kullanılabilir.":
        "No matching tool. To find a course or CRN, use Search (⌘K) at the top.",
}
KALIPLAR = [
    (r"^Sonuçlar \((\d+)\)$", "Results ($1)"),
]
