/* ★★ FAZ 260 — DURUM SORULARI.
 * Birinci sınıf, not ortalaması düşük ve son sınıf öğrencisinin
 * soruları: "hangi dersleri tekrar almalıyım", "alttan dersim var mı",
 * "okuldan atılır mıyım", "azami süre". 10d'nin tablolarından ÖNCE bakılıyor.
 * Kurallar İTÜ Lisans Eğitim ve Öğretim Yönetmeliği'nden; maddesi yazılıyor.
 * Araçta karşılığı olmayan soruda (burs, hazırlık) öyle söyleniyor. */
const notGir = () => gorunumeGit("setupbar", "Notlarımı gir", "Add my grades");
const kurtarmaGit = () => gorunumVar("creditSection") ? pencere("GNO'yu yükseltme planı", "Plan to raise your GPA", () => { void gnoKurtarmaDialog(); }) : null;
const anaPanel = () => (DATA.panels || []).find(p => p.role === "ANADAL");
const dersAdi = x => [x.code || x.course, x.name && dilde(x.name) !== (x.code || x.course) ? dilde(x.name) : "", !x.code && !x.course ? dilde(x.label) : ""].filter(Boolean).join(" ");
/** Birinci yarıyıl (beyan): planın birinci yarıyılı zorunlu (MADDE 15/2). UOLP hariç. */
function ilkYariyil(){ return DATA.donem === 1 && DATA.donemSource === "beyan" && !(DATA.sinif && DATA.sinif.kayitNeden === "uolp"); }

/** Hedef, GNO'nun üstündeki ilk eşik: GNO'su 1.33 olana 3.00 sorulmuyor. */
function gnoHedefSorusu(){
  if(!DATA.gpa || !DATA.gpa.credits) return null;
  const h = ([2, 2.5, 3, 3.5, 4].find(x => x > DATA.gpa.value + 0.05) || 4).toFixed(2);
  return [`GNO ${h} için kaç ortalama gerekiyor?`, `What average do I need for a ${h} GPA?`];
}
/** Arama kutusundaki dört örnek soru, öğrencinin durumuna göre. */
function soruOnerileri(){
  return [...(sinavYakin(SIMDI(), bugunDersleri(), 7) ? SINAV_ORNEKLERI : SORU_ORNEKLERI.slice(0, 2)), ...(ilkYariyil() ? [["Hangi dersleri almalıyım?", "What courses should I take?"], ["CRN nedir?", "What is a CRN?"]]
    : DATA.standing && DATA.standing.gozetim ? [["Ortalamamı nasıl yükseltirim?", "How can I raise my GPA?"], ["Hangi dersleri tekrar almalıyım?", "Which courses should I retake?"]]
    : [SORU_ORNEKLERI[2], gnoHedefSorusu() || SORU_ORNEKLERI[6]])];
}

/** Not yokken kredi sınırı: genel sınır ve GNO'ya bağlı bantlar (MADDE 17/1). */
function notsuzKrediCevabi(n = 0){
  const L = DATA.load, B = ((L && L.bands) || []).slice().sort((a, b) => a.minGpa - b.minGpa), git = notGir();
  if(!B.length) return {bas: iki("Kredi sınırı için harf notlarınız gerekiyor.", "Your credit limit needs letter grades."), satir: [], git};
  const taban = B[0].max, bant = B.filter(b => b.minGpa).map(b => iki(`${b.max} krediye kadar: GNO en az ${sayi2(b.minGpa)}`, `Up to ${b.max} credits: GPA of at least ${sayi2(b.minGpa)}`));
  if(ilkYariyil()) return {bas: iki(`Birinci yarıyılda planınızdaki derslerin tamamını alırsınız; genel sınır ${taban} kredi.`, `In your first semester you take all of your plan's courses; the general limit is ${taban} credits.`), satir: [YONETMELIK(iki("15 ve 17", "15 and 17"))]};
  return {bas: n && n <= taban ? iki(`Evet, ${n} kredi genel sınırın (${taban}) içinde.`, `Yes, ${n} credits is within the general limit of ${taban}.`) : iki(`Notlarınız girilmediği için genel sınırı söyleyebilirim: ${taban} kredi.`, `Without your grades I can only give the general limit: ${taban} credits.`), satir: [...bant, YONETMELIK("17")], git};
}
/** Tekrar alınınca GNO'yu en çok yükselten dersler, hepsi `harf` ile. */
function tekrarEtkisi(harf = "BB"){
  const g = DATA.gpa, p = Number(harfPuani(harf));
  if(!g || !g.credits) return [];
  return (g.improvable || []).map(c => ({c, yeni: (g.points - c.points + p * c.credits) / g.credits}))
    .filter(x => x.yeni >= g.value + 0.005).sort((a, b) => b.yeni - a.yeni);
}
/** Geçilmiş ama başka bir dersin istediği nota yetmeyen: "INS 4902: INS 4901 en az BB…; notunuz CC". */
const notuYetmeyen = () => (DATA.blockers || []).filter(b => b.reason === "ONSART" && /notunuz /.test(b.detail || ""));
const kalinanlar = () => ((DATA.gpa && DATA.gpa.improvable) || []).filter(c => /^(FF|VF)$/.test(c.grade));
/** "hangi dersleri tekrar almalıyım", "ortalamamı nasıl yükseltirim", "2.00 için ne yapmalıyım" */
function tekrarCevabi(q, an, liste){
  const g = DATA.gpa;
  if(!g || g.value == null || !g.credits) return ilkYariyil() ? {bas: iki("Henüz bitmiş bir döneminiz yok; kaldığınız ders de yok.", "You haven't finished a term yet, so there's nothing to retake."), satir: []}
    : {bas: iki("Kaldığınız ve tekrar alabileceğiniz dersler için harf notlarınız gerekiyor.", "Your letter grades are needed to show what you failed or can retake."), satir: [], git: notGir()};
  const h = tekrarEtkisi("BB").length ? "BB" : "AA", k = kalinanlar(), e = tekrarEtkisi(h), hedef = / [1-4] \d{1,2}(?= )/.test(q) ? gnoCevabi(q, liste) : null;
  const tekrar = / (tekrar\S*|yeniden|retak\S*|repeat\S*|again|kal\S*|fail\S*)(?= )/.test(q), y = notuYetmeyen();
  const bas = hedef ? hedef.bas : tekrar
    ? k.length ? iki(`Tekrar almanız gereken ${k.length} ders var: ${k.map(x => x.course).join(", ")}.`, `You have ${adet(k.length, "course")} to retake: ${k.map(x => x.course).join(", ")}.`)
      : y.length ? iki(`Kaldığınız ders yok, ama ${y[0].course} için gereken nota ulaşmamışsınız.`, `You have no failed courses, but a grade is too low for ${y[0].course}.`)
      : iki("Kaldığınız ders yok; tekrar almak zorunlu değil.", "You have no failed courses, so you don't have to retake any.")
    : e.length ? iki(`GNO'nuzu en çok ${e[0].c.course} yükseltir: tekrar alıp ${h} getirirseniz ${sayi2(g.value)} yerine ${sayi2(e[0].yeni)} olur.`, `Retaking ${e[0].c.course} helps most: with ${h === "AA" ? "an AA" : "a BB"} your GPA goes from ${sayi2(g.value)} to ${sayi2(e[0].yeni)}.`)
      : iki("Tekrar alınca GNO'nuzu belirgin yükseltecek ders görünmüyor.", "Retaking a course wouldn't raise your GPA noticeably.");
  return {bas, satir: [...y.slice(0, 3).map(b => `${b.course}: ${dilde(b.detail)}`),
    e.length ? iki(`Yalnız biri ${h} ile tekrar edilirse GNO:`, `Your GPA after retaking just one with ${h === "AA" ? "an AA" : "a BB"}:`) : "",
    ...e.slice(0, 5).map(({c, yeni}) => `${dersAdi(c)} (${c.grade}): ${sayi2(yeni)}`),
    iki("Son alınan not geçerlidir; AA ile geçilen ders tekrar alınamaz.", "The latest grade counts; a course passed with AA can't be retaken."), YONETMELIK("22")], git: kurtarmaGit()};
}
/** Bugün'ün "Durumunuz" bölümünde: gözetim listesindeki öğrenciye sınır ve çıkış yolu. */
function gozetimSatiriHTML(){
  const s = DATA.standing;
  if(!s || !s.gozetim || !(DATA.gpa && DATA.gpa.credits)) return "";
  const soru = iki("Ortalamamı nasıl yükseltirim?", "How can I raise my GPA?");
  return `<ul class="bgisler" id="bgGozetim" data-cevirme><li class="acil"><span>${esc(iki(`Gözetim listesindesiniz: ${s.sinif}. sınıfta sınır ${sayi2(s.esik)}. Yarıyılda en fazla ${s.maxKredi || 18} kredi.`, `You're on the watch list: the limit in year ${s.sinif} is ${sayi2(s.esik)}. At most ${s.maxKredi || 18} credits a term.`))}</span>
    <button type="button" class="ghost mini" data-bg-sor="${esc(soru)}">${esc(iki("Nasıl yükseltirim?", "How to raise it"))}</button></li></ul>`;
}
/** "DD aldığım dersi tekrar alabilir miyim" */
function gecilenTekrarCevabi(q){
  const m = / (aa|ba|bb|cb|cc|dc|dd|bl|ff|vf)(?= )/.exec(q), h = m ? m[1].toUpperCase() : "";
  if(h === "FF" || h === "VF") return {bas: iki(`Evet; ${h} aldığınız dersi tekrar almanız gerekir.`, `Yes; you have to retake a course with ${h}.`), satir: [iki("Yeniden alınca son not sayılır.", "After a retake the latest grade counts."), YONETMELIK("22")], git: kurtarmaGit()};
  if(h === "AA" || h === "BL") return {bas: iki(`Hayır, ${h} ile geçilen ders tekrar alınamaz.`, `No, a course passed with ${h} can't be retaken.`), satir: [h === "AA" ? YONETMELIK("22") : iki("Kaynak: Öğrenci İşleri 2026-2027 Güz kayıt duyurusu.", "Source: Student Affairs registration notice, Fall 2026-2027.")]};
  return {bas: iki("Evet, geçtiğiniz dersi ortalamanızı yükseltmek için tekrar alabilirsiniz.", "Yes, you can retake a course you've passed to raise your GPA."),
    satir: [iki("Son alınan not geçerlidir; daha düşük gelirse GNO'nuz düşer.", "The latest grade counts, so a lower one brings your GPA down."),
      /^(DD|DC)$/.test(h) ? "" : iki("CC ve üstüyle geçilen dersler, kaydın herkese açıldığı günden başlayarak eklenebiliyor (Öğrenci İşleri 2026-2027 Güz duyurusu).", "Courses passed with CC or better can be added only from the day registration opens to everyone (Student Affairs notice, Fall 2026-2027)."),
      iki("AA ile geçilen ders tekrar alınamaz.", "A course passed with AA can't be retaken."), YONETMELIK("22")], git: kurtarmaGit()};
}
/** "okuldan atılır mıyım" */
function iliskiKesmeCevabi(){
  return {bas: iki("Düşük GNO tek başına okuldan ayrılma sebebi değil; süre sınırı var.", "A low GPA alone doesn't get you dismissed; there is a time limit."),
    satir: [iki("Lisans en fazla yedi yılda bitirilir; hazırlık sayılmaz. Son sınıftakilere bundan sonra ek sınav ve ek süre verilir; o sürede de bitmezse ilişik kesilir.", "You have seven years to finish, not counting prep. Final-year students then get extra exams and extra time; if you still haven't finished, you're dismissed."),
      iki("GNO sınıfınızın sınırının altındaysa gözetim listesine alınırsınız: yarıyılda en fazla 18 kredi.", "If your GPA is below the limit for your year you go on the watch list: at most 18 credits a term."), YONETMELIK(iki("14 ve 21", "14 and 21"))],
    git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}
function azamiSureCevabi(){
  return {bas: iki("Lisans en fazla yedi yılda bitirilir; İngilizce hazırlık sayılmaz.", "You have at most seven years to finish; English prep doesn't count."),
    satir: [iki("Süre dolduğunda son sınıftaki öğrenciye kaldığı dersler için iki ek sınav verilir; kalan ders sayısına göre üç ya da dört yarıyıl daha tanınır.", "When it runs out, final-year students get two extra exams for failed courses and, depending on how many are left, three or four more semesters."), YONETMELIK("14")],
    git: gorunumeGit("roadmapSection", "Yol haritası", "Roadmap")};
}
/** "alttan kaç dersim var" */
function alttanCevabi(){
  const p = anaPanel(), d = DATA.donem;
  if(d === 1) return {bas: iki("Birinci yarıyıldasınız; alttan dersiniz olmaz.", "You're in your first semester, so there's nothing left from earlier ones."), satir: []};
  if(!p || !d) return null;
  if(DATA.load && DATA.load.noTranscript) return {bas: iki("Bunun için başarılan derslerinizi girmelisiniz.", "Add the courses you've passed first."), satir: [], git: notGir()};
  const l = (p.open || []).filter(x => x.term && x.term < d);
  return {bas: l.length ? iki(`Alttan ${l.length} dersiniz var.`, `You have ${adet(l.length, "course")} left from earlier semesters.`) : iki("Alttan dersiniz yok; önceki yarıyılların dersleri tamam.", "Nothing is left from earlier semesters."),
    satir: l.slice(0, 10).map(x => `${dersAdi(x)} (${iki(`${x.term}. yarıyıl`, `semester ${x.term}`)})`).concat(l.length > 10 ? [iki(`ve ${l.length - 10} ders daha`, `and ${l.length - 10} more`)] : []),
    git: gorunumeGit("panels", "İlerleme durumu", "Progress")};
}
/** "üstten ders alabilir miyim" */
function usttenCevabi(){
  if(ilkYariyil()) return {bas: iki("Hayır; birinci yarıyılda planınızın birinci yarıyıl derslerini alırsınız.", "No; in your first semester you take your plan's first-semester courses."),
    satir: [iki("Öğrenimine bahar yarıyılında, bir yarıyıl hazırlıktan sonra başlayanlar önşartsız üst yarıyıl derslerini de alabilir.", "Students who start in spring after one semester of prep can also take later courses that have no prerequisite."), YONETMELIK("15")]};
  const l = (DATA.candidates || []).filter(c => c.termNo && DATA.donem && c.termNo > DATA.donem && c.required);
  return {bas: iki("Evet; önşartını sağladığınız üst yarıyıl derslerini kredi sınırınız içinde alabilirsiniz.", "Yes; you can take later-semester courses if you meet the prerequisites and stay within your credit limit."),
    satir: [l.length ? iki(`Şu an açık olanlardan: ${l.slice(0, 6).map(dersAdi).join(", ")}.`, `Open now: ${l.slice(0, 6).map(dersAdi).join(", ")}.`) : "", YONETMELIK("15")], git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")};
}
/** "kaçıncı sınıfım", "kaçıncı yarıyıldayım" */
function sinifCevabi(q){
  const s = DATA.sinif, kural = iki("Sınıf, planınızda tamamladığınız krediden belirlenir: 30 kredi 2., 60 kredi 3., 95 kredi 4. sınıf.", "Your year comes from the plan credits you've completed: 30 for year 2, 60 for year 3, 95 for year 4.");
  if(/ (yariyil|donem|semester|term)\S*(?= )/.test(q)) return DATA.donem ? {bas: iki(`${DATA.donem}. yarıyıldasınız.`, `You're in semester ${DATA.donem}.`),
    satir: [DATA.donemSource === "beyan" ? iki("Bunu kurulumda siz seçtiniz; değiştirebilirsiniz.", "You chose this in the setup; you can change it.") : iki("Başarılan derslerinizden çıkarıldı; değiştirebilirsiniz.", "Worked out from the courses you've passed; you can change it.")],
    git: gorunumeGit("setupbar", "Yarıyılı değiştir", "Change semester")} : null;
  if(!s) return {bas: iki("Sınıfınız için başarılan dersleriniz gerekiyor.", "Your year needs the courses you've passed."), satir: [kural, YONETMELIK("15")], git: notGir()};
  return {bas: s.kredi === null ? iki(`${s.no}. sınıf öğrencisisiniz.`, `You're a year ${s.no} student.`) : iki(`${s.no}. sınıfsınız: planınızda ${s.kredi} kredi tamam.`, `You're in year ${s.no}: ${s.kredi} credits of your plan are done.`),
    satir: [s.sonraki && s.kredi !== null ? iki(`${s.no + 1}. sınıf için ${+(s.sonraki - s.kredi).toFixed(1)} kredi daha gerekiyor.`, `You need ${+(s.sonraki - s.kredi).toFixed(1)} more credits for year ${s.no + 1}.`) : "", kural, YONETMELIK("15")],
    git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}
/** "kaç AKTS tamamladım", "yüzde kaçı bitti", "kaç AKTS kaldı" */
function ilerlemeCevabi(q){
  const P = (DATA.panels || []).filter(p => p.percent != null), sayi = x => +Number(x || 0).toFixed(1);
  if(!P.length) return null;
  const a = P[0], kal = / (kal\S*|left|remain\S*)(?= )/.test(q);
  const bas = / (akts|ects)\S*(?= )/.test(q) ? kal ? iki(`${sayi(a.ectsTotal - a.ectsDone)} AKTS kaldı.`, `${sayi(a.ectsTotal - a.ectsDone)} ECTS left.`) : iki(`${sayi(a.ectsDone)} AKTS tamamladınız.`, `You've completed ${sayi(a.ectsDone)} ECTS.`)
    : iki(`Planınızın tamamlanan bölümü ${yuzde(a.percent)}.`, `${yuzde(a.percent)} of your plan is done.`);
  return {bas, satir: P.map(p => iki(`${p.program}: ${yuzde(p.percent)} · ${sayi(p.ectsDone)} / ${sayi(p.ectsTotal)} AKTS · ${sayi(p.creditsDone)} / ${sayi(p.creditsTotal)} kredi`,
      `${p.program}: ${yuzde(p.percent)} · ${sayi(p.ectsDone)} of ${sayi(p.ectsTotal)} ECTS · ${sayi(p.creditsDone)} of ${sayi(p.creditsTotal)} credits`)),
    git: gorunumeGit("panels", "İlerleme durumu", "Progress")};
}
/** "bu dönem en zor dersim hangisi": geçmiş not dağılımından. */
function zorDersCevabi(q, an, liste){
  if(!liste.length) return KAYDET_CEVABI();
  const z = p => p.cand.grades && p.cand.grades.difficulty;
  const l = liste.filter(p => z(p) && z(p).score != null && !z(p).lowData).sort((a, b) => z(b).score - z(a).score);
  if(!l.length) return {bas: iki("Programınızdaki dersler için yeterli not verisi yok.", "There isn't enough grade data for the courses in your timetable."), satir: []};
  return {bas: iki(`Geçmiş notlara göre en zor dersiniz ${l[0].cand.course}.`, `Going by past grades, your hardest course is ${l[0].cand.course}.`),
    satir: l.slice(0, 5).map(p => iki(`${dersAdi(p.cand)}: zorluk ${z(p).score}/10, geçme oranı ${yuzde(z(p).passRate)}`, `${dersAdi(p.cand)}: difficulty ${z(p).score}/10, pass rate ${yuzde(z(p).passRate)}`)),
    git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")};
}
/** "seçmeli ne zaman alırım", "kaç seçmelim kaldı" */
function secmeliZamanCevabi(){
  const p = anaPanel();
  if(!p) return null;
  const l = (p.open || []).filter(x => !x.required), T = [...new Set(l.map(x => x.term).filter(Boolean))].sort((a, b) => a - b);
  if(!l.length) return {bas: iki("Planınızda kalan seçmeli yok.", "No electives are left in your plan."), satir: [], git: gorunumeGit("panels", "İlerleme durumu", "Progress")};
  return {bas: T.length ? iki(`Planınızda ${l.length} seçmeli kaldı; ilki ${T[0]}. yarıyılda.`, `You have ${adet(l.length, "elective")} left; the first is in semester ${T[0]}.`) : iki(`Planınızda ${l.length} seçmeli kaldı.`, `You have ${adet(l.length, "elective")} left.`),
    satir: T.map(t => iki(`${t}. yarıyıl: ${l.filter(x => x.term === t).length} seçmeli`, `Semester ${t}: ${adet(l.filter(x => x.term === t).length, "elective")}`)),
    git: gorunumeGit("panels", "İlerleme durumu", "Progress")};
}
/** "okulu uzatır mıyım", "bu dönem mezun olabilir miyim" */
function uzamaCevabi(q){
  const p = ((DATA.roadmap && DATA.roadmap.programs) || []).find(x => x.role === "ANADAL" && x.finish);
  if(!p) return mezuniyetCevabi();
  const git = gorunumeGit("roadmapSection", "Yol haritası", "Roadmap"), son = p.finish.label;
  const satir = [iki(`${p.remaining} ders, ${p.remainingCredits} kredi kaldı.`, `${adet(p.remaining, "course")}, ${p.remainingCredits} credits left.`)];
  if(/ (bu|this) (donem|yariyil|yil|term|semester|year)(?= )/.test(q)) return {bas: p.finish.index === 0 ? iki("Evet; bu dönemki dersleri geçerseniz planınız tamamlanıyor.", "Yes; if you pass this term's courses your plan is complete.")
    : iki(`Hayır; bu plana göre en erken bitiş ${son}.`, `No; on this plan the earliest finish is ${dilde(son)}.`), satir, git};
  const n = p.nominal ? p.finish.index - p.nominal.index : null;
  if(n === null) return mezuniyetCevabi();
  return {bas: n > 0 ? iki(`Bu plana göre ${n} yarıyıl uzuyor: bitiş ${son}.`, `On this plan you need ${adet(n, "extra semester")}: you finish in ${dilde(son)}.`) : iki(`Bu plana göre uzamıyor: bitiş ${son}.`, `On this plan you finish on time, in ${dilde(son)}.`), satir, git};
}
/** "en az kaç kredi almalıyım" */
function enAzKrediCevabi(){
  const L = DATA.load, muaf = ((L && L.reasons) || []).find(x => /^alt sınır uygulanmaz/.test(x)), g = DATA.standing && DATA.standing.gozetim;
  return {bas: muaf || g ? iki("Sizin için alt sınır yok.", "There's no minimum for you.") : iki("Yarıyılda en az 13 kredi alınır.", "You take at least 13 credits a term."),
    satir: [iki("13 kredilik alt sınır birinci yarıyılda, ÇAP'ta, son sınıfta ve gözetim listesinde uygulanmaz.", "The 13-credit minimum doesn't apply in the first semester, to double majors, in the final year or on the watch list."), YONETMELIK("17")],
    git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}
/** "hangi derslerin önşartı eksik" */
function onsartEksikCevabi(){
  const l = (DATA.blockers || []).filter(b => b.reason === "ONSART");
  return {bas: l.length ? iki(`Önşartı eksik olduğu için alamadığınız ${l.length} ders var.`, `${adet(l.length, "course")} you can't take yet because of a missing prerequisite.`) : iki("Önşartı eksik ders görünmüyor.", "No courses are blocked by a missing prerequisite."),
    satir: l.slice(0, 8).map(b => `${b.course}: ${dilde(b.detail)}`), git: gorunumeGit("blockSection", "Alınamayan dersler", "Unavailable courses")};
}
/** "şartlı geçtiğim dersler" */
function sartliCevabi(){
  const l = (DATA.gpa && DATA.gpa.conditional) || [];
  return {bas: l.length ? iki(`Şartlı geçtiğiniz ${l.length} ders var.`, `You have ${l.length} conditional pass${l.length === 1 ? "" : "es"}.`) : iki("Şartlı geçtiğiniz ders yok.", "You have no conditional passes."),
    satir: [l.slice(0, 20).join(", "), iki("DD, DD+, DC ve DC+ şartlı geçer nottur; mezuniyette GNO en az 2.00 olmalı.", "DD, DD+, DC and DC+ are conditional passes; you need a GPA of at least 2.00 to graduate."), YONETMELIK(iki("20 ve 31", "20 and 31"))], git: kurtarmaGit()};
}
/* "… nedir", "… ne demek": arayüzde geçen terimler. [desen, tr, en, madde] */
/** @type {[RegExp, string, string, string?][]} */
const TERIMLER = [
  [/ (kredi\S* .*(akts|ects)|(akts|ects)\S* .*kredi|credits? .*ects|ects .*credits?)(?= )/, "İTÜ kredisi dersin haftalık saatine, AKTS toplam iş yüküne göre verilir. Kredi sınırı, sınıf ve GNO krediyle hesaplanır.", "ITU credits follow a course's weekly hours; ECTS follows its total workload. The credit limit, your year and your GPA use ITU credits."],
  [/ (akts|ects)\S*(?= )/, "AKTS, Avrupa Kredi Transfer Sistemi'dir: bir dersin toplam iş yükünü gösterir. Bir yarıyıl yaklaşık 30 AKTS'dir.", "ECTS is the European Credit Transfer System: it shows a course's total workload. A semester is about 30 ECTS."],
  [/ (cap|cift ?anadal|double major)(?= )/, "ÇAP (çift anadal), kendi bölümünüzle birlikte ikinci bir lisans programını okumaktır; iki diploma alırsınız.", "A double major (ÇAP) means studying a second undergraduate program alongside your own; you get two diplomas."],
  [/ (yandal|yan dal|minor)(?= )/, "Yandal, kendi bölümünüzün yanında başka bir alandan sınırlı sayıda ders almaktır; diploma değil sertifika verilir.", "A minor is a limited set of courses from another field; you get a certificate, not a second diploma."],
  [/ crn\S*(?= )/, "CRN bir şubenin kayıt numarasıdır. Aynı dersin her şubesinin CRN'si ayrıdır; Kepler'de derse değil CRN'ye kaydolursunuz.", "A CRN is a section's registration number. Each section of a course has its own; on Kepler you register for a CRN, not a course."],
  [/ (havuz\S*|secmeli\S*|pool|electives?)(?= )/, "Seçmeli havuzu, planınızdaki bir seçmeli yerini doldurabilecek derslerin listesidir. Her yer için havuzdan bir ders seçersiniz.", "An elective pool is the list of courses that can fill an elective place in your plan. You pick one course for each place."],
  [/ (onsart\S*|on kosul\S*|prerequisites?)(?= )/, "Önşart, bir derse kaydolmadan önce geçmeniz gereken derstir. Dersin sayfasında yoksa en az DD yeterlidir.", "A prerequisite is a course you must pass before you can register for another. Unless the course page says otherwise, DD is enough.", "16"],
  [/ vf(?= )/, "VF, vizesiz ya da devamsız başarısız demektir: yarıyıl sonu sınavına girilmez, GNO'ya 0 puanla girer.", "VF means you failed without earning the right to sit the final. It counts as 0 in your GPA.", "20"],
  [/ bl(?= )/, "BL, kredisiz alınan dersten başarılı demektir; GNO'ya girmez.", "BL means you passed a course taken without credit; it isn't part of your GPA.", "20"],
  [/ bz(?= )/, "BZ, kredisiz alınan dersten başarısız demektir; GNO'ya girmez.", "BZ means you failed a course taken without credit; it isn't part of your GPA.", "20"],
  [/ sartli\S*(?= )/, "DD, DD+, DC ve DC+ şartlı geçer nottur: ders geçilir, ama mezuniyette GNO en az 2.00 olmalıdır.", "DD, DD+, DC and DC+ are conditional passes: you pass, but you need a GPA of at least 2.00 to graduate.", "20"],
  [/ (ekle ?birak\S*|add ?drop)(?= )/, "Ekle-bırak, dönem başında programınıza ders ekleyip çıkarabildiğiniz süredir.", "Add/drop is the period at the start of term when you can add and drop courses."],
];
function terimCevabi(q){
  const t = TERIMLER.find(([re]) => re.test(q));
  return t ? {bas: iki(t[1], t[2]), satir: [t[3] ? YONETMELIK(t[3]) : ""]} : null;
}
/** "bıraktığım dersi tekrar almak zorunda mıyım" */
function birakilanCevabi(){
  return {bas: iki("Bıraktığınız ders geçilmiş sayılmaz; planınızda zorunluysa yeniden almanız gerekir.", "A course you withdrew from isn't passed; if your plan requires it you have to take it again."),
    satir: [iki("Notu T olarak görünür ve GNO'ya girmez.", "It shows as T and isn't part of your GPA."), YONETMELIK(iki("17 ve 20", "17 and 20"))]};
}
/** "hazırlık ortalamaya sayılır mı" */
function hazirlikNotuCevabi(){
  return {bas: iki("GNO yalnız kredili derslerden hesaplanır; hazırlığın notları ayrı yönetmeliğe bağlıdır.", "Your GPA comes only from courses with credits; prep grades follow a separate regulation."),
    satir: [iki("Hazırlıkta geçen süre yedi yıllık azami süreye de sayılmaz.", "Time spent in prep doesn't count toward the seven-year limit either."), YONETMELIK(iki("14 ve 19", "14 and 19"))]};
}
/** "tek dersim kaldı", "tek ders sınavı" */
function tekDersCevabi(){
  return {bas: iki("Mezuniyetine tek ders kalan öğrenci, o dersin yarıyıl sonu sınavına sınırsız girebilir.", "If one course stands between you and graduation, you can sit its final as many times as you need."),
    satir: [iki("Koşul: uygulamalı dersler ve Tasarım Projesi I ile II geçilmiş, tek dersin sınavına daha önce bir kez girme hakkı alınmış olmalı.", "Conditions: practical courses and Design Project I and II are passed, and you've already earned the right to sit that course's final once."),
      iki("Fakültenize dilekçeyle başvurursunuz; not yalnız bu sınavdan verilir.", "You apply to your faculty with a petition; only this exam counts for the grade."), YONETMELIK("14")]};
}
/** "mezun olmak için kaç ortalama lazım" */
function mezuniyetGnoCevabi(){
  const g = DATA.gpa, v = g && g.credits ? g.value : null;
  return {bas: iki("Mezun olmak için GNO en az 2.00 olmalı.", "You need a GPA of at least 2.00 to graduate."),
    satir: [v == null ? "" : v >= 2 ? iki(`GNO'nuz ${sayi2(v)}; bu koşul tamam.`, `Your GPA is ${sayi2(v)}, so you meet this.`) : iki(`GNO'nuz ${sayi2(v)}; ${sayi2(2 - v)} eksik.`, `Your GPA is ${sayi2(v)}, ${sayi2(2 - v)} short.`),
      iki("Dersler biter ama GNO 2.00'a ulaşmazsa, planınızdan seçtiğiniz derslerin sınavına sınırsız girebilirsiniz; fakülteye yazılı başvurulur.", "If your courses are done but your GPA is under 2.00, you can sit exams of courses you choose from your plan without limit; you apply to your faculty in writing."), YONETMELIK(iki("14 ve 31", "14 and 31"))],
    git: v != null && v < 2 ? kurtarmaGit() : null};
}
function transkriptGirCevabi(){
  return {bas: iki("OBS ya da e-Devlet transkriptinizi PDF olarak yükleyebilir, metnini yapıştırabilir ya da dersleri tek tek işaretleyebilirsiniz.", "You can upload your OBS or e-Devlet transcript as a PDF, paste its text, or tick courses one by one."),
    satir: [iki("Dosya tarayıcınızda okunur; hiçbir yere gönderilmez.", "The file is read in your browser and isn't sent anywhere.")], git: notGir()};
}
/** Birinci yarıyılda "ne almalıyım": seçim yok, planın birinci yarıyılı. */
function ilkYariyilCevabi(q){
  const p = anaPanel(), l = ((p && p.open) || []).filter(x => x.term === 1);
  if(/ (cap|yandal\S*|minor|double)(?= )/.test(q) || !ilkYariyil() || !l.length) return null;
  return {bas: iki(`Planınızdaki birinci yarıyıl derslerinin tamamını alırsınız: ${l.length} ders.`, `You take all of your plan's first-semester courses: ${adet(l.length, "course")}.`),
    satir: [...l.map(dersAdi), iki("Üst yarıyıl derslerine kaydolunmaz.", "You can't register for later-semester courses."), YONETMELIK("15")],
    git: gorunumeGit("schedSection", "Önerilen program", "Suggested timetable")};
}

/* 10d'nin tablolarından önce bakılan satırlar. Sıra önemli: özel olan üstte. */
/** @type {[RegExp, Function][]} */
const DURUM_SORULARI = [
  [/ (izledigim|izliyorum|izleme listem\S*|watching)(?= )| (yer|kontenjan\S*|sube\S*|dolu)( \S+){0,4} (haber|bildirim\S*|izle(?!nce)\S*|takib\S*|takip)(?= )| bildirim\S*( \S+){0,3} (ac\S*|gel\S*|al\S*|nasil)(?= )| notifications?(?= )| watch( \S+){0,2} (quota|seats?|courses?)(?= )| (tell|let|notify|alert) me( \S+){0,5} (seats?|spots?)(?= )/, izlemeCevabi],
  [/ (birak\S*|cekil\S*|withdr\S*|dropped)( \S+){0,4} (tekrar|yeniden|again|retake|repeat)(?= )/, birakilanCevabi],
  [/ (hazirlik\S*|prep)( \S+){0,4} (gno\S*|agno\S*|ortalama\S*|gpa|average)(?= )/, hazirlikNotuCevabi],
  [/ (nedir|ne demek\S*|ne anlama\S*|fark\S* ne(dir)?|what is( an?)?|what are|what does|what s( an?)?|means?|meaning)(?= )(?!.* (my|benim) )/, terimCevabi],
  [/ (cap|yandal\S*|double major|minor)(?= ).* (ortalama\S*|gno|gpa|average|not\S*)(?= )/, (q, an) => / (ders\S*|ne zaman|when)(?= )/.test(q) ? null : capYandalCevabi(q)],
  [/ (kac|hangi) ders(ten|lerden) kal(dim|mis\S*)(?= )| (ders|dersten|derslerden) kaldim(?= )| (how many|which|what) (courses?|classes)( \S+){0,2} fail\S*(?= )/, tekrarCevabi],
  [/ devamsizlik\S* kal(irsam|sam|inca|irsa\S*|mak|dim)(?= )| (fail|failing) (for|due to|because of|from) (attendance|absences?)(?= )/, () => harfCevabi(" vf alirsam ne olur ")],
  [/ (ders|dersten) kal(irsam|sam|inca|irsa\S*)(?= )| if i fail( \S+){0,2} (course|class)(?= )/, () => harfCevabi(" ff alirsam ne olur ")],
  [/ (en az|asgari|minimum|min|at least)( kac)? (kredi\S*|credits?)(?= )| (en az|asgari|minimum) (kac|how many) (kredi|credits?)(?= )| kredi (alt sinir\S*|asgari)(?= )| \d{1,2} kredi(den|nin) (az|alti\S*)(?= )| (less|fewer) than \d+ credits(?= )/, enAzKrediCevabi],
  [/ (uzat\S*|uzar\S*|uzuyor\S*|zamaninda|on time|extra (semester|term|year)\S*)(?= )(?=.*)(?!.* (final|sinav|teslim))| (bu|this) (donem|yariyil|yil|term|semester|year)( \S+){0,2} (mezun|graduat)\S*(?= )| (graduate|finish)( \S+){0,2} this (term|semester|year)(?= )/, uzamaCevabi],
  [/ onsart\S*( \S+){0,2} (eksik|yok|tamam\S*|saglam\S*)\S*(?= )| missing( \S+)? prerequisites?(?= )| prerequisites?( \S+){0,3} (missing|not met)(?= )/, onsartEksikCevabi],
  [/ sartli( \S+){0,2} (gec\S*|ders\S*)(?= )| conditional (pass\S*|courses?)(?= )/, sartliCevabi],
  [/ (aa|ba|bb|cb|cc|dc|dd|bl|ff|vf)\S* .*(tekrar\S*|yeniden|retak\S*|repeat\S*|again)(?= )| (gectigim|gecilen|basardigim|verdigim) ders\S* .*(tekrar\S*|yeniden)(?= )| (retak\S*|repeat\S*) .*(passed|aa|ba|bb|cb|cc|dc|dd)(?= )| passed .*(again|retak\S*|repeat\S*)(?= )/, gecilenTekrarCevabi],
  [/ (hangi|which|what) (ders\S*|courses?)( \S+){0,3} (tekrar\S*|yeniden|retak\S*|repeat\S*|again)(?= )| (tekrar|yeniden) al(mam|mali\S*|inacak|acagim)( \S+){0,2} (ders\S*|gerek\S*|lazim)(?= )| (tekrar|yeniden) (almaliyim|almam)(?= )| (retake|repeat)( \S+)? (list|courses?)(?= )/, tekrarCevabi],
  [/ (gno|agno|gano|gpa|ortalama|average|not ortalama)\S*( \S+){0,3} (yuksel\S*|yukselt\S*|artir\S*|artar|toparla\S*|duzelt\S*|cikar\S*|cikart\S*|raise|improve|increase|up)(?= )| (raise|improve|increase|boost|fix|bring up)( \S+){0,2} (gpa|average|grades?)(?= )| not(um|umu|larim|larimi) (yuksel\S*|yukselt\S*|duzelt\S*)(?= )| (gno|agno|gano|gpa|ortalama|average)\S*( \S+){0,2} (dusuk|kotu|low|bad)(?= )| [1-4] \d{1,2} (icin|olmasi icin|yapmak icin) ne (yap\S*|gerek\S*)(?= )/, (q, an, liste) => / (yaz okul\S*|yazin|summer)(?= )/.test(q) ? null : tekrarCevabi(q, an, liste)],
  [/ (okul\S*|universite\S*|bolum\S*|ben)?( \S+)? ?atil(ir|di|a|ma)\S*(?= )| (ilisi[gk]\S*|kayd\S*) (kes\S*|sil\S*)(?= )| (expel\S*|dismiss\S*|kicked out|thrown out)(?= )/, iliskiKesmeCevabi],
  [/ kac (yil|sene)\S*( \S+){0,2} (mezun|bitir)\S*(?= )| (\d|yedi) (yil|sene)\S*( \S+){0,2} bit\S*(?= )| time limit(?= )(?=.* (degree|finish|graduate|study) )| azami( \S+)? sure\S*(?= )| en (fazla|cok|gec|uzun) kac (yil|sene|yariyil)\S*(?= )| (kac (yil|sene)\S*|sure sinir\S*)( \S+){0,2} (okuyabil\S*|bitirmem|bitirmek|hakk\S*)(?= )| maximum( \S+)? (duration|time|years|semesters)(?= )| how (many years|long) can i (stay|study|take)(?= )/, azamiSureCevabi],
  [/ (tek|(sadece|yalniz\S*) (bir|1|tek)) ders\S*(?= )(?=.* (sinav\S*|kal\S*|hak\S*|mezun\S*|ne ol\S*) )| (one|single) (remaining )?(course|class)( \S+){0,3} (exam|left|remaining)(?= )/, tekDersCevabi],
  [/ alttan(?= )| geride (kalan|kac)? ?ders\S*(?= )| (courses?|classes) ((left|remaining) )?from (earlier|previous|past) (semesters?|terms?|years?)(?= )| (am i|how far) behind(?= )/, alttanCevabi],
  [/ ustten(?= )| (ikinci|ucuncu|dorduncu|[234]) sinif( \S+)? ders\S*( \S+){0,2} al(abil\S*|mak|sam)(?= )| ust (yariyil|donem|sinif)\S*( \S+){0,2} ders\S*(?= )| (later|upper|higher|next)( (semester|term|year|level))?( s)? (courses?|classes) (early|now|in advance)(?= )| (upper|higher|later) (semester|term|year|level)( \S+)? (courses?|classes)(?= )/, usttenCevabi],
  [/ (ikinci|ucuncu|dorduncu|[234]) sinif (icin|olmak|olmam)( \S+){0,3} (kredi\S*|gerek\S*|lazim)(?= )| credits?( \S+){0,5} (second|third|fourth|2nd|3rd|4th|senior|junior) year(?= )| kac(inci)? sinif(im|tayim|dayim|sin\S*|ogrenci\S*)?(?= )(?!.* (ders|dersi|crn)(?= ))| kacinci (yariyil|donem)\S*(?= )(?!.* ders\S*(?= ))| (what|which) (year|semester) am i(?= )/, sinifCevabi],
  [/ (mezun\S*|graduat\S*|diploma\S*)( \S+){0,4} (gno|agno|gano|gpa|ortalama|average)\S*(?= )(?!.* olur )| (gno|agno|gano|gpa|ortalama|average)\S*( \S+){0,5} (mezun\S*|graduat\S*)(?= )(?!.* olur )/, mezuniyetGnoCevabi],
  [/ kac (akts|ects)\S*(?= )| (akts|ects)\S*( \S+){0,2} (tamam\S*|bitir\S*|kal\S*|completed|done|left)(?= )| how many ects(?= )| (yuzde\S*|ne kadar\S*|percent\S*|how much)( \S+){0,4} (bitti\S*|bitirdi\S*|tamam\S*|done|complete\S*|finished)(?= )(?!.* (ders|dersin|class|lecture) )/, ilerlemeCevabi],
  [/ (en )?(zor(?!un)\S*|hardest|difficult|toughest)( \S+){0,2} (ders\S*|courses?|class\S*)(?= )| (ders\S*|courses?|class\S*)( \S+){0,3} (en )?(zor(?!un)\S*|hardest|hard|difficult)(?= )/, zorDersCevabi],
  [/ (secmeli\S*|electives?)( \S+){0,4} (ne zaman|kacinci|hangi (donem|yariyil)\S*|when|which (semester|term))(?= )| (ne zaman|when)( \S+){0,4} (secmeli\S*|electives?)(?= )| (kac|how many) (secmeli\S*|electives?)(?= )/, secmeliZamanCevabi],
  [/ burs\S*(?= )| scholarships?(?= )/, bursYurtCevabi(/ burs/, "Burs koşulları araçta yok; koşulu bursu veren kurum belirler.", "Scholarship rules aren't in the tool; the organisation that gives the scholarship sets them.")],
  [/ hazirli[kg]\S*( \S+){0,3} (atla\S*|muaf\S*|gec\S*|sinav\S*)(?= )| (yeterlilik|yeterlik|proficiency|prep)( \S+)? (sinav\S*|exam\S*)(?= )| (skip|exempt\S*)( \S+){0,3} prep\S*(?= )/, duyuruyaBak(/ (hazirlik|yeterli\S*|yabanci dil)/, "Hazırlık muafiyeti ve yeterlik sınavı bilgileri araçta yok.", "English prep exemption and proficiency exam details aren't in the tool.")],
  [/ (transkript\S*|transcript|notlarim\S*|gectigim ders\S*|basarilan ders\S*)( \S+){0,3} (nerede\S*|gir\S*|ekle\S*|yukle\S*|yapistir\S*|aktar\S*|upload|import|paste)(?= )| (add|enter|upload|import|paste)( \S+){0,3} (transcript|grades)(?= )/, transkriptGirCevabi],
  [/ (hangi dersleri? al|ne almaliyim|ne alayim|what (courses )?(should|can) i take|alabilecegim ders)/, ilkYariyilCevabi],
];
