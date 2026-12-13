"""Faz 232 — yeni denetim düzeltmeleri ve yeni özellikler için İngilizce çeviriler."""

TAM = {
    # Tercihler ve yedek (02-kurulum-ve-ayarlar.js)
    "Final sınavlarının aynı güne veya ardışık günlere gelmemesini yeğlerim":
        "Prefer final exams spaced apart (avoid same-day or consecutive days)",
    "Çalışma dosyalarını (görsel/PDF) dahil et":
        "Include study files (images/PDFs)",
    "Yetim dosyaları temizle": "Clean up orphan files",
    "Depolama kullanımı hesaplanıyor…": "Calculating storage usage…",

    # Eşzamanlı dersler (07, 08)
    "Bu dersle eşzamanlı alınması gereken / önerilen ders":
        "Corequisite / recommended concurrent course",
    "Eşzamanlı ders:": "Corequisite course:",

    # Final yoğunluk analizi & çalışma planı (06, 11)
    "Sınav takvimi dengeli": "Balanced exam schedule",
    "Çalışma planı oluştur": "Create study plan",
    "Final hazırlık": "Final preparation",
    "Final çalışma planı": "Final study plan",
    "Kalan gün sayısı ve AKTS ağırlığına göre günlük çalışma saatlerini sınavlara paylaştırır.":
        "Allocates daily study hours across exams based on remaining days and ECTS weight.",
    "Günlük hedef çalışma saati": "Daily target study hours",
    "Planı takvime aktar (.ics)": "Export plan to calendar (.ics)",
    "Programdaki dersler için ilan edilmiş final sınavı bulunmamaktadır.":
        "No announced final exams for the selected courses.",
    "Ders başına çalışma hedefi": "Study target per course",
    "Planlanacak ileri tarihli final bulunamadı.":
        "No upcoming final exams found to schedule.",
    "İlan edilen finaller için kalan güne ve AKTS'ye göre günlük çalışma programı.":
        "Day-by-day study schedule for announced finals weighted by remaining days and ECTS.",
    "Bu hafta çalışılan süre": "Studied this week",

    # Arkadaş / grup ortak şube önerisi (04)
    "Ortak şube önerileri": "Shared section suggestions",
    "programınızda": "in your schedule",
    "Bu şubeye geç": "Switch to this section",
    "kontenjan bilgisi yok": "no seat info",

    # GNO kurtarma planı (03, 11)
    "GNO kurtarma planı": "GPA recovery plan",
    "Tekrar stratejisi": "Retake strategy",
    "Kredi ağırlığı ve not farkına göre hangi derslerin tekrarının ortalamanızı en çok artıracağını hesaplar.":
        "Ranks which course retakes boost your GPA most based on credits and grade improvement.",
    "Hedef GNO": "Target GPA",
    "Beklenen tekrar notu": "Expected retake grade",
    "Hesapla": "Calculate",
    "GNO kurtarma hesabı yerel sunucu (make app) üzerinden tam transkript verisiyle çalışır.":
        "GPA recovery runs on the local server (make app) with full transcript data.",
    "Hesaplanıyor…": "Calculating…",
    "Veri alınamadı.": "Could not load data.",
    "kaldı": "failed",
    "şartlı": "conditional",
    "bu dönem açılıyor": "offered this term",
    "bu dönem kapalı": "not offered this term",
    "Hedef ortalamaya ulaşmak için tekrarlanabilecek en etkili dersleri sıralar.":
        "Ranks the highest-impact courses to retake to reach your target GPA.",

    # Mezuniyet denetimi (05, 11)
    "Mezuniyet özeti": "Graduation summary",
    "Mezuniyet denetimi": "Graduation audit",
    "Anadal, varsa ÇAP/yandal, İngilizce kredi oranı, GNO eşikleri, şartlı geçilen dersler ve staj durumunu denetler.":
        "Checks major, double major/minor, English credit ratio, GPA thresholds, conditional courses and internship.",
    "Yazdır": "Print",
    "Mezuniyet denetim listesi yerel sunucu (make app) üzerinden tam transkript ve plan verisiyle çalışır.":
        "Graduation audit runs on the local server (make app) with full transcript and curriculum data.",
    "Denetleniyor…": "Checking…",
    "Denetim verisi alınamadı.": "Could not load audit data.",
    "Mezuniyet koşulları sağlanıyor": "Graduation requirements appear met",
    "Eksik mezuniyet koşulları bulunuyor": "Missing graduation requirements found",
    "doğrulanmamış kural": "unverified rule",
    "Kalan açık ders ve havuzlar": "Remaining open courses & pools",
    "Anadal, ÇAP/yandal, İngilizce kredi oranı, GNO, şartlı ders ve staj kontrol listesi.":
        "Checklist for major, double major/minor, English credit ratio, GPA thresholds, conditional courses and internship.",

    # Önşart grafı senaryo kipi (10)
    "Önşart inceleme kipi": "Prerequisite inspection mode",
    "İncele": "Inspect",
    "Senaryo": "What-if",
    "Sıfırla": "Reset",
    "Senaryo kipi: Bir derse tıklayarak geçti (yeşil) veya kaldı (kırmızı) sayın.":
        "What-if mode: Click a course to mark it as passed (green) or failed (red).",
    "Senaryo uygulanıyor; etkilenen başka ders yok.":
        "What-if scenario active; no other courses affected.",

    # Haftalık çalışma: Flashcards (SM-2), Ders paketi, Pomodoro (07, 11)
    "Ders paketini paylaş": "Share course pack",
    "Paket içe aktar…": "Import pack…",
    "kart tekrara hazır": "cards due",
    "toplam kart": "total cards",
    "Kart çalış": "Study cards",
    "+ Kart ekle": "+ Add card",
    "Pomodoro süresi": "Pomodoro duration",
    "25 dk": "25 min",
    "50 dk": "50 min",
    "Başlat": "Start",
    "Duraklat": "Pause",
    "+25 dk": "+25 min",
    "Yeni çalışma kartı": "New flashcard",
    "Kartlar cihazınızda saklanır ve SM-2 aralıklı tekrar algoritmasıyla planlanır.":
        "Cards stay on your device and are scheduled with the SM-2 spaced repetition algorithm.",
    "Ön yüz (soru / kavram)": "Front (question / concept)",
    "Arka yüz (cevap / formül)": "Back (answer / formula)",
    "Kayıtlı görsel (isteğe bağlı)": "Saved image (optional)",
    "Görsel yok": "No image",
    "Görsel örtüsü (cevaba kadar gizle)": "Image occlusion (hide until answer shown)",
    "Kartı kaydet": "Save card",
    "Ön veya arka yüz metni giriniz": "Enter front or back text",
    "Çalışma kartı eklendi": "Flashcard added",
    "Çalışma kartları": "Flashcards",
    "Aralıklı tekrar": "Spaced repetition",
    "Görsel cevaba kadar gizlendi": "Image hidden until answer shown",
    "Soru:": "Question:",
    "Cevap:": "Answer:",
    "Cevabı göster": "Show answer",
    "Tekrar (1 gün)": "Again (1 day)",
    "Zor": "Hard",
    "İyi": "Good",
    "Kolay": "Easy",
    "Çalışma kartları ve Pomodoro": "Flashcards & Pomodoro",
    "Aralıklı tekrar kartları, çalışma süresi sayacı ve sıfır kişisel verili ders paketi.":
        "Spaced repetition flashcards, study timer and zero-PII course study pack.",

    # Yenilikler (08)
    "Final çalışma planı, GNO kurtarma, mezuniyet ve çalışma kartları":
        "Final study planner, GPA recovery, graduation audit & flashcards",
    "Eşzamanlı lab/ders koruması, final yoğunluk analizi, GNO kurtarma planı, mezuniyet denetim listesi, önşart senaryo kipi, grup şube önerisi, aralıklı tekrar kartları (SM-2), Pomodoro ve sıfır kişisel verili ders paketi.":
        "Corequisite lab/lecture guard, final crunch analysis, GPA recovery plan, graduation checklist, prerequisite what-if mode, group section suggestions, SM-2 flashcards, Pomodoro timer and zero-PII course study packs.",
}

KALIPLAR = [
    (r"^Final çalışma planı, GNO kurtarma, mezuniyet ve çalışma kartları\s*·$",
     "Final study planner, GPA recovery, graduation audit & flashcards ·"),
    (r"^⚠ (\d+) çakışan final$", "⚠ $1 clashing final exam(s)"),
    (r"^(\d+) gün aynı günde birden fazla sınav$", "$1 day(s) with multiple exams on the same day"),
    (r"^(\d+) ardışık sınav günü$", "$1 consecutive exam day(s)"),
    (r"^Eşzamanlı:\s*(.+)$", "Coreq: $1"),
    (r"^Bu dersle eşzamanlı alınması gereken / önerilen ders:\s*(.+)$",
     "Corequisite / recommended concurrent course: $1"),
    (r"^(.+) için eşzamanlı ders seçili değil:\s*(.+)$",
     "Corequisite missing for $1: $2"),
    (r"^Eşzamanlı dersi ekle:\s*(.+)$", "Add corequisite: $1"),
    (r"^Günlük plan \(toplam ([0-9.]+) saat\)$", "Daily plan (total $1 hrs)"),
    (r"^kart tekrara hazır\s*·$", "cards due ·"),
    (r"^·\s*Bu hafta:$", "· This week:"),
    (r"^·\s*Bu hafta:\s*([0-9.]+)\s*sa\s*/\s*≈\s*([0-9.]+)\s*sa hedef$",
     "· This week: $1 hrs / ≈ $2 hrs target"),
    (r"^Bu dönem seçili dersleri dahil et \((\d+) ders\)$",
     "Include selected courses this term ($1 courses)"),
    (r"^Tüm kartlar \((\d+)\)$", "All cards ($1)"),
    (r"^Kart (\d+) / (\d+) · (\d+)\. hafta$", "Card $1 / $2 · Week $3"),
    (r"^Bu dönem seçili dersleri dahil et$", "Include selected courses this term"),
    (r"^(\d+) çalışma ve materyal dosyası \((.+)\) yer kaplıyor\.(.*)$",
     "$1 study/material file(s) using $2.$3"),
    (r"^(.+) çalışma paketi indirildi \((\d+) dosya, (\d+) kart\)\.$",
     "$1 study pack downloaded ($2 files, $3 cards)."),
    (r"^(.+) paketi yüklendi \((\d+) dosya, (\d+) kart\)\.$",
     "$1 pack imported ($2 files, $3 cards)."),
    (r"^(\d+) yeni ders açılıyor \((.+)\)$", "$1 new course(s) unlocked ($2)"),
    (r"^(\d+) ders gecikiyor \((.+)\)$", "$1 course(s) delayed ($2)"),
    (r"^CRN (\S+) · (\d+) boş yer$", "CRN $1 · $2 open seats"),
]
