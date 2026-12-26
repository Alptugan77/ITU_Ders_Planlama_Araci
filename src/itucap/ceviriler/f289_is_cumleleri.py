"""Faz 289 — soru kutusu iş de yapıyor (cevap cümleleri 10o'da iki dilde yazılı)."""

TAM = {
    "Yazın, ben yapayım": "Type it and I'll do it",
    "Arama kutusuna “8 ocak 14:00 BLG 223E quiz ekle”, “bugün derse gitmedim” ya da “vizeden 75 aldım” yazın: takvime ekleniyor, yoklamaya işleniyor, puanınız kaydediliyor. Kaydetmeden önce gösteriliyor, sonra geri alınabiliyor.":
        "Type “add BLG 223E quiz january 8 14:00”, “i missed class today” or “i got 75 on the midterm” in the search box: it goes into your calendar, your attendance or your scores. You see it before it's saved, and you can undo it.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = []
