"""★★ FAZ 159 — İngilizce arayüz (denetim N4), ilk adım.

Kullanıcı 03.12.2026: "can you continue to develop" → denetim listesinde N4
("Many İTÜ courses are taught in English and there are international
students; start with the timetable and registration-day views").

## Neden sözlük + DOM katmanı

Arayüz metni `ui.py` içinde ~9.000 satırlık JavaScript'e dağılmış Türkçe
dizgeler. Her dizgeyi bir anahtar çağrısına (`t("...")`) çevirmek, aynı dosyayı
eşzamanlı düzenleyen tasarım turlarıyla her satırda çakışırdı ve tek seferde
bitmezdi. Bunun yerine:

* Türkçe metin KAYNAK olarak kalıyor (arayüzün varsayılanı, testlerin baktığı).
* Sayfa İngilizce açıkken bir DOM katmanı (`ui.py` → `dilUygula`) metin
  düğümlerini ve `title`/`aria-label`/`placeholder` niteliklerini bu
  sözlükle çeviriyor; çizim değiştikçe (MutationObserver) yeni düğümleri de.
* Sözlükte olmayan metin OLDUĞU GİBİ kalıyor — yanlış çeviri yerine Türkçe.
  Kapsam görünüm görünüm genişliyor; bu ilk adım üst çubuk, menü, haftalık
  program ve kayıt günü penceresi.

## Biçim

* `TAM`: boşlukları tekleştirilmiş, baştan-sona metin → İngilizce.
* `KALIPLAR`: `(düzenli ifade, yerine)` — JavaScript `RegExp` sözdizimi,
  `u` bayrağıyla ve baştan-sona (`^…$`) eşleşir. Yerine `$1` alabilir.
  Eşleşen sonuçta gün ve ay kısaltmaları da çevrilir (`GUNLER`, `AYLAR`).
* `PARCA`: her metinde (kalıp sonucunda da, eşleşmesi olmayanda da) güvenle
  değiştirilebilen kısa parçalar (dönem adları, "3. sınıf"). Cümleyi
  çevirmez; yalnız "2026-2027 Güz" → "2026-2027 Fall".
* `SOZCUK`: yalnız KALIP sonucunda sözcük sözcük çevrilenler (zorluk adları,
  "ve"); serbest Türkçe cümlede uygulanmıyor, yarı çevrilmiş cümle olmasın.

Bu dosya tarayıcıya da gidiyor (`tools/site_kur.py` ENGINE listesi).
"""
from __future__ import annotations

import json

GUNLER = {
    "Pazartesi": "Monday", "Salı": "Tuesday", "Çarşamba": "Wednesday",
    "Perşembe": "Thursday", "Cuma": "Friday", "Cumartesi": "Saturday", "Pazar": "Sunday",
    "Pzt": "Mon", "Sal": "Tue", "Çar": "Wed", "Per": "Thu", "Cum": "Fri",
    "Cmt": "Sat", "Paz": "Sun",
}

AYLAR = {
    "Ocak": "January", "Şubat": "February", "Mart": "March", "Nisan": "April",
    "Mayıs": "May", "Haziran": "June", "Temmuz": "July", "Ağustos": "August",
    "Eylül": "September", "Ekim": "October", "Kasım": "November", "Aralık": "December",
    "Oca": "Jan", "Şub": "Feb", "Mar": "Mar", "Nis": "Apr", "Haz": "Jun",
    "Tem": "Jul", "Ağu": "Aug", "Eyl": "Sep", "Eki": "Oct", "Kas": "Nov", "Ara": "Dec",
}

TAM = {
    # ---- ★ Faz 170 — devam takibi
    "Devam takibi": "Attendance",
    "Yoklama": "Attendance",
    "Derse girip girmediğinizi işaretleyiniz; araç her dersin devam oranını ve kalan "
    "devamsızlık hakkınızı hesaplar.":
        "Mark whether you attended each class; the tool works out each course's "
        "attendance rate and how many absences you have left.",
    "Kaydedilen programdaki dersler.": "Courses in your saved timetable.",
    "Kaydedilmiş program yok; haftalık programdaki dersler gösteriliyor.":
        "No saved timetable; showing the courses in the weekly timetable.",
    "Bu dönemin akademik takvimi bilinmediği için sayaç kullanılıyor.":
        "This term's academic calendar isn't known, so simple counters are used.",
    "Bugün dersiniz yok.": "No classes today.",
    "Geldim": "Attended",
    "Gelmedim": "Absent",
    "Yapılmadı": "Not held",
    "geldim": "attended",
    "gelmedim": "absent",
    "yapılmadı": "not held",
    "işaretlenmedi": "not marked",
    "geldi": "attended",
    "gelmedi": "absent",
    "Geldi": "Attended",
    "Gelmedi": "Absent",
    "Sınır": "Minimum",
    "yolunda": "on track",
    "sınırda": "at the limit",
    "sınır aşıldı": "limit exceeded",
    "henüz işaret yok": "nothing marked yet",
    "Kullanılan devamsızlık hakkı": "Absences used",
    ": dönem boyunca her derse gelip gelmediğinizi işaretleyin; devam oranı ve kalan "
    "devamsızlık hakkı (%70 teorik, %80 uygulama) hesaplanır.":
        ": mark whether you attended each class during the term; the attendance rate and "
        "absences left (70% for courses, 80% for labs) are worked out.",
    "hak kaldı": "left",
    "fazla — VF riski": "over — VF risk",
    "ders": "classes",
    "İşaretsizleri “geldim” say": "Count unmarked as attended",
    "Tarihe dokununca sırayla:": "Tap a date to cycle:",
    "İTÜ lisans yönetmeliğine göre derslerin %70'ine, laboratuvar ve atölye gibi "
    "uygulamalı derslerin %80'ine devam zorunludur; devam koşulunu sağlamayan öğrenci "
    "finale giremez ve VF notu alır. Öğretim üyesi dönem başında farklı bir koşul ilan "
    "edebilir; dersin izlencesini kontrol ediniz.":
        "Under ITU's undergraduate regulation you must attend 70% of a course, and 80% "
        "of applied courses such as labs and workshops; a student who misses the "
        "attendance requirement can't sit the final and gets a VF. The instructor may "
        "announce a different requirement at the start of term, so check the syllabus.",
    "Toplam ders sayısı akademik takvimden, tatiller düşülerek hesaplanır. Yapılmayan "
    "ya da iptal edilen dersleri “yapılmadı” olarak işaretleyiniz. Kayıtlar yalnızca bu "
    "tarayıcıda saklanır.":
        "The total number of classes comes from the academic calendar, minus holidays. "
        "Mark cancelled classes as “not held”. Records are kept only in this browser.",
    # ---- üst çubuk ve menü
    "Kılavuz": "Guide",
    "Tema": "Theme",
    "tazele": "refresh",
    "PLANLA": "PLAN",
    "Haftalık program": "Weekly timetable",
    "Program": "Timetable",
    "Alınabilecek dersler": "Courses you can take",
    "Dersler": "Courses",
    "Alınamayan dersler": "Courses you can't take yet",
    "Engeller": "Blockers",
    "DURUM": "STATUS",
    "İlerleme durumu": "Progress",
    "İlerleme": "Progress",
    "Yol haritası": "Roadmap",
    "Harita": "Roadmap",
    "Kredi ve not eşikleri": "Credit and grade thresholds",
    "Kredi": "Credits",
    "Son değişiklikler": "Recent changes",
    "Değişen": "Changes",
    "Başvuru": "Applications",
    "Kademeler": "Tiers",
    "Kademe": "Tiers",
    "AYAR": "SETTINGS",
    "Bölüm, yarıyıl, notlar": "Department, semester, grades",
    "Ayar": "Settings",
    "YARDIM": "HELP",
    "ARAÇLAR": "TOOLS",
    "BU DÖNEM": "THIS TERM",
    "MEZUNİYET": "GRADUATION",
    "Kullanım kılavuzu": "User guide",
    "Daha": "More",
    # ---- haftalık program
    "Bu dönem": "This term",
    "Karşılaştır": "Compare",
    "Pzt": "Mon", "Sal": "Tue", "Çar": "Wed", "Per": "Thu", "Cum": "Fri",
    "dolu": "full",
    "staj": "internship",
    "bugün": "today",
    "Final sınavları": "Final exams",
    "sınav": "exam",
    "gün sonra": "days from now",
    "aynı gün": "same day",
    "yer bölümce duyurulacak": "room to be announced by the department",
    "Final takviminde bulunmayan:": "Not in the finals calendar:",
    "(sınav ilan edilmemiş ya da dersin finali olmayabilir).":
        "(the exam hasn't been announced, or the course may have no final).",
    "CRN": "CRN",
    "Ders": "Course",
    "Ad": "Name",
    "Gün / saat · yer": "Day / time · room",
    "Gün / saat": "Day / time",
    "Kullanım ve renk açıklamaları": "How to use it, and what the colors mean",
    "Bir derse tıklandığında şube değiştirilebilir, ders başka bir dersle "
    "değiştirilebilir veya programdan çıkarılabilir. Boş bir hücreye tıklandığında "
    "o saate uyan dersler listelenir.":
        "Click a course to change its section, swap it for another course or remove "
        "it from the timetable. Click an empty cell to list the courses that fit "
        "that time.",
    "Renk, dersin ait olduğu programı; ton ise dersi gösterir (aynı ton, aynı ders). "
    "9'dan fazla derste tonlar tekrarlanır; ders adı, üzerine gelindiğinde "
    "görüntülenir.":
        "The color shows which program a course belongs to; the shade shows the "
        "course (same shade, same course). With more than 9 courses shades repeat; "
        "hover over a course to see its name.",
    "kredi": "credits",
    "çevrimiçi": "online",
    "gün kampüste": "days on campus",
    "· en uzun ara": "· longest gap",
    "tahmini dönem zorluğu": "estimated term difficulty",
    "ders,": "courses,",
    "AKTS · ders ortalaması": "ECTS · course average",
    "Dönemi hafifletmek için": "To make the term lighter",
    "Çıkarılırsa dönem zorluğu": "If removed, term difficulty drops from",
    "değerinden düşer; çıkarılan ders sonraki dönemlere kalır.":
        "; the removed course moves to a later term.",
    "çıkar": "remove",
    "öneri puanı": "suggestion score",
    "uygun boş şube bulunmamaktadır; kontenjanın izlenmesi önerilir":
        "no open section fits; consider watching the quota",
    "Tekrar alınması gereken ders programda değil":
        "A course you must retake is not in the timetable",
    "anadal": "Major",
    "ÇAP": "double major",
    "yandal": "Minor",
    "ANADAL": "MAJOR",
    "CAP": "DOUBLE MAJOR",
    "YANDAL": "MINOR",
    "bu dönem alınamıyor": "can't be taken this term",
    "ders henüz ilan edilmemiştir:": "courses not announced yet:",
    "Veri": "Data as of",
    "itibarıyladır; dönem başında ilanlar kademeli olarak yayımlanır.":
        "; sections are announced gradually at the start of the term.",
    "Ayrıntılar için Darboğaz bölümü": "See the Blockers section for details",
    "değiştirildi": "changed",
    "Programı kaydet": "Save timetable",
    "Alternatif olarak kaydet": "Save as alternative",
    "Geri al": "Undo",
    "Öneriye dön": "Back to suggestion",
    "Kayıt ve paylaşım": "Registration and sharing",
    "Kayıt günü": "Registration day",
    "CRN'den yükle": "Load from CRNs",
    "Takvime aktar": "Add to calendar",
    "Resim (PNG)": "Image (PNG)",
    "Danışman özeti": "Advisor summary",
    "Bağlantı": "Link",
    "kaydedildi": "saved",
    "Kaldırmak için tıklayınız": "Click to remove",
    "Kaldırmak için dokununuz": "Tap to remove",
    "Ayrıntı için dokununuz": "Tap for details",
    "Yüz yüze dersin olduğu günler (çevrimiçi şube sayılmıyor)":
        "Days with in-person classes (online sections are not counted)",
    "Programdaki derslerin puanlarının toplamı: kritik yol, açtığı dersler, zorunluluk "
    "ve kontenjan. Öneriler bu sayıya göre sıralanır; tek başına bir değerlendirme "
    "notu değildir.":
        "Sum of the timetable's course scores: critical path, courses it unlocks, "
        "whether it's required, and quota. Suggestions are ranked by this number; "
        "it is not a grade on its own.",
    "İTÜ akademik takvimine göre": "Based on the ITU academic calendar",
    "Programınıza ve İTÜ akademik takvimine göre; telafi dersleri bilinmiyor":
        "Based on your timetable and the ITU academic calendar; make-up classes "
        "are not known",
    "tüm günü göster (08:00–21:00)": "show the whole day (08:00–21:00)",
    # ---- kayıt günü penceresi
    "CRN listesi": "CRN list",
    "Ders kaydı": "Registration is done on",
    "üzerinden, “Ders Kayıt İşlemleri” ekranına CRN girilerek yapılır. Araç, ders "
    "kaydını sizin adınıza yapmaz; bu liste kayıt ekranına elle girilmek üzere "
    "hazırlanmıştır. Kayıttan hemen önce güncel kontenjan":
        "by entering CRNs on the “Ders Kayıt İşlemleri” screen. This tool does not "
        "register you; the list is meant to be typed into that screen. Right before "
        "registering, check the current quota on the",
    "OBS Ders Programı": "OBS course schedule",
    "sayfasından kontrol edilebilir.": "page.",
    "Yaklaşan tarihler": "Upcoming dates",
    "Bahar dönemi ders programı ilan edilir": "Spring course schedule is announced",
    "İTÜ akademik takviminden; değişiklik için": "From the ITU academic calendar; for changes the",
    "akademik takvim": "academic calendar",
    "esastır.": "is authoritative.",
    "Kayıt öncesi kontrol": "Pre-registration check",
    "Kredi sınırı": "Credit limit",
    "Saat çakışması": "Time clash",
    "bulunmuyor": "none",
    "Kontenjan": "Quota",
    "İkinci anadal tabanı": "Double major minimum",
    "Her dersin CRN'i var": "Every course has a CRN",
    "“—” işareti, koşulun bu araçla denetlenemediğini gösterir; koşulun sağlandığı "
    "anlamına gelmez. Kontenjan sayıları son veri tazelemesine aittir.":
        "“—” means this tool can't check the condition; it does not mean the "
        "condition is met. Quota numbers are from the last data refresh.",
    "Tümü (kopyala)": "All (copy)",
    "tıklandığında kopyalanır": "click to copy",
    "Boş": "Open",
    "Yedek plan — seçilen şubenin dolması durumunda": "Backup plan — if the chosen section fills up",
    "çakışmıyor": "no clash",
    "Kapat": "Close",
    "İTÜ ders kayıt sistemi · yeni sekmede açılır": "ITU registration system · opens in a new tab",
    "güncel şube, saat ve kontenjan · yeni sekmede açılır":
        "current sections, times and quotas · opens in a new tab",
    "dönem, tatil, final ve kayıt tarihleri · yeni sekmede açılır":
        "term, holiday, final and registration dates · opens in a new tab",
    "Kaynak: İTÜ OBS final sınav takvimi ·": "Source: ITU OBS final exam calendar · retrieved",
    "tarihinde alındı. Yer ve saat değişebilir; sınav öncesinde OBS'den doğrulayınız. "
    "“Takvime aktar” sınavları da ekler.":
        ". Rooms and times may change; check OBS before the exam. “Add to calendar” "
        "adds the exams too.",
    "şubeleri programdaki": "sections clash with",
    "ile çakışmaktadır": "in the timetable",
    "Dönem zorluğu ders sayısı ve AKTS ile artar: AKTS dersin gerektirdiği emeğin "
    "ölçüsüdür. Her dersin AKTS'si not dağılımından gelen zorluğuna göre "
    "ağırlıklandırılıp toplanır (çok kolay 0.5 … orta 1.0 … çok zor 1.5); 60 ağırlıklı "
    "AKTS 10/10 sayılır, 30 AKTS'lik orta yük yaklaşık 5/10'dur. AKTS'si bilinmeyen "
    "dersin AKTS'si kredisinin 1.75 katı, zorluk verisi olmayan ders orta sayılır. Ders "
    "ortalaması AKTS ağırlıklıdır. Geçmiş not dağılımından tahmindir; öneri puanına "
    "dahil değildir.":
        "Term difficulty grows with the number of courses and their ECTS: ECTS measures "
        "the work a course needs. Each course's ECTS is weighted by its difficulty from "
        "past grade distributions and summed (very easy 0.5 … medium 1.0 … very hard "
        "1.5); 60 weighted ECTS counts as 10/10, and a medium load of 30 ECTS is about "
        "5/10. A course with unknown ECTS counts as 1.75 times its credits, and a course "
        "without difficulty data counts as medium. The course average is ECTS-weighted. "
        "It is an estimate from past grade distributions and is not part of the "
        "suggestion score.",
    # ---- "sonraki adımlar" şeridi
    "Program hazırdır. Sonraki adımlar:": "Your timetable is ready. Next steps:",
    "Ders ekle / değiştir": "Add / change courses",
    "Program tercihleri": "Timetable preferences",
    "Kayıt günü listesi": "Registration-day list",
    "Başlangıç saati, boş gün gibi tercihler. Hiçbir dersi elemez; yalnızca sıralamayı "
    "değiştirir.":
        "Preferences such as start time or a free day. They never rule out a course; "
        "they only change the order.",
    # ---- yol haritası, ilerleme, aday/engel, kredi, başvuru, ayarlar, pencereler (Faz 160)
    "Mezuniyet": "Graduation",
    "Öncelik": "Priority",
    "Programları birlikte en kısa sürede bitir": "Finish both programs in the shortest time",
    "Anadala öncelik ver": "Prioritize major",
    "İki ayar bu plan için aynı bitişi vermektedir.":
        "Both settings give the same graduation term for this plan.",
    "Senaryo": "Scenario",
    "Dönem başına en çok": "At most per term",
    "sınırsız": "unlimited",
    "zor ders": "hard courses",
    "Boş bırakılacak dönemler (Erasmus, staj):": "Terms to leave empty (Erasmus, internship):",
    "Dönem planı": "Term-by-term plan",
    "Bu plan bir tahmindir.": "This plan is an estimate.",
    "Programda dene": "Try in timetable",
    "İçeriğe atla": "Skip to content",
    "Bölümler": "Sections",
    "Yardım": "Help",
    "Başlarken": "Getting started",
    "Kaydet": "Save",
    "Vazgeç": "Cancel",
    "Temizle": "Clear",
    "Sıfırla": "Reset",
    "Kopyala": "Copy",
    "Kopyalandı": "Copied",
    "İndir": "Download",
    "Yükle": "Load",
    "Paylaş": "Share",
    "Ara": "Search",
    "Tümü": "All",
    "Açık": "Light",
    "Koyu": "Dark",
    "Geniş": "Wide",
    "Telefon": "Phone",
    "Önizleme": "Preview",
    "Yedek indir": "Download backup",
    "Yedek yükle": "Restore backup",
    "Bölüm": "Department",
    "Anadal": "Major",
    "Yarıyıl": "Semester",
    "Transkript": "Transcript",
    "Plandan işaretle": "Tick from plan",
    "Metin yapıştır": "Paste text",
    "Geçilen dersler": "Passed courses",
    "Kalan dersler": "Remaining courses",
    "Tamamlanan": "Completed",
    "Kalan": "Remaining",
    "Tahmini GNO": "Estimated GPA",
    "Önşart": "Prerequisite",
    "Önşartlar": "Prerequisites",
    "Eksik önşart": "Missing prerequisite",
    "Ders ekle": "Add course",
    "Şube değiştir": "Change section",
    "Programdan çıkar": "Remove from timetable",
    "Saate kilitle": "Lock to time",
    "Kilidi kaldır": "Unlock",
    "Kontenjanı izle": "Watch quota",
    "İzlemeyi bırak": "Stop watching",
    "Buraya sığıyor": "Fits here",
    "Yer açman gerekiyor": "Requires making room",
    "Not dağılımı": "Grade distribution",
    "Ders renkleri": "Course colors",
    "Soğuk": "Cool",
    "Sıcak": "Warm",
    "Mor": "Purple",
    "Yararlı bağlantılar": "Useful links",
    "Cihazdaki kopyadan açıldı": "Opened from cached copy",
    "Bağlantı yok": "Offline",
    # ---- Faz 161: PDF transkript, planlı yaz okulu, seçmeli bulucu, kıyas, önşart kaşifi, not eğilimi
    "PDF transkript yükle (OBS / e-Devlet)": "Upload PDF transcript (OBS / e-Devlet)",
    "Planlı yaz okulu (≤9 kr):": "Planned summer school (≤9 cr):",
    "planlı yaz okulu": "planned summer school",
    "yaz okulu kaydı yok": "no summer school record",
    "Seçmeli bul": "Elective finder",
    "Yalnız seçmeliler": "Electives only",
    "Kayıtlı ve alternatifler": "Saved & alternatives",
    "Öneriler": "Suggestions",
    "taban yap": "set baseline",
    "Az kontenjan (≤3 yer)": "Low quota (≤3 seats)",
    "Finaller": "Finals",
    "AKTS": "ECTS",
    "Dönemler arası eğilim": "Multi-term trend",
    "Seçimi temizle": "Clear selection",
    "Programda aç": "Open in timetable",
    "Şubeleri gör": "View sections",
    "Önşart bekliyor": "Waiting on prerequisite",
    "Alınabilir": "Available",
    "Tamamlandı": "Completed",
    "Ders kodu veya adı ile zincir bul (örn. MAT 103E)…":
        "Find prerequisite chain by code or name (e.g. MAT 103E)…",
    "Önşart grafında ders ara": "Search course in prerequisite graph",
    # ---- Faz 162: GNO tekrar simülatörü, haftalık efor bütçesi, vize/teslim, hızlı arama, duvar kâğıdı
    "Geçmişten ders yükseltme simüle et:": "Simulate retaking a past course:",
    "Akademik yetersizlik sınırı": "Academic probation floor",
    "Mezuniyet tabanı": "Graduation minimum",
    "Onur": "Honor",
    "Yüksek onur": "High honor",
    "Haftalık efor bütçesi": "Weekly effort budget",
    "Ders saati (programdan)": "Class hours (from schedule)",
    "Bireysel çalışma (≈ AKTS)": "Self-study (≈ ECTS)",
    "Meşgul saatler (iş / staj)": "Busy hours (work / internship)",
    "Takvim ve kişisel tarihler": "Calendar and personal dates",
    "Takvime aktar (.ics)": "Export to calendar (.ics)",
    "Takvimi indir (.ics)": "Download calendar (.ics)",
    "Ders hatırlatıcısı:": "Class reminder:",
    "Sınav ve teslimlerde 1 gün önce hatırlat": "Remind 1 day before exams & deadlines",
    "Finalleri ekle": "Include finals",
    "Vize, ödev ve teslim tarihleri (bu cihazda saklanır)":
        "Midterms, assignments & deadlines (stored locally)",
    "Vize": "Midterm",
    "Ödev": "Assignment",
    "Proje": "Project",
    "Lab": "Lab",
    "Diğer": "Other",
    "Ekle": "Add",
    "Genel": "General",
    "Hızlı arama (Ctrl+K)": "Quick search (Ctrl+K)",
    "Ders, CRN, hoca veya bölüm ara": "Search course, CRN, instructor or section",
    "Hızlı işlemler": "Quick actions",
    "Programdaki dersler": "Courses in timetable",
    "Duvar kâğıdı (9:19.5)": "Wallpaper (9:19.5)",
    "Yazdır (A4)": "Print (A4)",
    "Uyarıyı kapat": "Dismiss alert",
    "Değişiklik uyarısını göster": "Show change alert",
    # ---- Faz 171: Vize ve teslim takvimi (GG/AA/YYYY)
    "Vize ve teslim takvimi": "Midterm & deadline calendar",
    "Takvim": "Calendar",
    "Tam takvimi aç": "Open full calendar",
    "Hızlı vize / ödev ekle (GG/AA/YYYY)": "Quick add midterm / homework (DD/MM/YYYY)",
    "Yaklaşan vize ve teslimler (14 gün)": "Upcoming midterms & deadlines (14 days)",
    "Takvimi aç": "Open calendar",
    "Quiz": "Quiz",
    "Yeni vize / teslim ekle": "Add midterm / deadline",
    "Kaydı düzenle": "Edit entry",
    "Tarih (GG/AA/YYYY)": "Date (DD/MM/YYYY)",
    "GG/AA/YYYY": "DD/MM/YYYY",
    "Saat (SS:DD, isteğe bağlı)": "Time (HH:MM, optional)",
    "Yer / Derslik (isteğe bağlı)": "Room / location (optional)",
    "Ağırlık % (isteğe bağlı)": "Weight % (optional)",
    "Not (isteğe bağlı)": "Note (optional)",
    "Bugün": "Today",
    "Yarın": "Tomorrow",
    "+7 gün": "+7 days",
    "‹ Önceki": "‹ Prev",
    "Sonraki ›": "Next ›",
    "Güncelle": "Update",
    "Düzenle": "Edit",
    "Yaklaşan": "Upcoming",
    "Tüm türler": "All types",
    "Tüm dersler": "All courses",
    "Kayıt yok": "No entries",
    "tüm gün": "all day",
    "Akademik": "Academic",
    "Final": "Final",
    "Seçili gün:": "Selected day:",
    "Bu güne vize, ödev veya teslim eklemek için sağdaki formu kullanınız.":
        "Use the form on the right to add a midterm, assignment, or deadline for this day.",
    "Bu süzgece uyan vize, ödev veya teslim kaydı bulunmamaktadır.":
        "No midterms, assignments, or deadlines match this filter.",
    "Yayınlanan sitede yalnızca çerezsiz, anonim ziyaretçi sayacı (Cloudflare "
    "Web Analytics) çalışır; notlarınız, transkriptiniz veya ders seçimleriniz "
    "hiçbir yere iletilmez.":
        "The hosted site uses a cookieless, anonymous visitor counter (Cloudflare "
        "Web Analytics); your grades, transcript, and course selections are never "
        "sent anywhere.",
    # ---- dil düğmesi (Faz 159)
    "Arayüz dili: Türkçe. İngilizceye geçmek için tıklayınız":
        "Interface language: Turkish. Click to switch to English",
}

# (düzenli ifade, yerine) — JavaScript RegExp, `u` bayrağı, baştan sona.
KALIPLAR = [
    # ★ Faz 182 — sade görünüm anahtarı
    (r"^Tüm araçları göster \((\d+)\)$", "Show all tools ($1)"),
    # ★ Faz 181 — yeni dönem kartı (Faz 140) ve "dönem bitti" adımları; kart hiç çevrilmemişti
    (r"^Yeni dönem: (.+)$", "New term: $1"),
    (r"^(\d{4}-\d{4} \S+) notları$", "$1 grades"),
    (r"^(\d{4}-\d{4} \S+) programı$", "$1 timetable"),
    (r"^(\d{4}-\d{4} \S+) için kaydedilen programdaki$", "In the timetable saved for $1,"),
    (r"^(\d{4}-\d{4} \S+) döneminde$", "In $1 you were recorded as"),
    (r"^olarak kaydedilmiştir\. (.+) için bu değer$", ". For $1 this should be"),
    (r"^Sonra: (.+) için programı kurunuz; kayıt tarihleri Kayıt günü bölümündedir\.$",
     "Next: build your $1 timetable; registration dates are under Registration day."),
    (r"^Notlar ve dönem tamam\. (.+) için programı kurunuz; kayıt tarihleri Kayıt günü bölümündedir\.$",
     "Grades and semester are done. Build your $1 timetable; registration dates are under Registration day."),
    (r"^Bu kart (.+) için bir daha gösterilmez\.$", "This card won't be shown again for $1."),
    (r"^(\d+)\. döneme geç$", "Move to semester $1"),
    (r"^(\S+ \S+) notu$", "$1 grade"),
    (r"^(\d+) dersin sonucu kaydedildi$", "results saved for $1 courses"),
    (r"^bulunulan dönem (\d+) olarak kaydedildi$", "current semester saved as $1"),
    # ★ Faz 184 — takvim bilinmiyor notu
    (r"^İTÜ'nün (.+) akademik takvimi araçta henüz yok; tarihler \(dönem başı, tatiller, haftalar\) tahminidir\. Esas olan$",
     "ITU's $1 academic calendar isn't in the tool yet; dates (term start, holidays, weeks) are estimates. The official source is the"),
    # ★ Faz 170 — devam takibi
    (r"^%(\d+) · teorik$", "$1% · theory"),
    (r"^%(\d+) · uygulama$", "$1% · lab/applied"),
    (r"^(\d{1,2}) (Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)$", "$2 $1"),
    (r"^Bugün · (\d{1,2}) (\S+) (\S+)$", "Today · $3, $2 $1"),
    (r"^(\S+ \S+) devam sınırı$", "$1 attendance minimum"),
    (r"^(\S+ \S+) oturumları$", "$1 classes"),
    (r"^(\S+ \S+) bugün$", "$1 today"),
    (r"^devamsızlık hakkı (\d+) / (\d+)$", "absences used $1 of $2"),
    (r"^(\d{1,2}) (\S+) (\S+) (\d\d:\d\d): (geldim|gelmedim|yapılmadı|işaretlenmedi)$",
     "$3 $2 $1 $4: $5"),
    (r"^(\d+) ders ·$", "$1 courses ·"),
    (r"^1 ders$", "1 course"),
    (r"^(\d+) ders$", "$1 courses"),
    (r"^(\d+) CRN$", "$1 CRNs"),
    (r"^(\d+(?:\.\d+)?) AKTS$", "$1 ECTS"),
    (r"^· (\d+(?:\.\d+)?) kredi$", "· $1 credits"),
    (r"^(\d+(?:\.\d+)?) / (\d+(?:\.\d+)?) kredi$", "$1 / $2 credits"),
    (r"^dönem yükü (\d+(?:\.\d+)?) / (\d+(?:\.\d+)?) kredi$", "term load $1 / $2 credits"),
    (r"^Öneri (\d+)$", "Suggestion $1"),
    (r"^Öneri (\d+) · (\d+(?:\.\d+)?) kredi$", "Suggestion $1 · $2 credits"),
    (r"^Öneri (\d+) ızgaraya yüklenir \(geri alınabilir\)$",
     "Loads suggestion $1 into the grid (can be undone)"),
    (r"^Kayıt listesi — (\d+) ders · (\d+(?:\.\d+)?) kredi$",
     "Registration list — $1 courses · $2 credits"),
    (r"^(\S+) (\d\d:\d\d) boş — ders ekle$", "$1 $2 free — add a course"),
    (r"^(\d\d:\d\d–\d\d:\d\d) çevrimiçi( ⌂)? · (\d+)$", "$1 online$2 · $3"),
    (r"^(\S+) (\d\d:\d\d–\d\d:\d\d) · çevrimiçi$", "$1 $2 · online"),
    (r"^(\d\d:\d\d–\d\d:\d\d) · ders yerleştirilmez$", "$1 · no classes placed"),
    (r"^son (\d+)$", "$1 left"),
    (r"^(\d+) boş$", "$1 open"),
    (r"^(\d+) sa$", "$1 h"),
    (r"^mevcut: (\S+)$", "current: $1"),
    (r"^dolu: (.+)$", "full: $1"),
    (r"^çıkarılır: (.+)$", "removes: $1"),
    (r"^ekle, (\S+ \S+) çıkar$", "add, remove $1"),
    (r"^\((\S+)\)$", "($1)"),
    (r"^(\d+) (\S+),$", "$1 $2,"),
    (r"^(\d+) (\S+)$", "$1 $2"),
    (r"^(\S+) ·$", "$1 ·"),
    (r"^· (.+) ·$", "· $1 ·"),
    # Alttaki genel "Pzt 08:30" kalıbı bunu da olduğu gibi bırakıyordu: önce gelmeli.
    (r"^Sıradaki: (\d\d:\d\d)$", "Next: $1"),
    (r"^(\S+ \d\d:\d\d)(, \S+ \d\d:\d\d)*$", "$&"),
    # ★ Faz 179 — "Sıradaki: … (1 sa 22 dk sonra)" ders saatinde İngilizcede Türkçe kalıyordu
    (r"^\((\d+) sa (\d+) dk sonra\)$", "(in $1 h $2 min)"),
    (r"^\((\d+) sa sonra\)$", "(in $1 h)"),
    (r"^\((\d+) dk sonra\)$", "(in $1 min)"),
    # Faz 186 — ders saatinde "Şimdi: … · bitiş 11:29" satırının son parçası
    (r"^· bitiş (\d\d:\d\d)$", "· ends $1"),
    (r"^Bugün başka ders yok\. (\S+) ilk ders: (\d\d:\d\d)$",
     "No more classes today. First class on $1: $2"),
    (r"^(\d+) açık şube · dönem yükü sınırı (\d+(?:\.\d+)?) kredi \(yönetmelik\) · "
     r"(\d+)\. dönem \(beyan\)$",
     "$1 open sections · term load limit $2 credits (regulation) · semester $3 (declared)"),
    (r"^(\d+)\. dönem \+ alttan$", "semester $1 + earlier"),
    (r"^(\d+) dönemlik \((\d+)\. dönem\) · (\d+) alttan \((.+?)\. dönem\) · (\d+) ÇAP "
     r"\(planda dönem bilgisi yok; tüm dersler dahil\)$",
     "$1 from semester $2 · $3 from earlier semesters ($4) · $5 double major "
     "(the plan has no semester info; all courses included)"),
    (r"^sınav · (\d+ \S+) – (\d+ \S+) · ilki$", "exams · $1 – $2 · first in"),
    (r"^(çok kolay|kolay|orta|zor|çok zor) · (\d+) ders için veri yok \(orta sayıldı\)$",
     "$1 · no data for $2 courses (counted as medium)"),
    (r"^ile çakışmaktadır; ÇAP yarıyıl tabanı \((\d+(?:\.\d+)?) kredi\) sağlanamaz$",
     "in the timetable; the double major semester minimum ($1 credits) can't be met"),
    (r"^(\S+) (\d\d:\d\d–\d\d:\d\d) · (.+)$", "$1 $2 · $3"),
    (r"^Bahar kaydı: (.+)$", "Spring registration: $1"),
    (r"^Güz kaydı: (.+)$", "Fall registration: $1"),
    (r"^/10 \((çok kolay|kolay|orta|zor|çok zor)\)$", "/10 ($1)"),
    (r"^(çok kolay|kolay|orta|zor|çok zor) ·$", "$1 ·"),
    (r"^\((çok kolay|kolay|orta|zor|çok zor)\)$", "($1)"),
    (r"^(\d+) yer kaldı · (.+) itibarıyla; güncel doluluk bilgisi OBS'dedir$",
     "$1 seats left · as of $2; current numbers are on OBS"),
    (r"^Kontenjan dolu · (.+) itibarıyla; güncel doluluk bilgisi OBS'dedir$",
     "Section full · as of $1; current numbers are on OBS"),
    (r"^şube/kontenjan verisi bugün tazelendi \((.+)\)$",
     "section/quota data refreshed today ($1)"),
    (r"^şube/kontenjan verisi bugün tazelendi \((.+)\) · Bu liste bilgilendirme "
     r"amaçlıdır; ders kaydı Kepler \(kepler-beta\.itu\.edu\.tr\) üzerinden yapılır\.$",
     "section/quota data refreshed today ($1) · This list is for information; "
     "registration is done on Kepler (kepler-beta.itu.edu.tr)."),
    (r"^OBS dönem kodu: (\d+)$", "OBS term code: $1"),
    (r"^(.+) · (\S+) — (.+) · derslik (\S+)$", "$1 · $2 — $3 · room $4"),
    (r"^(\S+) — (.+) · derslik (\S+)$", "$1 — $2 · room $3"),
    (r"^Önce gerekenler \((\d+)\)$", "Prerequisites ($1)"),
    (r"^Bu dersin açtıkları \((\d+)\)$", "Unlocks ($1)"),
]

# Zorluk adları ve sözcük düzeyi parçalar: kalıp sonucunda da uygulanır.
SOZCUK = {
    "geldim": "attended", "gelmedim": "absent", "yapılmadı": "not held",
    "işaretlenmedi": "not marked",
    "çok kolay": "very easy", "çok zor": "very hard", "kolay": "easy",
    "orta": "medium", "zor": "hard", "ve": "and", "düzensiz": "irregular",
}

# Tam/kalıp eşleşmesi OLMAYAN metinde de değiştirilen parçalar.
PARCA = [
    (r"(\d{4}-\d{4}) Güz", "$1 Fall"),
    (r"(\d{4}-\d{4}) Bahar", "$1 Spring"),
    (r"(\d{4}-\d{4}) Yaz", "$1 Summer"),
    (r"(\d{4}-\d{2}) Güz", "$1 Fall"),
    (r"(\d{4}-\d{2}) Bahar", "$1 Spring"),
    (r"(\d{4}-\d{2}) Yaz", "$1 Summer"),
    (r" ÇAP · ", " DMP · "),
    (r"(\d)\. sınıf", "year $1"),
    (r"(\d\d:\d\d)'(?:ten|den|dan|tan) itibaren", "from $1"),
]


# ---------------------------------------------------------------------------
# ★★ Faz 162 — İngilizce kapsamı tamamlanıyor (yol haritası, ilerleme, kredi,
# kademeler, başvuru, kılavuz, ders/şube pencereleri, danışman özeti).
# Liste vitrin öğrencisinde HER görünüm ve pencere gezilip İngilizce açıkken
# Türkçe kalan metinler ölçülerek çıkarıldı (tests/test_faz162_ingilizce.py).
# Motorun " · ", "; ", " — ", ", " ile birleştirdiği satırlar parça parça
# çevriliyor (ui.py → `cevir`); burada yalnız parçalar duruyor.
# ---------------------------------------------------------------------------
TAM.update({
    # ---- ortak parçalar
    "çevrimiçi": "online",
    "Çevrimiçi": "Online",
    "çevrimiçi ⌂": "online ⌂",
    "tek şube": "single section",
    "ÇAP dersi": "double major course",
    "ÇAP dersi — arzı kısıtlı": "double major course — limited offering",
    "arzı kısıtlı": "limited offering",
    "kontenjan kritik": "quota critical",
    "seçmeli havuzdan": "from an elective pool",
    "kritik yol": "critical path",
    "zorunlu ders": "required course",
    "plan dışı": "outside the plan",
    "bu dönem": "this term",
    "bu dönem alınabilir": "can be taken this term",
    "bu dönem açılmamış": "not offered this term",
    "bu dönem açılmamış ya da alınamıyor": "not offered this term or can't be taken",
    "bu dönemki programda seçili": "selected in this term's timetable",
    "önşart eksik": "missing prerequisite",
    "önşart bilgisi yok": "no prerequisite info",
    "önşart bağı": "prerequisite link",
    "önşartı bekliyor": "waiting on a prerequisite",
    "önşartı tamam, bu dönem alınamaz": "prerequisites met, can't be taken this term",
    "saat yok": "no time",
    "saat ilan edilmemiş": "time not announced",
    "Saati ilan edilmemiş": "Time not announced",
    "yer bildirilmedi": "no room announced",
    "OBS'de yer bildirilmemiş": "No room announced on OBS",
    "· şubesi yok": "· no section",
    "· az veri": "· little data",
    "az veri": "little data",
    "değil": "not",
    "ve": "and",
    "veya": "or",
    "önce": "before",
    "öğleden sonra": "afternoon",
    "Öğleden sonra olsun": "Prefer afternoon",
    "otomatik": "automatic",
    "bilmiyorum": "I don't know",
    "Yok": "None",
    "Hepsi": "All",
    "İkisi": "Both",
    "Diğer": "Other",
    "Şube": "Section",
    "Dönem": "Term",
    "boştur": "is free",
    "açıldı": "offered",
    "alınmış": "taken",
    "izle": "watch",
    "işaretle": "tick",
    "kilitleme": "locking",
    "görüntüleme": "viewing",
    "görüntüleniyor": "shown",
    "önemsiz": "doesn't matter",
    "farklılıklar": "differences",
    "karşılaştırma": "comparison",
    "karşılaştırma tabanı": "comparison baseline",
    "karşılamaz": "doesn't satisfy",
    "dahil edilir": "are included",
    "dahil edilmez": "are not included",
    "başka şube": "another section",
    "bu şubede": "in this section",
    "programa sığan": "fits the timetable",
    "programdaki": "in the timetable",
    "kontenjanı olan": "with open quota",
    "meşgul saat": "busy hour",
    "sıradaki ders": "next class",
    "yalnızca bu dersi": "only this course",
    "yalnızca CRN'leri": "only the CRNs",
    "yerine başka ders": "another course instead",
    "yer açılması": "making room",
    "eleme değil, sıralama": "ranking, not filtering",
    "seçimlerden türetildi": "derived from your selections",
    "genellikle boş bırakılır": "usually left empty",
    "tahmini zorluk": "estimated difficulty",
    "tahmini zorluk:": "estimated difficulty:",
    "harf notu ortalaması": "letter grade average",
    "ders ortalaması": "course average",
    "geçme oranı": "pass rate",
    "ağırlık %30": "weight 30%",
    "ağırlık %70": "weight 70%",
    "kalan zorunlu": "required remaining",
    "zorunlu": "required",
    "sayılabilecek dersler": "courses that can count",
    "plandaki tüm açık dersleri": "all open courses in the plan",
    "çevrimiçi şube var": "online section available",
    "ÇAP ·": "Double major ·",
    "ÇAP": "Double major",
    "ÇAP'a": "to the double major",
    "ÇAP bölümü": "Double major department",
    "ÇAP planı": "Double major plan",
    "ÇAP planları": "Double major plans",
    "Yandal planları": "Minor plans",
    "ÇAP kademeleri": "Double major tiers",
    "ÇAP ve yandal": "Double major and minor",
    "ÇAP yarıyıl tabanı": "Double major semester minimum",
    "ÇAP yarıyıl tabanına": "to the double major semester minimum",
    "ÇAP'a başlanan yarıyıl": "Semester the double major started",
    "Çift anadal": "Double major",
    "İkinci program": "Second program",
    "Bitirme çalışması": "Graduation project",
    "ÇAP/Yandal Yönergesi": "Double Major/Minor Directive",
    "Kepler (ders kaydı)": "Kepler (registration)",
    "OBS Ders Planları": "OBS course plans",
    "İTÜ Helper açık veri reposundan": "from the İTÜ Helper open data repository",
    "İTÜ Helper program oluşturucu": "İTÜ Helper schedule builder",
    "İTÜ Helper önşart zinciri": "İTÜ Helper prerequisite chain",
    "İTÜ Helper Önşart Zinciri": "İTÜ Helper Prerequisite Chain",
    "İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 17/1":
        "ITU Undergraduate Regulation, Article 17/1",
    "AKTS kaldı": "ECTS left",
    "tamamlandı (AKTS)": "completed (ECTS)",
    "0 kredili": "0-credit",
    "kredi": "credits",
    "kredi ·": "credits ·",
    "kredi,": "credits,",
    "kredi ✓": "credits ✓",
    "kredi eksik": "credits short",
    "kredi üzerinden": "out of credits",
    "en çok": "at most",
    "azami 14": "max 14",
    "Mevcut sınır: 25 kredi": "Current limit: 25 credits",
    "Şu an kullanılan:": "Currently used:",
    "kullanılan değer (GNO'dan hesaplandı):": "value used (calculated from GPA):",
    "GNO (tahmini)": "GPA (estimated)",
    "GNO hedefi": "GPA target",
    "OBS'deki resmî GNO değildir": "This is not the official GPA on OBS",
    "OBS not dağılımına göre; kesin değildir": "Based on OBS grade distributions; not exact",
    "Geçmiş dönemlerin not dağılımından": "From past terms' grade distributions",
    "Geçmiş not dağılımından tahmini zorluk; kişisel bir tahmin değildir.":
        "Estimated difficulty from past grade distributions; not a personal prediction.",
    "Geçmişte dersi alan öğrencilerin ortanca harf notu (olağan dönemler, VF hariç)":
        "Median letter grade of students who took the course (regular terms, VF excluded)",
    "(VF dahil)": "(VF included)",
    "Final sınavına girme koşulunu sağlayamayan öğrenciler (devamsızlık ya da vize/ödev barajı); tahmini zorlukta geçemeyenlere sayılır":
        "Students who didn't qualify for the final (attendance or midterm/homework threshold); counted as not passing in the difficulty estimate",

    # ---- üst bilgi, alt bilgi, bağlantılar
    "Bu araç yalnızca bilgilendirme amaçlıdır; ders kaydına ilişkin kararlar için danışmanınıza ve OBS'ye başvurunuz. Şube ve kontenjan verisi":
        "This tool is for information only; for registration decisions consult your advisor and OBS. Section and quota data comes",
    "'den alınmaktadır.": ".",
    "itibarıyla.": ".",
    "Veri kaynakları:": "Data sources:",
    "Yararlı bağlantılar:": "Useful links:",
    "ders, şube ve kontenjan bilgileri": "courses, sections and quotas",
    "; ders planları, denklikler ve not dağılımları": "; course plans, equivalences and grade distributions",
    "Bu dosya notlarınızı içerir; paylaşmayınız.": "This file contains your grades; don't share it.",
    "bu aracın ders ve şube verisinin kaynağı · yeni sekmede açılır":
        "source of this tool's course and section data · opens in a new tab",
    "CRN girmeden ders programı oluşturma · yeni sekmede açılır":
        "build a timetable without entering CRNs · opens in a new tab",
    "ders planlarının önşart zincirlerini görselleştirir · yeni sekmede açılır":
        "visualizes course plans' prerequisite chains · opens in a new tab",
    "geçmiş dönemlerin harf notu dağılımları · yeni sekmede açılır":
        "letter grade distributions of past terms · opens in a new tab",
    "resmî ders planları ve önşartlar · yeni sekmede açılır":
        "official course plans and prerequisites · opens in a new tab",
    "İTÜ öğrencileri için açık kaynaklı araçlar · yeni sekmede açılır":
        "open-source tools for ITU students · opens in a new tab",
    "ÇAP ve yandal başvuru ve devam şartları · yeni sekmede açılır":
        "double major and minor application and continuation rules · opens in a new tab",
    "önşart ve ders planı (OBS Ders Planları)": "prerequisites and course plan (OBS course plans)",
    "şube ve kontenjan (OBS Ders Programı)": "sections and quota (OBS course schedule)",
    "Akademik takvim yalnızca girilmiş dönemler için bilinir (şu an 2026-2027 güz ve bahar); telafi dersleri ve sonradan yapılan değişiklikler için resmî akademik takvim esastır.":
        "The academic calendar is known only for the terms entered (currently 2026-2027 fall and spring); for make-up classes and later changes the official academic calendar is authoritative.",
    "Notlarınız ve ayarlarınız yalnızca kendi bilgisayarınızda ya da tarayıcınızda saklanır; başka bir yere gönderilmez.":
        "Your grades and settings are stored only on your own computer or browser; they are not sent anywhere.",
    "Hesaplar tahmindir; esas olan OBS, Kepler ve yönetmeliktir.":
        "Calculations are estimates; OBS, Kepler and the regulations are authoritative.",
    "Kayıt ve başvuru kararlarınızı danışmanınızla birlikte veriniz.":
        "Make registration and application decisions together with your advisor.",
    "Veriyi tazele": "Refresh data",
})
# ★ Faz 189 — boş derslik bulucu.
TAM.update({
    "Boş derslik": "Empty rooms",
    "Boş derslik bul": "Find an empty classroom",
    "Boş derslik açıklaması": "Empty classroom info",
    "Kampüs": "Campus",
    "Liste dönemin ders programından çıkarılır: seçtiğiniz saatte programlı dersi olmayan derslikler. "
    "Sınavlar, etkinlikler, telafi dersleri ve kapısı kilitli derslikler bilinmez; liste bir tahmindir.":
        "The list comes from this term's timetable: classrooms with no scheduled lesson at the time you pick. "
        "Exams, events, make-up lessons and locked doors are not known; the list is an estimate.",
    "Bina": "Building",
    "Tüm binalar": "All buildings",
    "Gün": "Day",
    "Saat": "Time",
    "En az": "At least",
    "fark etmez": "any",
    "Hesaplanıyor…": "Working it out…",
    "gün sonuna kadar": "until the end of the day",
    "haftada az kullanılıyor, kilitli olabilir": "rarely used, may be locked",
    "Bu binada derslik bilgisi olan ders bulunmamaktadır.": "No lessons with a known classroom in this building.",
})
KALIPLAR[:0] = [
    (r"^(\d+) derslikten (\d+) tanesinde bu saatte programlı ders yok\.$",
     "$2 of $1 classrooms have no scheduled lesson at this time."),
    (r"^(\d\d:\d\d)'a kadar$", "until $1"),
    (r"^(\d+) sa (\d+) dk$", "$1 h $2 min"),
    (r"^(\d+) sa$", "$1 h"),
    (r"^sonra (.+)$", "then $1"),
    (r"^Bu saatte boş derslik görünmüyor \((\d+) derslikte ders var\)\.$",
     "No empty classroom at this time ($1 classrooms have a lesson)."),
    (r"^Bu binada şu an dersliği ilan edilmemiş (\d+) ders sürüyor \((.+)\); boş görünen bir derslik bunlardan biri olabilir\.$",
     "$1 lessons with no announced classroom are running in this building now ($2); a room that looks empty may be one of them."),
    (r"^Derslik bilgisi okunamadı: (.+)$", "Could not read classroom data: $1"),
]
TAM.update({
    # ---- kılavuz (Faz 96)
    "__AD_KISA__, __AD_KURUM__ öğrencileri için bir ders programı ve mezuniyet planlama aracıdır. Anadal, çift anadal (ÇAP) ve yandal programlarını birlikte ele alır. Kayıt yapmaz; ders kaydı Kepler'de sizin tarafınızdan yapılır.":
        "__AD_KISA__ is a timetable and graduation planning tool for __AD_KURUM__ students. It handles major, double major (ÇAP) and minor programs together. It doesn't register you; you register yourself on Kepler.",
    "Getting started": "Getting started",
    "Bölümünüzü ve yarıyılınızı seçiniz.": "Choose your department and semester.",
    "Aldığınız dersleri plandan işaretleyiniz.": "Tick the courses you've taken from your plan.",
    "Alınan dersleri işaretleyiniz.": "Tick the courses you've taken.",
    "Önerilen programı inceleyiniz.": "Review the suggested timetable.",
    "Varsa ÇAP ya da yandal programınızı da ekleyiniz.": "Add your double major or minor program, if you have one.",
    "Araç açılışta size uyan birkaç haftalık program önerir.": "On opening, the tool suggests a few weekly timetables that fit you.",
    "\"Plandan işaretle\" penceresi bölümünüzün ders planını yarıyıl yarıyıl listeler; geçtiğiniz dersleri işaretlemeniz yeterlidir. Yarıyılınızı seçtiyseniz önceki yarıyılların zorunlu dersleri işaretli gelir — bu bir öneridir, lütfen kontrol ediniz. Notunu seçmediğiniz ders DD sayılır; GNO ve kredi yükü sınırı gerçek notlardan hesaplanacaksa aynı pencereden \"Transkript yapıştır\" ile notlarınızı da girebilirsiniz.":
        "The \"Tick from plan\" window lists your department's course plan semester by semester; just tick the courses you've passed. If you chose your semester, required courses of earlier semesters come pre-ticked — this is a suggestion, please check it. A course without a chosen grade counts as DD; for GPA and the credit limit to use real grades, enter them with \"Paste transcript\" in the same window.",
    "Neler yapabilirsiniz": "What you can do",
    "Ders seçimi": "Choosing courses",
    "Kayıt haftası": "Registration week",
    "Kayıt sonrası": "After registration",
    "İlerleme ve mezuniyet": "Progress and graduation",
    "Danışman görüşmesi ve günlük kullanım": "Advisor meeting and daily use",
    "Bilmeniz gerekenler": "Good to know",
    "İşaretler": "Signs",
    "Önkoşulları, kredi yükü sınırını ve kontenjanı gözeten, çakışmasız program önerileri; farklı seçenekleri yan yana":
        "Clash-free timetable suggestions that respect prerequisites, the credit load limit and quota; compare options side by side",
    ": şubeleri, saatleri, derslikleri ve doluluğuyla. Planınızın dışındaki bir dersi de":
        ": with sections, times, rooms and fill. A course outside your plan can also be",
    "ile programa koyabilirsiniz.": "added to the timetable.",
    "ile boş gün, sabah dersi, kampüs değişimi ve öğretim üyesi tercihlerinizi belirtebilirsiniz.":
        "lets you set preferences for a free day, morning classes, campus changes and instructors.",
    "Dolu şube yerine tek dokunuşla boş şubeye geçiş; kontenjanı dolan ders için yedek CRN'ler.":
        "Switch from a full section to an open one in one tap; backup CRNs for a course that fills up.",
    ": Kepler'e girilecek CRN'ler, çevrimdışı da açılır.": ": the CRNs to enter on Kepler; also opens offline.",
    "ile Plan A / B / C saklama; Kepler'de yaptığınız kaydı": "to keep Plan A / B / C; bring back the registration you made on Kepler",
    "ile geri getirme.": ".",
    ": son veri tazelemesinden bu yana açılan, kapanan ya da dolan şubeler.":
        ": sections opened, closed or filled since the last data refresh.",
    ": anadal ve ikinci programda tamamlanan ve kalan dersler, ayrı ayrı.":
        ": completed and remaining courses in the major and second program, separately.",
    ": kalan derslerin dönemlere dağıtılmış hâli ve tahmini mezuniyet dönemi. Daha hafif yük, boş dönem (staj, Erasmus), yaz okulu ve dönem başına zor ders sınırı ile denenebilir.":
        ": remaining courses spread over terms and the estimated graduation term. Try a lighter load, empty terms (internship, Erasmus), summer school and a limit on hard courses per term.",
    ": neden alınamadığı (önşart, bu dönem açılmamış, şubeler başka programlara ayrılmış, kredi eşiği).":
        ": why it can't be taken (prerequisite, not offered this term, sections reserved for other programs, credit threshold).",
    ": bir eşiğe ulaşmak için bu dönem gereken ortalama.": ": the average you need this term to reach a threshold.",
    ": bu dönemin derslerine not yazıp dönem sonu GNO'nuzu görme.": ": enter grades for this term's courses and see your end-of-term GPA.",
    ": bir dersten kalınırsa mezuniyetin kaç dönem gecikeceği.": ": how many terms graduation is delayed if you fail a course.",
    ": resmî denklikler ile aldığınız bir dersin başka bir gereksinimi karşılayıp karşılamadığı.":
        ": whether a course you took satisfies another requirement through official equivalences.",
    ": yönergedeki şartların sizin durumunuzla karşılaştırması; her programda şimdiden sayılan dersleriniz ve tahmini bitiş dönemi.":
        ": the directive's conditions compared with your situation; courses that already count in each program and the estimated finish term.",
    ": programınız, ilerlemeniz ve danışmana sorulacaklar tek sayfada, yazdırılabilir.":
        ": your timetable, progress and questions for your advisor on one printable page.",
    "Telefonda gün listesi: her dersin saati, binası ve dersliği; listenin başında":
        "Day list on the phone: each class's time, building and room; at the top of the list",
    "Bina ve derslik. \"yer bildirilmedi\" ise OBS yer ilan etmemiştir.":
        "Building and room. \"no room announced\" means OBS hasn't announced a room.",
    "Bir bilgi veride yoksa araç onu tahmin etmez, \"bildirilmemiş\" ya da \"bilinmiyor\" yazar.":
        "If something isn't in the data, the tool doesn't guess; it says \"not announced\" or \"unknown\".",
    "Kontenjan ve şube bilgisi son tazeleme tarihindedir (sayfanın üstünde yazar); kayıt anında değişmiş olabilir.":
        "Quota and section data is as of the last refresh (shown at the top of the page); it may have changed by registration time.",
    "Uzaktan yürütülen şube; kampüse gitmeyi gerektirmez.": "Remote section; no need to go to campus.",
    "Arka arkaya iki ders farklı yerleşkede; arada az zaman var.": "Two back-to-back classes on different campuses with little time between.",
    "Şubenin kontenjanı dolu ya da azalmış (veri tarihine göre; güncel doluluk OBS'dedir).":
        "The section is full or nearly full (as of the data date; current numbers are on OBS).",
    "Planda bulunmayan dersler de eklenebilir; bu dersler": "Courses not in your plan can be added too; they are marked",
    "olarak işaretlenir. Kredileri dönem yüküne ve çakışma denetimine": ". Their credits are included in the term load and the clash check",
    "olarak sayılır.": ".",
    "(iş, staj) ekleme.": "(work, internship).",
    "Bir dersi ya da şubesini": "Lock a course or its section",
    "Saat aralığına kilitle": "Lock to a time range",
    "Bu saate kilitle": "Lock to this time",
    "Bu saati derse kapat": "Block this hour",
    "Kilitlendiğinde araç bu dersi": "When locked, the tool keeps this course",
    "tutar ve kalan programı buna göre oluşturur. Kilitlenmezse ders programda kalabilir; ancak":
        "and builds the rest of the timetable around it. If not locked, the course may stay in the timetable, but its",
    "şubesi (dolayısıyla saati) değişebilir": "section (and so its time) may change",
    "Şube fark etmez, saat önemliyse:": "If the section doesn't matter but the time does:",
    ". Yalnızca saat önemliyse": ". If only the time matters",
    "kilidi kullanılabilir; bu durumda o saatlerdeki bütün şubeler denenir.":
        "lock can be used; then every section at those hours is tried.",
    "Okul dışı bir yükümlülük (staj, antrenman, servis vb.) bulunuyorsa bu saat kapatılabilir; araç bu saate ders yerleştirmez.":
        "If you have an outside commitment (internship, training, a shuttle, etc.) you can block this hour; the tool won't place a class here.",
    "Kepler'de kayıt yapıldıysa kayıtlı derslerin CRN'leri buraya yapıştırılarak kesinleşen program ızgarada görüntülenebilir. Bu işlem yalnızca":
        "If you've registered on Kepler, paste your registered CRNs here to see your final timetable on the grid. This is only for",
    "amaçlıdır; araç Kepler'e veya OBS'ye veri göndermez.": "viewing; the tool doesn't send anything to Kepler or OBS.",
    "Tıklandığında seçilir.": "Selected on click.",
    "click to copy": "click to copy",
    "Ayarlara git": "Go to settings",
    "Haftalık programa git": "Go to the weekly timetable",
    "Güne git": "Go to day",
    "Sade görünüm": "Simple view",
    "Sade": "Simple",
    "sade görünüm açık": "simple view on",
    "bütün araçlar rayda": "all tools shown",
    "Yeni döneme geçiş adımları": "Steps to move to the new term",
    "Geçen dönemin notları": "Last term's grades",
    "Bulunulan dönem": "Current semester",
    "(tamamlandı)": "(done)",
    "sonuç seçiniz": "choose a result",
    "Notları kaydet": "Save grades",
    "Transkripti yükle (PDF ya da metin)": "Upload transcript (PDF or text)",
    "olmalıdır; “dönemlik + alttan” önerileri ve ÇAP yarıyıl tabanı buna bağlıdır.":
        "; “semester + earlier” suggestions and the double-major semester floor depend on it.",
    "Programı aç": "Open timetable",
    "Bu dönem için gösterme": "Don't show for this term",
    "önce en az bir dersin sonucunu seçiniz": "choose a result for at least one course first",
    "Bir sonraki kayıt tarihleri araçta henüz yok;": "The next registration dates aren't in the tool yet;",
    "ilan edilince eklenir.": "they will be added once announced.",
    "İTÜ akademik takvimi": "ITU academic calendar",
    "Devam durumu ve bugünkü dersler": "Attendance status and today's classes",
    "Haftalık program küçük görünümü": "Weekly timetable thumbnail",

    # ---- haftalık program, özet
    "Dönem yükü": "Term load",
    "Tahmini dönem zorluğu": "Estimated term difficulty",
    "If removed, term difficulty drops from": "If removed, term difficulty drops from",
    "Dönem zorluğu ders sayısı ve AKTS ile artar: AKTS dersin gerektirdiği emeğin ölçüsüdür. Her dersin AKTS'si not dağılımından gelen zorluğuna göre ağırlıklandırılıp toplanır (çok kolay 0.5 … orta 1.0 … çok zor 1.5); 60 ağırlıklı AKTS 10/10 sayılır, 30 AKTS'lik orta yük yaklaşık 5/10'dur. AKTS'si bilinmeyen dersin AKTS'si kredisinin 1.75 katı, zorluk verisi olmayan ders orta sayılır. Ders ortalaması AKTS ağırlıklıdır. Geçmiş not dağılımından tahmindir; öneri puanına dahil değildir. Yerleşimi etkilemez.":
        "Term difficulty grows with the number of courses and their ECTS: ECTS measures the work a course needs. Each course's ECTS is weighted by its difficulty from past grade distributions and summed (very easy 0.5 … medium 1.0 … very hard 1.5); 60 weighted ECTS counts as 10/10, and a medium load of 30 ECTS is about 5/10. A course with unknown ECTS counts as 1.75 times its credits, and a course without difficulty data counts as medium. The course average is ECTS-weighted. It is an estimate from past grade distributions, isn't part of the suggestion score and doesn't affect placement.",
    "Bu dersler ızgarada gösterilmez ve çakışma denetimine dahil edilmez":
        "These courses aren't shown on the grid and aren't part of the clash check",
    "Bu yarıyılın ders saatleri henüz bilinmemektedir": "This semester's class times aren't known yet",
    "Kaydedilen program": "Saved timetable",
    "Alternatif program": "Alternative timetable",
    "Programdaki şube": "Section in timetable",
    "Dolu şube": "Full section",
    "Boş saat": "Free hour",
    "Boş gün": "Free day",
    "Dolu günler": "Busy days",
    "Cuma: boş": "Friday: free",
    "Önceki dönemlerden kalan": "Left from earlier semesters",
    "Bulunulan yarıyıl": "Current semester",
    "Yarıyıl bilgisi": "Semester info",
    "Program seçimi": "Program choice",
    "Programın resmi": "Timetable image",
    "Program resmi": "Timetable image",
    "Resim olarak kaydet": "Save as image",
    "PNG indir": "Download PNG",
    "Yazdır": "Print",
    "Biçim": "Format",
    "Renklendirme": "Coloring",
    "Resimde yalnızca dersler, şubeler, saatler ve derslikler bulunur; notlarınız ve transkriptiniz":
        "The image only contains courses, sections, times and rooms; your grades and transcript",
    "içerir. Notlarınız, transkriptiniz ve bölüm bilginiz": "are included. Your grades, transcript and department",
    "bağlantıya eklenmez": "are not added to the link",
    "; bağlantıyı açan kişi yalnızca haftalık programı görür.": "; whoever opens the link only sees the weekly timetable.",
    "Program bağlantısı": "Timetable link",
    "Arkadaşla karşılaştır": "Compare with a friend",
    "Arkadaşın bağlantısı veya CRN'leri": "Friend's link or CRNs",
    "Arkadaşınızın paylaştığı bağlantıyı ya da CRN'lerini yapıştırınız: ortak dersler, aynı şubeler ve ikinizin de boş olduğu saatler gösterilir. Programınız değişmez.":
        "Paste the link or CRNs your friend shared: shared courses, same sections and the hours you're both free are shown. Your timetable doesn't change.",
    "…#crn=12486,13524 ya da 12486 13524": "…#crn=12486,13524 or 12486 13524",
    "CRN'den program yükle": "Load timetable from CRNs",
    "CRN'ler (boşluk, virgül veya satır ile ayrılmış)": "CRNs (separated by spaces, commas or lines)",
    "Remove from timetable": "Remove from timetable",
    "ders) adıyla saklanır; ana kaydedilen program değişmez. Kayıt gününde bir şube dolduğunda alternatife tek dokunuşla geçilebilir ve CRN'leri “Kayıt günü” penceresinde de listelenir. En çok":
        "courses) is saved under that name; the main saved timetable doesn't change. On registration day, if a section fills up you can switch to the alternative in one tap, and its CRNs are also listed in the “Registration day” window. At most",
    "alternatif kaydedilebilir.": "alternatives can be saved.",
    "Izgaradaki program (": "The timetable on the grid (",
    "Bu dönemin programı": "This term's timetable",
    "Ders programında şu anda": "The timetable currently has",
    "İzleme listesi şu anda": "The watch list currently has",
    "taramaktadır. Her turda değişiklik olacağından bildirimler ayırt edilemez hâle gelebilir. Bu ders eklendiğinde nöbet":
        "Every round would show a change, so notifications could become hard to tell apart. When this course is added the watch",
    "; bu nedenle nöbet": "; so the watch",
    "izler.": "tracks.",
    "Kademe 0 · tamamlandı": "Tier 0 · completed",
    "Mevzuat kısıtı": "Regulation constraint",
    "Double major minimum": "Double major minimum",
    "Aday dersleri sırala": "Sort candidate courses",
    "Sıralama": "Sorting",
    "Ders ara ve programa ekle": "Search and add a course",
    "Ders arama — kod, ad veya öğretim üyesi (örn. MAT 103E, olasılık)": "Course search — code, name or instructor (e.g. MAT 103E, probability)",
    "örn. MAT 271, olasılık, thermodynamics": "e.g. MAT 271, probability, thermodynamics",
    "Kod veya ad": "Code or name",
    "Bölüm arama — “bilgisayar”, “BLG”, “makina”…": "Department search — “computer”, “BLG”, “mechanical”…",
    "Öğretim üyesi": "Instructor",
    "Bu saate çakışmadan yerleştirilebilecek ders bulunmamaktadır.": "No course fits this hour without a clash.",
    "gerekmektedir; her birinin altında çıkarılacak ders belirtilmiştir.": "is needed; the course to remove is shown under each.",
    "Ders hakkında": "About the course",
    "Önşart zinciri": "Prerequisite chain",
    "Not dağılımı —": "Grade distribution —",
    "Bu koşula bağlı dersler:": "Courses with this condition:",
    "Katalogda önşart metni bulunmamaktadır; bu, dersin önşartı olmadığı anlamına gelmez. OBS'den doğrulayınız.":
        "The catalog has no prerequisite text; that doesn't mean the course has none. Check on OBS.",
    "Bunu seç": "Choose this",
    "1. önerinin bu tercihlerle nasıl değişeceğini gösterir; hiçbir şey kaydedilmez.":
        "Shows how suggestion 1 would change with these preferences; nothing is saved.",
    "amacıyla kullanılır: araç önce uygulanabilir programları belirler, ardından tercihlerinize en uygun olanı öne alır. Tercihlere uymayan tek bir uygulanabilir program varsa bu program yine de gösterilir.":
        ": the tool first finds the feasible timetables, then puts the one that best fits your preferences first. If the only feasible timetable doesn't fit your preferences, it is still shown.",
    "Tercihler": "Preferences",
    "Gelişmiş": "Advanced",
    "Boş kalmasını istediğim günler": "Days I want free",
    "Beş günün tamamı seçilemez.": "You can't choose all five days.",
    "Şu saatten önce ders istemiyorum": "No classes before",
    "Aynı gün içindeki toplam boşluk": "Total gap within a day",
    "Ders arası bekleme": "Wait between classes",
    "Aynı gün kampüs değiştirmek istemiyorum": "No campus changes on the same day",
    "Kampüs değişimi": "Campus change",
    "Çevrimiçi şubeyi yeğlerim": "I prefer online sections",
    "En erken": "Earliest",
    "En geç": "Latest",
    "12:30'da ya da sonra başlayan şube yok": "No section starts at 12:30 or later",
    "12:30'dan önce biten şube yok": "No section ends before 12:30",
    "Pzt Sal Çar Per": "Mon Tue Wed Thu",
    "Pzt Sal Çar Per Cum": "Mon Tue Wed Thu Fri",
    "Ça": "We",
    "Değişen dersler": "Changed courses",
    "Son tazelemeden beri": "Since the last refresh",
    "Ne değişti": "What changed",
})
TAM.update({
    # ---- kredi ve not, GNO, eşikler
    "Not ortalaması ve eşikler": "GPA and thresholds",
    "Tahmini GNO, ÇAP'ın kendi ortalaması ve yönetmelikteki eşiklere (kredi yükü, ÇAP'a devam, mezuniyet) göre durumunuz.":
        "Your estimated GPA, the double major's own average, and where you stand against the regulation thresholds (credit load, double major continuation, graduation).",
    "Eşikler için gereken ortalama": "Average needed for thresholds",
    "Hesap tahminidir: GNO transkriptten alınmıştır; tekrar alınan derste eski not yerine yeni not sayılır. Kredi sınırı İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 17'deki GNO bantlarından hesaplanır.":
        "This is an estimate: GPA is taken from the transcript; for a retaken course the new grade replaces the old one. The credit limit comes from the GPA bands in Article 17 of the ITU Undergraduate Regulation.",
    "Bu değerler gereken notun hesabıdır. GNO transkriptten alınmıştır (": "These values show the grade you need. GPA is from the transcript (",
    ", tahmini). Tekrar alınan derste eski not yerine yeni not sayılmıştır (İTÜ'de son not geçerlidir); derslerin harf notlu olduğu varsayılmıştır. “Kalan tüm dersler” satırı, planlardaki henüz tamamlanmamış":
        ", estimated). For a retaken course the new grade replaces the old (at ITU the last grade counts); courses are assumed to be letter-graded. The “All remaining courses” row shows the average at graduation over the plans' not yet completed",
    "seçmeli havuz dahil; bu dönemin programı dahil) mezuniyet anındaki ortalamasını gösterir; daha önce başarılamayan":
        "elective pools included; this term's timetable included); previously failed",
    "tekrar sayılmıştır. ÇAP'a devam ve başvuru eşikleri ise her dönem ve başvuru anında ayrıca sağlanmalıdır.":
        "courses count as retakes. The double major continuation and application thresholds must also be met each term and at application.",
    "Bu dönem: tüm derslerden FF alınsa bile ortalama eşiğin üzerinde kalır.": "This term: even with FF in every course, the average stays above the threshold.",
    "Bu dönem: her dersten en az": "This term: at least",
    "Bu dönem, yalnız ÇAP dersleri (": "This term, double major courses only (",
    "kredi): her dersten en az": "credits): at least",
    "kredi): ortalama en az": "credits): an average of at least",
    "(her dersten en az": "(at least",
    "Mezuniyete kadar kalan tüm derslerde (": "In all remaining courses until graduation (",
    "Nasıl hesaplanır?": "How is it calculated?",
    "Dönem sonu not senaryosu": "End-of-term grade scenario",
    "programdaki dersler için beklenen notları seçiniz; sonuç anında hesaplanır, hiçbir kayda yazılmaz":
        "choose the grades you expect for the timetable's courses; the result updates instantly and nothing is saved",
    "Sonucu görmek için en az bir ders için beklenen notu seçiniz.": "Choose an expected grade for at least one course to see the result.",
    "Tüm derslere aynı notu uygula": "Apply the same grade to all courses",
    "Tümüne uygula:": "Apply to all:",
    "(GNO ve kredi sınırı gerçek notlardan hesaplanır).": "(GPA and the credit limit are calculated from real grades).",
    "(başarılı) /": "(passed) /",
    "(başarısız). Notu bilinmeyen ders": "(failed). A course without a known grade",
    "Mezuniyet ≥ 2.00 ✓": "Graduation ≥ 2.00 ✓",
    "ÇAP mezuniyeti — ikinci anadal ortalaması ≥ 2.00 ✓": "Double major graduation — second major average ≥ 2.00 ✓",
    "ÇAP mezuniyeti — üniversite GNO ≥ 2.50 ✓": "Double major graduation — university GPA ≥ 2.50 ✓",
    "ÇAP'a devam ≥ 2.50 ✓ ¹": "Double major continuation ≥ 2.50 ✓ ¹",
    "— ÇAP mezuniyeti — ikinci anadal ortalaması": "— double major graduation — second major average",
    "— ÇAP'a devam · ÇAP mezuniyeti — üniversite GNO": "— double major continuation · double major graduation — university GPA",
    "— dönem sınırının 40 krediye çıkması": "— raising the term limit to 40 credits",
    "— Mezuniyet": "— Graduation",
    "Ağırlıklı genel not ortalamasını en az 2.00 düzeyine çıkarmış olmak. · İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 31/1":
        "Weighted GPA of at least 2.00. · ITU Undergraduate Regulation, Article 31/1",
    "Üniversite GNO'su bir kez 2.50 altına düşebilir; ikinci kez düşerse kayıt silinir. · ÇAP/Yandal Yönergesi Madde 19/k":
        "University GPA may drop below 2.50 once; the second time, enrollment is cancelled. · Double Major/Minor Directive, Article 19/k",
    "İkinci anadal diploması için üniversite genel not ortalaması en az 2.50. · ÇAP/Yandal Yönergesi Madde 18":
        "A university GPA of at least 2.50 for the second major diploma. · Double Major/Minor Directive, Article 18",
    "İkinci anadal programının kendi not ortalaması en az 2.00. · ÇAP/Yandal Yönergesi Madde 18":
        "The second major program's own average of at least 2.00. · Double Major/Minor Directive, Article 18",
    "— Bitirme çalışmasına başlamak için en az 95 kredi tamamlanmış olmalı.": "— At least 95 credits must be completed to start the graduation project.",
    "2547 sayılı Kanun Madde 44/c (lisans: 7 yıl) — kullanıcı teyidi 24.09.2026 · Çoğu durumda geçerli; hazırlık sınıfı ve kayıt dondurma sayılmayabilir, süre dolunca ek sınav hakkı tanınabiliyor — kesin durum için İTÜ ÖİDB.":
        "Law No. 2547, Article 44/c (undergraduate: 7 years) — confirmed by the user 24.09.2026 · Holds in most cases; the prep year and frozen terms may not count, and extra exam rights may be granted when time runs out — ask ITU Student Affairs for your exact case.",
    "Bu kural, dönem kredi bandından (MADDE 17) ayrıdır; ÇAP öğrencisi kredi bandından muaftır, bu tabandan muaf değildir.":
        "This rule is separate from the term credit band (Article 17); a double major student is exempt from the credit band but not from this minimum.",
    "ÇAP/Yandal Yönergesi — ikinci anadal asgari yarıyıl kredisi": "Double Major/Minor Directive — second major minimum credits per semester",
    "İkinci anadaldan yarıyıl tabanı.": "Semester minimum from the second major.",
    "yarıyılda başlandığından her dönem ikinci anadaldan en az": "semester, so each term at least",
    "kredilik dersi ikinci anadaldan almak zorunda. “Bilmiyorum” seçilirse araç hiçbir taban iddia etmez.":
        "credits must come from the second major. If “I don't know” is chosen, the tool claims no minimum.",
    "yarıyıldır. Yönerge, yarıyıl tabanını bu bilgiye bağlar: 3'te başlayan her dönem en az":
        ". The directive ties the semester minimum to this: starting in semester 3 means at least",
    ", 5'te başlayan en az": "each term, starting in semester 5 at least",
    "kredilik ders alınması gerekmektedir.": "credits must be taken.",
    "başlanan": "started",
    "Credit limit": "Credit limit",
    "Bu dönem alınması bitişi değiştirecek ders": "Courses that change your finish if taken this term",

    # ---- ilerleme
    "Plan dönemleri": "Plan semesters",
    "Plan dönemleri · çubuk, dönemdeki yuvaların tamamlanan kısmını gösterir": "Plan semesters · the bar shows how many of the semester's slots are done",
    "Başarılan dersler": "Passed courses",
    "Kalan zorunlu dersler (": "Remaining required courses (",
    "Seçmeli yuva · 5. dönem": "Elective slot · semester 5",
    "Meslek Seçmeli (MT)": "Professional elective (MT)",
    "Plan dışından önşart (anadalda alınmış olabilir)": "Prerequisite from outside the plan (may have been taken in the major)",
    "Önceki yarıyılların zorunlu derslerini işaretle": "Tick required courses of earlier semesters",
    "Engellerin çoğu önşarttan değil,": "Most blockers come not from prerequisites but",
    "ders arzından": "from course offering",
    "kaynaklanmaktadır: ders açılmamakta veya şubeler başka programlara ayrılmaktadır. Bu konuda bölüm veya danışman ile görüşülmesi önerilir.":
        ": the course isn't offered or its sections are reserved for other programs. Talking to the department or your advisor is recommended.",
    "şube bulunmaktadır. Dönem başlarında ilanlar kademeli olarak yayımlanır; \"açılmamış\" görünen dersler sonradan açılabilir.":
        "sections. Listings are published gradually at the start of a term; courses shown as \"not offered\" may open later.",
    "Darboğaz": "Bottleneck",

    # ---- kademeler
    "Çizgiler önşart bağlarını": "Lines show prerequisite links",
    "gösterir. Bir dersin üzerine gelindiğinde yalnızca o dersin zinciri görüntülenir; tıklandığında sabitlenir, ikinci tıklamada serbest bırakılır.":
        ". Hovering a course shows only its chain; a click pins it and a second click releases it.",
    "Her kademe en az bir dönem sürer; dersin açıldığı yarıyıl bu tarihi geciktirebilir":
        "Each tier takes at least one term; the semester a course is offered may delay this date",
    "Her kademe en az bir dönem sürer; kademe sayısı ikinci programın tamamlanabileceği en kısa süreyi gösterir.":
        "Each tier takes at least one term; the number of tiers is the shortest time the second program can be finished in.",
    "En uzun önşart zinciri:": "Longest prerequisite chain:",
    "— bu zincir en az": "— this chain takes at least",
    "sürer.": ".",
    "kritik yolda — ÇAP süresini bu zincir belirler": "on the critical path — this chain sets the double major's length",

    # ---- yol haritası
    "Kalan dersler; önşart sırası, dönemlik kredi sınırı ve dersin açıldığı yarıyıl dikkate alınarak dönemlere yerleştirilmiştir. Hesaplamanın dayandığı varsayımlar aşağıda listelenmiştir.":
        "Remaining courses are placed into terms by prerequisite order, the term credit limit and the semester each course is offered. The assumptions behind it are listed below.",
    "Her dersin ilk denemede geçileceği ve her dönem en çok": "It assumes every course is passed on the first try and at most",
    "kredi alınacağı varsayılmıştır; kontenjan ve yaz okulu hesaba katılmamıştır.": "credits are taken each term; quota and summer school are not considered.",
    "Tahmini bitiş": "Estimated finish",
    "Bitişi değiştirebilecek durumlar": "What could change the finish",
    "Kalma riski": "Risk of failing",
    "— bu dönemin programındaki bir dersten kalınması durumunda mezuniyet ne kadar gecikir?":
        "— how much is graduation delayed if you fail a course in this term's timetable?",
    "dersten kalınması bitişi değiştirmemektedir.": "courses wouldn't change the finish if failed.",
    "Yaz okulu seçeneği": "Summer school option",
    "Dersin geçen yaz açılmış olması bu yaz da açılacağı anlamına gelmez; yaz okulunun ücreti, kontenjanı ve kredi sınırı bu hesaba dahil değildir.":
        "A course offered last summer isn't guaranteed to be offered this summer; summer school fees, quota and credit limit aren't part of this calculation.",
    "Yalnızca bütün şubeleri çakışan dersler (kesin çakışma) hesaplanmıştır; \"Programda dene\" seçeneği şubeleri ve çıkarılacak dersi gösterir.":
        "Only courses whose every section clashes (a certain clash) are counted; \"Try in timetable\" shows the sections and the course to remove.",
    "ile aynı saattedir": "at the same time",
    "olası haftalık program": "possible weekly timetable",
    "saatler bilinmiyor; yalnız haftalık saat denetlendi": "times unknown; only weekly hours were checked",
    "bu dönemin şube saatleriyle çakışmasız program kurulabiliyor": "a clash-free timetable can be built with this term's section times",
    "sa/hafta ders ·": "h/week of class ·",
    "mevsimi bilinmiyor": "season unknown",
    "mevsimi geçmiş dönemlerden": "season from past terms",
    "Hiçbir planda ve geçmiş dağılımda bulunamadı; her dönem açıldığı varsayıldı":
        "Not found in any plan or past distribution; assumed to be offered every term",
    "Planlarda bulunmamaktadır; geçmiş not dağılımında sınıf açılan yarıyıl esas alındı":
        "Not in the plans; the semester a class opened in past grade distributions was used",
    "“geçmişte”: dersin OBS not dağılımında göründüğü dönemler (parantezde not alan öğrenci sayısı). Doğruluğu belirsizdir; dersin ileride aynı dönemlerde açılacağı kesin değildir.":
        "“in the past”: terms the course appears in OBS grade distributions (number of graded students in brackets). Accuracy is uncertain; the course isn't certain to be offered in the same terms later.",
    "⚠ 4 dersin açıldığı yarıyıl hiçbir planda ve geçmiş not dağılımında bulunamamıştır; bu derslerin her dönem açılacağı varsayılmıştır.":
        "⚠ The offering semester of 4 courses wasn't found in any plan or past grade distribution; they are assumed to be offered every term.",
    "Yol haritası önceliği": "Roadmap priority",
    "Tahmini zorluğu 10 üzerinden 6 ve üstü olan dersler; fazlası sonraki uygun döneme bırakılır":
        "Courses with estimated difficulty 6/10 or more; extras are moved to the next suitable term",
    "Seçilen yaz okullarına en çok 9 kredi yerleştirilir; geçmişte yazın açıldığı bilinen dersler önceliklidir":
        "At most 9 credits are placed in chosen summer terms; courses known to have been offered in summer come first",
    "Vurgulu şeritler, taban programdan farklı derslerdir": "Highlighted rows are courses that differ from the baseline timetable",
    "Öneri 1 programına göre": "Compared with suggestion 1",
    "Öneri 1 = Izgaradaki": "Suggestion 1 = On the grid",
    "Izgaradaki": "On the grid",
    "Öneriler, ızgaradaki program, kaydedilen program ve alternatifler aynı ölçüyle karşılaştırılır.":
        "Suggestions, the timetable on the grid, the saved timetable and alternatives are compared on the same scale.",
    "Karşılaştırma": "Comparison",
    "Gelecek": "Upcoming",
    ", ÇAP aynı biter": ", double major finishes the same",
    "— ÇAP bitişi": "— double major finish",
    "— ÇAP tarafından": "— by the double major",
    "— onun yerine alınırsa anadal": "— if taken instead, the major",
    "döneminde alınırsa anadal": "term, the major",
    ", ancak hiçbir plan şartını": ", but it doesn't satisfy any plan requirement",
    ", ikinci anadala": ", for the second major",
    "öğrenci);": "students);",
    "öğrenci.": "students.",
    "kişi, geçen": "people, passed",
    "· geçmişte kalma oranı": "· past fail rate",
    "· bu takas ÇAP yarıyıl kredi tabanının altına düşürmektedir": "· this swap drops below the double major semester credit minimum",
    "· yüksek puan, dersin": "· a high score means",
    "bu dönem alınmamasının maliyetinin yüksek": "the cost of not taking it this term is high",
    "olduğunu gösterir; dersin niteliğine ilişkin bir değerlendirme değildir": "; it isn't a judgment of the course's quality",
    "Yüksek puan, dersin bu dönem alınmamasının maliyetinin yüksek olduğunu gösterir":
        "A high score means the cost of not taking the course this term is high",
    "Puan; kritik yol, dersin önşartı olduğu ders sayısı, zorunluluk, kontenjan ve kademe dikkate alınarak hesaplanır. Bir satıra tıklanarak ders programa eklenebilir.":
        "The score considers the critical path, how many courses it is a prerequisite for, whether it's required, quota and tier. Click a row to add the course to the timetable.",
    "Boş kontenjanlı ve programına çakışmasız sığan seçmeli dersleri geçmiş not ortalamasına göre sıralar":
        "Sorts electives with open quota that fit your timetable without a clash by past grade average",
    "Tahmindir; bu bilgi öneri puanına": "It's an estimate; it is",
    "Genel puan = geçme zorluğu × 0.7 + yüksek not alma zorluğu × 0.3, artı iş yükü düzeltmesi 0.1 × (AKTS − 5), en çok ±1: AKTS dersin gerektirdiği emeğin ölçüsüdür. Ölçek: geçme oranı %100 → 0, %85 → 5, %70 ve altı → 10; ortalama 4.00 → 0, 2.50 → 5, 1.00 ve altı → 10.":
        "Overall score = passing difficulty × 0.7 + high-grade difficulty × 0.3, plus a workload adjustment of 0.1 × (ECTS − 5), at most ±1: ECTS measures the work a course needs. Scale: pass rate 100% → 0, 85% → 5, 70% or less → 10; average 4.00 → 0, 2.50 → 5, 1.00 or less → 10.",
    "(vizeden kalan öğrenci finale giremediği için VF görünür). Kademe: 0–2 çok kolay · 2–4 kolay · 4–6 orta · 6–8.5 zor · 8.5–10 çok zor. Tahmindir: notlar dersin zorluğunun yanında öğretim üyesinin not verme eğilimini ve dersi alan öğrencilerin yapısını da yansıtır. Tekrar/bütünleme niteliğindeki küçük sınıflar hesaba katılmaz. Bu bilgi öneri puanına":
        "(VF appears when a student failed the midterm and couldn't take the final). Scale: 0–2 very easy · 2–4 easy · 4–6 medium · 6–8.5 hard · 8.5–10 very hard. It's an estimate: grades reflect the instructor's grading habits and who takes the course, not only difficulty. Small retake/make-up classes are left out. This is",
    "(önerilere dahil edilmemiştir).": "(not part of the suggestions).",
    "Geçme zorluğu": "Passing difficulty",
    "Yüksek not alma zorluğu": "High-grade difficulty",
    "Tahmini zorluk": "Estimated difficulty",
    "İş yükü:": "Workload:",
    "AKTS (tipik ders 5) → genel puanı değiştirmez": "ECTS (typical course 5) → doesn't change the overall score",
    "(geçme ve yüksek not alma zorluğu, 10 üzerinden) ve bir dersin hangi dersleri açtığı.":
        "(passing and high-grade difficulty, out of 10) and which courses a course unlocks.",
    "“Dönemlik + alttan” öneri kipi bu bilgiyi kullanır. Dönemlik: bu yarıyılın plan dersleri; alttan: önceki yarıyıllardan kalan dersler.":
        "The “This semester + earlier” mode uses this. This semester: the plan's courses for this semester; earlier: courses left from earlier semesters.",
    "(beyan). Otomatik seçimde yarıyıl, başarılan slotların en ileri döneminden çıkarılır; kayıt donduran veya yaz okuluna devam eden öğrencilerde sonuç farklı olabilir.":
        "(declared). In automatic mode the semester is inferred from the furthest passed slot; it may differ for students who froze enrollment or attended summer school.",
    "Çift anadal veya yandal programına kayıtlı değilseniz “Yok” seçeneğini bırakınız": "Leave “None” if you aren't enrolled in a double major or minor",
    "Bir tek anadal yeter.": "A major alone is enough.",
    "İsteğe bağlı.": "Optional.",
    "plan HTAE öğrencileri için ilan edilmiştir; plan seçilmezse en güncel olanı kullanılır.":
        "plan was published for HTAE students; if no plan is chosen, the newest one is used.",
    "bölüm var. Bölümünüz listede yoksa o bölümün ders planı henüz alınmamıştır.":
        "departments. If yours isn't listed, its course plan hasn't been fetched yet.",
    "config/kurallar.toml": "config/kurallar.toml",
    "dosyasında tanımlanır; mevzuat değiştiğinde yalnızca bu dosyanın güncellenmesi yeterlidir.":
        "; when the regulation changes, only this file needs updating.",

    # ---- başvuru
    "Başvuru koşulları": "Application conditions",
    "Listede": "The list has",
    "Aşağıdaki": "The following",
    "ders tüm programlarda ortaktır; aşağıda yalnızca": "courses are common to all programs; below, only",
    "gösterilmektedir.": "are shown.",
    "bir şart sağlanmamaktadır · 1 program açık": "one condition isn't met · 1 program open",
    "denetlenebilen şartlar sağlanmaktadır · 1 şart bu araçla denetlenemez · OBS'de plan yayımlanmamıştır":
        "checkable conditions are met · 1 condition can't be checked by this tool · no plan published on OBS",

    # ---- danışman özeti, dilekçe
    "Dilekçe gerektirenler": "Needs a petition",
    ". Kesin değer için OBS'ye başvurunuz.": ". Check OBS for the exact value.",
    ": transkriptten hesaplanmıştır;": ": calculated from the transcript;",
    "transkript yapıştır": "paste transcript",
    "Dersleri notlarıyla birlikte girmek için:": "To enter courses with their grades:",
    "ders girilmiş": "courses entered",
    "dersin (": "courses (",
    "dersten biri için programda": "of the courses need",
    "kredi eksik; bu dönemde alınabilecek yeterli ÇAP dersi bulunmamaktadır": "credits short; not enough double major courses can be taken this term",
    "no open section fits; consider watching the quota": "no open section fits; consider watching the quota",
    "Tap for details": "Tap for details",
})
TAM.update({
    "tahmini bitiş": "estimated finish",
    "tamamlandı": "completed",
    "geride kalan yuva var": "slots left behind",
    "bulunduğunuz dönem": "your current semester",
    "yalnızca ilgili dersler": "relevant courses only",
    "yer açılması gerekir": "room must be made",
    "yarıyıl": "semester",
    ". yarıyıl": "th semester",
    ". yarıyıl ·": "th semester ·",
    "kritik yolda": "on the critical path",
    "ÇAP süresini bu zincir belirler": "this chain sets the double major's length",
    "kademe 0: hemen alınabilir. Planların önşart zincirleri": "tier 0: can be taken now. The plans' prerequisite chains",
    "· alt sınır uygulanmaz (ÇAP öğrencisi)": "· no lower limit (double major student)",
    "alt sınır uygulanmaz (ÇAP öğrencisi)": "no lower limit (double major student)",
    "zor ders yok": "no hard courses",
    "Pre-registration check": "Pre-registration check",
    "AKTS bilinmediğinden iş yükü hesaba katılmadı.": "ECTS unknown, so workload wasn't considered.",
})

# Önce gelsinler: genel `^(\d+) (\S+)$` gibi kalıplar sözcüğü çevirmeden yakalıyor.
KALIPLAR[:0] = [
    (r"^(\d+)\. dönem$", "Semester $1"),
    (r"^(\d+)/(\d+) yuva tamamlandı$", "$1/$2 slots done"),
    (r"^(\d+)\. dönemin \(bulunduğunuz dönem\) yuvaları$", "Semester $1 slots (your current semester)"),
    (r"^1 dönem$", "1 term"),
    (r"^(\d+) dönem$", "$1 terms"),
    (r"^(\d+) dönem erken$", "$1 terms early"),
    (r"^(\d+) dönem geç$", "$1 terms late"),
    (r"^1 şube$", "1 section"),
    (r"^(\d+) şube$", "$1 sections"),
    (r"^1 seçenek$", "1 option"),
    (r"^(\d+) seçenek$", "$1 options"),
    (r"^1 dersin önşartı$", "prerequisite for 1 course"),
    (r"^(\d+) dersin önşartı$", "prerequisite for $1 courses"),
    (r"^(\d+) ders,$", "$1 courses,"),
    (r"^(\d+) ders işaretli$", "$1 courses ticked"),
    (r"^(\d+(?:[.,]\d+)?) kredi$", "$1 credits"),
    (r"^(\d+(?:[.,]\d+)?) kredi ·$", "$1 credits ·"),
    (r"^/ (\d+) kredi$", "/ $1 credits"),
    (r"^/ (\d+) kredi ·$", "/ $1 credits ·"),
    (r"^([\d.]+) AKTS$", "$1 ECTS"),
    (r"^([\d.]+) kredi / ([\d.]+) AKTS$", "$1 credits / $2 ECTS"),
    (r"^puan (\d+(?:\.\d+)?)$", "score $1"),
    (r"^çıkarılır: (\S+ \S+) \(aynı havuz\)$", "removes: $1 (same pool)"),
    (r"^çıkarılır: (\S+ \S+)$", "removes: $1"),
    (r"^Kademe (\d+)$", "Tier $1"),
    (r"^([A-Z]{2}): (\d+) kişi$", "$1: $2 people"),
    (r"^(\S+ \d\S*) için beklenen not$", "Expected grade for $1"),
    (r"^(\S+ \d\S*) yerine dene$", "Try instead of $1"),
    (r"^(\S+ \d\S*) dersinin dönemi$", "Term for $1"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) (\d\d:\d\d–\d\d:\d\d)$", "$1 $2"),
    (r"^(\S+ \d\S*) (Pzt|Sal|Çar|Per|Cum|Cmt|Paz) (\d\d:\d\d–\d\d:\d\d)$", "$1 $2 $3"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) günü$", "on $1"),
    (r"^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma): 1 ders$", "$1: 1 class"),
    (r"^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma): (\d+) ders$", "$1: $2 classes"),
    (r"^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma): 1 ders, bugün$", "$1: 1 class, today"),
    (r"^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma): (\d+) ders, bugün$", "$1: $2 classes, today"),
    (r"^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma): boş$", "$1: free"),
    (r"^: (.+) \((\d+)\. yarıyıl\)$", ": $1 (semester $2)"),
    (r"^: (.+) \((\d+)\. yarıyıl\) — plandakinden (\d+) dönem geç$", ": $1 (semester $2) — $3 terms later than the plan"),
    (r"^biter \((.+)\)$", "finishes ($1)"),
    (r"^plandaki bitişten (\d+) dönem geç \((.+)\)$", "$1 terms later than the plan's finish ($2)"),
    (r"^en erken (.+)$", "earliest $1"),
    (r"^geçmişte: (.+)$", "in the past: $1"),
    (r"^— (.+?)'(?:da|de|ta|te) açıldı \($", "— offered in $1 ("),
    (r"^Hesaplama varsayımları \((\d+)\)$", "Calculation assumptions ($1)"),
    (r"^AKTS · açılıştaki öneri (\d+) \((\d+) ders\)$", "ECTS · suggestion $1 on opening ($2 courses)"),
    (r"^/ 10 \((çok kolay|kolay|orta|zor|çok zor); (\d+) ders, ([\d.]+) AKTS; geçmiş not dağılımından\) · ders ortalaması$",
     "/ 10 ($1; $2 courses, $3 ECTS; from past grade distributions) · course average"),
    (r"^(\d\d\.\d\d\.\d{4} \d\d:\d\d) itibarıyla; güncel doluluk bilgisi OBS'dedir$", "as of $1; current numbers are on OBS"),
    (r"^(\d+) ders plan içinden bir önşarta bağlıdır$", "$1 courses depend on a prerequisite within the plan"),
    (r"^(\d+) önşart plan dışındandır \(anadalda alınmış olabilir\)$",
     "$1 prerequisites are outside the plan (may have been taken in the major)"),
    (r"^GNO (\d\.\d\d) → en fazla (\d+) kredi \((\d+) kredi dahil\)$", "GPA $1 → at most $2 credits ($3 included)"),
    (r"^(\d+) krediye çıkmak için GNO ≥ (\d\.\d\d) gerekmektedir$", "raising it to $1 credits needs GPA ≥ $2"),
    (r"^(\d+) ders için veri yok$", "no data for $1 courses"),
    (r"^ÇAP (\S+)$", "Double major $1"),
    (r"^hazırlandı (.+)$", "prepared $1"),
    (r"^eksik: (.+)$", "missing: $1"),
    (r"^↳ açtıkları: (.+)$", "↳ unlocks: $1"),
    (r"^(\d+) dk$", "$1 min"),
    (r"^\+(\d+) dış önşart$", "+$1 outside prerequisites"),
    (r"^Olağan dönemler: (.+);$", "Regular terms: $1;"),
    (r"^Seçmeli yuva · (\d+)\. dönem$", "Elective slot · semester $1"),
]

# Tahmini zorluk ipucu (ui.py → zorlukIpucu): iş yükü cümlesi ve "az veri"
# eki değişkenli; her birleşim ayrı kalıp (yerine metni koşul taşıyamıyor).
_Z_BAS = (r"^Tahmini zorluk: 10 üzerinden ([\d.]+) \((çok kolay|kolay|orta|zor|çok zor)\)\. "
          r"Geçme zorluğu ([\d.]+)/10 \(geçme oranı %([\d.]+), VF dahil\); "
          r"yüksek not alma zorluğu ([\d.]+)/10 \(ortalama ([\d.]+)\)\. ")
_Z_EN = ("Estimated difficulty: $1 out of 10 ($2). Passing difficulty $3/10 (pass rate $4%, "
         "VF included); high-grade difficulty $5/10 (average $6). ")
for _is, _is_en in [
        (r"İş yükü ([\d.]+) AKTS \(tipik ders 5\): genel puanı değiştirmez\. ",
         "Workload $7 ECTS (typical course 5): doesn't change the overall score. "),
        (r"İş yükü ([\d.]+) AKTS \(tipik ders 5\): ([+−±][\d.]+)\. ",
         "Workload $7 ECTS (typical course 5): $8. "),
        (r"AKTS bilinmediğinden iş yükü hesaba katılmadı\. ()",
         "ECTS unknown, so workload wasn't considered. "),
        (r"()", "")]:
    _k = 8 if "([+−±]" in _is else 7
    for _az, _az_en in [("", ""), (r" Az veriye dayanmaktadır\.", " Based on little data.")]:
        KALIPLAR.insert(0, (
            _Z_BAS + _is + rf"Olağan dönemler: (.+); (\d+) öğrenci\.{_az}$",
            _Z_EN + _is_en + f"Regular terms: ${_k + 1}; ${_k + 2} students.{_az_en}"))
        KALIPLAR.insert(0, (
            _Z_BAS + _is + rf"Olağan dönemler; (\d+) öğrenci\.{_az}$",
            _Z_EN + _is_en + f"${_k + 1} students.{_az_en}"))


# ★ Faz 191 — başvuru penceresinde "bu dönem uyan" sütunu.
TAM.update({
    "Bu dönem uyan": "Fits this term",
    "Bu dönem uyana göre sırala": "Sort by fits this term",
    "Sayılan derse göre sırala": "Sort by counted courses",
    "Bitişe göre sırala": "Sort by finish",
    "bu dönem açılan ders yok": "no courses offered this term",
    "“Bu dönem uyan”: planın henüz başarılmamış derslerinden bu dönem açılan, önşartı sağlanan ve şubelerinden "
    "en az biri şimdiki haftalık programınızla (meşgul saatler dahil) çakışmayanların sayısı. Havuz (seçmeli) "
    "dersleri ve kontenjan hesaba katılmamıştır.":
        "“Fits this term”: how many of the plan's courses you haven't passed are offered this term, have their "
        "prerequisites met, and have at least one section that doesn't clash with your current timetable (busy "
        "times included). Pool (elective) courses and seat limits are not counted.",
})
KALIPLAR[:0] = [
    (r"^/ (\d+) açık$", "/ $1 offered"),
    (r"^(\d+) dersin önşartı eksik$", "$1 courses missing a prerequisite"),
    (r"^(\d+) dersin önşartı bilinmiyor$", "$1 courses with unknown prerequisites"),
    (r"^(\d+) dersin saati belli değil$", "$1 courses without a set time"),
]
TAM.update({
    "çok kolay": "very easy", "kolay": "easy", "orta": "medium", "zor": "hard", "çok zor": "very hard",
    "; araç bu durumda yalnızca anadal için çalışır.": "; in that case the tool works for the major only.",
    "Danışman görüşmesi": "Advisor meeting",
    "alınması yeterlidir.": "is enough.",
    "sayfasında da incelenebilir.": "page can also be checked.",
    "çıkıyor": "comes out",
})
KALIPLAR[:0] = [
    (r"^\(CRN (\d+)\) şubemin kontenjanı doludur ve programımla çakışmayan boş şube bulunmamaktadır; kontenjan açılması için dilekçe verilebilir\.$",
     "(CRN $1) my section is full and there's no open section that fits my timetable; a petition can be filed to open quota."),
    (r"^GNO ve bitiş bilgileri tahminidir \(transkript ve yol haritası varsayımlarına dayanır\)\. "
     r"Kesin bilgi için OBS esas alınmalıdır\. ⚠️ Bu sayfa GNO bilgisini içerir; yalnızca danışmanınızla "
     r"paylaşınız\. __AD_TAM__ ile hazırlanmıştır; şube/kontenjan verisi bugün tazelendi \((.+)\)\.$",
     "GPA and finish dates are estimates (based on the transcript and roadmap assumptions). OBS is "
     "authoritative. ⚠️ This page contains your GPA; share it only with your advisor. Prepared with "
     "__AD_TAM__; section/quota data refreshed today ($1)."),
    (r"^Taban: programdaki (\d+) dersin geçildiği varsayımı — anadal (.+?), ÇAP (.+?)\. Kalınan ders "
     r"sonraki uygun döneme yerleştirilmiştir; önşart zinciri, dersin açıldığı yarıyıl ve dönem kredi "
     r"sınırı yol haritasındaki kurallarla hesaplanmıştır\. Kalma oranı OBS not dağılımının olağan "
     r'dönemlerinden alınmıştır; kişisel bir tahmin değildir\. GNO etkisi için "Kredi ve not" '
     r"bölümündeki not senaryosu kullanılabilir\.$",
     "Baseline: assuming the timetable's $1 courses are passed — major $2, double major $3. A failed "
     "course is placed in the next suitable term; prerequisite chains, offering semesters and the term "
     "credit limit follow the roadmap's rules. Fail rates come from the regular terms of OBS grade "
     "distributions; this is not a personal prediction. For the GPA effect use the grade scenario under "
     "\"Credits and grades\"."),
    *[(rf"^Taban: programdaki (\d+) dersin geçildiği varsayımı — anadal (.+?){_p}\. Kalınan ders "      # Faz 261
       r"sonraki uygun döneme yerleştirilmiştir; önşart zinciri, dersin açıldığı yarıyıl ve dönem kredi "
       r"sınırı yol haritasındaki kurallarla hesaplanmıştır\. Kalma oranı OBS not dağılımının olağan "
       r'dönemlerinden alınmıştır; kişisel bir tahmin değildir\. GNO etkisi için "Kredi ve not" '
       r"bölümündeki not senaryosu kullanılabilir\.$",
       f"Baseline: assuming the timetable's $1 courses are passed — major $2{_pe}. A failed "
       "course is placed in the next suitable term; prerequisite chains, offering semesters and the term "
       "credit limit follow the roadmap's rules. Fail rates come from the regular terms of OBS grade "
       "distributions; this is not a personal prediction. For the GPA effect use the grade scenario under "
       "\"Credits and grades\".") for _p, _pe in ((", yandal (.+?)", ", minor $3"), ("", ""))],
    (r"^gecikir \((.+)\), ancak anadal bitişini aşmadığından iki programın birlikte tamamlanacağı dönem değişmez$",
     "is delayed ($1), but since it doesn't pass the major's finish, the term both programs finish together doesn't change"),
    (r"^gecikir \((.+)\)$", "is delayed ($1)"),
]

# ---- Faz 162: DOM dışı çıktılar (takvim dosyası, program resmi) ve takvim durumu
TAM.update({
    "Haftalık ders programı": "Weekly timetable",
    "CRN'leri kayıttan önce OBS'de doğrulayınız": "Check the CRNs on OBS before registering",
    "meşgul": "busy",
    "anadal": "Major",
    "yandal": "Minor",
    "Yer bölümce duyurulacak": "Room to be announced by the department",
    "Kaynak: İTÜ OBS final sınav takvimi. Sınav öncesinde OBS'den doğrulayınız.":
        "Source: ITU OBS final exam calendar. Check on OBS before the exam.",
    "Tarihler tahminidir: akademik takvim bu araçta bulunmadığından başlangıç olarak önümüzdeki pazartesi alınmıştır. Lütfen dönem başına göre düzenleyiniz.":
        "Dates are estimates: this tool has no academic calendar for this term, so next Monday was used as the start. Please adjust to the start of term.",
    "Dönem sona erdi": "The term has ended",
})
SOZCUK.update({
    "Ara tatil": "Midterm break", "ara tatil": "midterm break",
    "Bahar tatili": "Spring break", "bahar tatili": "spring break",
    "Cumhuriyet Bayramı": "Republic Day",
    "Ulusal Egemenlik ve Çocuk Bayramı": "National Sovereignty and Children's Day",
})
KALIPLAR[:0] = [
    (r"^Saati olmayan: (.+)$", "Without a time: $1"),
    (r"^Oluşturuldu: (.+) · kontenjan ve saatler değişebilir$", "Created: $1 · quotas and times may change"),
    (r"^Ek sınav: (.+)$", "Extra exam: $1"),
    (r"^İTÜ akademik takvimine göre (.+); (.+) hariç\. Telafi dersleri ve değişiklikler için akademik takvim esastır\.$",
     "According to the ITU academic calendar: $1, except $2. For make-up classes and changes the academic calendar is authoritative."),
    (r"^Dönem (\d+ \S+?)'(?:de|da|te|ta)(?: başlıyor)$", "Term starts on $1"),
    (r"^(Ara tatil|Bahar tatili|Cumhuriyet Bayramı|Ulusal Egemenlik ve Çocuk Bayramı) \((.+)\): ders yok$", "$1 ($2): no classes"),
    (r"^Dersler bitti; finaller (.+)$", "Classes are over; finals $1"),
    (r"^Final dönemi \((.+)\): haftalık ders yok$", "Finals period ($1): no weekly classes"),
]

# ---- Faz 162: geçici yükleniyor/kaydediliyor metinleri. Yavaş makinede
# (CI) ölçüm bunları ekranda yakalayabiliyor; o anda da İngilizce olmalı.
# ★ Faz 193 — hata bildir / öneri gönder.
TAM.update({
    "Geri bildirim": "Feedback",
    "Hata bildir / öneri gönder": "Report a bug / send a suggestion",
    "Geri bildirim açıklaması": "Feedback info",
    "Bildirim, aracın GitHub sayfasında herkese açık bir kayıt (issue) olarak açılır; göndermek için bir GitHub "
    "hesabı gerekir. Hesabınız yoksa metni kopyalayıp geliştiriciye başka bir yoldan iletebilirsiniz.":
        "The report opens as a public issue on the tool's GitHub page; sending it needs a GitHub account. "
        "If you don't have one, copy the text and send it to the developer another way.",
    "Bildirim türü": "Report type",
    "Hata": "Bug",
    "Öneri": "Suggestion",
    "Ne oldu? Ne bekliyordunuz?": "What happened? What did you expect?",
    "Örn. Yol haritasında BLG 223E iki kez görünüyor.": "E.g. BLG 223E shows up twice in the roadmap.",
    "Lütfen notlarınızı, öğrenci numaranızı veya adınızı yazmayınız; bildirim herkese açıktır.":
        "Please don't include your grades, student number or name; the report is public.",
    "Gönderilecek metin": "Text that will be sent",
    "GitHub'da bildir": "Report on GitHub",
    "Metni kopyala": "Copy text",
    "Metin panoya kopyalandı.": "Text copied to the clipboard.",
    "Kopyalanamadı; metni “Gönderilecek metin” bölümünden seçebilirsiniz.":
        "Couldn't copy; you can select the text under “Text that will be sent”.",
})
TAM.update({
    "hesaplanıyor…": "calculating…",
    "hesaplanıyor… (her ders için yol haritası yeniden kurulmaktadır)":
        "calculating… (the roadmap is being rebuilt for each course)",
    "kaydediliyor…": "saving…",
    "kaydedildi ✓": "saved ✓",
    "Siliniyor…": "Deleting…",
    "Tazeleniyor… (1–2 dk)": "Refreshing… (1–2 min)",
    "aranıyor…": "searching…",
    "kaldırılıyor…": "removing…",
    "uygulanıyor…": "applying…",
    "yükleniyor…": "loading…",
    "başka döneme taşı…": "move to another term…",
})
KALIPLAR[:0] = [
    (r"^kaydediliyor… (\d+) sn — plan yeniden hesaplanıyor, lütfen pencereyi kapatmayınız$",
     "saving… $1 s — the plan is being recalculated, please keep this window open"),
]



# ---- Faz 163: kaydedilen program denetimi
TAM.update({
    "Veri kaydettiğiniz tarihten bu yana tazelendi. Kayıttan önce bu dersleri gözden geçiriniz.":
        "The data has been refreshed since you saved. Review these courses before registering.",
    "Programınıza sığan şube:": "Section that fits your timetable:",
    "Aynı dersin programınıza sığan boş şubesi bulunmamaktadır.":
        "No open section of the same course fits your timetable.",
    "şube bu dönemin verisinde bulunmamaktadır": "section not found in this term's data",
    "Kaydediliyor…": "Saving…",
    "artık veride yok; şube kaldırılmış olabilir": "no longer in the data; the section may have been removed",
})
KALIPLAR[:0] = [
    (r"^Kaydedilen programda 1 ders değişti$", "1 course changed in your saved timetable"),
    (r"^Kaydedilen programda (\d+) ders değişti$", "$1 courses changed in your saved timetable"),
    (r"^bu CRN artık (\S+ \S+) dersine ait$", "this CRN now belongs to $1"),
    (r"^saati değişti: (.+) → (.+)$", "time changed: $1 → $2"),
    (r"^kontenjan dolu \((\d+)/(\d+)\)$", "section full ($1/$2)"),
    (r"^(\S+ \S+) ile çakışıyor$", "clashes with $1"),
    (r"^1 yer$", "1 seat"),
    (r"^(\d+) yer$", "$1 seats"),
    (r"^(\S+ \S+): kaydedilen programda CRN (\d+) yerine (\d+) yazıldı\.$",
     "$1: CRN $3 replaces $2 in your saved timetable."),
    (r"^saati değişen: (.+)$", "time changed: $1"),
]

# ★ Faz 211 — kayıt günü listesinde doluş geçmişi. Süre ayrı bir parça
# olarak çevrilemiyor (kalıbın içinde), o yüzden her birim için tam cümle.
TAM.update({
    "Bu dönem kayıt açılırken zaten doluydu": "This term it was already full when registration opened",
    "Bu dönem kayıt açıldıktan sonra ilk 30 dakikada doldu":
        "This term it filled within the first 30 minutes of registration",
})
_F211_BIRIM = (("dakikada", "minutes"), ("saatte", "hours"), ("günde", "days"))
KALIPLAR[:0] = [
    (r"^Geçen yıl (\d+) şubenin hiçbiri dolmadı$", "Last year none of its $1 sections filled"),
    (r"^Geçen yıl (\d+) şubenin (\d+) tanesi doldu$", "Last year $2 of its $1 sections filled"),
    (r"^Geçen yıl (\d+) şubenin (\d+) tanesi doldu, en hızlısı ilk 30 dakikada$",
     "Last year $2 of its $1 sections filled, the fastest within 30 minutes"),
    *[(rf"^Bu dönem kayıt açıldıktan sonra (\d+) {tr} doldu$",
       f"This term it filled $1 {en} after registration opened") for tr, en in _F211_BIRIM],
    *[(rf"^Geçen yıl (\d+) şubenin (\d+) tanesi doldu, en hızlısı (\d+) {tr}$",
       f"Last year $2 of its $1 sections filled, the fastest in $3 {en}") for tr, en in _F211_BIRIM],
]
# ★ Faz 210 — vize/final hazırlıkta sınav konuları.
TAM.update({
    "Bu dönemin akademik takvimi bilinmediği için sınav haftaları hesaplanamıyor.":
        "This term's academic calendar isn't known, so exam weeks can't be worked out.",
    "Vize tarihini ekleyince bu vizeye giren haftalar ve konuları burada listelenir.":
        "Add the midterm date and the weeks and topics it covers will be listed here.",
    "Vize tarihi ekle": "Add midterm date",
    "konu girilmemiş": "no topic entered",
    "vizeden sonra": "after the midterm",
    "Sınav haftasından önce bu vizeye kalan hafta yok.": "No weeks left for this midterm before the exam week.",
    "Kapsam haftalara göre tahmindir; dersin hocası başka bir kapsam duyurabilir.":
        "The scope is estimated from the weeks; the instructor may announce a different one.",
    "Vize hazırlığında sınav konuları": "Exam topics in midterm prep",
    "Haftalık çalışmada vize kartı, vize tarihinize kadar işlenen haftaları ve OBS konularını, hangilerini çalıştığınızla birlikte listeler.":
        "In weekly study, the midterm card lists the weeks and OBS topics up to your midterm date, with which ones you've studied.",
})
KALIPLAR[:0] = [
    (r"^(\d\d/\d\d/\d{4}) vizesi: (\d+) hafta$", "Midterm on $1: $2 weeks"),
    (r"^Final: (\d+) hafta$", "Final: $1 weeks"),
    (r"^(\d+) / (\d+) çalışıldı$", "$1 / $2 studied"),
    (r"^(\d+)\. hafta$", "week $1"),
]
# ---- Faz 164: notlar gelince
# ★ Faz 194 — yenilikler şeridi ve penceresi.
TAM.update({
    "Yenilikler": "What's new",
    "Araçtaki değişiklikler": "Changes in the tool",
    "Göz at": "Take a look",
    "Tamam, gördüm": "OK, got it",
    "Aç": "Open",
    "yeni": "new",
    "Bu bölüm şu an kullanılamıyor (ör. henüz programınız yok).":
        "This section isn't available right now (for example, you don't have a timetable yet).",
    "Kayıt haftasında güncel kontenjan": "Live seat counts in registration week",
    "Programınızdaki şubelerin kontenjanı birkaç dakikada bir güncellenen kaynaktan yenilenebilir.":
        "Seats for the sections in your timetable can be refreshed from a source updated every few minutes.",
    "Dönem bitti: adım adım yeni döneme geçiş": "Term is over: step-by-step move to the new term",
    "Notlar açıklanınca transkripti yükleme, dönemi ilerletme ve yeni programı kurma tek kartta sırayla.":
        "Once grades are out: upload your transcript, move to the next term and build the new timetable, in order on one card.",
    "Sade görünüm": "Simple view",
    "Yan menü yalnız sık kullanılan bölümleri gösterir; dönem dışında devam takibi gibi araçlar gizlenir. "
    "Menünün sonundaki düğme hepsini geri getirir.":
        "The side menu shows only the sections you use most; tools like attendance hide outside the term. "
        "The button at the end of the menu brings everything back.",
    "Haftalık çalışma ve ders dosyaları": "Weekly study and course files",
    "Her ders için hafta hafta konu, not, görsel ve PDF saklayabilirsiniz.":
        "Keep topics, notes, images and PDFs week by week for each course.",
    "Şifreli QR ile başka cihaza aktarma": "Move to another device with an encrypted QR code",
    "Planınızı ve notlarınızı parolayla şifreleyip telefonunuza taşıyabilirsiniz.":
        "Encrypt your plan and grades with a password and move them to your phone.",
    "Dersten çekilme (W) simülatörü": "Course withdrawal (W) simulator",
    "Bir dersi bırakmanın kredi yüküne, ÇAP tabanına ve önşart zincirine etkisi.":
        "What dropping a course does to your credit load, double major minimum and prerequisite chain.",
    "Vize ve teslim takvimi": "Midterm and deadline calendar",
    "Vize, ödev, proje ve sınav tarihlerinizi girip takviminize aktarabilirsiniz.":
        "Enter your midterm, homework, project and exam dates and export them to your calendar.",
    "Devam takibi": "Attendance",
    "Derse girip girmediğinizi işaretleyin; kalan devamsızlık hakkınızı araç hesaplar.":
        "Mark whether you attended; the tool works out how many absences you have left.",
})
KALIPLAR[:0] = [
    (r"^Yenilikler \((\d+)\)$", "What's new ($1)"),
    (r"^ve (\d+) yenilik daha$", "and $1 more"),
]
# ★ Faz 209 — konuya göre ders arama.
TAM.update({
    "Konuya göre ders ara": "Search courses by topic",
    "OBS ders katalog formlarındaki tanım ve haftalık konularda arar (Türkçe ve İngilizce). Formu boş olan dersler bulunamaz.":
        "Searches the descriptions and weekly topics in OBS course catalog forms (Turkish and English). Courses with an empty form can't be found.",
    "dizin yükleniyor…": "loading the index…",
    "Ders içerikleri henüz alınmamıştır.": "Course content hasn't been fetched yet.",
    "en az iki harf yaz": "type at least two letters",
    "bu konuyu işleyen ders bulunamadı": "no course covers this topic",
    "bu dönem açık": "offered this term",
    "bu dönem açılmıyor": "not offered this term",
    "dersin tanımında geçiyor": "mentioned in the course description",
    "Programa ekle": "Add to timetable",
    "Konuya göre ara": "Search by topic",
    'Konusuna göre aramak için (örn. "makine öğrenmesi"):': 'To search by topic (e.g. "machine learning"):',
    "örn. makine öğrenmesi, finite element, kriptografi": "e.g. machine learning, finite element, cryptography",
    "Haftalık konularda geçen dersler: örn. makine öğrenmesi.": "Courses whose weekly topics mention it, e.g. machine learning.",
    "OBS ders formlarındaki haftalık konularda arayın: “makine öğrenmesi” yazın, o konuyu işleyen dersleri, haftalarını ve bu dönem açık olup olmadıklarını görün.":
        "Search the weekly topics in OBS course forms: type “machine learning” to see the courses that cover it, in which weeks, and whether they're offered this term.",
})
KALIPLAR[:0] = [
    (r"^(\d+)\. hafta$", "week $1"),
    (r"^ve (\d+) hafta daha$", "and $1 more weeks"),
]
TAM.update({
    "Notlar işlendi": "Grades processed",
    "Kalınan dersler önerilere yeniden eklendi.": "Failed courses were added back to the suggestions.",
    "Notu değişen": "Grade changed",
    "Transkriptten çıkan": "Removed from transcript",
    "Tamamlanan kredi": "Completed credits",
    "Dönem kredi sınırı": "Term credit limit",
    "değişmedi": "unchanged",
    "Yol haritasını aç": "Open roadmap",
    "Tahmini bitiş (anadal)": "Estimated finish (major)",
    "Tahmini bitiş (ÇAP)": "Estimated finish (double major)",
    "Tahmini bitiş (yandal)": "Estimated finish (minor)",
})
KALIPLAR[:0] = [
    (r"^Yeni geçilen \((\d+)\)$", "Newly passed ($1)"),
    (r"^Kalınan \((\d+)\)$", "Failed ($1)"),
    (r"^Sonucu girilmeyen \((\d+)\)$", "No result yet ($1)"),
]


# ---- Faz 199: geçiş intibakı (yatay geçiş / DGS)
TAM.update({
    "Geçiş intibakı": "Transfer course matching",
    "Yatay geçiş · DGS": "Transfer · DGS",
    "Yatay geçiş": "Lateral transfer",
    "DGS (ön lisanstan)": "DGS (from associate degree)",
    "Geçiş türü": "Transfer type",
    "Not ölçeği": "Grade scale",
    "Harf ya da 4'lük": "Letter or 4-point",
    "4'lük sayı": "4-point number",
    "5'lik sayı": "5-point number",
    "Eşleştir": "Match",
    "Hesaplanıyor…": "Calculating…",
    "Hesaplanamadı.": "Could not calculate.",
    "anadal planı bulunamadı": "major plan not found",
    "Eşleşme yok": "No match",
    "Önerilen": "Suggested",
    "Plandaki diğer dersler": "Other courses in the plan",
    "Önceki ders": "Previous course",
    "Not": "Grade",
    "İTÜ karşılığı": "ITU equivalent",
    "Durum": "Status",
    "sayılabilir": "can count",
    "sayılmaz": "won't count",
    "kontrol edin": "check",
    "bilgi": "info",
    "Muaf kredi (md. 6/11, en çok %50)": "Exempt credits (art. 6/11, at most 50%)",
    "Yarıyıl başına karşılanan kredi": "Credits covered per semester",
    "Önceki üniversitede aldığınız dersleri her satıra bir ders olacak şekilde yapıştırın:":
        "Paste the courses you took at your previous university, one per line:",
    "(kod ve yıl isteğe bağlı; sekme, ; ya da | ile ayrılabilir). Dersler anadal planınızdaki derslerle eşleştirilir. Girdiğiniz bilgiler yalnız bu cihazda saklanır.":
        "(code and year optional; separate with tab, ; or |). Courses are matched to your major plan. What you enter stays on this device only.",
    "kod; ad; kredi; not; yıl": "code; name; credits; grade; year",
    "Geçiş intibakı (yatay geçiş / DGS)": "Transfer course matching (lateral transfer / DGS)",
    "Satır okunamadı: ad, kredi ve not gerekli.": "Line could not be read: name, credits and grade are required.",
    "Not, dönüşüm tablosunda karşılığı olmadığı için çevrilemedi (100'lük not ise belgedeki 4'lük karşılığını girin).":
        "The grade has no entry in the conversion table (for a 100-point grade, enter the 4-point equivalent on your transcript).",
    "Geçti/BL notu yalnız İTÜ'de kredisiz (BL) değerlendirilen derse sayılır.":
        "A pass/BL grade only counts for an ITU course graded without credit (BL).",
    "ATA ve TUR: kredi aranmaz, not CC ya da üstü.": "ATA and TUR: any credits, grade CC or higher.",
    "Birden çok ders bu derse sayılıyor; notların ağırlıklı ortalaması alınır.":
        "Several courses count toward this one; their grades are averaged by credit.",
    "Başvuru, İTÜ'de ders almaya başlamadan önceki dönemde ilan edilen tarihlerde yapılır; sonradan intibak istenemez.":
        "Apply on the announced dates before you start taking courses at ITU; matching can't be requested later.",
    "İçerik uyumuna komisyon karar verir; eşleşmeler ad benzerliğinden önerilmiştir.":
        "The committee decides on content fit; matches are suggested from name similarity.",
    "Muaf kredi planın %50'sini aşıyor; daha yüksek notlu dersler önce sayıldı.":
        "Exempt credits exceed 50% of the plan; higher-graded courses were counted first.",
})
KALIPLAR[:0] = [
    (r"^İTÜ karşılığı ([A-Z]{2}\+?); intibak için en az CC gerekir\.$",
     "ITU equivalent $1; at least CC is needed."),
    (r"^Kredi ([\d.]+), İTÜ dersi ([\d.]+); eşit ya da yüksek olmalı\.$",
     "Credits $1, ITU course $2; must be equal or higher."),
    (r"^Ön lisans dersleri (.+) kodlu havuz derslerine sayılmaz\.$",
     "Associate degree courses don't count toward $1 pool courses."),
    (r"^(\d{4})'de alınmış; ATA ve TUR dışında en çok (\d+) akademik yıl öncesi sayılır\.$",
     "Taken in $1; apart from ATA and TUR, only courses from the last $2 academic years count."),
    (r"^md\. ([\d/]+)$", "art. $1"),
    (r"^([\d.]+) / ([\d.]+) kr · %(\d+)$", "$1 / $2 cr · $3%"),
    (r"^([\d.?]+) kr · (\d{4})$", "$1 cr · $2"),
    (r"^([\d.?]+) kr$", "$1 cr"),
    (r"^(.+) \(([\d.?]+) kr\)$", "$1 ($2 cr)"),
    (r"^(.+) \((\d+)\. yy\)$", "$1 (sem. $2)"),
    (r"^(\d+)\. yy$", "sem. $1"),
    (r"^(\d+)\. yarıyıl$", "semester $1"),
    (r"^(?!İTÜ )(.+) karşılığı$", "$1 equivalent"),
    (r"^Kaynak: (.+) ve ekindeki Not Dönüşüm Tablosu\. Karar, fakültenin muafiyet ve intibak komisyonu ile yönetim kurulunundur\.$",
     "Source: $1 and its grade conversion table. The faculty's exemption committee and board decide."),
]


# ---- Faz 207: kurum içi yatay geçiş şansı (geçmiş taban puanlar)
TAM.update({
    "Kurum içi yatay geçiş": "Internal transfer",
    "Yatay geçiş şansı": "Internal transfer chances",
    "Yatay geçiş şansı (geçmiş taban puanlar)": "Internal transfer chances (past cut-off scores)",
    "ÖSYS puanınız ve AGNO'nuzla hangi İTÜ programlarına geçebileceğiniz.":
        "Which ITU programs your university entrance score and GPA could get you into.",
    "Puanıma göre şansım (geçmiş tabanlar)": "My chances by score (past cut-offs)",
    "Üniversiteye yerleştiğiniz yılın ÖSYS (YKS) puanını girin. Her İTÜ programı için yönergedeki değerlendirme puanınız hesaplanır ve geçmiş yıllarda o programa asil yerleşen son kişinin puanıyla karşılaştırılır. AGNO ve kredi transkriptinizden alınır. Girdiğiniz puan yalnız bu cihazda saklanır.":
        "Enter your university entrance (YKS) score from the year you were placed. For each ITU program, your evaluation score is calculated as the directive defines it and compared with the score of the last student admitted in past years. GPA and credits come from your transcript. The score you enter stays on this device only.",
    "SAY puanı": "SAY score",
    "EA puanı": "EA score",
    "Sınav yılı": "Exam year",
    "Yarıyıl": "Semester",
    "Krediden": "From credits",
    "Hesapla": "Calculate",
    "ör. 498.12345": "e.g. 498.12345",
    "isteğe bağlı": "optional",
    "Puanınızı girip “Hesapla”ya basın.": "Enter your score and press “Calculate”.",
    "Başarılan kredi": "Credits earned",
    "AGNO": "GPA",
    "ÖSYS puanınızı girin; her İTÜ programı için yönergedeki değerlendirme puanınızı geçmiş yılların tabanıyla karşılaştırır.":
        "Enter your entrance score; for each ITU program it compares your evaluation score with past years' cut-offs.",
    "Kendi programınız listede yok:": "Your own program isn't listed:",
    "Başvuru şartlarından en az biri şu an sağlanmıyor. Aşağıdaki şans, şartlar başvuruya kadar sağlanırsa geçerli.":
        "At least one application requirement isn't met right now. The chances below hold if you meet them by the application date.",
    "Başvuru": "Application",
    "sağlanıyor": "met",
    "sağlanmıyor": "not met",
    "Duruma göre süz": "Filter by status",
    "Hepsi": "All",
    "güçlü": "strong",
    "olası": "possible",
    "boş kaldı": "unfilled",
    "Puanınız": "Your score",
    "taban": "cut-off",
    "Geçmiş sonuç yok": "No past results",
    "veri yok": "no data",
    "hesaplanamaz": "can't calculate",
    "başvurulamaz": "not allowed",
    "Geçmiş yılların hepsinde bu puan yeterdi.": "This score would have been enough in every past year.",
    "Bazı yıllarda yeterdi, bazılarında yetmezdi.": "It would have been enough in some years but not others.",
    "Kontenjan açıldı ama kimse yerleşmedi; şartları sağlayan başvuru yeterli olabilir.":
        "Places were offered but nobody was admitted; an eligible application may be enough.",
    "Geçmiş yılların hiçbirinde bu puan yetmezdi.": "This score would not have been enough in any past year.",
    "Geçmiş yıllarda bu yarıyıl için kontenjan açılmadı ya da sonuç bulunamadı.":
        "No places were offered for this semester in past years, or no result was found.",
    "Bu programın puan türünde puanınız ya da sınav yılınızın taban puanı yok.":
        "Your score in this program's score type, or its cut-off for your exam year, is missing.",
    "Geçmiş taban (asil son kişi)": "Past cut-off (last admitted)",
    "Gereken AGNO": "GPA needed",
    "4.00 de yetmez": "even 4.00 isn't enough",
    "kontenjan yok": "no places",
    "Anadalda alınan bütün dersler başarılmış olmalı.": "Every course taken in your major must be passed.",
    "1. ve 2. yarıyıl planındaki bütün dersler alınmış ve başarılmış olmalı.":
        "Every course in the 1st and 2nd semester plan must be taken and passed.",
    "ÖSYS puanınız, hedef programın yurt içi eşdeğerlerinin en düşük taban puanından az olmamalı (ÖİDB başvuru duyurusundaki liste).":
        "Your entrance score must not be below the lowest cut-off of equivalent programs at other universities in the country (list in the registrar's announcement).",
    "%30 İngilizce programdan %100 İngilizce programa 5. yarıyılda geçilemez (8/1-l).":
        "A 30% English program student can't move to a 100% English program in semester 5 (8/1-l).",
})
KALIPLAR[:0] = [
    (r"^Başarılan kredi ([\d.]+): başvuru 30–59\.99 \(3\. yarıyıl\) ya da 60–94\.99 \(5\. yarıyıl\) aralığında olmalı\.$",
     "Credits earned $1: an application needs 30–59.99 (semester 3) or 60–94.99 (semester 5)."),
    (r"^Başarılan kredi ([\d.]+) → (\d)\. yarıyıla başvuru \(([\d.]+)–([\d.]+)\)\.$",
     "Credits earned $1 → application for semester $2 ($3–$4)."),
    (r"^md\. (\d+/\d+-[a-zçğışöü]+)$", "art. $1"),
    (r"^AGNO bilinmiyor; en az ([\d.]+) gerekir\.$", "GPA unknown; at least $1 is needed."),
    (r"^AGNO ([\d.]+) / en az ([\d.]+)\.$", "GPA $1 / at least $2."),
    (r"^Anadalda alınan bütün dersler başarılmış olmalı; başarısız: (.+)$",
     "Every course taken in your major must be passed; failed: $1"),
    (r"^(.+) puanı girilmediği için o puan türündeki programlar hesaplanamadı\.$",
     "No $1 score entered, so programs with that score type weren't calculated."),
    (r"^(SAY|EA) tabanı (\d{4}|\?):$", "$1 cut-off $2:"),
    (r"^(\d+(?:/\d+)?) kişi$", "$1 admitted"),
    (r"^(\d+) kontenjan, yerleşen yok$", "$1 places, nobody admitted"),
    (r"^Değerlendirme puanı = 0\.40 × \(ÖSYS puanınız / hedef programın sınav yılınızdaki taban puanı\) \+ 0\.60 × \(AGNO'nuzun YÖK tablosuna göre yüzlük karşılığı / 100\), md\. 30/4 ve 30/6-c\. “Gereken AGNO” son yılın tabanına ulaşmak için; taban, o yıl asil yerleşen son kişinin puanı\. Geçmiş taban her yıl başvuranlara göre değişir; bu bir tahmindir\. Kaynak: (.+); sonuçlar (.+) \(ÖİDB\)\. Kontenjanlar her yıl ÖİDB duyurusunda ilan edilir\.$",
     "Evaluation score = 0.40 × (your entrance score / the target program's cut-off in your exam year) + 0.60 × (your GPA on the national 100-point table / 100), art. 30/4 and 30/6-c. “GPA needed” reaches the latest year's cut-off; the cut-off is the score of the last student admitted that year. Cut-offs change every year with the applicants; this is an estimate. Source: ITU directive on undergraduate transfers, double major and minor (Senate 07.08.2025/888, amended 09.07.2026/916); results $2 (registrar). Places are announced by the registrar every year."),
]

# ---- Faz 165: takvim dosyasında akademik takvim günleri
TAM.update({
    "İTÜ akademik takviminden. Değişiklikler için akademik takvim esastır.":
        "From the ITU academic calendar. The academic calendar is authoritative for changes.",    "Bahar kaydı herkese yeniden açık": "Spring registration reopens for everyone",
    "Bahar ekle-bırak": "Spring add/drop",
    "Bahar dersten çekilme (transkriptte T)": "Spring course withdrawal (T on the transcript)",
})
for _tr, _en in (("Güz", "Fall"), ("Bahar", "Spring"), ("Yaz", "Summer")):
    TAM.update({
        f"{_tr} dönemi: derslerin ilk günü": f"{_en} term: first day of classes",
        f"{_tr} dönemi: son ders günü": f"{_en} term: last day of classes",
        f"{_tr} dönemi: final sınavları": f"{_en} term: final exams",
    })
KALIPLAR[:0] = [
    (r"^(Ara tatil|Bahar tatili|Cumhuriyet Bayramı|Ulusal Egemenlik ve Çocuk Bayramı) \(ders yok\)$",
     "$1 (no classes)"),
]


# ---- Faz 196: OBS ders katalog formu
TAM.update({
    "Ders içeriği": "Course content",
    "tanım ve kaynaklar": "description and references",
    "Ders kitabı": "Textbook",
    "Diğer kaynaklar": "Other references",
    "Ödevler ve projeler": "Homework and projects",
    "OBS'deki formu aç": "Open the form on OBS",
    "haftalık konular, tanım ve kaynaklar · yeni sekmede açılır":
        "weekly topics, description and references · opens in a new tab",
    "OBS Ders Katalog Formu": "OBS course catalog form",
    "Kaynak: OBS Ders Katalog Formu. Değerlendirme ağırlıkları bu formda yer almamaktadır.":
        "Source: OBS course catalog form. It does not list assessment weights.",
    "Bu dersin OBS katalog formu boş.": "This course's OBS catalog form is empty.",
    "Bu dersin içeriği henüz alınmamıştır.": "This course's content has not been fetched yet.",
    "Konuları OBS'den doldur": "Fill topics from OBS",
    "Boş konu alanlarına OBS ders katalog formundaki haftalık konular yazılır":
        "Empty topic fields get the weekly topics from the OBS course catalog form",
    "OBS ders planındaki konu": "Topic from the OBS course plan",
})
KALIPLAR[:0] = [
    (r"^(\d+) haftalık konu$", "$1 weekly topics"),
    (r"^(\d+) haftanın konusu OBS ders planından yazıldı\.$",
     "Filled the topic of $1 weeks from the OBS course plan."),
]


# ---- Faz 166: akademik durum (gözetim listesi)
TAM.update({
    "Gözetim listesindesiniz": "You are on the academic watch list",
    "Akademik durum: normal": "Academic standing: normal",
    "Daha önce kalınan, şartlı geçilen ve önşartı sağlanan dersler yarıyıl gözetmeksizin alınabilir.":
        "Courses you failed, passed conditionally or whose prerequisites you meet can be taken regardless of semester.",
    "Eşiğe yakınsınız; bu dönemin notları durumu değiştirebilir.":
        "You are close to the threshold; this term's grades can change your standing.",
    "İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 21": "ITU Undergraduate Education Regulation, Article 21",
    "İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 21/2": "ITU Undergraduate Education Regulation, Article 21/2",
    "Gözetim listesine girildi": "Placed on the watch list",
    "Gözetim listesinden çıkıldı": "Off the watch list",
})
KALIPLAR[:0] = [
    (r"^(\d)\. sınıf için gözetim eşiği ([\d.]+); tahmini GNO ([\d.]+)\.$",
     "Watch list threshold for year $1: $2; estimated GPA $3."),
    (r"^Dönem kredi yükü en çok (\d+) kredidir\.$", "Term credit load is at most $1 credits."),
    (r"^GNO ([\d.]+) üstüne çıkınca normal statüye dönülür\.$",
     "Raising your GPA above $1 returns you to normal standing."),
    (r"^Eşiğin ([\d.]+) üstündesiniz\.$", "You are $1 above the threshold."),
    (r"^(\d)\. sınıfta eşik ([\d.]+); mevcut GNO bunun altındadır\.$",
     "In year $1 the threshold is $2; your current GPA is below it."),
    (r"^Sınıf, beyan edilen (\d+)\. yarıyıldan çıkarılmıştır\. GNO transkriptten hesaplanan tahmindir\.$",
     "Year is derived from the declared semester $1. GPA is an estimate from the transcript."),
    (r"^(\d+) açık şube · dönem yükü sınırı (\d+(?:\.\d+)?) kredi \(gözetim listesi\) · "
     r"(\d+)\. dönem \(beyan\)$",
     "$1 open sections · term load limit $2 credits (watch list) · semester $3 (declared)"),
    (r"^gözetim listesi → en fazla (\d+) kredi \(MADDE 21/2\)$",
     "watch list → at most $1 credits (Article 21/2)"),
]


# ---- Faz 197: yaz okulu planlayıcı (İTÜ Yaz Öğretimi Yönetmeliği, RG 14.06.2025/32926)
TAM.update({
    "Yaz okulu planlayıcı": "Summer school planner",
    "Yaz okulunda alacağınız dersleri yönetmeliğe göre denetleyin":
        "Check the courses you plan for summer school against the regulation",
    "Yol haritası olmadan aday ders çıkarılamamaktadır. Önce başarılan dersleri girin.":
        "Without a roadmap there are no candidate courses. Enter your passed courses first.",
    "Seçtikleriniz İTÜ Yaz Öğretimi Yönetmeliği'ne göre denetlenir. Plan yalnız bu cihazda saklanır.":
        "Your picks are checked against the ITU Summer School Regulation. The plan stays on this device.",
    "Aday ders bulunmamaktadır.": "No candidate courses.",
    "yazın alınamaz (md. 7/2)": "not allowed in summer (art. 7/2)",
    "yaz kaydı yok": "no summer record",
    "önşart bahara bağlı": "prerequisite depends on spring",
    "Önşartı bahar notlarına bağlı": "Its prerequisite depends on your spring grades",
    "Geçmiş OBS not dağılımı": "Past OBS grade distribution",
    "Başka üniversite": "Other university",
    "Üniversite": "University",
    "Ders kodu": "Course code",
    "Tür": "Type",
    "Yurt içi": "In Turkey",
    "YÖK araştırma üniversitesi (4. sınıf)": "YÖK research university (4th year)",
    "Yurt dışı": "Abroad",
    "Programın taban puanı benimkine eşit ya da yüksek": "That program's base score is equal to or higher than mine",
    "Daha önce başka üniversiteden aldığım kredi": "Credits I already took at other universities",
    "Denetim": "Check",
    "Ders seçilmemiştir.": "No course selected.",
    "Bu yaz (md. 7/3)": "This summer (art. 7/3)",
    "Başka üniversiteden, öğrenim boyunca (md. 7/4)": "From other universities, whole study (art. 7/4)",
    "uygun değil": "not allowed",
    "kontrol edin": "check",
    "bilgi": "info",
    "Seçilen dersler yönetmeliğin denetlenen maddelerine uymaktadır.":
        "The selected courses meet the checked articles of the regulation.",
    "Başka üniversite için dilekçe taslağı": "Petition draft for another university",
    "Metni kopyala": "Copy text",
    "Dilekçe kopyalandı.": "Petition copied.",
    "Kaynak: İTÜ Yaz Öğretimi Yönetmeliği (RG 14.06.2025/32926). Dersin yaz okulunda açılıp açılmayacağını, ücretini ve kontenjanını Öğrenci İşleri ilan eder.":
        "Source: ITU Summer School Regulation (Official Gazette 14.06.2025/32926). Student Affairs announces whether a course opens in summer, its fee and its quota.",
    # yaz_okulu.denetle bulguları
    "Bitirme çalışması ve tasarım projesi dersleri yaz öğretiminde alınamaz.":
        "Graduation and design project courses can't be taken in summer school.",
    "Önşartı yaza kadar sağlanmıyor; yaz öğretiminde yalnız önşartı sağlanan dersler alınabilir.":
        "Its prerequisite isn't met by summer; only courses whose prerequisites are met can be taken.",
    "Önşartın yaza kadar sağlanacağı kesin değil (bahar notlarına bağlı).":
        "It isn't certain the prerequisite will be met by summer (depends on spring grades).",
    "Dersi alacağınız üniversiteyi yazın.": "Enter the university where you'll take the course.",
    "Ders İTÜ'de İngilizce; başka dilde alınamaz.": "The course is in English at ITU; it can't be taken in another language.",
    "Yurt dışı: kurum İTÜ ile anlaşmalı ya da QS sıralamasında İTÜ'ye eşit veya üstün olmalı.":
        "Abroad: the institution must have an agreement with ITU or rank equal to or above ITU in QS.",
    "Araştırma üniversitesi istisnası yalnız dördüncü sınıf öğrencileri içindir; sınıfınızı kontrol edin.":
        "The research university exception is only for fourth-year students; check your year.",
    "Araştırma üniversitesi istisnası: ders o yaz İTÜ'de açılmıyorsa geçerlidir.":
        "Research university exception: applies only if the course isn't opened at ITU that summer.",
    "Programın YKS taban puanı (İTÜ'ye yerleştiğiniz yıl) İTÜ'deki programınızınkinden düşük.":
        "That program's YKS base score (in your ITU placement year) is lower than your ITU program's.",
    "Programın YKS taban puanı (İTÜ'ye yerleştiğiniz yıl) İTÜ'deki programınızınkine eşit ya da yüksek olmalı; kontrol edin.":
        "That program's YKS base score (in your ITU placement year) must be equal to or higher than your ITU program's; check it.",
    "İçerik eşdeğer olmalı; bölüm kurulu görüşü ve yönetim kurulu kararı gerekir.":
        "Content must be equivalent; it needs the department board's opinion and a board of directors decision.",
    "Geçmiş not dağılımında yaz okulu kaydı yok; açılacağı kesin değil.":
        "No summer record in past grade distributions; it may not open.",
    "Başka üniversitede alınan derste İTÜ karşılığı CC'nin altındaki notlar kabul edilmez.":
        "For courses taken elsewhere, grades whose ITU equivalent is below CC aren't accepted.",
})
KALIPLAR[:0] = [
    (r"^Yol haritanızda sıradaki dönemlere yerleşen (\d+) ders listelenmiştir\.$",
     "$1 courses placed in your next terms on the roadmap are listed."),
    (r"^md\. (\d+/\d+)$", "art. $1"),
    (r"^(\d+(?:\.\d+)?) / (\d+) kr$", "$1 / $2 cr"),
    (r"^(\d+(?:\.\d+)?) kr$", "$1 cr"),
    (r"^yazın açılmış: (.+)$", "offered in summer: $1"),
    (r"^(\S+ \S+) nerede$", "$1: where"),
    (r"^Toplam (\d+(?:\.\d+)?) kredi; bir yaz döneminde İTÜ içi ve dışından en çok 12 kredi alınabilir\.$",
     "$1 credits in total; at most 12 credits can be taken in one summer, at ITU and elsewhere."),
    (r"^Başka üniversiteden toplam (\d+(?:\.\d+)?) kredi olur; öğrenim boyunca en çok 9 kredi alınabilir\.$",
     "That makes $1 credits from other universities; at most 9 are allowed over your whole study."),
    (r"^Diğer dersin kredisi \((\d+(?:\.\d+)?)\) İTÜ'deki kredisinden \((\d+(?:\.\d+)?)\) az; eşit ya da fazla olmalı\.$",
     "The other course's credits ($1) are less than at ITU ($2); they must be equal or more."),
    (r"^Diğer dersin kredisini yazın; İTÜ'deki kredisine \((\d+(?:\.\d+)?)\) eşit ya da fazla olmalı\.$",
     "Enter the other course's credits; they must be equal to or more than at ITU ($1)."),
]


# ---- Faz 167: denklik önerileri (gerekçeler) ve çok kaynaklı denklik
TAM.update({
    "notun": "your grade",
    "aynı ders adı": "same course name",
    "aynı ders numarası": "same course number",
    "ders + laboratuvar": "course + laboratory",
    "AKTS bilinmiyor": "ECTS unknown",
    "kredi bilinmiyor": "credits unknown",
    "dil eki farklı (biri İngilizce)": "different language suffix (one is English)",
    "“+” ile birleşen dersler BİRLİKTE denk sayılır: ikisinin toplamı hedef dersin kredisini tutuyor (ör. ders + laboratuvarı).":
        "Courses joined with “+” count TOGETHER: their combined credits match the target course (e.g. a course and its lab).",
})
KALIPLAR[:0] = [
    (r"^aynı kredi \((.+)\)$", "same credits ($1)"),
    (r"^aynı AKTS \((.+)\)$", "same ECTS ($1)"),
    (r"^kredi farklı: (.+) ≠ (.+)$", "different credits: $1 ≠ $2"),
    (r"^AKTS farklı: (.+) ≠ (.+)$", "different ECTS: $1 ≠ $2"),
    (r"^toplam kredi (.+) \+ (.+) = (.+)$", "total credits $1 + $2 = $3"),
    (r"^toplam AKTS (.+) \+ (.+) = (.+)$", "total ECTS $1 + $2 = $3"),
]


# ---- Faz 213: harita ve yol tarifi bağlantıları
TAM.update({
    "Haritada aç": "Open map",
    "Yol tarifi": "Directions",
    "Gerçek süre harita servisinden, yeni sekmede": "Actual time from the map service, in a new tab",
    "Derslik haritada, yol tarifiyle": "Classrooms on the map, with directions",
    "Ders penceresinde ve sıradaki ders satırında Haritada aç bağlantısı var. Sıkışık bina ve yerleşke geçişlerinde Yol tarifi gerçek süreyi gösteriyor.":
        "The course window and the next-class line have an Open map link. Tight building and campus transfers have Directions with the actual travel time.",
})
KALIPLAR[:0] = [
    (r"^(.+) haritada \(yeni sekmede\)$", "$1 on the map (new tab)"),
]


# ---- Faz 162 / 171: ek arayüz ve takvim dizgeleri (Playwright İngilizce kapsamı)
TAM.update({
    "Geçmişte alınan bir dersi tekrar simülasyonuna ekle":
        "Add a previously taken course to retake simulation",
    ". Duvar kâğıdı biçimi (9:19.5) kilit ekranı saati için üstte boşluk bırakır.":
        ". Wallpaper format (9:19.5) leaves space at the top for the lock-screen clock.",
    "Bologna 1 AKTS ≈ 25 saat / 14 hafta hesabından tahmindir":
        "Estimated from Bologna 1 ECTS ≈ 25 hours / 14 weeks",
    "Haftalık toplam yük 55 saati aşmaktadır; dönem yoğun geçebilir.":
        "Total weekly load exceeds 55 hours; the semester may be intense.",
    ": vize, ödev, proje, lab ve quiz tarihlerinizi GG/AA/YYYY biçiminde aylık takvimde takip edin, finaller ve akademik takvimle birlikte":
        ": track your midterms, homework, projects, labs, and quizzes in DD/MM/YYYY format on a monthly calendar, and export them together with finals and the academic calendar to an",
    "dosyasına aktarın.": "file.",
    "Vize, ödev, proje, lab ve quiz tarihlerinizi":
        "Add your midterm, homework, project, lab, and quiz dates in",
    "biçiminde ekleyin; OBS final sınavları ve İTÜ akademik takvimi aynı takvimde birleşir. Veriler yalnız bu cihazda saklanır.":
        "format; OBS final exams and the ITU academic calendar are combined on the same calendar. Data stays on this device only.",
    "Önceki ay": "Previous month",
    "Sonraki ay": "Next month",
    "Aylık vize ve teslim takvimi": "Monthly midterm & deadline calendar",
    "Tür": "Type",
    "Başlık": "Title",
    "Örn. 1. Vize, Ödev 2, Lab Raporu": "e.g. Midterm 1, Homework 2, Lab Report",
    "Örn. 14:30": "e.g. 14:30",
    "Örn. MED A11": "e.g. MED A11",
    "Örn. 20": "e.g. 20",
    "Konu kapsamı, teslim bağlantısı vb.": "Topics, submission link, etc.",
    "Derse göre süz": "Filter by course",
    "Güz: ilk ders": "Fall: first day",
    "Güz: son ders": "Fall: last day",
    "Bahar: ilk ders": "Spring: first day",
    "Bahar: son ders": "Spring: last day",
    "Yaz: ilk ders": "Summer: first day",
    "Yaz: son ders": "Summer: last day",
    "Ara tatil": "Mid-term break",
    "Bahar tatili": "Spring break",
    "Cumhuriyet Bayramı": "Republic Day",
    "Ulusal Egemenlik ve Çocuk Bayramı": "National Sovereignty & Children's Day",
    "Örn. MAT 103E, 21456, hoca adı, yol haritası, duvar kâğıdı…":
        "e.g. MAT 103E, 21456, instructor, roadmap, wallpaper…",
    "Arama sonuçları": "Search results",
    "Eşleşen ders, CRN, hoca veya bölüm bulunamadı.":
        "No matching course, CRN, instructor, or section found.",
})
KALIPLAR[:0] = [
    (r"^ders seçiniz \(AA altı (\d+) ders\)$", "select course ($1 courses below AA)"),
    (r"^≈ (\d+(?:\.\d+)?) sa/hf$", "≈ $1 h/wk"),
    (r"^≈ (\d+(?:\.\d+)?) sa$", "≈ $1 h"),
    (r"^(\d+(?:\.\d+)?) sa$", "$1 h"),
    (r"^Haftalık efor: (\d+(?:\.\d+)?) saat ders, yaklaşık (\d+(?:\.\d+)?) saat bireysel çalışma, (\d+(?:\.\d+)?) saat meşgul$",
     "Weekly effort: $1 h classes, approx. $2 h self-study, $3 h busy"),
    (r"^(\d+) yaklaşan$", "$1 upcoming"),
    (r"^(\d+) tamamlandı$", "$1 completed"),
    (r"^(\d+) final$", "$1 finals"),
    (r"^(\d+) kayıt$", "$1 entries"),
    (r"^(\d\d/\d\d/\d{4}), (\d+) etkinlik$", "$1, $2 events"),
    (r"^(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık) (\d{4})$", "$1 $2"),
    (r"^Ek sınav: (.+)$", "Make-up exam: $1"),
]


# ---- Faz 172: hoca tercihi/süzgeci, dönem içi puan & final hedefi, tam yedek,
#      sıkı/rahat ızgara görünümü ve veri yaşı ("dün" / "N gün önce") kalıpları
TAM.update({
    "Pencereyi kapat": "Close dialog",
    "Duvar kâğıdı": "Wallpaper",
    # Izgara yoğunluğu (#12)
    "Izgara:": "Grid:",
    "Izgara görünümü": "Grid density",
    "Rahat": "Comfortable",
    "Sıkı": "Compact",
    # Öğretim üyesi tercihi & süzgeci (#2)
    "Hoca": "Instructor",
    "Öğretim üyesine göre süz": "Filter by instructor",
    "Tüm hocalar": "All instructors",
    "Tercih edilen hocalar": "Preferred instructors",
    "Kaçınılanları gizle": "Hide avoided",
    "tercih edilen hoca": "preferred instructor",
    "kaçınılan hoca": "avoided instructor",
    "Tercih edilen öğretim üyesi": "Preferred instructor",
    "Tercih edilmeyen öğretim üyesi": "Avoided instructor",
    "Tercih et": "Prefer",
    "Kaçın": "Avoid",
    "Tek tıkla listeye ekleyin": "Click to add to list",
    "Öğretim üyesi ara…": "Search instructors…",
    "Öğretim üyesi listesinde ara": "Search instructor list",
    "Eşleşen öğretim üyesi bulunamadı.": "No matching instructor found.",
    "Hoca tercihi kaldırıldı": "Instructor preference removed",
    "Tercih edilen hocalara eklendi": "Added to preferred instructors",
    "Kaçınılan hocalara eklendi": "Added to avoided instructors",
    "Öğretim üyesi tercihleri": "Instructor preferences",
    # Dönem içi puan & final hedefi (#3)
    "Dönem içi puan": "In-semester score",
    "Dönem içi puan ve final hedefi": "In-semester score & final target",
    "vize, ödev ve lab puanlarınızı giriniz; finalden kaç gerektiğini anında görünüz":
        "enter your midterm, homework, and lab scores; see instantly what you need on the final",
    "Puan hesaplanacak ders": "Course to calculate score for",
    "Final barajı": "Final threshold",
    "Final barajı puanı": "Final exam minimum score",
    "Özel hedef puan": "Custom target score",
    "Özel hedef toplam puan": "Custom target total score",
    "Hazır dağılım:": "Presets:",
    "1 Vize + Final (40/60)": "1 Midterm + Final (40/60)",
    "2 Vize + Final (25/25/50)": "2 Midterms + Final (25/25/50)",
    "Vize + Ödev + Final (30/20/50)": "Midterm + Homework + Final (30/20/50)",
    "Vize + Lab + Ödev + Final (25/15/20/40)": "Midterm + Lab + Homework + Final (25/15/20/40)",
    "Bileşen": "Component",
    "Ağırlık (%)": "Weight (%)",
    "Puan (0–100)": "Score (0–100)",
    "Final": "Final",
    "Bileşen adı": "Component name",
    "Ağırlık yüzdesi": "Weight percentage",
    "Alınan puan": "Earned score",
    "bekleniyor": "pending",
    "Final sınavı": "Final exam",
    "Bileşeni kaldır": "Remove component",
    "+ Bileşen ekle": "+ Add component",
    "Puanları temizle": "Clear scores",
    "Toplam ağırlık:": "Total weight:",
    "— %100 olmalıdır": "— must equal 100%",
    "Notlandırılan:": "Graded:",
    "· Kalan:": "· Remaining:",
    "Kazanılan puan:": "Earned points:",
    "Girilen ortalaması:": "Graded average:",
    "Tahmini harf (referans):": "Estimated letter (reference):",
    "Özel hedef": "Custom target",
    "Garanti ✓": "Guaranteed ✓",
    "puan eşiği aşıldı": "score threshold reached",
    "Baraj altı": "Below threshold",
    "İmkânsız": "Impossible",
    "Harf eşikleri referans amaçlıdır; İTÜ'de bağıl değerlendirme nedeniyle sınıf ortalamasına göre değişebilir.":
        "Letter cutoffs are for reference only; under ITU's relative grading system they vary with the class average.",
    "Takvimdeki ağırlıklar aktarıldı": "Calendar weights imported",
    "Vize 1": "Midterm 1",
    "Vize 2": "Midterm 2",
    "Ödev / Proje": "Homework / Project",
    "Quiz / Ödev": "Quiz / Homework",
    "Etkinlik": "Event",
    # Tam yedek (#4) & statik site / çevrimdışı metinleri
    "Verileriniz yalnızca bu tarayıcıda saklanır.":
        "Your data is stored only in this browser.",
    "Bölüm bilginiz,": "Your program details,",
    "kaybolur": "lost",
    "Notlarınız yalnızca bu tarayıcıda saklanır; tarayıcı verileri silindiğinde kaybolur. Yedek almanız önerilir (Ayar).":
        "Your grades are stored only in this browser and will be lost if browser data is cleared. Backing up is recommended (Settings).",
    "Katalog siteyle birlikte yayımlanır ve dönem başında güncellenir.":
        "The catalog is published with the site and updated at the start of each term.",
    "Site dönem başında güncellenir; güncel kontenjan bilgisi":
        "The site is updated at the start of each term; live quota figures are on the",
    "sayfasındadır.": "page.",
    "Girilen bilgiler hiçbir sunucuya gönderilmez; veriler tarayıcıda saklanır.":
        "Nothing you enter is sent to any server; data is stored in this browser.",
    "Ders ve şube verileri": "Course and section data comes from the",
    "açık veri projesinden, ders planları": "open data project, and curricula from",
    "'den alınmaktadır.": ".",
    "Başka bir tarayıcıda çalışılmışsa:": "Worked in another browser before?",
    "yedekten devam et…": "restore from backup…",
    "CRN'leri OBS'de doğrulayınız": "Verify the CRNs in OBS",
    "✓ Tarayıcı bu siteye": "✓ The browser granted this site",
    "kalıcı depolama": "persistent storage",
    "izni vermiştir; veriler yer açmak için silinmez.":
        "permission; data will not be evicted to free space.",
    "⚠️ Tarayıcı yer açmak için bu sitenin verilerini":
        "⚠️ The browser may clear this site's data to free space:",
    "silebilir": "eviction allowed",
    "Kalıcı depolama iste": "Request persistent storage",
    "Bu tarayıcı kalıcı depolamayı desteklemiyor; yedek almanız önerilir.":
        "This browser does not support persistent storage; downloading a backup is recommended.",
    "tarayıcı isteği kabul etmedi; yedek indirmeniz önerilir":
        "the browser declined the request; downloading a backup is recommended",
    "Cihazlar arası aktarım (devam, takvim ve puanlar).":
        "Cross-device transfer (attendance, calendar & scores).",
    "Program ve transkript verileri bilgisayarınızda saklanır; devam takibi, vize/ödev takvimi, "
    "dönem içi puanlar ve görünüm tercihleri ise bu tarayıcıda tutulur. Tek dosyayla yedekleyip "
    "başka bir cihaza aktarabilirsiniz.":
        "Program and transcript data stay on your computer; attendance, exam/homework calendar, "
        "in-semester scores, and display preferences are stored in this browser. Export a single "
        "file to move them to another device.",
    "Tarayıcı yedeğini indir": "Download browser backup",
    "Tam yedek indir": "Download full backup",
    "Tam yedek indir / yükle": "Download / restore full backup",
    "Yedekten yükle…": "Restore from backup…",
    "Bu yedek, tarayıcıdaki devam, takvim ve puan kayıtlarının yerine geçecektir.":
        "This backup will replace your browser attendance, calendar, and score records.",
    "dersiniz, kilitleriniz, kaydedilen program, devam takibiniz, vize/ödev takviminiz ve dönem içi "
    "puanlarınız bu tarayıcının deposunda tutulur; hiçbir sunucuya gönderilmez. Tarayıcı verileri "
    "silindiğinde, başka bir cihaza geçildiğinde veya tarayıcı yer açmak için temizlik yaptığında "
    "bu veriler":
        "courses, locks, saved timetable, attendance tracker, exam/homework calendar, and in-semester "
        "scores are stored in this browser's storage; nothing is sent to a server. If browser data is cleared, "
        "you switch devices, or the browser frees space, this data will be",
    "Bölüm bilginiz, dersleriniz, kilitleriniz, kaydedilen program, devam takibiniz, vize/ödev "
    "takviminiz ve dönem içi puanlarınız bu tarayıcının deposunda tutulur; hiçbir sunucuya "
    "gönderilmez. Tarayıcı verileri silindiğinde, başka bir cihaza geçildiğinde veya tarayıcı "
    "yer açmak için temizlik yaptığında bu veriler":
        "Your program details, courses, locks, saved timetable, attendance tracker, exam/homework "
        "calendar, and in-semester scores are stored in this browser's storage; nothing is sent to "
        "a server. If browser data is cleared, you switch devices, or the browser frees space, this data will be",
    "· görünüm tercihleri.": "· display preferences.",
    "devam kaydı": "attendance records",
    "takvim öğesi": "calendar items",
    "puan tablosu": "score tables",
    # ★ Faz 169 — değişim (Erasmus) dönemi öğrenim anlaşması.
    "Değişim dönemi (Erasmus) öğrenim anlaşması": "Exchange term (Erasmus) learning agreement",
    "Karşı üniversitede alacağınız dersleri ve İTÜ planında neyin yerine sayılacağını girin; "
    "yol haritası eşlenen dersi o dönemde tanınmış sayar. Tanıma kararını bölümünüzün "
    "değişim/intibak komisyonu verir.":
        "Enter the courses you will take at the host university and what each replaces in your "
        "İTÜ plan; the roadmap counts the matched course as recognised in that term. Your "
        "department's exchange/recognition committee makes the final decision.",
    "Karşı üniversitedeki ders": "Course at the host university",
    "İTÜ karşılığı": "İTÜ equivalent",
    "Durum": "Status",
    "İşlem": "Action",
    "plana işlendi": "counted in the plan",
    "dönem boş olarak kaydedilmedi": "term not saved as empty",
    "karşılığı kalan derslerde yok (geçilmiş ya da planda değil)":
        "equivalent is not among the remaining courses (already passed or not in the plan)",
    "sil": "delete",
    "Toplam": "Total",
    "AKTS.": "ECTS.",
    "Bu dönem için ders eklenmemiştir.": "No courses have been added for this term.",
    "Önce senaryodan bir dönemi boş bırakıp kaydedin.":
        "First leave a term empty in the scenario and save it.",
    "Kayıtlı boş dönem dışında kalanlar": "Outside the saved empty terms",
    "Ders adı, 0 ile 30 arasında AKTS ve İTÜ karşılığı gerekir.":
        "A course name, ECTS between 0 and 30 and an İTÜ equivalent are required.",
    "Öğrenim anlaşması kaydedildi; harita yeniden kuruldu":
        "Learning agreement saved; the roadmap was rebuilt",
    "Değişim dönemi: aşağıdaki dersler öğrenim anlaşmasından tanınacak sayılmıştır.":
        "Exchange term: the courses below are counted as recognised through the learning agreement.",
    "değişim ders listesi geçersiz": "invalid exchange course list",
    "değişim dersi geçersiz": "invalid exchange course",
    "değişim dersi geçersiz: dönem, AKTS (0–30), karşılığı ve ders adı gerekir":
        "invalid exchange course: term, ECTS (0–30), equivalent and course name are required",
    # ★ Faz 173 — plan etiketleri/notları (#11), toplu takvim içe aktarma (#9), sadeleştirme
    "Etiket / not": "Tag / note",
    "Plan etiketi ve notu": "Plan tag & note",
    "Kayıtlı programlarınızı ve alternatiflerinizi ayırt etmek için hızlı etiketler seçebilir "
    "veya kısa bir not ekleyebilirsiniz.":
        "Pick quick tags or add a short note to distinguish your saved plan and alternatives.",
    "Hızlı etiketler": "Quick tags",
    "Cuma boş": "Fridays off",
    "Sabah yok": "No early mornings",
    "Güvenli kontenjan": "Safe capacity",
    "Hafif yük": "Light workload",
    "Kısa not (isteğe bağlı)": "Short note (optional)",
    "Örn. BLG 223E dolarsa bu programa geç": "e.g. Switch to this plan if BLG 223E fills up",
    "Örn. Cuma boş, güvenli kontenjan": "e.g. Fridays off, safe capacity",
    "Etiketler (isteğe bağlı)": "Tags (optional)",
    "Plan etiketi kaydedildi": "Plan tag saved",
    "Plan etiketi temizlendi": "Plan tag cleared",
    "Etiket ve not": "Tags & note",
    "Toplu içe aktar": "Bulk import",
    "Toplu içe aktarma": "Bulk import",
    "Toplu vize / ödev içe aktar": "Bulk import midterms / homework",
    "Her satıra bir kayıt yapıştırın veya CSV / TXT dosyası seçin. Biçim:":
        "Paste one entry per line or choose a CSV / TXT file. Format:",
    "Ders, Başlık, GG/AA/YYYY, [Ağırlık%], [SS:DD], [Tür], [Yer]":
        "Course, Title, DD/MM/YYYY, [Weight%], [HH:MM], [Type], [Room]",
    ". Virgül, noktalı virgül veya sekme ile ayrılmış tablolar doğrudan okunur.":
        ". Comma-, semicolon-, or tab-separated tables are parsed directly.",
    "CSV / TXT dosyası seç": "Choose CSV / TXT file",
    "Örnek doldur": "Fill example",
    "Toplu vize ve ödev satırları": "Bulk midterm and homework lines",
    "Ağırlıkları dönem içi puan hesaplayıcıya da aktar":
        "Also sync weights to the in-semester score calculator",
    "Tüm kayıtlar zaten takvimde": "All entries are already on the calendar",
    "En az başlık ve tarih (GG/AA/YYYY) gereklidir":
        "At least a title and date (DD/MM/YYYY) are required",
    "Tarih GG/AA/YYYY biçiminde okunamadı": "Date could not be parsed as DD/MM/YYYY",
    "Başlık boş bırakılamaz": "Title cannot be empty",
    "Geçersiz tarih": "Invalid date",
    # ★ Faz 174 — bilgi (i) düğmeleri ve daha sade arayüz
    "Açıklamayı göster": "Show info",
    "Devam kuralları ve açıklama": "Attendance rules & info",
    "Kullanım ipuçları": "Usage tips",
    "Bir derse tıklayarak şube değiştirebilir, başka dersle takas edebilir veya programdan çıkarabilirsiniz. "
    "Boş bir saat hücresine tıklayarak o saate uyan dersleri görebilirsiniz.":
        "Click a course to switch sections, swap it with another course, or remove it. "
        "Click an empty time slot to see courses that fit there.",
    "Renk, dersin ait olduğu programı; ton ise dersi ayırt eder. Dersin tam adı üzerine gelindiğinde görüntülenir.":
        "Color indicates the program; shade distinguishes individual courses. Hover a course to see its full title.",
    "Puanlama ve kısayollar": "Scoring & keyboard shortcuts",
    "Klavye kısayolları:": "Keyboard shortcuts:",
    "gez ·": "navigate ·",
    "ekle ·": "add ·",
    "ara.": "search.",
    "GNO açıklaması": "GPA info",
    "Transkriptten hesaplanmıştır;": "Calculated from your transcript;",
    "OBS'deki resmî GNO değildir": "not your official OBS GPA",
    ". Kesin değer için OBS'ye başvurunuz.": ". Check OBS for the official value.",
    "Hesaplama açıklaması": "Calculation info",
    "Not senaryosu açıklaması": "Grade scenario info",
    "Programdaki dersler için beklenen notları seçiniz; sonuç anında hesaplanır, hiçbir kayda yazılmaz.":
        "Pick expected grades for your scheduled courses; results update instantly and are not saved to OBS.",
    "Harf eşiği açıklaması": "Letter cutoff info",
    "vize / ödev / final": "midterm / homework / final",
    "Biçim kılavuzu": "Format guide",
    "Takvim açıklaması": "Calendar info",
    "Saat (SS:DD)": "Time (HH:MM)",
    "Ayrıntılar (yer, ağırlık %, not)": "Details (room, weight %, note)",
    "Yer / Derslik": "Room / Location",
    "Ağırlık %": "Weight %",
    "Öneri puanı açıklaması": "Recommendation score info",
    "Programdaki derslerin puanlarının toplamıdır (kritik yol, açtığı dersler, zorunluluk ve kontenjan). "
    "Öneriler bu sayıya göre sıralanır; tek başına bir değerlendirme notu değildir.":
        "Sum of course priority scores (critical path, unlocked courses, requirement status, and capacity). "
        "Schedules are ranked by this number; it is not a grade.",
    # ★ Faz 175 — 12 yeni özellik
    "CRN listesi ve kayıt takibi": "CRN list & registration checklist",
    "Kayıt günü açıklaması": "Registration day info",
    "Kopyala": "Copy",
    "Buna geç ve kopyala": "Switch & copy",
    "Bu plana geç": "Switch to this plan",
    "Sınav / teslim yoğunluk uyarısı": "Exam / deadline crunch alert",
    "Güne git": "Jump to day",
    "Haftaya git": "Jump to week",
    "Çekilme (W) simüle et": "Simulate withdrawal (W)",
    "Dersten çekilme simülatörü": "Course withdrawal simulator",
    "Dersten çekilirsem (W) ne olur?": "What if I withdraw (W)?",
    "Dersten çekilme (W) simülatörü": "Course withdrawal (W) simulator",
    "Çekilme simülatörü açıklaması": "Withdrawal simulator info",
    "İTÜ dersten çekilme (W) tarihinden önce bir dersi bırakmanın kredi yükü, ÇAP yarıyıl tabanı ve "
    "önşart zinciri üzerindeki tahmini etkisini gösterir. Gerçek çekilme işlemi OBS/Kepler üzerinden yapılır.":
        "Estimates how withdrawing (W) from a course affects your credit load, double-major term credit floor, "
        "and prerequisite chain. Actual withdrawals must be submitted on OBS/Kepler.",
    "Simüle edilecek ders": "Course to simulate",
    "Dönem kredisi": "Term credits",
    "Taban altına düşer!": "Drops below minimum floor!",
    "Taban korunur ✓": "Minimum floor kept ✓",
    "Mezuniyet etkisi": "Graduation impact",
    "Uzama riski (+1 dönem)": "Delay risk (+1 semester)",
    "Kritik yolda değil": "Not on critical path",
    "Bağlı ders bulunmuyor": "No dependent courses",
    "Bu dersi programdan çıkar": "Remove this course from schedule",
    "Mezuniyeti +1 dönem uzatabilir": "May delay graduation by +1 semester",
    "Doğrudan uzama riski düşük": "Low direct delay risk",
    "Bugünün dersleri — hızlı devam işareti": "Today's classes — quick attendance",
    "Devam takibini aç": "Open attendance tracker",
    "✓ Geldim": "✓ Attended",
    "✗ Gelmedim": "✗ Missed",
    "Devam kaydı güncellendi": "Attendance updated",
    "Bina geçiş süreleri": "Building walking times",
    "Sıkışık bina geçişi": "Tight building transfer",
    "Şubeye bak": "View section",
    "Arkadaş adı (isteğe bağlı — çoklu karşılaştırma için)": "Friend name (optional — for group compare)",
    "Örn. Ali, Ece": "e.g. Ali, Ece",
    "Gruba ekle": "Add to group",
    "En fazla 4 arkadaş eklenebilir": "Up to 4 friends can be added",
    "08:30–17:30 arasında tüm grubun ortak boş olduğu bir saatlik aralık bulunmamaktadır.":
        "No common 1-hour free slot for the entire group between 08:30 and 17:30.",
    "Ders bağlantıları ve notlar": "Course links & notes",
    "Ders bağlantıları ve notlar · kayıtlı": "Course links & notes · saved",
    "Ninova bağlantısı (https://)": "Ninova link (https://)",
    "İzlence / kaynak bağlantısı": "Syllabus / resource link",
    "Ofis saatleri / e-posta": "Office hours / email",
    "Örn. Çar 14:00–16:00 · EEB 3204": "e.g. Wed 14:00–16:00 · EEB 3204",
    "Kişisel not": "Personal note",
    "Devam şartı, kaynak kitap, proje grubu vb.": "Attendance rule, textbook, project group, etc.",
    "Notu kaydet": "Save note",
    "Kaydedildi ✓": "Saved ✓",
    "Ders notu kaydedildi": "Course note saved",
    "★ istek listem": "★ my wishlist",
    "Seçmeli istek listesi": "Elective wishlist",
    "Dönem özeti (PDF)": "Semester sheet (PDF)",
    "Tek sayfa dönem özeti (PDF)": "One-page semester sheet (PDF)",
    "Staj / İş": "Internship / Work",
    "Kulüp": "Club",
    "Çalışma": "Study",
    "Spor / Kişisel": "Gym / Personal",
    "staj, kulüp toplantısı, çalışma, spor…": "internship, club meeting, study, gym…",
    "İsteğe bağlıdır; ızgarada ve .ics takviminde bu metin gösterilir.":
        "Optional; shown on the timetable grid and in .ics calendar export.",
    "Ninova ders adresi": "Ninova course link",
    "İzlence veya kaynak adresi": "Syllabus or resource link",
    "Yoğun hafta (": "Crunch week (",
    "— aynı günde": "— on the same day:",
    "Arkadaşınızın paylaştığı bağlantıyı ya da CRN'lerini yapıştırınız: "
    "ortak dersler, aynı şubeler ve ortak boş saatler gösterilir. "
    "Birden fazla arkadaş (en çok 4 kişi) ekleyerek grupça boş saatleri de görebilirsiniz. "
    "Programınız değişmez.":
        "Paste your friend's shared link or CRNs: shared courses, matching sections, and "
        "common free slots are shown. You can add multiple friends (up to 4) to see group "
        "free slots as well. Your timetable does not change.",
    # ---- Faz 177 — 8 yeni özellik
    "%30 İngilizce kredi denetimi": "30% English credit check",
    "%100 İngilizce program takibi": "100% English program tracking",
    "— Geçilen İngilizce dersler": "— Completed English courses",
    "kr (+ bu dönem": "cr (+ this term",
    "kr =": "cr =",
    "kr) / toplam plan": "cr) / total plan",
    "kr / toplam plan": "cr / total plan",
    "kredi.": "credits.",
    "kredi gerekir": "credits needed",
    "İngilizce kredi": "English credits",
    "Zorunlu İngilizce dersler dışında seçmeli havuzlardan en az":
        "At least from elective pools besides required English courses:",
    "kredi İngilizce ders seçilmelidir.": "credits of English courses must be chosen.",
    "Bitirme çalışması (4901 / 4902) kapısı": "Senior Design (4901 / 4902) gate",
    "Anadal planında bitirme çalışması kredi eşiği takip edilmektedir.":
        "Senior design credit threshold is tracked in the major plan.",
    "Bitirme açık": "Senior Design open",
    "Zorunlu staj takibi": "Mandatory internship tracker",
    "Hedef iş günü": "Target workdays",
    "Tamamlanan iş günü": "Completed workdays",
    "gün kaldı": "days left",
    "tamamlandı": "completed",
    "Zorunlu yaz stajı iş günü sayısı bölüme göre değişir; planlı yaz okulu ile tam zamanlı yaz stajı aynı yaz döneminde çakışabilir.":
        "Mandatory summer internship workdays vary by department; planned summer school may collide with full-time summer internship.",
    # Faz 188 — güncel yönetmelikle düzeltilen staj/bitirme notu
    "Zorunlu staj iş günü sayısı fakülte ve bölüme göre değişir (yönetmelik fakülte esaslarına bırakır). 95 kredi dördüncü sınıf eşiğidir; bitirme dersinin kesin ön koşulu bölümün planındadır. Planlı yaz okulu ile tam zamanlı yaz stajı aynı yazda çakışabilir.":
        "Mandatory internship workdays vary by faculty and department (the regulation leaves them to faculty rules). 95 credits is the senior-year threshold; the exact prerequisite for the design project is in your department's plan. Planned summer school may collide with a full-time summer internship.",
    "Yaz okulu ve staj çakışma uyarısı:": "Summer school & internship collision warning:",
    "%30 İngilizce kredi öngörüsü:": "30% English credit projection:",
    "Kepler kayıt sabahı hızlı sıra": "Kepler registration morning priority",
    "Az boş yeri olan ve hızlı dolan CRN'ler öne alınmıştır.":
        "Tightest and fast-filling CRNs are placed first.",
    "Öncelik sırasını kopyala": "Copy priority order",
    "Sekmeli kopyala (Kepler kutuları)": "Tab-separated copy (Kepler boxes)",
    "Plan B CRN kopyala": "Copy Plan-B CRNs",
    "Dersi değiştir ve kopyala": "Swap course & copy",
    "Otomatik kontenjan takibi (make watch)": "Automated seat tracking (make watch)",
    "Komut ve ayarı kopyala": "Copy command & config",
    "Kayıt sabahında bu derslerde kontenjan açıldığında bildirim almak için":
        "To receive notifications when seats open in these courses on registration morning, add this line to",
    "dosyanıza aşağıdaki satırı ekleyip komutu çalıştırabilirsiniz:": "and run the command:",
    "kritik doluş": "critical fill",
    "hızlı doluyor": "filling fast",
    "tükendi": "sold out",
    "sakin": "steady",
    "dengeli": "balanced",
    "kritik doluş (doluluk %85 üzeri veya son 3 yer)":
        "critical fill (85%+ full or last 3 seats)",
    "hızlı doluyor (mevcut taramaya göre)": "filling fast (based on current snapshot)",
    "sakin (geniş kontenjan)": "steady (ample capacity)",
    "dengeli (mevcut taramaya göre)": "balanced (based on current snapshot)",
    "Yerleşke ulaşım süreleri": "Campus transit times",
    "Kurum içi yatay geçiş": "Internal transfer",
    "Kurum içi yatay geçiş simülatörü": "Internal transfer simulator",
    "Simülatörü aç": "Open simulator",
    "Hedef GNO hesaplayıcı": "Target GPA calculator",
    "Bu dönem alacağınız kredi": "Credits taken this term",
    "Gerekli dönem sonu GNO tahmini için transkript notlarınızın girilmiş olması gerekir.":
        "Transcript grades are required to estimate the target end-of-term GPA.",
    "Hedef lisans programları": "Target undergraduate programs",
    "Program veya ders kodu ile süz": "Filter by program or course code",
    "Ör. BLGE, Makina, MAT 103E…": "e.g. BLGE, Mechanical, MAT 103E…",
    "Aramaya uyan lisans programı bulunamadı.":
        "No undergraduate programs match your search.",
    "Dil": "Lang",
    "Transfer kredi": "Transferred cr.",
    "Plan yuvası": "Plan slots",
    "dil eşi": "language twin",
    "%100 EN": "100% EN",
    "%30 EN": "30% EN",
    "mevcut GNO bu hedefi zaten karşılıyor": "current GPA already meets this target",
    "Bilinen yatay geçiş şartlarından en az biri şu anda sağlanmamaktadır.":
        "At least one verifiable internal transfer requirement is not currently met.",
    "Şartların hiçbiri değerlendirilememektedir. Başarılan dersler girildiğinde GNO şartı hesaplanır.":
        "None of the requirements can be evaluated yet. Enter completed courses to calculate the GPA check.",
    "Denetlenebilen şartlar sağlanmaktadır. ÖSYM yerleştirme puanı, kontenjan sıralaması ve İngilizce yeterlik belgesi kurum tarafından ayrıca doğrulanır (yukarıda “—”).":
        "Verifiable criteria are met. YKS/ÖSYM score, quota ranking, and English proficiency are verified separately by the university (“—” above).",
    "Danışman / FYK Dilekçe Taslağı Üretici": "Advisor / FYK Petition Draft Generator",
    "Ad ve öğrenci numarası hiçbir yere kaydedilmez; yalnızca bellek içi önizleme ve yazdırma içindir.":
        "Name and student ID are never saved anywhere; kept in memory only for preview and printing.",
    "Dilekçe türü": "Petition type",
    "Ders denklik / intibak dilekçesi": "Course equivalence / adaptation petition",
    "ÇAP yarıyıl kredi alt sınırı muafiyeti": "Double major min-credit waiver petition",
    "Azami dönem kredi artırımı": "Maximum term credit load increase petition",
    "Kontenjan / saat çakışması istisnası":
        "Capacity / timetable clash exception petition",
    "Makam / Fakülte": "Office / Faculty",
    "İlgili Fakülte Dekanlığına": "To the Dean's Office",
    "Adı Soyadı (yalnız bellek içi)": "Full Name (memory-only)",
    "Ad Soyad": "Full Name",
    "Öğrenci Numarası (yalnız bellek içi)": "Student ID (memory-only)",
    "Ek gerekçe (isteğe bağlı)": "Additional reason (optional)",
    "Ör. Mezuniyet dönemim olduğundan bu ders gereklidir…":
        "e.g. Required in my graduating semester…",
    "Düzenlenebilir taslak": "Editable draft",
    "Taslağı kopyala": "Copy draft",
    "Dilekçeyi yazdır (A4)": "Print petition (A4)",
    "Dilekçe taslağı üretici": "Petition draft generator",
    "Şifreli QR / bağlantı": "Encrypted QR / link",
    "Şifreli QR / cihaz aktarımı": "Encrypted QR / device transfer",
    "Cihazlar arası aktarım": "Cross-device transfer",
    "Şifreli QR kod ve bağlantı": "Encrypted QR code and link",
    "Transkriptiniz, programlarınız ve tarayıcı kayıtlarınız yalnızca bu tarayıcıda parolanızla (AES-256-GCM) şifrelenir; sunucuya gönderilmez.":
        "Your transcript, programs, and browser data are encrypted locally with your password (AES-256-GCM); nothing is sent to any server.",
    "1. Bu cihazdan dışa aktar": "1. Export from this device",
    "Aktarım parolası (en az 4 karakter)": "Transfer password (min 4 characters)",
    "Güçlü bir aktarım parolası belirleyin": "Choose a strong transfer password",
    "Şifreli QR ve bağlantı üret": "Generate encrypted QR & link",
    "Şifreli aktarım bağlantısı (#sync=…)": "Encrypted transfer link (#sync=…)",
    "Bağlantıyı kopyala": "Copy link",
    "2. Başka cihazdan yükle": "2. Import from another device",
    "Şifreli bağlantı veya #sync kodu": "Encrypted link or #sync code",
    "Çözme parolası": "Decryption password",
    "Gönderen cihazda belirlediğiniz parola": "Password entered on the sender device",
    "Paketi çöz ve önizle": "Decrypt & preview",
    "Paket çözüldü": "Package decrypted",
    "Bu cihaza uygula": "Apply on this device",
    "Uygulanıyor…": "Applying…",
    "denetlenebilen şartlar sağlanmaktadır · 2 şart bu araçla denetlenemez · uygun program bulunmamaktadır":
        "verifiable criteria met · 2 criteria cannot be verified here · no matching program",
    # ★ Faz 178 — haftalık çalışma ve ders materyalleri
    "Haftalık çalışma": "Weekly study",
    "Haftalık çalışma açıklaması": "Weekly study description",
    "Çalışılacak dersi seçiniz": "Choose a course to study",
    "Kaydedilen derslerinize hafta bazlı tahta fotoğrafı, ders notu, PDF, sunum ve çalışma kodu ekleyebilirsiniz. Görselleri doğrudan bir haftaya sürükleyebilir veya panodan yapıştırabilirsiniz (Ctrl+V).":
        "Attach whiteboard photos, lecture notes, PDFs, slides, and code snippets week by week for your saved courses. Drag and drop images onto any week or paste from your clipboard (Ctrl+V).",
    "Dosyalar ve görseller yalnızca bu cihazda (tarayıcı deposunda; yerel uygulamada ise bilgisayarınızdaki kullanıcı veritabanında) saklanır ve hiçbir sunucuya gönderilmez.":
        "Files and images stay strictly on this device (browser IndexedDB, or local user SQLite database in the desktop app) and are never sent to any external server.",
    "Haftalık çalışma: kaydedilen derslerinize hafta bazlı görsel, tahta fotoğrafı, PDF, kod ve çalışma notları ekleyin.":
        "Weekly study: attach images, whiteboard photos, PDFs, code, and study notes week by week for saved courses.",
    "Haftalık çalışma ve ders dosyaları": "Weekly study & course files",
    "Genel / İzlence": "General / Syllabus",
    "Vize hazırlık": "Midterm prep",
    "Final hazırlık": "Final prep",
    "Ders notu": "Lecture notes",
    "Tahta / Slayt": "Board / Slides",
    "Ödev / Lab": "Homework / Lab",
    "Çıkmış soru": "Past exam",
    "Özet": "Summary",
    "başlanmadı": "not started",
    "çalışıldı ✓": "studied ✓",
    "tekrar et": "review needed",
    "Başlanmadı": "Not started",
    "Çalışıldı ✓": "Studied ✓",
    "Tekrar edilecek": "Needs review",
    "Çalışıldı": "Studied",
    "bu hafta": "this week",
    "Konu": "Topic",
    "Örn. Ağaç yapıları, Laplace dönüşümü": "e.g. Tree structures, Laplace transform",
    "Çalışma notu": "Study notes",
    "Önemli formüller, vurgulanan noktalar, kaynak sayfaları…":
        "Key formulas, instructor highlights, textbook pages…",
    "Kısa açıklama (isteğe bağlı, ör. Salı tahtası)":
        "Short caption (optional, e.g. Tuesday board)",
    "Görsel / dosya ekle": "Add image / file",
    "Dosyaları buraya sürükleyebilir veya ekran görüntüsünü yapıştırabilirsiniz (Ctrl+V).":
        "Drop files here or paste a screenshot (Ctrl+V).",
    "Haftaları süz": "Filter weeks",
    "Dosyası olanlar": "With files",
    "Görselli": "With images",
    "Haftalık not ve dosyalarda ara": "Search weekly notes and files",
    "Konu, not veya dosya adı ara": "Search topic, notes, or filename",
    "Büyük görselleri küçült (>1.5 MB)": "Compress large images (>1.5 MB)",
    "Tümünü aç": "Expand all",
    "Tümünü daralt": "Collapse all",
    "Arşiv indir": "Export archive",
    "Arşiv yükle…": "Import archive…",
    "Süzgece uyan hafta bulunmamaktadır.": "No weeks match the current filter.",
    "not var": "has notes",
    "görsel": "image",
    "pdf": "pdf",
    "metin": "text",
    "slayt": "slides",
    "arşiv": "archive",
    "belge": "file",
    "Önizle": "Preview",
    "Sil": "Delete",
    "Silinsin mi?": "Delete?",
    "Silinsin mi? Onaylayınız": "Confirm delete?",
    "← Önceki": "← Previous",
    "Sonraki →": "Next →",
    "ilk 256 KB gösteriliyor": "showing first 256 KB",
    "Dosya silindi": "File deleted",
    "Dosya içeriği bu cihazda bulunamadı": "File content was not found on this device",
    "Görsel bu cihazda bulunamadı": "Image was not found on this device",
    "Arşiv okunamadı (geçersiz JSON).": "Could not read archive (invalid JSON).",
    "Bu dosya geçerli bir çalışma arşivi değildir.": "This file is not a valid study archive.",
    ": kaydedilen derslerinize hafta bazlı görsel, tahta fotoğrafı, PDF, kod ve çalışma notları ekleyin.":
        ": attach images, whiteboard photos, PDFs, code, and study notes week by week for saved courses.",
    "/ 14 hafta çalışıldı": "/ 14 weeks studied",
    "dosya": "files",
})
KALIPLAR[:0] = [
    (r"^Genel / İzlence çalışma durumu$", "General / Syllabus study status"),
    (r"^Genel / İzlence materyal türü$", "General / Syllabus material category"),
    (r"^Genel / İzlence dosya açıklaması$", "General / Syllabus file caption"),
    (r"^Vize hazırlık çalışma durumu$", "Midterm prep study status"),
    (r"^Vize hazırlık materyal türü$", "Midterm prep material category"),
    (r"^Vize hazırlık dosya açıklaması$", "Midterm prep file caption"),
    (r"^Final hazırlık çalışma durumu$", "Final prep study status"),
    (r"^Final hazırlık materyal türü$", "Final prep material category"),
    (r"^Final hazırlık dosya açıklaması$", "Final prep file caption"),
    (r"^(\d+)\. Hafta çalışma durumu$", "Week $1 study status"),
    (r"^(\d+)\. Hafta materyal türü$", "Week $1 material category"),
    (r"^(\d+)\. Hafta dosya açıklaması$", "Week $1 file caption"),
    (r"^(\d+)\. Hafta$", "Week $1"),
    (r"^Haftalık çalışma \((\d+)\)$", "Weekly study ($1)"),
    (r"^(\d+) görsel$", "$1 images"),
    (r"^(\d+) dosya$", "$1 files"),
    (r"^· (\d+) dosya$", "· $1 files"),
    (r"^(\d+) / 14 hafta çalışıldı$", "$1 / 14 weeks studied"),
    (r"^Haftalık çalışma ilerlemesi %(\d+)$", "Weekly study progress $1%"),
    (r"^(.+) materyal türü$", "$1 material category"),
    (r"^(.+) çalışma durumu$", "$1 study status"),
    (r"^(.+) dosya açıklaması$", "$1 file caption"),
    (r"^(.+) görselini büyüt$", "Enlarge image $1"),
    (r"^(\d+) dosya eklendi\.?$", "$1 file(s) added."),
    (r"^Çalışma arşivi indirildi \((\d+) dosya\)\.$", "Study archive downloaded ($1 files)."),
    (r"^Arşiv içe aktarıldı \((\d+) dosya\)\.$", "Archive imported ($1 files)."),
    (r"^“(.+)” çok büyük \(en çok 10 MB eklenebilir\)\.$", "“$1” is too large (max 10 MB per file)."),
    (r"^“(.+)” 10 MB sınırını aşıyor \((.+)\)\.$", "“$1” exceeds the 10 MB limit ($2)."),
    (r"^/ (\d+) iş günü ·$", "/ $1 workdays ·"),
    (r"^(\d+) gün kaldı$", "$1 days left"),
    (r"^staj kredisi \(≥([\d.]+) kr\) sağlanıyor$",
     "internship credits (≥$1 cr) met"),
    (r"^([\d.]+) kredi önerilir$", "$1 credits recommended"),
    (r"^· %30 için \+([\d.]+) kr$", "· +$1 cr for 30%"),
    (r"^≥%30 sağlandı$", "≥30% met"),
    (r"^%30 için \+([\d.]+) kr$", "+$1 cr for 30%"),
    (r"^(\d+) sıkışık kampüs geçişi$", "$1 tight campus transfers"),
    (r"^(.+) yedeği$", "$1 backup"),
    (r"^Plan B CRN zincirini uygula \((\d+)\)$", "Apply Plan-B CRN chain ($1)"),
    (r"^bu dönem en az ([\d.]+) dönem ortalaması gerekir$",
     "at least $1 term GPA needed this term"),
    (r"^Hedef ([\d.]+)$", "Target $1"),
    (r"^([\d.]+) gerekir \(tek dönemde 4\.00 üstü — çoklu dönem gerekir\)$",
     "$1 needed (above 4.00 — multi-term needed)"),
    (r"^tahmini kalan: (\d+) dönem$", "est. remaining: $1 terms"),
    (r"^denetlenebilen şartlar sağlanmaktadır · (\d+) şart bu araçla denetlenemez · (\d+) lisans programı tarandı$",
     "verifiable criteria met · $1 criteria cannot be verified here · $2 undergraduate programs scanned"),
    (r"^denetlenebilen şartlar sağlanmaktadır · (\d+) şart bu araçla denetlenemez · uygun program bulunmamaktadır$",
     "verifiable criteria met · $1 criteria cannot be verified here · no matching programs"),
    (r"^bir şart sağlanmamaktadır · (\d+) lisans programı tarandı$",
     "at least one criterion not met · $1 undergraduate programs scanned"),
    (r"^şartlar değerlendirilememektedir.*$", "criteria cannot be evaluated yet"),
    (r"^(.+) → (.+) \(ara (\d+) dk · (.+) · (.+)\)$",
     "$1 → $2 (gap $3 min · $4 · $5)"),
    (r"^(.+) \((\d+) taramada \+(\d+) kayıt\)$",
     "$1 (+$3 enrolled across $2 snapshots)"),
    (r"^Planınızda yaz okulu dönemi yer alıyor ve henüz (\d+) iş günü zorunlu stajınız bulunuyor\. İTÜ yaz okulu \(~7 hafta\) ile 20\+ iş günlük kesintisiz staj dönemi yaz takviminde çakışabilir\.$",
     "Your roadmap includes a summer term while $1 mandatory internship workdays remain. ITU summer school (~7 weeks) may overlap with a 20+ workday summer internship."),
    (r"^Planlanan İngilizce derslerle toplam oran %([\d.]+) seviyesine ulaşmaktadır \(%30 sınırı için en az ([\d.]+) kredi daha İngilizce ders seçmeniz gerekir\)\.$",
     "With planned English courses the ratio reaches $1% (at least $2 more English credits needed for the 30% minimum)."),
    (r"^İlk 80 program gösteriliyor; aramayı daraltarak tüm (\d+) sonucu süzebilirsiniz\.$",
     "Showing top 80 programs; filter to narrow down all $1 results."),
    # Çevrimdışı / önbellek şeridi (Faz 60)
    (r"^\. Planınız, CRN'leriniz ve yedekleriniz kullanılabilir durumdadır; ancak şube/kontenjan "
     r"verisi bugün tazelendi \((.+)\)\. Kontenjanlar değişmiş olabilir;$",
     ". Your timetable, CRNs, and backups are available; however, section/quota data was "
     "refreshed today ($1). Quotas may have changed;"),
    (r"^\. Planınız, CRN'leriniz ve yedekleriniz kullanılabilir durumdadır; ancak şube/kontenjan "
     r"verisi dün tazelendi \((.+)\)\. Kontenjanlar değişmiş olabilir;$",
     ". Your timetable, CRNs, and backups are available; however, section/quota data was "
     "refreshed yesterday ($1). Quotas may have changed;"),
    (r"^\. Planınız, CRN'leriniz ve yedekleriniz kullanılabilir durumdadır; ancak şube/kontenjan "
     r"verisi (\d+) gün önce tazelendi \((.+)\)\. Kontenjanlar değişmiş olabilir;$",
     ". Your timetable, CRNs, and backups are available; however, section/quota data was "
     "refreshed $1 days ago ($2). Quotas may have changed;"),
    (r"^\. Planınız, CRN'leriniz ve yedekleriniz kullanılabilir durumdadır; ancak (.+)\. "
     r"Kontenjanlar değişmiş olabilir;$",
     ". Your timetable, CRNs, and backups are available; however, $1. Quotas may have changed;"),
    # Veri yaşı — "dün" ve "N gün önce" (Playwright CI düzeltmesi)
    (r"^şube/kontenjan verisi dün tazelendi \((.+)\)$",
     "section/quota data refreshed yesterday ($1)"),
    (r"^şube/kontenjan verisi (\d+) gün önce tazelendi \((.+)\)$",
     "section/quota data refreshed $1 days ago ($2)"),
    (r"^şube/kontenjan verisi dün tazelendi \((.+)\) · Bu liste bilgilendirme "
     r"amaçlıdır; ders kaydı Kepler \(kepler-beta\.itu\.edu\.tr\) üzerinden yapılır\.$",
     "section/quota data refreshed yesterday ($1) · This list is for information; "
     "registration is done on Kepler (kepler-beta.itu.edu.tr)."),
    (r"^şube/kontenjan verisi (\d+) gün önce tazelendi \((.+)\) · Bu liste bilgilendirme "
     r"amaçlıdır; ders kaydı Kepler \(kepler-beta\.itu\.edu\.tr\) üzerinden yapılır\.$",
     "section/quota data refreshed $1 days ago ($2) · This list is for information; "
     "registration is done on Kepler (kepler-beta.itu.edu.tr)."),
    (r"^GNO ve bitiş bilgileri tahminidir \(transkript ve yol haritası varsayımlarına dayanır\)\. "
     r"Kesin bilgi için OBS esas alınmalıdır\. ⚠️ Bu sayfa GNO bilgisini içerir; yalnızca danışmanınızla "
     r"paylaşınız\. __AD_TAM__ ile hazırlanmıştır; şube/kontenjan verisi dün tazelendi \((.+)\)\.$",
     "GPA and finish dates are estimates (based on the transcript and roadmap assumptions). OBS is "
     "authoritative. ⚠️ This page contains your GPA; share it only with your advisor. Prepared with "
     "__AD_TAM__; section/quota data refreshed yesterday ($1)."),
    (r"^GNO ve bitiş bilgileri tahminidir \(transkript ve yol haritası varsayımlarına dayanır\)\. "
     r"Kesin bilgi için OBS esas alınmalıdır\. ⚠️ Bu sayfa GNO bilgisini içerir; yalnızca danışmanınızla "
     r"paylaşınız\. __AD_TAM__ ile hazırlanmıştır; şube/kontenjan verisi (\d+) gün önce tazelendi \((.+)\)\.$",
     "GPA and finish dates are estimates (based on the transcript and roadmap assumptions). OBS is "
     "authoritative. ⚠️ This page contains your GPA; share it only with your advisor. Prepared with "
     "__AD_TAM__; section/quota data refreshed $1 days ago ($2)."),
    # Faz 169 değişim dönemi kalıpları
    (r"^AKTS; tam bir dönemin iş yükü (\d+) AKTS'dir\.$", "ECTS; a full term's workload is $1 ECTS."),
    (r"^değişimde: (.+?)( ·)?$", "on exchange: $1$2"),
    (r"^(.+) satırını sil$", "Delete row $1"),
    # Faz 172 dinamik kalıplar
    (r"^Bu dönemin aday derslerindeki öğretim üyeleri \((\d+)\)$",
     "Instructors in this term's candidate courses ($1)"),
    (r"^\((\d+) ders\)$", "($1 courses)"),
    (r"^Takvimden ağırlıkları aktar \((\d+)\)$",
     "Import weights from calendar ($1)"),
    (r"^Not senaryosuna ([A-Z]{2}) olarak aktar$",
     "Send $1 to grade scenario"),
    (r"^(.+) için not senaryosu ([A-Z]{2}) olarak güncellendi$",
     "Grade scenario for $1 updated to $2"),
    (r"^Final barajı \((\d+)\) altında$",
     "Below final threshold ($1)"),
    (r"^≥ (\d+) \(baraj\)$", "≥ $1 (threshold)"),
    (r"^puan gereksinimi: ([\d.]+)$", "score needed: $1"),
    (r"^final < (\d+)$", "final < $1"),
    (r"^gereken ([\d.]+) > 100$", "needed $1 > 100"),
    (r"^toplam ([\d.]+)$", "total $1"),
    (r"^kalan %([\d.]+) üzerinden$", "on remaining $1%"),
    (r"^Tarayıcı yedeği indirildi \((\d+) alan\)\.$",
     "Browser backup downloaded ($1 entries)."),
    (r"^Tam yedek indirildi \((\d+) dosya \+ tarayıcı kayıtları\)\. Dosya notlarınızı içerdiğinden güvenli bir yerde saklayınız\.$",
     "Full backup downloaded ($1 files + browser records). Keep this file safe as it contains your grades."),
    # Faz 173 dinamik kalıplar
    (r"^(\d+) öneri$", "$1 suggestions"),
    (r"^İçe aktar \((\d+)\)$", "Import ($1)"),
    (r"^(\d+) geçerli kayıt$", "$1 valid entries"),
    (r"^(\d+) geçerli kayıt · (\d+) hatalı satır$", "$1 valid entries · $2 invalid lines"),
    (r"^(\d+) kayıt takvime eklendi$", "$1 entries added to calendar"),
    (r"^Satır (\d+): (.+)$", "Line $1: $2"),
    # Faz 175 dinamik kalıplar
    (r"^(\d+) / (\d+) kayıtlı$", "$1 / $2 registered"),
    (r"^Doldu — yedek \((\d+)\)$", "Full — backups ($1)"),
    (r"^CRN (\d+) kopyalandı$", "CRN $1 copied"),
    (r"^(.+) kayıt oldu$", "$1 registered"),
    (r"^sınav/teslim: (.+)$", "exams/deadlines: $1"),
    (r"^sınav/teslim \((.+)\)$", "exams/deadlines ($1)"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) (.+) \(~(\d+) dk\)$", "$1 $2 (~$3 min)"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) (\d{2}:\d{2}→\d{2}:\d{2})$", "$1 $2"),
    (r"^(.+) → (.+) \(ara (\d+) dk, tahmini yürüme ~(\d+) dk · (.+)\)$",
     "$1 → $2 (gap $3 min, est. walk ~$4 min · $5)"),
    (r"^(\d+) ders bu derse bağlı$", "$1 courses depend on this course"),
    (r"^Etkilenen önşart zinciri \((\d+) ders\)$", "Affected prerequisite chain ($1 courses)"),
    (r"^Devamsızlık riski \((\d+) ders\)$", "Attendance risk ($1 courses)"),
    (r"^(\d+) sıkışık bina geçişi$", "$1 tight building transfers"),
    (r"^Kontenjan değişimi \((\d+) şube\)$", "Capacity changes ($1 sections)"),
    (r"^Kişisel / staj / kulüp bloklarını ekle \((\d+)\)$", "Include personal / internship / club blocks ($1)"),
    (r"^(.+) istek listesine eklendi$", "$1 added to wishlist"),
    (r"^(.+) istek listesinden çıkarıldı$", "$1 removed from wishlist"),
    (r"^Herkesin ortak boş olduğu saatler \((\d+) kişi\)$", "Common free slots for everyone ($1 people)"),
]


# Faz 186 — canlı kontenjan.
TAM.update({
    "güncel kontenjanı al": "get live seats",
    "kontenjanı yenile": "refresh seats",
    "Kayıt haftası: güncel kontenjanı al": "Registration week: get live seats",
    "Kontenjan alınıyor…": "Getting seats…",
    "itu-helper verisi başka bir döneme aittir; güncel kontenjan bilgisi":
        "itu-helper data is for another term; current seat counts are on the",
    "itu-helper verisi başka bir döneme aittir": "itu-helper data is for another term",
    "kontenjan değiştirilmedi": "seat counts were not changed",
    "Kontenjan dosyası boş geldi": "The seat file came back empty",
    "Kontenjan, itu-helper'ın 5 dakikada bir OBS'den tazelediği dosyadan alınır. Yalnız bu dosya indirilir; notlarınız ve planınız hiçbir yere gönderilmez.":
        "Seats come from the file itu-helper refreshes from OBS every 5 minutes. Only that file is downloaded; your grades and plan are not sent anywhere.",
    "Kontenjan itu-helper'dan alınmıştır; OBS'den 5 dakikaya kadar geride olabilir.":
        "Seats are from itu-helper; they may lag OBS by up to 5 minutes.",
})
KALIPLAR[:0] = [
    (r"^Kontenjan güncellendi: (\d+) şube değişti$", "Seats updated: $1 sections changed"),
    (r"^programınızda yer açıldı: (.+)$", "seats opened in your timetable: $1"),
    (r"^programınızda dolan: (.+)$", "now full in your timetable: $1"),
    (r"^Güncel kontenjan alınamadı: (.+)$", "Could not get live seats: $1"),
]
# Faz 185 — ertelenen yol haritası hesapları.
TAM.update({
    "Bu dönem alınırsa bitişi değiştirecek dersler ve yaz okulu seçenekleri hesaplanıyor…":
        "Working out which courses this term and which summer school options would change your graduation date…",
})
KALIPLAR[:0] = [
    (r"^Bu dönem alınacak ders ve yaz okulu önerileri hesaplanamadı: (.+)$",
     "Could not work out this-term and summer school suggestions: $1"),
]


# ★ Faz 202 — Araçlar görünümü (`ARACLAR` kaydı; ⌘K paleti de okuyor).
TAM.update({
    "Araçlar": "Tools",
    "Bütün araçlar": "All tools",
    "İlgili araçlar": "Related tools",
    # Faz 206 — kılavuz kartı ve yenilik girişleri.
    "Daha fazla araç": "More tools",
    ": yaz okulu planlayıcı, yatay geçiş ve DGS intibakı, dersten çekilme (W) simülatörü, boş derslik, dilekçe taslağı, şifreli cihaz aktarımı ve diğerleri; ne zaman işe yaradıklarına göre gruplanmış.":
        ": summer school planner, lateral transfer and DGS course matching, course withdrawal (W) simulator, empty classrooms, petition drafts, encrypted device transfer and more, grouped by when they help.",
    "Her görünümün sonunda o konudaki ilgili araçlar listelenir; hepsi üstteki Ara (⌘K) ile adından da bulunur.":
        "The end of each view lists the related tools; you can also find any of them by name with Search (⌘K) at the top.",
    "Bütün araçlar tek sayfada": "All tools on one page",
    "Yaz okulu, intibak, W simülatörü, boş derslik ve 20'den fazla araç, ne zaman işe yaradıklarına göre gruplanmış. Her görünümün sonunda da o konudaki araçlar var.":
        "Summer school, transfer matching, the W simulator, empty classrooms and 20+ more tools, grouped by when they help. The end of each view also lists its related tools.",
    "Yatay geçiş ve DGS intibakı": "Lateral transfer and DGS course matching",
    "Önceki üniversitedeki derslerinizi girin; İTÜ'de neyin yerine sayılabileceğini yönergeye göre denetler.":
        "Enter your courses from your previous university; it checks against the directive which ITU courses they can count for.",
    "Yaz okulunda alacağınız dersleri kredi sınırı ve denklik kurallarına göre denetler.":
        "Checks your summer school courses against the credit limit and equivalence rules.",
    "ÇAP ve yandal: bu dönem haftanıza uyan dersler": "Double major and minor: courses that fit your week this term",
    "Başvuru bölümünde her programın bu dönem programınıza çakışmadan sığan ders sayısı.":
        "In Applications, how many of each program's courses fit into your timetable this term without clashes.",
    "Seçtiğiniz saatte programlı dersi olmayan derslikler, bina bina ve ne zamana kadar boş oldukları.":
        "Classrooms with no scheduled class at the time you pick, building by building, and until when they stay free.",
    "Bir sorunu ya da fikri birkaç tıkla GitHub'da bildirin.": "Report a problem or an idea on GitHub in a few clicks.",
    "Görünümlerin içindeki araçların hepsi burada, ne zaman işe yaradıklarına göre gruplanmış. Hepsi üstteki Ara (⌘K) ile de bulunur.":
        "Every tool from inside the views, grouped by when it helps. You can also find each one with Search (⌘K) at the top.",
    "Programı Kepler'e taşımak ve seçenekleri tartmak için.": "For moving your timetable into Kepler and weighing the options.",
    "Dönem boyunca": "During the term",
    "Takvim, puan ve çalışma; dönem içinde her hafta dönülen işler.": "Calendar, scores and study: things you come back to every week.",
    "Mezuniyet ve başvurular": "Graduation and applications",
    "Dilekçe, yaz okulu, geçiş ve değişim hesapları.": "Petitions, summer school, transfer and exchange.",
    "Veri ve cihazlar": "Data and devices",
    "Yedek, aktarım, paylaşım ve geri bildirim.": "Backup, transfer, sharing and feedback.",
    "Kayıt günü CRN listesi": "Registration day CRN list",
    "Programları karşılaştır": "Compare timetables",
    "Katalogda ara": "Search the catalog",
    "Takvime aktar & Vize/teslim tarihleri": "Export to calendar & midterm/due dates",
    "Resim / Duvar kâğıdı (PNG) & Yazdır": "Image / wallpaper (PNG) & print",
    "ÇAP / yandal başvuru koşulları": "Double major / minor application requirements",
    "Değişim (Erasmus) öğrenim anlaşması": "Exchange (Erasmus) learning agreement",
    "Bağlantı ve arkadaşla karşılaştır": "Share link and compare with a friend",
    "Kepler'e girilecek CRN'ler ve yedekleri; çevrimdışı da açılır.": "The CRNs to enter in Kepler, with backups; opens offline too.",
    "Kepler'de yaptığınız kaydı CRN'lerden geri getirir.": "Brings back the registration you made in Kepler from its CRNs.",
    "Öneriler ve kayıtlı planlar yan yana: fark ve mini hafta.": "Suggestions and saved plans side by side: differences and a mini week.",
    "Tercih ettiğiniz ya da kaçındığınız hocalar öneriye girer.": "Instructors you prefer or avoid are used in the suggestions.",
    "Planınızda olmayan bir dersi bütün katalogda bulur.": "Finds a course that is not in your plan across the whole catalog.",
    "Seçtiğiniz saatte programlı dersi olmayan derslikler.": "Classrooms with no scheduled class at the time you pick.",
    "Program, finaller ve akademik takvim telefon takviminize (.ics).": "Your timetable, finals and academic calendar in your phone's calendar (.ics).",
    "Ders izlencesindeki tarihleri tek seferde takvime ekler.": "Adds the dates from a syllabus to your calendar in one go.",
    "Vize ve ödev puanlarından finalde gereken not.": "The final exam score you need, from your midterm and homework scores.",
    "Bir dersi bırakırsanız kredi tabanı ve mezuniyet ne olur.": "What happens to your credit floor and graduation if you drop a course.",
    "Her ders ve hafta için not, fotoğraf ve dosya.": "Notes, photos and files for each course and week.",
    "Haftalık programın telefon duvar kâğıdı ya da baskısı.": "Your weekly timetable as a phone wallpaper or a printout.",
    "Program, CRN'ler, vize ve finaller tek sayfada.": "Timetable, CRNs, midterms and finals on one page.",
    "Danışman görüşmesine götürülecek tek sayfalık durum.": "A one-page status to take to your advisor meeting.",
    "Denklik, çakışma ve kredi aşımı dilekçesi taslağı.": "Draft petitions for equivalence, time clashes and credit overload.",
    "Yaz okulunda alacağınız dersleri yönetmeliğe göre denetler.": "Checks your summer school courses against the regulation.",
    "Önceki üniversitedeki derslerinizin İTÜ'de neyin yerine sayılabileceği.": "Which ITU courses your courses from a previous university can count for.",
    "Başka bir İTÜ programına geçişte sayılan dersler ve gereken not ortalaması.": "Which courses count and the GPA you need to move to another ITU program.",
    "Başvuru şartları ve bu dönem haftanıza uyan program dersleri.": "Application requirements and which program courses fit your week this term.",
    "Karşı üniversitedeki dersler ve İTÜ'de neyin yerine sayılacağı.": "Courses at the host university and what they count for at ITU.",
    "Programınızı bağlantıyla paylaşır; arkadaşınızınkiyle ortak boşlukları gösterir.": "Shares your timetable as a link and shows free time you have in common with a friend.",
    "Verilerinizi parolayla şifreleyip başka bir cihaza taşır.": "Encrypts your data with a password and moves it to another device.",
    "Devam, takvim ve notlar dahil her şeyin dosya yedeği.": "A file backup of everything, including attendance, calendar and notes.",
    "Son eklenen araçlar ve değişiklikler.": "Recently added tools and changes.",
    "Bir sorunu ya da fikri GitHub'da bildirir.": "Reports a problem or an idea on GitHub.",
})

# ★ Faz 208 — yedek hatırlatıcı.
TAM.update({
    "Verilerinizin yedeği yok": "Your data has no backup",
    "Son yedekten sonra dersleriniz değişti": "Your courses changed since your last backup",
    "Verileriniz yalnızca bu tarayıcıda; tarayıcı verisi silinirse kaybolur.":
        "Your data is only in this browser; it is lost if browser data is cleared.",
    "Yedek indir": "Download backup",
    "Sonra hatırlat": "Remind me later",
    "Tam yedek indirildi. Dosyayı güvenli bir yerde saklayınız.":
        "Full backup downloaded. Keep the file somewhere safe.",
    "Yedek hatırlatıcı": "Backup reminder",
    "Verileriniz yalnızca bu tarayıcıda durduğu için hiç yedek yoksa, son yedekten sonra dersleriniz değiştiyse ya da yedek 30 günden eskiyse tek satırla hatırlatır.":
        "Your data lives only in this browser, so a one-line reminder appears when you have no backup, your courses changed since the last one, or it is more than 30 days old.",
})
KALIPLAR[:0] = [
    (r"^Son yedek (\d+) gün önce$", "Last backup $1 days ago"),
]

def _bosluk(s: str) -> str:
    return " ".join(s.split())


def paket() -> dict:
    """Tarayıcıya giden sözlük (anahtarlar boşlukları tekleştirilmiş)."""
    # Tek başına duran gün/ay kısaltması ("Oca", "Pzt") da tam eşleşme.
    tam = {**GUNLER, **AYLAR, **{_bosluk(k): v for k, v in TAM.items()}}
    return {"tam": tam,
            "kaliplar": KALIPLAR, "parca": PARCA,
            "gunler": GUNLER, "aylar": AYLAR, "sozcuk": SOZCUK}


def paket_json() -> str:
    return json.dumps(paket(), ensure_ascii=False)


# ---- ★★ Faz 217 — özellik başına çeviri dosyaları.
# Bu dosya 2 700 satırı geçti ve her yeni özellik buraya ekleme yapıyordu:
# 10.12.2026 turunda dokuz PR'ın dördü aynı satırların yanına yazdı ve
# birleştirirken çakıştı. Yeni özelliğin çevirisi artık kendi dosyasında:
# `src/itucap/ceviriler/f<faz>_<ad>.py`, içinde `TAM = {...}` ve/veya
# `KALIPLAR = [...]` (biçim yukarıdakiyle aynı). Dosyalar ada göre sırayla
# yükleniyor; kalıpları öne ekleniyor (buradaki `KALIPLAR[:0] = …` gibi).
# Aynı anahtar iki yerde farklı çeviriyle olamaz: `parca_cakismalari()` ve
# test bunu yakalıyor. Statik sitede bu dosya yerine bir taslak gidiyor
# (`site_kur._ceviri_soy`), sözlük index.html'e gömülü: klasör siteye gitmiyor.
def _parca_modulleri():
    import importlib
    import pkgutil

    try:
        from . import ceviriler
    except ImportError:  # pakette klasör yoksa (ör. yalnız ENGINE kopyası): yalnız ana sözlük
        return
    for m in sorted(pkgutil.iter_modules(ceviriler.__path__), key=lambda m: m.name):
        if not m.name.startswith("_"):
            yield m.name, importlib.import_module(f"{ceviriler.__name__}.{m.name}")


def parca_cakismalari() -> list[str]:
    """Bir parça dosyasındaki TAM anahtarı başka yerde FARKLI çevrilmişse."""
    gorulen: dict[str, tuple[str, str]] = {}
    hata = []
    for ad, mod in _parca_modulleri():
        for k, v in getattr(mod, "TAM", {}).items():
            k = _bosluk(k)
            if k in gorulen and gorulen[k][1] != v:
                hata.append(f"{ad}: {k!r} → {v!r}, {gorulen[k][0]}: {gorulen[k][1]!r}")
            gorulen[k] = (ad, v)
    return hata


def _parcalari_yukle() -> None:
    for _ad, mod in _parca_modulleri():
        TAM.update(getattr(mod, "TAM", {}))
        KALIPLAR[:0] = list(getattr(mod, "KALIPLAR", []))
        SOZCUK.update(getattr(mod, "SOZCUK", {}))


_parcalari_yukle()
