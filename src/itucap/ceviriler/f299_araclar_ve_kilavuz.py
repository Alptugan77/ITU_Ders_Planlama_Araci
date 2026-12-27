"""Faz 299 — Araçlar günün işiyle, kılavuz konu başlıklarıyla açılıyor."""

TAM = {
    "Finaller için": "For finals",
    "Kayıt için": "For registration",
    "Bu hafta işinize yarayacaklar": "Useful this week",
    "Dönem arasında": "Between terms",
    "Soru sorun": "Ask a question",
    "Aradığınızı bulmanın kısa yolu: sorunuzu kendi sözlerinizle yazın.": "The quickest way to find something: ask in your own words.",
    ": arama kutusuna (Ctrl+K) “finallerim ne zaman”, “BLG 223E bırakılırsa ne olur” ya da “kaç kredi alabilirim” yazın. Cevap sizin verinizden hesaplanır; soru hiçbir yere gönderilmez. Ardından “peki cuma?” demeniz yeterlidir.":
        ": type “when are my finals”, “what if I drop BLG 223E” or “how many credits can I take” into the search box (Ctrl+K). The answer comes from your own data; the question isn't sent anywhere. Then just add “what about Friday?”.",
    "Araçlar günün işiyle açılıyor": "Tools opens with what you need now",
    "Bütün araçlar sayfasında önce o günlerde işinize yarayanlar geliyor: finallerde çalışma planı ve gereken not, kayıtta CRN listesi, dönem içinde takvim ve boş derslik. Ötekiler gruplarında. Kılavuz da konu başlıklarıyla açılıyor.":
        "The All tools page now starts with the tools you need at that time of year: the study plan and target score during finals, the CRN list at registration, the calendar and free classrooms during the term. The rest are in their groups. The guide opens as a list of topics too.",
}
SOZCUK: dict[str, str] = {}
KALIPLAR: list[tuple[str, str]] = [
    (r"^(\d+) araç$", "$1 tools"),
]
