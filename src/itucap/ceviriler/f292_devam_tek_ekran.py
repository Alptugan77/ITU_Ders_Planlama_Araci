"""Faz 292 — Devam takibi tek ekranda."""

TAM = {
    "Son 7 günde işaretlenmeyen": "Not marked in the last 7 days:",
    "Devam takibi tek ekranda": "Attendance on one screen",
    "Her ders tek satır: kalan hakkınız ve durumu. Tarihler satıra basınca açılıyor. Son 7 günde işaretlemediğiniz dersler ayrı listede; işaretsizlerin hepsini tek düğmeyle “geldim” sayabilir, geri alabilirsiniz.":
        "One line per course with the absences you have left. Tap a line to see its dates. Classes you haven't marked in the last 7 days are in a separate list, and one button counts everything unmarked as attended, which you can undo.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^Bütün işaretsizleri “geldim” say \((\d+)\)$", "Count all unmarked as attended ($1)"),
    (r"^(\d+) ders “geldim” olarak işaretlendi$", "$1 classes marked as attended"),
]
