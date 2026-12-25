"""Faz 247 — bölüm seçilmeden önceki ilk ekran ve kurulum adımları.
Dili İngilizce olan öğrencinin ilk gördüğü pencereler Türkçe kalıyordu."""
TAM = {
    "Ders Planlama Aracı": "Course planning tool",
    "İTÜ'de bu dönem açılan derslerden": "Builds a",
    "çakışmasız haftalık program": "conflict-free weekly timetable",
    "kurar; önşart, kontenjan ve kredi koşullarını denetler. Başlamak için":
        "from this term's İTÜ courses and checks prerequisites, seats and credit limits. To start,",
    "yalnızca bölüm seçimi": "choosing your programme",
    "yeterlidir.": "is enough.",
    "Çakışmayan şubelerden hazır öneriler; değiştirip kaydedebilirsiniz.":
        "Ready-made suggestions from sections that don't clash; change and save them.",
    "Günün dersleri ve salonları, sınavlar, yemekhane menüsü.":
        "Today's classes and rooms, exams and the canteen menu.",
    "Mezuniyet yolu": "Path to graduation",
    "Kalan dersler, krediler ve dönem dönem plan.":
        "Remaining courses, credits and a term-by-term plan.",
    "Sorularınız": "Your questions",
    "“Yarın ne dersim var?” yazın; cevap kendi programınızdan gelir.":
        "Type “What classes do I have tomorrow?”; the answer comes from your own timetable.",
    "Öneriyi iyileştirmek için sonra eklenebilir:": "You can add these later for better suggestions:",
    # karşılama kartı
    "Hoş geldiniz": "Welcome",
    "Bölümünüzü seçin": "Choose your programme",
    "Yarıyılınızı seçin": "Choose your semester",
    "Geçtiğiniz dersleri girin": "Enter the courses you passed",
    "10 saniye": "10 seconds",
    "5 saniye": "5 seconds",
    "1 dakika": "1 minute",
    "Seçilebilecek": "Choose from",
    "bölüm ve": "programmes and",
    "açık şube bulunmaktadır.": "open sections.",
    "Girilen bilgiler bu bilgisayarda saklanır (": "What you enter is stored on this computer (",
    "Program oluşturuldu": "Your timetable is ready",
    "Program oluşturulamadı": "No timetable could be built",
    "Aşağıdaki adımlar": "The steps below are",
    "isteğe bağlıdır": "optional",
    "; tamamlandığında öneriler durumunuza göre yeniden oluşturulur.":
        "; once you complete them, the suggestions are rebuilt for your situation.",
    "Öneri üretilemedi.": "No suggestion could be made.",
    "Bu adımları atla": "Skip these steps",
    "Kaçıncı yarıyılda olduğunuzu tek tıklamayla belirtin.": "Say which semester you are in with one click.",
    "Transkriptinizi olduğu gibi yapıştırabilir veya dersleri plan üzerinden işaretleyebilirsiniz.":
        "Paste your transcript as it is, or tick the courses on your plan.",
    "Önceki yarıyılların zorunlu dersleri işaretli olarak gelir; yalnızca düzeltme yapmanız yeterlidir.":
        "Required courses of earlier semesters come already ticked; you only need to correct them.",
    # bölüm penceresi
    "Kurulum": "Setup",
    "Yandal": "Minor",
    "— bölüm seçiniz —": "— choose a programme —",
    "— ÇAP bölümü seçiniz —": "— choose a double major programme —",
    "— Yandal bölümü seçiniz —": "— choose a minor programme —",
    "Plan seçilmezse en güncel OBS planı kullanılır.": "If you don't choose a plan, the latest OBS plan is used.",
    "Yandal bölümü": "Minor programme",
    "Yandal planı": "Minor plan",
    "Kayıt yapılabilen program kodları": "Programme codes you can register with",
    "bölüm seçildiğinde burada görüntülenir": "shown here once you choose a programme",
    "Bir şubenin \"Dersi Alabilen Programlar\" listesinde bu kodlardan biri bulunuyorsa ders alınabilir. Kodlar "
    "yukarıdaki seçimlerden":
        "You can take a section if one of these codes is on its “Programmes that can take the course” list. The codes "
        "are",
    "olarak türetilir ve seçimler değiştiğinde güncellenir.":
        "worked out from the choices above and update when you change them.",
    "Ekstra program kodları": "Extra programme codes",
    "Yukarıdakilere": "Codes you can register with",
    "ek olarak": "in addition",
    "kayıt yapılabilen kodlar. Anadal, ÇAP ve yandal kodlarının buraya yazılması gerekmez. Kodları virgülle ayırınız.":
        "to the ones above. You don't need to enter your major, double major or minor codes here. Separate codes with "
        "commas.",
    "Bunlar da eklenebilir": "You could also add",
    "Aynı bölümün diğer dildeki programı. Yalnızca bu programa kayıt yapılabiliyorsa ekleyiniz;":
        "The same department's programme in the other language. Add it only if you can register with that programme;",
    "emin değilseniz eklemeyiniz": "if you aren't sure, leave it out",
    ". Aksi hâlde alınamayacak dersler alınabilir olarak gösterilebilir.":
        ". Otherwise courses you can't take may be shown as available.",
    "Bölüm seçilmedi": "No programme chosen",
    "İşaretlenecek ders listesi": "The list of courses to tick comes from",
    "bölümünüzün planından": "your programme's plan",
    "alınır; bölüm seçilmeden gösterilecek bir plan bulunmamaktadır.":
        "; there is no plan to show until you choose a programme.",
    "Program seçimini aç": "Choose a programme",
    # yarıyıl ve başarılan dersler
    "Yarıyıl bilgisi bulunmamaktadır.": "Your semester isn't set.",
    "Başarılan dersler de girilmediğinden yarıyıl çıkarılamamaktadır; öneri bu nedenle planın tüm dönemlerinden ders "
    "içermektedir. Otomatik seçimde yarıyıl, başarılan slotların en ileri döneminden çıkarılır; kayıt donduran veya "
    "yaz okuluna devam eden öğrencilerde sonuç farklı olabilir.":
        "It can't be worked out because your passed courses aren't entered either, so the suggestion mixes courses from "
        "every semester of the plan. The automatic option uses the latest semester you have passed courses in; it may "
        "be off if you froze your registration or attended summer school.",
    "Yarıyıl bilgisi girilmemiştir.": "Your semester isn't set.",
    "Bu nedenle aşağıdaki program, planın": "So the timetable below mixes courses from",
    "farklı döneminden ders içermektedir:": "different semesters of the plan:",
    "bu dönem için önerilen ders listesi değildir": "it isn't a recommended course load for this term",
    "Seçimden sonra “N. dönem + alttan” kipi açılır ve öneri bu yarıyıla göre oluşturulur.":
        "After you choose, “Semester N + retakes” opens and the suggestion follows that semester.",
    "dersler harf notu almaz — onlarda": "courses don't get a letter grade; for those use",
    "Bu işaretleme bir tahmindir:": "These ticks are a guess:",
    "başarılamayan dersin işaretini kaldırınız.": "untick any course you didn't pass.",
    "tüm işaretleri kaldır": "clear all ticks",
    # haftalık program
    "en az bekleme": "shortest gaps",
    "— zor ders sayısı yüksek; yükün dengelenmesi değerlendirilebilir":
        "— many hard courses; consider balancing the load",
    "ders için yalnızca ek sınav açılmıştır (ders saati yoktur):":
        "courses are open for the make-up exam only (no class hours):",
}
KALIPLAR = [
    (r"^(\S+) koduna açık (\d+) şube var$", "$2 sections are open to $1"),
    (r"^(\d+) ders işaretlendi\.$", "$1 courses ticked."),
    (r"^(\d+)\. yarıyılda olduğunuz belirtildiğinden 1–(\d+)\. yarıyılların zorunlu dersleri işaretlenmiştir\.$",
     "You said you are in semester $1, so the required courses of semesters 1–$2 are ticked."),
    (r"^dönemden (\d+) ·$", "semester ($1) ·"),
    (r"^dönemden (\d+)\. Liste alınabilecek derslerin tamamını gösterir;$",
     "semester ($1). The list shows every course you could take;"),
]
