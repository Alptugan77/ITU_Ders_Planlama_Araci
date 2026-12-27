/* ★★ FAZ 252 — SORULARIN KAPSAMI. Ölçüm (23.12.2026): 111 gündelik sorunun
   63'ü cevapsızdı, bir kısmına da YANLIŞ cevap çıkıyordu ("yarıyıl tatili"
   → bahar tatili, "EEB nerede" → şu anki ders). Yanlış cevap cevapsızlıktan
   kötü: genel desenler ("tatil", "nerede", "gno") özel soruyu yutuyordu.

   Bu parça GENEL_SORULAR ve DERS_SORULARI'ndan ÖNCE bakılan özel sorular.
   Kurallar Faz 244'le aynı: cihazda, yeni tahmin yok, sayı aracın kendi
   verisinden; yönetmelik cümlesi yalnız metni okunmuş maddeden, maddesiyle.
   Araçta olmayan şey ("yemek kaç para", "ek sınav ne zaman") açıkça
   "araçta yok" deniyor; başka bir şeyin cevabı verilmiyor. */
const pencere = (tr, en, ac) => ({ad: iki(tr, en), ac});
const YONETMELIK = m => iki(`Kaynak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği, madde ${m}.`, `Source: ITU undergraduate regulation, article ${m}.`);
const sayi2 = x => Number(x).toFixed(2);
const yuzde = x => iki(`%${Math.round(x)}`, `${Math.round(x)}%`);
const adet = (n, tekil) => `${n} ${tekil}${n === 1 ? "" : "s"}`;

/** `q`daki güne göre dersli gün. Gün yazılmamışsa ve bugün dersi kalmadıysa
    sıradaki ders günü. */
function dersliGun(q, an, kayitli){
  const liste = sinavListesi(kayitli, an.tarih), istenen = soruGunu(q, an);
  if(istenen) return {tarih: istenen, l: gununDersleri(istenen, liste), acik: true};
  const bugun = gununDersleri(an.tarih, liste);
  if(bugun.some(o => o.m.end > an.dk)) return {tarih: an.tarih, l: bugun, acik: false};
  const s = siradakiDers(an, liste);
  return s ? {tarih: s.tarih, l: gununDersleri(s.tarih, liste), acik: false} : {tarih: an.tarih, l: [], acik: false};
}
/** "yarın ilk dersim kaçta", "bugün dersler kaçta bitiyor". */
function dersSaatiCevabi(son){
  return (q, an, liste) => {
    if(!liste.length) return KAYDET_CEVABI();
    const g = dersliGun(q, an, liste);
    if(!g.l.length) return gunCevabi(g.tarih, an, liste);
    const x = son ? g.l.reduce((a, b) => b.m.end > a.m.end ? b : a) : g.l[0];
    const fark = gunFarki(gunKodu(g.tarih), gunKodu(an.tarih));
    const gun = fark === 0 ? iki("Bugün", "Today") : fark === 1 ? iki("Yarın", "Tomorrow") : gunluk(gunKodu(g.tarih));
    return {bas: son ? iki(`${gun} son dersiniz ${saatte(x.m.end)} bitiyor.`, `${gun}: your last class ends at ${hhmm(x.m.end)}.`)
        : iki(`${gun} ilk dersiniz ${saatte(x.m.start)} başlıyor.`, `${gun}: your first class is at ${hhmm(x.m.start)}.`),
      satir: [`${x.p.cand.course}, ${hhmm(x.m.start)}–${hhmm(x.m.end)}, ${dilde(yerParcasi(x.p.sec, x.m))}`],
      git: gorunumeGit("bugunSection", "Bugün", "Today")};
  };
}
/** Saat, bulunma ekiyle okunduğu gibi: "12:29'da", "12:30'da", "17:00'de". */
function saatte(dk){
  const n = dk % 60 || Math.floor(dk / 60) % 24, son = n % 10;
  const ek = son ? ["", "de", "de", "te", "te", "te", "da", "de", "de", "da"][son] : ["da", "da", "de", "da", "ta", "de"][n / 10];
  return `${hhmm(dk)}'${ek}`;
}

/** Final takviminde çakışan, aynı güne düşen ve ardışık günlere gelen sınavlar. */
function finalYogunlukCevabi(q, an, kayitli){
  const liste = sinavListesi(kayitli, an.tarih);       // Faz 253
  if(!liste.length) return KAYDET_CEVABI();
  const l = finallerim(liste, "");
  if(!l.length) return finalCevabi(q, an, liste);
  const ad = x => `${x.p.cand.course} ${hhmm(x.f.start)}–${hhmm(x.f.end)}`;
  const gunler = new Map();
  l.forEach(x => gunler.set(x.f.date, [...(gunler.get(x.f.date) || []), x]));
  const ayni = [...gunler].filter(([, xs]) => new Set(xs.map(x => x.p.cand.course)).size > 1);
  const cakisan = l.flatMap((a, i) => l.slice(i + 1).filter(b => b.f.date === a.f.date && b.p.cand.course !== a.p.cand.course
    && a.f.start < b.f.end && b.f.start < a.f.end).map(b => `${gunluk(a.f.date)}: ${ad(a)} ↔ ${ad(b)}`));
  const sirali = [...gunler.keys()].sort();
  const pes = sirali.filter((g, i) => i && gunFarki(g, sirali[i - 1]) === 1).length;
  return {bas: cakisan.length ? iki(`${cakisan.length} final aynı saatte: çakışıyor.`, `${cakisan.length === 1 ? "Two finals overlap" : `${cakisan.length} pairs of finals overlap`}.`)
      : ayni.length ? iki(`Çakışan final yok; ${ayni.length} günde birden çok finaliniz var.`, `No finals overlap, but you have more than one on ${adet(ayni.length, "day")}.`)
      : iki("Çakışan ya da aynı güne düşen finaliniz yok.", "None of your finals overlap or fall on the same day."),
    satir: [...cakisan, ...(cakisan.length ? [] : ayni.map(([g, xs]) => `${gunluk(g)}: ${xs.map(ad).join(", ")}`)),
      pes ? iki(`${pes} kez art arda iki günde sınavınız var.`, `You have exams on back-to-back days ${pes === 1 ? "once" : `${pes} times`}.`) : ""],
    git: pencere("Çalışma planı oluştur", "Make a study plan", () => finalCalismaDialog())};
}
function dersCakismaCevabi(q, an, liste){
  const l = liste.length ? liste : picks();
  if(!l.length) return KAYDET_CEVABI();
  const cift = l.flatMap((a, i) => l.slice(i + 1).filter(b => clash(a.sec, b.sec)).map(b => `${a.cand.course} ↔ ${b.cand.course}`));
  return {bas: cift.length ? iki(`Programınızda ${cift.length} çakışma var.`, `Your timetable has ${cift.length === 1 ? "one clash" : `${cift.length} clashes`}.`)
      : iki("Programınızda çakışan ders yok.", "Nothing clashes in your timetable."),
    satir: cift, git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")};
}

/** Sorudaki harf notu: "CC", "cb+", "dc artı". Yoksa "". */
function soruHarfi(q){
  const m = / (aa|ba|bb|cb|cc|dc|dd|ff|vf)s?( ?\+| arti| plus)?(?= )/.exec(q);
  return m ? m[1].toUpperCase() + (m[2] && !/^(AA|FF|VF)$/i.test(m[1]) ? "+" : "") : "";
}
const harfPuani = h => (HARF_PUAN.find(([x]) => x === h) || [])[1];
/** Seçilen derslerin hepsinden `harf` gelirse GNO (tekrar alınanda eski not düşer). */
function harfleGno(harf, dersler){
  const g = DATA.gpa, puan = harf === "VF" ? 0 : harfPuani(harf);
  if(!g || g.value == null || !g.credits || puan === undefined || !dersler.length) return null;
  const t = gnoTabani(g.credits, g.points, dersler);
  return t.T ? {yeni: (t.P + Number(puan) * t.T) / (t.C + t.T), T: t.T, tekrar: t.tekrar.length} : null;
}
function harfCevabi(q){
  const h = soruHarfi(q);
  if(!h) return null;
  const kalir = h === "FF" || h === "VF", sartli = /^D/.test(h), p = harfPuani(h);
  if(/ (kac puan|kaca denk|kac a denk|katsayi\S*|dortluk\S*|puani kac|points?|worth)(?= )/.test(q) && p !== undefined)
    return {bas: iki(`${h}, 4 üzerinden ${sayi2(p)} puandır.`, `${h} is worth ${sayi2(p)} on the 4-point scale.`),
      satir: [HARF_PUAN.slice().reverse().map(([a, b]) => `${a} ${sayi2(b)}`).join(" · ")], git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
  if(/ (gec\S*|kal\S*|pass\S*|fail\S*|ne olur|ne yap\S*|what happens|alirsam|gelirse)(?= )/.test(q))
    return {bas: kalir ? iki(`${h} ile ders geçilmez; dersi tekrar almanız gerekir.`, `${h} is a fail; you need to take the course again.`)
        : sartli ? iki(`${h} ile ders geçilir, ama şartlı: mezuniyette GNO en az 2.00 olmalı.`, `${h} is a conditional pass: you still need a GPA of at least 2.00 to graduate.`)
        : iki(`${h} ile ders geçilir.`, `${h} is a pass.`),
      satir: [kalir ? iki("GNO'ya 0 puanla girer; dersi yeniden alınca son not sayılır.", "It counts as 0 in your GPA; after a retake the latest grade counts.") : "", YONETMELIK(sartli ? "20 ve 31" : "20").replace(" ve ", iki(" ve ", " and "))],
      git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
  return null;
}
/** "hepsi BB gelirse ortalamam kaç olur". */
function hepsiHarfCevabi(q, an, liste){
  const h = soruHarfi(q), s = h && harfleGno(h, liste.length ? liste : picks());
  return s ? {bas: iki(`Bu dönem hepsi ${h} gelirse GNO'nuz ${sayi2(s.yeni)} olur.`, `Straight ${h}s this term would make your GPA ${sayi2(s.yeni)}.`),
    satir: [iki(`Şimdi ${sayi2(DATA.gpa.value)}; bu dönemki ${s.T} kredi üzerinden.`, `It's ${sayi2(DATA.gpa.value)} now; based on ${s.T} credits this term.`)],
    git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")} : null;
}

/** Bugünden sonra başlayan ilk dönem: [kod, {bas, son, final}]. */
const siradakiDonem = k => ASIL_DONEMLER.find(([, t]) => t.bas > k) || null;
const donemAdi = kod => ({10: iki("Güz", "Fall"), 20: iki("Bahar", "Spring"), 30: iki("Yaz", "Summer")})[kod.slice(4)] || "";
const YOK_TAKVIM = () => ({bas: iki("Bu tarih araçtaki akademik takvimde yok.", "That date isn't in the tool's academic calendar."),
  satir: [iki("İTÜ ilan edince eklenir.", "It's added once ITU announces it.")], git: resmiTakvim()});
const resmiTakvim = () => { const u = haritaAdresi("akademikTakvim");
  return u ? pencere("İTÜ akademik takvimi ↗", "ITU academic calendar ↗", () => window.open(u, "_blank", "noopener,noreferrer")) : null; };
function donemBasiCevabi(q, an){
  const k = gunKodu(an.tarih), x = siradakiDonem(k);
  const suren = ASIL_DONEMLER.find(([kod, t]) => t.bas <= k && k <= t.son && !(/ (guz|fall) /.test(q) && kod.slice(4) !== "10")
    && !(/ (bahar\S*|spring) /.test(q) && kod.slice(4) !== "20"));      // Faz 255: ilk gün "takvimde yok" diyordu
  if(suren && !x) return {bas: iki(`${donemAdi(suren[0])} dönemi dersleri ${gunluk(suren[1].bas)} başladı.`, `${donemAdi(suren[0])} classes started on ${gunluk(suren[1].bas)}.`),
    satir: [iki(`Son ders günü ${gunluk(suren[1].son)}.`, `The last day of classes is ${gunluk(suren[1].son)}.`)], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
  if(!x || (/ (guz|fall) /.test(q) && x[0].slice(4) !== "10") || (/ (bahar\S*|spring) /.test(q) && x[0].slice(4) !== "20")) return YOK_TAKVIM();
  return {bas: iki(`${donemAdi(x[0])} dönemi dersleri ${gunluk(x[1].bas)} başlıyor.`, `${donemAdi(x[0])} classes start on ${gunluk(x[1].bas)}.`),
    satir: [iki(`Son ders günü ${gunluk(x[1].son)}.`, `The last day of classes is ${gunluk(x[1].son)}.`)], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
function donemSonuCevabi(q, an){
  const k = gunKodu(an.tarih), x = ASIL_DONEMLER.find(([, t]) => t.final[1] >= k);
  if(!x) return YOK_TAKVIM();
  const t = x[1], bitti = t.son < k;
  return {bas: bitti ? iki(`Dersler ${gunluk(t.son)} bitti; finaller ${sozcukle(aralikYazi(t.final[0], t.final[1]))}.`, `Classes ended on ${gunluk(t.son)}; finals run ${sozcukle(aralikYazi(t.final[0], t.final[1]))}.`)
      : iki(`Son ders günü ${gunluk(t.son)}; finaller ${sozcukle(aralikYazi(t.final[0], t.final[1]))}.`, `The last day of classes is ${gunluk(t.son)}; finals run ${sozcukle(aralikYazi(t.final[0], t.final[1]))}.`),
    satir: [`${dilde(bugunEvreYazi(an))}.`], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** Yarıyıl tatili: finallerin bitişiyle sonraki dönemin başı arası. */
function yariyilTatiliCevabi(q, an){
  const l = ASIL_DONEMLER, k = gunKodu(an.tarih);
  const i = l.findIndex(([kod], j) => kod.slice(4) === "10" && l[j + 1] && l[j + 1][1].bas > k);
  if(i < 0) return YOK_TAKVIM();
  const son = l[i][1].final[1], bas = l[i + 1][1].bas;
  return {bas: iki(`Yarıyıl tatili: finaller ${gunluk(son)} bitiyor, dersler ${gunluk(bas)} başlıyor.`, `The semester break runs from the end of finals (${gunluk(son)}) until classes start on ${gunluk(bas)}.`),
    satir: [iki(`Arada ${gunFarki(bas, son) - 1} gün var.`, `That's ${adet(gunFarki(bas, son) - 1, "day")}.`), ...KAYIT_TAKVIMI.filter(x => x[0] > son && x[0] < bas).slice(0, 2).map(x => `${sozcukle(aralikYazi(x[0], x[1]))}: ${dilde(x[2])}`)],
    git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
function yazOkuluCevabi(q, an){
  const git = pencere("Yaz okulu planlayıcı", "Summer school planner", () => yazPlanDialog());
  if(/ (kredi\S*|credits?|kac ders)(?= )/.test(q)) return {bas: iki("Bir yazda en çok 12 kredi alınabilir.", "You can take at most 12 credits in one summer."),
    satir: [iki("İTÜ içi ve dışı birlikte. Kaynak: İTÜ Yaz Öğretimi Yönetmeliği, madde 7.", "ITU and other universities combined. Source: ITU summer school regulation, article 7.")], git};
  const x = Object.entries(AKADEMIK_TAKVIM).sort().find(([kod, t]) => kod.slice(4) === "30" && t.son >= gunKodu(an.tarih));
  if(/ (ne zaman|tarih\S*|when|dates?|hangi)(?= )/.test(q)) return x ? {bas: iki(`Yaz okulu ${gunluk(x[1].bas)} başlıyor.`, `Summer school starts on ${gunluk(x[1].bas)}.`), satir: yazTarihleri().map(([a, b, ad]) => `${sozcukle(aralikYazi(a, b))}: ${dilde(ad)}`), git} : {...YOK_TAKVIM(), git};
  return {bas: iki("Yaz okulunda alacağınız dersler yönetmeliğe göre denetlenebilir.", "You can check your summer courses against the regulation."), satir: [], git};
}
function programIlanCevabi(q, an){
  const x = KAYIT_TAKVIMI.find(([, b, ad]) => b >= gunKodu(an.tarih) && /ilan edilir/.test(ad));
  return x ? {bas: `${sozcukle(aralikYazi(x[0], x[1]))}: ${dilde(x[2])}.`, satir: [iki("Şubeler ve kontenjanlar da o gün görünür.", "Sections and seat numbers appear that day too.")],
    git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")} : YOK_TAKVIM();
}
function cekilmeCevabi(q, an, liste){
  const x = KAYIT_TAKVIMI.find(([, b, ad]) => b >= gunKodu(an.tarih) && /çekilme/.test(ad));
  return {bas: x ? `${sozcukle(aralikYazi(x[0], x[1]))}: ${dilde(x[2])}.` : iki("Çekilme tarihleri henüz ilan edilmedi.", "The withdrawal dates haven't been announced yet."),
    satir: [iki("Bir dersi bırakmanın krediye ve mezuniyete etkisini önce hesaplayabilirsiniz.", "You can first work out what dropping a course does to your credits and graduation.")],
    git: (liste.length || picks().length) ? pencere("Bırakma hesabı", "Drop simulator", () => cekilmeDialog()) : null};
}
/** Araçta olmayan tarih: ilgili bir duyuru varsa göster, yoksa "yok" de. */
function duyuruyaBak(desen, tr, en){
  return (q, an) => {
    const l = sonDuyurular(an, 60).filter(d => desen.test(` ${hosgorKatla(d.baslik)} `));
    return {bas: iki(tr, en), satir: l.length ? [iki("İlgili duyurular:", "Related announcements:"), ...l.slice(0, 3).map(d => `${sozcukle(gunYazi(d.tarih))}: ${d.baslik}`)]
      : [iki("Fakültenizin ve Öğrenci İşleri'nin duyurularına bakın.", "Check the announcements from your faculty and Student Affairs.")],
      git: l.length ? gorunumeGit("bugunSection", "Bağlantılar Bugün'de", "Open links in Today") : null};
  };
}

/** Başvuru tarihleri araçta yok: sorulan türün duyurusu, araçta varsa koşulları. */
/** @type {[RegExp, string, number?][]} */
const BASVURU_TURLERI = [[/ (cap|double)/, "cap", 1], [/ (yandal|minor)/, "yandal", 1], [/ (yatay|transfer)/, "yatay", 1], [/ (erasmus|exchange|degisim)/, "erasmus|degisim"],
  [/ (staj|intern)/, "staj"], [/ (burs|scholar)/, "burs"], [/ (yuksek lisans|lisansustu|master|doktora|phd|graduate)/, "lisansustu"], [/ yurt/, "yurt"]];
function basvuruTarihiCevabi(q, an){
  const t = BASVURU_TURLERI.find(([re]) => re.test(q)), kosul = !t || t[2];
  const c = duyuruyaBak(t ? new RegExp(` (${t[1]})`) : / basvuru/, "Başvuru tarihleri araçta yok.", "Application dates aren't in the tool.")(q, an);
  return kosul ? {...c, git: gorunumeGit("basvuruSection", "Başvuru koşulları", "Requirements")} : c;
}
/** "24 kredi alabilir miyim": yönetmelikteki GNO basamakları. */
function krediSayisiCevabi(q){
  const m = / (\d{1,2}) (kredi|credits?)(?= )/.exec(q), L = DATA.load;
  if(!m || !L || !L.bands || !L.bands.length) return null;
  const n = +m[1], git = gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA");
  if(L.noTranscript || L.noGrades) return notsuzKrediCevabi(n);
  if(n <= L.max) return {bas: iki(`Evet, ${n} kredi alabilirsiniz; sınırınız ${L.max}.`, `Yes, you can take ${n} credits; your limit is ${L.max}.`), satir: (L.reasons || []).slice(0, 2).map(x => dilde(x)), git};
  const b = L.bands.filter(x => x.max >= n).sort((a, c) => a.minGpa - c.minGpa)[0], gozetim = DATA.standing && DATA.standing.gozetim;
  return {bas: iki(`Hayır, bu dönem en fazla ${L.max} kredi alabilirsiniz.`, `No, your limit this term is ${L.max} credits.`),
    satir: [b && !gozetim ? iki(`${n} kredi için GNO en az ${sayi2(b.minGpa)} olmalı; sizinki ${sayi2(DATA.gpa.value)}.`, `${n} credits need a GPA of at least ${sayi2(b.minGpa)}; yours is ${sayi2(DATA.gpa.value)}.`) : "",
      YONETMELIK(gozetim ? "21" : "17")], git};
}
function gozetimCevabi(){
  const s = DATA.standing, git = gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA");
  const kural = iki("Sınır: 1. ve 2. sınıfta 1.80, 3. sınıfta 1.90, 4. sınıfta 2.00 GNO. Listedeyken en çok 18 kredi alınır.", "Limits: a GPA of 1.80 in years 1–2, 1.90 in year 3, 2.00 in year 4. On the list you can take at most 18 credits.");
  if(!s || s.gpa == null || !s.esik) return {bas: iki("Gözetim listesi, GNO'su sınıfının sınırının altında kalan öğrenciler içindir.", "The watch list is for students whose GPA is below the limit for their year."), satir: [kural, YONETMELIK("21")], git};
  return {bas: s.gozetim ? iki(`Gözetim listesindesiniz: GNO'nuz ${sayi2(s.gpa)}, ${s.sinif}. sınıf sınırı ${sayi2(s.esik)}.`, `Your GPA is ${sayi2(s.gpa)}, below the year ${s.sinif} limit of ${sayi2(s.esik)}, so you're on the watch list.`)
      : iki(`Gözetim listesinde değilsiniz: GNO'nuz ${sayi2(s.gpa)}, ${s.sinif}. sınıf sınırı ${sayi2(s.esik)}.`, `You're not on the watch list: your GPA is ${sayi2(s.gpa)} and the year ${s.sinif} limit is ${sayi2(s.esik)}.`),
    satir: [kural, s.gozetim ? iki("Listedeyken kaldığınız, şartlı geçtiğiniz ve önşartını sağladığınız dersleri yarıyıl gözetmeden alabilirsiniz. GNO'nuz sınırı geçince listeden çıkarsınız.", "While on it you can take failed courses, conditional passes and any course whose prerequisites you meet, whatever the semester. You come off the list once your GPA is above the limit.") : "", YONETMELIK("21")], git};
}
function onurCevabi(){
  const g = DATA.gpa, v = g && g.credits ? g.value : null;
  return {bas: iki("Onur için GNO en az 3.00, yüksek onur için 3.50 olmalı.", "Honors need a GPA of at least 3.00, high honors 3.50."),
    satir: [v == null ? "" : v >= 3.5 ? iki(`GNO'nuz ${sayi2(v)}: yüksek onur aralığında.`, `Your GPA is ${sayi2(v)}: in the high honors range.`)
      : v >= 3 ? iki(`GNO'nuz ${sayi2(v)}: onur aralığında.`, `Your GPA is ${sayi2(v)}: in the honors range.`)
      : iki(`GNO'nuz ${sayi2(v)}; onur için ${sayi2(3 - v)} eksik.`, `Your GPA is ${sayi2(v)}, ${sayi2(3 - v)} short of honors.`)],
    git: v != null && v < 3.5 ? pencere("GNO'yu yükseltme planı", "Plan to raise your GPA", () => { void gnoKurtarmaDialog(); }) : null};
}
function gnoDuserMi(q, an, liste){
  const g = DATA.gpa, l = liste.length ? liste : picks();
  if(!g || g.value == null || !g.credits || !l.length) return null;
  const t = gnoTabani(g.credits, g.points, l);
  if(!t.T) return null;
  const x = (g.value * (t.C + t.T) - t.P) / t.T;
  return {bas: iki(`Bu dönem ortalamanız en az ${sayi2(Math.max(0, x))} olmazsa GNO'nuz düşer.`, `Your GPA drops if you average below ${sayi2(Math.max(0, x))} this term.`),
    satir: [iki(`Şimdi ${sayi2(g.value)}; bu dönemki ${t.T} kredi üzerinden.`, `It's ${sayi2(g.value)} now; based on ${t.T} credits this term.`)], git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
}

/** Geçmiş notlara göre kolay dersler: yer olan, varsa programa sığan. */
function kolayDersCevabi(q, an, liste){
  const programda = new Set(liste.map(p => p.cand.course));
  const dal = [...new Set((M().candidates || []).map(c => c.course.split(" ")[0]))].find(x => q.includes(` ${x.toLowerCase()} `));
  /* Faz 287: "itb dersi öner", "tm seçmeli" havuzun kısaltması. */
  const havuz = (/ (itb|tm|mt|tb)(?= )/.exec(q) || [])[1] || "";
  const havuzda = c => hosgorKatla(c.pool || "").split(" ").includes(havuz);
  if(havuz && !(DATA.candidates || []).some(havuzda)){
    const p = (DATA.panels || []).flatMap(x => x.open || []).filter(x => !x.code && hosgorKatla(x.label || "").split(" ").includes(havuz));
    return {bas: iki(`Bu dönem alabileceğiniz bir ${havuz.toUpperCase()} seçmelisi yok.`, `No ${havuz.toUpperCase()} elective is open to you this term.`),
      satir: p.map(x => `${dilde(x.label)}${x.term ? ` (${iki(`${x.term}. yarıyıl`, `semester ${x.term}`)})` : ""}`), git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")};
  }
  const secmeli = !!dal || !!havuz || / (secmeli\S*|elective\S*)(?= )/.test(q);
  /* Faz 260: "bu yarıyıl + alttan" listesinde seçmeli yoksa plandaki bütün
     seçmelilere bakılıyor; önceki düzeyi alınmamış dil dersi önerilmiyor. */
  const uyar = c => !programda.has(c.course) && (!havuz || havuzda(c)) && (!dal || havuz || c.course.startsWith(dal + " ")) && (!secmeli || dal || !c.required || c.pool) && !(c.parts || []).some(p => p.key === "devam");
  const donemlik = (M().candidates || []).filter(uyar), sigan = c => (c.sections || []).some(s => (!s.capacity || s.free > 0) && !liste.some(p => clash(p.sec, s)));
  const ileri = secmeli && (!dal || !!havuz) && !(havuz ? donemlik.some(sigan) : donemlik.length) && !ilkYariyil();
  const aday = (ileri ? (DATA.candidates || []).filter(uyar) : donemlik).filter(sigan);
  const z = c => c.grades && c.grades.difficulty;
  const l = aday.filter(c => z(c) && z(c).passRate != null && !z(c).lowData).sort((a, b) => z(b).passRate - z(a).passRate || z(b).mean - z(a).mean);
  const git = secmeli ? pencere("Programa sığan seçmeliler", "Electives that fit", () => { detayKapat(); gorunumAc("candSection", true); const b = $("#secmeliBul"); if(b) b.click(); })
    : gorunumeGit("candSection", "Alınabilecek dersler", "Available courses");
  const ileriSatir = ileri && donemlik.length ? iki(`Bu yarıyılın ${havuz.toUpperCase()} seçmelilerinde yer yok; bunlar sonraki yarıyıllarınızın havuzundan.`, `This semester's ${havuz.toUpperCase()} electives are full; these are from later ones.`) : ileri ? iki("Bu yarıyılın planında seçmeli yok; bunlar sonraki yarıyıllarınızın seçmelileri.", "Your plan has no electives this semester; these are from later ones.") : "";
  if(secmeli && !dal && !havuz && ilkYariyil()) return {...secmeliZamanCevabi(), satir: [iki("Birinci yarıyılda planınızdaki derslerin tamamını alırsınız; seçmeli yok.", "In your first semester you take all of your plan's courses; there are no electives.")]};
  if(!l.length) return aday.length ? {bas: iki(`Yer olan ${aday.length} ders var; hangisinin kolay olduğunu gösterecek not verisi yok.`, `${adet(aday.length, "course")} ${aday.length === 1 ? "has" : "have"} free seats, but there's no grade data to show which is easy.`),
    satir: aday.slice(0, 5).map(c => `${c.course} ${c.name || ""}`), git}
    : {bas: iki(`Yer olan ve programınıza sığan ${secmeli ? "seçmeli " : ""}ders görünmüyor.`, `No ${secmeli ? "elective" : "course"} with free seats fits your timetable.`), satir: [], git};
  return {bas: iki(`Geçmiş notlara göre geçme oranı en yüksek ${secmeli ? "seçmeliler" : "dersler"}:`, `${secmeli ? "Electives" : "Courses"} with the highest past pass rates:`),
    satir: [ileriSatir, ...l.slice(0, 5).map(c => `${c.course} ${c.name || ""}: ${yuzde(z(c).passRate)} ${iki("geçti, ortanca", "passed, median")} ${z(c).median}`),
      iki(`Yalnız yer olan${liste.length ? " ve programınıza sığan" : ""} dersler.`, `Only courses with free seats${liste.length ? " that fit your timetable" : ""}.`)], git};
}

/** "cuma boş bir program", "sabah dersi olmasın": hazır önerilerin içinden. */
function programOnerisiCevabi(q){
  const S = M().schedules || [];
  if(!S.length) return {bas: iki("Öneri için önce bölümünüzü seçin.", "Choose your programme first."), satir: [], git: gorunumeGit("setupbar", "Bölümü seç", "Choose programme")};
  const gun = (SORU_GUN.find(([ad]) => q.includes(" " + ad)) || [])[1], sabah = / (sabah\S*|erken\S*|8 ?30\S*|morning\S*|early)(?= )/.test(q);
  /* Faz 312: "daha hafif bir program" */
  const yuk = / (hafif\S*|(daha )?az ders\S*|light\S*|fewer)(?= )/.test(q) ? "hafif" : / (yogun\S*|agir\S*|heav\S*)(?= )/.test(q) ? "yogun" : "";
  const uyan = S.map((s, i) => ({s, i})).filter(({s}) => (!yuk || s.yuk === yuk) && (!gun || (s.shape.freeDays || []).includes(gun)) && (!sabah || s.shape.earliest == null || s.shape.earliest >= 570));
  const sart = [yuk ? iki(yuk === "hafif" ? "hafif" : "yoğun", yuk === "hafif" ? "light" : "heavy") : "", gun ? iki(`${GUN_TAM[gun - 1].toLocaleLowerCase("tr")} günü boş`, `with ${dilde(GUN_TAM[gun - 1])} free`) : "", sabah ? iki("09.30'dan önce dersi olmayan", "with nothing before 09:30") : ""].filter(Boolean).join(iki(" ve ", " and "));
  const yaz = ({s, i}) => iki(`${oneriAdi(i)}: ${s.credits} kredi, ${s.picks.length} ders`, `${dilde(oneriAdi(i))}: ${s.credits} credits, ${s.picks.length} courses`) + ` (${s.picks.map(p => p.course).join(", ")})`;
  if(!uyan.length) return {bas: iki("Şu anki öneriler arasında böyle bir program yok.", `None of the current suggestions comes ${sart}.`),
    satir: [iki("O saatleri meşgul olarak eklerseniz öneriler buna göre yeniden kurulur.", "Mark those hours as busy and the suggestions are rebuilt around them.")], git: gorunumeGit("setupbar", "Meşgul saat ekle", "Add busy hours")};
  const ilk = uyan[0].i;
  return {bas: sart ? iki(`${sart[0].toLocaleUpperCase("tr") + sart.slice(1)} ${uyan.length} öneri var.`, `${adet(uyan.length, "suggestion")} ${sart}.`) : iki(`${S.length} hazır öneri var.`, `${adet(S.length, "ready suggestion")}.`),
    satir: uyan.slice(0, 3).map(yaz),
    git: pencere(`Göster: ${oneriAdi(ilk)}`, `Show: ${dilde(oneriAdi(ilk))}`, () => { detayKapat(); gorunumAc("schedSection", true); active = ilk; resetTo(ilk); })};
}

/** Bina ya da derslik: "EEB nerede", "MED D102 nerede", "fen edebiyat nerede". */
function binaCevabi(q){
  const adlar = {...(DATA.buildings || {}), ...Object.fromEntries(Object.entries(BINA_HARITA_ADI).map(([k, v]) => [k, v.replace(/^İTÜ /, "")]))};
  const kodlar = Object.keys(adlar);
  let kod = kodlar.find(k => q.includes(` ${k.toLowerCase()} `));
  if(!kod){
    const w = q.split(" ").filter(x => x.length >= 4 && !/^(fakulte\S*|bina\S*|merkez\S*|derslik\S*|nere\S*|where|building|faculty|yuksekokul\S*)$/.test(x));
    kod = kodlar.find(k => hosgorKatla(adlar[k]).split(" ").some(a => a.length >= 4 && !/^(fakulte\S*|bina\S*|merkez\S*|derslik\S*)$/.test(a) && w.some(x => x.startsWith(a))));
  }
  if(!kod) return null;
  const oda = new RegExp(` ${kod.toLowerCase()} ([a-z]{0,3}\\d{1,4}[a-z]?) `).exec(q);
  const benim = [...new Set(bugunDersleri().filter(p => (p.sec.meetings || []).some(m => m.building === kod)).map(p => p.cand.course))];
  const kampus = (Object.values(TUM_CAND()).flatMap(c => c.sections || []).flatMap(s => s.meetings || []).find(m => m.building === kod && m.campus) || {}).campus || "";
  const u = haritaUrl(kod, kampus);
  return {bas: `${kod}${oda ? " " + oda[1].toUpperCase() : ""}: ${dilde(adlar[kod])}${kampus ? `, ${dilde(kampus)}` : ""}.`,
    satir: [benim.length ? iki(`Burada dersiniz var: ${benim.join(", ")}.`, `You have classes here: ${benim.join(", ")}.`) : ""],
    git: u ? pencere("Haritada aç ↗", "Open in maps ↗", () => window.open(u, "_blank", "noopener,noreferrer")) : null};
}
function sonRingCevabi(q, an){
  if((soruGunu(q, an) ? haftaGunu(soruGunu(q, an)) : an.gun) > 5) return {bas: iki("Hafta sonu ring tarifesi araçta yok.", "The weekend ring schedule isn't in the tool."), satir: [], git: pencere("Ring saatleri", "Ring timetable", () => ringDialog())};
  return {bas: iki("Hafta içi son ring seferleri:", "Last weekday ring departures:"),
    satir: RING_DURAKLAR.map(d => `${d.ad}: ${hhmm(ringSeferleri(d.id).slice(-1)[0] % 1440)}`), git: pencere("Ring saatleri", "Ring timetable", () => ringDialog())};
}
function yemekhaneSaati(q, an){
  const t = soruGunu(q, an) || an.tarih, s = o => { const x = ogunSaati(o, t); return `${hhmm(x[0])}–${hhmm(x[1])}`; };
  return {bas: iki(`Yemekhane: öğle ${s("ogle")}, akşam ${s("aksam")}.`, `Canteen: lunch ${s("ogle")}, dinner ${s("aksam")}.`), satir: [],
    git: GUNLUK.bilgi && GUNLUK.bilgi.menu ? pencere("Haftanın menüsü", "This week's menu", () => menuDialog()) : null};
}
/** "bugün ne çalışmalıyım": final çalışma planının bugünü. */
function calismaCevabi(q, an, kayitli){
  const liste = sinavListesi(kayitli, an.tarih);       // Faz 253
  if(!liste.length) return KAYDET_CEVABI();
  const l = finallerim(liste, gunKodu(an.tarih), an.dk), git = pencere("Çalışma planı", "Study plan", () => finalCalismaDialog());
  if(!l.length) return {bas: iki("Yaklaşan finaliniz yok.", "You have no upcoming finals."), satir: [], git: gorunumeGit("calismaSection", "Haftalık çalışma", "Weekly study")};
  const bugun = gunKodu(an.tarih), g = finalCalismaPlaniHesapla(l, bugun).gunler.find(x => x.date === bugun);
  const ilk = iki(`İlk final ${l[0].p.cand.course}, ${kacGun(l[0].f.date, bugun)}.`, `Your first final is ${l[0].p.cand.course}, ${dilde(kacGun(l[0].f.date, bugun))}.`);
  return {bas: g ? iki("Final planınıza göre bugün:", "Today, on your finals study plan:") : ilk,
    satir: g ? [...g.tasks.map(t => iki(`${t.course}: ${String(t.hours).replace(".", ",")} saat`, `${t.course}: ${t.hours} h`)), ilk,
      iki("Günde 6 saat varsayılıyor; planda değiştirebilirsiniz.", "This assumes 6 hours a day; you can change it in the plan.")] : [], git};
}
/** "hangi dersler kaldı", "mezun olmak için ne eksik". */
function kalanDerslerCevabi(q){
  const P = (DATA.panels || []).filter(p => (p.open || []).length);
  if(!P.length) return (DATA.panels || []).length ? {bas: iki("Planınızda kalan ders görünmüyor.", "No courses are left in your plan."), satir: [], git: pencere("Mezuniyet denetimi", "Graduation check", () => { void mezuniyetDialog(); })} : null;
  const zorunlu = / (zorunlu\S*|required|mandatory)(?= )/.test(q);
  const l = P.map(p => ({p, o: p.open.filter(x => !zorunlu || x.required)}));
  const n = l.reduce((a, x) => a + x.o.length, 0);
  return {bas: iki(`Planınızda ${n} ${zorunlu ? "zorunlu " : ""}ders kaldı.`, `You have ${adet(n, `${zorunlu ? "required " : ""}course`)} left in your plan.`),
    satir: [...l.filter(x => x.o.length).map(({p, o}) => `${p.program} (${yuzde(p.percent)}): ${o.slice(0, 14).map(x => dilde(x.label || x.code)).join(", ")}${o.length > 14 ? iki(` ve ${o.length - 14} ders daha`, ` and ${o.length - 14} more`) : ""}`)],
    git: pencere("Mezuniyet denetimi", "Graduation check", () => { void mezuniyetDialog(); })};
}
/** Faz 254: cevap, notu girilmemiş dersler geçilmiş sayılarak çıktıysa söylüyor. */
const varsayimSatiri = () => { const n = varsayilanlar(true).length;
  return n ? iki(`Notu girilmeyen ${n} ders geçilmiş sayıldı.`, `This assumes you pass the ${adet(n, "course")} still waiting for a grade.`) : ""; };
/** "gelecek dönem ne almalıyım": yol haritasının sıradaki dönemi. */
function sonrakiDonemCevabi(q){
  /* Faz 253: aktif dönem henüz başlamadıysa "gelecek dönem" odur. */
  const once = (takvimDurumu(SIMDI().tarih) || {}).tur === "once";
  const T = ((DATA.roadmap && DATA.roadmap.terms) || []).filter(t => (once || !t.current) && (t.items || []).length);
  const ek = / (bahar\S*|spring)(?= )/.test(q) ? "20" : / (guz\S*|fall|autumn)(?= )/.test(q) ? "10" : "";
  const t = T.find(x => !ek || String(x.code).slice(4) === ek);
  if(!t) return null;
  const l = t.items.filter(i => i.course);
  return {bas: iki(`Yol haritanıza göre ${t.label}: ${t.items.length} ders, ${t.credits} kredi.`, `On your roadmap, ${dilde(t.label)}: ${adet(t.items.length, "course")}, ${t.credits} credits.`),
    satir: [...l.slice(0, 9).map(i => `${i.course}${i.name ? ` ${i.name}` : ""}`), varsayimSatiri() || iki("Bu dönemki notlarınız ve açılacak şubeler listeyi değiştirebilir.", "This term's grades and the sections that open can change this list.")],
    git: gorunumeGit("roadmapSection", "Yol haritası", "Roadmap")};
}
/** "BLG 311E hangi dönem açılıyor": geçmiş dönemler ve yol haritasındaki yeri. */
function acilisDonemi(d){
  const c = TUM_CAND()[d.kod], terms = (DATA.roadmap && DATA.roadmap.terms) || [];
  const yer = terms.find(t => !t.current && (t.items || []).some(i => i.course === d.kod)), i = yer && yer.items.find(x => x.course === d.kod);
  const gecmis = i && (i.past || []).length ? i.past.map(x => x.label) : c && c.grades && c.grades.difficulty ? c.grades.difficulty.termLabels || [] : [];
  if(!c && !yer && !gecmis.length) return null;
  const MEVSIM = {10: iki("güz", "fall"), 20: iki("bahar", "spring"), 30: iki("yaz", "summer")};
  const mevsim = i && [...new Set([i.season, i.alsoSeason])].map(m => MEVSIM[String(m || "")]).filter(Boolean).join(iki(" ve ", " and "));
  return {bas: c ? iki(`${d.kod} bu dönem açık: ${c.sections.length} şube.`, `${d.kod} is open this term: ${adet(c.sections.length, "section")}.`)
      : mevsim ? iki(`${d.kod} genellikle ${mevsim} döneminde açılıyor.`, `${d.kod} is usually offered in ${mevsim}.`)
      : iki(`${d.kod} bu dönem size açık değil.`, `${d.kod} isn't open to you this term.`),
    satir: [yer ? iki(`Yol haritanızda ${yer.label} döneminde.`, `Your roadmap has it in ${dilde(yer.label)}.`) : "",
      gecmis.length ? iki(`Not verisi olan dönemler: ${gecmis.slice(0, 4).join(", ")}.`, `Terms with grade data: ${gecmis.slice(0, 4).map(x => dilde(x)).join(", ")}.`) : iki("Geçmiş dönem verisi yok.", "There's no data for past terms.")],
    git: yer ? gorunumeGit("roadmapSection", "Yol haritası", "Roadmap") : null};
}
const kayitliSatir = (tr, en, yaz, git) => (q, an, liste) => liste.length ? {bas: iki(tr, en), satir: liste.map(yaz), git: git && git()} : KAYDET_CEVABI();
const yonlendir = (tr, en, git) => () => { const g = git(); return g ? {bas: iki(tr, en), satir: [], git: g} : null; };

/* Ders kodu geçen, DERS_SORULARI'ndan önce bakılan sorular. */
/** @type {[RegExp, Function][]} */
const DERS_SORULARI_ONCE = [
  [/ (izle(?!nce)\S*|haber ver\S*|bildirim\S*|watch\S*|takip et\S*)(?= )| (kontenjan\S*|yer|sube\S*) takib\S*(?= )| (tell|let|notify|alert)( \S+){0,6} (seats?|spots?|opens?|available|quota)(?= )/, izlemeDersCevabi],
  [/ (yerine|alternatif\S*|instead|alternatives?|yede[gk]\S*|backup)(?= )/, (d, liste) => yerineCevabi(d, liste)],
  [/ (aa|ba|bb|cb|cc|dc|dd|ff|vf)\+? .*(al\S*|gel\S*|ol\S*|get|got|if|fail)(?= )| (get|got|fail) (an? )?(aa|ba|bb|cb|cc|dc|dd|ff|vf)?\+?(?= )| (kalirsam|if i fail)(?= )/, (d, liste, q) => {
    const h = soruHarfi(q) || "FF", c = TUM_CAND()[d.kod], s = c && harfleGno(h, [{cand: c}]);
    if(!s) return null;
    const kalir = h === "FF" || h === "VF";
    if(sayi2(s.yeni) === sayi2(DATA.gpa.value)) return {bas: iki(`${d.kod} dersinden ${h} alırsanız GNO'nuz ${sayi2(s.yeni)} olarak kalır.`, `With ${/^[AF]/.test(h) ? "an" : "a"} ${h} in ${d.kod} your GPA stays at ${sayi2(s.yeni)}.`),
      satir: [iki("Bu dönemin öteki dersleri hesaba katılmadı.", "This leaves out your other courses this term."), kalir ? iki("Ders geçilmez; tekrar almanız gerekir.", "It's a fail, so you'd have to take it again.") : ""], git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
    return {bas: iki(`${d.kod} dersinden ${h} alırsanız GNO'nuz ${sayi2(DATA.gpa.value)} yerine ${sayi2(s.yeni)} olur.`, `With ${/^[AF]/.test(h) ? "an" : "a"} ${h} in ${d.kod} your GPA goes from ${sayi2(DATA.gpa.value)} to ${sayi2(s.yeni)}.`),
      satir: [iki("Bu dönemin öteki dersleri hesaba katılmadı.", "This leaves out your other courses this term."),
        s.tekrar && !kalir ? iki("Dersi tekrar aldığınız için eski notunuz hesaptan düştü.", "You're retaking it, so your old grade no longer counts.") : "",
        kalir ? iki("Ders geçilmez; tekrar almanız gerekir. Yeniden alınca son not sayılır.", "It's a fail, so you'd retake it; after a retake the latest grade counts.") : ""],
      git: gorunumeGit("creditSection", "Not senaryosu", "Grade scenarios")};
  }],
  [/ (hangi (donem|yariyil)\S*|ne zaman acil\S*|(when|which (term|semester)) .*(offered|open\S*)|donem\S* acil\S*)(?= )/, d => acilisDonemi(d)],
];

/* Ders kodu geçmeyen, GENEL_SORULAR'dan önce bakılan sorular. Sıra önemli. */
/** @type {[RegExp, Function][]} */
const GENEL_SORULAR_ONCE = [
  [/^ (merhaba|selam\S*|gunaydin|iyi (gunler|aksamlar)|hello|hi|hey)( \S+)? $/, () => ({bas: iki("Merhaba, ne öğrenmek istersiniz?", "Hello, what would you like to know?"), satir: SORU_ORNEKLERI.slice(0, 5).map(o => iki(o[0], o[1]))})],
  [/^ (cok )?(tesekkur\S*|sag ?ol\S*|eyvallah|thanks|thank you|thx)( \S+){0,2} $/, () => ({bas: iki("Rica ederim, kolay gelsin.", "You're welcome, good luck."), satir: []})],

  /* — araçta olmayanlar: başka sorunun cevabını verme — */
  [/ (basvuru\S*|apply|application\S*)( \S+){0,3} (ne zaman|tarih\S*|when|dates?|deadline\S*)(?= )| when .*(apply|application\S*)(?= )| ne zaman basvur\S*(?= )/, basvuruTarihiCevabi],
  [/ (yeme[kg]\S*|canteen|cafeteria|lunch|dinner).* (kac para|kac tl|kac lira|ucret\S*|fiyat\S*|price\S*|cost\S*|how much)(?= )| how much .*(lunch|dinner|canteen|meal)(?= )/, () => ({
    bas: iki("Yemek ücreti araçta yok; menüyü görebilirsiniz.", "The meal price isn't in the tool, but you can see the menu."), satir: [], git: GUNLUK.bilgi && GUNLUK.bilgi.menu ? pencere("Haftanın menüsü", "This week's menu", () => menuDialog()) : null})],
  [/ (yemekhane\S*|kafeterya\S*|canteen|cafeteria).* (kaca kadar|kacta|saat\S*|kapan\S*|acil\S*|acik\S*|close\S*|open\S*|hours|until|when)(?= )| (when|what time) .*(canteen|cafeteria)(?= )/, yemekhaneSaati],

  /* — harf notu ve ortalama — */
  [/ (hep\S*|butun\S*|tum\S*|her ders\S*|all|every\S*|straight) .*(aa|ba|bb|cb|cc|dc|dd|ff)s?\+?(?= )/, hepsiHarfCevabi],
  [/ (aa|ba|bb|cb|cc|dc|dd|ff|vf)\+?(?= )/, harfCevabi],
  [/ (yuksek onur\S*|onur\S*|honou?rs?\S*)(?= )/, onurCevabi],
  [/ (gozetim\S*|sinama\S*|watch ?list|probation)(?= )/, gozetimCevabi],
  [/ (gno|agno|gano|gpa|ortalama)\S*( \S+){0,2} (dus\S*|drop\S*|fall\S*|go down)(?= )/, gnoDuserMi],
  [/ (gno|agno|gano|gpa|ortalama)\S*( \S+){0,2} (nasil hesap\S*|nasil bulun\S*|calculated|worked out)(?= )| how .*(gpa|average) .*calculat\S*(?= )/, () => ({
    bas: iki("GNO = (her dersin kredisi × not puanı) toplamı ÷ toplam kredi.", "GPA = the sum of (credits × grade points) ÷ total credits."),
    satir: [HARF_PUAN.slice().reverse().map(([a, b]) => `${a} ${sayi2(b)}`).join(" · "), iki("Tekrar alınan derste son not sayılır; BL ve kredisiz dersler girmez.", "For a retaken course the latest grade counts; BL and zero-credit courses are left out.")],
    git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")})],

  /* — takvim — */
  [/ yaz (okul\S*|ogretim\S*|donem\S*)(?= )| yazin(?= )| summer (school|term|semester|courses?|classes)(?= )/, yazOkuluCevabi],
  [/ (yariyil|somestr\S*|somestir\S*|kis) tatil\S*(?= )| (winter|semester|mid ?term|term) (break|holiday\S*)(?= )/, yariyilTatiliCevabi],
  [/ (ders program\S*|program\S*|kontenjan\S*|timetable|schedule)( \S+){0,3} (acikla\S*|ilan\S*|yayin\S*|yayim\S*|cikacak|cikar|cikiyor|published|announced|released|come\S* out)(?= )| kontenjan\S* ne zaman(?= )/, programIlanCevabi],
  [/ (ekle ?birak\S*|add ?drop)(?= )| (yeni )?ders\S* ekle(yebilir|mek|sem|nir)\S*(?= )| (can|could) i( still)? add (a |another |new )*(course|class)(?= )/, ekleBirakCevabi],
  [/^ (donem\S* |ders\S* )?(bitmesine |bitimine |sonuna )?kac hafta kaldi $|^ how many weeks( are)? (left|remaining)( in (the )?(term|semester))? $/, kalanHaftaCevabi],
  [/ (kontenjan\S*|quota|seats?)(?= )| (sube\S*|section\S*|crn\S*)( \S+){0,2} (dolarsa|dolu\S*|doldu\S*|full|fills?)(?= )| bos yer\S*(?= )/, kontenjanCevabi],
  [/ (kayit\S*|kayd\S*|crn\S*|ders secim\S*)( \S+){0,2} nasil(?= )| nasil( \S+){0,2} (kayit\S*|kayd\S*)(?= )| how .*(regist\S*|enrol\S*|sign up)(?= )/, kayitNasilCevabi],
  [/ (dersten cekil\S*|cekilmek|ders\S* birak\S*|withdraw|drop (a|one) (course|class))(?= )/, cekilmeCevabi],
  [/ (okul\S*|donem\S*|yariyil\S*|dersler|school|semester|term|classes) (\S+ ){0,3}(kapan\S*|bit\S*|end\S*|finish\S*|over)(?= )| (donem|yariyil) sonu(?= )| end of (the )?(term|semester)(?= )/, (q, an, liste) =>
    / (kacta|bugun|yarin|today|tomorrow|what time)(?= )/.test(q) ? / (ders\S*|classes)(?= )/.test(q) ? dersSaatiCevabi(true)(q, an, liste) : null : donemSonuCevabi(q, an)],
  [/ (okul\S*|donem\S*|yariyil\S*|dersler\S*|bahar\S*|guz\S*|school|semester|term|classes|spring|fall) (\S+ ){0,4}(basl\S*|acil\S*|start\S*|begin\S*)(?= )/, (q, an) =>
    / (ne zaman|hangi gun|tarih\S*|when|date)(?= )/.test(q) && !/ (kacta|bugun|yarin|today|tomorrow|kayit\S*|kayd\S*|registration)(?= )/.test(q) ? donemBasiCevabi(q, an) : null],
  [/ devam\S* (\S+ ){0,2}(yuzde|zorunlu\S*|sart\S*|kural\S*|oran\S*|siniri?)(?= )| yuzde kac devam\S*(?= )| (zorunlu|sart) devam\S*(?= )| attendance (requirement|rule|policy|limit)\S*(?= )| (required|minimum) attendance(?= )/, (q, an, liste) => ({
    bas: iki("Derslerin en az %70'ine, laboratuvar ve uygulamaların %80'ine devam gerekir.", "You must attend at least 70% of lectures and 80% of labs and practicals."),
    satir: [YONETMELIK("23"), iki("Öğretim üyesi izlencede farklı bir koşul yazmış olabilir.", "Your instructor's syllabus may set a different rule.")],
    git: gorunumeGit("devamSection", "Devam takibi", "Attendance")})],

  /* — bugünkü ders saatleri — */
  [/ (bugun\S* )?ders\S* bitti mi(?= )| (am i|are (my )?classes) (done|over|finished)(?= )/, (q, an, liste) => {
    if(!sinavListesi(liste, an.tarih).length) return KAYDET_CEVABI();
    const l = gununDersleri(an.tarih, sinavListesi(liste, an.tarih)), son = l.length ? Math.max(...l.map(o => o.m.end)) : 0;
    if(!l.length) return gunCevabi(an.tarih, an, liste);
    return son <= an.dk ? {bas: iki("Evet, bugünkü dersleriniz bitti.", "Yes, your classes are over for today."), satir: [], git: gorunumeGit("bugunSection", "Bugün", "Today")} : dersSaatiCevabi(true)(" bugun ", an, liste);
  }],
  [/ (en )?son ders\S*( \S+){0,3} (kacta|saat\S*|bit\S*)(?= )| ders\S*( \S+){0,2} (kacta|saat kacta) (bit\S*|cik\S*)(?= )| kacta cik\S*(?= )| last (class|lecture)(?= )| (classes|lectures)( \S+){0,2} (end|finish)( \S+)? (today|tomorrow|on|mon|tue|wed|thu|fri)\S*(?= )/, dersSaatiCevabi(true)],
  [/ ilk ders\S*(?= )| kacta (kalk\S*|basl\S*)(?= )| ders\S*( \S+){0,2} kacta basl\S*(?= )| saat kacta ders\S*(?= )| kacta ders\S* var(?= )| first (class|lecture)(?= )/, dersSaatiCevabi(false)],

  /* — çakışma — */
  [/ (final\S*|sinav\S*|exams?).* (cakis\S*|ayni gun\S*|pes pese|ust uste|art arda|clash\S*|overlap\S*|conflict\S*|same day|back to back)(?= )| (ayni gun\S*|pes pese|ust uste|same day|overlap\S*|clash\S*) .*(final\S*|sinav\S*|exams?)(?= )/, finalYogunlukCevabi],
  [/ (cakis\S*|clash\S*|overlap\S*|conflict\S*)(?= )/, (q, an, liste) => / (dilekce\S*|petition)(?= )/.test(q) ? null : dersCakismaCevabi(q, an, liste)],

  /* — ne alayım — */
  [/ \d{1,2} (kredi|credits?)( \S+)? (al\S*|take|ok|olur|possible)(?= )| (take|alabil\S*) \d{1,2} (kredi|credits?)(?= )/, krediSayisiCevabi],
  [/ kredi (yukselt\S*|asim\S*|artir\S*)(?= )| (credit )?overload(?= )/, () => {
    const L = DATA.load;
    return L && L.bands && L.bands.length ? {bas: L.noTranscript || L.noGrades ? iki("Kredi sınırı GNO'ya bağlı.", "The credit limit depends on your GPA.") : iki(`Şu anki sınırınız ${L.max} kredi.`, `Your current limit is ${L.max} credits.`),
      satir: [...L.bands.map(b => b.minGpa ? iki(`${b.max} krediye kadar: GNO en az ${sayi2(b.minGpa)}`, `Up to ${b.max} credits: GPA of at least ${sayi2(b.minGpa)}`) : iki(`${b.max} krediye kadar: GNO koşulu yok`, `Up to ${b.max} credits: no GPA condition`)), YONETMELIK("17")],
      git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")} : null; }],
  [/ (kolay\S*|easy|easiest)( \S+){0,2} (secmeli\S*|ders\S*|electives?|courses?|class\S*)(?= )| (secmeli\S*|electives?|ders|courses?)( \S+){0,2} (oner\S*|kolay\S*|suggest\S*|recommend\S*)(?= )| (hangi|which) (secmeli\S*|electives?)(?= )| (suggest|recommend)( \S+){0,3} (electives?|courses?)(?= )| [a-z]{3} secmeli\S*(?= )/, kolayDersCevabi],
  [/ (hafif\S*|az ders\S*|yogun|agir|light(er)?|heav(y|ier)|fewer)( \S+){0,3} (program|donem|yuk|yariyil|schedule|semester|term|timetable|course)\S*(?= )| program\S*( \S+){0,3} (hafif\S*|yogun|agir|lighter|heavier)(?= )| program\S* (yap|olustur|hazirla|kur|cikar|oner)\S*(?= )| (make|build|create|generate|suggest)( \S+){0,2} (schedule|timetable|program)(?= )| (bos|dersi olma\S*|olmayan)( \S+){0,2} program\S*(?= )| ders\S* olmasin(?= )| program\S*( \S+){0,4} (bos|free|off)(?= )/, programOnerisiCevabi],
  [/ (gelecek|onumuzdeki|bir sonraki|sonraki|oburu|next) (donem\S*|yariyil\S*|term|semester)(?= )| (bahar\S*|guz\S*|spring|fall)( \S+){0,3} (ders\S*|al\S*|take|courses?)(?= )| (take|courses?|al\S*)( \S+){0,3} (bahar\S*|spring|fall)(?= )/, q =>
    / (kayit\S*|kayd\S*|regist\S*|ekle\S*|cekil\S*|tatil\S*|ne zaman|when)(?= )/.test(q) ? null : sonrakiDonemCevabi(q)],
  [/ hangi (ders\S*|zorunlu\S*)( \S+){0,2} (kaldi\S*|eksik\S*)(?= )| kalan (zorunlu )?ders\S*(?= )| zorunlu ders\S*(?= )| (mezun\S*|bitir\S*)( \S+){0,3} (eksik\S*|kaldi|gerek\S*|lazim)(?= )| (which|what) (required |mandatory )?courses( \S+){0,4} (left|remain\S*|missing)(?= )| (remaining|mandatory|required) courses(?= )/, q =>
    / (kaldim|kaldigim|kredi\S*|ortalama\S*|gno|agno|gpa|onsart\S*|prerequisites?)(?= )/.test(q) ? null : kalanDerslerCevabi(q)],

  /* — programımdan listeler ve araçlar — */
  [/ crn\S*(?= )/, kayitliSatir("Kaydettiğiniz programın CRN'leri:", "CRNs in your saved timetable:", p => `${p.cand.course}: ${p.sec.crn}`, () => pencere("Kayıt günü listesi", "Registration checklist", () => crnDialog()))],
  [/ (hocalarim\S*|ogretim uyelerim\S*|(ders )?hocam kim\S*)(?= )| my (instructors?|professors?|teachers?|lecturers?)(?= )/, kayitliSatir("Kaydettiğiniz programdaki öğretim üyeleri:", "Instructors in your saved timetable:", p => `${p.cand.course}: ${p.sec.instructor || iki("belli değil", "not announced")}`)],
  [/ (hangi ders\S*|derslerim\S*)( \S+){0,2} ingilizce(?= )| (which|what)( \S+){0,3} (in )?english(?= )/, (q, an, liste) => {
    if(!liste.length) return null;
    const l = liste.map(p => p.cand.course).filter(k => /\dE[L]?$/.test(k));
    return {bas: l.length === liste.length ? iki(`Kaydettiğiniz ${l.length} dersin hepsi İngilizce.`, `All ${l.length} of your saved courses are in English.`)
        : l.length ? iki(`Kaydettiğiniz ${liste.length} dersin ${l.length} tanesi İngilizce.`, `${l.length} of your ${liste.length} saved courses are in English.`) : iki("Programınızda İngilizce ders yok.", "No course in your timetable is in English."),
      satir: [l.join(", "), l.length ? iki("Kodu E ile biten dersler İngilizce verilir.", "Course codes ending in E are taught in English.") : ""]};
  }],
  [/ takvim\S* (ekle\S*|aktar\S*|at|gonder\S*)(?= )| (ekle|aktar)\S* takvim\S*(?= )| (export|add)( \S+){0,3} calendar(?= )| (ics|google calendar|telefon takvimi)\S*(?= )/, yonlendir("Programınızı, finalleri ve akademik takvimi telefon takviminize ekleyebilirsiniz.", "You can add your timetable, finals and the academic calendar to your phone's calendar.", () => pencere("Takvime aktar", "Export to calendar", () => takvimDialog()))],
  [/ paylas\S*(?= )| share( (my|the|this|a))? (link|program|schedule|timetable|courses?)(?= )|^ share( it)? $| arkadas\S* (gonder\S*|at\S*|yolla\S*)(?= )| send( \S+){0,3} friend\S*(?= )/, yonlendir("Programınızı bağlantıyla paylaşabilir, arkadaşınızınkiyle karşılaştırabilirsiniz.", "You can share your timetable with a link and compare it with a friend's.", () => pencere("Bağlantı oluştur", "Create a link", () => paylasDialog()))],
  [/ (ne|neye|hangi ders\S*|nasil) calis\S*(?= )| calisma plan\S*(?= )| (should i|to|how do i) study(?= )| study plan(?= )/, calismaCevabi],
  [/ (not|puan) hesap\S*(?= )| vize ortalama\S*(?= )| gecmek icin( \S+)? kac(?= )| dersi gecmek icin(?= )/, yonlendir("Vize ve ödev puanlarınızı girince finalde gereken not hesaplanır.", "Enter your midterm and homework scores to see what you need on the final.",
    () => gorunumVar("creditSection") ? pencere("Final hedefini hesapla", "Calculate final target", () => { detayKapat(); renderDonemPuan("", true); gorunumAc("creditSection", true); }) : null)],
  [/ ders not(lari|larim|larimi)(?= )| (class|lecture|course) notes(?= )/, yonlendir("Her ders ve hafta için kendi notlarınızı ve dosyalarınızı saklayabilirsiniz.", "You can keep your own notes and files for every course and week.", () => gorunumeGit("calismaSection", "Haftalık çalışma", "Weekly study"))],
  [/ yatay gecis\S*(?= )| bolum\S*( \S+)? degis\S*(?= )| internal transfer(?= )| (change|switch)( \S+)? (major|department|programme|program)(?= )/, yonlendir("Geçmiş yılların taban puanlarına göre şansınızı görebilirsiniz.", "You can compare yourself with past years' minimum scores.", () => pencere("Yatay geçiş şansı", "Transfer chances", () => yatayTahminDialog()))],
  [/ (erasmus\S*|exchange|yurt ?disi\S*|study abroad|degisim program\S*)(?= )/, yonlendir("Değişimde alacağınız derslerin İTÜ'de neyin yerine sayılacağını planlayabilirsiniz.", "You can plan which ITU courses your exchange courses will replace.",
    () => gorunumVar("roadmapSection") ? pencere("Öğrenim anlaşması", "Learning agreement", () => { detayKapat(); gorunumAc("roadmapSection", true); aracKaydir("#roadmapSection .yhdegisim"); }) : null)],
  [/ (en )?son( \S+)? (ring|otobus|servis|sefer)\S*(?= )| (ring|otobus|servis)\S*( \S+){0,2} son( \S+)?(?= )| last (bus|shuttle|ring)(?= )/, sonRingCevabi],
  [/ (nere\S*|hangi bina\S*|hangi kampus\S*|where)(?= )/, binaCevabi],
];
