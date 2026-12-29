"""Faz 283 — "Bu dönem aldığınız dersler" penceresi."""

TAM = {
    "Bu dönem aldığınız dersler": "Courses you take this term",
    "Derslerimi gir": "Enter my courses",
    "Dersleri düzenle": "Edit courses",
    "Kayıtlı olduğunuz dersleri ekleyin; Bugün, finaller ve devam takibi bu listeye göre çalışır. Kepler’e ya da OBS’ye bir şey gönderilmez.":
        "Add the courses you are registered in. Today, finals and attendance all work from this list. Nothing is sent to Kepler or OBS.",
    "Ders kodu, adı ya da CRN": "Course code, name or CRN",
    "örn. MAT 103E": "e.g. MAT 103E",
    "OBS’den kopyaladığınız listeyi de buraya yapıştırabilirsiniz.": "You can also paste the list you copied from OBS here.",
    "Planınızda bu dönem olanlar": "In your plan this term",
    "Şubenizi seçin": "Choose your section",
    "Şubeyi değiştir": "Change section",
    "Çıkar": "Remove",
    "Bu dönem açılan dersler arasında bulunamadı.": "Not found among this term's courses.",
    "Dersler aranıyor…": "Looking up courses…",
    "Bu dersler zaten listede.": "These courses are already in the list.",
    "Derslerinizi kod, ad ya da CRN ile girin; OBS listesi de yapıştırılabilir.":
        "Enter your courses by code, name or CRN; you can also paste the OBS list.",
    "kaydettiğiniz programda": "in your saved timetable",
    # Yardım sayfasındaki madde
    "ile Plan A / B / C saklama; kayıtlı olduğunuz dersleri": "to keep Plan A / B / C; enter the courses you are registered in, by code or CRN, in the",
    "penceresinden kod ya da CRN ile girme.": "window.",
    "Derslerinizi bir kez girin, gerisi kendiliğinden gelsin": "Enter your courses once, the rest follows",
    "Bugün, finaller ve devam takibi aldığınız derslere göre çalışır. Artık hepsini tek pencereden girebilirsiniz: ders kodu, adı ya da CRN yazın ya da OBS’den kopyaladığınız listeyi yapıştırın. Aracın önermediği bir dersi kaydedince programdan düşmesi de düzeltildi.":
        "Today, finals and attendance work from the courses you take. You can now enter them all in one window: type a course code, name or CRN, or paste the list you copied from OBS. Also fixed: a saved course that the tool doesn't suggest no longer drops out of your timetable.",
}
KALIPLAR = [
    (r"^1 ders, ([\d.]+) kredi$", r"1 course, $1 credits"),        # Faz 326
    (r"^1 ders kaydedildi$", "1 course saved"),
    (r"^(\d+) ders, ([\d.]+) kredi$", r"$1 courses, $2 credits"),
    (r"^(\S+ \S+) ile (\S+ \S+) saatleri çakışıyor\.?$", r"$1 and $2 overlap"),
    (r"^(\d+) ders eklendi\.$", r"$1 added."),
    (r"^(\d+) dersin şubesi değişti\.$", r"Section changed for $1."),
    (r"^(\d+) ders eklendi\. (\d+) dersin şubesi değişti\.$", r"$1 added. Section changed for $2."),
    (r"^(\d+) ders eklendi\. Bu dönem açılanlar arasında yok: (.+)$", r"$1 added. Not offered this term: $2"),
    (r"^(\d+) dersin şubesi değişti\. Bu dönem açılanlar arasında yok: (.+)$", r"Section changed for $1. Not offered this term: $2"),
    (r"^Şubenizi seçin \((\d+) şube; CRN’sini yukarıya yazmak daha hızlı\)$", r"Choose your section ($1 sections; typing the CRN above is faster)"),
    (r"^Bu dönem açılanlar arasında yok: (.+)$", r"Not offered this term: $1"),
    (r"^(\S+ \S+) bu dönem açılmamış\.$", r"$1 isn't offered this term."),
    (r"^(\S+ \S+) eklendi, şubenizi seçin\.$", r"$1 added. Choose your section."),
    (r"^(\S+ \S+) eklendi\.$", r"$1 added."),
    (r"^(\S+ \S+) zaten listede\.$", r"$1 is already in the list."),
    (r"^(\S+ \S+) çıkarıldı\.$", r"$1 removed."),
    (r"^(\S+ \S+) için şubenizi seçin\.$", r"Choose your section for $1."),
    (r"^(\S+ \S+): CRN (\d+) seçildi\.$", r"$1: CRN $2 selected."),
    (r"^(\S+ \S+) dersini çıkar$", r"Remove $1"),
    (r"^(\S+ \S+): şubeyi değiştir$", r"$1: change section"),
    (r"^(\d+) ders kaydedildi$", r"$1 courses saved"),
]
