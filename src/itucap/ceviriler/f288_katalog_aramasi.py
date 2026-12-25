"""Faz 288 — arama kutusunun katalog sonuçları ve açılmayan dersin kartı."""

TAM = {
    "Katalogda aranıyor…": "Searching the catalogue…",
    "Bu dönem açılan dersler": "Offered this term",
    "Bu dönem açılmayan dersler": "Not offered this term",
    "Bu dönem açılmayan ders": "Course not offered this term",
    "Arama kutusu artık bütün dersleri buluyor": "The search box now finds every course",
    "“termodinamik”, “almanca”, “BLG 312E” ya da bir CRN yazın: listenizde olmayan dersler de çıkıyor, şubesini seçip programa ekleyebilirsiniz. Bu dönem açılmayan dersin içeriğine ve geçmişte kimin verdiğine de bakabilirsiniz.":
        "Type “thermodynamics”, “German”, “BLG 312E” or a CRN: courses outside your list show up too, and you can pick a section and add it. For a course not offered this term you can see its content and who taught it before.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = []
