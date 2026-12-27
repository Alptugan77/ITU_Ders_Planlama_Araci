"""Faz 312 — öneriler üç ayrı yükte: olağan, hafif, yoğun."""

TAM = {
    "Olağan": "Normal",
    "Hafif": "Light",
    "Yoğun": "Heavy",
    "Planlanan": "Planned",
    "Öneriler üç yüktedir: olağan en çok 22 kredi (ikinci programla 25), hafif en çok 15 (ikinci programla 18), yoğun not ortalamanızın izin verdiği sınıra kadar. Yol haritasına kaydettiğiniz yük olağanın yerine geçer.":
        "Suggestions come in three loads: normal is up to 22 credits (25 with a second programme), light is up to 15 (18 with a second programme), and heavy goes up to the limit your GPA allows. A load you saved in the roadmap replaces the normal one.",
    "Öneriler artık üç ayrı yükte": "Suggestions now come in three loads",
    "Program sayfasında aynı yükün üç benzer önerisi yerine olağan, hafif ve yoğun program var. Olağan en çok 22 kredi; yoğun, not ortalamanızın izin verdiği sınıra kadar çıkıyor.":
        "Instead of three similar suggestions with the same load, the Timetable page has a normal, a light and a heavy one. Normal is up to 22 credits; heavy goes up to the limit your GPA allows.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    kalip for tr, en in (("Olağan", "Normal"), ("Hafif", "Light"), ("Yoğun", "Heavy"), ("Planlanan", "Planned"))
    for kalip in (
        (rf"^{tr} (\d)$", rf"{en} $1"),
        (rf"^{tr} yük( \d)?$", rf"{en} load$1"),
        (rf"^{tr} ızgaraya yüklenir \(geri alınabilir\)$", rf"Loads the {en.lower()} suggestion (can be undone)"),
        (rf"^{tr} = Izgaradaki$", rf"{en} = On the grid"),
        (rf"^{tr} = Kaydedilen$", rf"{en} = Saved"),
        (rf"^{tr} = Izgaradaki = Kaydedilen$", rf"{en} = On the grid = Saved"),
        (rf"^{tr} programına göre$", rf"Compared with the {en.lower()} suggestion"),
    )
]
