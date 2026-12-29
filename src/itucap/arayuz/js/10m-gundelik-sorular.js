/* ★★ FAZ 287 — GÜNDELİK SORULAR. Ölçüm (25.12.2026): 125 yeni sorunun 82'si
   cevapsızdı; "finaller ne zaman" gibi herkes için aynı olan sorular da "önce
   programınızı kaydedin" diye geri çevriliyordu.

   · `GUNDELIK_SORULAR` ve `DERS_GUNDELIK` öteki tablolardan ÖNCE bakılıyor.
   · `kayitsizCevap`: program kaydedilmemişken de söylenebilecek olanı
     söylüyor (takvim, yönetmelik kuralı), sonra derslerin girilmesini istiyor.
   · Kural 10d'deki gibi: tahmin yok. Yönetmelik cümlesi okunan maddeden,
     dış bilgi (ücret, kütüphane) İTÜ'nün sayfasından; sayfa düğmede. */
const disSayfa = (tr, en, k) => pencere(`${tr} ↗`, `${en} ↗`, () => window.open(DATA.links[k].url, "_blank", "noopener,noreferrer"));
const OKUNDU = iki2 => iki(`Kaynak: ${iki2[0]}, 25 Aralık 2026.`, `Source: ${iki2[1]}, 25 December 2026.`);
const ayarGit = () => gorunumeGit("setupbar", "Ayar'ı aç", "Open settings");
const aralik = (a, b) => sozcukle(aralikYazi(a, b));
/** `DIGER_TAKVIM`de türü `tur` olan, bitmemiş ilk kayıt. */
const siradakiDiger = (tur, k) => DIGER_TAKVIM.find(x => x[3] === tur && x[1] >= k);
/** Süren ya da sıradaki final dönemi: [kod, {final}]. */
const finalDonemi = k => ASIL_DONEMLER.find(([, t]) => t.final[1] >= k);

/* — tatil ve ders günü — */
const RESMI_TATIL = {"01-01": ["Yılbaşı", "New Year's Day"], "04-23": ["Ulusal Egemenlik ve Çocuk Bayramı", "National Sovereignty and Children's Day"],
  "05-01": ["Emek ve Dayanışma Günü", "Labor Day"], "05-19": ["Gençlik ve Spor Bayramı", "Youth and Sports Day"], "07-15": ["Demokrasi ve Millî Birlik Günü", "Democracy and National Unity Day"],
  "08-30": ["Zafer Bayramı", "Victory Day"], "10-29": ["Cumhuriyet Bayramı", "Republic Day"]};
/** @type {[RegExp, string][]} */
const TATIL_ADI = [[/ (yilbasi\S*|yeni yil|new year\S*)/, "01-01"], [/ (cocuk bayrami|children s day)/, "04-23"], [/ (isci bayrami|emek ve|labou?r day)/, "05-01"], [/ (genclik|youth)/, "05-19"],
  [/ (zafer bayrami|victory day)/, "08-30"], [/ (cumhuriyet bayrami|republic day)/, "10-29"]];
/** Sorudaki gün; "yılbaşı" gibi adıyla yazılmış tatil de. */
function takvimGunu(q, an){
  const ad = TATIL_ADI.find(([re]) => re.test(q));
  if(!ad) return soruGunu(q, an);
  const [ay, g] = ad[1].split("-").map(Number), d = new Date(an.tarih.getFullYear(), ay - 1, g, 12);
  if(gunKodu(d) < gunKodu(an.tarih)) d.setFullYear(d.getFullYear() + 1);
  return d;
}
function tatilAdi(t){
  const k = gunKodu(t), x = TATILLER.find(([a, b]) => a <= k && k <= b);
  if(x) return sozcukle(x[2]);
  const r = RESMI_TATIL[k.slice(5)];
  return r ? iki(r[0], r[1]) : "";
}
/** Bir günün takvimdeki yeri; program kaydedilmemişken de söylenebilir. */
function gunDurumu(t, tatilSorusu = false){
  const k = gunKodu(t), git = gorunumeGit("takvimSection", "Takvimi aç", "Open calendar"), g = gunluk(k), ad = tatilAdi(t);
  const Ad = ad && ad[0].toLocaleUpperCase(iki("tr", "en")) + ad.slice(1);
  if(ad) return {tatil: true, bas: iki(`${g} tatil: ${Ad}. Ders yapılmıyor.`, `${g} is a holiday: ${Ad}. No classes.`), satir: [], git};
  const x = ASIL_DONEMLER.find(([, d]) => d.bas <= k && k <= d.final[1]), son = haftaGunu(t) > 5;
  const evre = x && takvimDurumu(t, x[0]);
  const bas = !x ? iki(`${g} dönem dışında; ders yok.`, `${g} is outside the term, so there are no classes.`)
    : evre.tur === "ders" ? son ? tatilSorusu ? iki(`${g} resmî tatil değil, ama hafta sonu.`, `${g} isn't a public holiday, but it's a weekend.`) : iki(`${g} hafta sonu.`, `${g} is a weekend.`)
      : tatilSorusu ? iki(`Hayır, ${g} ders günü.`, `No, ${g} is a class day.`) : iki(`${g} ders günü.`, `${g} is a class day.`)
    : evre.tur === "final" ? iki(`${g} final döneminde; haftalık ders yok, sınav olabilir.`, `${g} is in the finals period: no weekly classes, but there may be exams.`)
    : iki(`${g}: dersler bitti, finaller başlamadı.`, `${g}: classes are over and finals haven't started.`);
  return {dersGunu: !!evre && evre.tur === "ders" && !son, bas, satir: [tatilSorusu ? iki("Dini bayramlar ayrıca ilan edilir.", "Religious holidays are announced separately.") : ""], git};
}
function tatilMiCevabi(q, an, liste){
  if(/ (ara|bahar) tatil\S*(?= )| (spring|fall|autumn|mid ?term) break(?= )/.test(q)){
    const x = TATILLER.find(([a, b, ad]) => b >= gunKodu(an.tarih) && /tatili?$/.test(ad) && b > a);
    return x ? {bas: `${sozcukle(x[2])[0].toLocaleUpperCase(iki("tr", "en")) + sozcukle(x[2]).slice(1)}: ${aralik(x[0], x[1])}.`, satir: [iki("O hafta ders yapılmıyor.", "There are no classes that week.")], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")} : null;
  }
  const t = takvimGunu(q, an), tatilSorusu = / (tatil|holiday)\S*(?= )/.test(q);
  if(!t) return null;
  const c = gunDurumu(t, tatilSorusu);
  /* "yarın ders var mı": tatil değilse öğrencinin kendi günü anlatılıyor. */
  return c.tatil || tatilSorusu ? c : !sinavListesi(liste, an.tarih).length ? KAYDET_CEVABI() : / okul| school/.test(q) ? gunCevabi(t, an, liste) : null;
}

/* — finaller, notlar, mazeret — */
function finalDonemiCevabi(q, an){
  const x = finalDonemi(gunKodu(an.tarih));
  if(!x) return YOK_TAKVIM();
  const t = x[1], m = DIGER_TAKVIM.find(y => y[3] === "mazeret" && y[0] > t.final[1]);
  return {bas: iki(`${donemAdi(x[0])} finalleri ${aralik(t.final[0], t.final[1])} arasında.`, `${donemAdi(x[0])} finals run ${aralik(t.final[0], t.final[1])}.`),
    satir: [m ? iki(`Mazeret sınavları ${aralik(m[0], m[1])}.`, `Make-up exams are ${aralik(m[0], m[1])}.`) : ""], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** Akademik takvimdeki "Notları Son Giriş Tarihi" satırı. */
function notIlaniCevabi(q, an){
  const x = siradakiDiger("not", gunKodu(an.tarih)), saat = x && (/\((\d\d:\d\d)\)/.exec(x[2]) || [])[1];
  if(!x) return YOK_TAKVIM();
  const d = donemAdi(/^Güz/.test(x[2]) ? "202710" : "202720");
  return {bas: iki(`${d} harf notlarının son giriş günü ${gunluk(x[0])}, saat ${saat}.`, `Instructors must enter ${d.toLowerCase()} letter grades by ${gunluk(x[0])}, ${saat}.`),
    satir: [iki("Öğretim üyesi notları daha erken de ilan edebilir. Mazeret ve bitirme sınavı notları da bu güne kadar girilir.", "They may announce them earlier. Grades of make-up and graduation project exams are due the same day."),
      iki("Notlarınız çıkınca transkriptinizi yeniden yüklerseniz öneriler güncellenir.", "Once your grades are out, upload your transcript again to update the suggestions.")], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** "final programı açıklandı mı". */
function finalProgramiCevabi(q, an, liste){
  const k = gunKodu(an.tarih), x = finalDonemi(k);
  const p = x && DIGER_TAKVIM.filter(y => y[3] === "program" && y[0] < x[1].final[0]).pop();
  if(!p) return null;
  const d = donemAdi(x[0]), l = finallerim(sinavListesi(liste, an.tarih), k, an.dk);
  return {bas: p[0] <= k ? iki(`Evet, ${d.toLocaleLowerCase("tr")} final programı ${gunluk(p[0])} ilan edildi.`, `Yes, the ${d.toLowerCase()} finals schedule came out on ${gunluk(p[0])}.`) : iki(`${d} final programı ${gunluk(p[0])} ilan edilecek.`, `The ${d.toLowerCase()} finals schedule comes out on ${gunluk(p[0])}.`),
    satir: [iki(`Finaller ${aralik(x[1].final[0], x[1].final[1])} arasında.`, `Finals run ${aralik(x[1].final[0], x[1].final[1])}.`), l.length ? iki(`İlk finaliniz ${l[0].p.cand.course}: ${finalYazi(l[0].f)}`, `Your first final is ${l[0].p.cand.course}: ${finalYazi(l[0].f)}`) : liste.length ? "" : iki("Derslerinizi girerseniz kendi sınavlarınız görünür.", "Enter your courses to see your own exams.")],
    git: l.length ? gorunumeGit("schedSection", "Final listesi", "All finals") : KAYDET_CEVABI().git};
}
/** Mezuniyet töreni: takvimdeki gün, varsa duyuru. */
function torenCevabi(q, an){
  const x = siradakiDiger("toren", gunKodu(an.tarih)), c = duyuruyaBak(/ (toren|mezuniyet)/, "Mezuniyet töreni tarihi araçta yok.", "The graduation ceremony date isn't in the tool.")(q, an);
  return x ? {...c, bas: iki(`Mezuniyet töreni ${gunluk(x[0])}.`, `The graduation ceremony is on ${gunluk(x[0])}.`), satir: [iki("Saati ve yeri Öğrenci İşleri duyurur.", "Student Affairs announces the time and place."), ...(c.git ? c.satir : [])]} : c;
}
function mazeretCevabi(q, an){
  if(/ (vize\S*|ara sinav\S*|midterms?|quiz\S*)(?= )/.test(q)) return {bas: iki("Mazeretiniz kabul edilirse vizenin mazeret sınavına girersiniz.", "If your excuse is accepted you sit a make-up midterm."),
    satir: [iki("Mazeretinizi belgeleyip fakültenize başvurun; kararı fakülte yönetim kurulu verir.", "Document your excuse and apply to your faculty; its administrative board decides."), iki("Tarihi dersi veren bölüm belirler; araçta yok.", "The department sets the date, so it isn't in the tool."), YONETMELIK("24")]};
  const m = siradakiDiger("mazeret", gunKodu(an.tarih));
  return {bas: m ? iki(`Final mazeret sınavları ${aralik(m[0], m[1])}.`, `Make-up finals are ${aralik(m[0], m[1])}.`) : iki("Bir sonraki mazeret sınavı tarihleri henüz ilan edilmedi.", "The next make-up exam dates haven't been announced yet."),
    satir: [/ but/.test(q) ? iki("Lisans yönetmeliğinde bütünleme sınavı yok; mazeret sınavı yalnız geçerli mazereti olanlar için.", "The undergraduate regulation has no resit exam; make-ups are only for students with a valid excuse.") : "",
      iki("Mazeretiniz bittikten sonra beş iş günü içinde belgeyle fakültenize başvurun; kararı fakülte yönetim kurulu verir.", "Apply to your faculty with documents within five working days after your excuse ends; its administrative board decides."), YONETMELIK("24")],
    git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
function ekSinavCevabi(q, an){
  const x = finalDonemi(gunKodu(an.tarih));
  return {bas: x ? iki(`Ek sınavlar final döneminde yapılır: ${aralik(x[1].final[0], x[1].final[1])}.`, `Additional exams are held in the finals period: ${aralik(x[1].final[0], x[1].final[1])}.`) : iki("Ek sınavlar final döneminde yapılır.", "Additional exams are held in the finals period."),
    satir: [iki("Bu hak, yedi yıllık süresi dolan son sınıf öğrencileri içindir.", "They are for final-year students who have used up the seven-year limit."), YONETMELIK("14")], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
function itirazCevabi(){
  return {bas: iki("Harf notunuza, notlar ilan edildikten sonra beş iş günü içinde itiraz edebilirsiniz.", "You can object to a letter grade within five working days after the grades are announced."),
    satir: [iki("Fakülte dekanlığına yazılı başvurursunuz. Öğretim üyesi sınav ve ödevlerinizi yeniden inceler; karar iki hafta içinde verilir.", "You apply in writing to the dean's office. The instructor reviews your exams and assignments again, and a decision is made within two weeks."),
      iki("Sınav kâğıdınızı görmek için önce dersin öğretim üyesine yazın.", "To see your exam paper, write to the instructor first."), YONETMELIK("28")]};
}
function bagilCevabi(){
  return {bas: iki("Harf notu bağıl değerlendirmeyle verilir: sınıfın ortalaması ve not dağılımı hesaba katılır.", "Letter grades are relative: the class average and the spread of scores are taken into account."),
    satir: [iki("Sabit bir puan aralığı yok. Bölümün belirlediği en az ham notun üzerinde kalanlar değerlendirilir.", "There is no fixed score range. It applies to raw scores above the minimum set by the department."),
      iki("Final, notun en az %40'ı, en çok %60'ıdır; dersin izlencesinde yazar.", "The final counts for 40% to 60% of the grade; the syllabus says how much."), YONETMELIK(iki("20 ve 23", "20 and 23"))]};
}
/** Devam kuralı, program kaydedilmemişken. */
function devamKurali(){
  return {bas: iki("Derslerin en az %70'ine, laboratuvar ve uygulamaların %80'ine devam zorunlu.", "Attendance is required: at least 70% of lectures and 80% of labs and practicals."),
    satir: [iki("Haftada bir gün işlenen 14 haftalık derste en çok 4, laboratuvarda 2 devamsızlık eder.", "For a course that meets once a week for 14 weeks that is at most 4 missed classes, or 2 for a lab."),
      iki("Devam koşulunu sağlamayan VF alır ve finale giremez.", "If you don't meet it you get VF and can't sit the final."), YONETMELIK(iki("20 ve 23", "20 and 23"))],
    git: null};
}

/* — kayıt, ücret, belge, danışman — */
function ucretCevabi(q, an){
  const b = gunKodu(an.tarih), x = siradakiDiger("ucret", b);
  const son = x ? null : DIGER_TAKVIM.filter(y => y[3] === "ucret" && y[1] < b && gunFarki(b, y[1]) < 30).pop();       // Faz 314
  return {bas: son ? iki(`Bu dönemin ödeme süresi ${gunluk(son[1])} günü bitti.`, `This term's payment period ended on ${gunluk(son[1])}.`) : x ? `${aralik(x[0], x[1])}: ${dilde(x[2])}.` : iki("Bir sonraki ödeme tarihleri henüz ilan edilmedi.", "The next payment dates haven't been announced yet."),
    satir: [iki("Birinci öğretimde katkı payını program süresini aşan öğrenciler öder; ikinci programa kayıtlılar ve uluslararası öğrenciler için ayrı kurallar var.", "In daytime programmes the contribution fee is paid by students past their programme's normal length; separate rules apply to second programmes and international students."),
      iki("Zamanında ödenmezse o dönemin kaydı yapılamaz.", "If it isn't paid on time you can't register for that term."),
      son ? iki("Ödemesini zamanında yapmayanlar için derslerin ilk haftasında cezalı kayıt yenileme olur; 2026 güzünde 28 Eylül–2 Ekim'di.", "For missed payments there's a late renewal with a penalty in the first week of classes; in fall 2026 it was 28 September–2 October.") : "", OKUNDU(["Öğrenci İşleri", "Student Affairs"])],
    git: disSayfa("Tutarlar ve muafiyetler", "Amounts and exemptions", "katkiPayi")};
}
function belgeCevabi(q){
  if(/ (gir\S*|ekle\S*|yukle\S*|yapistir\S*|aktar\S*|import|upload|paste|add|oku\S*)(?= )/.test(q)) return null;
  const tr = / transkript|transcript/.test(q);
  return {bas: tr ? iki("Transkriptin PDF kopyasını Öğrenci İşleri ücretsiz veriyor.", "Student Affairs gives you a PDF copy of your transcript free of charge.") : iki("Öğrenci belgesini Öğrenci İşleri veriyor; araç belge üretmez.", "Student Affairs issues student certificates; this tool doesn't produce documents."),
    satir: [iki("Islak imzalı belge, dönemin 2. belgesinden sonra 15 TL.", "Signed paper copies cost 15 TL after the second document in a term."), tr ? "" : iki("Kaydı yenilenmeyen dönem için öğrenci belgesi verilmez (yönetmelik, madde 7).", "No certificate is issued for a term you didn't register for (regulation, article 7)."), OKUNDU(["Öğrenci İşleri", "Student Affairs"])],
    git: disSayfa("Belge ücretleri", "Document fees", "belgeUcreti")};
}
function diplomaCevabi(q){
  if(/ (gno|agno|gano|gpa|ortalama\S*|average|kac|double|dual|cift)(?= )/.test(q)) return null;
  return {bas: iki("Diploma için bütün dersler bitmeli, ücret ve öteki yükümlülükler tamamlanmalı.", "To get your diploma you need to finish your courses and settle fees and other obligations."),
    satir: [iki("Verileceği gün araçta yok; Öğrenci İşleri'nin duyurularına bakın.", "The day it's issued isn't in the tool; check Student Affairs announcements."), YONETMELIK("11")], git: pencere("Mezuniyet denetimi", "Graduation check", () => { void mezuniyetDialog(); })};
}
function izinCevabi(){
  return {bas: iki("Kayıt dondurmak için fakültenize izin başvurusu yaparsınız.", "To freeze your studies you apply to your faculty for leave."),
    satir: [iki("Kabul edilen nedenler: sağlık, doğal afet, askerlik, ekonomik sebepler ve fakültenin geçerli saydığı başka nedenler.", "Accepted reasons: health, natural disaster, military service, financial hardship and others the faculty accepts."),
      iki("Olaydan sonra 30 gün içinde belgeyle başvurulur; önceden bilinen nedenlerde süre, kayıttan sonraki 30 gündür.", "Apply with documents within 30 days of the event; for reasons known in advance, within 30 days after registration."),
      iki("Öğrenim boyunca en çok dört yarıyıl izin verilir.", "You can take at most four semesters of leave in total."), YONETMELIK("32")]};
}
function danismanCevabi(q){
  const git = pencere("Danışman özeti", "Advisor summary", () => danismanDialog());
  if(/ (onay\S*|approv\S*)(?= )/.test(q)) return {bas: iki("Evet, ders kaydı danışmanınızın onayıyla tamamlanır.", "Yes, your registration is completed with your advisor's approval."), satir: [YONETMELIK("9")], git};
  if(/ (kim\S*|ogren\S*|bul\S*|ulas\S*|nere\S*|who|find|contact|reach)(?= )/.test(q)) return {bas: iki("Danışmanınızı bölümünüz atar; adı araçta yok.", "Your department assigns your advisor; the name isn't in the tool."),
    satir: [iki("Danışmanlar kayıt döneminde görüşme saatlerini ilan eder.", "Advisors announce their meeting hours during registration."), YONETMELIK("9")], git};
  return {bas: iki("Danışman görüşmesi için tek sayfalık durum özetiniz hazır.", "A one-page summary of where you stand is ready for your advisor meeting."),
    satir: [iki("Kalan dersler, krediler, GNO ve bu dönemin programı içindedir.", "It has your remaining courses, credits, GPA and this term's timetable.")], git};
}
const dilekceGit = () => pencere("Dilekçe taslağı", "Petition draft", () => { danismanDialog(); aracKaydir("#dilekceKutu", $("#detail")); });

/* — program ve ders listeleri — */
/** "haftada üç gün okula gitsem": en çok boş günü olan öneri. */
function azGunCevabi(q){
  const S = M().schedules || [], SAYI = {bir: 1, iki: 2, uc: 3, dort: 4, one: 1, two: 2, three: 3, four: 4};
  const m = / ([1-4]|bir|iki|uc|dort|one|two|three|four) (?:gun|days?)/.exec(q);
  if(!S.length || !m) return null;
  const n = SAYI[m[1]] || Number(m[1]), bos = / (bos|free|off|tatil)/.test(q) ? n : 5 - n;
  const i = S.reduce((a, s, j) => (s.shape.freeDays || []).length > (S[a].shape.freeDays || []).length ? j : a, 0), en = S[i].shape.freeDays || [];
  return {bas: en.length >= bos ? iki(`“${oneriAdi(i)}” önerisi böyle: ${en.length} günü boş.`, `The “${dilde(oneriAdi(i))}” suggestion fits: ${adet(en.length, "day")} free.`)
      : !en.length ? iki("Hiçbir öneride boş gün yok.", "None of the suggestions has a free day.") : iki(`Böyle bir öneri yok; en çok boş günü olan “${oneriAdi(i)}”: ${en.length} gün.`, `No suggestion does that; “${dilde(oneriAdi(i))}” has the most free days: ${en.length}.`),
    satir: [en.length ? iki("Boş: ", "Free: ") + en.map(g => dilde(GUN_TAM[g - 1])).join(", ") : "", iki("İstemediğiniz günleri meşgul olarak eklerseniz öneriler yeniden kurulur.", "Mark the days you don't want as busy and the suggestions are rebuilt.")],
    git: pencere(`Göster: ${oneriAdi(i)}`, `Show: ${dilde(oneriAdi(i))}`, () => { detayKapat(); gorunumAc("schedSection", true); active = i; resetTo(i); })};
}
function onlineCevabi(q, an, liste){
  const on = c => (c.sections || []).filter(s => s.online);
  const benim = liste.filter(p => p.sec.online).map(p => p.cand.course), l = (M().candidates || []).filter(c => on(c).length);
  return {bas: l.length ? iki(`Alabileceğiniz derslerin ${l.length} tanesinde çevrimiçi şube var.`, `${adet(l.length, "course")} open to you ${l.length === 1 ? "has" : "have"} an online section.`) : iki("Alabileceğiniz derslerde çevrimiçi şube yok.", "None of the courses open to you has an online section."),
    satir: [benim.length ? iki(`Programınızdakiler: ${benim.join(", ")}.`, `In your timetable: ${benim.join(", ")}.`) : "", ...l.slice(0, 8).map(c => `${c.course} ${c.name || ""}: ${iki(`${c.sections.length} şubenin ${on(c).length} tanesi`, `${on(c).length} of ${adet(c.sections.length, "section")}`)}`)], git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")};
}
function ingilizceDersler(q, an, liste){
  if(liste.length) return null;
  const C = M().candidates || [], l = C.filter(c => /\dE[L]?$/.test(c.course));
  return C.length ? {bas: l.length === C.length ? iki(`Alabileceğiniz ${C.length} dersin hepsi İngilizce.`, `All ${C.length} courses open to you are in English.`) : iki(`Alabileceğiniz ${C.length} dersin ${l.length} tanesi İngilizce.`, `${l.length} of the ${adet(C.length, "course")} open to you ${l.length === 1 ? "is" : "are"} in English.`),
    satir: [iki("Kodu E ile biten dersler İngilizce verilir.", "Course codes ending in E are taught in English.")], git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")} : null;
}
/** "gelecek dönem kaç kredi alabilirim": sınır dönem sonundaki GNO'ya bağlı. */
function gelecekKrediCevabi(){
  const L = DATA.load;
  return L && L.bands && L.bands.length ? {bas: iki("Gelecek dönemin sınırı, bu dönem sonundaki GNO'nuza bağlı.", "Next term's limit depends on your GPA at the end of this term."),
    satir: [...L.bands.map(b => b.minGpa ? iki(`${b.max} krediye kadar: GNO en az ${sayi2(b.minGpa)}`, `Up to ${b.max} credits: GPA of at least ${sayi2(b.minGpa)}`) : iki(`${b.max} krediye kadar: GNO koşulu yok`, `Up to ${b.max} credits: no GPA condition`)),
      DATA.gpa && DATA.gpa.credits ? iki(`Şu anki GNO'nuz ${sayi2(DATA.gpa.value)}.`, `Your GPA is ${sayi2(DATA.gpa.value)} now.`) : "", YONETMELIK("17")], git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")} : null;
}
/** "D204 nerede": bina yazılmamışsa kataloğun derslikleri. */
function derslikCevabi(q){
  if([...Object.keys(DATA.buildings || {}), ...Object.keys(BINA_HARITA_ADI)].some(k => q.includes(` ${k.toLowerCase()} `))) return null;
  const m = / ([a-z]{1,3}) ?(\d{2,4}) .*(nere\S*|hangi bina\S*|where|which building)(?= )/.exec(q);
  if(!m) return null;
  const oda = m[1] + m[2], bina = new Set();
  Object.values(TUM_CAND()).forEach(c => (c.sections || []).forEach(s => (s.meetings || []).forEach(x => {
    if(x.building && String(x.room || "").toLowerCase().replace(/[^a-z0-9]/g, "") === oda) bina.add(x.building); })));
  const Oda = oda.toUpperCase(), l = [...bina];
  if(!l.length) return {bas: iki(`${Oda} için bina kodunu da yazın, örneğin “MED ${Oda} nerede”.`, `Add the building code for ${Oda}, for example “where is MED ${Oda}”.`), satir: [iki("Bina kodu ders programında dersliğin önünde yazar.", "The building code is written before the room in your timetable.")]};
  return {...binaCevabi(` ${l[0].toLowerCase()} ${oda} `), ...(l.length > 1 ? {bas: iki(`${Oda} ${l.length} binada var: ${l.join(", ")}.`, `${Oda} exists in ${l.length} buildings: ${l.join(", ")}.`)} : {})};
}
/** "kaç dersim var", "en yoğun günüm hangisi". */
function yukCevabi(q, an, liste){
  if(!liste.length) return KAYDET_CEVABI();
  const gun = new Map(), git = gorunumeGit("schedSection", "Haftalık program", "Weekly timetable");
  liste.forEach(p => (p.sec.meetings || []).forEach(m => gun.set(m.day, (gun.get(m.day) || 0) + m.end - m.start)));
  const saat = dk => String(Math.round(dk / 30) / 2).replace(".", iki(",", "."));      // ders 08:30–11:29 yazılıyor: 3 saat
  const s = [...gun].sort((a, b) => b[1] - a[1]), top = s.reduce((a, x) => a + x[1], 0);
  if(/ (yogun|dolu|busiest)/.test(q)) return s.length ? {bas: iki(`En yoğun gününüz ${dilde(GUN_TAM[s[0][0] - 1])}: ${saat(s[0][1])} saat ders.`, `Your busiest day is ${dilde(GUN_TAM[s[0][0] - 1])}: ${saat(s[0][1])} hours of class.`),
    satir: s.slice(1).map(([g, d]) => `${dilde(GUN_TAM[g - 1])}: ${saat(d)} ${iki("saat", "h")}`), git} : null;
  return {bas: iki(`Bu dönem ${liste.length} dersiniz var, ${liste.reduce((a, p) => a + (p.cand.credits || 0), 0)} kredi.`, `You have ${adet(liste.length, "course")} this term, ${liste.reduce((a, p) => a + (p.cand.credits || 0), 0)} credits.`),
    satir: [liste.map(p => p.cand.course).join(", "), iki(`Haftada ${s.length} gün, ${saat(top)} saat.`, `${saat(top)} hours over ${adet(s.length, "day")} a week.`)], git};
}
/** "bugün ne yapmalıyım": Bugün görünümünün iş listesi, sonra takvim. */
function bugunNeYapmali(q, an, liste){
  const l = sinavListesi(liste, an.tarih), kayit = araKaydi(an, liste), is = l.length || donenOgrenci() ? bugunIsleri(an, l) : [], ders = gununDersleri(an.tarih, l);
  const y = bugunYaklasan(an, l, 14).slice(0, 4);
  if(!is.length && !ders.length && !y.length) return null;
  return {bas: is.length ? iki("Bugün için yapılacaklar:", "To do today:") : iki("Yaklaşan tarihler:", "Coming up:"),
    satir: [is.length && kayit ? iki(`Ders kaydınız ${gunluk(kayit.iso)}${kayit.saat ? `, ${kayit.saat}` : ""}`, `Registration: ${gunluk(kayit.iso)}${kayit.saat ? `, ${kayit.saat}` : ""}`) : "", ...is.map(x => `${x.kod ? x.kod + ": " : ""}${dilde(x.metin)}`), ders.length ? iki(`Bugün ${ders.length} dersiniz var; ilki ${hhmm(ders[0].m.start)}.`, `You have ${ders.length} class${ders.length > 1 ? "es" : ""} today; the first is at ${hhmm(ders[0].m.start)}.`) : "",
      ...(is.length ? [] : y.map(yaklasanSatir))],
    git: l.length || donenOgrenci() ? gorunumeGit("bugunSection", "Bugün", "Today") : KAYDET_CEVABI().git};
}
const yaklasanSatir = x => `${aralik(x.iso, x.son)}: ${x.kod ? x.kod + " " : ""}${dilde(x.ad)}`;

/* — ders kodu geçen — */
function onsartCevabi(d){
  const z = (DATA.tierGroups || []).map(g => tierYonluZincir(g.tiers, d.kod)).find(x => x && x.ders);
  const b = (DATA.blockers || []).find(x => x.course === d.kod), eksik = b && /^eksik: (.+)/.exec(b.detail || "");
  const l = z ? [...new Set([...(z.ders.needs || []), ...(z.ders.outside || [])])] : [];
  if(!l.length && !eksik) return z ? {bas: iki(`${d.kod} için önşart görünmüyor.`, `${d.kod} has no prerequisite on record.`), satir: [], git: gorunumeGit("tierSection", "Kademeler", "Course tiers")} : null;
  const gecti = new Set(((DATA.setup && DATA.setup.transcript) || []).filter(x => x.status === "PASSED").map(x => x.course));
  return {bas: l.length ? iki(`${d.kod} önşartı: ${l.join(", ")}.`, `${d.kod} prerequisites: ${l.join(", ")}.`) : iki(`${d.kod} için eksik önşart: ${eksik[1]}.`, `Missing prerequisites for ${d.kod}: ${eksik[1]}.`),
    satir: [planDisiYazi(TUM_CAND()[d.kod]), ...l.filter(k => gecti.has(k)).map(k => iki(`${k}: geçtiniz`, `${k}: passed`)), l.length > 1 ? iki("Bazıları birbirinin yerine sayılabilir; kesin koşul OBS'nin önşart sayfasındadır.", "Some may stand in for each other; the exact rule is on the OBS prerequisites page.") : "",
      b && b.reason !== "ONSART" ? engelYazi(b) : ""],
    git: gorunumeGit("tierSection", "Kademeler", "Course tiers")};
}
function dersBilgisi(d, tur){
  const c = TUM_CAND()[d.kod] || [...(DATA.tierGroups || []).flatMap(g => g.tiers || []).flatMap(t => t.courses || []),
    ...((DATA.roadmap && DATA.roadmap.terms) || []).flatMap(t => t.items || [])].find(x => x.course === d.kod && x.credits != null);
  if(tur === "dil") return {bas: /\dE[L]?$/.test(d.kod) ? iki(`Evet, ${d.kod} İngilizce verilir.`, `Yes, ${d.kod} is taught in English.`) : iki(`${d.kod} Türkçe verilir.`, `${d.kod} is taught in Turkish.`),
    satir: [iki("Kodu E ile biten dersler İngilizce verilir.", "Course codes ending in E are taught in English.")]};
  return c && c.credits != null ? {bas: iki(`${d.kod}: ${c.credits} kredi${c.ects ? `, ${c.ects} AKTS` : ""}.`, `${d.kod}: ${adet(c.credits, "credit")}${c.ects ? `, ${c.ects} ECTS` : ""}.`), satir: []} : null;
}
/** @type {[RegExp, Function][]} */
const DERS_GUNDELIK = [
  [/ notum(uz)? (ne|kac|nedir|neydi|kacti)(?= )(?!.* (ol(sun|mali|masi)\S*|gerek\S*|lazim|al\S*))| my( \S+){0,3} grade(?= )(?!.* (need|should|be|have))/, d => dersNotuCevabi(d)],
  [/ (onsart\S*|prereq\S*|on kosul\S*)(?= )| icin (ne|hangi ders\S*) (lazim|gerek\S*|almaliyim)(?= )| what do i need( \S+)? for(?= )/, d => onsartCevabi(d)],
  [/ kac (kredi|akts|ects)\S*(?= )| (kredisi|aktsi)(?= )| how many (credits|ects)(?= )/, d => dersBilgisi(d, "kredi")],
  [/ (ingilizce|turkce|english|turkish)( mi)?(?= )/, d => dersBilgisi(d, "dil")],
  [/ (notlarim\S*|ders not\S*|slayt\S*|my notes|lecture notes)(?= )/, d => gorunumVar("calismaSection") ? {bas: iki(`${d.kod} notlarınız ve dosyalarınız Haftalık çalışma'da.`, `Your ${d.kod} notes and files are in Weekly study.`),
    satir: [iki("Harf notunuzu Ayar'daki ders listesinden girersiniz.", "You enter your letter grade in the course list in Settings.")], git: gorunumeGit("calismaSection", "Haftalık çalışma", "Weekly study")} : null],
  [/ (devamsiz\S*|absen\S*|yoklama\S*|attendance)(?= )/, (d, liste) => liste.some(p => p.cand.course === d.kod) ? null : devamKurali()],
];

/* — ders kodu geçmeyen; sıra önemli — */
const G_GUN = "(gun\\S*|cuma\\S*|pazartesi\\S*|sali\\S*|carsamba\\S*|persembe\\S*)";
/** @type {[RegExp, Function][]} */
const GUNDELIK_SORULAR = [
  /* sınav ve not */
  /* Faz 301 — "notlarım açıklandı", "güz notlarını gir", "dönem ortalamam kaç" */
  [/ (not(lar|lari|larin|larim|larimi|larini|um|umu)|harf not\S*|final sonuc\S*)( \S+){0,2} (aciklan(di|mis|ma)\S*|cikti\S*|cikmis\S*|geldi\S*|belli (oldu|olmus)|gir|gire(yim|bilir)\S*|girmek\S*|girecegim|girer\S*|girilir|girilmemis|girilmis|girildi|ekle|isle|eksik\S*)(?= )(?!.* ne zaman)| (hangi|kac) not\S*( \S+)? (eksik|girilme)\S*(?= )| (enter|add|save|missing)( \S+){0,3} grades?(?= )| grades?( \S+){0,2} (out|missing|released|announced|came|arrived|in)(?= )(?!.* when)/,
    (q, an) => / (when|ne zaman|vize\S*|odev\S*|quiz|midterm|homework|yanlis\S*|itiraz\S*|wrong\S*|incorrect\S*)(?= )/.test(q) ? null : donemNotuCevabi(q, an)],
  [/ (donem|yariyil|guz|bahar)( \S+)? (ortalama|not ortalama)\S*(?= )(?!.* (olur|gerek\S*|lazim|icin|nasil\S*|yuksel\S*))| (term|semester|fall|spring) (gpa|average)(?= )(?!.* (need|would|if|calc\S*))/, donemOrtalamaCevabi],
  [/ ek sinav\S*(?= )| additional exams?(?= )/, ekSinavCevabi],
  [/ (butunleme\S*|butler\S*|butum\S*|butu|mazeret\S*|make ?ups?|resits?)(?= )| but (var|sinav\S*|ne zaman|tarih\S*)(?= )| (sinav\S*|final\S*|vize\S*|exam|midterm)( \S+){0,2} (kacir\S*|giremed\S*|giremey\S*|giremez\S*|katilama\S*)(?= )| miss(ed)?( \S+){0,2} (exam|final|midterm)(?= )| (rapor|heyet raporu) (al\S*|getir\S*)(?= )/, mazeretCevabi],
  [/ bitirme( \S+)? sinav\S*(?= )/, (q, an) => { const x = siradakiDiger("bitirme", gunKodu(an.tarih));
    return x ? {bas: `${aralik(x[0], x[1])}: ${dilde(x[2])}.`, satir: [], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")} : null; }],
  [/ (nota?|notuma|notuna|sinav\S*|sonuc\S*|puan\S*|final\S*)( \S+){0,2} itiraz\S*(?= )| itiraz (et\S*|hakk\S*|sure\S*|dilekce\S*)(?= )| not(um|umu|u)( \S+)? yanlis(?= )| (sinav )?kagi[dt]\S*( \S+){0,2} (gor\S*|bak\S*)(?= )| (object|appeal|dispute|complain)\S*( \S+){0,4} (grades?|marks?|exam)(?= )| (see|check) my (exam|paper)(?= )| grades?( \S+){0,2} (wrong|incorrect)\S*(?= )| (wrong|incorrect) (letter )?(grades?|marks?)(?= )/, itirazCevabi],
  [/ can (egri\S*|mi|sistem\S*|hesab\S*)(?= )| (curved?|bagil\S*|katalog mu)(?= )| not (sistem\S*|dagilimi nasil|nasil (ver\S*|hesap\S*|belirlen\S*))(?= )| harf not\S*( \S+)? (nasil|neye gore)\S*(?= )| grading (system|scale)(?= )| how are (the )?(letter )?grades(?= )/, bagilCevabi],
  [/ (vize|ara sinav|odev|quiz|midterm|homework)\S*( \S+)? (not|puan|score|grade)\S*( \S+){0,3} (nere\S*|gir\S*|yaz\S*|ekle\S*|enter|add|where)(?= )/, yonlendir("Vize ve ödev puanlarınızı girince finalde gereken not hesaplanır.", "Enter your midterm and homework scores to see what you need on the final.",
    () => gorunumVar("creditSection") ? pencere("Puanları gir", "Enter scores", () => { detayKapat(); renderDonemPuan("", true); gorunumAc("creditSection", true); }) : null)],
  [/ (final|sinav|exam)\S* (program\S*|takvim\S*|schedule|timetable)( \S+){0,2} (acikla\S*|ilan\S*|yayin\S*|cik\S*|belli\S*|out|published|announced|released)(?= )/, finalProgramiCevabi],
  [/ (toren\S*|ceremony|commencement)(?= )/, torenCevabi],
  [/ (not(lar|lari|larim|um|umuz|u)?|harf not\S*|sonuc\S*)( \S+){0,2} (ne zaman|kacinda|hangi gun)( \S+){0,2} (acikla\S*|belli\S*|gir\S*|gel\S*|dus\S*|cik\S*|ilan\S*|yayin\S*|bit\S*)(?= )| when( \S+){0,3} (grades?|results?)( \S+){0,3} (announced|released|posted|out|published|come|available)(?= )/, notIlaniCevabi],
  [/ (hic )?derse? (gitme\S*|gelme\S*|girme\S*)( \S+){0,3} (olur|kal\S*)(?= )| (kac|how many)( \S+)? (ders|gun|hafta|class|lecture|day)\S*( \S+){0,3} (kacir\S*|gelme\S*|gitme\S*|girme\S*|asabil\S*|ekebil\S*|miss|skip)(?= )| (yoklama|attendance)( \S+)? (zorunlu|sart|required|mandatory|compulsory)( \S+)?(?= )/,
    (q, an, liste) => liste.length && !/ (zorunlu|sart|required|mandatory|compulsory|olur)(?= )/.test(q) ? devamsizlikCevabi(liste) : {...devamKurali(), git: gorunumeGit("devamSection", "Devam takibi", "Attendance")}],

  /* takvim */
  [/ (tatil\S*|holidays?|break)(?= )| (ders\S*|okul\S*|class\S*|school|lectures?)( \S+){0,2} (var|on|this|tomorrow|today|yok)( \S+){0,2}(?= )/, tatilMiCevabi],
  [/ ekle ?sil\S*(?= )| (add|drop)( \S+)? (dates?|period|week)(?= )/, (q, an) => ekleBirakCevabi(q, an)],
  [/ (somestr\S*|somestir\S*)(?= )/, (q, an) => yariyilTatiliCevabi(q, an)],

  /* para, belge, danışman, izin */
  [/ (harc\S*|harci|katki pay\S*|ogrenim ucret\S*|(donem|okul|kayit) (ucret|para)\S*|tuition)(?= )| (odeme\S*|fees?|payment)(?= )(?!.* (yeme|lunch|belge|transkript|dinner))/, ucretCevabi],
  [/ (ogrenci belge\S*|student (certificate|letter|document)|proof of enrol\S*|transkript\S*( \S+){0,3} (al\S*|iste\S*|cikar\S*|ucret\S*|nereden|para)|(get|download|request)( \S+){0,3} transcript)(?= )/, belgeCevabi],
  [/ (diploma\S*|cikis belge\S*|mezuniyet belge\S*)(?= )/, diplomaCevabi],
  [/ dondur\S*(?= )| (freez\S*|suspend\S*|pause)( \S+){0,3} (studies|registration|semester|enrol\S*|term|year)(?= )| leave of absence(?= )| (izinli say\S*|izin (basvuru\S*|al\S*) (donem|okul|yariyil)\S*)(?= )/, izinCevabi],
  [/ (ogrenci affi\S*|af (kanun\S*|basvuru\S*|yasa\S*|cikti\S*|var\S*)|aftan|amnesty)(?= )/, duyuruyaBak(/ af(f\S*)?(?= )/, "Öğrenci affı başvurusunu araç izlemiyor.", "The tool doesn't track the student amnesty.")],
  [/ (danisman\S*|advis[oe]rs?\S*)(?= )(?!.* (dilekce|petition))/, danismanCevabi],
  [/ (onceki|eski) (okul|universite)\S*(?= )| ders\S* saydir\S*(?= )| saydir(mak|ma|abil\S*)(?= )| intibak\S*(?= )| muafiyet\S*(?= )(?!.* (hazirlik|ingilizce|yeterli\S*|harc))| transfer credits?(?= )| (credits?|course) (transfer|exemption)(?= )/, q => / (hazirli[kg]\S*|ingilizce|prep|english|yaz|summer|erasmus)(?= )/.test(q) ? null
    : {bas: iki("Önceki üniversitenizdeki derslerin İTÜ'de neyin yerine sayılabileceğini eşleştirebilirsiniz.", "You can match courses from your previous university to the ITU courses they may replace."),
      satir: [iki("Kararı fakülteniz verir. Muaf tutulan ders M görünür ve GNO'ya katılmaz.", "Your faculty decides. An exempted course shows as M and isn't part of your GPA."), YONETMELIK("20")], git: pencere("Ders eşleştirme", "Match courses", () => intibakDialog())}],
  [/ (dilekce\S*|petitions?)(?= )/, () => ({bas: iki("Dilekçe taslağını araç hazırlar; siz ad ve numaranızı ekleyip verirsiniz.", "The tool drafts the petition; you add your name and number and hand it in."),
    satir: [iki("Konular: ders saydırma, saat çakışması ya da kontenjan, kredi aşımı, ÇAP kredi alt sınırı.", "Topics: course transfer, timetable clash or full sections, credit overload, double-major minimum credits.")], git: dilekceGit()})],

  /* yer */
  [/ (kutuphane\S*|library|libraries)(?= )/, () => ({bas: iki("Mustafa İnan Kütüphanesi 7 gün 24 saat açık.", "The Mustafa Inan Library is open 24 hours, 7 days a week."),
    satir: [iki("Kütüphaneler resmî tatillerde kapalıdır; öteki yerleşkelerin saatleri farklıdır.", "Libraries close on public holidays; the other campuses have their own hours."), OKUNDU(["İTÜ Kütüphanesi", "ITU Library"])],
    git: disSayfa("Çalışma saatleri", "Opening hours", iki("kutuphane", "kutuphaneEn"))})],
  [/ (nerede|where|sessiz|quiet)( \S+){0,3} (calis\S*|study\S*)(?= )| (hangi|which)( \S+)? (sinif|derslik|oda|classroom|room)\S*( \S+){0,2} (bos|empty|free)\S*(?= )/, () => ({bas: iki("Seçtiğiniz saatte dersi olmayan derslikleri bulabilirsiniz.", "You can find rooms with no class at the time you choose."),
    satir: [iki("Mustafa İnan Kütüphanesi de 7 gün 24 saat açık.", "The Mustafa Inan Library is also open 24 hours a day.")], git: pencere("Boş derslik bul", "Find an empty classroom", () => bosDerslikDialog())})],
  [/ (nere\S*|hangi bina\S*|where|which building)(?= )/, derslikCevabi],

  /* ders ve program seçimi */
  [new RegExp(` ${G_GUN}( \\S+){0,3} (bos|okula|gelmek|gitmek)( \\S+){0,2} (kal\\S*|ol\\S*|iste\\S*|gelme\\S*|gitme\\S*)(?= )| sabah\\S*( \\S+){0,2} iste(m\\S*)(?= )| no( \\S+)? (morning|friday|monday|tuesday|wednesday|thursday|early)( \\S+)?(?= )`), q => azGunCevabi(q) || programOnerisiCevabi(q)],
  [/ (haftada|sadece|yalniz\S*|only) (\S+ )?([1-4]|bir|iki|uc|dort|one|two|three|four) (gun|days?)\S*(?= )| ([1-4]|iki|uc|dort|two|three|four) (gun|days?)\S*( \S+){0,2} (bos|free|off)(?= )/, azGunCevabi],
  [/ (gelecek|sonraki|onumuzdeki|next) (donem|yariyil|term|semester)\S*( \S+){0,3} (kac|how many) (kredi|credits)(?= )| (kac|how many) (kredi|credits)( \S+){0,4} (gelecek|sonraki|onumuzdeki|next) (donem|yariyil|term|semester)(?= )/, gelecekKrediCevabi],
  [/ (erasmus\S*|exchange|degisim program\S*)( \S+){0,4} (ortalama\S*|gno|agno|gpa|sart\S*|kosul\S*|puan\S*|requirements?|grades?)(?= )/, duyuruyaBak(/ (erasmus|degisim)/, "Erasmus başvuru koşulları araçta yok.", "Erasmus requirements aren't in the tool.")],
  [/ (itb|tm|mt|tb)( \S+){0,3} (ders\S*|secmeli\S*|oner\S*|al\S*|electives?|courses?)(?= )| (itb|tm|mt|tb) (oner\S*|al\S*)?(?=$)/, (q, an, liste) => / (kac|nedir|ne demek|what|fark\S*)(?= )/.test(q) ? null : kolayDersCevabi(q, an, liste)],
  [/ (online|cevrim ?ici|uzaktan|remote|distance)( \S+){0,3} (ders\S*|sube\S*|courses?|class\S*|var)(?= )| (ders\S*|courses?|class\S*)( \S+){0,3} (online|cevrim ?ici|uzaktan)(?= )/, onlineCevabi],
  [/ (hangi|which) (ders\S*|courses?)( \S+){0,2} (ingilizce|(in )?english)(?= )/, ingilizceDersler],
  [/ (kontenjan|quota)\S*( \S+){0,3} (art\S*|acil\S*|genisle\S*|increase\S*|raise\S*)(?= )/, q => { const c = izlemeCevabi(" yer izle ");
    return c && {...c, bas: iki("Kontenjan artışının günü araçta yok; dersi izlerseniz yer açılınca haber verilir.", "The tool doesn't know when quotas grow; watch the course and you'll be told when a seat opens.")}; }],
  [/ (kac|how many) (ders\S*|courses?|class\S*)( \S+){0,2} (var|aliyorum|do i have|am i taking)(?= )| haftada kac (saat|gun)( \S+)?(?= )| (en )?(yogun|dolu|busiest) (gun\S*|day)(?= )/, (q, an, liste) => soruGunu(q, an) || / (alttan|kaldi|kalan|left|secmeli\S*|mezun\S*)(?= )/.test(q) ? null : yukCevabi(q, an, liste)],
  [/ (bugun|simdi|su an) ne yap(mali\S*|sam|ayim|acag\S*)(?= )|^ ne yapmaliyim $| yapilacak\S*(?= )| what (should|do) i (have to |need to )?do( now| today)?(?= $)| to ?do list(?= )/, bugunNeYapmali],

  /* aracın kendisi */
  [/ (karanlik|koyu|gece|gunduz|aydinlik|dark|light|night) (mod\S*|tema\S*|gorunum\S*|theme)(?= )| (tema\S*|gorunus\S*|renk\S*|reng\S*|theme|colou?rs?)( \S+){0,2} (degis\S*|sec\S*|ayar\S*|change)(?= )| (change|switch)( \S+){0,2} (theme|colou?rs?|look)(?= )| ekran\S* (karart\S*|koyu\S*)(?= )/, yonlendir("Beş görünüş var; her biri açık ya da koyu olabilir.", "There are five looks, each in light or dark.", () => pencere("Görünüşü seç", "Choose a look", () => temaPenceresi()))],
  [/ (ingilizce\S*|turkce\S*|english|turkish) (yap\S*|cevir\S*|kullan\S*|ayarla\S*|dil\S*|version)(?= )| (switch|change|translate)( \S+){0,3} (english|turkish|language)(?= )| dil\S* (degis\S*|sec\S*|ayar\S*|cevir\S*)(?= )/, () => ({bas: iki("Araç Türkçe ve İngilizce kullanılabilir.", "You can use the tool in Turkish or English."), satir: [iki("Üstteki dil düğmesi de aynı işi yapar.", "The language button at the top does the same.")],
    git: pencere("İngilizceye geç (English)", "Switch to Turkish (Türkçe)", () => { detayKapat(); $("#dilBtn").click(); })})],
  [/ (bolumumu|programimi|bolumum|sinifim\S*|yariyilim\S*|donemimi)( \S+)? (degistir|yanlis\S*|duzelt\S*)(?= )| (sinifimi|yariyilimi|donemimi) degis\S*(?= )| (my|the) (semester|year|major|department|program(me)?) is wrong(?= )| (cap|yandal|ikinci program)\S* (ekle\S*|gir)(?= )/, yonlendir("Araçta seçili bölümü, yarıyılı ve ÇAP ya da yandalı Ayar'dan değiştirebilirsiniz.", "You can change your programme, semester and double major or minor in Settings.", ayarGit)],
  [/ ortak (bos\S*|saat\S*|zaman\S*)(?= )| arkadas\S*( \S+){0,3} (karsilastir\S*|ortak\S*)(?= )| compare( \S+){0,4} friend\S*(?= )| common free(?= )/, yonlendir("Programlarınızı bağlantıyla karşılaştırınca ortak boş saatleriniz görünür.", "Compare timetables with a link to see the hours you are both free.", () => pencere("Arkadaşınla karşılaştır", "Compare with a friend", () => paylasDialog()))],
  [/ (resim|gorsel|png|duvar kagi\S*|wallpaper|image|picture)\S*( \S+){0,2} (indir\S*|al\S*|yap\S*|kaydet\S*|olarak|download|save|of)(?= )| (program\S*|schedule|timetable)( \S+){0,3} (yazdir\S*|indir\S*|resim|resmi|print|image|wallpaper)(?= )| (print|download|save)( \S+){0,2} (schedule|timetable|program)(?= )/, yonlendir("Haftalık programınızı resim olarak indirebilir ya da yazdırabilirsiniz.", "You can download your weekly timetable as an image or print it.", () => pencere("Resim ve yazdırma", "Image and print", () => resimDialog()))],
  [/ (pdf|cikti)\S*( \S+){0,2} (al\S*|ver\S*|indir\S*|yap\S*)(?= )(?!.* transkript)| (print|export)( \S+){0,2} pdf(?= )/, yonlendir("Program, CRN'ler, vize ve finaller tek sayfada yazdırılır; PDF olarak da kaydedebilirsiniz.", "Your timetable, CRNs, midterms and finals print on one page, which you can also save as a PDF.", () => pencere("Dönem özetini yazdır", "Print the term summary", () => donemOzetiYazdir()))],
  [/ (google|apple|outlook|telefon\S*) (takvim\S*|calendar)(?= )/, yonlendir("Programınızı, finalleri ve akademik takvimi telefon takviminize ekleyebilirsiniz.", "You can add your timetable, finals and the academic calendar to your phone's calendar.", () => pencere("Takvime aktar", "Export to calendar", () => takvimDialog()))],
];

/** Program kaydedilmemişken aynı sorunun herkes için geçerli cevabı. */
function kayitsizCevap(q, an){
  const k = gunKodu(an.tarih), g = takvimGunu(q, an), git = KAYDET_CEVABI().git;
  const ekle = (c, tr, en) => c && {...c, satir: [...(c.satir || []), iki(tr, en)], git: git || c.git};
  const hafta = / (bu hafta|this week|gelecek hafta|haftaya|next week)/.test(q);
  if(/ (kontenjan|quota|seat|dolu|doldu|full)/.test(q)) return {bas: iki("Ders kodunu yazarsanız yer olan şubeleri görürsünüz, örneğin “BLG 223E boş yer var mı”.", "Type a course code to see sections with free seats, for example “BLG 223E free seats”."),
    satir: [iki("“BLG 223E izle” yazarsanız yer açılınca haber verilir.", "Type “watch BLG 223E” to be told when a seat opens.")], git};
  if(/ (devamsiz|absen|yoklama|attendance)/.test(q)) return ekle(devamKurali(), "Derslerinizi girerseniz kalan hakkınız ders ders sayılır.", "Enter your courses and the tool counts what you have left in each one.");
  if(/ (final|sinav|exam|calis|study)/.test(q) && (!g || / (final|sinav|exam)/.test(q))) return finalDonemi(k) && ekle(finalDonemiCevabi(q, an), "Derslerinizi girerseniz kendi sınavlarınız ve çalışma planınız çıkar.", "Enter your courses to see your own exams and a study plan.");
  /* "yarın ne dersim var": olağan ders gününde söylenecek şey öğrencinin kendi programı. */
  if(g && gunDurumu(g).dersGunu && / (ders(im|lerim|imiz)|programim|my|i have|do i)\S*(?= )/.test(q)) return null;
  if(g) return ekle(gunDurumu(g), "Derslerinizi girerseniz o günkü dersleriniz görünür.", "Enter your courses to see your classes that day.");
  if(hafta){
    const y = bugunYaklasan(an, [], 14).slice(0, 4);
    return ekle({bas: `${dilde(bugunEvreYazi(an))}.`, satir: y.map(yaklasanSatir)}, "Derslerinizi girerseniz hafta gün gün görünür.", "Enter your courses to see the week day by day.");
  }
  return null;
}

/** Hiçbir tablo tanımadıysa: "yapay zeka dersi var mı" bir konu araması. */
function konuDersi(q, soru){
  const m = /^ (?:(?:bana|bir|bu donem|okulda|itude|is there|are there|any|an?|i want( to take)?|suggest|recommend|find)(?: an?| some)? )*(.{3,40}?) (?:(?:ile ilgili|hakkinda|uzerine|konulu) ders\S*|dersi|dersleri|courses?|class(?:es)?)(?: (?:var mi|varmi|var|oner\S*|ara|bul|almak istiyorum|istiyorum|almak|alabilir miyim|about it))? $/.exec(q);
  const en = !m && / (?:courses?|class(?:es)?) (?:on|about|in) (.{3,40}?) $/.exec(q);
  const ad = m ? m[2] : en ? en[1] : "";
  if(!ad || / (olmayan|olan|kolay|zor|hangi|butun|tum|secmeli|zorunlu|kalan|bos|dolu|ilk|son|sonraki|benim|yarin|bugun|ders|my|all|which|what|how|easy|hard|free|full|empty|elective|required|the|remaining|first|last|next|in|to|asleep|do|many)(?= )/.test(` ${ad} `)) return null;
  /* Ekranda sorudaki yazılışıyla: "makine öğrenmesi", katlanmış hâli değil. */
  const w = ad.split(" "), yazi = soru.split(/\s+/).filter(x => w.includes(hosgorKatla(x).trim())).join(" ") || ad, l = Object.values(TUM_CAND()).filter(c => { const s = ` ${hosgorKatla([c.name, c.altName].join(" "))}`; return w.every(x => s.includes(" " + x)); });
  return {konu: true, bas: l.length ? iki(`Adında geçen, alabileceğiniz ${l.length} ders var:`, `${adet(l.length, "course")} open to you ${l.length === 1 ? "matches" : "match"} by name:`) : iki(`“${yazi}” konusunu işleyen dersleri içerikten arayabilirsiniz.`, `You can search course contents for “${yazi}”.`),
    satir: l.slice(0, 6).map(dersAdi), git: pencere(`“${yazi}” konusunu ara`, `Search topic “${yazi}”`, () => { void konuAramaDialog(yazi); })};
}

