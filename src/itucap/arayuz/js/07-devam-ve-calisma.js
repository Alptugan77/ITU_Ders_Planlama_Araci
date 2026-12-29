/* ★★ FAZ 170 — DEVAM TAKİBİ.
   Kullanıcı 03.12.2026: "can you also add a section for manually keeping
   course attendance and what their percentages are".

   * Dersler: KAYDEDİLEN program (öğrencinin gerçekten kaydolduğu şey);
     kaydedilmemişse haftalık programdaki dersler, bunu söyleyerek.
   * Oturumlar AKADEMİK TAKVİMDEN (Faz 143): dönem başı → sonu, tatiller
     düşülüyor, şubenin her haftalık toplantısı bir oturum. Takvimi
     bilinmeyen dönemde sayaç kipi: 14 hafta × haftalık toplantı.
   * Her oturum: işaretsiz → geldim → gelmedim → yapılmadı → işaretsiz.
     İşaretsiz geçmiş oturum oranı ETKİLEMEZ (tahmin yok) ama sayılıp
     söyleniyor. "Yapılmadı" toplamdan düşüyor.
   * Sınır: İTÜ lisans yönetmeliği — derslere %70, laboratuvar/atölye gibi
     uygulamalı derslere %80 (kodu …L ile bitenler varsayılan %80). Öğretim
     üyesi farklı koşul ilan edebildiği için ders başına değiştirilebilir.
   * Hak = ⌊toplam × (1 − sınır)⌋; gelmedim > hak ise devam koşulu artık
     sağlanamaz → VF riski. Renk tek işaret değil; sözcük de yazıyor.
   * Kayıt yalnız tarayıcıda: `itucap.devam` = {dönem: {ders: {esik, d:
     {"YYYY-AA-GG#i": "g"|"y"|"i"}, g, y}}}. Ders anahtarı KOD (şube
     değişse de kayıt kalsın). */
const DEVAM_HAFTA = 14;                 // takvim yoksa İTÜ yarıyılı
const DEVAM_SIRA = ["", "g", "y", "i"];
const DEVAM_AD = {"": "işaretlenmedi", g: "geldim", y: "gelmedim", i: "yapılmadı"};
let DEVAM_KAYIT = (() => {
  try{ const o = JSON.parse(localStorage_get("devam") || "{}"); return o && typeof o === "object" ? o : {}; }
  catch(e){ return {}; }
})();
function devamKaydet(){ localStorage_set("devam", JSON.stringify(DEVAM_KAYIT)); }
function devamDersKaydi(ders, yaz){
  const t = DATA.term || "donemsiz";
  const donem = DEVAM_KAYIT[t] || (yaz ? (DEVAM_KAYIT[t] = {}) : {});
  const k = donem[ders] || (yaz ? (donem[ders] = {d: {}}) : {d: {}});
  if(!k.d) k.d = {};
  return k;
}
const devamLab = kod => /\d{3}[A-Z]?L$/.test(String(kod).replace(/\s+/g, ""));
const devamIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${
  String(d.getDate()).padStart(2, "0")}`;
function devamBugunIso(){ return devamIso(new Date()); }
/** Dersin dönemdeki oturumları (takvim yoksa null). */
function devamOturumlari(sec){
  const tk = AKADEMIK_TAKVIM[DATA.term];
  if(!tk || !(sec.meetings || []).length) return null;
  const out = [], son = tarihG(tk.son);
  for(let d = tarihG(tk.bas); d <= son; d.setDate(d.getDate() + 1)){
    const iso = devamIso(d);
    if((tk.tatil || []).some(([a, b]) => iso >= a && iso <= b)) continue;
    const gun = (d.getDay() + 6) % 7 + 1;          // 1 = Pazartesi
    sec.meetings.forEach((m, i) => { if(m.day === gun) out.push({k: `${iso}#${i}`, iso, m}); });
  }
  return out;
}
function devamDersleri(){
  const kayitli = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  if(kayitli.length){
    const liste = kayitli.map(p => findSection(p.course, p.crn)).filter(Boolean)
      .map(h => ({cand: h.cand, sec: h.sec}));
    if(liste.length) return {kaynak: "kayitli", liste};
  }
  return {kaynak: "program", liste: picks().filter(p => !p.sec.busy)};
}
function devamHesap(p){
  const ders = p.cand.course, kayit = devamDersKaydi(ders, false);
  const esik = kayit.esik || (devamLab(ders) ? 80 : 70);
  const ot = devamOturumlari(p.sec);
  const bugun = devamBugunIso();
  let g = 0, y = 0, iptal = 0, bos = 0, toplam, gecmis = 0;
  if(ot){
    ot.forEach(o => {
      const s = kayit.d[o.k] || "";
      if(s === "i"){ iptal++; return; }
      if(o.iso > bugun) return;
      gecmis++;
      if(s === "g") g++; else if(s === "y") y++; else bos++;
    });
    toplam = ot.length - iptal;
  }else{
    g = kayit.g || 0; y = kayit.y || 0;
    toplam = DEVAM_HAFTA * Math.max(1, (p.sec.meetings || []).length);
  }
  const hak = Math.floor(toplam * (100 - esik) / 100 + 1e-9);
  const kalan = hak - y;
  const oran = g + y ? Math.round(100 * g / (g + y)) : null;
  const durum = kalan < 0 ? "asti" : kalan <= 1 && hak > 0 ? "sinir" : "iyi";
  return {ders, esik, ot, g, y, iptal, bos, toplam, gecmis, hak, kalan, oran, durum};
}
/* ★ Faz 292 — ders tek satır; tarihleri ve sınırı satıra basınca açılıyor.
   Eskiden sekiz dersin bütün tarihleri (109 düğme) açıktı: telefonda beş ekran. */
const DEVAM_ACIK = new Map();            // ders kodu → açık mı (seçilmediyse yalnız sayaç kipinde açık)
const DEVAM_DURUM = {iyi: "yolunda", sinir: "sınırda", asti: "sınır aşıldı"};
function devamOturumEtiket(o){
  const d = tarihG(o.iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`;
}
function devamOturumAria(o, s){
  const d = tarihG(o.iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_TAM[(d.getDay() + 6) % 7]} ${
    hhmm(o.m.start)}: ${DEVAM_AD[s]}`;
}
function devamKart(p){
  const h = devamHesap(p), kayit = devamDersKaydi(h.ders, false);
  const bugun = devamBugunIso();
  const esikSec = [50, 60, 70, 75, 80, 85, 90, 100].map(v =>
    `<option value="${v}"${v === h.esik ? " selected" : ""}>%${v}${
      v === 70 ? " · teorik" : v === 80 ? " · uygulama" : ""}</option>`).join("");
  const isaretli = h.g + h.y > 0, kullanilan = Math.min(h.y, h.hak);
  const olcek = h.hak ? Math.min(100, Math.round(100 * h.y / h.hak)) : (h.y ? 100 : 0);
  const coklu = (p.sec.meetings || []).length > 1 &&
    new Set(p.sec.meetings.map(m => m.day)).size < p.sec.meetings.length;
  const oran = h.oran === null ? "—" : DIL === "en" ? h.oran + "%" : "%" + h.oran;
  const acik = DEVAM_ACIK.has(h.ders) ? DEVAM_ACIK.get(h.ders) : !h.ot;
  return `<details class="devamkart ${h.durum}" data-ders="${esc(h.ders)}"${acik ? " open" : ""}>
    <summary>
      <span class="devamust"><b class="mono">${esc(h.ders)}</b> <span class="devamad">${esc(p.cand.name || "")}</span></span>
      <span class="devamkalan">${h.kalan < 0 ? `<b class="mono">${-h.kalan}</b> <span>fazla — VF riski</span>`
        : `<b class="mono">${h.kalan}</b> <span>hak kaldı</span>`}</span>
      <span class="devamolcek" aria-hidden="true"><i style="width:${olcek}%"></i></span>
      <span class="devamkisa">${[isaretli && h.durum !== "iyi" ? `<span class="devamdurum">${DEVAM_DURUM[h.durum]}</span>` : "",
        isaretli ? `<span><b class="mono">${h.y}</b> <span>gelmedi</span></span>` : "<span>henüz işaret yok</span>",
        h.bos && isaretli ? `<span><b class="mono">${h.bos}</b> <span>işaretlenmedi</span></span>` : ""].filter(Boolean).join('<span aria-hidden="true">·</span>')}</span>
    </summary>
    <div class="devamorta">
      <b class="mono devamoran">${oran}</b>
      <span class="devamdurum${isaretli ? "" : " bos"}">${isaretli ? DEVAM_DURUM[h.durum] : "henüz işaret yok"}</span>
      <label class="devamesik"><span>Sınır</span>
        <select data-devam-esik="${esc(h.ders)}" aria-label="${esc(h.ders)} devam sınırı">${esikSec}</select></label>
    </div>
    <div class="devamsay"><span><b class="mono">${h.g}</b> <span>geldi</span></span>
      <span aria-hidden="true">·</span><span><b class="mono">${h.y}</b> <span>gelmedi</span></span>${
      h.bos ? `<span aria-hidden="true">·</span><span><b class="mono">${h.bos}</b> <span>işaretlenmedi</span></span>` : ""}${
      h.iptal ? `<span aria-hidden="true">·</span><span><b class="mono">${h.iptal}</b> <span>yapılmadı</span></span>` : ""}
    </div>
    <div class="devamhak"><span>Kullanılan devamsızlık hakkı</span>
      <span><b class="mono">${kullanilan}</b> / <b class="mono">${h.hak}</b></span>
      <span aria-hidden="true">·</span>${h.kalan < 0
        ? `<span class="fazla"><b class="mono">${-h.kalan}</b> <span>fazla — VF riski</span></span>`
        : `<span><b class="mono">${h.kalan}</b> <span>hak kaldı</span></span>`}
      <span aria-hidden="true">·</span><span><b class="mono">${h.toplam}</b> <span>ders</span></span>
    </div>
    ${h.ot ? `${DEVAM_LEJANT}<ol class="devamot" aria-label="${esc(h.ders)} oturumları">${h.ot.map(o => {
      const s = kayit.d[o.k] || "", gelecek = o.iso > bugun && s !== "i";
      return `<li><button type="button" class="${s}" data-devam-ot="${o.k}"
        ${gelecek ? "disabled" : ""} aria-label="${esc(devamOturumAria(o, s))}"
        title="${esc(devamOturumAria(o, s))}">${esc(devamOturumEtiket(o))}${
          coklu ? `<br>${hhmm(o.m.start)}` : ""}</button></li>`;
    }).join("")}</ol>
    ${h.bos ? `<div class="devamaltrac"><button type="button" class="ghost mini"
      data-devam-hepsi="${esc(h.ders)}">İşaretsizleri “geldim” say</button></div>` : ""}`
    : `<div class="devamsayac">
        <span class="adim"><span>Geldi</span>
          <button type="button" class="ghost mini" data-devam-say="g-" aria-label="geldi bir azalt">−</button>
          <b class="mono">${h.g}</b>
          <button type="button" class="ghost mini" data-devam-say="g+" aria-label="geldi bir artır">+</button></span>
        <span class="adim"><span>Gelmedi</span>
          <button type="button" class="ghost mini" data-devam-say="y-" aria-label="gelmedi bir azalt">−</button>
          <b class="mono">${h.y}</b>
          <button type="button" class="ghost mini" data-devam-say="y+" aria-label="gelmedi bir artır">+</button></span>
      </div>`}
  </details>`;
}
const DEVAM_LEJANT = `<div class="devamlejant"><span>Tarihe dokununca sırayla:</span>
      <span><i class="ornek g" aria-hidden="true"></i><span>geldim</span></span>
      <span><i class="ornek y" aria-hidden="true"></i><span>gelmedim</span></span>
      <span><i class="ornek i" aria-hidden="true"></i><span>yapılmadı</span></span>
      <span><i class="ornek" aria-hidden="true"></i><span>işaretlenmedi</span></span></div>`;
/** Bir oturumun Geldim / Gelmedim / Yapılmadı satırı. */
function devamSatirHTML({p, o}, ne){
  const ders = p.cand.course, s = devamDersKaydi(ders, false).d[o.k] || "";
  const dugme = (v, ad) => `<button type="button" class="ghost mini" aria-pressed="${s === v}"
      data-devam-bugun="${v}" data-ders="${esc(ders)}" data-ot="${o.k}">${ad}</button>`;
  return `<div class="devamsatir"><span class="ne"><b class="mono">${esc(ders)}</b>
        <span class="saat mono">${ne || `${hhmm(o.m.start)}–${hhmm(o.m.end)}`}</span></span>
      <span class="devamsec" role="group" aria-label="${esc(ders)} ${esc(devamOturumEtiket(o))}">${
        dugme("g", "Geldim")}${dugme("y", "Gelmedim")}${dugme("i", "Yapılmadı")}</span></div>`;
}
/** Faz 292 — son 7 günde işaretlenmeyen dersler (bugün hariç, yeniden eskiye). */
let DEVAM_SON_ACIK = false;
function devamSonHTML(liste){
  const bugun = devamBugunIso(), bas = devamIso(gunEkle(tarihG(bugun), -7));
  const satir = liste.flatMap(p => (devamOturumlari(p.sec) || [])
    .filter(o => o.iso >= bas && o.iso < bugun && !devamDersKaydi(p.cand.course, false).d[o.k]).map(o => ({p, o})))
    .sort((a, b) => b.o.iso.localeCompare(a.o.iso) || a.o.m.start - b.o.m.start);
  return satir.length ? `<details class="devamson" id="devamSon"${DEVAM_SON_ACIK ? " open" : ""}>
    <summary>Son 7 günde işaretlenmeyen <b class="mono">${satir.length}</b> ders</summary>
    ${satir.map(x => devamSatirHTML(x, `${DAYS[x.o.m.day - 1]} ${hhmm(x.o.m.start)}`)).join("")}</details>` : "";
}
function devamBugunHTML(liste){
  const tk = AKADEMIK_TAKVIM[DATA.term];
  if(!tk) return "";
  const bugun = devamBugunIso();
  if(bugun < tk.bas || bugun > tk.son) return "";
  const satir = [];
  liste.forEach(p => (devamOturumlari(p.sec) || []).filter(o => o.iso === bugun)
    .forEach(o => satir.push({p, o})));
  satir.sort((a, b) => a.o.m.start - b.o.m.start);
  const d = tarihG(bugun);
  const baslik = `<h3>Bugün · ${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_TAM[(d.getDay() + 6) % 7]}</h3>`;
  if(!satir.length) return `<div class="devambugun">${baslik}<span class="bos">Bugün dersiniz yok.</span></div>`;
  return `<div class="devambugun">${baslik}${satir.map(x => devamSatirHTML(x)).join("")}</div>`;
}
function renderDevam(){
  const sec = $("#devamSection");
  if(!sec) return;
  const {kaynak, liste} = devamDersleri();
  const gizli = !liste.length;
  if(sec.hidden !== gizli){
    sec.hidden = gizli;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(gizli){ $("#devamBody").innerHTML = ""; $("#devamBugun").innerHTML = ""; return; }
  /* Faz 285: hiç almadığı derslerin "Geldim" düğmesi yerine tek adım. Daha
     önce bu listeye işaret koymuş kişinin kaydı kaybolmuyor. */
  if(oneriDuruyor() && !liste.some(p => { const k = devamDersKaydi(p.cand.course, false); return k.g || k.y || Object.keys(k.d).length; })){
    $("#devamKaynak").innerHTML = "";
    $("#devamBugun").innerHTML = `<div class="derslerimbos"><p>Devamsızlığınızı burada tutmak için önce bu dönem aldığınız dersleri girin.</p>${derslerimDugme()}</div>`;
    $("#devamBody").innerHTML = "";
    return;
  }
  const takvim = !!AKADEMIK_TAKVIM[DATA.term];
  $("#devamKaynak").innerHTML = (kaynak === "kayitli"
      ? `<span>Kaydedilen programdaki dersler.</span>`
      : `<span>Kaydedilmiş program yok; haftalık programdaki dersler gösteriliyor.</span>`)
    + (takvim ? "" : ` <span>Bu dönemin akademik takvimi bilinmediği için sayaç kullanılıyor.</span>`
       + takvimEksikNotu());
  $("#devamBugun").innerHTML = devamBugunHTML(liste) + devamSonHTML(liste);
  const bos = liste.reduce((a, p) => a + devamHesap(p).bos, 0);
  $("#devamBody").innerHTML = liste.map(devamKart).join("") + (bos ? `<div class="devamaltrac"><button type="button" class="ghost"
    data-devam-hepsi="*">Bütün işaretsizleri “geldim” say (${bos})</button></div>` : "");
}
/* Çizim bütün satırları yeniden kuruyor; açık kalanlar burada tutuluyor. */
document.addEventListener("toggle", ev => {
  const d = /** @type {any} */ (ev.target);
  if(d.id === "devamSon") DEVAM_SON_ACIK = d.open;
  else if(d.matches && d.matches("#devamBody .devamkart") && d.isConnected) DEVAM_ACIK.set(d.dataset.ders, d.open);
}, true);
/* Tek dinleyici: kart her çizimde yeniden kuruluyor. Odak, çizimden sonra
   aynı düğmeye geri konuyor (klavyeyle art arda işaretlenebilsin). */
function devamOdakGeri(sec){
  if(!sec) return;
  const el = document.querySelector(sec);
  if(el) el.focus();
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("#devamSection button");
  if(!b) return;
  const kart = b.closest("[data-ders]");
  const ders = b.dataset.ders || (kart && kart.dataset.ders);
  if(b.dataset.devamHepsi){ devamHepsiGeldi(b.dataset.devamHepsi); return; }
  if(!ders) return;
  const k = devamDersKaydi(ders, true);
  let odak = null;
  if(b.dataset.devamOt){
    const s = k.d[b.dataset.devamOt] || "";
    const yeni = DEVAM_SIRA[(DEVAM_SIRA.indexOf(s) + 1) % DEVAM_SIRA.length];
    if(yeni) k.d[b.dataset.devamOt] = yeni; else delete k.d[b.dataset.devamOt];
    odak = `#devamBody [data-ders="${CSS.escape(ders)}"] [data-devam-ot="${b.dataset.devamOt}"]`;
  }else if(b.dataset.devamBugun){
    const v = b.dataset.devamBugun;
    if(k.d[b.dataset.ot] === v) delete k.d[b.dataset.ot]; else k.d[b.dataset.ot] = v;
    odak = `#devamBugun [data-ders="${CSS.escape(ders)}"][data-devam-bugun="${v}"]`;
  }else if(b.dataset.devamSay){
    const [alan, yon] = [b.dataset.devamSay[0], b.dataset.devamSay[1]];
    k[alan] = Math.max(0, (k[alan] || 0) + (yon === "+" ? 1 : -1));
    odak = `#devamBody [data-ders="${CSS.escape(ders)}"] [data-devam-say="${b.dataset.devamSay}"]`;
  }else return;
  devamKaydet();
  renderDevam();
  devamOdakGeri(odak);
});
/** Bugüne kadarki işaretsizleri "geldim" yapar: tek ders ya da "*" (hepsi); geri alınabiliyor. */
function devamHepsiGeldi(hangi){
  const once = JSON.stringify(DEVAM_KAYIT), bugun = devamBugunIso();
  let n = 0;
  devamDersleri().liste.filter(p => hangi === "*" || p.cand.course === hangi).forEach(p => (devamOturumlari(p.sec) || []).forEach(o => {
    const k = devamDersKaydi(p.cand.course, true);
    if(o.iso <= bugun && !k.d[o.k]){ k.d[o.k] = "g"; n++; }
  }));
  const ciz = () => { devamKaydet(); renderDevam(); renderDevamRiskSerit(); renderBugun(); };
  ciz();
  devamOdakGeri(hangi === "*" ? "#devamBody summary" : `#devamBody [data-ders="${CSS.escape(hangi)}"] summary`);
  say2(`${n} ders “geldim” olarak işaretlendi`, () => { DEVAM_KAYIT = JSON.parse(once); ciz(); });
}
document.addEventListener("change", ev => {
  const s = ev.target.closest && ev.target.closest("#devamSection [data-devam-esik]");
  if(!s) return;
  const ders = s.dataset.devamEsik;
  devamDersKaydi(ders, true).esik = Number(s.value);
  devamKaydet();
  renderDevam();
  devamOdakGeri(`#devamBody [data-devam-esik="${CSS.escape(ders)}"]`);
});

/* ★★ FAZ 178 — HAFTALIK ÇALIŞMA VE MATERYALLER.
   Kaydedilen programdaki (yoksa haftalık programdaki) dersler için hafta hafta
   görsel, dosya, konu ve çalışma notu düzenleme alanı.
   * Metin/meta: `itucap.haftalikCalisma` (localStorage + user_kv).
   * İkili görsel/dosya içeriği: `IndexedDB("itucap_materyal")` (+ `make app` yerelde
     SQLite `course_material` tablosu; `localStorage` 5 MB sınırını şişirmez).
   * Güvenlik: SVG görseller HTML/IMG olarak gömülmez (`belge` indirilir), tüm
     dosya adları ve metinler `esc()` ile kaçar. */
const CALISMA_TEK_SINIR = 10 * 1024 * 1024;
const CALISMA_BOLUMLERI = [
  {no: 0, kod: "genel", ad: "Genel / İzlence"},
  ...Array.from({length: 14}, (_, i) => ({no: i + 1, kod: "h" + (i + 1), ad: `${i + 1}. Hafta`})),
  {no: 15, kod: "vize", ad: "Vize hazırlık"},
  {no: 16, kod: "final", ad: "Final hazırlık"},
];
const CALISMA_ETIKETLER = {
  not: "Ders notu",
  tahta: "Tahta / Slayt",
  odev: "Ödev / Lab",
  cikmis: "Çıkmış soru",
  ozet: "Özet",
};
const CALISMA_DURUMLAR = {
  yok: "başlanmadı",
  calisildi: "çalışıldı ✓",
  tekrar: "tekrar et",
};
const CALISMA_TUR_AD = {
  gorsel: "görsel",
  pdf: "pdf",
  metin: "metin",
  slayt: "slayt",
  arsiv: "arşiv",
  belge: "belge",
};
const CALISMA_GORSEL_UZ = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"]);
const CALISMA_METIN_UZ = new Set([
  "txt", "md", "markdown", "py", "c", "cpp", "cc", "h", "hpp", "java", "js", "ts",
  "tsx", "jsx", "json", "csv", "sql", "toml", "yaml", "yml", "sh", "m", "r", "tex",
  "ini", "cfg", "log",
]);
const CALISMA_SLAYT_UZ = new Set(["ppt", "pptx", "key", "odp", "doc", "docx", "odt", "xls", "xlsx", "ods"]);
const CALISMA_ARSIV_UZ = new Set(["zip", "rar", "7z", "tar", "gz", "tgz"]);
let CALISMA_META = null;
/* ★ Faz 253 — gösterilen dönem. Seçilmediyse aktif dönem; öncekinin finalleri
   sürüyorsa önceki (sınava o dönemin notlarıyla çalışılıyor). Eski dönemlerin
   notları silinmiyordu ama açacak yer de yoktu: artık seçilebiliyor. */
let CALISMA_DONEM = "";
function calismaDonemAnahtari(){
  if(CALISMA_DONEM) return CALISMA_DONEM;
  if(typeof DATA === "undefined" || !DATA || !DATA.term) return "aktif";
  return oncekiDersler().length ? String(DATA.oncekiKayit.term) : String(DATA.term);
}
/** Seçilebilecek dönemler (yeniden eskiye): aktif, süren önceki, notu olanlar. */
function calismaDonemleri(){
  const l = new Set([calismaDonemAnahtari(), ...Object.keys(calismaMetaOku()).filter(t => /^\d{6}$/.test(t))]);
  if(DATA.term) l.add(String(DATA.term));
  if(oncekiDersler().length) l.add(String(DATA.oncekiKayit.term));
  return [...l].sort().reverse();
}
const calismaDonemAdi = t => {
  if(t === String(DATA.term)) return DATA.termLabel || t;
  const y = +t.slice(0, 4), s = SEZON_AD[t.slice(4)];
  return s ? `${y - 1}-${y} ${s}` : t;
};
function boyutFormatla(bayt){
  const n = Math.max(0, Number(bayt) || 0);
  if(n < 1024) return `${n} B`;
  if(n < 1048576) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
function dosyaTuruBelirle(ad, mime){
  const kucukAd = String(ad || "").trim().toLowerCase();
  const nokta = kucukAd.lastIndexOf(".");
  const uz = nokta >= 0 ? kucukAd.slice(nokta + 1) : "";
  const m = String(mime || "").trim().toLowerCase();
  if(uz === "svg" || m.includes("svg")) return "belge";
  if(CALISMA_GORSEL_UZ.has(uz) || (m.startsWith("image/") && !m.includes("svg"))) return "gorsel";
  if(uz === "pdf" || m === "application/pdf") return "pdf";
  if(CALISMA_METIN_UZ.has(uz) || m.startsWith("text/")) return "metin";
  if(CALISMA_SLAYT_UZ.has(uz)) return "slayt";
  if(CALISMA_ARSIV_UZ.has(uz)) return "arsiv";
  return "belge";
}
function calismaHaftaAraliklari(term){
  if(typeof AKADEMIK_TAKVIM === "undefined") return {};
  const tk = AKADEMIK_TAKVIM[term || calismaDonemAnahtari()];
  if(!tk || !tk.bas || !tk.son || typeof tarihG !== "function") return {};
  const out = {};
  const sonSinir = tarihG(tk.son);
  const bugun = gunKodu(new Date());
  const tatilMi = iso => (tk.tatil || []).some(([a, b]) => iso >= a && iso <= b);
  let no = 1;
  for(let pzt = tarihG(tk.bas); pzt <= sonSinir && no <= 14; pzt.setDate(pzt.getDate() + 7)){
    let acikGun = 0;
    let ilkAcik = null, sonAcik = null;
    for(let i = 0; i < 5; i++){
      const g = new Date(pzt); g.setDate(pzt.getDate() + i);
      if(g > sonSinir) break;
      const iso = gunKodu(g);
      if(!tatilMi(iso)){
        acikGun++;
        if(!ilkAcik) ilkAcik = iso;
        sonAcik = iso;
      }
    }
    if(!acikGun) continue;
    const cum = new Date(pzt); cum.setDate(pzt.getDate() + 4);
    const paz = new Date(pzt); paz.setDate(pzt.getDate() + 6);
    const basIso = gunKodu(pzt);
    const sonIso = cum <= sonSinir ? gunKodu(cum) : sonAcik;
    out[no] = {
      bas: basIso,
      son: sonIso,
      yazi: typeof aralikYazi === "function" ? aralikYazi(basIso, sonIso) : `${basIso}–${sonIso}`,
      buHafta: bugun >= basIso && bugun <= gunKodu(paz),              // hafta sonu da o hafta (Faz 290)
    };
    no++;
  }
  return out;
}
function calismaMetaOku(){
  if(CALISMA_META) return CALISMA_META;
  try{
    const o = JSON.parse(localStorage_get("haftalikCalisma") || "{}");
    CALISMA_META = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ CALISMA_META = {}; }
  return CALISMA_META;
}
function calismaMetaKaydet(){
  localStorage_set("haftalikCalisma", JSON.stringify(calismaMetaOku()));
}
function calismaHaftaKaydi(ders, haftaNo, yaz){
  const tum = calismaMetaOku();
  const d = calismaDonemAnahtari();
  const hk = String(Number(haftaNo) || 0);
  const donem = tum[d] || (yaz ? (tum[d] = {}) : null);
  if(!donem) return {durum: "yok", konu: "", not: "", dosyalar: []};
  const dk = donem[ders] || (yaz ? (donem[ders] = {weeks: {}}) : null);
  if(!dk) return {durum: "yok", konu: "", not: "", dosyalar: []};
  if(!dk.weeks) dk.weeks = {};
  const w = dk.weeks[hk] || (yaz ? (dk.weeks[hk] = {durum: "yok", konu: "", not: "", dosyalar: []}) : null);
  if(!w) return {durum: "yok", konu: "", not: "", dosyalar: []};
  if(!Array.isArray(w.dosyalar)) w.dosyalar = [];
  if(!w.durum) w.durum = "yok";
  return w;
}
function calismaHaftaTemizle(ders, haftaNo){
  const tum = calismaMetaOku();
  const d = calismaDonemAnahtari();
  const hk = String(Number(haftaNo) || 0);
  const dk = tum[d] && tum[d][ders];
  if(!dk || !dk.weeks || !dk.weeks[hk]) return;
  const w = dk.weeks[hk];
  if((w.durum === "yok" || !w.durum) && !(w.konu || "").trim()
     && !(w.not || "").trim() && !(w.dosyalar || []).length){
    delete dk.weeks[hk];
    if(!Object.keys(dk.weeks).length) delete tum[d][ders];
    if(!Object.keys(tum[d]).length) delete tum[d];
  }
}
function calismaHaftaGuncelle(ders, haftaNo, alanlar){
  const w = calismaHaftaKaydi(ders, haftaNo, true);
  if(alanlar.durum != null){
    w.durum = CALISMA_DURUMLAR[alanlar.durum] ? alanlar.durum : "yok";
  }
  if(alanlar.konu != null) w.konu = String(alanlar.konu).trim().slice(0, 120);
  if(alanlar.not != null) w.not = String(alanlar.not).trim().slice(0, 2000);
  calismaHaftaTemizle(ders, haftaNo);
  calismaMetaKaydet();
  return calismaHaftaKaydi(ders, haftaNo, false);
}
function calismaDosyaMetaEkle(ders, haftaNo, meta){
  const w = calismaHaftaKaydi(ders, haftaNo, true);
  const kayit = {
    id: String(meta.id || ""),
    name: String(meta.name || "dosya").slice(0, 160),
    mime: String(meta.mime || "application/octet-stream").slice(0, 120),
    kind: String(meta.kind || dosyaTuruBelirle(meta.name, meta.mime)),
    size: Math.max(0, Number(meta.size) || 0),
    tag: CALISMA_ETIKETLER[meta.tag] ? meta.tag : "not",
    aciklama: String(meta.aciklama || "").trim().slice(0, 120),
    ts: String(meta.ts || new Date().toISOString().slice(0, 16)),
  };
  w.dosyalar.push(kayit);
  calismaMetaKaydet();
  return kayit;
}
function calismaDosyaMetaSil(ders, haftaNo, id){
  const w = calismaHaftaKaydi(ders, haftaNo, false);
  const once = w.dosyalar.length;
  w.dosyalar = w.dosyalar.filter(x => x.id !== id);
  if(w.dosyalar.length === once) return false;
  calismaHaftaTemizle(ders, haftaNo);
  calismaMetaKaydet();
  return true;
}
function calismaDersOzet(ders){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const weeks = (donem[ders] && donem[ders].weeks) || {};
  let dosyaSayisi = 0, gorselSayisi = 0, belgeSayisi = 0, toplamBayt = 0;
  let calisilanHafta = 0, tekrarHafta = 0, doluHafta = 0;
  Object.values(weeks).forEach(w => {
    const ds = Array.isArray(w.dosyalar) ? w.dosyalar : [];
    const g = ds.filter(x => x.kind === "gorsel").length;
    dosyaSayisi += ds.length;
    gorselSayisi += g;
    belgeSayisi += ds.length - g;
    ds.forEach(x => { toplamBayt += Number(x.size) || 0; });
    if(w.durum === "calisildi") calisilanHafta++;
    if(w.durum === "tekrar") tekrarHafta++;
    if(ds.length || (w.konu || "").trim() || (w.not || "").trim() || (w.durum && w.durum !== "yok"))
      doluHafta++;
  });
  return {dosyaSayisi, gorselSayisi, belgeSayisi, toplamBayt, calisilanHafta, tekrarHafta, doluHafta};
}
function calismaToplamDosyaSayisi(dersListesi){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const hedef = dersListesi ? dersListesi.map(String) : Object.keys(donem);
  return hedef.reduce((t, d) => t + calismaDersOzet(d).dosyaSayisi, 0);
}
function calismaHaftaEslesirMi(haftaKayit, haftaAd, filtre, aranan){
  const f = filtre || "hepsi";
  const ds = (haftaKayit && haftaKayit.dosyalar) || [];
  if(f === "dosyali" && !ds.length) return false;
  if(f === "gorselli" && !ds.some(x => x.kind === "gorsel")) return false;
  if(f === "calisildi" && (!haftaKayit || haftaKayit.durum !== "calisildi")) return false;
  if(f === "tekrar" && (!haftaKayit || haftaKayit.durum !== "tekrar")) return false;
  const q = hosgorKatla(aranan);
  if(!q) return true;
  const metin = hosgorKatla([
    haftaAd,
    haftaKayit && haftaKayit.konu,
    haftaKayit && haftaKayit.not,
    ...ds.flatMap(d => [d.name, d.aciklama, CALISMA_ETIKETLER[d.tag] || d.tag]),
  ].filter(Boolean).join(" "));
  return metin.includes(q);
}

const CALISMA_IDB_ADI = "itucap_materyal";
const CALISMA_IDB_DEPO = "dosyalar";
const _CALISMA_BELLEK = new Map();
const _CALISMA_URL_HARITA = new Map();
let CALISMA_AKTIF_DERS = "";
let CALISMA_FILTRE = "hepsi";
let CALISMA_ARAMA = "";
let CALISMA_DAHA = false;                      // araçlar kutusu açık mı (Faz 290)
let CALISMA_SIKISTIR = true;
const CALISMA_ACIK_HAFTA = new Map();
let CALISMA_SURUKLE_HAFTA = null;
let _calismaNotZaman = null;

function _calismaSunucuMu(){
  return !!(typeof LIVE !== "undefined" && LIVE && !window.__ITUCAP_API__);
}
function _calismaIdUret(){
  if(globalThis.crypto && crypto.randomUUID) return "m_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return "m_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
function _u8ToB64(u8){
  let s = "";
  for(let i = 0; i < u8.length; i += 0x8000)
    s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function _b64ToU8(b64){
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
function calismaIdbAc(){
  if(typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise(ok => {
    try{
      const r = indexedDB.open(CALISMA_IDB_ADI, 1);
      r.onupgradeneeded = () => {
        if(!r.result.objectStoreNames.contains(CALISMA_IDB_DEPO))
          r.result.createObjectStore(CALISMA_IDB_DEPO, {keyPath: "id"});
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    }catch(e){ ok(null); }
  });
}
async function calismaBlobKaydet(kayit){
  const buf = kayit.bytes instanceof Uint8Array ? kayit.bytes : new Uint8Array(kayit.bytes);
  if(buf.byteLength > CALISMA_TEK_SINIR)
    throw new Error(`Dosya 10 MB sınırını aşıyor (${boyutFormatla(buf.byteLength)}).`);
  const depo = {
    id: kayit.id, term: kayit.term, course: kayit.course, week: kayit.week,
    name: kayit.name, mime: kayit.mime, size: buf.byteLength,
    bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  };
  _CALISMA_BELLEK.set(kayit.id, depo);
  const db = await calismaIdbAc();
  if(db){
    await new Promise((ok, hata) => {
      try{
        const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
        tx.objectStore(CALISMA_IDB_DEPO).put(depo);
        tx.oncomplete = () => ok(undefined);
        tx.onerror = () => hata(tx.error);
      }catch(e){ ok(undefined); }
    }).catch(() => {});
  }
  if(_calismaSunucuMu()){
    await api("/api/materyal/kaydet", {
      mat_id: kayit.id,
      term: kayit.term,
      course_code: kayit.course,
      week_no: kayit.week,
      file_name: kayit.name,
      mime_type: kayit.mime,
      data_b64: _u8ToB64(buf),
    });
  }
}
async function calismaBlobOku(id, mime){
  if(_CALISMA_BELLEK.has(id)){
    const o = _CALISMA_BELLEK.get(id);
    return new Blob([o.bytes], {type: o.mime || mime || "application/octet-stream"});
  }
  const db = await calismaIdbAc();
  if(db){
    const hit = await new Promise(ok => {
      try{
        const req = db.transaction(CALISMA_IDB_DEPO, "readonly").objectStore(CALISMA_IDB_DEPO).get(id);
        req.onsuccess = () => ok(req.result || null);
        req.onerror = () => ok(null);
      }catch(e){ ok(null); }
    });
    if(hit && hit.bytes){
      _CALISMA_BELLEK.set(id, hit);
      return new Blob([hit.bytes], {type: hit.mime || mime || "application/octet-stream"});
    }
  }
  if(_calismaSunucuMu()){
    const res = await api("/api/materyal/oku", {mat_id: id});
    const m = res && res.materyal;
    if(m && m.dataB64){
      const u8 = _b64ToU8(m.dataB64);
      const depo = {
        id: m.id, term: m.term, course: m.course, week: m.week,
        name: m.name, mime: m.mime, size: m.size,
        bytes: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength),
      };
      _CALISMA_BELLEK.set(id, depo);
      if(db){
        try{
          const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
          tx.objectStore(CALISMA_IDB_DEPO).put(depo);
        }catch(e){}
      }
      return new Blob([u8], {type: m.mime || mime || "application/octet-stream"});
    }
  }
  return null;
}
async function calismaBlobSil(id){
  if(_CALISMA_URL_HARITA.has(id)){
    try{ URL.revokeObjectURL(_CALISMA_URL_HARITA.get(id)); }catch(e){}
    _CALISMA_URL_HARITA.delete(id);
  }
  _CALISMA_BELLEK.delete(id);
  const db = await calismaIdbAc();
  if(db){
    await new Promise(ok => {
      try{
        const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
        tx.objectStore(CALISMA_IDB_DEPO).delete(id);
        tx.oncomplete = () => ok(undefined);
        tx.onerror = () => ok(undefined);
      }catch(e){ ok(undefined); }
    });
  }
  if(_calismaSunucuMu()){
    try{ await api("/api/materyal/sil", {mat_id: id}); }catch(e){}
  }
}
async function calismaBlobUrlAl(id, mime){
  if(_CALISMA_URL_HARITA.has(id)) return _CALISMA_URL_HARITA.get(id);
  const blob = await calismaBlobOku(id, mime);
  if(!blob) return "";
  const url = URL.createObjectURL(blob);
  _CALISMA_URL_HARITA.set(id, url);
  return url;
}
async function gorselOptimizeEt(dosya, etkin){
  const ham = new Uint8Array(await dosya.arrayBuffer());
  const tur = String(dosya.type || "").toLowerCase();
  if(!etkin || !/^image\/(jpeg|png|webp)$/.test(tur) || ham.byteLength <= 1500000
     || typeof createImageBitmap !== "function")
    return {bytes: ham, mime: dosya.type || "application/octet-stream", name: dosya.name};
  try{
    const bmp = await createImageBitmap(dosya);
    const maxKenar = 2000;
    const olcek = Math.min(1, maxKenar / Math.max(bmp.width || 1, bmp.height || 1));
    const w = Math.max(1, Math.round((bmp.width || 1) * olcek));
    const h = Math.max(1, Math.round((bmp.height || 1) * olcek));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if(!ctx){ bmp.close(); return {bytes: ham, mime: dosya.type, name: dosya.name}; }
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const outBlob = await new Promise(ok => canvas.toBlob(ok, "image/jpeg", 0.84));
    if(outBlob && outBlob.size > 0 && outBlob.size < ham.byteLength){
      const outU8 = new Uint8Array(await outBlob.arrayBuffer());
      const yeniAd = dosya.name.replace(/\.[^.]+$/, "") + ".jpg";
      return {bytes: outU8, mime: "image/jpeg", name: yeniAd};
    }
  }catch(e){}
  return {bytes: ham, mime: dosya.type || "application/octet-stream", name: dosya.name};
}

function calismaDersleri(){
  const kayitli = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const secili = calismaDonemAnahtari(), o = DATA.oncekiKayit;
  let kaynak = "program";
  let liste;
  if(secili !== String(DATA.term || "aktif")){                       // Faz 253
    kaynak = "onceki";
    liste = (o && String(o.term) === secili ? o.picks : []).map(p => ({
      cand: {course: p.course, name: p.name, role: "ANADAL"}, sec: {crn: p.crn, meetings: []}}));
  }else if(kayitli.length){
    kaynak = "kayitli";
    liste = kayitli.map(p => {
      const hit = findSection(p.course, p.crn);
      if(hit) return {cand: hit.cand, sec: hit.sec};
      const c = typeof candOf === "function" ? candOf(p.course) : null;
      return {
        cand: c || {course: p.course, name: "", role: "ANADAL"},
        sec: {crn: p.crn, meetings: []},
      };
    });
  }else{
    liste = picks().filter(p => !p.sec.busy);
  }
  const mevcut = new Set(liste.map(x => x.cand.course));
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  Object.keys(donem).forEach(k => {
    if(!mevcut.has(k) && calismaDersOzet(k).doluHafta > 0){
      const c = typeof candOf === "function" ? candOf(k) : null;
      liste.push({
        cand: c || {course: k, name: "", role: "ANADAL"},
        sec: {crn: "", meetings: []},
      });
      mevcut.add(k);
    }
  });
  return {kaynak, liste};
}
/* ★ Faz 290 — sayfa bu haftayla başlıyor. Ölçüm (26.12.2026, telefon): kayıtlı
   öğrencide 15 hafta formu açık geliyordu, önce "Genel" ile 1. hafta; 12.
   haftaya beş ekran kaydırmak gerekiyordu. Ötekiler kapalı; içinde ne olduğu
   (konu, dosya sayısı, durum) kapalıyken de satırında yazıyor. */
/** Öndeki bölüm: bu hafta; dersler bittiyse final hazırlığı. Dönem dışında null. */
function calismaOdakBolumu(araliklar, term = calismaDonemAnahtari()){
  const h = Object.entries(araliklar), b = gunKodu(new Date()), tk = AKADEMIK_TAKVIM[term];
  const aktif = h.find(([, v]) => v.buHafta);
  if(aktif) return Number(aktif[0]);
  if(!h.length) return null;
  if(b < h[0][1].bas) return 1;
  if(tk && tk.final && b > h[h.length - 1][1].son) return b <= tk.final[1] ? 16 : null;
  const sonraki = h.find(([, v]) => v.bas > b);              // ara tatil haftası
  return sonraki ? Number(sonraki[0]) : null;
}
function calismaAcikSet(ders, araliklar){
  if(!CALISMA_ACIK_HAFTA.has(ders)) CALISMA_ACIK_HAFTA.set(ders, new Set([calismaOdakBolumu(araliklar)].filter(x => x !== null)));
  return CALISMA_ACIK_HAFTA.get(ders);
}
/** İlk açılışta seçili ders: finaller yakınsa ilk finali olan, değilse bugün son girilen ya da sıradaki ders. */
function calismaIlkDers(liste){
  const an = SIMDI(), b = gunKodu(an.tarih), l = liste.filter(p => (p.sec.meetings || []).length || (p.sec.finals || []).length);
  const final = finallerim(l, b, an.dk)[0];
  if(final && gunFarki(final.f.date, b) <= 21) return final.p.cand.course;
  const girilen = gununDersleri(an.tarih, l).filter(({m}) => m.start <= an.dk).pop(), s = girilen || siradakiDers(an, l);
  return (s ? s.p : liste[0]).cand.course;
}
function calismaDerseGit(ders){
  CALISMA_AKTIF_DERS = String(ders || "");
  renderCalisma();
  gorunumAc("calismaSection", true);
}
function calismaHaftaDurumMetni(w){
  const ds = (w && w.dosyalar) || [];
  const g = ds.filter(x => x.kind === "gorsel").length;
  const b = ds.length - g;
  const parcalar = [];
  if(g) parcalar.push(`${g} görsel`);
  if(b) parcalar.push(`${b} dosya`);
  if(!parcalar.length && ((w && w.konu) || (w && w.not))) parcalar.push("not var");
  return parcalar.join(" · ");
}
function calismaKartOzetTazele(ders, haftaNo){
  const kart = document.querySelector(`#calismaBody [data-calisma-hafta="${haftaNo}"]`);
  if(!kart) return;
  const w = calismaHaftaKaydi(ders, haftaNo, false);
  const dChip = kart.querySelector(".calismadurum");
  if(dChip){
    dChip.className = `calismadurum ${esc(w.durum || "yok")}`;
    dChip.textContent = CALISMA_DURUMLAR[w.durum || "yok"] || CALISMA_DURUMLAR.yok;
  }
  const sayEl = kart.querySelector(".calismasay");
  if(sayEl) sayEl.textContent = calismaHaftaDurumMetni(w);
  const basSol = kart.querySelector(".calismahaftabasl");
  if(basSol){
    let kip = basSol.querySelector(".calismakonucip");
    if((w.konu || "").trim()){
      if(!kip){
        kip = document.createElement("span");
        kip.className = "calismakonucip";
        basSol.appendChild(kip);
      }
      kip.textContent = w.konu;
    }else if(kip){
      kip.remove();
    }
  }
  const dersOz = calismaDersOzet(ders);
  const bar = document.querySelector("#calismaArac .calismailerleme i");
  if(bar) bar.style.width = `${Math.round(100 * dersOz.calisilanHafta / 14)}%`;
  kart.querySelectorAll("[data-calisma-durum]").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.calismaDurum === (w.durum || "yok")));
  });
}
function calismaGorselleriYukle(){
  document.querySelectorAll("#calismaBody img[data-calisma-img]").forEach(img => {
    const id = img.dataset.calismaImg;
    const mime = img.dataset.calismaMime || "image/png";
    calismaBlobUrlAl(id, mime).then(url => {
      if(!url || !img.isConnected) return;
      img.src = url;
      img.classList.remove("yukleniyor");
    });
  });
}
async function calismaDosyaYukle(ders, haftaNo, files, kaynakTur){
  const liste = [...(files || [])].filter(Boolean);
  if(!ders || !liste.length) return;
  const turSec = $(`#calismaBody [data-calisma-hafta="${haftaNo}"] [data-calisma-tur]`);
  const ackIn = $(`#calismaBody [data-calisma-hafta="${haftaNo}"] [data-calisma-aciklama]`);
  const tag = kaynakTur || (turSec && turSec.value) || "not";
  const aciklama = (ackIn && ackIn.value ? ackIn.value : "").trim();
  const durumEl = $("#calismaIslemDurum");
  let eklenen = 0;
  for(const dosya of liste){
    if(dosya.size > CALISMA_TEK_SINIR * 3){
      if(durumEl) durumEl.textContent = `“${dosya.name}” çok büyük (en çok 10 MB eklenebilir).`;
      continue;
    }
    const hazir = await gorselOptimizeEt(dosya, CALISMA_SIKISTIR);
    if(hazir.bytes.byteLength > CALISMA_TEK_SINIR){
      if(durumEl) durumEl.textContent = `“${dosya.name}” 10 MB sınırını aşıyor (${boyutFormatla(hazir.bytes.byteLength)}).`;
      continue;
    }
    const id = _calismaIdUret();
    try{
      await calismaBlobKaydet({
        id,
        term: calismaDonemAnahtari(),
        course: ders,
        week: haftaNo,
        name: hazir.name || dosya.name,
        mime: hazir.mime || dosya.type || "application/octet-stream",
        bytes: hazir.bytes,
      });
      calismaDosyaMetaEkle(ders, haftaNo, {
        id,
        name: hazir.name || dosya.name,
        mime: hazir.mime || dosya.type || "application/octet-stream",
        kind: dosyaTuruBelirle(hazir.name || dosya.name, hazir.mime || dosya.type),
        size: hazir.bytes.byteLength,
        tag,
        aciklama,
      });
      eklenen++;
    }catch(err){
      if(durumEl) durumEl.textContent = err.message || String(err);
    }
  }
  if(eklenen){
    if(ackIn) ackIn.value = "";
    const aralik = calismaHaftaAraliklari(calismaDonemAnahtari());
    calismaAcikSet(ders, aralik).add(Number(haftaNo));
    renderCalisma();
    renderSaved();
    raySayilari();
    const sEl = $("#calismaIslemDurum");
    if(sEl) sEl.textContent = `${eklenen} dosya eklendi.`;
    say2(`${eklenen} dosya eklendi`);
  }
}
async function calismaDosyaIndir(dosya){
  const blob = await calismaBlobOku(dosya.id, dosya.mime);
  if(!blob){ say2("Dosya içeriği bu cihazda bulunamadı"); return; }
  await dosyaKaydet(blob, dosya.name || "dosya");
}
async function calismaGorselOnizle(ders, haftaNo, dosyaId){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const weeks = (donem[ders] && donem[ders].weeks) || {};
  const tum = [];
  CALISMA_BOLUMLERI.forEach(h => {
    const w = weeks[String(h.no)];
    (w && w.dosyalar || []).filter(x => x.kind === "gorsel").forEach(d => tum.push({h, d}));
  });
  const i = tum.findIndex(x => x.d.id === dosyaId);
  if(i < 0) return;
  const {h, d} = tum[i];
  const url = await calismaBlobUrlAl(d.id, d.mime);
  if(!url){ say2("Görsel bu cihazda bulunamadı"); return; }
  openDialog(`
    <div class="eyebrow">${esc(ders)} · ${esc(h.ad)}</div>
    <h2>${esc(d.name)}</h2>
    <div class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span>${
      d.aciklama ? ` · ${esc(d.aciklama)}` : ""}</div>
    <div class="calismaonizlekab"><img class="calismaonizleimg" src="${esc(url)}" alt="${esc(d.aciklama || d.name)}"></div>
    <div class="calismaonizlebar">
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap">
        ${i > 0 ? `<button type="button" class="ghost mini" id="onizleOnceki">← Önceki</button>` : ""}
        ${i + 1 < tum.length ? `<button type="button" class="ghost mini" id="onizleSonraki">Sonraki →</button>` : ""}
      </div>
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap">
        <button type="button" class="ghost mini" id="onizleIndir">İndir</button>
        <button type="button" class="ghost danger mini" id="onizleSil">Sil</button>
      </div>
    </div>`);
  const oBtn = $("#onizleOnceki");
  if(oBtn) oBtn.addEventListener("click", () => calismaGorselOnizle(ders, tum[i - 1].h.no, tum[i - 1].d.id));
  const sBtn = $("#onizleSonraki");
  if(sBtn) sBtn.addEventListener("click", () => calismaGorselOnizle(ders, tum[i + 1].h.no, tum[i + 1].d.id));
  const iBtn = $("#onizleIndir");
  if(iBtn) iBtn.addEventListener("click", () => calismaDosyaIndir(d));
  const silBtn = $("#onizleSil");
  if(silBtn) silBtn.addEventListener("click", async () => {
    if(silBtn.dataset.onay !== "1"){
      silBtn.dataset.onay = "1"; silBtn.textContent = "Silinsin mi? Onaylayınız"; return;
    }
    await calismaBlobSil(d.id);
    calismaDosyaMetaSil(ders, h.no, d.id);
    $("#detail").close();
    renderCalisma(); renderSaved(); raySayilari();
    say2("Dosya silindi");
  });
}
async function calismaBelgeOnizle(ders, haftaNo, dosya){
  const blob = await calismaBlobOku(dosya.id, dosya.mime);
  if(!blob){ say2("Dosya içeriği bu cihazda bulunamadı"); return; }
  if(dosya.kind === "pdf"){
    const url = await calismaBlobUrlAl(dosya.id, dosya.mime);
    if(url){
      const w = window.open(url, "_blank", "noopener,noreferrer");
      if(!w) await calismaDosyaIndir(dosya);
    }
    return;
  }
  const kesildi = blob.size > 262144;
  const metin = await blob.slice(0, 262144).text();
  const h = CALISMA_BOLUMLERI.find(x => x.no === Number(haftaNo));
  openDialog(`
    <div class="eyebrow">${esc(ders)} · ${esc((h && h.ad) || "")}</div>
    <h2>${esc(dosya.name)}</h2>
    <div class="meta">${esc(CALISMA_ETIKETLER[dosya.tag] || dosya.tag)} · <span class="mono">${esc(boyutFormatla(dosya.size))}</span>${
      kesildi ? " · ilk 256 KB gösteriliyor" : ""}</div>
    <pre class="mono calismakodkutu">${esc(metin)}</pre>
    <div class="calismaonizlebar">
      <button type="button" class="ghost mini" id="belgeIndir">İndir</button>
      <button type="button" class="ghost" data-close>Kapat</button>
    </div>`);
  const bi = $("#belgeIndir");
  if(bi) bi.addEventListener("click", () => calismaDosyaIndir(dosya));
}
async function calismaArsivIndir(){
  const term = calismaDonemAnahtari();
  const donem = calismaMetaOku()[term] || {};
  const dosyalar = [];
  const dersKodlari = Object.keys(donem);
  for(const ders of dersKodlari){
    const weeks = (donem[ders] && donem[ders].weeks) || {};
    for(const [hk, w] of Object.entries(weeks)){
      for(const d of (w.dosyalar || [])){
        const blob = await calismaBlobOku(d.id, d.mime);
        if(!blob) continue;
        const u8 = new Uint8Array(await blob.arrayBuffer());
        dosyalar.push({
          id: d.id, term, course: ders, week: Number(hk),
          name: d.name, mime: d.mime, size: u8.byteLength, dataB64: _u8ToB64(u8),
        });
      }
    }
  }
  const arsiv = {
    tur: "itucap-calisma-arsiv",
    surum: 1,
    term,
    tarih: new Date().toISOString(),
    meta: donem,
    dosyalar,
  };
  const blob = new Blob([JSON.stringify(arsiv)], {type: "application/json"});
  if(!await dosyaKaydet(blob, `itucap-calisma-${term}-${arsiv.tarih.slice(0, 10)}.json`)) return;
  const el = $("#calismaIslemDurum");
  if(el) el.textContent = `Çalışma arşivi indirildi (${dosyalar.length} dosya).`;
}
async function calismaArsivYukle(dosya){
  const el = $("#calismaIslemDurum");
  let arsiv;
  try{ arsiv = JSON.parse(await dosya.text()); }
  catch(e){ if(el) el.textContent = "Arşiv okunamadı (geçersiz JSON)."; return; }
  if(!arsiv || arsiv.tur !== "itucap-calisma-arsiv" || arsiv.surum !== 1
     || typeof arsiv.meta !== "object"){
    if(el) el.textContent = "Bu dosya geçerli bir çalışma arşivi değildir."; return;
  }
  const term = calismaDonemAnahtari();
  const tum = calismaMetaOku();
  const hedefDonem = tum[term] || (tum[term] = {});
  for(const [ders, dk] of Object.entries(arsiv.meta || {})){
    if(!dk || typeof dk !== "object" || typeof dk.weeks !== "object") continue;
    const hDers = hedefDonem[ders] || (hedefDonem[ders] = {weeks: {}});
    if(!hDers.weeks) hDers.weeks = {};
    for(const [hk, w] of Object.entries(dk.weeks || {})){
      const hw = hDers.weeks[hk] || (hDers.weeks[hk] = {durum: "yok", konu: "", not: "", dosyalar: []});
      if(w.durum && hw.durum === "yok") hw.durum = CALISMA_DURUMLAR[w.durum] ? w.durum : "yok";
      if(w.konu && !hw.konu) hw.konu = String(w.konu).slice(0, 120);
      if(w.not && !hw.not) hw.not = String(w.not).slice(0, 2000);
      const mevcut = new Set((hw.dosyalar || []).map(x => x.id));
      (w.dosyalar || []).forEach(d => {
        if(d && d.id && !mevcut.has(d.id)){
          hw.dosyalar.push({
            id: String(d.id),
            name: String(d.name || "dosya").slice(0, 160),
            mime: String(d.mime || "application/octet-stream").slice(0, 120),
            kind: String(d.kind || dosyaTuruBelirle(d.name, d.mime)),
            size: Number(d.size) || 0,
            tag: CALISMA_ETIKETLER[d.tag] ? d.tag : "not",
            aciklama: String(d.aciklama || "").slice(0, 120),
            ts: String(d.ts || ""),
          });
        }
      });
    }
  }
  calismaMetaKaydet();
  let yuklenen = 0;
  for(const f of (arsiv.dosyalar || [])){
    if(!f || !f.id || !f.dataB64) continue;
    try{
      const bytes = _b64ToU8(f.dataB64);
      if(bytes.byteLength <= CALISMA_TEK_SINIR){
        await calismaBlobKaydet({
          id: String(f.id), term, course: String(f.course || ""),
          week: Number(f.week) || 0, name: String(f.name || "dosya"),
          mime: String(f.mime || "application/octet-stream"), bytes,
        });
        yuklenen++;
      }
    }catch(e){}
  }
  renderCalisma(); renderSaved(); raySayilari();
  if(el) el.textContent = `Arşiv içe aktarıldı (${yuklenen} dosya).`;
}

/* ★★ FAZ 232 — Aralıklı tekrar kartları (SM-2), Sıfır PII Ders Paketi ve Pomodoro/Süre Takibi */
/**
 * SM-2 aralıklı tekrar hesabı.
 * @param {{ef?: number, reps?: number, interval?: number, due?: string, lastReview?: string}} kart
 * @param {number} kalite
 * @param {string=} bugunIso
 */
function kartSonrakiTekrar(kart, kalite, bugunIso){
  const q = Math.max(0, Math.min(5, Number(kalite) || 0));
  const bugun = /^\d{4}-\d{2}-\d{2}$/.test(String(bugunIso || ""))
    ? String(bugunIso)
    : (typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10));
  let ef = Number(kart && kart.ef) || 2.5;
  let reps = Number(kart && kart.reps) || 0;
  let interval = Number(kart && kart.interval) || 0;
  if(q < 3){
    reps = 0;
    interval = 1;
  }else{
    reps += 1;
    if(reps === 1) interval = 1;
    else if(reps === 2) interval = 6;
    else interval = Math.max(1, Math.round(interval * ef));
  }
  ef = Math.max(1.3, +(ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2));
  const [y, m, d] = bugun.split("-").map(Number);
  const nextMs = Date.UTC(y, m - 1, d) + interval * 864e5;
  const due = new Date(nextMs).toISOString().slice(0, 10);
  return Object.assign({}, kart, {ef, reps, interval, due, lastReview: bugun});
}

/**
 * Vadesi gelen tekrar kartlarını döndürür.
 * @param {Array<{due?: string}>} kartlar
 * @param {string=} bugunIso
 */
function kartVadesiGelen(kartlar, bugunIso){
  const bugun = /^\d{4}-\d{2}-\d{2}$/.test(String(bugunIso || ""))
    ? String(bugunIso)
    : (typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10));
  return (kartlar || []).filter(k => k && (!k.due || String(k.due) <= bugun));
}

/** @returns {Object<string, Array<any>>} */
function calismaKartlarOku(){
  try{
    const ham = localStorage_get("calismaKartlar");
    const v = ham ? JSON.parse(ham) : {};
    return v && typeof v === "object" ? v : {};
  }catch(e){ return {}; }
}

/** @param {Object<string, Array<any>>} veri */
function calismaKartlarYaz(veri){
  try{ localStorage_set("calismaKartlar", JSON.stringify(veri || {})); }catch(e){}
}

function calismaDersKartlari(ders){
  const tum = calismaKartlarOku();
  return Array.isArray(tum[ders]) ? tum[ders] : [];
}

function calismaDersGorselleri(ders){
  const term = calismaDonemAnahtari();
  const dk = (calismaMetaOku()[term] || {})[ders];
  /** @type {Array<{id: string, week: number, name: string, mime: string}>} */
  const out = [];
  if(!dk || !dk.weeks) return out;
  Object.entries(dk.weeks).forEach(([hk, w]) => {
    (w && w.dosyalar || []).filter(d => d && d.kind === "gorsel").forEach(d => {
      out.push({id: d.id, week: Number(hk), name: d.name, mime: d.mime});
    });
  });
  return out;
}

/**
 * Kişisel veri (transkript/not/öğrenci kimliği/çalışma durumu) içermeyen ders çalışma paketi oluşturur.
 * @param {string} ders
 * @param {{weeks?: Object<string, any>}} meta
 * @param {Array<any>} dosyalar
 * @param {Array<any>} kartlar
 */
function calismaDersPaketiOlustur(ders, meta, dosyalar, kartlar){
  const temizDers = String(ders || "").trim();
  /** @type {Object<string, {durum: string, konu: string, not: string, dosyalar: Array<any>}>} */
  const weeks = {};
  const hamWeeks = (meta && meta.weeks) || {};
  Object.entries(hamWeeks).forEach(([hk, w]) => {
    if(!w || typeof w !== "object") return;
    const wDosyalar = Array.isArray(w.dosyalar) ? w.dosyalar.filter(d => d && d.id).map(d => ({
      id: String(d.id),
      name: String(d.name || "dosya").slice(0, 160),
      mime: String(d.mime || "application/octet-stream").slice(0, 120),
      kind: String(d.kind || dosyaTuruBelirle(d.name, d.mime)),
      size: Number(d.size) || 0,
      tag: CALISMA_ETIKETLER[d.tag] ? d.tag : "not",
      aciklama: String(d.aciklama || "").slice(0, 120),
    })) : [];
    const konu = String(w.konu || "").slice(0, 120);
    const not = String(w.not || "").slice(0, 2000);
    if(konu || not || wDosyalar.length){
      weeks[String(hk)] = {durum: "yok", konu, not, dosyalar: wDosyalar};
    }
  });
  const paketDosyalar = (dosyalar || []).filter(d => d && d.id && d.dataB64 && (!d.course || d.course === temizDers)).map(d => ({
    id: String(d.id),
    week: Number(d.week) || 0,
    name: String(d.name || "dosya").slice(0, 160),
    mime: String(d.mime || "application/octet-stream").slice(0, 120),
    size: Number(d.size) || 0,
    dataB64: String(d.dataB64),
  }));
  const paketKartlar = (kartlar || []).filter(k => k && (k.on || k.arka)).map(k => ({
    id: String(k.id || ("pk-" + Math.random().toString(36).slice(2, 10))),
    week: Number(k.week) || 1,
    on: String(k.on || "").slice(0, 500),
    arka: String(k.arka || "").slice(0, 1000),
    gorselId: k.gorselId ? String(k.gorselId) : "",
    ortu: !!k.ortu,
  }));
  return {
    tur: "itucap-ders-paketi",
    surum: 1,
    course: temizDers,
    tarih: new Date().toISOString().slice(0, 10),
    weeks,
    dosyalar: paketDosyalar,
    kartlar: paketKartlar,
  };
}

/**
 * Ders çalışma paketini mevcut hafta/kart verilerine zarar vermeden birleştirir.
 * @param {any} paket
 * @param {Object<string, any>=} hedefHaftalar
 * @param {Array<any>=} hedefKartlar
 */
function calismaDersPaketiUygula(paket, hedefHaftalar, hedefKartlar){
  if(!paket || paket.tur !== "itucap-ders-paketi" || paket.surum !== 1
     || typeof paket.course !== "string" || !paket.course.trim()){
    throw new Error("Geçersiz ders çalışma paketi.");
  }
  const course = paket.course.trim();
  /** @type {Object<string, any>} */
  const weeks = {};
  Object.entries(hedefHaftalar || {}).forEach(([hk, w]) => {
    if(w && typeof w === "object"){
      weeks[hk] = {
        durum: w.durum || "yok",
        konu: w.konu || "",
        not: w.not || "",
        dosyalar: Array.isArray(w.dosyalar) ? w.dosyalar.map(x => Object.assign({}, x)) : [],
      };
    }
  });
  let eklenenHafta = 0, eklenenDosya = 0, eklenenKart = 0;
  Object.entries(paket.weeks || {}).forEach(([hk, w]) => {
    if(!w || typeof w !== "object") return;
    if(!weeks[hk]){
      weeks[hk] = {durum: "yok", konu: "", not: "", dosyalar: []};
      eklenenHafta++;
    }
    const hw = weeks[hk];
    if(w.konu && !hw.konu) hw.konu = String(w.konu).slice(0, 120);
    if(w.not && !hw.not) hw.not = String(w.not).slice(0, 2000);
    const gor = new Set((hw.dosyalar || []).map(x => x.id));
    (w.dosyalar || []).forEach(d => {
      if(d && d.id && !gor.has(d.id)){
        gor.add(d.id);
        hw.dosyalar.push({
          id: String(d.id),
          name: String(d.name || "dosya").slice(0, 160),
          mime: String(d.mime || "application/octet-stream").slice(0, 120),
          kind: String(d.kind || dosyaTuruBelirle(d.name, d.mime)),
          size: Number(d.size) || 0,
          tag: CALISMA_ETIKETLER[d.tag] ? d.tag : "not",
          aciklama: String(d.aciklama || "").slice(0, 120),
          ts: String(d.ts || ""),
        });
        eklenenDosya++;
      }
    });
  });

  const kartlar = Array.isArray(hedefKartlar) ? hedefKartlar.map(k => Object.assign({}, k)) : [];
  const kartId = new Set(kartlar.map(k => k.id));
  const kartMetin = new Set(kartlar.map(k => `${k.on || ""}\n${k.arka || ""}`));
  (paket.kartlar || []).forEach(k => {
    if(!k || (!k.on && !k.arka)) return;
    const id = String(k.id || ("pk-" + Math.random().toString(36).slice(2, 10)));
    const sig = `${k.on || ""}\n${k.arka || ""}`;
    if(kartId.has(id) || kartMetin.has(sig)) return;
    kartId.add(id);
    kartMetin.add(sig);
    kartlar.push({
      id,
      week: Number(k.week) || 1,
      on: String(k.on || "").slice(0, 500),
      arka: String(k.arka || "").slice(0, 1000),
      gorselId: k.gorselId ? String(k.gorselId) : "",
      ortu: !!k.ortu,
      ef: 2.5,
      reps: 0,
      interval: 0,
      due: "",
    });
    eklenenKart++;
  });
  return {course, weeks, kartlar, eklenenHafta, eklenenDosya, eklenenKart};
}

async function calismaDersPaketiIndir(ders){
  const term = calismaDonemAnahtari();
  const dk = (calismaMetaOku()[term] || {})[ders] || {weeks: {}};
  const dosyalar = [];
  for(const [hk, w] of Object.entries(dk.weeks || {})){
    for(const d of (w.dosyalar || [])){
      const blob = await calismaBlobOku(d.id, d.mime);
      if(!blob) continue;
      const u8 = new Uint8Array(await blob.arrayBuffer());
      dosyalar.push({
        id: d.id, course: ders, week: Number(hk),
        name: d.name, mime: d.mime, size: u8.byteLength, dataB64: _u8ToB64(u8),
      });
    }
  }
  const paket = calismaDersPaketiOlustur(ders, dk, dosyalar, calismaDersKartlari(ders));
  const blob = new Blob([JSON.stringify(paket)], {type: "application/json"});
  if(!await dosyaKaydet(blob, `itucap-paket-${ders.replace(/[^a-zA-Z0-9_-]+/g, "-")}.json`)) return;
  const el = $("#calismaIslemDurum");
  if(el) el.textContent = `${ders} çalışma paketi indirildi (${dosyalar.length} dosya, ${paket.kartlar.length} kart).`;
}

async function calismaDersPaketiYukle(dosya){
  const el = $("#calismaIslemDurum");
  let paket;
  try{ paket = JSON.parse(await dosya.text()); }
  catch(e){ if(el) el.textContent = "Ders paketi okunamadı (geçersiz JSON)."; return; }
  let res;
  try{
    const term = calismaDonemAnahtari();
    const tumMeta = calismaMetaOku();
    const donem = tumMeta[term] || (tumMeta[term] = {});
    const mevcutDers = (donem[paket.course] && donem[paket.course].weeks) || {};
    const tumKart = calismaKartlarOku();
    res = calismaDersPaketiUygula(paket, mevcutDers, tumKart[paket.course] || []);
    donem[res.course] = {weeks: res.weeks};
    calismaMetaKaydet();
    tumKart[res.course] = res.kartlar;
    calismaKartlarYaz(tumKart);
  }catch(err){
    if(el) el.textContent = err && err.message ? err.message : "Geçersiz ders paketi.";
    return;
  }
  let yuklenen = 0;
  for(const f of (paket.dosyalar || [])){
    if(!f || !f.id || !f.dataB64) continue;
    try{
      const bytes = _b64ToU8(f.dataB64);
      if(bytes.byteLength <= CALISMA_TEK_SINIR){
        await calismaBlobKaydet({
          id: String(f.id), term: calismaDonemAnahtari(), course: res.course,
          week: Number(f.week) || 0, name: String(f.name || "dosya"),
          mime: String(f.mime || "application/octet-stream"), bytes,
        });
        yuklenen++;
      }
    }catch(e){}
  }
  CALISMA_AKTIF_DERS = res.course;
  renderCalisma(); renderSaved(); raySayilari();
  if(el) el.textContent = `${res.course} paketi yüklendi (${yuklenen} dosya, ${res.eklenenKart} kart).`;
}

function calismaKartEkleDialog(ders){
  const gorseller = calismaDersGorselleri(ders);
  openDialog(`
    <div class="eyebrow">${esc(ders)}</div>
    <h2>Yeni çalışma kartı</h2>
    <p class="modenote">Kartlar cihazınızda saklanır ve SM-2 aralıklı tekrar algoritmasıyla planlanır.</p>
    <div class="kartekleform">
      <label><span>Hafta</span>
        <select id="kartHaftaSel">${CALISMA_BOLUMLERI.map(h =>
          `<option value="${h.no}">${esc(h.ad)}</option>`).join("")}</select></label>
      <label><span>Ön yüz (soru / kavram)</span>
        <textarea id="kartOnYuz" rows="2" maxlength="500" placeholder="Örn. Laplace dönüşümünün tanımı nedir?"></textarea></label>
      <label><span>Arka yüz (cevap / formül)</span>
        <textarea id="kartArkaYuz" rows="3" maxlength="1000" placeholder="Örn. F(s) = ∫ f(t)e^(-st) dt"></textarea></label>
      ${gorseller.length ? `<label><span>Kayıtlı görsel (isteğe bağlı)</span>
        <select id="kartGorselSel">
          <option value="">Görsel yok</option>
          ${gorseller.map(g => `<option value="${esc(g.id)}">${esc(g.week + ". hafta: " + g.name)}</option>`).join("")}
        </select></label>
        <label class="mezsec"><input type="checkbox" id="kartOrtu"><span>Görsel örtüsü (cevaba kadar gizle)</span></label>` : ""}
      <div class="kartdugmeler">
        <button type="button" class="ghost primary" id="kartKaydetBtn">Kartı kaydet</button>
        <button type="button" class="ghost" data-close>İptal</button>
      </div>
    </div>`);
  const btn = $("#kartKaydetBtn");
  if(btn) btn.addEventListener("click", () => {
    const hSel = /** @type {HTMLSelectElement | null} */ ($("#kartHaftaSel"));
    const onEl = /** @type {HTMLTextAreaElement | null} */ ($("#kartOnYuz"));
    const arkaEl = /** @type {HTMLTextAreaElement | null} */ ($("#kartArkaYuz"));
    const gSel = /** @type {HTMLSelectElement | null} */ ($("#kartGorselSel"));
    const ortuEl = /** @type {HTMLInputElement | null} */ ($("#kartOrtu"));
    const on = (onEl && onEl.value || "").trim();
    const arka = (arkaEl && arkaEl.value || "").trim();
    if(!on && !arka){ say2("Ön veya arka yüz metni giriniz"); return; }
    const tum = calismaKartlarOku();
    const liste = Array.isArray(tum[ders]) ? tum[ders] : [];
    liste.push({
      id: "k-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      week: Number(hSel && hSel.value) || 1,
      on,
      arka,
      gorselId: (gSel && gSel.value) || "",
      ortu: !!(ortuEl && ortuEl.checked),
      ef: 2.5,
      reps: 0,
      interval: 0,
      due: "",
    });
    tum[ders] = liste;
    calismaKartlarYaz(tum);
    $("#detail").close();
    renderCalisma();
    say2("Çalışma kartı eklendi");
  });
}

function calismaKartCalisDialog(ders){
  const bugun = typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10);
  let hepsiMod = false;
  let acik = false;
  let idx = 0;

  const ciz = async () => {
    const tumListe = calismaDersKartlari(ders);
    const vadeListe = kartVadesiGelen(tumListe, bugun);
    const kuyruk = hepsiMod ? tumListe : vadeListe;
    const mevcut = kuyruk[idx];
    let gorselHtml = "";
    if(mevcut && mevcut.gorselId){
      const gs = calismaDersGorselleri(ders).find(x => x.id === mevcut.gorselId);
      const url = await calismaBlobUrlAl(mevcut.gorselId, gs && gs.mime);
      if(url){
        gorselHtml = mevcut.ortu && !acik
          ? `<div class="kartkapali">Görsel cevaba kadar gizlendi</div>`
          : `<div class="kartgorselwrap"><img src="${esc(url)}" alt="${esc(mevcut.on || ders)}"></div>`;
      }
    }
    const listeHtml = tumListe.length ? `<details class="fcbolum"><summary class="meta">Tüm kartlar (<span class="mono">${tumListe.length}</span>)</summary>
      <ul class="kartliste">${tumListe.map(k => `<li>
        <span><b class="mono">${k.week}. hf</b> ${esc((k.on || "").slice(0, 70))}${
          k.due ? ` <span class="meta">(${esc(k.due)})</span>` : ""}</span>
        <button type="button" class="ghost mini" data-kart-sil="${esc(k.id)}">Sil</button>
      </li>`).join("")}</ul></details>` : "";

    openDialog(`
      <div class="eyebrow">${esc(ders)} · Aralıklı tekrar</div>
      <h2>Çalışma kartları</h2>
      <div class="kartdialog">
        ${mevcut ? `
          <div class="meta">Kart <b class="mono">${idx + 1}</b> / <b class="mono">${kuyruk.length}</b> · ${mevcut.week}. hafta</div>
          <div class="kartsoru"><b>Soru:</b><div>${esc(mevcut.on || "—")}</div>${gorselHtml}</div>
          ${acik
            ? `<div class="kartcevap"><b>Cevap:</b><div>${esc(mevcut.arka || "—")}</div></div>
               <div class="kartkalite">
                 <button type="button" class="ghost mini" data-kart-kalite="0">Tekrar (1 gün)</button>
                 <button type="button" class="ghost mini" data-kart-kalite="3">Zor</button>
                 <button type="button" class="ghost primary mini" data-kart-kalite="4">İyi</button>
                 <button type="button" class="ghost mini" data-kart-kalite="5">Kolay</button>
               </div>`
            : `<div class="kartdugmeler">
                 <button type="button" class="ghost primary" id="kartCevapGoster">Cevabı göster</button>
               </div>`}
        ` : `<div class="empty">${tumListe.length
            ? `Bugün tekrar bekleyen kart kalmadı. ${vadeListe.length === 0 ? `<button type="button" class="ghost mini" id="kartTumunuCalis">Yine de tümünü çalış (${tumListe.length})</button>` : ""}`
            : `Bu ders için henüz kart eklenmemiş. <button type="button" class="ghost mini" id="kartDialogEkle">+ Kart ekle</button>`}</div>`}
        ${listeHtml}
      </div>`);

    const gBtn = $("#kartCevapGoster");
    if(gBtn) gBtn.addEventListener("click", () => { acik = true; void ciz(); });
    const tBtn = $("#kartTumunuCalis");
    if(tBtn) tBtn.addEventListener("click", () => { hepsiMod = true; acik = false; idx = 0; void ciz(); });
    const eBtn = $("#kartDialogEkle");
    if(eBtn) eBtn.addEventListener("click", () => calismaKartEkleDialog(ders));
    document.querySelectorAll("#detail [data-kart-kalite]").forEach(b =>
      b.addEventListener("click", () => {
        if(!mevcut) return;
        const kal = Number(b.getAttribute("data-kart-kalite")) || 0;
        const tum = calismaKartlarOku();
        const lst = Array.isArray(tum[ders]) ? tum[ders] : [];
        const pIdx = lst.findIndex(x => x.id === mevcut.id);
        if(pIdx >= 0){
          lst[pIdx] = kartSonrakiTekrar(lst[pIdx], kal, bugun);
          tum[ders] = lst;
          calismaKartlarYaz(tum);
        }
        acik = false;
        if(hepsiMod) idx = idx + 1;
        else idx = 0;
        renderCalisma();
        void ciz();
      }));
    document.querySelectorAll("#detail [data-kart-sil]").forEach(b =>
      b.addEventListener("click", () => {
        const kid = b.getAttribute("data-kart-sil");
        const tum = calismaKartlarOku();
        tum[ders] = (Array.isArray(tum[ders]) ? tum[ders] : []).filter(x => x.id !== kid);
        calismaKartlarYaz(tum);
        acik = false;
        idx = 0;
        renderCalisma();
        void ciz();
      }));
  };
  void ciz();
}

function calismaHedefSaat(ders){
  const m = typeof M === "function" ? M() : {};
  const ps = typeof picks === "function" ? picks() : [];
  const p = ps.find(x => x && x.cand && x.cand.course === ders);
  const cand = (p && p.cand) || ((m.candidates || []).find(c => c.course === ders));
  const ects = Number((cand && cand.ects) || (cand && cand.credits ? cand.credits * 1.75 : 5)) || 5;
  const dersDk = p && p.sec && p.sec.meetings
    ? p.sec.meetings.reduce((s, mt) => s + Math.max(0, (mt.end || 0) - (mt.start || 0)), 0)
    : 0;
  return Math.max(1, Math.round((ects * 1.8 - dersDk / 60) * 10) / 10);
}

/** @param {string=} isoDate */
function calismaHaftaAnahtari(isoDate){
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))
    ? String(isoDate)
    : (typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10));
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const gunNo = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - gunNo);
  const yilBas = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const haftaNo = Math.ceil((((dt.getTime() - yilBas.getTime()) / 864e5) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(haftaNo).padStart(2, "0")}`;
}

/** @returns {Object<string, Object<string, number>>} */
function calismaSureOku(){
  try{
    const ham = localStorage_get("calismaSure");
    const v = ham ? JSON.parse(ham) : {};
    return v && typeof v === "object" ? v : {};
  }catch(e){ return {}; }
}

/** @param {Object<string, Object<string, number>>} veri */
function calismaSureYaz(veri){
  try{ localStorage_set("calismaSure", JSON.stringify(veri || {})); }catch(e){}
}

/**
 * Haftalık çalışma süresine yeni dakika ekler (saf).
 * @param {Object<string, Object<string, number>>} veri
 * @param {string} ders
 * @param {string} haftaKey
 * @param {number} dakika
 */
function calismaSureEkle(veri, ders, haftaKey, dakika){
  const ek = Math.max(0, Number(dakika) || 0);
  /** @type {Object<string, Object<string, number>>} */
  const yeni = {};
  Object.entries(veri || {}).forEach(([h, m]) => {
    if(m && typeof m === "object") yeni[h] = Object.assign({}, m);
  });
  const hk = String(haftaKey || calismaHaftaAnahtari());
  if(!yeni[hk]) yeni[hk] = {};
  yeni[hk][ders] = (Number(yeni[hk][ders]) || 0) + ek;
  return yeni;
}

/** @param {string=} haftaKey */
function calismaHaftalikSure(haftaKey){
  const hk = haftaKey || calismaHaftaAnahtari();
  const dersler = calismaSureOku()[hk] || {};
  const toplamDakika = Object.values(dersler).reduce((s, n) => s + (Number(n) || 0), 0);
  return {hafta: hk, toplamDakika, dersler};
}

function calismaSureKaydet(ders, dakika){
  const guncel = calismaSureEkle(calismaSureOku(), ders, calismaHaftaAnahtari(), dakika);
  calismaSureYaz(guncel);
  if(typeof render === "function") render();
  renderCalisma();
}

let _POMO_MOD_DK = 25;
let _POMO_KALAN_SN = 25 * 60;
let _POMO_CALISIYOR = false;
let _POMO_TIMER = 0;

function pomoSaatMetni(sn){
  const s = Math.max(0, Math.floor(sn));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function pomoDurdur(){
  _POMO_CALISIYOR = false;
  if(_POMO_TIMER){ clearInterval(_POMO_TIMER); _POMO_TIMER = 0; }
}

function pomoArayuzGuncelle(){
  const sEl = $("#pomoSure");
  if(sEl) sEl.textContent = pomoSaatMetni(_POMO_KALAN_SN);
  const bEl = $("#pomoBaslat");
  if(bEl) bEl.textContent = _POMO_CALISIYOR ? "Duraklat" : "Başlat";
  const m25 = $("#pomoMod25");
  if(m25) m25.setAttribute("aria-pressed", _POMO_MOD_DK === 25 ? "true" : "false");
  const m50 = $("#pomoMod50");
  if(m50) m50.setAttribute("aria-pressed", _POMO_MOD_DK === 50 ? "true" : "false");
}

function pomoBaslatDuraklat(){
  if(_POMO_CALISIYOR){
    pomoDurdur();
    pomoArayuzGuncelle();
    return;
  }
  if(_POMO_KALAN_SN <= 0) _POMO_KALAN_SN = _POMO_MOD_DK * 60;
  _POMO_CALISIYOR = true;
  pomoArayuzGuncelle();
  _POMO_TIMER = window.setInterval(() => {
    _POMO_KALAN_SN -= 1;
    if(_POMO_KALAN_SN <= 0){
      const ders = CALISMA_AKTIF_DERS;
      const tamamDk = _POMO_MOD_DK;
      pomoDurdur();
      _POMO_KALAN_SN = _POMO_MOD_DK * 60;
      if(ders) calismaSureKaydet(ders, tamamDk);
      say2(`${ders || "Çalışma"} için ${tamamDk} dk tamamlandı ve kaydedildi.`);
      return;
    }
    pomoArayuzGuncelle();
  }, 1000);
}

/* ★★ FAZ 210 — SINAV KONULARI (liste 10.12.2026, madde 7).
   "Vize hazırlık" kartı boş bir kutuydu. Vize tarihi zaten Vize ve teslim
   takviminde (Faz 171), haftalar akademik takvimden, konular OBS formundan
   (Faz 196) ya da öğrencinin kendi yazdığından biliniyor. Birleşince: bu
   vizeye hangi haftalar giriyor, hangisi çalışıldı, hangisi kaldı.
   · Vize: sıradaki vize (yoksa son vize). Kapsam: bir önceki vizenin
     haftasından SONRAKİ haftadan sınav haftasından ÖNCEKİ haftaya kadar.
     Sınav haftasının konusu kapsamda sayılmıyor (o hafta işleniyor).
   · Final: 1–14. haftalar; son vizeden sonraki haftalar işaretli.
   Kapsam bir TAHMİN: hoca aksini söyleyebilir; kart bunu yazıyor. */
/** Saf: {tur, tarih, sinavHaftasi, haftalar: [{no, konu, kaynak, durum, vizedenSonra}]} ya da
    {tur, eksik: "tarih"|"takvim"}.
    @param {{tur:string, tarihler:string[], araliklar:Object<string,{bas:string,son:string}>,
             bugun:string, obs:Object<string,string>, kendi:Object<string,{konu?:string,durum?:string}>}} o */
function sinavKapsami(o){
  const nolar = Object.keys(o.araliklar || {}).map(Number).filter(n => n >= 1 && n <= 14).sort((a, b) => a - b);
  if(!nolar.length) return {tur: o.tur, eksik: "takvim"};
  /** Tarihin düştüğü hafta: o haftanın pazartesisinden bir sonrakinin pazartesisine. */
  const haftasi = (iso) => {
    let bulunan = 0;
    for(const n of nolar) if(o.araliklar[n].bas <= iso) bulunan = n;
    return bulunan;
  };
  const tarihler = [...(o.tarihler || [])].filter(Boolean).sort();
  const satir = (no, sonra) => {
    const k = (o.kendi || {})[no] || {};
    const kendiKonu = (k.konu || "").trim();
    const obs = (o.obs || {})[no] || "";
    return {no, konu: kendiKonu || obs, kaynak: kendiKonu ? "kendi" : obs ? "obs" : "",
            durum: k.durum || "yok", vizedenSonra: !!sonra};
  };
  if(o.tur === "final"){
    const son = tarihler.length ? haftasi(tarihler[tarihler.length - 1]) : 0;
    return {tur: "final", tarih: "", sinavHaftasi: 0,
            haftalar: nolar.map(n => satir(n, son && n >= son))};
  }
  if(!tarihler.length) return {tur: "vize", eksik: "tarih"};
  let i = tarihler.findIndex(t => t >= o.bugun);
  if(i < 0) i = tarihler.length - 1;
  const sinavHaftasi = haftasi(tarihler[i]);
  const onceki = i > 0 ? haftasi(tarihler[i - 1]) : 0;
  if(!sinavHaftasi) return {tur: "vize", eksik: "takvim"};
  return {tur: "vize", tarih: tarihler[i], sinavHaftasi,
          haftalar: nolar.filter(n => n > onceki && n < sinavHaftasi).map(n => satir(n, false))};
}
function sinavKapsamHTML(ders, no, araliklar, obsKonu){
  const tur = no === 15 ? "vize" : "final";
  const tarihler = (typeof kisiselTarihler === "function" ? kisiselTarihler() : [])
    .filter(x => x.course === ders && x.kind === "vize").map(x => x.date);
  /** @type {Object<string, {konu?: string, durum?: string}>} */
  const kendi = {};
  for(let n = 1; n <= 14; n++) kendi[n] = calismaHaftaKaydi(ders, n, false);
  const k = sinavKapsami({tur, tarihler, araliklar, bugun: devamBugunIso(), obs: obsKonu, kendi});
  if(k.eksik === "takvim")
    return `<div class="sinavkapsam meta">Bu dönemin akademik takvimi bilinmediği için sınav haftaları hesaplanamıyor.</div>`;
  if(k.eksik === "tarih")
    return `<div class="sinavkapsam meta">Vize tarihini ekleyince bu vizeye giren haftalar ve konuları burada listelenir.
      <button type="button" class="ghost mini" data-sinav-takvim="1">Vize tarihi ekle</button></div>`;
  const cal = k.haftalar.filter(h => h.durum === "calisildi").length;
  const baslik = tur === "vize"
    ? `${isoToDmy(k.tarih)} vizesi: ${k.haftalar.length} hafta`
    : `Final: ${k.haftalar.length} hafta`;
  return `<div class="sinavkapsam">
    <div class="sinavkapsambas"><b>${esc(baslik)}</b>
      <span class="meta">${esc(`${cal} / ${k.haftalar.length} çalışıldı`)}</span></div>
    ${k.haftalar.length && !k.haftalar.some(h => h.konu || h.durum !== "yok") ? `<div class="meta">Aşağıdaki haftalara konu ya da durum girdikçe sınava giren konular burada toplanır.</div>`
    : k.haftalar.length ? `<ul class="sinavkapsamliste">${k.haftalar.map(h => `<li class="${esc(h.durum)}">
      <span class="mono">${esc(`${h.no}. hafta`)}</span>
      <span${h.kaynak === "obs" ? ' class="obs" data-cevirme title="OBS ders planındaki konu"' : ""}>${
        h.konu ? esc(h.konu) : `<span class="meta">konu girilmemiş</span>`}</span>
      ${h.vizedenSonra ? `<span class="chip">vizeden sonra</span>` : ""}
      <span class="calismadurum ${esc(h.durum)}">${esc(CALISMA_DURUMLAR[h.durum] || CALISMA_DURUMLAR.yok)}</span>
    </li>`).join("")}</ul>` : `<div class="meta">Sınav haftasından önce bu vizeye kalan hafta yok.</div>`}
    <div class="meta">Kapsam haftalara göre tahmindir; dersin hocası başka bir kapsam duyurabilir.</div>
  </div>`;
}

/** Kaynak satırı ve (birden çok dönem varsa) dönem seçici. */
function calismaDonemSecici(donemler, donem, kaynak){
  $("#calismaKaynak").innerHTML = (donemler.length > 1 ? `<label class="calismadonem"><span>Dönem</span>
      <select id="calismaDonemSec">${donemler.map(t =>
        `<option value="${esc(t)}"${t === donem ? " selected" : ""}>${esc(calismaDonemAdi(t))}</option>`).join("")}</select></label>` : "")
    + (kaynak !== "program" ? `<span>Kaydedilen programdaki dersler.</span>`
    : `<span>Kaydedilmiş program yok; haftalık programdaki dersler gösteriliyor.</span>`
      + (dersleriBilinmiyor() ? ` ${derslerimDugme("ghost mini")}` : ""))
    + takvimEksikNotu(donem);
  const ds = $("#calismaDonemSec");
  if(ds) ds.addEventListener("change", () => {
    CALISMA_DONEM = ds.value; CALISMA_AKTIF_DERS = "";
    renderCalisma();
    const yeni = $("#calismaDonemSec");
    if(yeni) yeni.focus();
  });
}

function renderCalisma(){
  const sec = $("#calismaSection");
  if(!sec) return;
  const {kaynak, liste} = calismaDersleri();
  const donemler = calismaDonemleri(), donem = calismaDonemAnahtari();
  const gizli = !liste.length && donemler.length < 2;
  if(sec.hidden !== gizli){
    sec.hidden = gizli;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(gizli){
    $("#calismaDersSec").innerHTML = "";
    $("#calismaBody").innerHTML = "";
    return;
  }
  calismaDonemSecici(donemler, donem, kaynak);
  if(!liste.length){                                  // Faz 253: dönem seçici yine duruyor
    $("#calismaDersSec").innerHTML = "";
    $("#calismaBody").innerHTML = `<div class="empty">Bu dönem için kaydedilmiş program ya da not yok.</div>`;
    return;
  }
  if(!CALISMA_AKTIF_DERS || !liste.some(x => x.cand.course === CALISMA_AKTIF_DERS))
    CALISMA_AKTIF_DERS = calismaIlkDers(liste);
  const aktifDers = CALISMA_AKTIF_DERS;
  const araliklar = calismaHaftaAraliklari(calismaDonemAnahtari());
  const acikHaftalar = calismaAcikSet(aktifDers, araliklar);
  /* Faz 196 — OBS katalog formundaki haftalık konular (yoksa bir kez sorulur). */
  const katalogVeri = dersIcerikHafiza(aktifDers);
  if(katalogVeri === undefined)
    dersIcerigiAl(aktifDers).then(v => { if(v && v.dolu && CALISMA_AKTIF_DERS === aktifDers) renderCalisma(); });
  const katalogKonu = dersIcerikKonulari(katalogVeri);
  const bosKonu = CALISMA_BOLUMLERI.filter(h => katalogKonu[h.no] &&
    !(calismaHaftaKaydi(aktifDers, h.no, false).konu || "").trim()).length;

  $("#calismaDersSec").innerHTML = liste.map(p => {
    const k = p.cand.course;
    const oz = calismaDersOzet(k);
    const secili = k === aktifDers;
    const ton = typeof tonStil === "function" ? tonStil(k, p.cand.role || "ANADAL") : "";
    return `<button type="button" class="calismadersbtn${p.cand.role === "ANADAL" ? "" : " ikinci"}"
      data-calisma-sec-ders="${esc(k)}" aria-pressed="${secili}" style="${ton}">
      <span class="calismadersrenk" aria-hidden="true"></span>
      <span class="calismadersmetin"><b class="mono">${esc(k)}</b>${
        p.cand.name ? `<span class="calismadersad">${esc(p.cand.name)}</span>` : ""}</span>
      ${oz.dosyaSayisi ? `<span class="chip mono">${oz.dosyaSayisi}</span>` : ""}
    </button>`;
  }).join("");

  const dersOz = calismaDersOzet(aktifDers);
  const yuzde = Math.round(100 * dersOz.calisilanHafta / 14);
  const bugunIso = typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10);
  const dersKart = calismaDersKartlari(aktifDers);
  const vadeKart = kartVadesiGelen(dersKart, bugunIso);
  const haftaSure = calismaHaftalikSure();
  const dersDk = Number((haftaSure.dersler || {})[aktifDers]) || 0;
  const dersSa = +(dersDk / 60).toFixed(1);
  const hedefSa = calismaHedefSaat(aktifDers);
  const filtreBtn = (k, ad) => `<button type="button" data-calisma-filtre="${k}"
    aria-pressed="${CALISMA_FILTRE === k}">${ad}</button>`;
  const suzuyor = !!(CALISMA_ARAMA || CALISMA_FILTRE !== "hepsi");
  const aracHTML = `
    <div class="calismaozetbar">
      <div class="calismaozetmetin">
        <span><b class="mono">${dersOz.calisilanHafta}</b> / 14 hafta çalışıldı</span>
        ${dersOz.gorselSayisi ? `<span aria-hidden="true">·</span><span><b class="mono">${dersOz.gorselSayisi}</b> görsel</span>` : ""}
        ${dersOz.belgeSayisi ? `<span aria-hidden="true">·</span><span><b class="mono">${dersOz.belgeSayisi}</b> dosya</span>` : ""}
        ${dersOz.toplamBayt ? `<span aria-hidden="true">·</span><span class="mono">${esc(boyutFormatla(dersOz.toplamBayt))}</span>` : ""}
      </div>
      <div class="calismailerleme" role="img" aria-label="Haftalık çalışma ilerlemesi %${yuzde}"><i style="width:${yuzde}%"></i></div>
    </div>
    <div class="kartbar">
      <div class="meta">${dersKart.length ? `<b class="mono">${vadeKart.length}</b> kart tekrara hazır · <span class="mono">${dersKart.length}</span> toplam kart` : "Tekrar kartınız yok"}</div>
      <div class="kartdugmeler">
        ${dersKart.length ? `<button type="button" class="ghost mini" id="calismaKartCalis">Kart çalış</button>` : ""}
        <button type="button" class="ghost mini" id="calismaKartEkle">+ Kart ekle</button>
      </div>
    </div>
    <div class="pomodorobar">
      <div>
        <span class="pomodorosure mono" id="pomoSure">${esc(pomoSaatMetni(_POMO_KALAN_SN))}</span>
        <span class="meta"> · Bu hafta: <b class="mono">${dersSa}</b> sa / ≈ <b class="mono">${hedefSa}</b> sa hedef</span>
      </div>
      <div class="pomodorodugme">
        <div class="radios" role="group" aria-label="Pomodoro süresi">
          <button type="button" id="pomoMod25" aria-pressed="${_POMO_MOD_DK === 25 ? "true" : "false"}">25 dk</button>
          <button type="button" id="pomoMod50" aria-pressed="${_POMO_MOD_DK === 50 ? "true" : "false"}">50 dk</button>
        </div>
        <button type="button" class="ghost mini" id="pomoBaslat">${_POMO_CALISIYOR ? "Duraklat" : "Başlat"}</button>
        <button type="button" class="ghost mini" id="pomoSifirla">Sıfırla</button>
        <button type="button" class="ghost mini" id="pomoHizliEkle">+25 dk</button>
      </div>
    </div>
    <details class="calismadaha" id="calismaDaha"${suzuyor || CALISMA_DAHA ? " open" : ""}><summary>Haftalarda ara, dışa aktar, paylaş</summary>
      <div class="calismasuzbar">
      <div class="radios" role="group" aria-label="Haftaları süz">
        ${filtreBtn("hepsi", "Tümü")}
        ${filtreBtn("dosyali", "Dosyası olanlar")}
        ${filtreBtn("gorselli", "Görselli")}
        ${filtreBtn("calisildi", "Çalışıldı")}
        ${filtreBtn("tekrar", "Tekrar edilecek")}
      </div>
      <input type="search" id="calismaAra" value="${esc(CALISMA_ARAMA)}"
        aria-label="Haftalık not ve dosyalarda ara"
        placeholder="Konu, not veya dosya adı ara">
      <label class="tickbox"><input type="checkbox" id="calismaSikistir"${
        CALISMA_SIKISTIR ? " checked" : ""}> Büyük görselleri küçült (&gt;1.5 MB)</label>
      <div class="calismaarsivdugmeler">
        <button type="button" class="ghost mini" id="calismaTumAc">Tümünü aç</button>
        <button type="button" class="ghost mini" id="calismaTumKapat">Tümünü daralt</button>
        ${bosKonu ? `<button type="button" class="ghost mini" id="calismaKonuDoldur"
          title="Boş konu alanlarına OBS ders katalog formundaki haftalık konular yazılır">Konuları OBS'den doldur</button>` : ""}
        <button type="button" class="ghost mini" id="calismaArsivIndir">Arşiv indir</button>
        <button type="button" class="ghost mini" id="calismaArsivYukle">Arşiv yükle…</button>
        <button type="button" class="ghost mini" id="calismaPaketIndir">Ders paketini paylaş</button>
        <button type="button" class="ghost mini" id="calismaPaketYukle">Paket içe aktar…</button>
      </div>
    </div>
    </details>
    <div class="meta" id="calismaIslemDurum" role="status" aria-live="polite"></div>`;

  const haftalar = CALISMA_BOLUMLERI.filter(h =>
    calismaHaftaEslesirMi(calismaHaftaKaydi(aktifDers, h.no, false), h.ad, CALISMA_FILTRE, CALISMA_ARAMA));

  const odak = suzuyor ? null : calismaOdakBolumu(araliklar);
  const haftaHTML = h => {
    const w = calismaHaftaKaydi(aktifDers, h.no, false);
    const aralik = araliklar[h.no];
    const durum = w.durum || "yok";
    const acik = acikHaftalar.has(h.no) || suzuyor;
    const ozMetin = calismaHaftaDurumMetni(w);
    const gorseller = (w.dosyalar || []).filter(d => d.kind === "gorsel");
    const belgeler = (w.dosyalar || []).filter(d => d.kind !== "gorsel");
    const durumBtn = (k, ad) => `<button type="button" class="ghost mini" data-calisma-durum="${k}"
      aria-pressed="${durum === k}">${ad}</button>`;
    return `<details class="calismahafta"${acik ? " open" : ""} data-calisma-hafta="${h.no}"${
      CALISMA_SURUKLE_HAFTA === h.no ? ' data-surukle="1"' : ""}>
      <summary class="calismahaftabas">
        <span class="calismahaftabasl">
          <b>${esc(h.ad)}</b>
          ${aralik ? `<span class="calismatarih mono">${esc(aralik.yazi)}</span>` : ""}
          ${aralik && aralik.buHafta ? `<span class="chip seal">bu hafta</span>` : ""}
          ${w.konu ? `<span class="calismakonucip">${esc(w.konu)}</span>`
            : katalogKonu[h.no] ? `<span class="calismakonucip katalog" data-cevirme title="OBS ders planındaki konu">${esc(katalogKonu[h.no])}</span>` : ""}
        </span>
        <span class="calismahaftasag">
          <span class="calismasay meta">${esc(ozMetin)}</span>
          <span class="calismadurum ${esc(durum)}">${esc(CALISMA_DURUMLAR[durum] || CALISMA_DURUMLAR.yok)}</span>
        </span>
      </summary>
      <div class="calismahaftaic">
        ${h.no >= 15 ? sinavKapsamHTML(aktifDers, h.no, araliklar, katalogKonu) : ""}
        <div class="calismahaftaust">
          <div class="calismadurumgrup" role="group" aria-label="${esc(h.ad)} çalışma durumu">
            ${durumBtn("yok", "Başlanmadı")}
            ${durumBtn("calisildi", "Çalışıldı ✓")}
            ${durumBtn("tekrar", "Tekrar edilecek")}
          </div>
          <label class="calismakonu"><span>Konu</span>
            <input type="text" data-calisma-konu="${h.no}" maxlength="120"
              value="${esc(w.konu || "")}" placeholder="Örn. Ağaç yapıları, Laplace dönüşümü"></label>
        </div>
        <label class="calismanot"><span>Çalışma notu</span>
          <textarea rows="2" data-calisma-not="${h.no}" maxlength="2000"
            placeholder="Önemli formüller, vurgulanan noktalar, kaynak sayfaları…">${esc(w.not || "")}</textarea></label>
        <div class="calismaeklebar">
          <select data-calisma-tur="${h.no}" aria-label="${esc(h.ad)} materyal türü">
            ${Object.entries(CALISMA_ETIKETLER).map(([k, ad]) =>
              `<option value="${k}">${esc(ad)}</option>`).join("")}
          </select>
          <input type="text" data-calisma-aciklama="${h.no}" maxlength="120"
            aria-label="${esc(h.ad)} dosya açıklaması"
            placeholder="Kısa açıklama (isteğe bağlı, ör. Salı tahtası)">
          <input type="file" multiple hidden data-calisma-girdi="${h.no}">
          <button type="button" class="ghost mini" data-calisma-sec="${h.no}">Görsel / dosya ekle</button>
          <span class="meta calismabiraknot">Dosyaları buraya sürükleyebilir veya ekran görüntüsünü yapıştırabilirsiniz (Ctrl+V).</span>
        </div>
        ${gorseller.length ? `<div class="calismagaleri">${gorseller.map(d => `
          <figure class="calismagorsel" data-calisma-kart="${esc(d.id)}">
            <button type="button" class="calismatumbbtn" data-calisma-onizle="${esc(d.id)}"
              aria-label="${esc(d.name)} görselini büyüt">
              <img class="calismatumb yukleniyor" data-calisma-img="${esc(d.id)}"
                data-calisma-mime="${esc(d.mime)}" alt="${esc(d.aciklama || d.name)}">
            </button>
            <figcaption class="calismagorselalt">
              <div class="calismagorselad" title="${esc(d.name)}">${esc(d.name)}</div>
              <div class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span></div>
              ${d.aciklama ? `<div class="calismaack">${esc(d.aciklama)}</div>` : ""}
              <div class="calismagorseldugme">
                <button type="button" class="ghost mini" data-calisma-indir="${esc(d.id)}">İndir</button>
                <button type="button" class="ghost mini" data-calisma-sil="${esc(d.id)}">Sil</button>
              </div>
            </figcaption>
          </figure>`).join("")}</div>` : ""}
        ${belgeler.length ? `<ul class="calismadosyaliste">${belgeler.map(d => `
          <li class="calismadosya" data-calisma-kart="${esc(d.id)}">
            <span class="calismaturrozet mono">${esc(CALISMA_TUR_AD[d.kind] || CALISMA_TUR_AD.belge)}</span>
            <span class="calismadosyabilgi">
              <b class="calismadosyaad">${esc(d.name)}</b>
              <span class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span>${
                d.aciklama ? ` · ${esc(d.aciklama)}` : ""}</span>
            </span>
            <span class="calismadosyadugmeler">
              ${d.kind === "pdf" || d.kind === "metin"
                ? `<button type="button" class="ghost mini" data-calisma-belge="${esc(d.id)}">Önizle</button>` : ""}
              <button type="button" class="ghost mini" data-calisma-indir="${esc(d.id)}">İndir</button>
              <button type="button" class="ghost mini" data-calisma-sil="${esc(d.id)}">Sil</button>
            </span>
          </li>`).join("")}</ul>` : ""}
      </div>
    </details>`;
  };
  const oteki = haftalar.filter(h => h.no !== odak);
  $("#calismaBody").innerHTML = (odak === null ? "" : `<div class="calismaliste calismaodak">${haftalar.filter(h => h.no === odak).map(haftaHTML).join("")}</div>`)
    + `<div id="calismaArac" class="calismaarac">${aracHTML}</div>`
    + (!haftalar.length ? `<div class="empty">Süzgece uyan hafta bulunmamaktadır.</div>`
      : `${suzuyor ? "" : `<h3 class="calismaoteki">${odak === null ? "Haftalar" : "Öteki haftalar"}</h3>`}<div class="calismaliste">${oteki.map(haftaHTML).join("")}</div>`);
  calismaGorselleriYukle();
}

document.addEventListener("click", async ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  /* Faz 210 — vize tarihi yoksa takvim penceresi. */
  if(ev.target.closest("[data-sinav-takvim]")){ takvimDialog(); return; }
  const secDers = ev.target.closest("[data-calisma-sec-ders]");
  if(secDers){
    CALISMA_AKTIF_DERS = secDers.dataset.calismaSecDers;
    renderCalisma();
    return;
  }
  const fBtn = ev.target.closest("[data-calisma-filtre]");
  if(fBtn){
    CALISMA_FILTRE = fBtn.dataset.calismaFiltre || "hepsi";
    renderCalisma();
    return;
  }
  if(ev.target.closest("#calismaKonuDoldur")){        // Faz 196
    const n = calismaKonulariDoldur(CALISMA_AKTIF_DERS);
    renderCalisma();
    say2(`${n} haftanın konusu OBS ders planından yazıldı.`);
    return;
  }
  const tumAc = ev.target.closest("#calismaTumAc");
  if(tumAc){
    const s = calismaAcikSet(CALISMA_AKTIF_DERS, {});
    CALISMA_BOLUMLERI.forEach(h => s.add(h.no));
    renderCalisma();
    return;
  }
  const tumKapat = ev.target.closest("#calismaTumKapat");
  if(tumKapat){
    calismaAcikSet(CALISMA_AKTIF_DERS, {}).clear();
    renderCalisma();
    return;
  }
  const arsivIndir = ev.target.closest("#calismaArsivIndir");
  if(arsivIndir){
    await calismaArsivIndir();
    return;
  }
  const arsivYukle = ev.target.closest("#calismaArsivYukle");
  if(arsivYukle){
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json,.json"; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if(f) await calismaArsivYukle(f);
    });
    inp.click();
    return;
  }
  if(ev.target.closest("#calismaPaketIndir")){
    await calismaDersPaketiIndir(CALISMA_AKTIF_DERS);
    return;
  }
  if(ev.target.closest("#calismaPaketYukle")){
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json,.json"; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if(f) await calismaDersPaketiYukle(f);
    });
    inp.click();
    return;
  }
  if(ev.target.closest("#calismaKartCalis")){
    calismaKartCalisDialog(CALISMA_AKTIF_DERS);
    return;
  }
  if(ev.target.closest("#calismaKartEkle")){
    calismaKartEkleDialog(CALISMA_AKTIF_DERS);
    return;
  }
  if(ev.target.closest("#pomoMod25")){
    _POMO_MOD_DK = 25;
    if(!_POMO_CALISIYOR) _POMO_KALAN_SN = 25 * 60;
    pomoArayuzGuncelle();
    return;
  }
  if(ev.target.closest("#pomoMod50")){
    _POMO_MOD_DK = 50;
    if(!_POMO_CALISIYOR) _POMO_KALAN_SN = 50 * 60;
    pomoArayuzGuncelle();
    return;
  }
  if(ev.target.closest("#pomoBaslat")){
    pomoBaslatDuraklat();
    return;
  }
  if(ev.target.closest("#pomoSifirla")){
    pomoDurdur();
    _POMO_KALAN_SN = _POMO_MOD_DK * 60;
    pomoArayuzGuncelle();
    return;
  }
  if(ev.target.closest("#pomoHizliEkle")){
    if(CALISMA_AKTIF_DERS){
      calismaSureKaydet(CALISMA_AKTIF_DERS, 25);
      say2(`${CALISMA_AKTIF_DERS} için 25 dk çalışma kaydedildi.`);
    }
    return;
  }
  const kart = ev.target.closest("[data-calisma-hafta]");
  if(!kart) return;
  const haftaNo = Number(kart.dataset.calismaHafta);
  const dBtn = ev.target.closest("[data-calisma-durum]");
  if(dBtn){
    calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {durum: dBtn.dataset.calismaDurum});
    calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
    return;
  }
  const secBtn = ev.target.closest("[data-calisma-sec]");
  if(secBtn){
    const inp = kart.querySelector(`[data-calisma-girdi="${haftaNo}"]`);
    if(inp) inp.click();
    return;
  }
  const w = calismaHaftaKaydi(CALISMA_AKTIF_DERS, haftaNo, false);
  const onizleBtn = ev.target.closest("[data-calisma-onizle]");
  if(onizleBtn){
    await calismaGorselOnizle(CALISMA_AKTIF_DERS, haftaNo, onizleBtn.dataset.calismaOnizle);
    return;
  }
  const belgeBtn = ev.target.closest("[data-calisma-belge]");
  if(belgeBtn){
    const d = (w.dosyalar || []).find(x => x.id === belgeBtn.dataset.calismaBelge);
    if(d) await calismaBelgeOnizle(CALISMA_AKTIF_DERS, haftaNo, d);
    return;
  }
  const indirBtn = ev.target.closest("[data-calisma-indir]");
  if(indirBtn){
    const d = (w.dosyalar || []).find(x => x.id === indirBtn.dataset.calismaIndir);
    if(d) await calismaDosyaIndir(d);
    return;
  }
  const silBtn = ev.target.closest("[data-calisma-sil]");
  if(silBtn){
    if(silBtn.dataset.onay !== "1"){
      silBtn.dataset.onay = "1";
      silBtn.textContent = "Silinsin mi?";
      return;
    }
    const id = silBtn.dataset.calismaSil;
    await calismaBlobSil(id);
    calismaDosyaMetaSil(CALISMA_AKTIF_DERS, haftaNo, id);
    renderCalisma(); renderSaved(); raySayilari();
    say2("Dosya silindi");
  }
});

document.addEventListener("change", async ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.id === "calismaSikistir"){
    CALISMA_SIKISTIR = !!ev.target.checked;
    return;
  }
  if(ev.target.matches && ev.target.matches("[data-calisma-girdi]")){
    const haftaNo = Number(ev.target.dataset.calismaGirdi);
    const dosyalar = [...(ev.target.files || [])];
    ev.target.value = "";
    await calismaDosyaYukle(CALISMA_AKTIF_DERS, haftaNo, dosyalar);
  }
});

document.addEventListener("input", ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.id === "calismaAra"){
    CALISMA_ARAMA = ev.target.value || "";
    renderCalisma();
    const el = $("#calismaAra");
    if(el){
      el.focus();
      try{ el.setSelectionRange(CALISMA_ARAMA.length, CALISMA_ARAMA.length); }catch(e){}
    }
    return;
  }
  if(ev.target.matches && (ev.target.matches("[data-calisma-konu]") || ev.target.matches("[data-calisma-not]"))){
    const kart = ev.target.closest("[data-calisma-hafta]");
    if(!kart) return;
    const haftaNo = Number(kart.dataset.calismaHafta);
    const kayit = () => {
      const konuEl = kart.querySelector(`[data-calisma-konu="${haftaNo}"]`);
      const notEl = kart.querySelector(`[data-calisma-not="${haftaNo}"]`);
      calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {
        konu: konuEl ? konuEl.value : "",
        not: notEl ? notEl.value : "",
      });
      calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
    };
    clearTimeout(_calismaNotZaman);
    _calismaNotZaman = setTimeout(kayit, 250);
  }
});
document.addEventListener("focusout", ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.matches && (ev.target.matches("[data-calisma-konu]") || ev.target.matches("[data-calisma-not]"))){
    const kart = ev.target.closest("[data-calisma-hafta]");
    if(!kart) return;
    const haftaNo = Number(kart.dataset.calismaHafta);
    clearTimeout(_calismaNotZaman);
    const konuEl = kart.querySelector(`[data-calisma-konu="${haftaNo}"]`);
    const notEl = kart.querySelector(`[data-calisma-not="${haftaNo}"]`);
    calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {
      konu: konuEl ? konuEl.value : "",
      not: notEl ? notEl.value : "",
    });
    calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
  }
});

document.addEventListener("toggle", ev => {
  const k = ev.target;
  if(k && k.id === "calismaDaha"){ CALISMA_DAHA = k.open; return; }
  if(!k || !k.matches || !k.matches("#calismaBody [data-calisma-hafta]")) return;
  if(!CALISMA_AKTIF_DERS) return;
  const s = calismaAcikSet(CALISMA_AKTIF_DERS, {});
  const no = Number(k.dataset.calismaHafta);
  if(k.open) s.add(no); else s.delete(no);
}, true);

document.addEventListener("dragover", ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k) return;
  ev.preventDefault();
  k.dataset.surukle = "1";
  CALISMA_SURUKLE_HAFTA = Number(k.dataset.calismaHafta);
});
document.addEventListener("dragleave", ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k || (ev.relatedTarget && k.contains(ev.relatedTarget))) return;
  k.removeAttribute("data-surukle");
  CALISMA_SURUKLE_HAFTA = null;
});
document.addEventListener("drop", async ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k) return;
  ev.preventDefault();
  k.removeAttribute("data-surukle");
  CALISMA_SURUKLE_HAFTA = null;
  const files = ev.dataTransfer && ev.dataTransfer.files;
  if(files && files.length)
    await calismaDosyaYukle(CALISMA_AKTIF_DERS, Number(k.dataset.calismaHafta), files);
});
document.addEventListener("paste", async ev => {
  if(typeof GORUNUM === "undefined" || GORUNUM !== "calismaSection") return;
  const items = [...((ev.clipboardData && ev.clipboardData.items) || [])];
  const gorseller = items.filter(x => x.kind === "file").map(x => x.getAsFile()).filter(Boolean);
  if(!gorseller.length) return;
  const kart = (ev.target && ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]"))
    || $("#calismaBody [data-calisma-hafta][open]")
    || $("#calismaBody [data-calisma-hafta]");
  if(!kart) return;
  ev.preventDefault();
  await calismaDosyaYukle(CALISMA_AKTIF_DERS, Number(kart.dataset.calismaHafta), gorseller, "tahta");
});

/* ★★ FAZ 236 — UYARILAR TEK KUTUDA (sadeleştirme listesi, madde 4).
   Sağ sütunda plan dışı kredi, DOLU şubeler ve tekrar alınacak dersler ayrı
   bloklar hâlinde, kredi ve lejant arasında alt alta duruyordu. Tek
   `<details>`: başlıkta sayı ve her uyarının kısa adı ("GEO 331E dolu ·
   MAT 210E tekrar") — uyarı gizlenmiyor, ayrıntısı bir tık uzakta. Açık
   kalırsa açık kalıyor (çizimler arasında `OZET_UYARI_ACIK`).
   @param {string[]} parcalar  @param {string[]} adlar */
let OZET_UYARI_ACIK = false;
function ozetUyariKutusu(parcalar, adlar){
  const govde = parcalar.filter(Boolean).join("");
  if(!govde) return "";
  const n = adlar.length || 1;
  return `<details class="ozetuyari"${OZET_UYARI_ACIK ? " open" : ""}>
    <summary><span class="ozetuyarisayi">⚠ ${n} uyarı</span>
      <span class="ozetuyariad">${adlar.map(esc).join(" · ")}</span></summary>
    <div class="ozetuyarigovde">${govde}</div></details>`;
}
document.addEventListener("toggle", ev => {
  const k = /** @type {any} */ (ev.target);
  if(k && k.matches && k.matches("#schedSummary .ozetuyari")) OZET_UYARI_ACIK = k.open;
}, true);
/* Faz 236 — "Diğer işlemler" menüsünden bir şey seçilince menü kapanıyor. */
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  const m = t && t.closest ? t.closest("#paylasMenu") : null;
  if(m && t.closest(".aracmenuliste button")) m.open = false;
  else if(!m){ const a = $("#paylasMenu[open]"); if(a) a.open = false; }
});

function render(){
  /* ★ FAZ 40 — ton dağıtımı HER ŞEYDEN ÖNCE. Haftalık program ve kaydedilen
     program aynı haritayı kullanmalı, yoksa aynı ders iki yerde iki tonda
     görünürdü. */
  tonHaritaKur([
    ...picks().map(p => [p.cand.course, p.cand.role]),
    ...((DATA.savedPicks && DATA.savedPicks.picks) || []).map(p => {
      const hit = findSection(p.course, p.crn);
      return [p.course, hit ? hit.cand.role : "ANADAL"];
    }),
  ]);
  programModunuUygula();     // Faz 296 — kayıt bitti mi, finaller mi
  renderTabs();
  renderKilitNot();          // Faz 45 — saate kilitli dersler şeridi
  renderFinaller();          // Faz 150 — programdaki derslerin final sınavları
  renderYaklasanTarihler();  // Faz 171 — yaklaşan vize ve teslim şeridi
  renderTakvim();            // Faz 171 — aylık vize/ödev/sınav takvimi (GG/AA/YYYY)
  renderDevam();             // Faz 170 — devam takibi (kayıtlı yoksa bu program)
  renderCalisma();           // Faz 178 — haftalık çalışma (kayıtlı ders dosyaları/görselleri)
  renderDevamRiskSerit();    // Faz 175 (#5) — devamsızlık riski & bugünkü hızlı işaret
  renderKontenjanFark();     // Faz 175 (#7) — kontenjan açılma farkı
  if(typeof GORUNUM !== "undefined" && GORUNUM === "bugunSection") renderBugun();   // Faz 243
  raySayilari();             // Faz 46 — raydaki sayılar kip değişince de doğru
  renderPanels();
  if(typeof renderCredits === "function") renderCredits();
  const t = totals();
  const over = DATA.maxLoad && t.load > DATA.maxLoad;
  /* ★ Plan dışı ders SAYILIYOR ama SAYILMIYOR: kredisi dönem yüküne girer
     (kayıtta da öyle), hiçbir plan şartını doldurmaz. İkisi aynı satırda
     yazmazsa kullanıcı 13 krediyi görüp "%43 → %50 olmalıydı" diye
     düşünüyor. Sessiz kalmak, farkı hataya çeviriyordu. */
  const disKredi = picks().filter(p => p.cand.role === "PLAN_DISI")
    .reduce((a, p) => a + (p.cand.credits || 0), 0);
  /* ★★ FAZ 56 — ÖZET BİR SATIR YIĞINI DEĞİL.
     Eski hâli 240px'lik sütunda yedi parçalı bir esnek satırdı ve sarınca
     "sınır 22 kredi puan 792.5" gibi birbirine yapışık okunuyordu; asıl
     soru ("sınıra ne kadar yakınım") bir hesap istiyordu. Şimdi:
       · yük ve sınır TEK bakışta — büyük sayı + ölçek (aşınca kırmızı VE
         "aşıldı" yazıyor; renk tek işaret değil),
       · DOLU şube varsa adıyla (ızgaradaki rozetin özeti),
       · lejant her ikinci programın KENDİ renginde. ⚠️ Eskiden nokta
         `var(--cap)`e sabitti: yandal öğrencisi amber bir "yandal" noktası
         görüyordu, blokları ise mavi.
       · "puan" ne olduğunu söylüyor (dokununca açıklama — Faz 51). */
  const oran = DATA.maxLoad ? Math.min(1, t.load / DATA.maxLoad) : 0;
  const cevrimici = picks().filter(p => p.sec.online).length;      // Faz 101
  const ikincil = DATA.unitLabel === "kredi"
    ? `${t.ects} AKTS` : `${t.credits} kredi`;
  const doluSube = picks().filter(p => p.sec.capacity &&
    Math.max(0, typeof p.sec.free === "number" ? p.sec.free
      : p.sec.capacity - (p.sec.enrolled || 0)) === 0);
  $("#schedSummary").innerHTML = `
    <div class="yukust"><b class="mono yuksayi${over ? " over" : ""}">${t.load}</b>
      <span>${DATA.maxLoad ? `/ <span class="mono">${DATA.maxLoad}</span> ` : ""}${
        esc(DATA.unitLabel)}</span>${over ? ' <span class="over">aşıldı</span>' : ""}</div>
    ${DATA.maxLoad ? `<div class="yuk${over ? " asti" : ""}" role="img"
      aria-label="dönem yükü ${t.load} / ${DATA.maxLoad} ${esc(DATA.unitLabel)}${
        over ? " — sınır aşıldı" : ""}"><i style="width:${(oran * 100).toFixed(0)}%"></i></div>` : ""}
    <div class="ozetsatir">${t.n} ders · ${ikincil}${
      cevrimici ? ` · ${cevrimici} çevrimiçi` : ""}</div>
    ${PRG_MOD === "final" ? "" : haftaSekli()}
    ${PRG_MOD ? "" : zorlukOzeti()}
    ${PRG_MOD === "final" ? "" : eforButcesi()}
    ${PRG_MOD ? "" : ozetUyariKutusu([disKredi ? `<div class="planout">bunun <b class="mono">${disKredi}</b>
      kredisi <b>plan dışıdır</b>; yüke sayılır, şart karşılamaz</div>` : "",
    doluSube.length ? `<div class="ozetdolu">${doluSube.map(p => {
      const b = bosSube(p.cand.course);
      return `<div class="ozetdolusatir"><span class="yerdurum dolu">dolu</span>
        <b class="mono">${esc(p.cand.course)}</b>${b
          ? ` <button class="ghost mini" data-bosa="${esc(p.cand.course)}"
              data-crn="${esc(b.crn)}">boş şubeye geç</button>
            <span class="ozetnot">CRN <span class="mono">${esc(b.crn)}</span> ·
              <span class="mono">${yerSayisi(b)}</span> boş yer · çakışmıyor</span>`
          : ` <span class="ozetnot">uygun boş şube bulunmamaktadır; kontenjanın izlenmesi önerilir</span>`}</div>`;
    }).join("")}</div>` : "",
    tekrarOzeti()], [
      ...(disKredi ? [`${disKredi} kredi plan dışı`] : []),
      ...doluSube.map(p => `${p.cand.course} dolu`),
      ...tekrarDurumu().map(x => `${x.course} tekrar`)])}
    <div class="ozetlejant">${lejantOgeleri()}
      <button type="button" class="ghost mini" id="renkAyarBtn" data-renkler>Renkler</button>
    </div>
    ${PRG_MOD ? "" : `<div class="ozetpuan"><span>öneri puanı</span> <b class="mono">${t.score}</b>
      ${bilgiDugmeHTML("ozetPuanBilgi", "Öneri puanı açıklaması")}</div>
    ${bilgiKutuHTML("ozetPuanBilgi", "Programdaki derslerin puanlarının toplamıdır (kritik yol, açtığı dersler, zorunluluk ve kontenjan). Öneriler bu sayıya göre sıralanır; tek başına bir değerlendirme notu değildir.")}
    ${tercihNotu()}`}`;
  $("#schedSummary").querySelectorAll("[data-bosa]").forEach(b =>
    b.addEventListener("click", () => choose(b.dataset.bosa, b.dataset.crn)));
  $("#schedSummary").querySelectorAll("[data-hafiflet]").forEach(b =>  // Faz 103
    b.addEventListener("click", () => removeCourse(b.dataset.hafiflet)));
  $("#schedSummary").querySelectorAll("[data-tekrar]").forEach(b =>   // Faz 73
    b.addEventListener("click", () => choose(b.dataset.tekrar, b.dataset.crn)));
  /* Faz 101 — "değiştirildi" yalnız ızgara TANINAN hiçbir programa (öneri,
     kaydedilen, alternatif) eşit değilse; "Öneriye dön" seçili öneriden
     farklıysa (kaydedilen programdan öneriye geçmenin yolu). */
  $("#editState").hidden = !!izgaraKaynagi();
  $("#reset").hidden = !edited();
  $("#reset").title = `${oneriAdi(active)} ızgaraya yüklenir (geri alınabilir)`;
  renderSaveState();
  renderFloor();
  renderGnoHedef();          // Faz 57 — seçim değişince gereken ortalama da
  renderNotSenaryo();        // Faz 71 — dönem sonu not senaryosu
  renderDonemPuan();         // Faz 172 — dönem içi puan & final hedefi
  kalmaCiz();                // Faz 75 — program değişince "yeniden hesapla"
  renderArzUyarisi();
  renderAzDers();            // Faz 325
  renderDonemUyarisi();
  renderGeri();
  renderPrintCrn();

  const cells = {}, spans = {}, timeless = [];
  /* ★ Meşgul saatler ders bloklarıyla AYNI hücre haritasına giriyor.
     Ayrı bir katman çizseydik üst üste binerlerdi; motor zaten bu saatlere
     ders koymuyor (bkz. REC.busy_sections), ızgara da öyle davranmalı. */
  (DATA.busy || []).filter(b => b.ok).forEach((b, i) => {
    const a = Math.max(0, Math.floor((b.start - T0) / STEP));
    const z = Math.min(ROWS, Math.ceil((b.end - T0) / STEP));
    if(z <= a) return;
    cells[`${b.day}-${a}`] = {busy: b, span: Math.max(1, z - a)};
    for(let r = a + 1; r < z; r++) spans[`${b.day}-${r}`] = true;
  });
  picks().forEach(p => {
    if(!p.sec.meetings.length){ timeless.push(p); return; }
    p.sec.meetings.forEach(m => {
      const a = Math.max(0, Math.floor((m.start-T0)/STEP));
      const b = Math.min(ROWS, Math.ceil((m.end-T0)/STEP));
      cells[`${m.day}-${a}`] = {p, m, span: Math.max(1, b-a)};
      for(let r=a+1; r<b; r++) spans[`${m.day}-${r}`] = true;
    });
  });

  /* ★★ FAZ 39 — IZGARA KULLANILAN ARALIĞA KIRPILIYOR.
     Ölçüm: 540px'lik ızgaranın **177px'i** (%33) alttaki boş saatlerdi —
     dersler 16:29'da bitiyor, ızgara 21:00'a kadar sürüyordu. Boş satırlar
     günü olduğundan boş gösteriyor ve mobilde ekranı yiyordu.
     ⚠️ Boş hücre BİR ÖZELLİK ("tıkla → o saate uyan dersler"), o yüzden
     saatler SİLİNMİYOR: dolu aralığın bir saat öncesi/sonrası duruyor ve
     gizlenen aralık düğmede AÇIKÇA yazıyor. */
  let ilk = ROWS, son = -1;
  for(let r = 0; r < ROWS; r++)
    for(let d = 1; d <= 5; d++)
      if(cells[`${d}-${r}`] || spans[`${d}-${r}`]){
        if(r < ilk) ilk = r;
        if(r > son) son = r;
      }
  const PAY = 60 / STEP;                    // bir saatlik pay
  let rBas = 0, rSon = ROWS;
  if(son >= 0 && !GRID_TUM){
    rBas = Math.max(0, Math.floor((ilk - PAY) / PAY) * PAY);
    rSon = Math.min(ROWS, Math.ceil((son + 1 + PAY) / PAY) * PAY);
    if(rSon - rBas < 6 * PAY) rSon = Math.min(ROWS, rBas + 6 * PAY);
  }
  const gizli = (rBas > 0 ? 1 : 0) + (rSon < ROWS ? 1 : 0);
  const aralikDugme = son < 0 ? "" : (GRID_TUM
    ? `<button class="ghost mini" id="gridKisalt">saatleri kısalt</button>`
    : (gizli ? `<button class="ghost mini" id="gridTum">tüm günü göster
         (${hhmm(T0)}–${hhmm(T1)})</button>` : ""));
  const yogunlukHtml = `<span class="gridyogun"><span>Izgara:</span>
    <span class="radios" id="gridYogunluk" role="group" aria-label="Izgara görünümü">
      <button type="button" data-yogunluk="rahat" aria-pressed="${GRID_YOGUNLUK !== "siki"}">Rahat</button>
      <button type="button" data-yogunluk="siki" aria-pressed="${GRID_YOGUNLUK === "siki"}">Sıkı</button>
    </span></span>`;
  $("#gridAralik").innerHTML = `<span class="gridaralik-sol">${aralikDugme}</span>${yogunlukHtml}`;

  let html = `<thead><tr><th></th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody>`;
  for(let r=rBas; r<rSon; r++){
    const min = T0 + r*STEP, onHour = min % 60 === 0;
    html += `<tr class="${onHour ? "hr" : "half"}"><td class="hour mono">${
      onHour ? hhmm(min) : ""}</td>`;
    for(let d=1; d<=5; d++){
      const key = `${d}-${r}`;
      if(spans[key]) continue;
      const c = cells[key];
      if(!c){
        html += `<td class="free" data-day="${d}" data-min="${min}" tabindex="0"
          role="button" aria-label="${DAYS[d-1]} ${hhmm(min)} boş — ders ekle"></td>`;
        continue;
      }
      if(c.busy){
        const btur = mesgulTurGetir(c.busy);
        const bEtiket = c.busy.label || (MESGUL_TURLERI[btur] || "meşgul");
        html += `<td rowspan="${c.span}" class="busycell"><div class="blk mesgul"
          data-busy="${esc(c.busy.raw)}" data-btur="${esc(btur)}" tabindex="0" role="button"
          title="Kaldırmak için tıklayınız">
          <b>${esc(bEtiket)}</b>
          <small class="mono">${hhmm(c.busy.start)}–${hhmm(c.busy.end)}</small>
        </div></td>`;
        continue;
      }
      /* ⚠️ Hoca adı hücreye YAZILMIYOR, `title` olarak veriliyor: ızgara
         hücresi zaten dar ve ders kodu okunmaz hale gelirdi. Şube seçme
         penceresinde tam adıyla duruyor. */
      /* ★ Izgara hücresinde artık DERS ADI ve CRN de var (ilk kullanıcı
         incelemesi C1/C2): birinci sınıf öğrencisi "EHB 222E"nin hangi ders
         olduğunu bilmiyor, ve kayıt gününün asıl sayısı CRN.
         ⚠️ Ad hücreye SIĞMAYABİLİR; kesiliyor ama `title` tam adı taşıyor —
         bilgi kaybolmuyor, yalnız yer darsa görünmüyor. */
      const kld = kilitliMi(c.p.cand.course, c.p.sec.crn), isr = dersIsaretleri(c.p, c.m);
      html += `<td rowspan="${c.span}"><div class="blk ${
          c.p.sec.online ? "online" : ""} ${kld ? "kilit" : ""}${isr.sinif}"
          data-role="${c.p.cand.role}"
          data-course="${esc(c.p.cand.course)}" tabindex="0" role="button"
          style="${tonStil(c.p.cand.course, c.p.cand.role)}" ${drOz(c.p.cand.course, c.p.cand.role)}
          title="${esc([c.p.cand.course, c.p.cand.name, c.p.sec.instructor,
                        "CRN " + c.p.sec.crn,
                        c.p.sec.online ? "çevrimiçi" : yerBaslik(c.m),
                        isr.not, kld ? kilitBaslik(c.p.cand.course) : ""]
                       .filter(Boolean).join(" · "))}">
          ${kld ? `<span class="kilitim">${KILIT_SVG}</span>` : ""}
          <b class="mono">${esc(c.p.cand.course)}${rolEtiketi(c.p.cand.role)}</b>
          ${c.p.cand.name ? `<span class="blkad">${esc(c.p.cand.name)}</span>` : ""}
          <small class="mono"><span class="bsaat">${hhmm(c.m.start)}–${hhmm(c.m.end)}</span>
            ${c.p.sec.online ? `<span class="duz">çevrimiçi</span>` : `<span class="yer">${esc(yerYazi(c.m))}</span>`}
            · ${esc(c.p.sec.crn)}${PRG_MOD ? "" : yerDurumu(c.p.sec)}${gecisNotu(c.p, c.m)}</small></div></td>`;
    }
    html += `</tr>`;
  }
  $("#grid").dataset.yogunluk = GRID_YOGUNLUK;
  $("#grid").innerHTML = html + `</tbody>`;
  $("#grid").querySelectorAll(".blk").forEach(el =>
    bind(el, () => courseDialog(el.dataset.course)));
  $("#grid").querySelectorAll("td.free").forEach(el =>
    bind(el, () => slotDialog(+el.dataset.day, +el.dataset.min)));
  const gt = $("#gridTum"), gk = $("#gridKisalt");
  if(gt) gt.addEventListener("click", () => { GRID_TUM = true;  render(); });
  if(gk) gk.addEventListener("click", () => { GRID_TUM = false; render(); });
  $("#gridAralik").querySelectorAll("[data-yogunluk]").forEach(btn =>
    btn.addEventListener("click", () => {
      GRID_YOGUNLUK = btn.dataset.yogunluk === "siki" ? "siki" : "rahat";
      localStorage_set("izgaraYogunluk", GRID_YOGUNLUK);
      $("#grid").dataset.yogunluk = GRID_YOGUNLUK;
      $("#gridAralik").querySelectorAll("[data-yogunluk]").forEach(x =>
        x.setAttribute("aria-pressed", String(x.dataset.yogunluk === GRID_YOGUNLUK)));
    }));
  $("#grid").querySelectorAll(".blk.mesgul").forEach(el =>
    bind(el, () => busyDialog(null, null, el.dataset.busy)));

  renderDayList();
  esDersBagla();

  /* ★ Faz 111 — ek sınav şubesi, saati ilan edilmemişler grubunda DEĞİL: saati
     hiç yok, bir ders değil, bir sınav hakkı. Ayrı başlık, kısa açıklama. */
  const notimeGrup = (liste, baslik, aciklama) => liste.length ? `
    <div class="eyebrow" style="margin-bottom:6px">${baslik}</div>
    ${aciklama ? `<div class="meta" style="margin-bottom:6px">${aciklama}</div>` : ""}
    <div class="blocklist">${liste.map(p =>
      `<div class="blockitem" data-course="${esc(p.cand.course)}" tabindex="0"
         role="button" style="cursor:pointer"><b class="mono">${esc(p.cand.course)}</b>
        <span class="tag ${p.cand.role}" style="margin-left:4px">${rolYazi(p.cand.role)}</span>
        CRN ${esc(p.sec.crn)} · ${p.sec.sinav ? esc(p.sec.sinav.toLowerCase()) + " · " : ""}${
        p.cand.credits} kredi</div>`).join("")}</div>` : "";
  const sinavli = timeless.filter(p => p.sec.sinav);
  const essart = typeof essartEksikleri === "function"
    ? essartEksikleri(picks(), M().candidates || []) : [];
  const adayHarita = new Map((M().candidates || []).map(c => [c.course, c]));
  const essartHtml = essart.length ? `<div class="essartuyari" role="status">${essart.map(e => {
    const dugmeler = e.missing.map(mk => {
      const mc = adayHarita.get(mk);
      const sec = (typeof bosSube === "function" ? bosSube(mk) : null) || (mc && mc.sections && mc.sections[0]);
      return sec
        ? `<button type="button" class="ghost mini" data-essart-ekle="${esc(mk)}" data-crn="${esc(sec.crn)}">Eşzamanlı dersi ekle: ${esc(mk)}</button>`
        : `<span class="meta">(${esc(mk)} açık şube bulunamadı)</span>`;
    }).join(" ");
    return `<div class="essartsatir"><span><b class="mono">${esc(e.course)}</b> için eşzamanlı ders seçili değil: <b class="mono">${e.missing.map(esc).join(", ")}</b></span> ${dugmeler}</div>`;
  }).join("")}</div>` : "";
  $("#notime").innerHTML =
    notimeGrup(timeless.filter(p => !p.sec.sinav), "Saati ilan edilmemiş", "")
    + notimeGrup(sinavli, "Ek sınav",
        `Ders saati yoktur; ek sınav hakkı azami öğrenim süresini dolduran
         öğrencilere tanınır (2547 sayılı Kanun m. 44/c).`)
    + essartHtml;
  $("#notime").querySelectorAll("[data-course]").forEach(el =>
    bind(el, () => courseDialog(el.dataset.course)));
  $("#notime").querySelectorAll("[data-essart-ekle]").forEach(el =>
    bind(el, () => {
      const k = el.getAttribute("data-essart-ekle"), c = el.getAttribute("data-crn");
      if(k && c) choose(k, c);
    }));

  renderCandFilters();
  renderCandidates();
}

function bind(el, fn){
  el.addEventListener("click", fn);
  el.addEventListener("keydown", e => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); fn(); }
  });
}

/* ---------- seçim işlemleri ---------- */
/* ★ Faz 25/D2 — GERİ AL. Yanlışlıkla ders çıkarınca geri getirmenin yolu
   yoktu; "Öneriye dön" tüm programı sıfırlıyordu, yani bir hatayı düzeltmek
   için bütün emeği silmek gerekiyordu.

   ⚠️ Yığın SEÇİMİN TAMAMINI saklıyor, "şu dersi geri koy" değil: bir ders
   eklemek çakışan başkalarını da çıkarabiliyor (havuz kuralı, saat çakışması).
   Tek dersi geri koymak, onunla birlikte düşenleri geride bırakırdı. */
const GERI = [];
const GERI_DERINLIK = 20;

function geriKaydet(etiket){
  GERI.push({sel: sel.map(x => ({...x})), etiket});
  if(GERI.length > GERI_DERINLIK) GERI.shift();
}

function geriAl(){
  const onceki = GERI.pop();
  if(!onceki) return false;
  sel = onceki.sel;
  render();
  return true;
}

function renderGeri(){
  const b = $("#undo");
  if(!b) return;
  b.hidden = !GERI.length;
  const son = GERI[GERI.length - 1];
  b.textContent = son && son.etiket ? `Geri al: ${son.etiket}` : "Geri al";
}

/* ---------- SAATE KİLİT (Faz 45) ----------
   Kullanıcı isteği 17.09.2026: *"dersleri saate kitleme ve önerilerin onun
   etrafında şekillenmesi"*.

   ★ Kilit `sel` (senin seçimin) DEĞİL, bir AYAR: motora giriyor ve bütün
   öneriler onun etrafında kuruluyor. O yüzden sunucuya yazılıyor ve
   sayfa yenilenince duruyor — "geri al" ile kaybolan bir şey değil.

   ⚠️ Kilit ile "programımda dursun" AYNI ŞEY DEĞİL. Motor bir dersi
   programda tutup ŞUBESİNİ kaydırabiliyor (daha ucuz şube bulunca). Kilit
   şubeyi — dolayısıyla saati — sabitliyor. */
const KILIT_SVG = `<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"
  ><path d="M3.4 5.2V3.6a2.6 2.6 0 0 1 5.2 0v1.6" stroke="currentColor"
    stroke-width="1.3" stroke-linecap="round"/><rect x="2.1" y="5.2" width="7.8"
    height="5.6" rx="1.1" fill="currentColor"/></svg>`;

/** Motorun UYGULADIĞI kilitler (ders → kilit). Okunamayan ya da aynı derse
    ikinci kez yazılmış satırlar burada yok — onlar yalnız şeritte, "uygulanmıyor"
    diye görünüyor. */
function kilitler(){
  const m = {};
  (DATA.locked || []).forEach(l => {
    if(l.tur === "sube" || l.tur === "aralik") m[l.course] = l;
  });
  return m;
}
