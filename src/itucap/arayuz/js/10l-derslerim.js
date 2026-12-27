/* ★★ FAZ 283 — BU DÖNEM ALDIĞINIZ DERSLER.

   Bugün, finaller, devam takibi ve soruların çoğu KAYITLI programa bakıyor.
   Zaten derse giden bir öğrencinin onu girmesinin tek yolu, programın altında
   "Diğer işlemler" menüsündeki CRN kutusuydu; CRN'leri bilmek ve ardından
   ayrıca "Programı kaydet"e basmak gerekiyordu. Burada ders kodu, adı ya da
   CRN yazılıyor (OBS'den kopyalanan liste de olur), şube seçiliyor, tek
   düğmeyle kaydediliyor. Kayıtlı programı düzeltmek de aynı pencere.
   ⚠️ Yalnız görüntüleme: araç Kepler'e ya da OBS'ye bir şey göndermiyor. */
/** @type {{course:string, name:string, credits:number, crn:string, sube:any[], ac:boolean}[]} */
let DERSLERIM = [];
let _derslerimIstek = 0, _derslerimZaman = 0;

/** Aktif dönemin ekle-bırakının son günü, geçtiyse (Faz 293); geçmediyse ya da
    takvimde yoksa "". O günden sonra bu döneme ders eklenemiyor. */
function kayitKapandi(an = SIMDI()){
  const b = an.tarih ? gunKodu(an.tarih) : "", tk = AKADEMIK_TAKVIM[DATA.term];
  if(!tk || !b || b < tk.bas) return "";
  const eb = KAYIT_TAKVIMI.find(([a, , ad]) => a >= tk.bas && a <= tk.son && /ekle-bırak/.test(ad));
  return eb && b > eb[1] ? eb[1] : "";
}
/** Süren dönemin ekle-bırakı bitti, finalleri bitmedi: artık önerinin değil,
    alınan derslerin zamanı. Takvim bilinmiyorsa false. */
function donemKaydiBitti(an = SIMDI()){
  return !!kayitKapandi(an) && gunKodu(an.tarih) <= AKADEMIK_TAKVIM[DATA.term].final[1];
}
/** Faz 293 — ders listelerinde: bu liste kapanmış dönemin; sıradaki iş gelecek dönem.
    Aday derslerde sayının satırında duruyor: ayrı kutu telefonda listeyi aşağı itiyordu. */
function renderKayitKapandi(){
  const son = kayitKapandi();
  ["#candCount", "#blockTitle"].forEach(s => {
    const bas = $(s);
    if(!bas) return;
    let el = /** @type {HTMLElement|null} */ (bas.parentElement.querySelector(":scope > .kapandinot"));
    if(!el){ el = document.createElement("div"); el.className = "kapandinot"; bas.after(el); }
    el.hidden = !son;
    el.innerHTML = son ? `<span>Ders ekleme ${esc(gunYazi(son))} günü bitti.</span>
      ${DATA.roadmap && !DATA.roadmap.noTranscript ? `<button type="button" data-kapandi>Gelecek dönem</button>` : ""}` : "";
  });
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  if(t && t.closest && t.closest("[data-kapandi]")) gorunumAc("roadmapSection", true);
});

/* ★★ FAZ 285 — ÖNERİ, ÖĞRENCİNİN PROGRAMI GİBİ DURMASIN. Dönem ortasında ilk
   kez gelen kişi hiç almadığı derslerin "Geldim" düğmesini, "Sıradaki" satırını
   ve finallerini görüyordu. */
/** Kayıt bitti, dersler sürüyor, ama öğrencinin aldığı dersler girilmemiş. */
function dersleriBilinmiyor(an = SIMDI()){ return LIVE && donemKaydiBitti(an) && devamDersleri().kaynak !== "kayitli"; }
/** Üstelik ızgarada aracın KENDİ önerisi var (düzenlenmiş ya da bağlantıyla
    gelmiş program öğrencinin olabilir). */
function oneriDuruyor(an = SIMDI()){ return dersleriBilinmiyor(an) && (izgaraKaynagi() || {tur: ""}).tur === "oneri"; }
function derslerimDugme(sinif = "ghost primary"){ return `<button type="button" class="${sinif}" data-derslerim>Derslerimi gir</button>`; }
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  if(t && t.closest && t.closest("[data-derslerim]")) derslerimDialog();
});
/** Haftalık programın üstündeki satır. "Program hazır, sonraki adımlar"ın
    yerine geçiyor; kapatılınca o dönem ikisi de gelmiyor. */
function derslerimNotu(el){
  if(!dersleriBilinmiyor()) return false;
  el.hidden = localStorage_get("derslerimKapali") === DATA.term;
  el.innerHTML = `<b>Bu program aracın önerisidir.</b>
    <span class="derslerimnot">Aldığınız dersleri girerseniz Bugün, finaller ve devam takibi size göre çalışır.</span>
    <div class="sonrakiliste">${derslerimDugme()}
      <button type="button" class="kapat kapatx" data-kapat="1" aria-label="Kapat" title="Kapat"><span aria-hidden="true">×</span></button></div>`;
  el.querySelector("[data-kapat]").addEventListener("click", () => { localStorage_set("derslerimKapali", DATA.term); renderSonraki(); });
  return true;
}

/** Yapıştırılan metindeki CRN'ler ve ders kodları (OBS tablosu, düz liste). */
function dersMetniCoz(metin){
  const s = String(metin || "").toLocaleUpperCase("tr").replace(/İ/g, "I");
  return {crn: [...new Set(s.match(/(?<![\dA-Z])\d{5}(?!\d)/g) || [])],
    kod: [...new Set([...s.matchAll(/(?<![A-ZÇĞÖŞÜ])([A-Z]{2,4})[ \t]?(\d{3,4}[A-Z]{0,2})(?![A-Z0-9])/g)].map(m => `${m[1]} ${m[2]}`))]};
}
const derslerimSaat = x => (x.meetings || []).length
  ? x.meetings.map(m => `${DAYS[m.day - 1] || "?"} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ")
  : saatsizYazi(subeNesnesi(x), "kisa");
/** Dersin şubeleri, gün ve saat sırasıyla (FIZ 101EL'in yüzden çok şubesi var). */
const derslerimSubeler = async kod => {
  const ilk = x => ((x.meetings || [])[0] || {day: 9, start: 0});
  return (((await api("/api/ders", {course: kod})).crn || {}).found || [])
    .sort((a, b) => ilk(a).day - ilk(b).day || ilk(a).start - ilk(b).start || a.crn.localeCompare(b.crn));
};

/** Ekler ya da listedeki dersin şubesini değiştirir. Bir şey değiştiyse true. */
function derslerimEkle(sube, crn){
  const x = sube[0], once = DERSLERIM.find(d => d.course === x.course);
  if(once){
    if(!crn || once.crn === crn) return false;
    if(!once.sube.some(s => s.crn === crn)) once.sube.push(...sube);
    once.crn = crn; once.ac = false;
    return true;
  }
  const tek = crn || (sube.length === 1 ? x.crn : "");
  DERSLERIM.push({course: x.course, name: x.name || "", credits: x.credits || 0, crn: tek, sube, ac: !tek});
  return true;
}
/** CRN ve kod listesini ekler; bulunamayanları döndürür (sessizce atılmıyor). */
async function derslerimMetinEkle(metin){
  const {crn, kod} = dersMetniCoz(metin), yok = [], once = DERSLERIM.length;
  let degisen = 0;
  if(crn.length){
    const r = (await api("/api/crn", {crns: crn})).crn || {};
    (r.found || []).forEach(x => { if(derslerimEkle([x], x.crn)) degisen++; });
    yok.push(...(r.missing || []));
  }
  degisen -= DERSLERIM.length - once;
  const bulundu = crn.length > yok.length;
  for(const k of kod.slice(0, 20)){
    if(DERSLERIM.some(d => d.course === k || d.course === k + "E")) continue;
    let sube = await derslerimSubeler(k);
    if(!sube.length && !/E$/.test(k)) sube = await derslerimSubeler(k + "E");      // "MAT 103" → "MAT 103E"
    if(sube.length) derslerimEkle(sube, "");
    else if(!bulundu) yok.push(k);              // CRN'li listede "MED 203" bir derslik olabilir
  }
  return {n: DERSLERIM.length - once, degisen, yok};
}

const derslerimKim = s => `<span class="meta">${s.instructor ? `<span class="hoca" data-cevirme>${esc(s.instructor)}</span> · ` : ""}<span class="mono">CRN ${esc(s.crn)}</span></span>`;
function derslerimSatir(d, i){
  const secili = d.sube.find(s => s.crn === d.crn);
  return `<li class="drs">
    <div class="drsust"><span><b class="mono dersad">${esc(d.course)}</b> <span class="meta">${esc(d.name)}</span></span>
      <button type="button" class="ghost mini" data-drs-sil="${i}" aria-label="${esc(d.course)} dersini çıkar">Çıkar</button></div>
    ${d.ac || !secili ? `<fieldset class="drssube"><legend>${d.sube.length > 8 ? `Şubenizi seçin (${d.sube.length} şube; CRN’sini yukarıya yazmak daha hızlı)` : "Şubenizi seçin"}</legend>${d.sube.map(s => `
      <label><input type="radio" name="drs${i}" value="${esc(s.crn)}" data-drs-sube="${i}"${s.crn === d.crn ? " checked" : ""}>
        <span><span class="mono">${esc(derslerimSaat(s))}</span>${derslerimKim(s)}</span></label>`).join("")}</fieldset>`
    : `<div class="drsust"><span class="drssecili"><span class="mono">${esc(derslerimSaat(secili))}</span>${derslerimKim(secili)}</span>
      <button type="button" class="ghost mini" data-drs-ac="${i}" aria-label="${esc(d.course)}: şubeyi değiştir">Şubeyi değiştir</button></div>`}</li>`;
}
/** Seçilen şubelerden saati üst üste binen ilk ikili; yoksa null. */
function derslerimCakisma(){
  const s = DERSLERIM.map(d => ({d, x: d.sube.find(y => y.crn === d.crn)})).filter(y => y.x);
  for(let i = 0; i < s.length; i++) for(let j = i + 1; j < s.length; j++)
    if(clash(s[i].x, s[j].x)) return [s[i].d.course, s[j].d.course];
  return null;
}
function derslerimCiz(){
  if(!$("#drsListe")) return;
  $("#drsListe").innerHTML = DERSLERIM.length ? `<ul class="drsliste">${DERSLERIM.map(derslerimSatir).join("")}</ul>` : "";
  /* Bulunduğu yarıyılın dersleri önde, alttan kalanlar ardından. */
  const kip = MODES.find(m => m.key === "term") || MODES[0] || {}, uzak = c => Math.abs((c.termNo || 9) - (DATA.donem || 1));
  const plan = (kip.candidates || []).filter(c => c.required && c.sections.length && !DERSLERIM.some(d => d.course === c.course))
    .sort((a, b) => uzak(a) - uzak(b)).slice(0, 8);
  $("#drsPlan").innerHTML = plan.length ? `<h3 id="drsPlanBaslik">Planınızda bu dönem olanlar</h3>
    <div class="drscip" role="group" aria-labelledby="drsPlanBaslik">${plan.map(c =>
      `<button type="button" class="ghost mini" data-drs-kod="${esc(c.course)}" title="${esc(c.name)}">+ <span class="mono dersad">${esc(c.course)}</span></button>`).join("")}</div>` : "";
  const kredi = +DERSLERIM.reduce((a, d) => a + d.credits, 0).toFixed(1), c = derslerimCakisma();
  $("#drsOzet").innerHTML = DERSLERIM.length ? `<span>${DERSLERIM.length} ders, ${kredi} kredi</span>${
    c ? ` <span class="bad">${esc(c[0])} ile ${esc(c[1])} saatleri çakışıyor</span>` : ""}` : "";
  $("#drsKaydet").disabled = !DERSLERIM.length;
}
function derslerimDurum(metin, kotu){
  const e = $("#drsDurum");
  if(e){ e.textContent = metin; e.classList.toggle("bad", !!kotu); }
}
/** Arama kutusunu ve sonuç listesini boşaltır, listeyi yeniden çizer. */
function derslerimSifirla(){
  ++_derslerimIstek;
  if($("#drsAra")){ $("#drsAra").value = ""; $("#drsSonuc").innerHTML = ""; }
  derslerimCiz();
}

function derslerimDialog(){
  if(!LIVE){ katalogDialog(); return; }                    // salt okunur kopya: aynı açıklama
  DERSLERIM = [];
  openDialog(`<div class="eyebrow">${esc(donemYazi())}</div>
    <h2 tabindex="-1" autofocus>Bu dönem aldığınız dersler</h2>
    <p class="modenote">Kayıtlı olduğunuz dersleri ekleyin; Bugün, finaller ve devam takibi bu listeye göre çalışır. Kepler’e ya da OBS’ye bir şey gönderilmez.</p>
    <label class="field"><span>Ders kodu, adı ya da CRN</span>
      <input type="search" id="drsAra" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search"
        placeholder="örn. MAT 103E" aria-describedby="drsIpucu"></label>
    <p class="modenote" id="drsIpucu">OBS’den kopyaladığınız listeyi de buraya yapıştırabilirsiniz.</p>
    <p class="msg" id="drsDurum" role="status" aria-live="polite"></p>
    <div id="drsSonuc"></div><div id="drsListe"></div><div id="drsPlan"></div>
    <div class="dlgactions drsalt"><span class="msg" id="drsOzet"></span>
      <button type="button" class="ghost primary" id="drsKaydet" disabled>Kaydet</button></div>`);
  derslerimCiz();
  const kayitli = ((DATA.savedPicks && DATA.savedPicks.picks) || []).map(p => p.crn);
  if(kayitli.length) void api("/api/crn", {crns: kayitli}).then(r => {
    ((r.crn || {}).found || []).forEach(x => derslerimEkle([x], x.crn));
    derslerimCiz();
  }).catch(e => derslerimDurum(e.message, true));

  const ara = $("#drsAra");
  ara.addEventListener("input", derslerimYazildi);
  /* Tek satırlık kutu satır sonlarını SİLİYOR ("12486⏎13524" → "1248613524"):
     liste yapıştırılınca metin panodan okunuyor. */
  ara.addEventListener("paste", ev => {
    const m = ev.clipboardData ? ev.clipboardData.getData("text") : "", c = dersMetniCoz(m);
    if(c.crn.length + c.kod.length < 2) return;
    ev.preventDefault();
    void derslerimToplu(m);
  });
  ara.addEventListener("keydown", ev => {
    if(ev.key !== "Enter") return;
    ev.preventDefault();
    const c = dersMetniCoz(ara.value), ilk = /** @type {any} */ ($("#drsSonuc").querySelector("[data-drs-kod]"));
    if(c.crn.length + c.kod.length > 1 || c.crn.length || (c.kod.length && !ilk)) void derslerimToplu(ara.value);
    else if(ilk) ilk.click();
  });
  $("#detailBody").addEventListener("click", derslerimTikla);      // aynı işlev iki kez bağlanmaz
  $("#detailBody").addEventListener("change", derslerimSec);
  $("#drsKaydet").addEventListener("click", ev => void derslerimKaydet(ev.currentTarget));
}
function derslerimYazildi(){
  clearTimeout(_derslerimZaman);
  ++_derslerimIstek;
  derslerimDurum("");
  const q = $("#drsAra").value.trim(), sonuc = $("#drsSonuc");
  if(/^\d{5}(\D+\d{5})*$/.test(q)){ sonuc.innerHTML = ""; _derslerimZaman = setTimeout(() => void derslerimToplu(q), 350); return; }
  if(q.length < 2 || /^[\d\s,;]+$/.test(q)){ sonuc.innerHTML = ""; return; }
  _derslerimZaman = setTimeout(() => {
    const istek = ++_derslerimIstek;
    void api("/api/katalog", {q}).then(r => {
      if(istek !== _derslerimIstek || !$("#drsSonuc")) return;         // geciken eski cevap yenisini ezmesin
      const l = ((r.katalog || {}).items || []).slice(0, 8);
      $("#drsSonuc").innerHTML = l.length ? `<div class="optlist">${l.map(it => `<button type="button" class="opt" data-drs-kod="${esc(it.course)}">
        <span><b class="mono dersad">${esc(it.course)}</b> <span class="meta">${esc(it.name)}</span></span></button>`).join("")}</div>`
        : `<div class="empty">Bu dönem açılan dersler arasında bulunamadı.</div>`;
    }).catch(e => derslerimDurum(e.message, true));
  }, 220);
}
async function derslerimToplu(metin){
  derslerimDurum("Dersler aranıyor…");
  try{
    const r = await derslerimMetinEkle(metin);
    derslerimSifirla();
    const cumle = [r.n ? `${r.n} ders eklendi.` : "", r.degisen ? `${r.degisen} dersin şubesi değişti.` : "",
      r.yok.length ? `Bu dönem açılanlar arasında yok: ${r.yok.join(", ")}` : ""].filter(Boolean);
    derslerimDurum(cumle.join(" ") || "Bu dersler zaten listede.", !!r.yok.length);
  }catch(e){ derslerimDurum(e.message, true); }
}
async function derslerimTikla(ev){
  const b = ev.target.closest && ev.target.closest("[data-drs-kod],[data-drs-sil],[data-drs-ac]");
  if(!b || !$("#drsListe")) return;
  try{
    if(b.dataset.drsKod){
      const kod = b.dataset.drsKod, sube = await derslerimSubeler(kod);
      const yeni = sube.length && derslerimEkle(sube, "");
      derslerimSifirla();
      const i = DERSLERIM.findIndex(d => d.course === kod), sec = i >= 0 && !DERSLERIM[i].crn;
      derslerimDurum(!sube.length ? `${kod} bu dönem açılmamış.` : sec ? `${kod} eklendi, şubenizi seçin.` : yeni ? `${kod} eklendi.` : `${kod} zaten listede.`, !sube.length);
      derslerimOdak(sec ? `[data-drs-sube="${i}"]` : "");
    }else if(b.dataset.drsSil !== undefined){
      const [d] = DERSLERIM.splice(+b.dataset.drsSil, 1);
      derslerimCiz();
      derslerimDurum(`${d.course} çıkarıldı.`);
      derslerimOdak("");
    }else{
      const i = +b.dataset.drsAc, d = DERSLERIM[i], sube = await derslerimSubeler(d.course);
      if(sube.length) d.sube = sube.some(s => s.crn === d.crn) ? sube : [...d.sube, ...sube];
      d.ac = true;
      derslerimCiz();
      derslerimOdak(`[data-drs-sube="${i}"]:checked`);
    }
  }catch(e){ derslerimDurum(e.message, true); }
}
/** Yeniden çizimden sonra klavye odağı kaybolmasın; telefonda klavye açılmasın. */
function derslerimOdak(secici){
  const e = /** @type {any} */ (secici ? $("#drsListe").querySelector(secici) : matchMedia("(pointer:fine)").matches ? $("#drsAra") : $("#detailBody h2"));
  if(e) e.focus({preventScroll: !secici});
}
function derslerimSec(ev){
  const i = ev.target.dataset ? ev.target.dataset.drsSube : undefined;
  if(i === undefined || !$("#drsListe")) return;
  DERSLERIM[+i].crn = ev.target.value;
  /* Ok tuşlarıyla gezerken liste kapanmasın: yalnız özet yenileniyor. */
  const c = derslerimCakisma(), d = DERSLERIM[+i];
  derslerimDurum(c ? `${c[0]} ile ${c[1]} saatleri çakışıyor.` : `${d.course}: CRN ${d.crn} seçildi.`, !!c);
}
async function derslerimKaydet(btn){
  const eksik = DERSLERIM.findIndex(d => !d.crn);
  if(eksik >= 0){
    derslerimDurum(`${DERSLERIM[eksik].course} için şubenizi seçin.`, true);
    derslerimOdak(`[data-drs-sube="${eksik}"]`);
    return;
  }
  const geri = dugmeMesgul(btn, "Kaydediliyor…");
  await bekleBoyansin();
  try{
    const secilen = DERSLERIM.map(d => d.sube.find(s => s.crn === d.crn));
    injectSections(secilen);
    sel = secilen.map(x => ({course: x.course, crn: x.crn}));
    applyState(await api("/api/picks", {picks: sel}), {koru: true});
    detayKapat();
    if(kayitSonrasi()) secilen.forEach(x => kayitKontrolAyarla(x.crn, true));      // Faz 311: aldıklarını kendisi yazdı
    eksikYaz(eksikOku().filter(x => !secilen.some(y => y.course === x.course)));
    say2(`${secilen.length} ders kaydedildi`);
    gorunumAc(gorunumVar("bugunSection") ? "bugunSection" : "schedSection", true);
  }catch(err){ geri(); derslerimDurum(err.message, true); }
}
