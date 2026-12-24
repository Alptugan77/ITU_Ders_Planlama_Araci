"""Faz 258 — sınıf (plan kredisi), kayıt saati ve kredi yükü."""

TAM = {
    "Sınıf": "Year",
    "ÇAP: 4. sınıf saati": "Double major: year 4 slot",
    "UOLP: 4. sınıf saati": "Dual diploma: year 4 slot",
    "Güz kaydı herkese yeniden açık (12:00–17:00)": "Fall registration reopens for everyone (12:00–17:00)",
    "Güz ekle-bırak": "Fall add/drop",
    "Güz dersten çekilme (transkriptte T)": "Fall course withdrawal (T on the transcript)",
    "Sınıfınız artık kredinizden": "Your year now comes from your credits",
    "Yönetmelikte sınıf, planınızda tamamladığınız krediyle belirleniyor: 30, 60 ve 95 kredi. Gözetim sınırı ve kayıt "
    "saatiniz buna göre gösteriliyor. ÇAP ve UOLP öğrencileri 4. sınıf saatinde kaydoluyor. Birinci yarıyılda ve son "
    "sınıfta 13 kredilik alt sınır uygulanmıyor.":
        "The regulation sets your year by the plan credits you've completed: 30, 60 and 95. Your watch-list limit and "
        "registration slot now follow that. Double-major and dual-diploma students register in the 4th-year slot. The "
        "13-credit minimum doesn't apply in the first semester or the final year.",
}

KALIPLAR: list = [
    (r"^Sınıf, planda tamamlanan krediden belirlenir \(30, 60 ve 95 kredi\); sizin krediniz ([\d.]+)\. "
     r"GNO transkriptten hesaplanan tahmindir\.$",
     "Your year comes from your completed plan credits (30, 60 and 95); yours: $1. GPA is an estimate from the transcript."),
    (r"^(\d)\. sınıf, bu dönemi geçerseniz$", "year $1 if you pass this term"),
]
