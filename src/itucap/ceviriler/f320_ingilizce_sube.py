"""Faz 320 — Türkçe programın plan dersi İngilizce şubeyle açılıyor."""

TAM = {
    "İngilizce şube": "English section",
    "Bu kodla şubesi yok; İngilizce şubesi programınıza açık":
        "No section has this code; its English section is open to your programme",
    "Türkçe programlarda İngilizce şube planınızdan sayılıyor":
        "In Turkish programmes the English section counts for your plan",
    "Planınız BLG 223 yazıyor ama bölümünüze yalnız BLG 223E açılmışsa ders artık öneriliyor; geçtiyseniz planınızda tamamlanmış görünüyor.":
        "If your plan says BLG 223 but only BLG 223E is open to your department, the course is now suggested. If you already passed it, your plan shows it as completed.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\S+ \S+) dersinin İngilizce şubesi$", r"English section of \1"),
    (r"^planda (\S+ \S+), İngilizce şube$", r"\1 in your plan, English section"),
    (r"^Planda yazan (\S+ \S+) dersinin İngilizce şubesi; programınıza açıktır\. Geçildiğinde (\S+ \S+) tamamlanmış sayılır\.$",
     r"The English section of \1 in your plan; it is open to your programme. When you pass it, \2 counts as completed."),
    (r"^(\S+ \S+) bu dönem açık — plandaki ders önce$", r"\1 is open this term, so the course in the plan comes first"),
    (r"^(\S+ \S+) \((\S*)\) bu dersin İngilizce karşılığıdır ve planınızda bu dersi karşılar\. Ayrıca işaretlemeniz gerekmez\.$",
     r"\1 (\2) is the English version of this course and covers it in your plan. You don't need to tick it separately."),
]
