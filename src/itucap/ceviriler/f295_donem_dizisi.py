"""Faz 295 — önşart haritası dönem dönem."""

TAM = {
    "Dersler neye göre dizilsin": "How to arrange the courses",
    "Dönemler": "Terms",
    "Seçmeli": "Elective",
    "Alınanlar": "Taken",
    "Yarıyılı yazmayan": "No semester given",
    "Yarıyılsız": "No semester",
    "Dönemi belli olmayan": "Term not known",
    "Belirsiz": "Not known",
    "Yarıyıllar resmî ders planındaki gibi.": "Semesters are as in the official course plan.",
    "seçilince aynı dersler ders planındaki yarıyıllara göre, seçmelilerle birlikte dizilir.":
        "arranges the same courses by the semesters of the course plan, electives included.",
    # Yenilikler
    "Dersler dönem dönem de dizilebiliyor": "Courses can also be listed term by term",
    "Kademeler sayfasında “Dönemler”e basınca dersler, ders planınızdaki yarıyıllara göre sıralanıyor; seçmeliler de "
    "kendi yarıyılında, önşart hatları yerinde. ÇAP ve yandalda yarıyıl yazmadığından dersler yol haritanızdaki "
    "dönemlerde.":
        "Press “Terms” on the Tiers page to list the courses by the semesters of your course plan, with electives in "
        "their own semester and the prerequisite lines kept. Double major and minor plans give no semesters, so those "
        "courses are in the terms of your roadmap.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^en az ([\d.]+) kredi$", "at least $1 credits"),
    (r"^ÇAP planında yarıyıl yazmıyor; dersler yol haritanızdaki dönemlere göre dizildi\.$",
     "The double major plan gives no semesters, so the courses are in the terms of your roadmap."),
    (r"^Yandal planında yarıyıl yazmıyor; dersler yol haritanızdaki dönemlere göre dizildi\.$",
     "The minor plan gives no semesters, so the courses are in the terms of your roadmap."),
    (r"^ÇAP planında yarıyıl yazmıyor; her ders, önşartlarına göre alınabileceği en erken dönemde\.$",
     "The double major plan gives no semesters, so each course is in the earliest term its prerequisites allow."),
    (r"^Yandal planında yarıyıl yazmıyor; her ders, önşartlarına göre alınabileceği en erken dönemde\.$",
     "The minor plan gives no semesters, so each course is in the earliest term its prerequisites allow."),
    (r"^· (\d+)\. yarıyıl · Kademe (\d+) · ([\d.]+) kredi$", "· Semester $1 · Tier $2 · $3 credits"),
    (r"^· (\d+)\. yarıyıl · Kademe (\d+) · ([\d.]+) kredi · en fazla 1 kademe zincir açar$",
     "· Semester $1 · Tier $2 · $3 credits · unlocks 1 more tier"),
    (r"^· (\d+)\. yarıyıl · Kademe (\d+) · ([\d.]+) kredi · en fazla (\d+) kademe zincir açar$",
     "· Semester $1 · Tier $2 · $3 credits · unlocks up to $4 more tiers"),
]
