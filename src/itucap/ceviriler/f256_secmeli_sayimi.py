"""Faz 256 — geçilen bir seçmeli yalnız bir yuva doldurur."""

TAM = {
    "Bu planda sayılmayan seçmeli (yuvası dolu):": "Elective that doesn't count in this plan (its places are taken):",
    "Geçilen her seçmeli artık bir kez sayılıyor": "Each elective you passed now counts once",
    "Aynı ders planda birkaç seçmeli yuvasında bulunabiliyor. Geçtiğiniz ders artık yalnız birini dolduruyor; "
    "ilerleme yüzdeniz düştüyse sebebi bu. Kalan seçmeli yuvaları aday derslerde ve yol haritasında görünüyor.":
        "The same course can be an option in several elective places of a plan. A course you passed now fills only one "
        "of them; if your progress went down, this is why. The elective places you still have to fill now show up in "
        "the candidate courses and the roadmap.",
}

KALIPLAR: list = []
