/* ★★ FAZ 301 — DÖNEM NOTLARINIZ.

   Dönemin en çok merak edilen günleri notların açıklandığı günler; araç o
   günlerde "9 dersin sonucu girilmedi" deyip transkript PDF'i istiyordu. Elle
   girmek bahar programının içindeki katlı bir listedeydi, katalog henüz güzde
   ise hiç yoktu. Ocak provasında (27.12.2026) 18 Ocak'ta Bugün'de notlara
   dair tek satır çıkmadı.

   Tek pencere: dönemin dersleri alt alta, notu seçtikçe dönem ortalaması ve
   GNO değişiyor, kaydedince ne değiştiği aynı pencerede yazıyor ve sıradaki
   adım geliyor. Notlar teker teker açıklanıyor; pencere yarım bırakılabilir.

   · Hangi dönem: önceki dönemin kaydı duruyorsa o, yoksa aktif dönem.
     Transkriptte "devam ediyor" görünen dersler de listede.
   · Önizleme tarayıcıda (`donemNotHesap`), sonuç motordan (`notFarki`). */
/** Seçilen, henüz kaydedilmeyen notlar. @type {Record<string, string>} */
let DONEM_NOT = {};
const DN_PUAN = {...NS_PUAN, VF: 0};
function notKaydi(kod){ return ((SETUP && SETUP.transcript) || []).find(t => t.course === kod); }
/** Dersin kayıtlı harf notu; yoksa, bilinmiyorsa ya da ders sürüyorsa "". */
const kayitliNot = kod => { const t = notKaydi(kod); return t && t.known && t.status !== "IN_PROGRESS" && t.grade || ""; };
function notuEksik(kod){ const t = notKaydi(kod); return !t || t.status === "IN_PROGRESS"; }

/** Notu girilecek dönem ve dersleri: {term, label, dersler}. */
function donemNotlari(tarih = SIMDI().tarih){
  const o = DATA.oncekiKayit, tk = AKADEMIK_TAKVIM[DATA.term], basladi = tk && gunKodu(tarih) >= tk.bas;
  const onceki = o && (o.picks || []).length && (!basladi || o.picks.some(p => notuEksik(p.course))) ? o : null;
  const dersler = onceki ? onceki.picks.map(p => ({course: p.course, name: p.name || "", credits: p.credits || 0, finals: p.finals || []}))
    : bugunDersleri().filter(p => p.cand.role !== "SERBEST").map(p => ({course: p.cand.course, name: p.cand.name || "", credits: p.cand.credits || 0, finals: p.sec.finals || []}));
  ((SETUP && SETUP.transcript) || []).filter(t => t.status === "IN_PROGRESS" && !dersler.some(d => d.course === t.course))
    .forEach(t => dersler.push({course: t.course, name: t.name || "", credits: t.credits || 0, finals: []}));
  return {term: String(onceki ? onceki.term : DATA.term || ""), label: onceki ? onceki.label : DATA.termLabel || "", dersler};
}
/** Notlar gelmeye başladı mı: finaller bitti ya da öğrencinin son sınavı geçti. */
function notZamani(d, an = SIMDI()){
  const tk = AKADEMIK_TAKVIM[d.term], k = gunKodu(an.tarih);
  if(!tk || !tk.final) return d.term < String(DATA.term || "");
  if(k < tk.final[0] || k > tk.final[1]) return k > tk.final[1];
  const l = d.dersler.filter(x => x.credits > 0);
  return !!l.length && l.every(x => x.finals.length && x.finals.every(f => f.date < k));
}
/** Finaller başladı ve notu girilmemiş ders var: sayfadaki "notları gir" düğmeleri. */
function notGirilebilir(an = SIMDI()){
  if(!LIVE || !SETUP) return false;
  const d = donemNotlari(an.tarih), tk = AKADEMIK_TAKVIM[d.term];
  return !!(tk && tk.final && gunKodu(an.tarih) >= tk.final[0]) && d.dersler.some(x => notuEksik(x.course));
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  if(t && t.closest && t.closest("[data-dn-ac]")) donemNotDialog();
});
/** Bugün'deki iş: zamanı geldiyse notu girilmemiş ders sayısı, yoksa 0. */
function bekleyenNot(an = SIMDI()){
  const d = donemNotlari(an.tarih);
  return LIVE && SETUP && notZamani(d, an) ? d.dersler.filter(x => notuEksik(x.course)).length : 0;
}

/** Seçilen notlarla dönem ortalaması ve GNO (`POL.gpa` ile aynı kural:
    kredisiz ve harfsiz notlar ortalamaya girmez, tekrarda son not sayılır). */
function donemNotHesap(dersler, secim){
  const g = DATA.gpa || {}, ik = (g.secondGpa || [])[0], ikKod = new Set(ik ? ik.codes : []);
  const r = {n: 0, donem: null, gno: null, eski: g.counted ? g.value : null, ikinci: null, ikinciEski: ik && ik.credits ? ik.points / ik.credits : null};
  let kr = 0, pu = 0, C = g.credits || 0, P = g.points || 0, Ci = ik ? ik.credits : 0, Pi = ik ? ik.points : 0;
  dersler.forEach(d => {
    const eski = kayitliNot(d.course), yeni = d.course in secim ? secim[d.course] : eski, k = d.credits;
    if(yeni) r.n++;
    if(!(k > 0)) return;
    if(yeni in DN_PUAN){ kr += k; pu += k * DN_PUAN[yeni]; }
    if(yeni === eski) return;
    const dk = (yeni in DN_PUAN ? k : 0) - (eski in DN_PUAN ? k : 0), dp = k * ((DN_PUAN[yeni] || 0) - (DN_PUAN[eski] || 0));
    C += dk; P += dp;
    if(ikKod.has(d.course)){ Ci += dk; Pi += dp; }
  });
  if(kr) r.donem = pu / kr;
  /* Notu bilinmeyen dersler varken GNO bilinmiyor; ilk dönemde GNO bu dönemin ortalaması. */
  if(C > 0 && (g.counted || !((SETUP && SETUP.transcript) || []).some(t => t.status !== "IN_PROGRESS"))) r.gno = yuvarla2(P / C);
  if(ik && Ci > 0) r.ikinci = yuvarla2(Pi / Ci);
  return r;
}
/** GNO'nun geçtiği ya da altına düştüğü sınırlar ve kredi sınırı. */
function donemNotEtki(r){
  const g = DATA.gpa || {}, out = [];
  const gecis = (ad, eski, yeni, min) => { if(eski === null || yeni === null) return;
    const a = yuvarla2(eski) + 1e-9 >= min, b = yeni + 1e-9 >= min;
    if(a !== b && !out.some(x => x.ad === ad)) out.push({ad, min, ok: b}); };
  (g.thresholds || []).filter(t => t.min > 0 && !kayitliBasvuru(t)).forEach(t => t.basis === "ikinci anadal"
    ? gecis(t.label, r.ikinciEski, r.ikinci, t.min) : gecis(t.label, r.eski, r.gno, t.min));
  [[1.8, "Akademik yetersizlik sınırı"], [3, "Onur"], [3.5, "Yüksek onur"]].forEach(([min, ad]) => gecis(ad, r.eski, r.gno, min));
  const sinir = DATA.unit === "kredi" && r.gno !== null ? bantSiniri(r.gno) : null, simdi = (DATA.load || {}).max || null;
  return {esik: out, yuk: sinir && simdi && r.eski !== null && r.gno !== r.eski && sinir !== simdi ? [simdi, sinir] : null};
}

const donemNotSecenek = (d, secili) => {
  const hepsi = (SETUP && SETUP.grades) || Object.keys(DN_PUAN), once = (SETUP && SETUP.passFail) || [];
  /* Kredisiz derste BL/BZ önde; ötekinde harf notları. */
  const sira = d.credits > 0 ? hepsi : [...once, ...hepsi.filter(h => !once.includes(h))];
  return `<option value="">seçin</option>${sira.map(h => `<option${h === secili ? " selected" : ""}>${esc(h)}</option>`).join("")}`;
};
function donemNotOzetHTML(d){
  const r = donemNotHesap(d.dersler, DONEM_NOT), e = donemNotEtki(r), ok = (a, b) => `<b class="mono">${a}</b> <span aria-hidden="true">→</span> <b class="mono">${b}</b>`;
  if(r.donem === null) return `<span class="meta">Notları seçtikçe ortalamanız burada hesaplanır.</span>`;
  const fark = r.gno !== null && r.eski !== null ? +(r.gno - r.eski).toFixed(2) : 0;
  return `<span class="dnsayi">${r.gno === null ? "" : `<span>GNO ${r.eski === null ? `<b class="mono">${r.gno.toFixed(2)}</b>`
      : fark ? `${ok(r.eski.toFixed(2), r.gno.toFixed(2))} <span class="nsdelta ${fark > 0 ? "arti" : "eksi"}">(${fark > 0 ? "+" : ""}${fark.toFixed(2)})</span>` : `<b class="mono">${r.gno.toFixed(2)}</b>`}</span>`}
      <span>Bu dönem <b class="mono">${r.donem.toFixed(2)}</b></span></span>
    <span class="meta">${r.n} / ${d.dersler.length} ders${r.ikinciEski !== null && r.ikinci !== null && yuvarla2(r.ikinciEski) !== r.ikinci
      ? ` · <span>${esc((DATA.gpa.secondGpa[0] || {}).label || "")}</span> ${ok(r.ikinciEski.toFixed(2), r.ikinci.toFixed(2))}` : ""}</span>
    ${e.yuk || e.esik.length ? `<span class="dnetki">${e.yuk ? `<span class="cat ${e.yuk[1] > e.yuk[0] ? "ok" : "no"}">Kredi sınırı ${e.yuk[0]} → ${e.yuk[1]}</span>` : ""}${
      e.esik.map(x => `<span class="cat ${x.ok ? "ok" : "no"}">${esc(x.ad)} ≥ ${x.min.toFixed(2)} ${x.ok ? "✓" : "✗"}</span>`).join("")}</span>` : ""}`;
}
const dnDegisen = () => Object.entries(DONEM_NOT).filter(([k, v]) => v !== kayitliNot(k));

function donemNotDialog(){
  if(!LIVE){ katalogDialog(); return; }                    // salt okunur kopya: aynı açıklama
  const d = donemNotlari();
  DONEM_NOT = {};
  if(!d.dersler.length){
    openDialog(`<h2 tabindex="-1" autofocus>Dönem notlarınız</h2>
      <p class="modenote">Önce bu dönem aldığınız dersleri girin; notları burada tek tek seçersiniz. Geçmiş dönemler için transkriptinizi yükleyebilirsiniz.</p>
      <div class="dlgactions">${derslerimDugme("ghost primary")}<button type="button" class="ghost" id="dnTranskript">Transkripti yükle</button></div>`);
    $("#dnTranskript").addEventListener("click", () => { detayKapat(); transkriptAc(); });
    return;
  }
  const kalan = d.dersler.filter(x => notuEksik(x.course)).length;
  openDialog(`<div class="eyebrow">${esc(d.label)}</div>
    <h2 tabindex="-1" autofocus>Dönem notlarınız</h2>
    <p class="modenote">${kalan ? "Açıklanan notları seçin; gelmeyenleri boş bırakıp sonra ekleyebilirsiniz." : "Bu dönemin bütün notları girilmiş. Değişen bir not varsa buradan düzeltin."}</p>
    <ul class="dnliste">${d.dersler.map((x, i) => `<li>
      <label for="dn${i}"><span><b class="mono dersad">${esc(x.course)}</b> <span class="meta dnkredi">${x.credits} kredi</span></span><span class="meta dnad">${esc(x.name)}</span></label>
      <select id="dn${i}" data-dn="${esc(x.course)}">${donemNotSecenek(x, kayitliNot(x.course))}</select></li>`).join("")}</ul>
    <button type="button" class="ghost mini dntr" id="dnTranskript">Hepsini transkriptten al (PDF ya da metin)</button>
    <p class="msg" id="dnDurum" role="status" aria-live="polite"></p>
    <div class="dlgactions drsalt dnalt"><span class="dnozet" id="dnOzet">${donemNotOzetHTML(d)}</span>
      <button type="button" class="ghost primary" id="dnKaydet">Kaydet</button></div>`);
  $("#detailBody").querySelectorAll("select[data-dn]").forEach(s => s.addEventListener("change", () => {
    const x = /** @type {HTMLSelectElement} */ (s);
    DONEM_NOT[x.dataset.dn] = x.value;
    $("#dnDurum").textContent = "";
    $("#dnOzet").innerHTML = donemNotOzetHTML(d);
  }));
  $("#dnTranskript").addEventListener("click", () => { detayKapat(); transkriptAc(); });
  $("#dnKaydet").addEventListener("click", ev => void donemNotKaydet(ev.currentTarget, d));
}
/** `kayit` boşsa dersin satırı siliniyor (seçim boşaltıldı ya da geri alındı). */
const dnGonder = l => api("/api/transcript", {replace: false,
  items: l.filter(x => x.kayit).map(x => ({course: x.course, ...x.kayit})), remove: l.filter(x => !x.kayit).map(x => x.course)});
async function donemNotKaydet(btn, d){
  const l = dnDegisen();
  if(!l.length){ $("#dnDurum").textContent = "Önce en az bir dersin notunu seçin."; /** @type {any} */ ($("#detailBody select[data-dn]")).focus(); return; }
  const eski = l.map(([course]) => { const t = notKaydi(course); return {course, kayit: t ? {grade: t.grade, inProgress: t.status === "IN_PROGRESS"} : null}; });
  const geri = dugmeMesgul(btn, "Kaydediliyor…");
  await bekleBoyansin();
  try{
    applyState(await dnGonder(l.map(([course, grade]) => ({course, kayit: grade ? {grade, inProgress: false} : null}))), {koru: true});
    donemNotSonuc(d, eski);
  }catch(err){ geri(); hataBildir(btn, err); }
}
/** Kaydedilince: ne değişti, sırada ne var. Aynı özet Program sayfasında da
    çıkıyordu (`renderNotSonrasi`); burada gösterilen orada yinelenmiyor. */
function donemNotSonuc(d, eski){
  const f = NOT_FARKI, kalan = d.dersler.filter(x => notuEksik(x.course)), yd = DATA.yeniDonem && DATA.yeniDonem.donem;
  const bahar = String(DATA.term || "") > d.term && !kayitKapandi(), yer = bahar ? "schedSection" : "roadmapSection";
  const satir = f ? notSonrasiSatirlari(f) : [];
  NOT_FARKI = null; renderNotSonrasi();
  openDialog(`<div class="eyebrow">${esc(d.label)}</div>
    <h2 tabindex="-1" autofocus>Notlarınız kaydedildi</h2>
    <ul class="nsliste">${satir.join("")}</ul>
    <p class="modenote">${kalan.length ? `<span>Notu beklenen ${kalan.length} ders:</span> <span class="mono">${kalan.map(x => esc(x.course)).join(", ")}</span>`
      : "Dönemin bütün notları tamam. Kesin ortalamanız OBS’dedir."}</p>
    <div class="dlgactions dnson">
      ${kalan.length ? `<button type="button" class="ghost primary" id="dnKalan">Kalan notları gir</button>`
        : yd ? `<button type="button" class="ghost primary" id="dnDonem">${yd.oneri}. döneme geç</button>` : ""}
      ${gorunumVar(yer) ? `<button type="button" class="ghost${kalan.length || yd ? "" : " primary"}" id="dnSonra">${bahar ? "Yeni dönemin programını kur" : "Yol haritasını aç"}</button>` : ""}
      <button type="button" class="ghost" id="dnGeri">Geri al</button></div>`);
  const bagla = (id, fn) => { const b = $(id); if(b) b.addEventListener("click", () => fn(b)); };
  bagla("#dnKalan", () => donemNotDialog());
  bagla("#dnSonra", () => { detayKapat(); gorunumAc(yer, true); });
  bagla("#dnDonem", b => void dnIs(b, () => api("/api/donem", {donem: yd.oneri}), {varsayilanKip: true}, () => {
    b.remove(); const s = $("#dnSonra"); if(s){ s.classList.add("primary"); s.focus(); }
    say2(`bulunulan dönem ${yd.oneri} olarak kaydedildi`); }));
  bagla("#dnGeri", b => void dnIs(b, () => dnGonder(eski), {koru: true}, () => { NOT_FARKI = null; renderNotSonrasi(); donemNotDialog(); say2("Notlar geri alındı"); }));
}
async function dnIs(btn, istek, secenek, sonra){
  const geri = dugmeMesgul(btn, "Kaydediliyor…");
  await bekleBoyansin();
  try{ applyState(await istek(), secenek); geri(); sonra(); }catch(err){ geri(); hataBildir(btn, err); }
}

/* — soru kutusu — */
const donemNotGit = () => pencere("Notları gir", "Enter grades", () => donemNotDialog());
/** "Notlarım açıklandı", "güz notlarını gir", "hangi notlarım eksik". */
function donemNotuCevabi(q, an){
  /* "Notlar açıklandı mı": araç OBS'yi görmüyor; bilinen son giriş günü. */
  if(/ (m[iu]|did|have|are)(?= )/.test(q) && !/ (kac|hangi|which|how many)(?= )/.test(q) || / tarih\S*(?= )/.test(q)){
    const c = notIlaniCevabi(q, an);
    return {...c, satir: [iki("Notlar OBS'de açıklanır; araç OBS'ye bağlı değildir.", "Grades come out on OBS; this tool isn't connected to it."), ...c.satir.slice(0, 1)], git: LIVE && donemNotlari(an.tarih).dersler.length ? donemNotGit() : c.git};
  }
  const d = donemNotlari(an.tarih), eksik = d.dersler.filter(x => notuEksik(x.course)), ad = donemAdi(d.term);
  const donemSozu = / (guz|bahar|donem|yariyil|final|fall|spring|term|semester)\S*(?= )| (acikla\S*|cikti\S*|geldi\S*|belli\S*|eksik\S*|girilme\S*|out|released|missing|announced)(?= )/.test(q);
  const tk = AKADEMIK_TAKVIM[d.term], finalde = tk && tk.final && gunKodu(an.tarih) >= tk.final[0];
  if(!LIVE || !d.dersler.length || !(donemSozu || finalde) || !eksik.length && !donemSozu) return transkriptGirCevabi();
  return {bas: eksik.length ? iki(`${ad} döneminden ${eksik.length} dersin notu girilmemiş.`, `${adet(eksik.length, "course")} from the ${ad.toLowerCase()} term ${eksik.length === 1 ? "has" : "have"} no grade yet.`)
      : iki(`${ad} döneminin bütün notları girilmiş.`, `All your ${ad.toLowerCase()} grades are in.`),
    satir: [eksik.length ? eksik.map(x => x.course).join(", ") : "", eksik.length ? iki("Açıklananları tek pencerede seçin; GNO'nuz hemen hesaplanır.", "Pick the ones that are out in one window; your GPA updates as you go.") : ""], git: donemNotGit()};
}
/** "BLG 223E notum kaç". */
function dersNotuCevabi(d){
  const not = kayitliNot(d.kod);
  return {bas: not ? iki(`${d.kod} notunuz ${not}.`, `Your ${d.kod} grade is ${not}.`) : iki(`${d.kod} için kayıtlı bir notunuz yok.`, `There's no saved grade for ${d.kod}.`),
    satir: not ? [] : [iki("Not açıklanınca buradan girebilirsiniz.", "You can add it here once it's out.")],
    git: LIVE && !not ? donemNotGit() : gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}
/** "Dönem ortalamam kaç": girilen notların ortalaması; GNO ayrı. */
function donemOrtalamaCevabi(q, an){
  const d = donemNotlari(an.tarih);
  if(/ (bahar|spring)\S*(?= )/.test(q) !== /20$/.test(d.term) && / (bahar|guz|spring|fall)\S*(?= )/.test(q)) return null;      // başka dönem soruluyor
  const r = donemNotHesap(d.dersler, {}), ad = donemAdi(d.term);
  if(!d.dersler.length || r.donem === null && !notZamani(d, an) && !r.eski) return null;
  const gno = r.eski === null ? "" : iki(`GNO'nuz ${sayi2(r.eski)}.`, `Your GPA is ${sayi2(r.eski)}.`);
  return {bas: r.donem === null ? iki(`${ad} döneminin notları henüz girilmedi.`, `Your ${ad.toLowerCase()} grades aren't in yet.`)
      : iki(`${ad} dönem ortalamanız ${sayi2(r.donem)}.`, `Your ${ad.toLowerCase()} term average is ${sayi2(r.donem)}.`),
    satir: [r.donem !== null && r.n < d.dersler.length ? iki(`${d.dersler.length} dersten ${r.n} tanesinin notuyla.`, `From ${r.n} of ${d.dersler.length} grades.`) : "", gno,
      iki("Tahminidir; kesin değer OBS'de.", "This is an estimate; OBS has the official one.")],
    git: r.n < d.dersler.length && LIVE ? donemNotGit() : gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}
