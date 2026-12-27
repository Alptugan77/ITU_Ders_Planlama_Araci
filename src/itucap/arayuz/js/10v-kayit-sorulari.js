/* ★★ FAZ 314 — KAYIT GÜNÜNÜN SORULARI.
   Kayıt günü için 44 soru soruldu (28.12.2026): 11'i cevapsızdı ("dersim
   doldu", "kepler nedir", "hangi sırayla gireyim"), 8'i sorulanı ıskalıyordu
   ("kayıt saatimi kaçırdım" → bütün tarihler; "BLG 311E dolu ne yapayım" →
   önşartı). Kurallar Öğrenci İşleri'nin kayıt rehberi, duyuruları ve
   takviminden; kaynağı cevapta yazıyor. */
const REHBER = () => iki("Kaynak: İTÜ Ders Kayıt Rehberi, 2026-2027 Güz.", "Source: ITU course registration guide, fall 2026-27.");
const ISTEK_KURALI = () => iki("Kepler her istekten sonra 3 saniye bekletir; süre dolmadan yeniden gönderirseniz bekleme baştan başlar.",
  "Kepler makes you wait 3 seconds after each request; sending again before that restarts the wait.");
/** Kayıt günleri ya da ekle-bırak: "giremedim" yoklama değil, kayıt demek. */
const kayitMevsimi = an => !!(kayitPenceresi(an) || kayitSonrasi(an));

/** Dolan şubeler: en az değişiklikle çözüm (`dolanCozumu`), tek dokunuşla uygulanıyor. */
function doluCevabi(liste, kod = ""){
  const c = programCozumu(liste);
  if(!c) return null;
  const n = liste.filter(p => kayitDolu(p) && !kayitKontrolAl(p.sec.crn)).length, bekle = c.bekleyen.filter(k => !watching().has(k));
  const satir = x => !x.sec ? iki(`${x.p.cand.course}: programdan çıkar, yeri başka derse gerekiyor`, `${x.p.cand.course}: leaves the timetable, another course needs its slot`)
    : `${x.p.cand.course} ${x.p.sec.crn} → ${x.tur === "havuz" ? `${x.cand.course} ` : ""}${x.sec.crn} (${sozcukle(bulusmaKisa(x.sec))}, ${yerYazisi(x.sec)})`;
  const bas = kod ? iki(`${kod} şubeniz dolu.`, `Your ${kod} section is full.`)
    : iki(`Programınızda ${n} şube dolu.`, `${adet(n, "section")} in your timetable ${n === 1 ? "is" : "are"} full.`);
  return {bas: c.degisim.length ? `${bas} ${iki("En az değişiklikle çözümü:", "The smallest change that solves it:")}` : bas,
    satir: [...c.degisim.map(satir), ...c.bekleyen.map(k => iki(`${k}: programınıza sığan açık şube yok`, `${k}: no open section fits your timetable`)),
      c.bekleyen.length ? iki("Kontenjanı dersi açan bölüm artırabilir.", "The department that offers the course can raise the quota.") : ""],
    is: c.degisim.length ? {ad: iki("Programı böyle değiştir", "Change my timetable"), yap: async () => {
      await kayitProgramiYaz(c.sel, "Program değişti ve kaydedildi");
      return {bas: iki("Program değişti ve kaydedildi.", "Timetable changed and saved."), satir: c.degisim.map(satir), git: kayitListesiAc(), bitti: true}; }}
      : bekle.length ? {ad: iki("Yer açılınca haber ver", "Tell me when a seat opens"), yap: async () => {
        for(const k of bekle) await kayitIzle(k);
        return {bas: iki(`${bekle.join(", ")} izleniyor.`, `Watching ${bekle.join(", ")}.`), satir: [iki("Site bir sekmede açıkken beş dakikada bir bakılır.", "Checked every five minutes while the site is open in a tab.")], git: kayitListesiAc(), bitti: true}; }} : null,
    git: kayitListesiAc()};
}
/** "BLG 311E dolarsa ne yapayım". */
function dersDoluCevabi(d, liste){
  const p = liste.find(x => x.cand.course === d.kod);
  if(!p) return null;
  if(kayitDolu(p) && !kayitKontrolAl(p.sec.crn)) return doluCevabi(liste, d.kod);
  const y = yerineGecenler(p, liste);
  return {bas: iki(`${d.kod} ${p.sec.crn}: ${yerYazisi(p.sec)}.`, `${d.kod} ${p.sec.crn}: ${yerYazisi(p.sec)}.`),
    satir: [y.length ? `${iki("Dolarsa yerine geçebilecekler", "If it fills up you could switch to")}: ${y.join(", ")}` : iki("Dolarsa programınıza sığan yedek yok; dersi izlemeye alabilirsiniz.", "If it fills up, no backup fits your timetable; you can watch the course.")],
    git: kayitListesiAc()};
}
/** Kaydı kaçıran, dersi alamayan: sıradaki fırsat. */
function sonrakiFirsatCevabi(q, an){
  const b = gunKodu(an.tarih), sonra = re => KAYIT_TAKVIMI.find(([, son, ad]) => son >= b && re.test(ad));
  const k = kayitGunum(b, an), acik = sonra(/herkese/), eb = sonra(/ekle-bırak/), ders = / (alamad|giremed|yazilamad|get)/.test(q);
  if(!k && !acik && !eb) return kayitCevabi(q, an);
  const ebYazi = eb ? iki(`Ekle-bırak: ${aralik(eb[0], eb[1])}.`, `Add/drop: ${aralik(eb[0], eb[1])}.`) : "";
  const acikYazi = acik ? acik[0] <= b ? iki(`Kayıt şu an herkese açık, son gün ${gunluk(acik[1])}.`, `Registration is open to everyone now; the last day is ${gunluk(acik[1])}.`)
    : iki(`Kayıt ${aralik(acik[0], acik[1])} günlerinde herkese yeniden açılıyor.`, `Registration opens again for everyone on ${aralik(acik[0], acik[1])}.`) : "";
  const l = [k && !ders ? iki(`Kayıt saatiniz geçmedi: ${gunluk(k.iso)}, ${k.saat}.`, `Your slot hasn't passed: ${gunluk(k.iso)}, ${dilde(k.saat)}.`) : "", acikYazi, ebYazi].filter(Boolean);
  return {bas: l[0], satir: [...l.slice(1), ders ? iki("Dersi izlemeye alırsanız yer açılınca haber verilir: “BLG 336E izle” gibi yazın.", "Watch the course and you'll be told when a seat opens: type something like “watch BLG 336E”.")
      : iki("Kaydını ya da ödemesini zamanında yapmayanlar için derslerin ilk haftasında cezalı kayıt yenileme olur; 2026 güzünde 28 Eylül–2 Ekim'di.", "For missed registration or payment there's a late renewal with a penalty in the first week of classes; in fall 2026 it was 28 September–2 October."),
      ders ? "" : iki("Kaynak: Öğrenci İşleri, 2026-2027 Güz ders kayıt takvimi.", "Source: Student Affairs, fall 2026-27 registration calendar.")],
    git: kayitSonrasi(an) ? gorunumeGit("bugunSection", "Bugün", "Today") : kayitListesiAc()};
}
/** "hangi sırayla gireyim": dolma riski yüksek olan önce, dolu olan listede değil. */
function siraCevabi(q, an, liste){
  if(!liste.length) return kayitPenceresi(an, true) ? KAYDET_CEVABI() : null;
  if(!kayitPenceresi(an, true) && !kayitSonrasi(an)) return null;
  const l = keplerYedekZinciri(liste, new Map(liste.map(p => [p.cand.course, yedekSubeler(p)]))).oncelikSirasi.filter(p => !kayitKontrolAl(p.sec.crn));
  if(!l.length) return {bas: iki("Bütün dersleriniz girildi olarak işaretli.", "All your courses are marked as entered."), satir: [], git: kayitListesiAc()};
  const dolu = l.filter(kayitDolu), acik = l.filter(p => !kayitDolu(p));
  return {bas: iki("Dolma riski yüksek olandan başlayın; mümkünse hepsini tek istekte gönderin.", "Start with the one most likely to fill up; if you can, send them all in one request."),
    satir: [...acik.map((p, i) => `${i + 1}. ${p.cand.course}: ${p.sec.crn} (${yerYazisi(p.sec)})`),
      dolu.length ? iki(`Dolu, önce yenisini seçin: ${dolu.map(p => p.cand.course).join(", ")}`, `Full, pick a replacement first: ${dolu.map(p => p.cand.course).join(", ")}`) : "", ISTEK_KURALI(), REHBER()], git: kayitListesiAc()};
}
function dersSayisiCevabi(){
  if(!DATA.maxLoad || DATA.unitLabel !== "kredi") return null;
  const l = (M().schedules || []).filter(s => s.yuk).map((s, i) => `${dilde(oneriAdi(i))}: ${iki(`${s.picks.length} ders, ${s.credits} kredi`, `${adet(s.picks.length, "course")}, ${s.credits} credits`)}`);
  return {bas: iki(`Sınır ders sayısına değil krediye: bu dönem en çok ${DATA.maxLoad} kredi.`, `The limit is on credits, not on the number of courses: up to ${DATA.maxLoad} this term.`),
    satir: l.length ? [iki("Önerilen programlar:", "Suggested timetables:"), ...l] : [], git: gorunumeGit("schedSection", "Programı aç", "Open timetable")};
}
/** "aynı saatte iki ders alabilir miyim". */
function cakisanAlinirMi(q, an, liste){
  const simdi = liste.length ? dersCakismaCevabi(q, an, liste) : null;
  return {bas: iki("Hayır; saatleri çakışan iki derse kaydolamazsınız, sistem zaman çakışması uyarısı verir.", "No; you can't register for two courses at the same time, the system rejects it as a time conflict."),
    satir: [simdi ? simdi.bas : "", iki("Tekrar dersleri yüzünden çakışma olursa bulunduğunuz yarıyılın derslerini sonraya bırakabilirsiniz (yönetmelik, madde 17).", "If repeated courses cause the conflict, you may postpone courses of your current semester (regulation, article 17)."), REHBER()],
    git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")};
}
const kontenjanArtisi = () => ({bas: iki("Kontenjanı dersi açan bölüm artırır.", "The department that offers the course raises the quota."),
  satir: [iki("İsteğinizi dersi açan fakülteye ya da bölüm başkanlığına dilekçe, e-posta veya yardım biletiyle iletirsiniz.", "Send your request to the faculty or department head that offers it, by petition, email or help ticket."),
    iki("Artış sisteme hemen yansır; günü araçta yok. Dersi izlerseniz yer açılınca haber verilir.", "Increases show up at once; the tool doesn't know the day. Watch the course and you'll be told when a seat opens."),
    iki("Kaynak: Öğrenci İşleri, 2026-2027 Güz ders kayıt duyuruları.", "Source: Student Affairs, fall 2026-27 registration notices.")], git: dilekceGit()});
const yedekCevabi = (q, an, liste) => !liste.length ? KAYDET_CEVABI() : {bas: iki("Derslerinizin yedekleri:", "Backups for your courses:"),
  satir: liste.map(p => { const y = yerineGecenler(p, liste); return `${p.cand.course} ${p.sec.crn}: ${y.length ? y.join(", ") : iki("programınıza sığan yedek yok", "no backup fits your timetable")}`; }), git: kayitListesiAc()};

/* — ders kodu geçen — */
/** @type {[RegExp, Function][]} */
const KAYIT_DERS_SORULARI = [
  [/ (dolarsa|dolmus\S*|dolu\S*|doldu\S*|doluyor\S*|full|fills?)(?= )/, dersDoluCevabi],
];
/* — ders kodu geçmeyen; sıra önemli, `null` dönen sıradakine bırakır — */
/** @type {[RegExp, Function][]} */
const KAYIT_SORULARI = [
  [/ kepler\S*(?= )(?!.* (crn\S*|kontenjan\S*|kayit\S* nasil))/, q => / (yavas\S*|dondu\S*|cok(tu|uyor)\S*|bekle\S*|hata\S*|slow|down|wait|error)(?= )/.test(q)
    ? {bas: ISTEK_KURALI(), satir: [REHBER()], git: kayitListesiAc()}
    : {bas: iki("Kepler, İTÜ'nün ders kayıt sistemi.", "Kepler is ITU's course registration system."), satir: [iki("Kayıt saatinizde oradaki “Ders Kayıt İşlemleri” ekranına CRN'lerinizi girersiniz.", "In your registration slot you enter your CRNs on its course registration screen."), ISTEK_KURALI(), REHBER()],
      git: disSayfa("Kepler'i aç", "Open Kepler", "kepler")}],
  [/ (3|uc) saniye\S*(?= )| (3|three) seconds?(?= )| istek\S*( \S+){0,2} (dus\S*|bekle\S*)(?= )/, () => ({bas: ISTEK_KURALI(), satir: [REHBER()], git: kayitListesiAc()})],
  [/ (kontenjan\S*|quota|capacity)( \S+){0,3} (art(ir|is|ar|tir)\S*|yuksel\S*|increas\S*|rais\S*)(?= )| (hoca\S*|ogretim uye\S*|instructor|professor|teacher)( \S+){0,5} (kontenjan\S*|alir( mi)?|quota)(?= )/,
    q => / (ortalama|not(u|um|lar)?|harf|final|devam\S*|yoklama)(?= )/.test(q) ? null : kontenjanArtisi()],
  [/ (yedek\S*|backup)( \S+)? (crn\S*|sube\S*|sections?)(?= )| (crn\S*|sube\S*)( \S+)? yedek\S*(?= )/, yedekCevabi],
  [/ (ders\S*|sube\S*|kontenjan\S*|section\S*|course\S*|class|classes|quota|seats?)( \S+){0,2} (dolarsa|dolmus\S*|dolu\S*|doldu\S*|full|fills?)(?= )/, (q, an, liste) => liste.length ? doluCevabi(liste) || kontenjanCevabi(" dolarsa ", an, liste) : null],
  [/ (kayda|kayit\S*|kayd\S*|ders secim\S*)( \S+){0,2} (gec kal\S*|kacir\S*|yetise?m\S*|unut\S*|yap(a|tir)\S*mad\S*|yapmad\S*|olamad\S*)(?= )| kaydolamad\S*(?= )| (miss(ed)?|late for|forgot)( \S+){0,3} (registration|enrol\S*|register|slot)(?= )| (couldn ?t|could not|didn ?t|did not)( \S+){0,2} (register|enrol\S*)(?= )/, sonrakiFirsatCevabi],
  [/ (alamad\S*|giremed\S*|yazilamad\S*)( \S+)? ders\S*(?= )| ders\S*( \S+){0,2} (alamad\S*|giremed\S*|yazilamad\S*)(?= )| (couldn ?t|could not|didn ?t|did not) get( \S+){0,3} (course|class|section|seat)\S*(?= )/, (q, an) => kayitMevsimi(an) ? sonrakiFirsatCevabi(q, an) : null],
  [/ (hangi|ne|which|what) (sira\S*|order)(?= )(?!.* (sinif\S*|yemek\S*))| (once|ilk( once)?) (hangi\S*)( \S+)? (gir\S*|yaz\S*|al\S*|sec\S*)(?= )| hangi (ders\S*|crn\S*) once(?= )| which( \S+){0,5} first(?= )/,
    (q, an, liste) => / (calis\S*|study\S*|final\S*|sinav\S*|exams?)(?= )/.test(q) ? null : siraCevabi(q, an, liste)],
  [/ (ayni saat\S*|cakis\S*|overlap\S*|clash\S*|same time)(?= )(?=.* (alabil\S*|alinabil\S*|alinir\S*|alsam|kaydol\S*|yazil\S*|izin\S*|allowed|take|register)(?= ))|( (can|may) i( \S+){0,3} (overlap\S*|clash\S*)(?= ))|( (alabil\S*|take|register)( \S+){0,6} (same time|overlap\S*|clash\S*)(?= ))/,
    (q, an, liste) => / (final\S*|sinav\S*|vize\S*|exams?|midterms?)(?= )/.test(q) ? null : cakisanAlinirMi(q, an, liste)],
  [/ (kac|en fazla|en cok|maks\S*)( \S+){0,2} ders( \S+)? (alabil\S*|alinabil\S*|alinir\S*|almaliyim|alinmali|alayim|alsam)(?= )| how many (courses|classes)( \S+){0,3} (take|register|allowed)(?= )/, dersSayisiCevabi],
  [/ danisman\S*( \S+){0,3} (onaylama\S*|onay verme\S*|reddet\S*|geri cevir\S*|kabul etme\S*)(?= )| advis[oe]r( \S+){0,3} (reject\S*|refus\S*|declin\S*|(hasn|didn|won) ?t|not approv\S*)(?= )/, () => ({
    bas: iki("Onay gelene kadar kaydınız tamamlanmış sayılmaz.", "Your registration isn't complete until your advisor approves it."),
    satir: [iki("Danışmanınızla görüşüp programı düzeltin; tek sayfalık özet konuşmayı kısaltır.", "Talk to your advisor and adjust the timetable; the one-page summary makes that quicker."), YONETMELIK("9")], git: pencere("Danışman özeti", "Advisor summary", () => danismanDialog())})],
  [/ ders\S*( \S+){0,2} (acilmad\S*|acilmiyor\S*|acilmamis\S*)(?= )| (course|class)( \S+){0,2} (not offered|(isn|wasn) ?t offered|not open\S*)(?= )/, () => ({
    bas: iki("Dersin kodunu yazın, önceki dönemlerde ne zaman açıldığına bakayım.", "Type the course code and I'll check when it was offered before."),
    satir: [iki("Örneğin “BLG 336E ne zaman açılır”.", "For example “when is BLG 336E offered”."), iki("Bu dönem açılmayan dersi yol haritası açıldığı döneme koyar.", "The roadmap puts a course that isn't offered this term into one when it is.")], git: gorunumeGit("roadmapSection", "Yol haritası", "Roadmap")})],
];
/** Kayda üç günden az kala Bugün'de önerilen sorular. */
const KAYIT_ORNEKLERI = [["Şubem dolarsa ne yapayım?", "What if a section fills up?"], ["CRN'leri hangi sırayla gireyim?", "Which CRN do I enter first?"], ["Kayıt saatimi kaçırırsam?", "What if I miss my slot?"]];
