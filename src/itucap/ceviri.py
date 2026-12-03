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
    "anadal": "major",
    "ÇAP": "double major",
    "yandal": "minor",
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
    # ---- dil düğmesi (Faz 159)
    "Arayüz dili: Türkçe. İngilizceye geçmek için tıklayınız":
        "Interface language: Turkish. Click to switch to English",
}

# (düzenli ifade, yerine) — JavaScript RegExp, `u` bayrağı, baştan sona.
KALIPLAR = [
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
    (r"^(\d+) ders$", "$1 courses"),
    (r"^(\d+) ders ·$", "$1 courses ·"),
    (r"^1 ders$", "1 course"),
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
    (r"^(\S+ \d\d:\d\d)(, \S+ \d\d:\d\d)*$", "$&"),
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
