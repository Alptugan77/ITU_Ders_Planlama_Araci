"""Faz 222 — dersi geçmiş dönemlerde verenler."""
TAM = {
    "Geçmiş dönemlerde verenler": "Taught in past terms by",
    "geçmiş dönemlerde görünmüyor": "not seen in past terms",
    "Kaynak: OBS ders programının arşivi (keepdying/itu-web-archive); her dönemin son görüntüsü, ek sınav şubeleri hariç. ×2: iki şube.":
        "Source: archive of the OBS course schedule (keepdying/itu-web-archive); the last snapshot of each term, extra exam sections excluded. ×2: two sections.",
    "Dersi geçmişte kimler verdi": "Who taught a course before",
    "Ders penceresinde son 6 dönemde dersi veren hocalar ve bu dönemki hocanın kaç dönemde verdiği.":
        "The course window lists who taught the course in the last 6 terms and in how many of them this term's instructor taught it.",
}
KALIPLAR = [
    (r"^1 dönemde verdi$", "taught it in 1 term"),
    (r"^(\d+) dönemde verdi$", "taught it in $1 terms"),
]
