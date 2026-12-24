"""Faz 270 — telefon düzeni: haftanın küçük görünümü, süzgeç düğmesi, süren ders çubuğu."""

TAM = {
    "Filtreler": "Filters",
    "Telefonda haftanız tek ekranda": "Your week on one phone screen",
    "Haftalık program telefonda küçük bir haftayla açılıyor: her ders kendi saatinde, kaydırmadan görünüyor. "
    "Aday derslerde ikincil süzgeçler “Filtreler” düğmesinde; Bugün, süren dersin ne kadar kaldığını gösteriyor.":
        "On phones the timetable now opens with a small week: every class sits at its own hour, visible without scrolling. "
        "In candidate courses, the less used filters are behind “Filters”; Today shows how much of the current class is left.",
}
KALIPLAR = [
    (r"^Filtreler \((\d+)\)$", "Filters ($1)"),
    (r"^(\d+) dk kaldı$", "$1 min left"),
    (r"^(\d+) sa kaldı$", "$1 h left"),
    (r"^(\d+) sa (\d+) dk kaldı$", "$1 h $2 min left"),
]
