/* ★★ FAZ 255 — KAYIT GÜNÜ BUGÜN'DE. 26 Ocak 13:50'de, kayda on dakika kala
   site haftalık programla açılıyor, üstünde iki ekran boyu not formu
   duruyordu; Bugün "Bugün dersiniz yok" ve "gelecek dönemin derslerini
   belirleyin" diyordu — program kaydedilmişken. CRN listesi, yedek şubeler ve
   kayıt denetimi vardı (`crnDialog`) ama üç dokunuş ötedeydi.

   · Kayda üç gün kala Bugün'ün ilk satırı kaydın kendisi: ne zaman, kaç ders,
     kaçı dolu. Altında girilecek CRN'ler, kopyala ve "girdim" işaretiyle;
     işaret kayıt günü listesiyle ortak (`kayitKontrolAl`).
   · Kendi saatiniz geçince sıradaki pencere "herkese açık" gün.
   · Hepsi işaretlenince ekran kendiliğinden ilk ders gününe dönüyor. */
const KAYIT_KUTU_GUN = 3;

/** Sıradaki kayıt penceresi (sınıfınızın saati ya da herkese açık gün).
    Dönem başladıysa ya da üç günden uzaksa null. `ara` (Faz 302): iki dönemin
    arasında gün sınırı yok ve katalogun eski dönemde kalması engel değil. */
function kayitPenceresi(an, ara = false){
  if(!ara && (takvimDurumu(an.tarih) || {}).tur !== "once") return null;
  const bugun = gunKodu(an.tarih), sinif = (kayitSinifi(an) || {}).no;          // Faz 258
  for(const [iso, son, ad] of KAYIT_TAKVIMI){
    if(son < bugun || !/kaydı/.test(ad)) continue;
    const saat = sinif ? kayitSaati(ad, sinif) : "";
    if(sinif && !saat && /\d\. sınıf/.test(ad)) continue;              // başka sınıfların günü
    const dk = [...saat.matchAll(/(\d{1,2}):(\d{2})/g)].map(m => +m[1] * 60 + +m[2]);
    const [bas, bit] = [dk[0] || 0, dk[1] || 1440];
    if(son === bugun && an.dk >= bit) continue;
    const gun = gunFarki(iso, bugun);
    if(!ara && gun > KAYIT_KUTU_GUN) return null;
    return {iso, son, ad, saat, gun, kalan: gun === 0 ? bas - an.dk : null,
            acik: gun < 0 || (gun === 0 && an.dk >= bas)};
  }
  return null;
}
const kayitDolu = p => !!p.sec.capacity && !yerSayisi(p.sec);
/** Bugün'de gösterilecek kayıt: pencere var ve girilmemiş ders kalmış (ya da program yok). */
function kayitGundemi(an, liste){
  const k = kayitPenceresi(an);
  return k && !(liste.length && liste.every(p => kayitKontrolAl(p.sec.crn))) ? k : null;
}

/** Kayda ne kadar var: "10 dk sonra", "yarın", "Şu an açık". */
function kayitUst(k){
  return k.acik ? "Şu an açık" : k.gun === 0 ? `${sureYazi(k.kalan)} sonra` : k.gun === 1 ? "yarın" : `${k.gun} gün sonra`;
}
/** `haber`: program yerine yazılacak cümle ve düğme (katalog henüz eski dönemde, Faz 302). */
function kayitKutuHTML(k, liste, haber = null){
  const dolu = liste.filter(kayitDolu).length, girilen = liste.filter(p => kayitKontrolAl(p.sec.crn)).length;
  const kredi = +liste.reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
  const zaman = [k.gun > 0 || !k.saat ? `<span>${esc(k.iso === k.son ? tarihYazi(tarihG(k.iso)) : aralikYazi(k.iso, k.son))}</span>` : "",
    k.saat ? `<span class="mono">${esc(k.saat)}</span>` : ""].filter(Boolean).join(" · ");
  const ozet = [`<span>${liste.length} ders, ${kredi} kredi</span>`, dolu ? `<b class="over">${dolu} şube dolu</b>` : "",
    girilen ? `<span>${girilen} tanesi girildi</span>` : ""].filter(Boolean).join(" · ");
  return `<div class="bgsimdi bgkayit"><span class="bgust"><span>${esc(kayitUst(k))}</span></span>
    <strong class="bgana">${/herkese/.test(k.ad) ? "<span>Herkese açık kayıt</span>" : "<span>Ders kaydınız</span>"}</strong>
    <span class="bgalt">${zaman}${haber ? "" : liste.length ? ` · ${ozet}` : ` · <span>Kaydedilmiş programınız yok.</span>`}</span>${
      haber ? `<span class="bgalt">${haber.metin}</span>` : liste.length ? kontenjanAniHTML() : ""}
    <span class="bgkayitdugme">${haber ? haber.dugme : liste.length
      ? `<button type="button" class="ghost primary" data-bg-crn>Kayıt günü listesi</button>`
      : `<button type="button" class="ghost primary" data-bg-git="schedSection">Programı kur</button>`}${
      liste.length && siteMi() && DATA.liveSeatsSource ? `<button type="button" class="ghost" data-bg-kontenjan>Kontenjanı yenile</button>` : ""}</span></div>`;
}
/* ★★ FAZ 302 — İKİ DÖNEMİN ARASI. Ocak provasında (27.12.2026) güz boyunca
   aracı kullanan öğrenciye 18–31 Ocak'ta "Programınızı kaydedin … Derslerimi
   gir" deniyordu, sanki ilk kez gelmiş gibi; kayda sekiz gün kaldığı yalnız
   listenin ortasındaydı. Yazın ise ekranda "Dönem sona erdi"den başka bir şey
   yoktu.

   Arada tek soru var: sırada ne var, ona hazır mıyım? İlk satır sıradaki kayıt
   (kaç gün kaldı, saati, program hazır mı); kayıt bitince yeni dönemin dersleri;
   takvimde kayıt yoksa sıradaki resmî tarih. */
/** Önceki dönem bitti, yenisi başlamadı: {geldi, term}; değilse null.
    `geldi`: katalog yeni döneme geçti, şubeler belli. */
function donemArasi(an = SIMDI()){
  const aktif = String(DATA.term || ""), k = gunKodu(an.tarih), tur = (takvimDurumu(an.tarih) || {}).tur;
  if(tur === "once" && surenDonem(an.tarih) === aktif) return {geldi: true, term: aktif};
  if(tur !== "sonra") return null;
  const x = ASIL_DONEMLER.find(([t]) => t > aktif);
  return x && k >= x[1].bas ? null : {geldi: false, term: x ? x[0] : ""};
}
/** Aracı daha önce de kullanmış öğrenci: önceki dönemin programı kayıtlı. */
const donenOgrenci = () => !!(DATA.oncekiKayit && (DATA.oncekiKayit.picks || []).length);
/** Ara boyunca ilk satırda gösterilen kayıt; hepsi girildiyse ya da kayıt geçtiyse null. */
function araKaydi(an, liste){
  const a = donemArasi(an), l = a && a.geldi ? liste : [];
  return a && !(l.length && l.every(p => kayitKontrolAl(p.sec.crn))) ? kayitPenceresi(an, true) : null;
}
const ARA_ADI = t => ({10: "Güz", 20: "Bahar"})[String(t).slice(4)] || "Yeni dönemin";
/** Ara'nın ilk satırı; söyleyecek özel bir şey yoksa "" (`bugunBasHTML` yazar). */
function araKutuHTML(an, liste){
  const a = donemArasi(an);
  if(!a || !(donenOgrenci() || liste.length || ((SETUP && SETUP.transcript) || []).length)) return "";
  const k = araKaydi(an, liste), bugun = gunKodu(an.tarih);
  const harita = `<button type="button" class="ghost primary" data-bg-git="roadmapSection">Gelecek dönemi planla</button>`;
  if(k){
    if(a.geldi) return kayitKutuHTML(k, liste);
    const ilan = KAYIT_TAKVIMI.find(([g, , ad]) => /programı ilan/.test(ad) && g > bugun && g <= k.iso);
    return kayitKutuHTML(k, [], {dugme: harita, metin: ilan ? `<span>${ARA_ADI(a.term)} ders programı ${esc(gunYazi(ilan[0]))} günü ilan ediliyor.</span>`
      : `<span>${ARA_ADI(a.term)} ders programı araca henüz gelmedi.</span> ${disLink("obsProgram")}`});
  }
  const kutu = (ust, ana, alt, dugme) => `<div class="bgsimdi">${ust ? `<span class="bgust"><span>${ust}</span></span>` : ""}
    <strong class="bgana"><span>${ana}</span></strong>${alt ? `<span class="bgalt"><span>${alt}</span></span>` : ""}<span class="bgkayitdugme">${dugme}</span></div>`;
  if(a.geldi) return liste.length ? "" : kutu(esc((takvimDurumu(an.tarih) || {}).metin || ""), `${ARA_ADI(a.term)} derslerinizi girin`,
    "Kaydolduğunuz dersleri girince günleriniz, sınavlarınız ve devamsızlıklarınız burada görünür.",
    `${derslerimDugme()}<button type="button" class="ghost" data-bg-git="schedSection">Haftalık programa git</button>`);
  const y = bugunYaklasan(an, []).find(x => x.tur === "kayit");
  return y ? kutu(esc(y.iso < bugun ? `${gunYazi(y.son)} gününe kadar` : kacGun(y.iso, bugun)), esc(y.ad), y.iso < bugun ? "" : esc(aralikYazi(y.iso, y.son)), harita)
    : kutu("", "Dönem sona erdi", "Yeni dönemin tarihleri ilan edilince burada görünür.", harita);
}

/** Girilecek CRN'ler: az yer kalan önce (kayıt günü listesiyle aynı sıra). */
function kayitListeHTML(liste){
  if(!liste.length) return "";
  return dolanKutuHTML(liste) + `<section class="bgbolum" aria-labelledby="bgCrnBaslik"><h3 id="bgCrnBaslik">Girilecek CRN'ler</h3>
    <ul class="bgliste">${keplerYedekZinciri(liste, null).oncelikSirasi.map(p => {
      const crn = esc(p.sec.crn), kod = esc(p.cand.course), ok = kayitKontrolAl(p.sec.crn), dolu = kayitDolu(p);
      return `<li class="bgcrn${ok ? " tamam" : ""}"><label><input type="checkbox" data-bg-girildi="${crn}"${ok ? " checked" : ""}
          aria-label="${kod} kayıt oldu"><span><b class="mono">${crn}</b>
          <span class="bgcrnalt"><span class="mono">${kod}</span>${dolu ? ` · <b class="over">dolu</b>`
            : p.sec.capacity ? ` · <span>${yerSayisi(p.sec)} boş yer</span>` : ""}</span></span></label>
        ${dolu ? `<button type="button" class="ghost mini" data-bg-crn aria-label="${kod} dolu, yedeklere bak">Yedeklere bak</button>` : ""}
        <button type="button" class="ghost mini" data-bg-kopya="${crn}" aria-label="CRN ${crn} kopyala">Kopyala</button></li>`;
    }).join("")}</ul></section>`;
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target), b = t && t.closest && t.closest("#bugunBody button");
  if(!b) return;
  if(b.dataset.bgCrn !== undefined) crnDialog();
  else if(b.dataset.bgKontenjan !== undefined) void canliKontenjanAl(b);
  else if(b.dataset.bgKopya){ kopyalaMetin(b.dataset.bgKopya, b); say2(`CRN ${b.dataset.bgKopya} kopyalandı`); }
});
document.addEventListener("change", ev => {
  const t = /** @type {any} */ (ev.target), crn = t && t.dataset && t.dataset.bgGirildi;
  if(!crn) return;
  kayitKontrolAyarla(crn, t.checked);
  renderBugun();
  const ayni = /** @type {HTMLElement|null} */ (document.querySelector(`#bugunBody [data-bg-girildi="${CSS.escape(crn)}"]`));
  if(ayni) ayni.focus();
  else{ const bas = $("#bugunSection h2"); if(bas){ bas.tabIndex = -1; bas.focus(); } say2("Bütün dersler girildi olarak işaretlendi"); }
});

/** Notu açıklanan dönemin yapılacakları: Bugün'de kart değil, iş satırı. */
function donemIsleri(an = SIMDI()){
  const yd = DATA.yeniDonem, out = [], n = bekleyenNot(an);
  if(!LIVE) return out;
  if(n) out.push({metin: `${n} dersin notu girilmedi`, dugme: "Notları gir", ac: () => donemNotDialog()});       // Faz 301
  if(yd && yd.donem && !notlarBekleniyorMu(yd)) out.push({metin: `Kayıtlı yarıyılınız hâlâ ${yd.donem.simdi}. dönem`, dugme: `${yd.donem.oneri}. döneme geç`,
    ac: async () => { applyState(await api("/api/donem", {donem: yd.donem.oneri}), {varsayilanKip: true});
      say2(`bulunulan dönem ${yd.donem.oneri} olarak kaydedildi`); }});
  return out;
}

/* — arama kutusu — */
const kayitListesiAc = () => pencere("Kayıt günü listesi", "Registration checklist", () => crnDialog());
const yerYazisi = s => !s.capacity ? iki("kontenjan ilan edilmemiş", "seats not announced") : yerSayisi(s) ? iki(`${yerSayisi(s)} boş yer`, `${adet(yerSayisi(s), "free seat")}`) : iki("dolu", "full");
/** Dersin yerine geçebilecekler: programa sığan öbür şubeler ve aynı havuzdan dersler. */
function yerineGecenler(p, liste){
  const obur = liste.filter(x => x.cand.course !== p.cand.course);
  const sube = (p.cand.sections || []).filter(s => s.crn !== p.sec.crn && (!s.capacity || yerSayisi(s)) && !obur.some(x => clash(x.sec, s)))
    .map(s => `${p.cand.course} ${s.crn} (${yerYazisi(s)})`);
  const havuz = (keplerYedekZinciri(liste, null).havuzYedek.get(p.cand.course) || []).map(h => `${h.course} ${h.sec.crn} (${yerYazisi(h.sec)})`);
  return [...sube.slice(0, 3), ...havuz];
}
function kontenjanCevabi(q, an, liste){
  if(!liste.length) return KAYDET_CEVABI();
  const dolu = liste.filter(kayitDolu);
  if(/ (dolarsa|dolu\S*|doldu\S*|full|fills?)(?= )/.test(q)){
    const l = (dolu.length ? dolu : liste).map(p => { const y = yerineGecenler(p, liste);
      return `${p.cand.course}: ${y.length ? y.join(", ") : iki("programınıza sığan yedek yok", "no backup fits your timetable")}`; });
    return {bas: dolu.length ? iki(`Programınızda ${dolu.length} şube dolu. Yerine geçebilecekler:`, `${adet(dolu.length, "section")} in your timetable ${dolu.length === 1 ? "is" : "are"} full. You could switch to:`)
        : iki("Şu an dolu şubeniz yok. Dolarsa yerine geçebilecekler:", "None of your sections is full now. If one fills up, you could switch to:"), satir: l, git: kayitListesiAc()};
  }
  return {bas: dolu.length ? iki(`Programınızdaki ${liste.length} dersten ${dolu.length} tanesinin şubesi dolu.`, `${dolu.length} of your ${adet(liste.length, "course")} ${dolu.length === 1 ? "is" : "are"} full.`)
      : iki("Programınızdaki şubelerin hiçbiri dolu değil.", "None of the sections in your timetable is full."),
    satir: [...liste.map(p => `${p.cand.course} ${p.sec.crn}: ${yerYazisi(p.sec)}`), dilde(veriYasiMetni())], git: kayitListesiAc()};
}
/** "BLG 311E yerine ne alabilirim": yalnız programdaki ders için. */
function yerineCevabi(d, liste){
  const p = liste.find(x => x.cand.course === d.kod);
  if(!p) return null;
  const y = yerineGecenler(p, liste);
  return {kod: d.kod, bas: y.length ? iki(`${d.kod} yerine geçebilecekler:`, `Instead of ${d.kod} you could take:`)
      : iki(`${d.kod} yerine programınıza sığan bir şube ya da aynı havuzdan ders yok.`, `No other section or course from the same pool fits in place of ${d.kod}.`), satir: y, git: kayitListesiAc()};
}
function kayitNasilCevabi(){ return {
  bas: iki("Kaydı siz, Kepler'deki “Ders Kayıt İşlemleri” ekranına CRN girerek yaparsınız.", "You register yourself, by entering CRNs on the course registration screen in Kepler."),
  satir: [iki("Bu araç sizin adınıza kayıt yapmaz; CRN'leri, yedekleri ve denetimi hazırlar.", "This tool doesn't register for you. It prepares your CRNs, backups and checks."), ISTEK_KURALI(), REHBER()], git: kayitListesiAc()}; }

/* — ekle-bırak ve dersten çekilme haftaları — */
/** Süren dönemin ekle-bırak ve çekilme pencereleri: [bas, son, ad]. Takvimde yoksa []. */
function birakmaPencereleri(an){
  const b = gunKodu(an.tarih), tk = AKADEMIK_TAKVIM[surenDonem(an.tarih)];
  return !tk || b < tk.bas || b > tk.son ? []
    : KAYIT_TAKVIMI.filter(([a, , ad]) => a >= tk.bas && a <= tk.son && /ekle-bırak|çekilme/.test(ad));
}
/** "Bugün bırakabilir miyim": süren ya da sıradaki pencere, tek cümle. Bilinmiyorsa "". */
function birakmaSuresi(an){
  const b = gunKodu(an.tarih), hepsi = birakmaPencereleri(an), x = hepsi.find(([, son]) => son >= b);
  if(!hepsi.length) return "";
  if(!x) return iki("Bu dönemin ekle-bırak ve dersten çekilme tarihleri geçti.", "This term's add/drop and withdrawal dates have passed.");
  const ad = /çekilme/.test(x[2]) ? iki("Dersten çekilme", "Course withdrawal") : iki("Ekle-bırak", "Add/drop");
  return x[0] > b ? `${ad}: ${sozcukle(aralikYazi(x[0], x[1]))}.`
    : x[1] === b ? iki(`${ad} için bugün son gün.`, `Today is the last day for ${ad.toLowerCase()}.`)
    : iki(`${ad} ${gunluk(x[1])} günü bitiyor.`, `${ad} ends on ${gunluk(x[1])}.`);
}
/** "ekle bırak ne zaman bitiyor", "ders ekleyebilir miyim". */
function ekleBirakCevabi(q, an){
  const b = gunKodu(an.tarih), eb = birakmaPencereleri(an).find(x => /ekle-bırak/.test(x[2]));
  if(!eb) return kayitCevabi(" ekle birak ", an);
  const git = gorunumeGit("candSection", "Alınabilecek dersler", "Available courses"), surer = b <= eb[1];
  return {bas: surer ? birakmaSuresi(an) : iki("Bu dönemin ekle-bırak süresi bitti.", "This term's add/drop period is over."),
    satir: [`${iki("Ekle-bırak", "Add/drop")}: ${sozcukle(aralikYazi(eb[0], eb[1]))}`, surer ? "" : birakmaSuresi(an),
      surer ? iki("2026 güzünde bırakma 10:00–13:00, ekleme 14:00–17:00 arasındaydı.", "In fall 2026, dropping was open 10:00–13:00 and adding 14:00–17:00.") : ""], git: surer ? git : null};
}
/** "kaç hafta kaldı". */
function kalanHaftaCevabi(q, an){
  const b = gunKodu(an.tarih), tk = AKADEMIK_TAKVIM[surenDonem(an.tarih)];
  if(!tk || b < tk.bas || b > tk.son) return null;
  const n = Math.max(1, Math.ceil(gunFarki(tk.son, b) / 7));
  return {bas: iki(`Derslerin bitmesine ${n} hafta kaldı.`, `${adet(n, "week")} of classes left.`),
    satir: [`${dilde(bugunEvreYazi(an))}.`], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
}
/** Ekle-bırak bugün ya da yarın bitiyorsa yapılacak iş. */
function ekleBirakIsi(an){
  const x = birakmaPencereleri(an).find(y => /ekle-bırak/.test(y[2])), n = x ? gunFarki(x[1], gunKodu(an.tarih)) : -1;
  return n === 0 || n === 1 ? [{acil: true, metin: `Ekle-bırak ${n ? "yarın" : "bugün"} bitiyor`, dugme: "Programa bak",
    ac: () => gorunumAc("schedSection", true)}] : [];
}
