"""Faz 257 — planda yazmayan seçmeli kredisi ve AKTS'si."""

TAM = {
    "Seçmeli yuvaların kredisi ve AKTS'si planda yazmıyor; havuzdaki derslerin en sık değeriyle sayıldı":
        "The plan doesn't give credits or ECTS for elective places; the most common value among their options is used",
    "Seçmeli yuvaların AKTS'si planda yazmıyor; havuzdaki derslerin en sık değeriyle sayıldı":
        "The plan doesn't give ECTS for elective places; the most common value among their options is used",
    "yaklaşık": "about",
    "Kredisi planda yazmayan": "The plan gives no credits for",
    "seçmeli, havuzdaki derslerin en sık kredisiyle sayılmıştır.":
        "of these electives, so the most common credit value among their options is used.",
    "ÇAP'a devam ve başvuru eşikleri ise her dönem ve başvuru anında ayrıca sağlanmalıdır.":
        "The double major continuation and application thresholds must also be met each term and at application.",
    "seçmeli havuz dahil; bu dönemin programı dahil) mezuniyet anındaki ortalamasını gösterir.":
        "elective pools included; this term's timetable included) at graduation.",
    "İlerleme seçmelileri de sayıyor": "Progress now includes electives",
    "Çoğu bölümün planında seçmeli derslerin kredisi yazmıyor ve 0 sayılıyordu. Artık havuzdaki derslerin en sık "
    "kredisi ve AKTS'si alınıyor (≈ işaretli); ilerleme yüzdesi, kalan kredi ve İngilizce kredi oranı buna göre "
    "hesaplanıyor.":
        "Most program plans don't list credits for electives, so they counted as 0. The most common credit and ECTS value "
        "among an elective's options is now used (marked ≈), and progress, remaining credits and the English credit share "
        "follow from it.",
}

KALIPLAR: list = []
