"""Faz 318–319 — yol haritasında denkliğiyle ya da öbür yarıyılda açılan dersler."""

TAM = {
    "koduyla açılıyor": "is the code it is offered under",
    "Bu kodla şubesi yok; resmî denkliği programınıza açık ve dilekçesiz sayılıyor":
        "No section has this code; its official equivalent is open to your programme and counts without a petition",
    "bu havuzdan Güz'de de ders açılıyor": "this pool has courses in fall too",
    "bu havuzdan Bahar'da da ders açılıyor": "this pool has courses in spring too",
    "Plan öbür yarıyılı yazıyor; bu havuzdan bu yarıyılda da yeterli sayıda ders açılıyor":
        "Your plan lists it for the other semester; enough courses from this pool are offered in this one as well",
    "Yol haritası mezuniyeti gereksiz yere geciktirmiyor": "The roadmap no longer delays graduation without reason",
    "Seçmeliler, havuzundan ders açılıyorsa öbür yarıyıla da konuyor. Bu dönem denkliğiyle aldığınız ders ileride ikinci kez yazılmıyor. Tahmini mezuniyetiniz bir iki dönem öne gelebilir.":
        "An elective can go into the other semester too when its pool has courses there. A course you take this term through its equivalent isn't written a second time. Your estimated graduation may move a term or two earlier.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d+) ders plandakinden öbür yarıyıla konmuştur; seçmeli havuzunda veya resmî denkliğinde o yarıyılda da programınıza açık şube bulunmaktadır\.$",
     r"\1 courses are placed in the other semester than your plan lists; their elective pool or official equivalent has sections open to your programme then as well."),
]
