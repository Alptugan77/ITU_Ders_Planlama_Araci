"""Faz 314 — kayıt gününün soruları (cevaplar `iki()` ile, burada yalnız sayfa metni)."""

TAM = {
    "Kepler her istekten sonra 3 saniye bekletir; süre dolmadan yeniden gönderirseniz bekleme baştan başlar.":
        "Kepler makes you wait 3 seconds after each request; sending again before that restarts the wait.",
    "Kayıt gününün soruları cevaplanıyor": "Answers for registration day",
    "Soru kutusu artık dolan şubeye çözüm buluyor, CRN'leri hangi sırayla gireceğinizi söylüyor; kaydı kaçırırsanız ya da dersler çakışırsa ne olacağını kaynağıyla yazıyor.":
        "The question box now finds a way around a full section and tells you which CRN to enter first; it also explains, with its source, what happens if you miss registration or courses overlap.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = []
