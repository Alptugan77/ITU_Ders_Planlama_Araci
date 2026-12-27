"""Faz 261 — İngilizce arayüz, ÖRNEK ÖĞRENCİNİN DIŞINDAKİ öğrenciler.

Faz 162'nin ölçümü tek öğrenciyle (vitrin: 5. dönem, ÇAP'lı, notları girilmiş)
yapılıyordu. Birinci yarıyıl, notsuz, notu düşük, son sınıf ve ÇAP'sız öğrencide
çıkan ~300 metin Türkçe kalmıştı. Kaynakta `<b>` ile bölünen cümlelerin parçaları
ayrı düğüm: çevirileri art arda okununca cümle olacak şekilde yazıldı."""

TAM = {
    # ---- yenilik
    "İngilizce arayüz her öğrenci için tamamlandı, ders adları düzeldi":
        "The English version now covers every student, and course names are fixed",
    "Birinci yarıyıl, notu düşük ve son sınıf öğrencilerinin gördüğü yaklaşık 300 metin İngilizce ekranda da "
    "Türkçe kalıyordu. Katalogda bitişik yazılan 715 ders adı da düzeltildi: \"Lineer Cebirve Uygulamaları\" "
    "artık \"Lineer Cebir ve Uygulamaları\".":
        "About 300 texts shown to first-semester, struggling and final-year students were still in Turkish. "
        "715 course names that ran words together in the catalogue are fixed too: for example \"Lineer Cebirve Uygulamaları\" "
        "now has its space back.",
    "zayıf": "unlikely",      # yatay geçiş; "zor" zorluk etiketi ("hard")
    "Pt": "Mo", "Sa": "Tu", "Pe": "Th", "Cu": "Fr",
    "Kr": "Cr", "sa / ≈": "h / ≈", "Havuz:": "Pool:", "Kural": "This rule is defined in",
    # ---- aday listesi
    "Aday dersler": "Candidate courses",
    "Aday derslerde ara": "Search candidate courses",
    "programda": "in timetable",
    "programa ekle": "add to timetable",
    "Puan": "Score",
    "— neden?": "— why?",
    "toplam": "total",
    "sabah": "morning",
    "derecelendirilemedi": "not rated",
    "olağan yarıyılı dışı": "outside its usual semester",
    "geçmiş dönem: ortalama": "past term: average",
    "bütün şubeler dolu": "every section is full",
    "kontenjan izlenmeli": "watch the quota",
    "her dönem açılır": "offered every term",
    "ertelenebilir": "can wait",
    "Kontenjan ilan edilmemiş": "Quota not announced",
    "kontenjan doldu": "now full",
    "yeni şube": "new section",
    "yer açıldı": "seat opened",
    "şube kapandı": "section closed",
    "yalnız ek sınav açılmış": "extra exam only",
    "bu dönem yalnızca ek sınav şubesi açılmıştır; ders saati yoktur. Ek sınav hakkı azami öğrenim süresini "
    "dolduran öğrencilere tanınır (2547 s. Kanun m. 44/c)":
        "this term there is only an extra exam section, with no class hours. Extra exams are for students who have "
        "used up the maximum study period (Law 2547, Article 44/c)",
    # ---- ders penceresi
    "Anadal dersi": "Major course",
    "Resmî kaynaklarda:": "Official sources:",
    "Kaynak:": "Source:",
    "İTÜ OBS Ders Not Dağılımı": "ITU OBS grade distribution",
    "geçme aralığı": "pass rate range",
    "geçti": "passed",
    "ortalama": "average",
    "artıları ayır": "split plus grades",
    "artıları birleştir": "merge plus grades",
    "Okunabilirlik için": "For readability,",
    "artılı notlar temel harfle birlikte": "plus grades are counted with the base letter",
    "sayılmıştır (BA+ → BA). Ayrıntı üstteki düğmeyle görüntülenebilir;":
        "(BA+ → BA). Use the button above for details;",
    "ortalama her zaman 15 harf notundan": "the average always",
    "hesaplanır.": "uses all 15 letter grades.",
    "15 harf notu ayrı ayrı gösterilmektedir.": "All 15 letter grades are shown separately.",
    "birlikte (OBS, Türkçe ve İngilizce kodları ayırmamaktadır).":
        "together (OBS doesn't separate the Turkish and English codes).",
    "OBS toplamı": "OBS total",
    "; harf notlarının toplamı": "; sum of the letter grades",
    "⚠️ Veriler": "⚠️ The data is from a",
    "geçmiş": "past",
    "bir döneme aittir; öğretim üyesi, sınav ve kontenjan değişmiş olabilir. Bu bilgi öneri puanına":
        "term; the instructor, exams and quota may have changed. These numbers",
    ". Ortalama, aracın GNO ölçeğiyle hesaplanır:": " in the suggestion score. The average uses the tool's GPA scale:",
    "sıfır puandır.": "are worth zero points.",
    ", final sınavına girme koşulunu sağlayamayan öğrencileri gösterir (devamsızlık ya da vize/ödev barajı); "
    "tahmini zorlukta geçemeyenlere sayılır.":
        " marks students who couldn't sit the final (absences, or the midterm/homework minimum); the estimated "
        "difficulty counts them as not passing.",
    "VF geçemeyenlere sayılır": "VF counts as not passing",
    "(not tabanlı puan": "(score from grades alone:",
    "Ders başarılı/başarısız (BL/BZ) ile notlanmaktadır; harf notu ortalaması yoktur.":
        "The course is graded pass/fail (BL/BZ); it has no letter-grade average.",
    "bu saatlere uyan başka aday ders bulunmamaktadır": "no other candidate course fits these hours",
    # ---- boş saat penceresi
    "üst dönem": "from a later semester",
    "bu kipte önerilmez": "not suggested in this mode",
    "bu güne uyan aday ders bulunmamaktadır": "no candidate course fits this day",
    "yer açılması gerekir — bu saat civarı": "needs room — around this time",
    # ---- plandan işaretle
    "önceki yarıyıl bulunmadığından liste boş başlar. Yaz okulunda veya muafiyetle alınan ders varsa işaretleyiniz.":
        "there is no earlier semester, so the list starts empty. Tick any course you took in summer school or were "
        "exempted from.",
    "katalogda yok": "not in the catalogue",
    "Kredisi katalogda yok.": "Its credits aren't in the catalogue.",
    # ---- GNO ve kredi
    "GNO bilinmemektedir": "Your GPA isn't known",
    "; başarılan dersler henüz girilmemiştir. Dersler girildiğinde kredi sınırı değişebilir.":
        " because no passed courses have been added. The credit limit may change once you add them.",
    ". Başarılan dersler girilmiş, ancak hiçbirinin harf notu girilmemiştir; notu bilinmeyen ders ortalamaya katılmaz. "
    "Notlar transkript yapıştırılarak girildiğinde kredi sınırı değişebilir.":
        ". Your passed courses have no letter grades, and a course without a grade isn't in the average. The "
        "credit limit may change once you paste your transcript.",
    "transkript girilmedi;": "no transcript;",
    "harf notu girilmedi;": "no letter grades;",
    "en düşük band varsayıldı": "lowest band assumed",
    "Beklenen not": "Expected grade",
    "ortanca": "median",
    "Eski not ortalamadan düşülür; son alınan not geçerlidir":
        "The old grade leaves the average; the last grade counts",
    "bu dönem yeterli değil": "not enough this term",
    "ulaşılamaz": "out of reach",
    "Bu dönem: tüm dersler AA olsa bile ortalama en fazla": "This term: even with AA in every course the average is at most",
    "olur; eşiğe birden fazla dönemde ulaşılabilir.": "; reaching the threshold can take more than one term.",
    "— kalan derslerin tümü AA olsa bile ortalama en fazla": "— even with AA in every remaining course the average is at most",
    "olur; danışmanınızla görüşmeniz önerilir.": "; talk to your adviser.",
    "kredi):": "credits):",
    "Kredisi bilinmeyen": "Not in the average:",
    "ders ortalamaya katılmadı (": "courses with unknown credits (",
    "dersin notu": "courses are",
    "şartlı geçer": "conditional passes",
    "aralığında (DC+…DD):": "(DC+…DD):",
    "tamamlanmış sayılır": "count as completed",
    "; şart, mezuniyette genel ortalamanın": "; the condition is a GPA of at least",
    "düzeyine ulaşmış olmasıdır (MADDE 20/2-b + MADDE 31/1).": "at graduation (Articles 20/2-b and 31/1).",
    "Mevcut ortalama bu değerin altındadır.": "Your GPA is below that now.",
    "Mevcut durumda bu şart karşılanmaktadır.": "You meet this condition now.",
    "Kredisi katalogda bulunamayan": "There are",
    "başarılı ders bulunmaktadır (": "passed courses whose credits aren't in the catalogue (",
    "). Bu dersler": "). They",
    "olarak sayıldığından eşiğe uzaklık olduğundan fazla görünebilir.":
        "are counted, so the threshold may look further away than it is.",
    "şart sağlandı": "condition met",
    "— dönem sınırının 25 krediye çıkması": "— term limit rising to 25 credits",
    "— Yandal başvurusu": "— minor application",
    "— ÇAP başvurusu": "— double major application",
    "Başvuru sırasında anadal not ortalaması en az 2.50 (ve o yarıyıla kadarki tüm dersler başarılmış olmalı). · "
    "ÇAP/Yandal Yönergesi Madde 22/a":
        "A major GPA of at least 2.50 when you apply (with every course up to that semester passed). · "
        "Double Major/Minor Directive, Article 22/a",
    "Başvuru sırasında anadal not ortalamasının en az 3.00 olması. · ÇAP/Yandal Yönergesi Madde 15":
        "A major GPA of at least 3.00 when you apply. · Double Major/Minor Directive, Article 15",
    "Katalogda bazı dersler için ayrıca": "Some courses in the catalogue also have a",
    "kredi koşulu": "credit requirement",
    "ilan edilmiştir (95 / 60 / 30 kredi). Hangi koşulların sağlandığı, transkript girildikten sonra görüntülenir.":
        "(95 / 60 / 30 credits). Add your transcript to see which ones you meet.",
    "Katalogda bu": "In the catalogue these",
    "ders için ayrıca kredi koşulu ilan edilmiştir; koşul şu anda": "courses have their own credit requirement, which is",
    "sağlanmadığından": "not met",
    "bu dersler önerilere dahil edilmemiştir:": "yet, so they aren't suggested:",
    "Kaynak: İTÜ Helper ders kataloğu, “Sınıf Kısıtı” sütunu · ⚠ sütundaki değerler (30, 60, 95) kredi koşulu olarak "
    "yorumlanmıştır; danışmanınızla doğrulayınız.":
        "Source: ITU Helper course catalogue, class restriction column · ⚠ the values in that column (30, 60, 95) are read "
        "as credit requirements; check with your adviser.",
    "Bu havuzun kategorisi (MT, TM, ITB…) kaynakta yazmamaktadır": "The source doesn't give this pool's category (MT, TM, ITB…)",
    "İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 14/4 ve 31/1":
        "ITU Undergraduate Education Regulation, Articles 14/4 and 31/1",
    "Notu girilmemiş": "Not in the average:",
    # ---- not yükseltme penceresi
    "Yalnız tekrarla ulaşılamıyor": "Can't be reached by retaking alone",
    "Mevcut GNO:": "Current GPA:",
    "Tekrarla tavan GNO:": "Highest GPA by retaking:",
    "· Kümülatif": "· Cumulative",
    # ---- ilerleme
    "İlerleme bilinmemektedir": "Your progress isn't known",
    "; başarılan dersler girilmemiştir. Aşağıdaki sayılar kalan dersleri değil,":
        " because no passed courses have been added. The numbers below show",
    "planın tamamını": "the whole plan",
    "göstermektedir.": ", not what is left.",
    "Başarılan dersler girilmedi": "No passed courses added",
    "planda slot": "slots in the plan",
    "plan kaynağı: İTÜ Helper": "plan source: ITU Helper",
    "AKTS) dolarsa": "ECTS) are filled",
    "akts": "ects",
    "yuva": "slots",
    # ---- denklik
    "Denklik": "Equivalence",
    "Denk dersler": "Equivalent courses",
    "gereken": "needed",
    "Bu dönem açılan denk dersler": "Equivalent courses offered this term",
    "Aday havuzunda değildir; bilgi amaçlıdır": "Not in the candidate list; shown for information",
    "Şube, OBS'de programlarınızın (anadal veya ÇAP/yandal) alabileceği şube olarak listelenmiştir":
        "OBS lists this section as open to your programs (major, double major or minor)",
    "dilekçesiz": "no petition",
    "OBS resmî ders denkliği": "Official OBS course equivalence",
    "OBS resmî ders denkliği —": "Official OBS course equivalence —",
    "başka bölümden": "from another department",
    "; şubesi programınıza açık (dilekçe gerekmez), ancak":
        "; its section is open to your program (no petition needed), but",
    "OBS resmî ders denkliği; şubesi programınıza açık (dilekçe gerekmez), ancak":
        "Official OBS course equivalence; its section is open to your program (no petition needed), but",
    "; şubesi programınıza açık olduğundan": "; its section is open to your program, so",
    "OBS resmî ders denkliği; şubesi programınıza açık olduğundan":
        "Official OBS course equivalence; its section is open to your program, so",
    "şartları sağlanmadığından bu dönem alınamaz": "you can't take it this term because its requirements aren't met",
    "dilekçe gerekmez": "no petition is needed",
    "bu dönem alınamaz": "can't be taken this term",
    ". Danışmanınızla doğrulayınız.": ". Check with your adviser.",
    "— denkliği bu dönem açık, ancak şartları sağlanmamaktadır:":
        "— an equivalent is offered this term, but its requirements aren't met:",
    "— yerine bu açık ders alınabilir:": "— this open course can be taken instead:",
    # ---- yol haritası
    "plandaki bitişle aynı ✓": "same as in the plan ✓",
    "Bitiş tahmini yapılamamaktadır.": "The finish term can't be estimated.",
    "hesaplanamadı": "couldn't be calculated",
    "; bu nedenle bitiş hesaplanamamıştır:": ", so the finish term couldn't be calculated:",
    "zor ders — yük yoğun olabilir": "hard courses — the load may be heavy",
    "seçmeli havuz — ders seçimi öğrenciye aittir": "elective pool — you choose the course",
    "geçmişte Güz'de de verildi": "also given in Fall in the past",
    "geçmişte Bahar'da da verildi": "also given in Spring in the past",
    "geçen Güz'de de açıldı": "also offered last fall",
    "geçen Bahar'da da açıldı": "also offered last spring",
    "Plan farklı bir yarıyıl belirtmektedir; ders geçmişte bu yarıyılda da açılmıştır":
        "The plan names a different semester, but the course was also given in this one in the past",
    "Plan farklı bir yarıyıl belirtmektedir; bu yarıyılın en son programında da şubesi vardı":
        "The plan names a different semester, but the course also had a section the last time this one was scheduled",
    "tamamı": "the whole plan",
    "kalan ders olarak sayılacağından hatalı bir bitiş tarihi hesaplanır.":
        "would count as remaining, so the finish date would be wrong.",
    "yarıyılda olduğunuz belirtilmiş, ancak başarılan dersler girilmemiştir. Bu durumda planın":
        "is set as your semester, but no passed courses have been added. As it stands",
    "Bu dönem: hiçbir ders (program boş) alınmış kabul edilmiştir.": "This term: no courses (the timetable is empty) are taken as passed.",
    "Planlanan her dersin ilk denemede başarıyla tamamlanacağı varsayılmıştır.":
        "Every planned course is assumed to be passed on the first try.",
    "Derslerin, plandaki dönemin yarıyılında açılacağı varsayılmıştır (tek dönem: Güz, çift dönem: Bahar); ÇAP/yandal "
    "dersinin yarıyılı ilgili programın lisans planından alınmıştır. Bu dönem şubesi bulunan dersin bu yarıyılda da "
    "açılacağı kabul edilmiştir.":
        "Courses are assumed to be offered in the semester the plan gives (odd: Fall, even: Spring); for double major "
        "and minor courses it comes from that program's own plan. A course with a section this term is taken to be "
        "offered in this season too.",
    **{a: b for bas, ing in ((
        "Öncelik: programların birlikte en kısa sürede tamamlanması. Dersler üç farklı sırayla (en uzun önşart zinciri önce, "
        "anadal önce, ikinci program önce) yerleştirilmiş; en geç biten programı en erkene alan yerleşim seçilmiştir.",
        "Priority: finish both programs as soon as possible. Courses were placed in three orders (longest prerequisite chain "
        "first, major first, second program first) and the layout where the later program ends earliest was chosen."), (
        "Öncelik: anadal. Dersler üç farklı sırayla (en uzun önşart zinciri önce, anadal önce, ikinci program önce) "
        "yerleştirilmiş; anadalı en erken bitiren yerleşim seçilmiş, eşitlik durumunda ikinci programı en erken bitiren "
        "tercih edilmiştir.",
        "Priority: the major. Courses were placed in three orders (longest prerequisite chain first, major first, second "
        "program first) and the layout that ends the major earliest was chosen; ties go to the one that ends the second "
        "program earliest.")) for a, b in ((bas, ing), (
            bas + " ÇAP yarıyıl kredi tabanı her sırada uygulanmıştır.",
            ing + " The double major semester minimum was applied in every order."))},
    "Bu döneme yerleştirilen ders bulunmamaktadır; kalan dersler bu yarıyılda açılmamakta veya önşartları henüz "
    "tamamlanmamaktadır.":
        "No course is placed in this term; the remaining ones aren't offered this semester or their prerequisites aren't "
        "complete yet.",
    "sa/hafta ders": "h/week of classes",
    "Seçmeli havuzdan hangi dersin seçileceği bilinmediğinden havuz dersleri için önşart aranmamıştır.":
        "Elective pools aren't checked for prerequisites, because it isn't known which course you'll choose.",
    "Derslerin yanındaki “geçmişte” bilgisi OBS not dağılımından türetilmiştir; yalnızca not açıklanmış dönemleri "
    "gösterir ve az öğrencili dönem çoğunlukla tekrar veya bütünleme sınıfıdır. Doğruluğu belirsizdir: dersin ileride "
    "aynı dönemlerde açılacağı kesin değildir.":
        "The “past terms” next to a course come from the OBS grade distribution. They cover only terms with published "
        "grades, and a term with few students is usually a repeat class. They don't guarantee when the course will be "
        "offered next.",
    "Planlanan İngilizce derslerle toplam oran": "With the planned English courses the total reaches",
    "seviyesine ulaşmaktadır (%30 sınırı için en az": "(for the 30% minimum you need at least",
    "kredi daha İngilizce ders seçmeniz gerekir).": "more credits of English courses).",
    # ---- program, kayıt, görüşme, takvim
    "Programa yükle": "Load into the timetable",
    "Kayıtlı": "Saved",
    "Kaydedilen": "Saved",
    "saati ilan edilmemiş": "no time announced",
    "tek kampüs": "one campus",
    "boş": "free",
    "Programlar yan yana": "Timetables side by side",
    "en hafif": "lightest",
    "eklenmez": "aren't included",
    "Hafta": "Week",
    "sa hedef": "h target",
    "Not senaryosu": "Grade scenario",
    "eylem": "action",
    "Kontroller": "Checks",
    "Katalog": "Catalogue",
    "(beyan) ·": "(declared) ·",
    "anadal · ikinci program yok ·": "major · no second program ·",
    "Dilekçe gerektiren bir durum bulunmamaktadır.": "Nothing needs a petition.",
    "transkript girilmediğinden sınır bilinmemektedir": "the limit isn't known without a transcript",
    "harf notu girilmediğinden sınır bilinmemektedir": "the limit isn't known without letter grades",
    "geldi bir artır": "attended: add one",
    "geldi bir azalt": "attended: remove one",
    "gelmedi bir artır": "absent: add one",
    "gelmedi bir azalt": "absent: remove one",
    "yerleşkelere göre yemek saatleri · yeni sekmede açılır": "meal times by campus · opens in a new tab",
    "Etkinlik başlığı": "Event title",
    "Başlık (örn. 1. Vize)": "Title (e.g. Midterm 1)",
    "Haftalık dersler (İTÜ akademik takvimindeki resmî tatiller otomatik hariç tutulur), final sınavları, akademik "
    "takvim tarihleri ve kişisel vize/teslim tarihleriniz tek":
        "Weekly classes (public holidays in the ITU academic calendar are left out), final exams, academic calendar dates "
        "and your own midterm and due dates go into a single",
    "dosyasına aktarılır.": "file.",
    "Henüz kişisel vize, ödev veya teslim tarihi eklenmemiştir.": "No midterm, homework or due dates added yet.",
    # ---- tercihler
    "Tercih edilen öğretim üyeleri": "Preferred instructors",
    "Tercih edilmeyen öğretim üyeleri": "Instructors to avoid",
    "Kaydetmeden dene": "Try without saving",
    "Aday derslerin": "Of the candidate courses'",
    "yüz yüze ders saatinden": "in-person class hours,",
    "tanesinde bina/kampüs ilan edilmemiştir; bu tercih söz konusu saatlerde uygulanamaz.":
        "have no building or campus announced; this preference can't apply to those hours.",
    # ---- haftalık program ve denklik önerileri
    "ders şubeleri başka programlara ayrılmıştır:": "courses have sections only for other programs:",
    "boş yer · çakışmıyor": "free seats · no clash",
    "boş şubeye geç": "switch to an open section",
    "bu saate uygun": "fits this time",
    "Karşılaştırılacak ikinci bir program bulunmamaktadır.": "There is no second timetable to compare.",
    "Harita, yönetmeliğin izin verdiği en yüksek yükle (": "The roadmap uses the highest load the regulation allows (",
    "kredi) kurulmuştur; bu yoğunlukta dönemler gerçekçi olmayabilir. Daha düşük bir değer girip planlama yükü olarak "
    "kaydedebilirsiniz.":
        "credits); terms that full may not be realistic. You can enter a lower value and save it as your planning load.",
    "Saat çakışması nedeniyle bu döneme konamadı:": "Couldn't go in this term because of a time clash:",
    "Bu programın planı katalogda bulunamadı; ilerleme ve taban hesaplanamıyor.":
        "This program's plan isn't in the catalogue, so progress and the credit minimum can't be calculated.",
    "planı yok": "no plan",
    "Sayılabilecek dersler": "Courses that may count",
    "Daha önce alınmış olabilecek dersler": "Courses you may already have",
    "düşük güven": "low confidence",
    "Kredisi, AKTS'si ya da dili farklı dersler çoğunlukla denk sayılmaz. Uygulamadan önce":
        "Courses with different credits, ECTS or language usually don't count as equivalent. Before you apply one, check",
    "İTÜ'nün resmî denklik listesine": "ITU's official equivalence list",
    "bakınız ya da danışmanınıza sorunuz.": "or ask your adviser.",
    "Uygulanan denklikler": "Applied equivalences are stored in",
    "dosyasına yazılır; bu dosyada görüntülenebilir ve silinebilir.": "; you can view and delete them there.",
    "İTÜ'nün yayınladığı resmî ders denklikleri · yeni sekmede açılır":
        "ITU's published course equivalences · opens in a new tab",
    "şubeleri programa kapalı": "sections closed to your program",
    "Denetlenebilen şartlar sağlanmaktadır.": "The conditions the tool can check are met.",
    "ÖSYM yerleştirme puanı, kontenjan sıralaması ve İngilizce yeterlik belgesi kurum tarafından ayrıca doğrulanır "
    "(yukarıda “—”).":
        "The university checks the ÖSYM placement score, the quota ranking and the English certificate itself (“—” above).",
    "Anadal GNO'su 2.00 altına düşen öğrencinin yandal kaydı silinir. · ÇAP/Yandal Yönergesi Madde 27/c":
        "A minor is cancelled if the major GPA falls below 2.00. · Double Major/Minor Directive, Article 27/c",
    "her durumda ✓": "in any case ✓",
    "Devam": "To continue",
    # ---- başvuru ve mezuniyet
    "— Plan dersleri:": "— Plan courses:",
    "Başarılan dersler girildiğinde GNO şartı hesaplanır.": "The GPA condition is checked once you add passed courses.",
    "Başvuru kredi aralığı": "Credit range for applying",
    "Hedef programın İngilizce hazırlık/yeterlilik şartı ÖİDB tarafından ayrıca denetlenir.":
        "Student Affairs (ÖİDB) checks the target program's English requirement separately.",
    "Kurum içi yatay geçiş asgari GNO": "Minimum GPA for an internal transfer",
    "Kurum içi yatay geçişte yerleşilen yılki ÖSYM taban puanı ve bölüm kontenjanı aranır; bu araçtan doğrulanamaz.":
        "An internal transfer also needs the ÖSYM base score of your entry year and an open quota; the tool can't check these.",
    "Sayılan ders": "Transferable courses",
    "Yönergedeki şartlar mevcut durumunuzla karşılaştırılmaktadır. Başvuru kararı ilgili bölüme aittir; bu ekran "
    "yalnızca hazırlık amaçlıdır.":
        "The directive's conditions are compared with your record. The department decides; this screen only helps you prepare.",
    "· Lisans Yönetmeliği MADDE 12; YÖK Yatay Geçiş Yönetmeliği (RG 24/4/2010-27561) ve İTÜ Senato esasları":
        "· Undergraduate Regulation, Article 12; YÖK Transfer Regulation (Official Gazette 24/4/2010-27561) and ITU Senate rules",
    "ÖSYM / YKS merkezi yerleştirme puanı ve kontenjan şartı": "ÖSYM / YKS placement score and quota",
    "İngilizce yeterlilik şartı (%30 / %100 İngilizce programlar)": "English proficiency (30% / 100% English programs)",
    "Şartların hiçbiri değerlendirilememektedir.": "None of the conditions can be checked yet.",
    "Zorunlu staj günü": "Compulsory internship days",
    "Bu dönem seçili dersleri dahil et (": "Include the courses selected this term (",
    "ders)": "courses)",
    "Başarılan:": "Passed:",
    "Not girilmediği için GNO hesaplanamıyor · İTÜ Lisans Eğitim ve Öğretim Yönetmeliği MADDE 31/1":
        "The GPA can't be calculated without grades · ITU Undergraduate Education Regulation, Article 31/1",
    # ---- cihazlar arası aktarım
    "https://…#sync=v1.… veya v1.…": "https://…#sync=v1.… or v1.…",
    "Transkriptiniz, programlarınız ve tarayıcı kayıtlarınız": "Your transcript, timetables and browser data are encrypted",
    "yalnızca bu tarayıcıda": "only in this browser",
    "parolanızla (AES-256-GCM) şifrelenir; sunucuya gönderilmez.": "with your password (AES-256-GCM); nothing is sent to the server.",
    "Mevcut:": "Now:",
    "seçili CRN": "selected CRNs",
}

_Y = {"Güz": "Fall", "Bahar": "Spring", "Yaz": "Summer"}
KALIPLAR: list = [
    # ---- aday listesi ve ders penceresi
    (r"^1 aday$", "1 candidate"),
    (r"^(\d+) aday$", "$1 candidates"),
    (r"^ZORUNLU (\d+(?:/\d+)?)$", "REQUIRED $1"),
    (r"^(.+) — en az$", "$1: at least"),
    (r"^1 şube$", "1 section"),
    (r"^(\d+) şube$", "$1 sections"),
    (r"^(\S+ \S+) yerine$", "in place of $1"),
    (r"^(\S+ \S+) yerine \(resmî denklik, dilekçesiz\)$", "in place of $1 (official equivalent, no petition)"),
    # Bileşik metinde ", " ayracı parantezin içinden böler.
    (r"^(\S+ \S+) yerine \(resmî denklik$", "in place of $1 (official equivalent"),
    (r"^dilekçesiz\)$", "no petition)"),
    (r"^(\S+ \S+) yerine \(resmî denklik\)$", "in place of $1 (official equivalent)"),
    (r"^(\S+ \S+) istek listesine ekle$", "add $1 to the wish list"),
    (r"^Plandaki (\S+ \S+) dersinin resmî denkliği; şubesi programınıza açık olduğundan dilekçe gerekmez\. "
     r"Bu ders geçilince (\S+ \S+) yuvası dolar\.$",
     "Official equivalent of $1 in your plan; its section is open to your program, so no petition is needed. "
     "Passing it fills the $2 slot."),
    (r"^· %([\d.]+) geçti · AA %([\d.]+) · n=(\d+) \((\d{4}-\d{4}) Güz\)( ·)?$", "· $1% passed · AA $2% · n=$3 ($4 Fall)$5"),
    (r"^· %([\d.]+) geçti · AA %([\d.]+) · n=(\d+) \((\d{4}-\d{4}) Bahar\)( ·)?$", "· $1% passed · AA $2% · n=$3 ($4 Spring)$5"),
    (r"^· %([\d.]+) geçti · AA %([\d.]+) · n=(\d+) \((\d{4}-\d{4}) Yaz\)( ·)?$", "· $1% passed · AA $2% · n=$3 ($4 Summer)$5"),
    (r"^· %([\d.]+) geçti · n=(\d+) \((\d{4}-\d{4}) Güz\)( ·)?$", "· $1% passed · n=$2 ($3 Fall)$4"),
    (r"^· %([\d.]+) geçti · n=(\d+) \((\d{4}-\d{4}) Bahar\)( ·)?$", "· $1% passed · n=$2 ($3 Spring)$4"),
    (r"^· %([\d.]+) geçti · n=(\d+) \((\d{4}-\d{4}) Yaz\)( ·)?$", "· $1% passed · n=$2 ($3 Summer)$4"),
    (r"^ort\. ([\d.]+|—)$", "avg $1"),
    (r"^havuz: (.+)$", "pool: $1"),
    (r"^1 şube daha bulunmaktadır; ancak bu şubeler programla çakışmaktadır\.$",
     "There is 1 more section, but it clashes with your timetable."),
    (r"^(\d+) şube daha bulunmaktadır; ancak bu şubeler programla çakışmaktadır\.$",
     "There are $1 more sections, but they clash with your timetable."),
    (r"^; 1 öğrenci listelenen 15 harf notunun dışındadır \(BL/BZ/muafiyet olabilir\)\.$",
     "; 1 student isn't in the 15 listed letter grades (may be BL/BZ or exempt)."),
    (r"^; (\d+) öğrenci listelenen 15 harf notunun dışındadır \(BL/BZ/muafiyet olabilir\)\.$",
     "; $1 students aren't in the 15 listed letter grades (may be BL/BZ or exempt)."),
    (r"^AKTS \(tipik ders 5\) → genel puana$", "ECTS (typical course 5) → changes the overall score by"),
    (r"^AKTS \(tipik ders 5\) → genel puanı değiştirmez$", "ECTS (typical course 5) → doesn't change the overall score"),
    (r"^Dönemler arası eğilim \((\d+) dönem\)$", "Trend across terms ($1 terms)"),
    (r"^Olağan dönemlerde yalnızca (\d+) öğrenci vardır; derecelendirme için en az (\d+) gerekir\.$",
     "Regular terms had only $1 students; a rating needs at least $2."),
    (r"^birlikte \(OBS, Türkçe ve İngilizce kodları ayırmamaktadır\) · (\d+) döneme ait veri mevcut\.$",
     "together (OBS doesn't separate the Turkish and English codes) · data for $1 terms."),
    (r"^(\d\d:\d\d)'[dt][ea] bitiyor$", "ends at $1"),
    (r"^(\d+) şube listelenmiş, ancak saati, kontenjanı ve alabilecek programlar henüz ilan edilmemiştir$",
     "$1 section(s) listed, but the time, quota and allowed programs aren't announced yet"),
    # ---- boş saat penceresi: çıkarılacak dersler
    (r"^(\S+ \S+) \(aynı havuz\)$", "$1 (same pool)"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) günü, başka saatte uygun$", "$1, fits at another time"),
    (r"^yer açılması gerekir — (Pzt|Sal|Çar|Per|Cum|Cmt|Paz) günü$", "needs room — $1"),
    (r"^puan (-?\d+(?:\.\d+)?)$", "score $1"),
    # ---- yarıyıl, kredi, GNO
    (r"^(\d+)\. yarıyıldasınız;$", "You're in semester $1;"),
    (r"^GNO bilinmediğinden en fazla ([\d.]+) kredi \(genel sınır\)$", "GPA not known, so at most $1 credits (general limit)"),
    (r"^GNO bilinmediğinden en fazla ([\d.]+) kredi$", "GPA not known, so at most $1 credits"),
    (r"^GNO ([\d.]+) → en fazla ([\d.]+) kredi \(genel sınır\)$", "GPA $1 → at most $2 credits (general limit)"),
    (r"^GNO ([\d.]+) → en fazla ([\d.]+) kredi \(25 kredinin üzeri\)$", "GPA $1 → at most $2 credits (above 25 credits)"),
    (r"^dönem sınırının ([\d.]+) krediye çıkması$", "term limit rising to $1 credits"),
    (r"^— ÇAP başvurusu · dönem sınırının ([\d.]+) krediye çıkması$",
     "— double major application · term limit rising to $1 credits"),
    (r"^— dönem sınırının ([\d.]+) krediye çıkması$", "— term limit rising to $1 credits"),
    (r"^alt sınır ([\d.]+) kredi$", "minimum $1 credits"),
    (r"^alt sınır uygulanmaz \(birinci yarıyıl\)$", "no minimum (first semester)"),
    (r"^alt sınır uygulanmaz \(son sınıf\)$", "no minimum (final year)"),
    (r"^Mezuniyet ≥ ([\d.]+)( [✓✗⚠¹]+)?$", "Graduation ≥ $1$2"),
    (r"^Yandal başvurusu ≥ ([\d.]+)( [✓✗⚠¹]+)?$", "Minor application ≥ $1$2"),
    (r"^ÇAP başvurusu ≥ ([\d.]+)( [✓✗⚠¹]+)?$", "Double major application ≥ $1$2"),
    (r"^\(\+(\d+)\)\. Bu dersler$", "(+$1). They"),
    (r"^… ve (\d+) ders daha$", "… and $1 more courses"),
    (r"^tekrar · eski (\w\w\+?)$", "retake · old $1"),
    (r"^Hedef \(([\d.]+)\) tekrarlarla ulaşılabilir$", "The target ($1) can be reached by retaking"),
    (r"^(\w\w\+?) notunun altında tekrarlanabilecek ders bulunmamaktadır\.$", "No course below $1 can be retaken."),
    (r"^Genel GNO ≥ ([\d.]+)$", "Overall GPA ≥ $1"),
    # ---- başvuru ve mezuniyet
    (r"^GNO ([\d.]+) / yol gösterici alt sınır ([\d.]+) \(bölüme göre değişebilir\)$",
     "GPA $1 / guide minimum $2 (may vary by department)"),
    (r"^\(CRN (\d+)\) şubemin kontenjanı doludur ve programımla çakışmayan boş şube bulunmamaktadır; kontenjan açılması "
     r"için dilekçe verilebilir\.$",
     "(CRN $1): my section is full and no open section fits my timetable; a petition can ask for a seat."),
    (r"^\(CRN (\d+)\) şubelerimin kontenjanı doludur ve programımla çakışmayan boş şube bulunmamaktadır; kontenjan açılması "
     r"için dilekçe verilebilir\.$",
     "(CRN $1): my sections are full and no open section fits my timetable; a petition can ask for seats."),
    (r"^(\d+) aday · ilk (\d+) listeleniyor$", "$1 candidates · showing the first $2"),
    (r"^([\d.]+) → ([\d.]+) AKTS \((\d+) ders\)$", "$1 → $2 ECTS ($3 courses)"),
    (r"^([\d.]+) kredi / aralık ([\d.]+–[\d.]+)$", "$1 credits / range $2"),
    (r"^Transkript girilmediğinden bu şart değerlendirilememektedir\. Alt sınır: ([\d.]+)$",
     "Add your grades to check this. Minimum: $1"),
    (r"^Transkript girilmediğinden bu şart değerlendirilememektedir\. Aralık: ([\d.]+–[\d.]+)$",
     "Add your grades to check this. Range: $1"),
    (r"^(\d+) / (\d+) iş günü · Lisans Yönetmeliği MADDE 15/5, 31/1 \(staj\) ve 15/1-c, 18/1 \(95 kredi = 4\. sınıf; "
     r"Tasarım Projesi 7\./8\. yarıyıl\); iş günü fakülte staj esaslarında$",
     "$1 / $2 working days · Undergraduate Regulation, Articles 15/5 and 31/1 (internship), 15/1-c and 18/1 (95 credits = "
     "4th year; Design Project in semester 7 or 8); the number of days is in your faculty's internship rules"),
    (r"^\+(\d+) dönem dersi dahil$", "+$1 courses from this term included"),
    (r"^GNO < ([\d.]+) iken şartlı dersler \((.+)\) mezuniyete engeldir · MADDE 20/2-b \+ MADDE 31/1$",
     "Below a GPA of $1, conditional passes ($2) block graduation · Articles 20/2-b and 31/1"),
    (r"^Şartlı geçilen dersler \((\d+) ders\)$", "Conditional passes ($1 courses)"),
    (r"^Kişisel tarihleri ekle \((\d+)\)$", "Add your own dates ($1)"),
    # ---- kayıt günü, görüşme
    (r"^(\d+) şubede kontenjan mevcut \((.+) verisi; kayıt sırasında OBS'deki güncel sayıyı kontrol ediniz\)$",
     "$1 sections have seats (data from $2; check the current number on OBS when you register)"),
    (r"^hızlı doluyor \((\d+) taramada \+(\d+) kayıt\)$", "filling fast (+$2 students in $1 scans)"),
    (r"^/ 10 \((çok kolay|kolay|orta|zor|çok zor); (\d+) ders, ([\d.]+) AKTS; geçmiş not dağılımından\) · ders ortalaması$",
     "/ 10 ($1; $2 courses, $3 ECTS; from past grade distributions) · course average"),
    (r"^: (\d{4}-\d{4}) Güz \((\d+)\. yarıyıl\) — plandakiyle aynı$", ": $1 Fall (semester $2) — same as the plan"),
    (r"^: (\d{4}-\d{4}) Bahar \((\d+)\. yarıyıl\) — plandakiyle aynı$", ": $1 Spring (semester $2) — same as the plan"),
    (r"^: hesaplanamadı$", ": couldn't be calculated"),
    # ---- denklik
    (r"^önşart eksik: (.+) \(⚠ (\d+) kod katalogda yok; eski kod olabilir\)$",
     "missing prerequisite: $1 (⚠ $2 not in the catalogue; may be old codes)"),
    (r"^önşart eksik: (.+) — hiçbiri katalogda yok$", "missing prerequisite: $1 — none are in the catalogue"),
    (r"^önşart eksik: ([^—]+)$", "missing prerequisite: $1"),
    (r"^Bu dönem alınamaz — önşart eksik: (.+) \(⚠ (\d+) kod katalogda yok; eski kod olabilir\)\.$",
     "Can't be taken this term — missing prerequisite: $1 (⚠ $2 not in the catalogue; may be old codes)."),
    (r"^Bu dönem alınamaz — önşart eksik: (.+)\.$", "Can't be taken this term — missing prerequisite: $1."),
    # ---- yol haritası
    (r"^(\d+) ders yerleşmedi$", "$1 course(s) not placed"),
    (r"^(\d+) ders yerleştirilemedi$", "$1 course(s) couldn't be placed"),
    (r"^AKTS · kaydedilen program \((\d+) ders\)$", "ECTS · saved timetable ($1 courses)"),
    (r"^AKTS · açılıştaki ilk öneri \((\d+) ders\)$", "ECTS · the first suggestion ($1 courses)"),
    (r"^Bu dönem: kaydedilen program \((\d+) ders\) alınmış kabul edilmiştir\.$",
     "This term: the saved timetable ($1 courses) is taken as passed."),
    (r"^Bu dönem: açılıştaki ilk öneri \((\d+) ders\) alınmış kabul edilmiştir\.$",
     "This term: the first suggestion ($1 courses) is taken as passed."),
    *[(rf"^Her dönem en fazla ([\d.]+) kredi \({_n}\) alınacağı varsayılmıştır; GNO değiştiğinde sınır da değişebilir\.$",
       f"At most $1 credits per term ({_ne}) are assumed; the limit may change with your GPA.")
      for _n, _ne in (("mevcut sınır", "your current limit"), ("kaydedilen planlama yükü", "your saved planning load"),
                      ("senaryo", "scenario"))],
    (r"^Meşgul saatleriniz \(haftada (\d+) saat, Pzt–Cum 08:30–17:30 içinde\) dikkate alınmıştır: bu saatlerle çakışan "
     r"şubeler sayılmamış, her dönemin ders saati kalan boş saatlere sığdırılmıştır\.$",
     "Your busy hours ($1 hours a week, within Mon–Fri 08:30–17:30) are considered: sections that clash with them aren't "
     "counted, and each term's class hours fit into the remaining free time."),
    (r"^(\d+) dersin önşartı planlarında olmayan derslerden \((.+)\); bu derslerin başarıldığı, muaf olunduğu veya başka bir "
     r"kodla alındığı varsayılmıştır\. Aksi durumda transkripte eklenmesi veya danışmana danışılması önerilir\.$",
     "$1 courses need courses outside your plans ($2); these are assumed to be passed, exempted or taken under another code. "
     "If not, add them to your transcript or ask your adviser."),
    (r"^(\d+) dönem boş bırakılmıştır \(Erasmus/staj/izin\): bu dönemlerde İTÜ dersi planlanmamış ve dönemler yarıyıl sayısına "
     r"dahil edilmiştir\. Kayıt dondurma yarıyıl sayısına dahil edilmeyebilir; yurt dışında alınan derslerin denkliği bu hesapta "
     r"yer almamaktadır\.$",
     "$1 term(s) are left empty (Erasmus, internship or leave): no ITU courses are planned there, and they count as semesters. "
     "Frozen enrollment may not count; the equivalence of courses taken abroad isn't in this calculation."),
    (r"^Her döneme en çok (\d+) zor ders \(tahmini zorluk 10 üzerinden 6 ve üstü\) konmuştur; fazlası sonraki uygun döneme "
     r"bırakılmıştır\. Zorluk geçmiş not dağılımından tahmindir; zorluğu bilinmeyen dersler ve seçmeli havuzlar sınıra "
     r"sayılmamıştır\.$",
     "At most $1 hard courses (estimated difficulty 6 or more out of 10) go in each term; the rest move to the next suitable "
     "term. Difficulty is estimated from past grades; courses with unknown difficulty and elective pools don't count."),
    (r"^⚠ (\d+) dersin açıldığı yarıyıl hiçbir planda ve geçmiş not dağılımında bulunamamıştır; bu derslerin her dönem açılacağı "
     r"varsayılmıştır\.$",
     "⚠ For $1 courses no plan or past grade distribution shows the semester; they are assumed to be offered every term."),
    (r"^Planlı yaz okulu \((.+)\): her yaz en çok ([\d.]+) kredi alınacağı varsayılmıştır; geçmişte yaz okulunda açıldığı "
     r"bilinen dersler önceliklidir\.$",
     "Planned summer school ($1): at most $2 credits each summer are assumed; courses known to have been given in summer come "
     "first."),
    (r"^Planlı yaz okulu \((.+)\): her yaz en çok ([\d.]+) kredi alınacağı varsayılmıştır; geçmişte yaz okulunda açıldığı "
     r"bilinen dersler önceliklidir\. ⚠ (\d+) dersin geçmiş yaz okulu kaydı bulunmamaktadır; açılıp açılmayacağı kesin "
     r"değildir\.$",
     "Planned summer school ($1): at most $2 credits each summer are assumed; courses known to have been given in summer come "
     "first. ⚠ $3 courses have no past summer record; they may not be offered."),
    (r"^(\d+) aday · plandaki tüm açık dersler$", "$1 candidates · all open courses in the plan"),
    (r"^Mevcut sınır: ([\d.]+) kredi$", "Current limit: $1 credits"),
    (r"^(\d+) dersin açıldığı yarıyıl geçmiş not dağılımından belirlenmiştir: yalnızca düzenli bir sınıfın \(en az (\d+) "
     r"öğrenci ve o yılın en kalabalık yarıyılının %(\d+)'[iıuü]\) bulunduğu yarıyıl esas alınmıştır\. Dersin geçen yıl "
     r"açılmış olması bu yıl da açılacağı anlamına gelmez\.$",
     "For $1 courses the semester comes from past grade distributions: only semesters with a regular class count (at least "
     "$2 students, plus $3% of that year's largest class). A course given last year isn't certain to be given this year."),
    (r"^önşartın istediği not sağlanmamaktadır: (\S+ \S+) \(en az (\w\w\+?), kayıtlı not (\w\w\+?)\)\. Notu girilmemiş ders DD "
     r"sayılır; notunuzu girerseniz harita yeniden hesaplanır$",
     "the grade the prerequisite needs isn't met: $1 (at least $2, your grade $3). A course without a grade counts as DD; "
     "add your grade to recalculate the roadmap"),
    (r"^\((\S+ \S+) ile aynı saatte\)(,?)$", "(same time as $1)$2"),
    (r"^\((\S+ \S+, \S+ \S+) ile aynı saatte\)(,?)$", "(same time as $1)$2"),
    # ---- program kartları ve ızgara
    (r"^(\d\d:\d\d) başlıyor$", "starts at $1"),
    (r"^boş şube: (\d+)$", "open section: $1"),
    (r"^(\d+) şube bulunmaktadır; yalnızca ([A-Z, ]+) alabilir$", "$1 section(s), only for $2"),
    (r"^plan (\w+) öğrencileri için ilan edilmiştir; plan seçilmezse en güncel olanı kullanılır\.$",
     "plans are for $1 students; if you don't pick one, the newest is used."),
    (r"^Yandal'a devam ≥ ([\d.]+)( [✓✗⚠¹]+)?$", "Keeping the minor ≥ $1$2"),
    (r"^Öneri (\d+) = Izgaradaki$", "Suggestion $1 = On the grid"),
    (r"^Öneri (\d+) = Kaydedilen$", "Suggestion $1 = Saved"),
    (r"^Öneri (\d+) = Izgaradaki = Kaydedilen$", "Suggestion $1 = On the grid = Saved"),
    (r"^Izgaradaki = Kaydedilen$", "On the grid = Saved"),
    (r"^(\d+) dönemlik \((\d+)\. dönem\)$", "$1 from semester $2"),
    (r"^0 alttan \((.+?)\. dönem\)$", "none from earlier semesters ($1)"),
    (r"^(\d+) alttan \((.+?)\. dönem\)$", "$1 from earlier semesters ($2)"),
    (r"^(\d+) çevrimiçi$", "$1 online"),
    (r"^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz) boş$", "$1 free"),
    (r"^ızgaraya yüklemek için tıklayınız$", "click to load it into the grid"),
    (r"^derslik OBS'de bildirilmemiş$", "room not given on OBS"),
    (r"^derslik (\S+)$", "room $1"),
    (r"^saat ilan edilmemiş$", "no time announced"),
    (r"^Adın bir kısmı yeterlidir; adları virgülle ayırınız\. ⚠️ (\d+) şubenin (\d+)'\S+ öğretim üyesi ilan edilmemiştir; bu "
     r"şubeler tercih puanını etkilemez\.$",
     "Part of a name is enough; separate names with commas. ⚠️ $2 of $1 sections have no instructor announced; they don't "
     "affect the preference score."),
]

# Seçmeli havuz adları ("8.yy Seçime Bağlı Ders II (MT)"); planlardaki Türkçe havuz adlarının çoğu bu biçimde.
for _b, _bi in (("(?:Seçime Bağlı|Seçmeli)", "elective"), ("Sınırlı (?:Seçime Bağlı|Seçmeli)", "restricted elective"),
                ("Serbest (?:Seçime Bağlı|Seçmeli)", "free elective")):
    for _h, _he in (("", ""), ("havuz: ", "pool: ")):
        KALIPLAR[:0] = [(rf"^{_h}Meslek Seçmeli \((\w+)\)$", f"{_he}Professional elective ($1)")] if _bi == "elective" else []
        KALIPLAR[:0] = [
            (rf"^{_h}(\d+)\.? ?yy\.? ?{_b} Ders ?-?([IVX]+) ?\((\w+)\)$", f"{_he}semester $1 {_bi} $2 ($3)"),
            (rf"^{_h}(\d+)\.? ?yy\.? ?{_b} Ders *\((\w+)\)$", f"{_he}semester $1 {_bi} ($2)"),
            (rf"^{_h}{_b} Ders ?-?([IVX]+) ?\((\w+)\)$", f"{_he}{_bi} $1 ($2)"),
            (rf"^{_h}{_b} Ders *\((\w+)\)$", f"{_he}{_bi} ($1)")]

# Yerleşke geçişi uyarısı (04'teki `KAMPUS_ULASIM_TABLOSU` yolları).
_GEC = (r"^Önceki ders \((\S+ \S+)\) (\S+) yerleşkesinde, bu ders (\S+) yerleşkesinde; arada (\d+) dakika var\. Yerleşkeler "
        r"arası yol bu sürede yetişmeyebilir\.")
_GEC_EN = ("The previous class ($1) is on the $2 campus and this one is on the $3 campus, with $4 min in between. That may not "
           "be enough time to travel.")
KALIPLAR.append((_GEC + "$", _GEC_EN))
for _y, _ye in ((r"M2 Metro \+ yürüyüş", "M2 metro + walk"), (r"M2 Metro \(18 dk\) \+ yürüyüş", "M2 metro (18 min) + walk"),
                ("yürüyüş", "walk"), ("Taksim yürüyüş", "walk via Taksim"),
                ("Maçka Parkı / Teleferik", "Maçka Park / cable car"), (r"Marmaray \+ M2 Metro", "Marmaray + M2 metro")):
    KALIPLAR.append((_GEC + rf" Tahmini ulaşım \(doğrulanmamış\): {_y} · ~(\d+) dk\.$",
                     _GEC_EN + f" Estimated route (not verified): {_ye} · ~$5 min."))

# Hafta aralıkları: "28 Eylül–2 Ekim", "2–6 Kasım" (ay adı kalıp sonucunda çevriliyor).
_AY = "Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık"
KALIPLAR += [(rf"^(\d+) ({_AY})–(\d+) ({_AY})$", "$1 $2 – $3 $4"), (rf"^(\d+)–(\d+) ({_AY})$", "$1–$2 $3")]

# "Saat çakışması" varsayımı: bu dönemin mevsimi × öbür mevsimin verisi.
for _m, _e in _Y.items():
    _bas = (rf"^Saat çakışması: {_m} dönemlerinde bu dönemin şube saatleri esas alınarak her döneme çakışmasız bir programın "
            r"kurulabileceği dersler konmuştur \(ders saatlerinin yıldan yıla korunduğu varsayılmıştır\); ")
    _son = r"Kontenjan dikkate alınmamıştır\. Yaz okulu hesaba katılmamıştır\.$"
    _bas_en = (f"Time conflicts: in {_e} terms the roadmap uses this term's section times and places only courses that fit into "
               "a timetable without clashes (class times are assumed to stay the same from year to year). ")
    _son_en = "Quotas and summer school aren't considered."
    KALIPLAR.append((_bas + r"öbür yarıyılın saatleri bilinmediğinden orada denetlenmemiştir\. " + _son,
                     _bas_en + "The other semester's times aren't known, so it isn't checked. " + _son_en))
    for _m2, _e2 in _Y.items():
        KALIPLAR.append((_bas + rf"öbür yarıyılda en son şube saatleri \((\d{{4}}-\d{{4}}) {_m2}\) esas alınmıştır; bu "
                         r"şubeler yeni dönemde değişebilir\. " + _son,
                         _bas_en + f"The other semester uses its most recent section times ($1 {_e2}), which may change. " + _son_en))
