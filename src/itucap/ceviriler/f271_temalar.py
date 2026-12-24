"""Faz 271 — tema seçimi ve Arı teması."""

TAM = {
    "Renkleri, yazı tipini ve çizimleri değiştirir. Dersleriniz ve sayfaların düzeni aynı kalır.":
        "Changes the colours, the typeface and the drawings. Your courses and the page layout stay the same.",
    "Açık ya da koyu": "Light or dark",
    "Otomatik": "Automatic",
    "Otomatik, telefonunuzun ya da bilgisayarınızın ayarını izler. Seçim hemen uygulanır ve bu tarayıcıda saklanır.":
        "Automatic follows your phone or computer setting. Your choice applies right away and is saved in this browser.",
    "Bal rengi ve petek": "Bee: honey and honeycomb",
    "Klasik": "Classic",
    "Sade kartlar, önceki görünüş": "Plain cards, the previous look",
    "Görünüşü seçin; açık, koyu ya da cihazınıza göre.": "Choose the look; light, dark or following your device.",
    "Tamam": "Done",
    "Yeni görünüş: Arı": "A new look: Arı (bee)",
    "Bal rengi ve petek: bulunduğunuz sayfa, tarihler ve mezuniyet planınız peteğin gözleri. "
    "Planda tamamlanan her yuva dolu bir göz. Önceki görünüşe “Tema”dan dönebilirsiniz.":
        "Honey and honeycomb: the page you are on, the dates and your degree plan are cells of the comb. "
        "Every completed slot of the plan is a filled cell. You can go back to the previous look under “Theme”.",
}
KALIPLAR = [
    (r"^(\d+) tamam$", "$1 done"),
    (r"^(\d+) bu dönem$", "$1 this term"),
    (r"^(\d+) kalan$", "$1 left"),
]
