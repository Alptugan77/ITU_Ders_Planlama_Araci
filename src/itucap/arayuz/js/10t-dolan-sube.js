/* ★★ FAZ 309 — DOLAN ŞUBENİN YERİNE NE GELİR.
   Kayıt provası: üç şube dolunca liste yalnız "dolu" diyordu. Yedekler tek tek
   bakılıyordu; BLG 312E'nin yer olan şubesi, kendisi de dolu olan BBF 201E ile
   çakıştığı için "yedek yok" sayılıyordu. Aynı havuzdan ders öneren kısım hiç
   çalışmamış (alanın adı `slotIds`, kod `slots` okuyordu) ve listeden yapılan
   değişiklik kaydedilmiyordu: sayfa yeniden açılınca eski CRN'ler geliyordu.

   Artık dolanların hepsi birlikte çözülüyor: en az değişiklikle, girdikleriniz
   yerinde kalarak. Sıra: dersin öbür şubesi, gerekiyorsa bir başka dersin
   şubesi, aynı havuzdan ders; hiçbiri yoksa beklenecek ders söyleniyor. */
const COZUM_ADIM = 30000;

/** Saf. `dersler`: [{cand, sec, dolu, sabit}] · `adaylar`: seçilmemiş dersler ·
    `s.engel(sec)`: meşgul saate giren şube · `s.kredi`: kredi sınırı.
    Döner: {degisim, bekleyen, sel, sirali}; dolu şube yoksa null. */
function dolanCozumu(dersler, adaylar, s){
  if(!dersler.some(p => p.dolu && !p.sabit)) return null;
  const saat = x => (x.meetings || []).map(m => `${m.day} ${m.start} ${m.end}`).sort().join();
  const acik = (c, haric) => {                       // aynı saatlerden en çok yeri olan
    const m = new Map();
    (c.sections || []).forEach(x => { const k = saat(x);
      if(x.crn !== haric && yerSayisi(x) && !s.engel(x) && yerSayisi(x) > yerSayisi(m.get(k))) m.set(k, x); });
    return [...m.values()];
  };
  const az = x => yerSayisi(x) <= 3 ? .4 : 0;
  const ortak = (a, b) => yuvalariOf(a).some(y => yuvalariOf(b).includes(y));
  const havuz = adaylar.filter(c => c.pool && !dersler.some(p => p.cand.course === c.course));
  const secenek = dersler.map(p => {
    const simdi = {p, tur: "", cand: p.cand, sec: p.sec, bedel: 0};
    if(p.sabit) return [simdi];
    const l = [simdi, ...acik(p.cand, p.sec.crn).map(x => ({p, tur: "sube", cand: p.cand, sec: x,
      bedel: (p.dolu ? 1 : 4) + (saat(x) === saat(p.sec) ? 0 : .5) + az(x)}))];
    if(p.dolu){
      simdi.tur = "bekle"; simdi.bedel = p.cand.pool ? 100 : 130;
      if(p.cand.pool) havuz.filter(c => ortak(c, p.cand)).forEach((c, i) => acik(c, "").forEach(x =>
        l.push({p, tur: "havuz", cand: c, sec: x, bedel: 8 + i / 10 + az(x)})));
      l.push({p, tur: "cikar", cand: null, sec: null, bedel: simdi.bedel + 1});      // yalnız başkasına yer açıyorsa kazanır
    }
    return l.sort((a, b) => a.bedel - b.bedel);
  }).sort((a, b) => (b[0].bedel - a[0].bedel) || (a.length - b.length));
  const alt = secenek.map((_, i) => secenek.slice(i).reduce((t, l) => t + l[0].bedel, 0)).concat(0);
  const kredi = l => l.reduce((t, c) => t + (c.credits || 0), 0), kodlar = new Set(dersler.map(p => p.cand.course));
  const sinir = Math.max(s.kredi || 0, kredi(dersler.map(p => p.cand))) + 1e-9, yuvali = !!yuvaAta(dersler.map(p => p.cand));
  const olur = yol => {
    const c = yol.filter(x => x.cand).map(x => x.cand), son = new Set(c.map(x => x.course));
    return son.size === c.length && kredi(c) <= sinir && (!yuvali || !!yuvaAta(c))
      && c.every(x => (x.coreqRequires || []).every(r => son.has(r) || (kodlar.has(x.course) && !kodlar.has(r))));
  };
  let en = null, enBedel = Infinity, adim = 0;
  (function ara(i, yol, bedel){
    if(bedel + alt[i] >= enBedel || ++adim > COZUM_ADIM) return;
    if(i === secenek.length){ if(olur(yol)){ en = yol; enBedel = bedel; } return; }
    for(const o of secenek[i]){
      const ayni = x => x.sec === x.p.sec;
      if(o.sec && yol.some(x => x.sec && !(ayni(x) && ayni(o)) && clash(x.sec, o.sec))) continue;
      ara(i + 1, [...yol, o], bedel + o.bedel);
    }
  })(0, [], 0);
  if(!en) return {sirali: [], degisim: [], bekleyen: dersler.filter(p => p.dolu && !p.sabit).map(p => p.cand.course), sel: dersler.map(p => ({course: p.cand.course, crn: p.sec.crn}))};
  const sirali = dersler.map(p => en.find(x => x.p === p)), degisen = sirali.filter(x => x.tur && x.tur !== "bekle");
  return {sirali, degisim: [...degisen.filter(x => x.sec), ...degisen.filter(x => !x.sec)], bekleyen: sirali.filter(x => x.tur === "bekle").map(x => x.cand.course),
    sel: sirali.filter(x => x.cand).map(x => ({course: x.cand.course, crn: x.sec.crn}))};
}
const programCozumu = liste => dolanCozumu(liste.map(p => ({cand: p.cand, sec: p.sec, dolu: kayitDolu(p), sabit: kayitKontrolAl(p.sec.crn)})),
  (M().candidates || []).filter(c => !(c.prereqMissing || []).length), {engel: mesgulCakisir, kredi: DATA.maxLoad});

const bulusmaKisa = s => s.meetings && s.meetings.length ? s.meetings.map(m => `${DAYS[m.day - 1]} ${hhmm(m.start)}`).join(", ") : saatsizYazi(s, "kisa");
/** Dolan şubeler için öneri kutusu; dolu şube yoksa "". */
function dolanKutuHTML(liste){
  const c = programCozumu(liste);
  if(!c) return "";
  const n = liste.filter(p => kayitDolu(p) && !kayitKontrolAl(p.sec.crn)).length;
  const satir = x => {
    const kod = `<b class="mono">${esc(x.p.cand.course)}</b>`, yeni = x.sec ? `<b class="mono">${esc(x.sec.crn)}</b>` : "";
    const ne = x.tur === "cikar" ? `${kod} <span>programdan çıkar</span>`
      : x.tur === "havuz" ? `${kod} <span>yerine</span> <b class="mono">${esc(x.cand.course)}</b> ${yeni}`
      : `${kod} <span class="mono">${esc(x.p.sec.crn)}</span> → ${yeni}`;
    return `<li><span>${ne}</span><span class="meta">${x.sec
      ? `<span class="mono">${esc(bulusmaKisa(x.sec))}</span> · <span>${yerSayisi(x.sec)} boş yer</span>${x.p.dolu ? "" : ` · <span>öbür derse yer açar</span>`}`
      : "<span>açık şubesi yok, yeri başka derse gerekiyor</span>"}</span></li>`;
  };
  return `<div class="kgcozum" data-kg-cozum><strong><span>${n === 1 ? "Dolan şube için öneri" : `Dolan ${n} şube için öneri`}</span></strong>
    ${c.degisim.length ? `<ul>${c.degisim.map(satir).join("")}</ul>` : ""}${c.bekleyen.map(k => `<div class="kgbekle"><span><b class="mono">${esc(k)}</b>
      <span>için programınıza sığan açık şube yok.</span></span>${watching().has(k) ? `<span class="meta">Yer açılınca haber verilecek.</span>`
        : `<button type="button" class="ghost mini" data-kg-izle="${esc(k)}" aria-label="${esc(k)} dersini izle">Yer açılınca haber ver</button>`}</div>`).join("")}
    ${c.degisim.length ? `<button type="button" class="ghost primary" data-kg-cozumuygula>Programı böyle değiştir</button>` : ""}</div>`;
}
/** Dersin öbür şubeleri: çakışmayan ve yeri olan önce (Faz 25/B2: "10493 dolarsa 10495'e geç"). */
function yedekSubeler(p){
  return (p.cand.sections || []).filter(s => s.crn !== p.sec.crn)
    .map(s => ({s, carpisan: conflictsWith(s, p.cand.course), mesgul: mesgulCakisir(s)}))
    .sort((a, b) => (a.carpisan.length + (a.mesgul ? 1 : 0)) - (b.carpisan.length + (b.mesgul ? 1 : 0)) || yerSayisi(b.s) - yerSayisi(a.s));
}
/** Kayıt günü listesinin bir satırı; yedekleri kapalı, kendi altında. */
function kayitSatiriHTML(p, yedek, havuz){
  const crn = esc(p.sec.crn), ders = esc(p.cand.course), ok = kayitKontrolAl(p.sec.crn), dolu = kayitDolu(p);
  const yer = s => !s.capacity ? "" : ` · <span class="${yerSayisi(s) ? "" : "over"}">${yerSayisi(s) ? `${yerSayisi(s)} boş yer` : "dolu"}</span>`;
  const acik = yedek.filter(o => yerSayisi(o.s) && !o.mesgul && !o.carpisan.some(x => kayitKontrolAl(x.sec.crn)));
  const uygun = acik.filter(o => !o.carpisan.length).slice(0, 4), cakisan = acik.filter(o => o.carpisan.length).slice(0, 5 - uygun.length);
  const satir = (metin, gec, dugme) => `<div class="kgyedeksatir"><span>${metin}</span><button type="button" class="ghost mini" ${gec}>${dugme}</button></div>`;
  const l = [...[...uygun, ...cakisan].map(o => satir(`<b class="mono">${esc(o.s.crn)}</b> · <span class="mono">${esc(bulusmaKisa(o.s))}</span>${yer(o.s)}${
      o.s.instructor ? ` · <span>${esc(o.s.instructor)}</span>` : ""}${o.carpisan.length ? ` · <span>çıkarılır: ${esc(o.carpisan.map(x => x.cand.course).join(", "))}</span>` : ""}`,
      `data-kg-gec="${ders}" data-crn="${esc(o.s.crn)}" data-cikan="${esc(o.carpisan.map(x => x.cand.course).join(","))}"`, "Buna geç")),
    ...havuz.map(h => satir(`<b class="mono">${esc(h.course)}</b> <b class="mono">${esc(h.sec.crn)}</b> · <span class="mono">${esc(bulusmaKisa(h.sec))}</span>${yer(h.sec)} · <span>aynı havuzdan</span>`,
      `data-kg-gec="${ders}" data-yeni="${esc(h.course)}" data-crn="${esc(h.sec.crn)}"`, "Buna geç"))];
  const kalan = yedek.length - uygun.length - cakisan.length, doluSay = yedek.filter(o => kayitDolu({sec: o.s})).length;
  return `<div class="kgsatir${ok ? " tamam" : ""}" data-kg-crn="${crn}"><div class="kgust">
      <label class="kgsol"><input type="checkbox" data-kg-onay="${crn}"${ok ? " checked" : ""} aria-label="${ders} kayıt oldu">
        <span><b class="mono kgcrn">${crn}</b> <b class="mono">${ders}</b>${rolEtiketi(p.cand.role)}
          <span class="kgalt"><span class="mono">${esc(bulusmaKisa(p.sec))}</span>${yer(p.sec)}</span></span></label>
      <span class="kgdugme">${l.length ? `<button type="button" class="ghost mini" data-kg-yedekac="${ders}" aria-expanded="false" aria-label="${ders} yedekleri (${l.length})">Yedek (${l.length})</button>` : ""}
        <button type="button" class="ghost mini" data-kg-kopyala="${crn}" aria-label="CRN ${crn} kopyala">Kopyala</button></span></div>
    ${dolu || !p.sec.velocity ? "" : subeHizRozet(p.sec)}${dolmaGecmisiHTML(p.cand.course, p.sec.crn)}
    ${l.length ? `<div class="kgyedek" data-kg-yedekkutu="${ders}" hidden>${l.join("")}${kalan > 0
      ? `<span class="meta">${kalan} şube daha var${doluSay ? ` (${doluSay} tanesi dolu)` : ""}.</span>` : ""}</div>` : ""}</div>`;
}
/** Kayıt günü yapılan değişiklik hemen ekrana, arkasından kayda geçer; geri alınabilir. */
async function kayitProgramiYaz(yeni, mesaj){
  const eski = sel.map(x => ({...x}));
  const yaz = async (l, m, geri) => {
    sel = l; render();
    if(kayitListesiAcik()) kayitListesiTazele();
    if(LIVE) try{ applyState(await api("/api/picks", {picks: l}), {koru: true}); }catch(err){ hataBildir(null, err); return; }
    if(kayitListesiAcik()) kayitListesiTazele();
    say2(m, geri);
  };
  geriKaydet("kayıt günü değişikliği");
  await yaz(yeni, mesaj, () => { void yaz(eski, "Değişiklik geri alındı"); });
}
async function kayitIzle(ders){
  const liste = kayitListesiAcik();
  try{ applyState(await api("/api/watch", {course: ders}), {koru: true}); }catch(err){ hataBildir(null, err); return; }
  if(liste){ kayitListesiTazele(); say2(`${ders} izleniyor`); }
  else if(siteMi()) izlemeSonrasi(ders, true);
  else say2(`${ders} izleniyor`);
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target), b = t && t.closest && t.closest("[data-kg-cozumuygula],[data-kg-izle]");
  if(!b) return;
  if(b.dataset.kgIzle){ void kayitIzle(b.dataset.kgIzle); return; }
  const c = programCozumu(kayitListesiAcik() ? picks() : bugunDersleri());
  if(c && c.degisim.length) void kayitProgramiYaz(c.sel, "Program değişti ve kaydedildi");
});

