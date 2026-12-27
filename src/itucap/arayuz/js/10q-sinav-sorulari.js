/* ★★ FAZ 297 — SINAV SORULARI VE SORUNUN DEVAMI. Ölçüm (27.12.2026, final
   haftası): 102 yeni sorunun 38'i aynı uzun final listesini, 22'si de başka bir
   sorunun cevabını alıyordu ("sınava geç kalırsam ne olur" → final listesi,
   "çekildiğim ders GNO'yu etkiler mi" → GNO'nuz 2.78). "Peki yarın?" takvime
   "Peki" adlı kayıt eklemeyi öneriyordu.

   · `SINAV_SORULARI` bütün tablolardan ve iş cümlelerinden (10o) ÖNCE
     bakılıyor; sorulan ne ise yalnız onu söylüyor (o gün, sayı, son sınav…).
   · `devamSorusu`: "peki yarın?", "ya BLG 223E?" önceki soruyla birleşiyor.
     Önceki soru yalnız bellekte; kaydedilmiyor, bir yere gitmiyor.
   · Sınav kuralları İTÜ Sınav Uygulama Yönergesi'nden (Senato, 04.02.2026,
     904 sayılı karar; 27.12.2026'da okundu), madde numarasıyla. */
const SINAV_SOZ = "(final\\S*|sinav\\S*|vize\\S*|exams?|finals?|midterms?)";
/* "yarın finalim var" bir cümle (takvime eklenir); "var mı" soru. */
const SORAR = / (m[iu]|hangi\S*|kac\S*|ne|neler|nere\S*|is there|are there|do i|which|what|when|where|any|finaller\S*|sinavlar\S*|finals|exams)(?= )/;
const kuralGit = () => disSayfa("Sınav kuralları", "Exam rules", "sinavKurallari");
const YONERGE_KAYNAK = m => iki(`Kaynak: İTÜ Sınav Uygulama Yönergesi, madde ${m}.`, `Source: ITU exam rules, article ${m.replace(" ve ", " and ")}.`);
const listeyeGit = () => gorunumeGit("schedSection", "Final listesi", "All finals");
const kalanFinaller = (an, liste) => finallerim(sinavListesi(liste, an.tarih), gunKodu(an.tarih), an.dk);
const finalSatiri = ({p, f}) => `${p.cand.course}: ${finalYazi(f)}`;
/** "Sıradaki GEO 321E: 6 Ocak Çarşamba, 12:00–14:00, …" */
const siradakiFinal = x => x ? iki(`Sıradaki ${finalSatiri(x)}`, `Next is ${finalSatiri(x)}`) : "";

/** Finallerin hepsi bittiyse söylenecek; hiç yoksa null (eski tablo cevaplıyor). */
function finalBittiCevabi(an, liste){
  const l = finallerim(sinavListesi(liste, an.tarih), "");
  if(!l.length) return null;
  const son = l[l.length - 1], m = siradakiDiger("not", gunKodu(an.tarih));
  return {bas: iki("Finalleriniz bitti.", "Your finals are over."),
    satir: [iki(`Sonuncusu ${finalSatiri(son)}`, `The last was ${finalSatiri(son)}`), m ? iki(`Harf notlarının son giriş günü ${gunluk(m[0])}.`, `Letter grades are due by ${gunluk(m[0])}.`) : ""], git: listeyeGit()};
}
/** "bugün final var mı", "bu hafta hangi sınavlarım var". Yalnız o gün ya da hafta. */
function sinavGunuCevabi(q, an, liste){
  if(/ (calis\S*|study\S*|ekle\S*|add)(?= )/.test(q)) return null;
  const bugun = gunKodu(an.tarih), hafta = / (gelecek hafta|haftaya|onumuzdeki hafta|next week)/.test(q) ? 1 : / (bu hafta|this week)/.test(q) ? 0 : -1;
  const gun = soruGunu(q, an);
  if(!gun && hafta < 0) return null;
  const pzt = gunEkle(an.tarih, 1 - an.gun + 7 * hafta);
  const [bas, son] = gun ? [gunKodu(gun), gunKodu(gun)] : [hafta ? gunKodu(pzt) : bugun, gunKodu(gunEkle(pzt, 6))];
  const hepsi = sinavListesi(liste, an.tarih), vize = / (vize\S*|midterms?)(?= )/.test(q);
  const f = vize ? [] : finallerim(hepsi, "").filter(x => x.f.date >= bas && x.f.date <= son);
  const k = kisiselTarihler().filter(x => !x.done && x.date >= bas && x.date <= son && /^(vize|quiz)$/.test(x.kind));
  if(!hepsi.length && !k.length) return null;
  const fark = gun ? gunFarki(bas, bugun) : 0;
  const Ad = hafta >= 0 && !gun ? hafta ? iki("Gelecek hafta", "Next week") : iki("Bu hafta", "This week")
    : fark === 0 ? iki("Bugün", "Today") : fark === 1 ? iki("Yarın", "Tomorrow") : gunluk(bas);
  const n = f.length + k.length, yakin = kalanFinaller(an, liste);
  const satir = [...f.map(x => gun ? `${x.p.cand.course}, ${hhmm(x.f.start)}–${hhmm(x.f.end)}${x.f.place ? ", " + sinavYeriYazi(x.f.place) : iki(", yer bölümce duyurulacak", ", room to be announced by the department")}` : finalSatiri(x)),
    ...k.map(x => [gun ? "" : gunluk(x.date), x.course, x.title, x.time].filter(Boolean).join(" · "))];
  const finalMi = f.length && !k.length;
  if(n) return {bas: finalMi ? iki(`${Ad} ${n} finaliniz var.`, `${Ad}: ${adet(n, "final")}.`) : iki(`${Ad} ${n} sınavınız var.`, `${Ad}: ${adet(n, "exam")}.`), satir, git: listeyeGit()};
  const yakinVize = kisiselTarihler().filter(x => !x.done && x.date > son && x.kind === "vize").sort((a, b) => a.date.localeCompare(b.date))[0];
  const donemde = yakin.length && !vize && (/ finals?/.test(q) || gunFarki(yakin[0].f.date, bugun) <= 21);
  const ornek = [gunEkle(an.tarih, 7), hepsi.length ? hepsi[0].cand.course : "BLG 223E"];
  return {bas: donemde ? iki(`${Ad} finaliniz yok.`, `${Ad}: no finals.`) : iki(`${Ad} için takviminizde sınav yok.`, `${Ad}: no exams in your calendar.`),
    satir: donemde ? [siradakiFinal(yakin.find(x => x.f.date > son) || yakin[0])]
      : [yakinVize ? iki(`Sıradaki: ${[yakinVize.course, yakinVize.title].filter(Boolean).join(" ")}, ${gunluk(yakinVize.date)}`, `Next: ${[yakinVize.course, yakinVize.title].filter(Boolean).join(" ")}, ${gunluk(yakinVize.date)}`) : "",
        iki(`Vize ve quiz tarihleri İTÜ takviminde yok; “${gunYazi(gunKodu(ornek[0]))} ${ornek[1]} vizesi ekle” yazarsanız ben eklerim.`, `Midterm and quiz dates aren't in ITU's calendar; type “add ${ornek[1]} midterm ${dilde(gunYazi(gunKodu(ornek[0])))}” and I'll add it.`)],
    git: donemde ? listeyeGit() : gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** "kaç finalim kaldı": sayı, ilki, sonuncusu. */
function finalSayisiCevabi(q, an, liste){
  const l = kalanFinaller(an, liste), hepsi = finallerim(sinavListesi(liste, an.tarih), "").length;
  if(!l.length) return finalBittiCevabi(an, liste);
  const bugun = gunKodu(an.tarih), son = l[l.length - 1];
  return {bas: hepsi > l.length ? iki(`${l.length} finaliniz kaldı, ${hepsi - l.length} sınav bitti.`, `You have ${adet(l.length, "final")} left, ${hepsi - l.length} done.`) : iki(`${l.length} finaliniz var.`, `You have ${adet(l.length, "final")}.`),
    satir: [iki(`İlki ${finalSatiri(l[0])} (${kacGun(l[0].f.date, bugun)})`, `First: ${finalSatiri(l[0])} (${dilde(kacGun(l[0].f.date, bugun))})`), l.length > 1 ? iki(`Sonuncusu ${finalSatiri(son)}`, `Last: ${finalSatiri(son)}`) : ""], git: listeyeGit()};
}
/** "son finalim ne zaman", "sınavlarım ne zaman bitiyor" · "sıradaki finalim nerede". */
function ucFinalCevabi(son){
  return (q, an, liste) => {
    const l = kalanFinaller(an, liste);
    if(!son && !/ final/.test(q)){                                    // dönem içinde sıradaki sınav vize olabilir
      const v = kisiselTarihler().filter(k => !k.done && /^(vize|quiz)$/.test(k.kind) && k.date >= gunKodu(an.tarih) && (!l.length || k.date < l[0].f.date)).sort((a, b) => a.date.localeCompare(b.date))[0];
      if(v) return {bas: iki(`Sıradaki sınavınız ${[v.course, v.title].filter(Boolean).join(" ")}, ${kacGun(v.date, gunKodu(an.tarih))}.`, `Your next exam is ${[v.course, v.title].filter(Boolean).join(" ")}, ${dilde(kacGun(v.date, gunKodu(an.tarih)))}.`),
        satir: [[gunluk(v.date), v.time].filter(Boolean).join(", ")], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
    }
    if(!l.length) return finalBittiCevabi(an, liste);
    const x = son ? l[l.length - 1] : l[0], bugun = gunKodu(an.tarih), n = l.length - 1;
    const c = x.p.cand.course, kac = kacGun(x.f.date, bugun);
    return {bas: son ? iki(`Son finaliniz ${c}, ${kac}.`, `Your last final is ${c}, ${dilde(kac)}.`) : iki(`Sıradaki finaliniz ${c}, ${kac}.`, `Your next final is ${c}, ${dilde(kac)}.`),
      satir: [finalYazi(x.f), son ? n ? iki(`Ondan önce ${n} finaliniz daha var.`, `You have ${n} more before it.`) : "" : n ? iki(`Sonra ${finalSatiri(l[1])}`, `Then ${finalSatiri(l[1])}`) : iki("Bu, son finaliniz.", "It's your last one.")], git: listeyeGit()};
  };
}
const bosGun = n => n > 0 ? iki(`${n} boş gün`, `${adet(n, "free day")}`) : n === 0 ? iki("art arda günler", "back-to-back days") : iki("aynı gün", "same day");
/** "finaller arasında kaç gün var"; iki ders yazılmışsa yalnız o ikisi. */
function finalArasiCevabi(q, an, liste){
  const hepsi = finallerim(sinavListesi(liste, an.tarih), ""), kodlar = [...q.matchAll(/ ([a-z]{2,4}) ?(\d{3,4})(el|e|l)?(?= )/g)].map(m => m[1] + m[2]);
  if(kodlar.length > 1){
    const [a, b] = kodlar.slice(0, 2).map(k => hepsi.find(x => hosgorKatla(x.p.cand.course).replace(/ /g, "").startsWith(k)));
    if(!a || !b || a === b) return null;
    const [x, y] = [a, b].sort((s, t) => s.f.date.localeCompare(t.f.date) || s.f.start - t.f.start), n = gunFarki(y.f.date, x.f.date) - 1;
    return {bas: n > 0 ? iki(`${x.p.cand.course} ile ${y.p.cand.course} finali arasında ${n} boş gün var.`, `There ${n === 1 ? "is" : "are"} ${adet(n, "free day")} between your ${x.p.cand.course} and ${y.p.cand.course} finals.`)
        : n === 0 ? iki(`${x.p.cand.course} ve ${y.p.cand.course} finalleri art arda günlerde.`, `Your ${x.p.cand.course} and ${y.p.cand.course} finals are on back-to-back days.`)
        : iki(`${x.p.cand.course} ve ${y.p.cand.course} finalleri aynı gün.`, `Your ${x.p.cand.course} and ${y.p.cand.course} finals are on the same day.`),
      satir: [finalSatiri(x), finalSatiri(y)], git: listeyeGit()};
  }
  const l = kalanFinaller(an, liste);
  if(!l.length) return finalBittiCevabi(an, liste);
  if(l.length === 1) return {bas: iki("Tek finaliniz kaldı.", "You have one final left."), satir: [finalSatiri(l[0])], git: listeyeGit()};
  const ara = l.slice(1).map((x, i) => ({a: l[i], b: x, n: gunFarki(x.f.date, l[i].f.date) - 1})), uzun = ara.reduce((s, x) => x.n > s.n ? x : s);
  return {bas: uzun.n > 0 ? iki(`Finalleriniz arasındaki en uzun ara ${uzun.n} gün: ${uzun.a.p.cand.course} ile ${uzun.b.p.cand.course} arasında.`, `The longest gap between your finals is ${adet(uzun.n, "day")}: between ${uzun.a.p.cand.course} and ${uzun.b.p.cand.course}.`)
      : iki("Finalleriniz arasında boş gün yok.", "There are no free days between your finals."),
    satir: ara.map(x => iki(`${x.a.p.cand.course} ve ${x.b.p.cand.course}: ${bosGun(x.n)}`, `${x.a.p.cand.course} and ${x.b.p.cand.course}: ${bosGun(x.n)}`)), git: listeyeGit()};
}
/** "en zor finalim hangisi": kalan sınavlar, geçmiş not dağılımına göre. */
function zorFinalCevabi(q, an, liste){
  const l = kalanFinaller(an, liste), z = x => x.p.cand.grades && x.p.cand.grades.difficulty, bugun = gunKodu(an.tarih);
  if(!l.length) return finalBittiCevabi(an, liste);
  const kolay = / (kolay\S*|easi\S*|easy)(?= )/.test(q), s = l.filter(x => z(x) && z(x).score != null && !z(x).lowData).sort((a, b) => (z(b).score - z(a).score) * (kolay ? -1 : 1));
  if(!s.length) return {bas: iki("Kalan sınavlarınızın dersleri için yeterli not verisi yok.", "There isn't enough grade data for the finals you have left."), satir: [siradakiFinal(l[0])], git: listeyeGit()};
  return {bas: kolay ? iki(`Geçmiş notlara göre en kolay finaliniz ${s[0].p.cand.course}.`, `Going by past grades, your easiest final is ${s[0].p.cand.course}.`) : iki(`Geçmiş notlara göre en zor finaliniz ${s[0].p.cand.course}.`, `Going by past grades, your hardest final is ${s[0].p.cand.course}.`),
    satir: s.slice(0, 5).map(x => iki(`${dersAdi(x.p.cand)}: geçme oranı ${yuzde(z(x).passRate)}, ${kacGun(x.f.date, bugun)}`, `${dersAdi(x.p.cand)}: pass rate ${yuzde(z(x).passRate)}, ${dilde(kacGun(x.f.date, bugun))}`)),
    git: pencere("Çalışma planı", "Study plan", () => finalCalismaDialog())};
}

/** "finale girmezsem ne olur", "büte kalırsam". */
function girmezsemCevabi(q, an){
  const vize = / (vize|midterm)/.test(q), c = mazeretCevabi(vize ? q : " ", an);
  return vize ? c : {...c, bas: iki("Bütünleme sınavı yok; mazeret sınavına yalnız geçerli mazereti olanlar girer.", "There is no resit exam; make-ups are only for students with a valid excuse."), satir: [c.bas, ...c.satir]};
}

/* — sınav kuralları: sorulanın cevabı başta — */
const KURAL = {
  kimlik: () => iki("Öğrenci kimliğiniz ve resmî bir kimlik (T.C. kimlik kartı, ehliyet ya da pasaport) yanınızda olsun.", "Bring your student ID and an official ID (Turkish ID card, driving licence or passport)."),
  gec: () => iki("İlk 30 dakikadan sonra sınava kimse alınmaz; ilk 30 dakikada da çıkılmaz.", "Nobody is let in after the first 30 minutes, and nobody may leave during them."),
  telefon: () => iki("Telefon, akıllı saat, akıllı gözlük ve kulaklık tamamen kapalı ve kaldırılmış olmalı.", "Phones, smart watches, smart glasses and earphones must be fully off and put away."),
  hesap: () => iki("Hesap makinesi yalnız öğretim üyesi izin verdiyse kullanılır.", "You may use a calculator only if the instructor allows it."),
};
/** @type {[RegExp, () => {bas: string, satir: string[], m: string}][]} */
const SINAV_KURALLARI = [
  [/ (kimlik\S*|kimligi\S*|ehliyet\S*|pasaport\S*|id|ids|id card|passport)(?= )/, () => ({m: "6", bas: KURAL.kimlik(), satir: [
    iki("İkisi de yoksa sınava alınmazsınız.", "Without either one you aren't admitted."),
    iki("Yalnız biri varsa tutanakla alınabilirsiniz; eksik kimliği beş iş günü içinde göstermezseniz sınavınız geçersiz sayılır.", "With only one you may be admitted with a written record; show the missing one within five working days or the exam won't count.")]})],
  [/ (erken (cik\S*|ayril\S*|bitir\S*)|cik(abilir\S*|ilir|ilabilir|mak|sam|arsam)|leav\S*( \S+){0,3} early|leave( \S+){0,2} (exam|final|midterm|room))(?= )/, () => ({m: "5", bas: iki("İlk 30 dakikada çıkılmaz; sonra çıkabilirsiniz.", "Not in the first 30 minutes; after that you can leave."), satir: [
    iki("Salondan çıkınca sınavınız biter, geri dönülmez.", "Once you leave the room your exam is over."), iki("Stüdyo, çizim ve uygulama sınavlarında kural farklı olabilir.", "Studio, drawing and practical exams may differ.")]})],
  [/ (gec (kal\S*|gir\S*|gel\S*|git\S*)|gecik\S*|yetise?me\S*|late)(?= )/, () => ({m: "5", bas: iki("İlk 30 dakika içinde gelirseniz sınava alınırsınız; sonra kimse alınmaz.", "You're let in during the first 30 minutes; after that nobody is."), satir: [
    iki("Sınava giremezseniz mazeret sınavı yalnız geçerli mazereti olanlar içindir.", "If you miss it, a make-up exam is only for students with a valid excuse."), iki("Stüdyo, çizim ve uygulama sınavlarında kural farklı olabilir.", "Studio, drawing and practical exams may differ.")]})],
  [/ (hesap makine\S*|calculators?)(?= )/, () => ({m: "8", bas: KURAL.hesap(), satir: [
    iki("Harf tuşlu ve programlanabilir makineler izinli sınavda da yasak.", "Alphanumeric and programmable calculators are never allowed."), iki("Üzerine yazı yazmak kopya sayılır.", "Writing on it counts as cheating.")]})],
  [/ (telefon\S*|phones?|akilli (saat|gozluk)\S*|smart ?(watch|glasses)\S*|kulaklik\S*|earphones?|headphones?|airpods?|tablet\S*|laptop\S*)(?= )/, () => ({m: "7", bas: KURAL.telefon(), satir: [
    iki("Mont, çanta ve kalem kutusu da sıranın üstünde ya da altında durmaz.", "Coats, bags and pencil cases can't be on or under the desk either.")]})],
  [/ (kitap\S*|kitab\S*|sozluk\S*|sozlug\S*|acik (kitap|kaynak|defter|not)\S*|formul\S*|not(lar\S*|lara|umu|larima|larimi) (bak\S*|kullan\S*)|kopya kag\S*|open ?(book|notes?)|cheat ?sheets?|formula sheets?|dictionar\S*|textbooks?)(?= )/, () => ({m: "9", bas: iki("Yalnız öğretim üyesinin önceden duyurduğu kaynakları kullanabilirsiniz.", "You can use only the sources the instructor announced beforehand."), satir: [
    iki("Duyuru yoksa sınavı kapalı kaynak sayın, öğretim üyesine sorun.", "If nothing was announced, treat it as closed-book and ask the instructor.")]})],
  [/ (ne(ler)? (gotur\S*|getir\S*|lazim|gerek\S*)|yanima ne\S*|yanimda ne\S*|kural\S*|yonerge\S*|nelere dikkat\S*|rules?|bring|take with|yasak\S*|serbest|allowed)(?= )/, () => ({m: "5–8", bas: KURAL.kimlik(), satir: [KURAL.gec(), KURAL.telefon(), KURAL.hesap()]})],
];
function sinavKuraliCevabi(q){
  const x = SINAV_KURALLARI.find(([re]) => re.test(q));
  if(!x) return null;
  const c = x[1]();
  return {bas: c.bas, satir: [...c.satir, YONERGE_KAYNAK(c.m)], git: kuralGit()};
}

/* — not soruları — */
const GNO_SOZ = "(gno|agno|gano|gpa|ortalama\\S*|average)";
/** 3 kredilik bir ders FF gelirse GNO. */
function ffEtkisiCevabi(q){
  const g = DATA.gpa, h = / vf/.test(q) ? "VF" : "FF", yeni = g && g.value != null && g.credits ? (g.points || 0) / (g.credits + 3) : null;
  return {bas: iki(`Evet; ${h} GNO'ya 0 puanla girer.`, `Yes; ${h} counts as 0 in your GPA.`),
    satir: [yeni === null ? "" : iki(`3 kredilik bir dersten gelirse GNO'nuz ${sayi2(g.value)} yerine ${sayi2(yeni)} olur.`, `From a 3-credit course it would take your GPA from ${sayi2(g.value)} to ${sayi2(yeni)}.`),
      iki("Dersi tekrar alınca yalnız son not sayılır.", "After a retake only the latest grade counts."), YONETMELIK(iki("20 ve 22", "20 and 22"))],
    git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
}
const cekilenGnoCevabi = () => ({bas: iki("Hayır; çekildiğiniz ders GNO'ya girmez.", "No; a course you withdraw from isn't part of your GPA."),
  satir: [iki("Transkriptinizde T görünür. Sonraki yarıyılda yeniden alabilirsiniz.", "It shows as T on your transcript. You can take it again in a later term."), iki("Yarıyılda en çok bir, bütün lisans boyunca en çok yedi dersten çekilebilirsiniz; birinci yarıyılda çekilme yok.", "You can withdraw from one course a term and seven in total; not in your first semester."),
    YONETMELIK(iki("17 ve 21", "17 and 21"))], git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")});
const eskiNotCevabi = () => ({bas: iki("Eski not transkriptte kalır, ama GNO'ya yalnız son not girer.", "The old grade stays on your transcript, but only the latest one counts in your GPA."),
  satir: [iki("Son not daha düşükse GNO'nuz düşer.", "If the new grade is lower, your GPA goes down."), iki("AA ile geçilen ders tekrar alınamaz.", "A course passed with AA can't be retaken."), YONETMELIK("22")], git: kurtarmaGit()});
/** "BLG 223E finalden kaç almalıyım": yalnız girilmiş puanlardan. */
function gerekenPuanCevabi(d){
  const k = donemPuanVerisi()[d.kod], git = puanGit(d.kod), h = k && donemPuanHesapla(k);
  const kural = iki("İTÜ'de sabit geçme puanı yok; harf notu sınıfın ortalamasına göre belirlenir.", "ITU has no fixed pass mark; letter grades depend on the class average.");
  if(!h || h.mevcutOrtalama === null) return {bas: iki(`${d.kod} için vize ve ödev puanlarınızı girin; finalde gerekeni hesaplayayım.`, `Enter your ${d.kod} midterm and homework scores and I'll work out what you need on the final.`),
    satir: [iki(`Kutuya “${d.kod} vizem 65” yazmanız yeterli.`, `You can just type “I got 65 on the ${d.kod} midterm”.`), kural], git};
  if(h.finalNotlu || h.kalanAgirlik <= 0) return {bas: iki(`${d.kod} puanlarının hepsi girilmiş; toplam ${h.kazanilan.toFixed(1)}.`, `All your ${d.kod} scores are in; the total is ${h.kazanilan.toFixed(1)}.`), satir: [kural], git};
  const yaz = esik => { const g = h.gereken(esik);
    return g.durum === "tamam" ? iki(`Toplam ${esik}: şimdiden tamam`, `Total ${esik}: already there`) : g.durum === "imkansiz" ? iki(`Toplam ${esik}: artık ulaşılamıyor`, `Total ${esik}: out of reach`)
      : iki(`Toplam ${esik}: ${Math.ceil(g.deger)}`, `Total ${esik}: ${Math.ceil(g.deger)}`); };
  const g = h.gereken(50), hedef = Number(k.hedef) || 0;
  return {bas: g.durum === "tamam" ? iki(`${d.kod} toplamınız 50'yi şimdiden geçti.`, `Your ${d.kod} total is already over 50.`) : g.durum === "imkansiz" ? iki(`${d.kod} için toplam 50'ye artık ulaşılamıyor.`, `A total of 50 in ${d.kod} is out of reach.`)
      : iki(`${d.kod} finalinden en az ${Math.ceil(g.deger)} alırsanız toplamınız 50 olur.`, `With at least ${Math.ceil(g.deger)} on the ${d.kod} final your total is 50.`),
    satir: [...[60, 70, hedef].filter((x, i, l) => x > 50 && l.indexOf(x) === i).sort((a, b) => a - b).map(yaz), Number(k.baraj) > 0 ? iki(`Girdiğiniz final barajı ${k.baraj}.`, `The final threshold you entered is ${k.baraj}.`) : "", kural], git};
}

/* — takvim — */
/** Sıradaki dönemin ders programı: ilan edildiyse geçmiş zamanla. */
function dersProgramiIlaniCevabi(q, an){
  const k = gunKodu(an.tarih), l = [...KAYIT_TAKVIMI, ...DIGER_TAKVIM].filter(x => /ders programı ilan edilir/.test(x[2]));
  const ist = / (guz|fall|autumn)\S*(?= )/.test(q) ? /^Güz/ : / (yaz|summer)\S*(?= )/.test(q) ? /^Yaz/ : / (bahar|spring)\S*(?= )/.test(q) ? /^Bahar/ : null;
  const donemi = x => ASIL_DONEMLER.find(([, t]) => t.bas > x[0]), aday = l.filter(x => !ist || ist.test(x[2]));
  const gecen = aday.filter(x => x[0] <= k && donemi(x) && donemi(x)[1].bas > k).pop(), x = gecen || aday.find(y => y[0] > k);
  if(!x) return YOK_TAKVIM();
  const kayit = kayitGunum(k, an), yaz = /^Yaz/.test(x[2]), ad = yaz ? iki("Yaz okulu", "Summer school") : iki(/^Güz/.test(x[2]) ? "Güz" : "Bahar", /^Güz/.test(x[2]) ? "Fall" : "Spring");
  return {bas: gecen ? iki(`${ad} ders programı ${gunluk(x[0])} ilan edildi.`, `The ${yaz ? "summer school" : ad.toLowerCase()} course schedule came out on ${gunluk(x[0])}.`) : iki(`${ad} ders programı ${gunluk(x[0])} ilan edilecek.`, `The ${yaz ? "summer school" : ad.toLowerCase()} course schedule comes out on ${gunluk(x[0])}.`),
    satir: [gecen ? iki("Şubeler, saatler ve kontenjanlar da belli.", "Sections, times and seat numbers are out too.") : iki("Şubeler, saatler ve kontenjanlar da o gün belli olur.", "Sections, times and seat numbers are announced that day too."), kayit && !yaz && kayit.iso > x[0] ? iki(`Kayıt gününüz ${gunluk(kayit.iso)}, saat ${kayit.saat}.`, `Your registration slot is ${gunluk(kayit.iso)}, ${dilde(kayit.saat)}.`) : ""],
    git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** "ne zaman tatile giriyoruz", "kaç gün tatil var": güz sonunda sıradaki uzun tatil yarıyıl tatili. */
function siradakiTatilCevabi(q, an, liste){
  if(soruGunu(q, an) || TATIL_ADI.some(([re]) => re.test(q)) || / (bayram\S*|bahar|ara|yaz\S*|spring|summer|resmi|public|bank|siradaki|sonraki|next)(?= )/.test(q)) return null;
  const k = gunKodu(an.tarih), i = ASIL_DONEMLER.findIndex(([kod, t]) => kod.slice(4) === "10" && t.bas <= k && t.final[1] >= k), t = i >= 0 && ASIL_DONEMLER[i][1];
  if(!t || TATILLER.some(([a, b]) => b > a && b >= k && a < t.son)) return null;                       // önce ara tatil var
  /* Yalın "tatil ne zaman": önce yılbaşı varsa sıradaki tatil o; yarıyıl tatili o cevabın içinde. */
  if(!/ (kac gun|gir|basla|cik|how|start|begin)/.test(q) && TATILLER.some(([a, b]) => b >= k && a <= t.final[1])) return null;
  const l = kalanFinaller(an, liste), son = l.length ? l[l.length - 1].f.date : "", c = yariyilTatiliCevabi(q, an), x = ASIL_DONEMLER[i + 1];
  return c && son && x ? {...c, satir: [iki(`Son finaliniz ${gunluk(son)}; sizin tatiliniz ${gunFarki(x[1].bas, son) - 1} gün.`, `Your last final is on ${gunluk(son)}, so you get ${adet(gunFarki(x[1].bas, son) - 1, "day")}.`), ...c.satir.slice(1)]} : c;
}

/** Duyuru varsa duyurusu, yoksa Burslar ve Yurtlar sayfası. */
function bursYurtCevabi(desen, tr, en){
  const bak = duyuruyaBak(desen, tr, en);
  return (q, an) => { const c = bak(q, an); return c.git ? c : {...c, satir: [], git: disSayfa("Burslar ve yurtlar", "Scholarships and dorms", "yurtBurs")}; };
}
/** "yaz tatili ne zaman": bahar finallerinin sonu ile güz derslerinin başı. */
function yazTatiliCevabi(q, an){
  const k = gunKodu(an.tarih), i = ASIL_DONEMLER.findIndex(([kod, t]) => kod.slice(4) === "20" && t.final[1] >= k), t = i >= 0 && ASIL_DONEMLER[i][1], g = i >= 0 && ASIL_DONEMLER[i + 1];
  return t ? {bas: iki(`Yaz tatili bahar finalleri bitince, ${gunluk(t.final[1])} sonrasında başlıyor.`, `The summer break starts after spring finals end on ${gunluk(t.final[1])}.`),
    satir: [g ? iki(`Güz dersleri ${gunluk(g[1].bas)} başlıyor.`, `Fall classes start on ${gunluk(g[1].bas)}.`) : iki("Güz dönemi tarihleri henüz ilan edilmedi.", "The fall dates haven't been announced yet.")], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")} : null;
}

/** Ders kodu GEÇMEYEN sorular; `sinav` = soruda sınav sözü de olmalı. */
/** `false` dönen satır: soru sınavı anıyor ama cevabı eski tablolarda. */
/** @type {[RegExp, Function, boolean?][]} */
const SINAV_SORULARI = [
  [new RegExp(` ${SINAV_SOZ}( \\S+){0,2} (gire?me(z|se)\\S*|kacir\\S*|gitme(z|se)\\S*)(?= )| (bute?|butunleme\\S*) (kal\\S*|girer\\S*|gir\\S*)(?= )`), girmezsemCevabi],
  [/./, sinavKuraliCevabi, true],
  [new RegExp(` (kac|en az kac|how much|what( score| grade)?)( \\S+){0,3} (al(mam|mali\\S*|irsam|sam)|lazim|gerek\\S*|need|score|get)(?= )`), () => false, true],
  [new RegExp(` aras\\S*( \\S+){0,2} (kac|ne kadar|bosluk|en uzun|gun)(?= )| (en uzun|kac gun)( \\S+){0,2} (bosluk\\S*|ara)(?= )| (between|gaps?)(?= )`), finalArasiCevabi, true],
  [/ (zor\S*|kolay\S*|hard\S*|difficult|toughest|easiest|easy)(?= )/, zorFinalCevabi, true],
  [/ (hangi\S*|once|which|what)( \S+){0,5} (calis\S*|study\S*|focus)(?= )/, (q, an, liste) => calismaCevabi(q, an, liste), true],
  [/ (ayni gun\S*|same day|ust uste|cakis\S*|overlap\S*|clash\S*)(?= )/, () => false, true],
  [SORAR, sinavGunuCevabi, true],
  [/ (kac|how many)( \S+)? (final\S*|sinav\S*|exams?|finals)(?= )/, finalSayisiCevabi, true],
  [/ (son|last) (final\S*|sinav\S*|exam)(?= )| (finallerim|sinavlarim|my (finals|exams))( \S+){0,3} (bit\S*|biter|end|over|finish\S*|done)(?= )/, ucFinalCevabi(true), true],
  [/ (ilk|siradaki|sonraki|first|next) (final\S*|sinav\S*|exam)(?= )/, ucFinalCevabi(false), true],

  [new RegExp(` (cekil\\S*|w not\\S*|t not\\S*|withdr\\S*)(?= )(?=.* ${GNO_SOZ}(?= ))| ${GNO_SOZ}(?= )(?=.* (cekil\\S*|withdr\\S*))`), cekilenGnoCevabi],
  [new RegExp(` (muaf\\S*|exempt\\S*)(?= )(?=.* ${GNO_SOZ}(?= ))`), () => ({bas: iki("Hayır; muaf tutulan ders GNO'ya girmez.", "No; an exempted course isn't part of your GPA."), satir: [iki("Transkriptinizde M görünür.", "It shows as M on your transcript."), YONETMELIK("20")], git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")})],
  [new RegExp(` (ff|vf)(?= )(?=.* ${GNO_SOZ}( \\S+){0,2} (dus\\S*|etkile\\S*|gir\\S*|kat\\S*)(?= ))| (affect|lower|hurt|count)\\S*(?= )(?=.* gpa )(?=.*)| (ff|vf)( \\S+){0,2} (affect|lower|hurt|count|drop)\\S*(?= )`), q => / (ff|vf)(?= )/.test(q) ? ffEtkisiCevabi(q) : null],
  [/ (tekrar\S*|yeniden|retak\S*|repeat\S*)(?= )(?=.* (eski|onceki|ilk|old|previous|first|sil\S*|replace\S*|delete\S*|erase\S*)(?= ))(?=.* (not\S*|grades?|sil\S*)(?= ))| (eski|onceki|ilk|old|previous) (not\S*|grade)( \S+){0,3} (sil\S*|kal\S*|gecerli\S*|sayil\S*|gorun\S*|deleted|erased|replaced|disappear)(?= )/, eskiNotCevabi],
  [new RegExp(` (aa|ba|bb|cb|cc|dc|dd|ff|vf)(?= )(?=.* ${GNO_SOZ}(?= ))(?=.* (kac|ne olur|what)(?= ))`), (q, an, liste) => { const c = hepsiHarfCevabi(q, an, liste), h = soruHarfi(q);
    return c && {...c, satir: [...c.satir, / (hep\S*|all|butun|tum|every\S*|straight)(?= )/.test(q) ? "" : iki(`Tek ders için kodunu da yazın: “BLG 223E'den ${h} alırsam”.`, `For one course, add its code: “if I get ${h} in BLG 223E”.`)]}; }],

  [/ (bahar\S*|guz\S*|yaz\S*|gelecek (donem|yariyil)\S*|onumuzdeki donem\S*|yeni donem\S*|spring|fall|summer|next (term|semester))( \S+){0,3} (ders\S*|program\S*|sube\S*|courses?|class\S*|schedule|timetable)( \S+){0,4} (acikla\S*|belli\S*|ilan\S*|yayin\S*|yayim\S*|cik\S*|announced|released|published|posted|out)(?= )| (announced|released|published|posted)(?= )(?=.* (spring|fall|summer|next) )|(?<!final|sinav\S*) (ders program\S*)( \S+){0,3} (acikla\S*|ilan\S*|yayin\S*|yayim\S*|cik\S*|belli\S*)(?= )| when( \S+){0,3} (spring|fall|summer|next) \S+ (courses?|schedule|timetable|classes)( \S+){0,2} (announced|released|published|posted|out)(?= )/, (q, an) => / (final\S*|sinav\S*|exam\S*)(?= )/.test(q) ? null : dersProgramiIlaniCevabi(q, an)],
  [/ yaz tatil\S*(?= )| summer (break|holidays?|vacation)(?= )/, yazTatiliCevabi],
  [/ (ne zaman|kac gun\S*|when|how (many days|long))(?= )(?=.* (tatil\S*|break|holidays?)(?= ))| tatil\S*( \S+){0,2} (ne zaman|kac gun)(?= )/, siradakiTatilCevabi],
  [/ (arkadas\S*|friends?)(?= )(?=.* (bos\S*|ortak\S*|bulus\S*|free|meet\S*)(?= ))/, yonlendir("Programlarınızı bağlantıyla karşılaştırınca ortak boş saatleriniz görünür.", "Compare timetables with a link to see the hours you are both free.", () => pencere("Arkadaşınla karşılaştır", "Compare with a friend", () => paylasDialog()))],
  [/ (yurt|yurtlar\S*|yurda|yurdu|yurtta|dorms?|dormitor\S*)(?= )(?! disi)/, bursYurtCevabi(/ yurt(?! disi)/, "Yurt başvuru tarihleri araçta yok; Burslar ve Yurtlar Koordinatörlüğü duyurur.", "Dorm application dates aren't in the tool; the Scholarships and Dormitories Office announces them.")],
];
function sinavSorusu(q, an, liste){
  const sinavli = new RegExp(` ${SINAV_SOZ}(?= )`).test(q);
  for(const [re, fn, sinav] of SINAV_SORULARI) if((!sinav || sinavli) && re.test(q)){
    const c = fn(q, an, liste);
    if(c === false) return null;
    if(c) return c;
  }
  return null;
}
/** Kodu yazılmış dersle: "BLG 223E finalden kaç almalıyım", "GEO 331E ile BLG 223E finali arasında…". */
function sinavDersSorusu(d, q, an, liste){
  if(new RegExp(` ${SINAV_SOZ}(?= )`).test(q)){
    const c = sinavKuraliCevabi(q);
    if(c) return c;
    if(/ (aras\S*|between)(?= )/.test(q)){ const x = finalArasiCevabi(q, an, liste); if(x) return x; }
  }
  return !d.yok && / (final\S*|sinav\S*|exam|gec(mek|mem|ebil\S*|er\S*)|pass\S*)(?= )/.test(q) && !/ (kredi\S*|credits?|akts|ects|gun|days?)(?= )/.test(q)
    && / (kac|ne kadar|how much|what)( \S+){0,4} (al(mam|mali\S*)|lazim|gerek\S*|need|get|cekme\S*)(?= )/.test(q) ? gerekenPuanCevabi(d) : null;
}

/* ══ SORUNUN DEVAMI ══ "peki yarın?", "ya salı günü", "what about BLG 223E" */
const DEVAM_GUN = "(?:bugun|yarin)(?:ki|ku)?|obur gun|bu aksam|day after tomorrow|today|tomorrow|tonight|(?:gelecek|onumuzdeki|bu) hafta|haftaya|(?:next|this) week"
  + "|(?:on |next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)(?:ye|ya|yi)?(?: gunu)?"
  + `|\\d{1,2} (?:${SORU_AY.join("|")})(?:'?(?:[dt][ae]|n?[iu]n|[iu]|y?[ae]))?|(?:${SORU_AY.map(a => a.split("|")[1]).join("|")}) \\d{1,2}`;
/** Sorunun değişebilen parçaları; `ekle`: önceki soruda yoksa başına yazılır. */
const DEVAM_PARCA = [
  {re: new RegExp(`(?<![a-z0-9])(?:${DEVAM_GUN})(?![a-z0-9])`), ekle: true},
  {re: /(?<![a-z0-9])[a-z]{2,4} ?\d{3,4}(?:el|e|l)?(?![a-z0-9])/, ekle: true, ders: true},
  {re: /(?<![a-z0-9])(?:aa|ba|bb|cb|cc|dc|dd|ff|vf)\+?(?![a-z0-9+])/},
  {re: /(?<![a-z0-9])(?:guz|bahar|yaz|fall|spring|summer)(?![a-z0-9])/},
  {re: /(?<![a-z0-9])(?:ogle|aksam|lunch|dinner)(?![a-z0-9])/},
];
const DEVAM_BASI = /^ *(?:(?:peki(?: ya)?|ya(?! da)|ee+|tamam(?: da)?|o zaman|and|then|ok(?:ay)?|(?:and )?(?:what|how) about)[ ,:]+)+/;
/** Parçanın yanında durabilen, anlam eklemeyen sözler. */
const DEVAM_DOLGU = /(?<![a-z])(?:icin|gunu|de|da|mi|mu|ne|nasil|peki|ya|olursa|alirsam|gelirse|var mi|for|on|then|is it)(?![a-z])/g;
/** Önceki sorudaki dersi bekleyen sözler: "hocası kim", "finali ne zaman". */
const DEVAM_DERSI = /(?<![a-z])(?:hocasi|hocalari|finali|sinavi|vizesi|kredisi|akts(?:si|i)|onsart(?:i|lari)|sinifi|dersligi|yeri|saati|saatleri|zorlugu|kontenjani|sube(?:si|leri)|crn'?i|(?:its|the) (?:final|exam|instructor|professor|room|prerequisites?|credits?))(?![a-z])/;
const DEVAM_EKSIK = /^(?:kac kredi|kac akts|kim veriyor|veren kim|zor mu|kolay mi|nerede|ne zaman|kacta|dolu mu|yer var mi|onsart\S*|alabilir miyim|birakirsam ne olur|who teaches it|how many credits|is it (?:hard|easy|full)|where is it|when is it|prerequisites?)$/;

/** Cevaplanan son soru. Yalnız bellekte; on dakika sonra unutuluyor. */
let SON_SORU = {soru: "", an: 0};
function soruyuHatirla(soru){ SON_SORU = {soru: String(soru || "").trim(), an: Date.now()}; }
const oncekiSoru = () => Date.now() - SON_SORU.an < 6e5 ? SON_SORU.soru : "";

/** "Peki yarın?" → "yarın". Başka bir şey kalmıyorsa söz olduğu gibi. */
function devamSozu(soru){
  const m = isMetni(soru), b = DEVAM_BASI.exec(m.tam), n = b ? b[0].length : 0, ham = m.ham.slice(n).trim();
  return ham.length > 1 ? {ham, devam: n > 0} : {ham: String(soru).trim(), devam: false};
}
/** Sözde yalnız TEK parça varsa o: {i, metin}. */
function tekParca(ham){
  const m = isMetni(ham.replace(/[?!.,]+/g, " "));
  for(let i = 0; i < DEVAM_PARCA.length; i++){
    const x = DEVAM_PARCA[i].re.exec(m.tam);
    if(!x || (m.tam.slice(0, x.index) + " " + m.tam.slice(x.index + x[0].length)).replace(/['’](?:nin|nun|in|un|de|da|den|dan|te|ta|ten|tan|i|yi|e|ye)(?![a-z])/, " ").replace(DEVAM_DOLGU, " ").trim()) continue;
    return {i, metin: m.ham.slice(x.index, x.index + x[0].length).trim()};
  }
  return null;
}
/** Kısa söz ile önceki sorudan tam soru; birleşmiyorsa "". */
function devamSorusu(soru, onceki){
  if(!onceki) return "";
  const {ham, devam} = devamSozu(soru), p = tekParca(ham), o = isMetni(onceki), ders = DEVAM_PARCA[1].re.exec(o.tam);
  if(p){
    /* Yalın "BLG 223E" ders ARAMASIDIR (Enter dersi açar); "ya BLG 223E" ile "BLG 223E?" sorunun devamı. */
    if(p.i === 1 && !devam && !/\?/.test(soru)) return "";
    const tur = DEVAM_PARCA[p.i], x = tur.re.exec(o.tam);
    if(x) return (o.ham.slice(0, x.index) + p.metin + o.ham.slice(x.index + x[0].length)).trim();
    return tur.ekle ? `${p.metin} ${onceki}` : "";
  }
  const k = isMetni(ham).tam.replace(/[?!.,]+/g, " ").trim();
  if(!ders || DEVAM_PARCA[1].re.test(k) || !(DEVAM_DERSI.test(k) || DEVAM_EKSIK.test(k))) return "";
  return `${o.ham.slice(ders.index, ders.index + ders[0].length).trim()} ${ham}`;
}
const cevapMetni = c => c ? [c.bas, ...(c.satir || [])].join("|") : "";
/** Kutunun cevabı: önce sorunun devamı mı diye bakılıyor. `anla` = birleşen soru. */
function soruCevabi(soru, onceki = oncekiSoru(), an = SIMDI()){
  const d = devamSorusu(soru, onceki);
  if(d && hosgorKatla(d) !== hosgorKatla(onceki)){
    const c = asistanCevapla(d, an);
    /* Parça cevabı değiştirmiyorsa ("hocası kim" + "yarın") birleştirme yanlış. */
    if(c && !c.is && !c.secim && cevapMetni(c) !== cevapMetni(asistanCevapla(onceki, an))) return {...c, anla: d};
  }
  return asistanCevapla(soru, an);
}
/** Tek başına gün: "yarın", "peki salı günü" → o günün özeti. */
function yalnizGun(ham, an, liste){
  const p = tekParca(ham), q = ` ${hosgorKatla(ham)} `;
  const g = p && p.i === 0 ? soruGunu(q, an) : null;
  return !g ? null : sinavListesi(liste, an.tarih).length ? gunCevabi(g, an, liste) : kayitsizCevap(q, an);
}
/** Cevabın altındaki en çok iki devam sorusu: [Türkçe, İngilizce]. */
function devamOnerileri(soru, c, an = SIMDI()){
  if(!c || c.is || c.secim || c.geri || c.bitti) return [];
  const m = isMetni(soru), q = ` ${hosgorKatla(soru)} `, ders = DEVAM_PARCA[1].re.exec(m.tam), gun = DEVAM_PARCA[0].re.test(m.tam);
  /** @type {string[][]} */
  const aday = [];
  if(ders && c.kod) aday.push(...(/** @type {[RegExp, string, string][]} */ ([[/ (final|sinav|exam)/, "Finali ne zaman?", "When is the final?"], [/ (hoca|kim|who|instructor|prof)/, "Hocası kim?", "Who teaches it?"], [/ (onsart|prereq)/, "Önşartı ne?", "Prerequisites?"], [/ (kredi|credit)/, "Kaç kredi?", "How many credits?"]]))
    .filter(([re]) => !re.test(q)).map(([, tr, en]) => [tr, en]));
  else if(gun){
    if(/ (bu hafta|this week)/.test(q)) aday.push(["Peki gelecek hafta?", "What about next week?"]);
    else{
      const g = soruGunu(q, an), y = g && gunEkle(g, 1), fark = y ? gunFarki(gunKodu(y), gunKodu(an.tarih)) : 0;
      if(y && fark > 0 && fark < 7) aday.push(fark === 1 ? ["Peki yarın?", "What about tomorrow?"] : [`Peki ${GUN_TAM[haftaGunu(y) - 1].toLocaleLowerCase("tr")}?`, `What about ${dilde(GUN_TAM[haftaGunu(y) - 1])}?`]);
    }
  }
  return aday.filter(s => { const x = soruCevabi(iki(s[0], s[1]), soru, an); return x && x.anla; }).slice(0, 2);
}
