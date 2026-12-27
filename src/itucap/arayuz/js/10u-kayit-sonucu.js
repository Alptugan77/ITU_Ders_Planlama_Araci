/* ★★ FAZ 311 — KAYITTAN SONRA: HANGİ DERSLERİ ALDINIZ.
   Kayıt sonrası prova (30 Ocak – 13 Şubat): 11 dersten 4'ünün CRN'si girilmiş,
   öbürleri dolmuştu. Araç bunu sormadan 11 dersin hepsini alınmış sayıyordu:
   Bugün'de gidilmeyecek dersler, finallerde girilmeyecek sınavlar. Ekle-bırak
   haftalarında ise alınamayan dersten hiç söz edilmiyordu.

   · Kayıt günleri bitince tek soru; hepsi "girildi" işaretliyse sorulmuyor.
     Cevap kaydedilen programı değiştiriyor (geri alınabilir).
   · Alınamayan dersler ekle-bırak bitene kadar Bugün'de: programa sığan açık
     şube ya da aynı havuzdan ders (`dolanCozumu`), yoksa "yer açılınca haber ver".
   · Kaydı yine öğrenci yapıyor; araç yalnız CRN'yi gösteriyor. */

/** Dönemin kayıt günleri bitti, ekle-bırakı bitmedi: ekle-bırakın {bas, son}'u; değilse null. */
function kayitSonrasi(an = SIMDI()){
  const tk = AKADEMIK_TAKVIM[DATA.term], b = gunKodu(an.tarih);
  if(!tk) return null;
  const son = KAYIT_TAKVIMI.filter(([a, , ad]) => /kaydı/.test(ad) && a < tk.bas && gunFarki(tk.bas, a) < 45).map(x => x[1]).sort().pop();
  const eb = KAYIT_TAKVIMI.find(([a, , ad]) => a >= tk.bas && a <= tk.son && /ekle-bırak/.test(ad));
  return son && eb && b > son && b <= eb[1] ? {bas: eb[0], son: eb[1]} : null;
}
/** Sorulacak dersler: kayıtlı programda "girildi" işareti olmayan varsa hepsi, yoksa []. */
function sonucSorusu(an, liste){
  const l = LIVE && kayitSonrasi(an) ? liste.filter(p => !p.onceki) : [];
  return l.some(p => !kayitKontrolAl(p.sec.crn)) ? l : [];
}

/* — alınamayan dersler (localStorage: itucap.kayitEksik = {dönem: [{course, crn}]}) — */
function eksikOku(){
  try{
    const l = JSON.parse(localStorage_get("kayitEksik") || "{}")[kayitKontrolAnahtar()];
    return Array.isArray(l) ? l.filter(x => x && x.course && x.crn) : [];
  }catch(e){ return []; }
}
const eksikYaz = l => localStorage_set("kayitEksik", JSON.stringify(l.length ? {[kayitKontrolAnahtar()]: l} : {}));

/** Alınamayan her ders için bugün yapılabilecek olan. `tur`: "" kendi şubesinde yer var,
    "sube" öbür şubesi, "havuz" aynı havuzdan ders, "yok" programa sığan açık şube yok. */
function eksikCozumu(liste){
  const alinan = liste.map(p => ({cand: p.cand, sec: p.sec, dolu: false, sabit: true}));
  const satir = eksikOku().filter(x => !liste.some(p => p.cand.course === x.course)).map(x => {
    const cand = candOf(x.course), sec = cand && (cand.sections || []).find(s => s.crn === x.crn);
    return {x, p: sec ? {cand, sec, sabit: false, dolu: kayitDolu({sec}) || mesgulCakisir(sec) || alinan.some(o => clash(o.sec, sec))} : null};
  });
  const c = dolanCozumu([...alinan, ...satir.filter(s => s.p).map(s => s.p)],
    (M().candidates || []).filter(k => !(k.prereqMissing || []).length), {engel: mesgulCakisir, kredi: DATA.maxLoad});
  return satir.map(({x, p}) => {
    const y = p && c && c.sirali.find(o => o.p === p), r = y || {tur: p && !p.dolu ? "" : "yok", cand: p && p.cand, sec: p && p.sec};
    return ["", "sube", "havuz"].includes(r.tur) ? {ders: x.course, tur: r.tur, cand: r.cand, sec: r.sec} : {ders: x.course, tur: "yok", cand: null, sec: null};
  });
}
/** Bugün'deki bölüm; alınamayan ders yoksa ya da ekle-bırak bittiyse "". */
function eksikDerslerHTML(an, liste){
  const e = LIVE && eksikOku().length ? kayitSonrasi(an) : null, l = e ? eksikCozumu(liste.filter(p => !p.onceki)) : [];
  if(!l.length) return "";
  const satir = y => {
    const ders = esc(y.ders);
    const alt = !y.sec ? "<span>Programınıza sığan açık şube yok.</span>"
      : `<b class="mono">${esc(y.sec.crn)}</b> · <span class="mono">${esc(bulusmaKisa(y.sec))}</span>${y.sec.capacity ? ` · <span>${yerSayisi(y.sec)} boş yer</span>` : ""}`;
    const dugme = y.sec ? `<button type="button" class="ghost mini" data-bg-kopya="${esc(y.sec.crn)}" aria-label="CRN ${esc(y.sec.crn)} kopyala">Kopyala</button>
        <button type="button" class="ghost mini" data-ks-aldim="${ders}" aria-label="${esc(y.cand.course)} dersini aldım">Aldım</button>`
      : watching().has(y.ders) ? `<span class="meta">Yer açılınca haber verilecek.</span>`
      : `<button type="button" class="ghost mini" data-kg-izle="${ders}" aria-label="${ders} dersini izle">Yer açılınca haber ver</button>`;
    return `<li class="bgeksik"><span><b class="mono">${ders}</b>${y.tur === "havuz" ? ` <span>yerine</span> <b class="mono">${esc(y.cand.course)}</b>` : ""}
      <span class="bgcrnalt">${alt}</span></span><span class="bgeksikdugme">${dugme}
        <button type="button" class="ghost mini" data-ks-vazgec="${ders}" aria-label="${ders} dersinden vazgeç">Vazgeçtim</button></span></li>`;
  };
  return `<section class="bgbolum" aria-labelledby="bgEksikBaslik"><h3 id="bgEksikBaslik">Alamadığınız dersler</h3>
    <p class="bgalt"><span>${gunKodu(an.tarih) < e.bas ? `Ekle-bırak ${esc(aralikYazi(e.bas, e.son))}.` : `Ekle-bırak ${esc(gunYazi(e.son))} günü bitiyor.`}</span> ${kontenjanAniYazi(an)}</p>
    <ul class="bgliste">${l.map(satir).join("")}</ul>
    <button type="button" class="ghost mini" data-derslerim>Başka bir ders aldım</button></section>`;
}

/** Kayıt günlerinden sonra, dersler başlamadan Bugün'ün ilk satırı. */
function sonucKutuHTML(soru){
  const n = soru.filter(p => kayitKontrolAl(p.sec.crn)).length;
  const b = (nitelik, ad, ana) => `<button type="button" class="ghost${ana ? " primary" : ""}" ${nitelik}>${ad}</button>`;
  return `<div class="bgsimdi"><span class="bgust"><span>Kayıt günleri bitti</span></span>
    <strong class="bgana"><span>Hangi dersleri aldınız?</span></strong>
    <span class="bgalt">${n ? `<span>${soru.length} dersten ${n} tanesi girildi.</span> ` : ""}<span>Programınız cevabınıza göre güncellenir, alamadığınız dersler için boş yer aranır.</span></span>
    <span class="bgkayitdugme">${n ? b("data-ks-ac", "Aldıklarımı işaretle", true) + b("data-ks-hepsi", "Hepsini aldım", false)
      : b("data-ks-hepsi", "Hepsini aldım", true) + b("data-ks-ac", "Alamadığım var", false)}</span></div>`;
}
function kayitSonucuDialog(){
  const l = bugunDersleri(), n = l.filter(p => kayitKontrolAl(p.sec.crn)).length;
  if(!l.length) return;
  openDialog(`<div class="eyebrow">${esc(donemYazi())}</div>
    <h2 tabindex="-1" autofocus>Hangi dersleri aldınız?</h2>
    <p class="modenote">Alamadığınız derslerin işaretini kaldırın. Programınızdan çıkarlar; ekle-bırak bitene kadar Bugün’de onlar için boş yer aranır.</p>
    <ul class="ksliste">${l.map(p => `<li><label><input type="checkbox" data-ks-crn="${esc(p.sec.crn)}"${!n || kayitKontrolAl(p.sec.crn) ? " checked" : ""}>
      <span><b class="mono">${esc(p.cand.course)}</b> <span>${esc(p.cand.name || "")}</span>
        <span class="bgcrnalt"><span class="mono">${esc(p.sec.crn)}</span> · <span class="mono">${esc(bulusmaKisa(p.sec))}</span></span></span></label></li>`).join("")}</ul>
    <div class="dlgactions drsalt"><button type="button" class="ghost" data-derslerim>Başka ders ya da şube aldım</button>
      <button type="button" class="ghost primary" id="ksKaydet"></button></div>`);
  const kutular = /** @type {HTMLInputElement[]} */ ([...document.querySelectorAll("#detailBody [data-ks-crn]")]), d = $("#ksKaydet");
  const say = () => { const k = kutular.filter(x => x.checked).length; d.textContent = k === l.length ? "Hepsini aldım" : k ? `${k} ders aldım` : "Hiçbirini alamadım"; };
  kutular.forEach(x => x.addEventListener("change", say));
  d.addEventListener("click", () => { detayKapat(); void kayitSonucuKaydet(l.filter(p => !kutular.some(x => x.checked && x.dataset.ksCrn === p.sec.crn))); });
  say();
}

/** Programı, işaretleri ve alınamayanları birlikte yazar; geri alınabilir. */
async function sonucYaz(yeni, eksik, mesaj){
  const eski = {picks: ((DATA.savedPicks && DATA.savedPicks.picks) || []).map(p => ({course: p.course, crn: p.crn})), eksik: eksikOku(), kontrol: localStorage_get("kayitKontrol") || "{}"};
  const uygula = async (l, e, isaretle) => {
    const once = {eksik: eksikOku(), kontrol: localStorage_get("kayitKontrol") || "{}", kayit: DATA.savedPicks};
    eksikYaz(e); isaretle();
    sel = l.map(p => ({...p}));
    DATA.savedPicks = {...once.kayit, picks: l}; renderBugun();                   // motor iki üç saniye sürebiliyor: ekran beklemiyor
    try{ applyState(await api(l.length ? "/api/picks" : "/api/picks/clear", l.length ? {picks: l, saatleriKoru: true} : {}), {koru: true}); return true; }
    catch(err){ eksikYaz(once.eksik); localStorage_set("kayitKontrol", once.kontrol); DATA.savedPicks = once.kayit; renderBugun(); hataBildir(null, err); return false; }
  };
  const isaretler = () => { yeni.forEach(p => kayitKontrolAyarla(p.crn, true)); eksik.forEach(x => kayitKontrolAyarla(x.crn, false)); };
  if(await uygula(yeni, eksik, isaretler)) say2(mesaj, () => { void uygula(eski.picks, eski.eksik, () => localStorage_set("kayitKontrol", eski.kontrol)); });
}
/** `alinamayan`: programdan çıkacak dersler ([] = hepsi alındı). */
function kayitSonucuKaydet(alinamayan){
  const cik = new Set(alinamayan.map(p => p.sec.crn)), kayitli = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const kalan = kayitli.filter(p => !cik.has(p.crn)).map(p => ({course: p.course, crn: p.crn}));
  const eksik = [...eksikOku().filter(x => !kayitli.some(p => p.course === x.course)), ...alinamayan.map(p => ({course: p.cand.course, crn: p.sec.crn}))];
  return sonucYaz(kalan, eksik, alinamayan.length ? `${kalan.length} ders kaldı, ${alinamayan.length} ders için boş yer aranıyor` : "Dersleriniz doğrulandı");
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target), b = t && t.closest && t.closest("[data-ks-hepsi],[data-ks-ac],[data-ks-aldim],[data-ks-vazgec]");
  if(!b) return;
  const {ksAldim: aldim, ksVazgec: vazgec} = b.dataset, l = bugunDersleri();
  if(b.dataset.ksAc !== undefined) kayitSonucuDialog();
  else if(b.dataset.ksHepsi !== undefined) void kayitSonucuKaydet([]);
  else if(vazgec){ const eski = eksikOku(); eksikYaz(eski.filter(x => x.course !== vazgec)); renderBugun(); say2(`${vazgec} listeden çıkarıldı`, () => { eksikYaz(eski); renderBugun(); }); }
  else{
    const y = eksikCozumu(l).find(x => x.ders === aldim);
    if(y && y.sec) void sonucYaz([...((DATA.savedPicks && DATA.savedPicks.picks) || []).map(p => ({course: p.course, crn: p.crn})), {course: y.cand.course, crn: y.sec.crn}],
      eksikOku().filter(x => x.course !== aldim), `${y.cand.course} programınıza eklendi`);
  }
});
