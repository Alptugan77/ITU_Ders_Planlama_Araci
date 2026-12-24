"""Faz 272 — Hat ve Defter temaları (tema adları iki dilde de aynı)."""

TAM = {
    "Metro hattı ve duraklar": "Line: a metro line with stations",
    "Kareli defter, gece kara tahta": "Exercise book, a blackboard at night",
    "İki tema daha: Hat ve Defter": "Two more themes: Hat (line) and Defter (notebook)",
    "Hat: gün, hafta ve mezuniyet duraklı bir metro hattı; sarı durak bulunduğunuz yer. "
    "Defter: kareli kâğıt, el yazısı başlıklar ve fosforlu kalem; gece kara tahta. “Tema”dan seçin.":
        "Hat: the day, the week and your degree are a metro line with stations; the yellow one is where you are. "
        "Defter: squared paper, handwritten headings and a highlighter; a blackboard at night. Choose one under “Theme”.",
    # İlerleme kartında İngilizcede Türkçe kalan parçalar.
    "slot (": "slots (",
    "AKTS) dolarsa": "ECTS) passed:",
    "slot dolarsa": "slots passed:",
    "akts": "ects",
    "yuva": "slot(s)",
}
KALIPLAR = [
    # Üst çubukta program adı artık kendi parçası (Hat'ta rozet).
    (r"^([A-ZÇĞİÖŞÜ]{2,5}) ÇAP$", "$1 DMP"),
    (r"^([A-ZÇĞİÖŞÜ]{2,5}) [Yy]andal$", "$1 minor"),
    (r"^ZORUNLU (\d+(?:/\d+)?)$", "REQUIRED $1"),
]
