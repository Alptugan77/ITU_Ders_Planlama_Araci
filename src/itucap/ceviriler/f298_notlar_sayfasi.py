"""Faz 298 — Kredi ve not eşikleri sayfası: önce beklenen notlar, kurallar tek satır."""

TAM = {
    "GNO eşikleri": "GPA thresholds",
    "Sınırlar ve mezuniyet koşulları": "Limits and graduation requirements",
    "Akademik durum": "Academic standing",
    "normal": "normal",
    "normal, eşiğe yakın": "normal, close to the threshold",
    "gözetim listesi": "watch list",
    "İkinci anadal dönem tabanı": "Double major minimum per term",
    "hesaplanamıyor": "can't be calculated",
    "Kredi koşulu bekleyen dersler": "Courses waiting for credits",
    "Zorunlu staj": "Compulsory internship",
    "Eşik": "Threshold",
    "Mezuniyete kadar": "Until graduation",
    "yetmiyor": "not enough",
    "Geçmişteki ortanca notlarla doldur": "Fill with past median grades",
    "ÇAP'a devam": "Double major continuation",
    "Yandal'a devam": "Minor continuation",
    "ÇAP mezuniyeti — üniversite GNO": "Double major graduation — university GPA",
    "ÇAP mezuniyeti — ikinci anadal ortalaması": "Double major graduation — second major average",
    "ÇAP'a devam: yönerge, eşiğin altına bir defaya mahsus düşülmesine izin verir; ikinci kez düşülmesi durumunda kayıt silinir.":
        "Double major continuation: the directive allows falling below this threshold once; a second time ends the enrollment.",
    "Yandal'a devam: yönerge, eşiğin altına bir defaya mahsus düşülmesine izin verir; ikinci kez düşülmesi durumunda kayıt silinir.":
        "Minor continuation: the directive allows falling below this threshold once; a second time ends the enrollment.",
    "Bitirme çalışmasına başlamak için en az 95 kredi tamamlanmış olmalı.": "At least 95 credits must be completed to start the graduation project.",
    "Geçilen İngilizce dersler": "Completed English courses",
    "Plan dersleri:": "Plan courses:",
    "Notlar sayfası kısaldı": "The grades page is shorter",
    "Kredi ve not eşikleri önce GNO'nuzu, sonra bu dönem beklediğiniz notları gösteriyor. Kredi sınırı, akademik durum, bitirme, İngilizce ve staj koşulları tek satır; açıklaması satıra basınca açılıyor.":
        "Credit and grade thresholds now starts with your GPA, then the grades you expect this term. The credit limit, academic standing, graduation project, English and internship rules take one line each; tap a line for the details.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^/ (\d+) sağlanıyor$", "/ $1 met"),
    (r"^/ (\d+) iş günü$", "/ $1 workdays"),
    (r"^%([\d.]+)$", "$1%"),
    (r"^/ %(\d+)$", "/ $1%"),
]
