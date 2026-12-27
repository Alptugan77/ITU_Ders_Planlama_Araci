"""Faz 301 — "Dönem notlarınız" penceresi."""

TAM = {
    "Dönem notlarınız": "Your grades this term",
    "Notları gir": "Enter grades",
    "Kalan notları gir": "Enter the rest",
    "Açıklanan notları gir": "Enter the grades that are out",
    "Açıklanan notları seçin; gelmeyenleri boş bırakıp sonra ekleyebilirsiniz.":
        "Pick the grades that are out. Leave the others empty and add them later.",
    "Bu dönemin bütün notları girilmiş. Değişen bir not varsa buradan düzeltin.":
        "All grades of this term are in. If one has changed, correct it here.",
    "Önce bu dönem aldığınız dersleri girin; notları burada tek tek seçersiniz. Geçmiş dönemler için transkriptinizi yükleyebilirsiniz.":
        "Enter the courses you take this term first, then pick their grades here. For past terms you can upload your transcript.",
    "Hepsini transkriptten al (PDF ya da metin)": "Get them all from a transcript (PDF or text)",
    "Notları seçtikçe ortalamanız burada hesaplanır.": "Your average appears here as you pick grades.",
    "Bu dönem": "This term",
    "seçin": "pick",
    "Önce en az bir dersin notunu seçin.": "Pick a grade for at least one course first.",
    "Notlarınız kaydedildi": "Your grades are saved",
    "Dönemin bütün notları tamam. Kesin ortalamanız OBS’dedir.": "All grades of the term are in. Your official GPA is on OBS.",
    "Yeni dönemin programını kur": "Build next term's timetable",
    "Notlar geri alındı": "Grades undone",
    "Açıklanan harf notlarını seçin; dönem ortalamanız ve GNO’nuz hemen hesaplanır.":
        "Pick the letter grades that are out; your term average and GPA update at once.",
    "Notlarınız açıklandıkça tek pencerede": "Your grades in one window as they come out",
    "Finaller bitince Bugün’de “Notları gir” çıkıyor. Dönemin dersleri alt alta; notu seçtikçe dönem ortalamanız ve GNO’nuz değişiyor, kaydedince kredi sınırınız, sınıfınız ve tahmini mezuniyetinizdeki değişiklik yazıyor. Arama kutusuna “notlarım açıklandı” yazmak da açıyor.":
        "Once finals are over, Today shows “Enter grades”. The term's courses are listed together; your term average and GPA change as you pick, and after saving you see what changed in your credit limit, class year and expected graduation. Typing “my grades are out” in the search box opens it too.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d+) / (\d+) ders$", "$1 / $2 courses"),
    (r"^(\d+) / (\d+) ders · $", "$1 / $2 courses · "),
    (r"^Kredi sınırı (\d+) → (\d+)$", "Credit limit $1 → $2"),
    (r"^Notu beklenen (\d+) ders:$", "Still waiting for $1:"),
    (r"^(\d+(?:\.\d+)?) kredi$", "$1 credits"),
]
