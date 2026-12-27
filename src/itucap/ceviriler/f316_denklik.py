"""Faz 316 — denklik sayfasında Türkçe kalan üç metin (İngilizce taramada çıktı)."""

TAM = {
    "Programa eklemek için tıklayınız": "Click to add to your timetable",
    "şubesi programınıza açık olduğundan dilekçesiz alınabilir, diğerleri dilekçeyle saydırılır. Danışmanınızla doğrulayınız.":
        "has a section open to your programme and can be taken without a petition; the others are counted by petition. Please confirm with your advisor.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^saat ilan edilmemiş · (.+)$", r"time not announced · \1"),      # iki hocalı şubede adlar virgüllü
]
