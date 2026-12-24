/* ★★ FAZ 59 — "YA ÇAP'I ŞU BÖLÜMDE YAPSAYDIM?" (fikirler Y.1).
   Derece planlayıcılarının en çok kullanılan özelliği: programa girmeden
   önce bitiş tarihini görmek. Pencere "sende sayılan ders" sayısını
   veriyordu; asıl soru ne zaman biteceğiydi. Yol haritası motoru anadal +
   aday ÇAP planıyla yeniden kuruluyor (`/api/capbitis`, salt okunur).
   İstek üzerine: 60 programı sayfa açılırken kurmak statik sitede
   saniyeler sürerdi. Sonuç bu dönemin dersleri ve kredi sınırı değişmedikçe
   önbellekte. */
let CAP_BITIS = null, BASVURU_SIRA = "ders";
function capBitisHesaplanabilir(){
  const R = DATA.roadmap;
  return !!(R && !R.error && !R.noTranscript && (R.terms || []).length
            && (LIVE || window.__ITUCAP_API__));
}
function capBitisGirdi(){
  const R = DATA.roadmap;
  return {bu: R.terms[0].items.map(i => ({course: i.course, credits: i.credits,
                                          role: (i.roles || [])[0] || "",
                                          slotId: i.slotId || 0})),      // Faz 79
          maxLoad: R.maxLoad};
}
function capBitisAnahtari(){
  const g = capBitisGirdi();
  return JSON.stringify([g.bu.map(x => x.course).sort(), g.maxLoad,
                         ((DATA.basvuru || {}).cap || {options: []}).options.map(o => o.planId)]);
}
async function capBitisYukle(){
  const s = DATA.basvuru && DATA.basvuru.cap;
  if(!s || !s.options.length || !capBitisHesaplanabilir()) return;
  const anahtar = capBitisAnahtari();
  CAP_BITIS = {anahtar, veri: null, hata: ""};
  try{
    const r = await api("/api/capbitis", {plans: s.options.map(o => o.planId),
                                          ...capBitisGirdi()});
    if(!CAP_BITIS || CAP_BITIS.anahtar !== anahtar) return;
    CAP_BITIS.veri = r.capBitis;
  }catch(err){
    if(CAP_BITIS && CAP_BITIS.anahtar === anahtar) CAP_BITIS.hata = err.message || "hata";
  }
  if($("#basvuruDlg").open && basvuruKind === "cap") renderBasvuruBody();
}
function capBitisHucre(planId){
  if(!CAP_BITIS) return `<span class="why">hesaplanıyor…</span>`;
  if(CAP_BITIS.hata) return `<span class="why" title="${esc(CAP_BITIS.hata)}">hesaplanamadı</span>`;
  if(!CAP_BITIS.veri) return `<span class="why">hesaplanıyor…</span>`;
  const r = CAP_BITIS.veri.results[String(planId)];
  if(!r) return `<span class="why">—</span>`;
  if(!r.finish) return `<span class="uyari">hesaplanamadı</span><div class="why">${
    r.unplaced} ders yerleştirilemedi (önşartı planlarda bulunmuyor veya planlama süresinin dışında)</div>`;
  /* ⚠️ Kalan KREDİ yok — bu pencerenin 22.08.2026 kararı (havuz slotlarının
     kredisi programdan programa farklı sayılıyor). Ders sayısı sağlam. */
  const notlar = [`${r.remaining} ders kaldı`];
  if(r.anadalDelay > 0) notlar.push(`<span class="uyari">anadalı ${r.anadalDelay} dönem geciktirir</span>`);
  if(r.floorShort) notlar.push(`<span class="uyari">${r.floorShort} dönemde yarıyıl tabanı sağlanamıyor</span>`);
  if(r.unknownSeason) notlar.push(`${r.unknownSeason} dersin mevsimi bilinmiyor`);
  return `<b>${esc(r.finish.label)}</b>${r.finishSemester ? ` <span class="why">(${
    r.finishSemester}. yarıyıl)</span>` : ""}<div class="why">${notlar.join(" · ")}</div>`;
}
function capBitisNotu(){
  const v = CAP_BITIS && CAP_BITIS.veri;
  return `<b>Tahmini ÇAP bitişi</b>: ÇAP'a <b>${v && v.startTerm ? v.startTerm + ". yarıyılda" :
    "bir sonraki yarıyılda"}</b> başlanacağı${v && v.floor ? ` (yarıyıl tabanı
    <span class="mono">${v.floor}</span> kredi)` : ""} ve bu dönem yol haritasındaki
    derslerin alınacağı varsayılmıştır. Yol haritasının varsayımları geçerlidir;
    <b>başvurunun kabulü, kontenjan ve sıralama şartı bu hesaba dahil değildir</b>.
    Mevcut ÇAP/yandal programı hesaba katılmamıştır; her satır, mevcut programın
    yerine ilgili programın seçilmesi durumunu gösterir.`;
}

function renderBlockers(){
const groups = {};
DATA.blockers.forEach(b => (groups[b.reason] = groups[b.reason] || []).push(b));
let bhtml = "";
["PROGRAMA_KAPALI","ACILMAMIS","ONSART","ONSART_KATALOGDA_YOK",
 "KREDI_ESIGI","BILINMIYOR","EK_SINAV"].forEach(k => {
  const items = groups[k]; if(!items) return;
  const [label, cls] = LABELS[k];
  bhtml += `<div class="chipline"><span class="chip ${cls}">${label}</span>
    <span style="color:var(--ink-3);font-size:var(--fs-md)">${items.length} ders</span></div>
    <div class="blocklist">${items.map(b => {
      /* ★ Yalnız ARZ sorunlu derste izleme düğmesi var: "açılmamış" ya da
         "programa kapalı" ders sonradan açılabilir, kontenjan değişebilir.
         Önşart ya da kredi eşiği takılması nöbetle çözülmez — oraya düğme
         koymak, işe yaramayacak bir eylem önermek olurdu. */
      const watchable = DATA.live && (k === "ACILMAMIS" || k === "PROGRAMA_KAPALI");
      const on = watchable && watching().has(b.course);
      /* İki ikinci program varsa hangisine ait olduğu YAZIYOR — ayrımsız
         liste "hangi program yüzünden takıldım" sorusunu cevapsız bırakırdı. */
      const etiket = SECONDS().length > 1 && b.label
        ? `<span class="tag ${b.role === "YANDAL" ? "YANDAL" : "CAP"}"
             style="margin-left:6px">${esc(b.label)}</span>` : "";
      /* ★ Faz 138 — kartta dersin ADI (veride vardı, gösterilmiyordu:
         öğrenci "BLG 336E"yi değil "Analysis of Algorithms II"yi tanır).
         Açıklama grubun etiketini tekrarlıyorsa yazılmıyor: "bu dönem
         açılmamış" grubunda her kart "bu dönem şube açılmamıştır" diyordu.
         İzleme düğmesi kodun hizasında, sağda. */
      const tekrar = k === "ACILMAMIS" && b.detail === "bu dönem şube açılmamıştır";
      return `<div class="blockitem engel"><div class="enust"><b class="mono">${esc(b.course)}</b>${etiket}
        ${watchable ? `<button class="watchmini" data-course="${esc(b.course)}"
          aria-pressed="${on ? "true" : "false"}"
          >${on ? "izleniyor" : "izle"}</button>` : ""}</div>
        ${b.name ? `<div class="enad">${esc(b.name)}</div>` : ""}
        ${tekrar || !b.detail ? "" : `<div class="endetay">${esc(b.detail)}</div>`}</div>`;
    }).join("")}</div>`;
});
const supply = (groups.ACILMAMIS||[]).length + (groups.PROGRAMA_KAPALI||[]).length;
if(supply > (groups.ONSART||[]).length){
  bhtml += `<div class="note" style="margin-top:20px">Engellerin çoğu önşarttan değil,
    <b>ders arzından</b> kaynaklanmaktadır: ders açılmamakta veya şubeler başka
    programlara ayrılmaktadır. Bu konuda bölüm veya danışman ile görüşülmesi önerilir.</div>`;
}
if(DATA.lessonCount < 5000){
  bhtml += `<div class="note" style="margin-top:10px">Ders programında şu anda
    <span class="mono">${DATA.lessonCount}</span> şube bulunmaktadır. Dönem başlarında
    ilanlar kademeli olarak yayımlanır; "açılmamış" görünen dersler sonradan açılabilir.</div>`;
}
const watchKodlar = [
  ...(groups.ACILMAMIS || []).map(b => b.course),
  ...(groups.PROGRAMA_KAPALI || []).map(b => b.course),
  ...(M().candidates || []).filter(c => (c.sections || []).some(s =>
    s.velocity && (s.velocity.band === "kritik" || s.velocity.band === "hizli")))
    .map(c => c.course),
].filter(Boolean);
if(bhtml && watchKodlar.length && typeof watchYapilandirmaHTML === "function"){
  bhtml += watchYapilandirmaHTML(watchKodlar);
}
$("#blockers").innerHTML = bhtml || `<div class="empty">Engel yok.</div>`;
$("#blockers").querySelectorAll(".watchmini").forEach(b =>
  b.addEventListener("click", async () => {
    b.disabled = true; b.textContent = "…";
    try{
      applyState(await api("/api/watch", {course: b.dataset.course}), {koru: true});
      izlemeSonrasi(b.dataset.course, false);
    }
    catch(err){ b.disabled = false; b.textContent = "hata"; }
  }));
$("#blockers").querySelectorAll("[data-izleme-ac]").forEach(b =>
  b.addEventListener("click", () => bildirimDialog({kontenjan: true})));
$("#blockers").querySelectorAll("[data-watch-kopyala]").forEach(b =>
  b.addEventListener("click", () => {
    const metin = b.dataset.watchKopyala || "";
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(metin).catch(() => {});
    }else{
      const t = document.createElement("textarea"); t.value = metin;
      document.body.appendChild(t); t.select();
      try{ document.execCommand("copy"); }catch(e){}
      t.remove();
    }
    say2("İzleme yapılandırması kopyalandı");
  }));
$("#blockSection").hidden = !DATA.blockers.length;
}

/* ---------- kademeler ---------- */
/* ★ Kullanıcı isteği 22.08.2026: "çap kademelerini birbirine önşartla bağlı
   olanları belli edecek şekilde olsun".

   İki katman:
   1. Her ders kutusu KENDİ önşartlarını yazıyor (metin — kopyalanabilir,
      yazdırılabilir, çizgiler çizilmese bile bilgi kaybolmaz).
   2. Kutular arası SVG çizgiler bağı gösteriyor; bir derse tıklayınca yalnız
      o dersin zinciri (öncesi + sonrası) kalıyor.

   Plan İÇİ önşart ile plan DIŞI önşart bilinçli olarak AYRI gösteriliyor:
   dışarıdakiler kademeyi belirlemiyor (anadalda alınmış olabilirler) ve aynı
   çizgiyle göstermek "bu ÇAP dersi şu ÇAP dersine bağlı" izlenimi verirdi. */
let tierFocus = null;   /* tıkla-kilit */
let tierHover = null;   /* üstüne-gel önizleme; kilit yoksa geçerli */
let tierSenaryoKip = false;
/** @type {Set<string>} */
const tierSimGec = new Set();
/** @type {Set<string>} */
const tierSimKal = new Set();

/**
 * Önşart grafında "bu dersi geçsem / kalsam ne olur?" senaryo etkisini hesaplar.
 * @param {Array<{tier?: number, courses: Array<{course: string, status?: string, needs?: string[], opens?: string[]}>}>} tiers
 * @param {Iterable<string>} gecilenler
 * @param {Iterable<string>} kalanlar
 * @returns {{durum: Object<string, string>, acilanlar: string[], gecikenler: string[]}}
 */
function tierSenaryoHesapla(tiers, gecilenler, kalanlar){
  /** @type {Map<string, {course: string, status: string, needs: string[], opens: string[]}>} */
  const dersMap = new Map();
  /** @type {Map<string, Set<string>>} */
  const opensMap = new Map();
  (tiers || []).forEach(t => (t.courses || []).forEach(c => {
    const needs = Array.isArray(c.needs) ? [...c.needs] : [];
    const opens = Array.isArray(c.opens) ? [...c.opens] : [];
    dersMap.set(c.course, {course: c.course, status: c.status || "BLOCKED", needs, opens});
    if(!opensMap.has(c.course)) opensMap.set(c.course, new Set());
    opens.forEach(o => opensMap.get(c.course).add(o));
  }));
  dersMap.forEach(c => {
    c.needs.forEach(n => {
      if(!opensMap.has(n)) opensMap.set(n, new Set());
      opensMap.get(n).add(c.course);
    });
  });

  const kalSet = new Set(kalanlar || []);
  const gecSet = new Set([...(gecilenler || [])].filter(k => !kalSet.has(k)));
  const gecmis = new Set();
  dersMap.forEach(c => {
    if((c.status === "DONE" || gecSet.has(c.course)) && !kalSet.has(c.course))
      gecmis.add(c.course);
  });

  /** @type {Set<string>} */
  const geciken = new Set();
  const kuyruk = [...kalSet];
  while(kuyruk.length){
    const cur = kuyruk.shift();
    if(!cur) continue;
    const komsu = opensMap.get(cur);
    if(!komsu) continue;
    komsu.forEach(nxt => {
      if(!kalSet.has(nxt) && !geciken.has(nxt)){
        geciken.add(nxt);
        kuyruk.push(nxt);
      }
    });
  }

  /** @type {Object<string, string>} */
  const durum = {};
  /** @type {string[]} */
  const acilanlar = [];
  /** @type {string[]} */
  const gecikenler = [];

  dersMap.forEach(c => {
    if(kalSet.has(c.course)){
      durum[c.course] = "SIM_FAIL";
    }else if(gecSet.has(c.course)){
      durum[c.course] = "SIM_PASS";
    }else if(geciken.has(c.course)){
      durum[c.course] = "SIM_DELAY";
      gecikenler.push(c.course);
    }else if(c.status !== "DONE" && c.status !== "READY" && c.needs.length && c.needs.every(n => gecmis.has(n))){
      durum[c.course] = "SIM_UNLOCK";
      acilanlar.push(c.course);
    }else{
      durum[c.course] = c.status;
    }
  });
  acilanlar.sort((a, b) => a.localeCompare(b, "tr"));
  gecikenler.sort((a, b) => a.localeCompare(b, "tr"));
  return {durum, acilanlar, gecikenler};
}

function tierGraph(tiers){
  const needs = {}, opens = {};
  tiers.forEach(t => t.courses.forEach(c => {
    needs[c.course] = c.needs || [];
    opens[c.course] = c.opens || [];
  }));
  return {needs, opens};
}

/* Zincir = seçilen dersin bütün ataları + bütün torunları. */
function tierChain(tiers, code){
  const g = tierGraph(tiers), out = new Set([code]);
  const walk = (node, map) => (map[node] || []).forEach(n => {
    if (!out.has(n)) { out.add(n); walk(n, map); }
  });
  walk(code, g.needs); walk(code, g.opens);
  return out;
}

/* ★ FAZ 161 — Önşart kaşifi: seçilen dersin yönlü atalarını (önce gerekenler),
   torunlarını (bu dersin açtıkları) ve en uzun sonraki zincir derinliğini çıkarır. */
function tierYonluZincir(tiers, code){
  const g = tierGraph(tiers), bilgi = {};
  (tiers || []).forEach(t => (t.courses || []).forEach(c => {
    bilgi[c.course] = Object.assign({tier: t.tier}, c);
  }));
  const topla = (map) => {
    const goruldu = new Set(), sirali = [];
    const q = [...(map[code] || [])];
    while (q.length){
      const n = q.shift();
      if (n === code || goruldu.has(n)) continue;
      goruldu.add(n); sirali.push(n);
      (map[n] || []).forEach(m => { if (!goruldu.has(m)) q.push(m); });
    }
    return sirali;
  };
  const derinlikHesap = (n, gezilen = new Set()) => {
    const alt = (g.opens[n] || []).filter(x => !gezilen.has(x));
    if (!alt.length) return 0;
    const yeni = new Set(gezilen); yeni.add(n);
    return 1 + Math.max(...alt.map(x => derinlikHesap(x, yeni)));
  };
  const once = topla(g.needs), sonra = topla(g.opens);
  return {
    ders: bilgi[code] || null,
    bilgi,
    once,
    sonra,
    dogrudanOnce: new Set(g.needs[code] || []),
    dogrudanSonra: new Set(g.opens[code] || []),
    derinlik: derinlikHesap(code),
  };
}

function tierFocusSec(code, kaydir = false){
  tierFocus = code || null;
  tierHover = null;
  paintTierFocus();
  onsartEtkiGoster(tierFocus);
  if (kaydir && code){
    const hedef = document.querySelector(`#tierGroups .tier li[data-c="${CSS.escape(code)}"]`);
    const kap = hedef && hedef.closest(".tiers");
    if (hedef && kap){
      const kr = kap.getBoundingClientRect(), hr = hedef.getBoundingClientRect();
      kap.scrollTo({left: Math.max(0, kap.scrollLeft + hr.left - kr.left - 32), behavior: "smooth"});
    }
  }
}

function tierSenaryoUygula(){
  const wrap = $("#tierGroups");
  if(!wrap) return;
  const inceleBtn = $("#tierKipIncele");
  const senaryoBtn = $("#tierKipSenaryo");
  const sifirBtn = $("#tierSimSifirla");
  const ozetEl = $("#tierSimOzet");
  if(inceleBtn) inceleBtn.setAttribute("aria-pressed", tierSenaryoKip ? "false" : "true");
  if(senaryoBtn) senaryoBtn.setAttribute("aria-pressed", tierSenaryoKip ? "true" : "false");
  const degisiklikVar = tierSimGec.size > 0 || tierSimKal.size > 0;
  if(sifirBtn) sifirBtn.hidden = !(tierSenaryoKip && degisiklikVar);

  const gruplar = (DATA.tierGroups || []).filter(g => (g.tiers || []).length);
  /** @type {Object<string, string>} */
  const tumDurum = {};
  /** @type {string[]} */
  const acilanHepsi = [];
  /** @type {string[]} */
  const gecikenHepsi = [];
  if(tierSenaryoKip && degisiklikVar){
    gruplar.forEach(g => {
      const r = tierSenaryoHesapla(g.tiers || [], tierSimGec, tierSimKal);
      Object.assign(tumDurum, r.durum);
      r.acilanlar.forEach(k => { if(!acilanHepsi.includes(k)) acilanHepsi.push(k); });
      r.gecikenler.forEach(k => { if(!gecikenHepsi.includes(k)) gecikenHepsi.push(k); });
    });
  }
  const esle = {SIM_PASS: "pass", SIM_FAIL: "fail", SIM_UNLOCK: "unlock", SIM_DELAY: "delay"};
  wrap.querySelectorAll(".tier li[data-c]").forEach(li => {
    const code = li.getAttribute("data-c") || "";
    const sim = esle[tumDurum[code] || ""] || "";
    if(tierSenaryoKip && sim) li.setAttribute("data-sim", sim);
    else li.removeAttribute("data-sim");
  });
  if(ozetEl){
    if(!tierSenaryoKip){
      ozetEl.textContent = "";
    }else if(!degisiklikVar){
      ozetEl.textContent = "Senaryo kipi: Bir derse tıklayarak geçti (yeşil) veya kaldı (kırmızı) sayın.";
    }else{
      const parca = [];
      if(acilanHepsi.length) parca.push(`${acilanHepsi.length} yeni ders açılıyor (${acilanHepsi.slice(0, 4).join(", ")}${acilanHepsi.length > 4 ? "…" : ""})`);
      if(gecikenHepsi.length) parca.push(`${gecikenHepsi.length} ders gecikiyor (${gecikenHepsi.slice(0, 4).join(", ")}${gecikenHepsi.length > 4 ? "…" : ""})`);
      ozetEl.textContent = parca.length ? parca.join(" · ") : "Senaryo uygulanıyor; etkilenen başka ders yok.";
    }
  }
}

function tierSenaryoBagla(){
  const wrap = $("#tierGroups");
  if(!wrap) return;
  const inceleBtn = $("#tierKipIncele");
  const senaryoBtn = $("#tierKipSenaryo");
  const sifirBtn = $("#tierSimSifirla");
  if(inceleBtn) inceleBtn.addEventListener("click", () => {
    tierSenaryoKip = false;
    tierSenaryoUygula();
  });
  if(senaryoBtn) senaryoBtn.addEventListener("click", () => {
    tierSenaryoKip = true;
    tierSenaryoUygula();
  });
  if(sifirBtn) sifirBtn.addEventListener("click", () => {
    tierSimGec.clear();
    tierSimKal.clear();
    tierSenaryoUygula();
  });
  if(!wrap.getAttribute("data-senaryo-bagli")){
    wrap.setAttribute("data-senaryo-bagli", "1");
    wrap.addEventListener("click", ev => {
      if(!tierSenaryoKip) return;
      const target = ev.target instanceof Element ? ev.target : null;
      if(!target || target.closest(".dispre")) return;
      const li = target.closest(".tier li[data-c]");
      if(!li) return;
      ev.stopPropagation();
      const code = li.getAttribute("data-c");
      if(!code) return;
      if(tierSimGec.has(code)){
        tierSimGec.delete(code);
        tierSimKal.add(code);
      }else if(tierSimKal.has(code)){
        tierSimKal.delete(code);
      }else{
        tierSimGec.add(code);
      }
      tierSenaryoUygula();
    }, true);
  }
  tierSenaryoUygula();
}

function renderTiers(){
  const wrap = $("#tierGroups");
  if (!wrap) return;
  tierFocus = null;                     /* veri değiştiyse eski seçim geçersiz */
  tierSenaryoKip = false;
  tierSimGec.clear();
  tierSimKal.clear();
  const gruplar = (DATA.tierGroups || []).filter(g => (g.tiers || []).length);
  /* ★ İkinci program yoksa bu bölümün gösterecek bir şeyi yok. Boş kart
     bırakmak, aracı "ÇAP aracı" gibi gösteriyordu — oysa normal ders
     seçimi için de kullanılabilir olması gerekiyor. */
  const sec = $("#tierSection");
  if (sec) sec.hidden = !gruplar.length;
  if (!gruplar.length){ wrap.innerHTML = ""; return; }
  /* ★ Faz 161 — Tüm kademe derslerini arama kutusu için tek listede topla. */
  /** @type {Array<{course: string, name: string}>} */
  const tumDersler = [];
  const gorulduKod = new Set();
  gruplar.forEach(g => (g.tiers || []).forEach(t => (t.courses || []).forEach(c => {
    if (gorulduKod.has(c.course)) return;
    gorulduKod.add(c.course);
    tumDersler.push({course: c.course, name: c.name || ""});
  })));
  tumDersler.sort((a, b) => a.course.localeCompare(b.course, "tr"));
  const araBar = `
    <div class="tierara">
      <input type="search" id="tierAra" list="tierListe" autocomplete="off"
        placeholder="Ders kodu veya adı ile zincir bul (örn. MAT 103E)…"
        aria-label="Önşart grafında ders ara">
      <datalist id="tierListe">${tumDersler.map(d =>
        `<option value="${esc(d.course)}">${esc(d.name)}</option>`).join("")}</datalist>
      <button type="button" class="ghost mini" id="tierTemizle" hidden>Seçimi temizle</button>
    </div>
    <div class="tiersenaryobar">
      <div class="radios" role="group" aria-label="Önşart inceleme kipi">
        <button type="button" id="tierKipIncele" aria-pressed="true">İncele</button>
        <button type="button" id="tierKipSenaryo" aria-pressed="false">Senaryo</button>
      </div>
      <button type="button" class="ghost mini" id="tierSimSifirla" hidden>Sıfırla</button>
      <span class="meta tiersimozet" id="tierSimOzet" role="status" aria-live="polite"></span>
    </div>
    <div id="tierDetay" class="tierdetay" hidden aria-live="polite"></div>`;
  /* ★ Her programın KENDİ sahnesi. Tek sahnede birleştirseydik iki ayrı
     programın zincirleri birbirine bağlıymış gibi görünürdü. */
  wrap.innerHTML = araBar + gruplar.map((g, i) => `
    <section class="tiergroup" data-g="${i}">
      ${gruplar.length > 1 ? `<h3><span class="tag ${g.role === "ANADAL" ? "ANADAL" : "CAP"}"
        >${esc(g.label || g.role)}</span> ${esc(g.program || "")}</h3>` : ""}
      <div class="tiers"><div class="tierstage" id="tierStage${i}">
        <svg class="tierlinks" id="tierLinks${i}" aria-hidden="true"></svg>
      </div></div>
      <div class="tierfoot" id="tierFoot${i}"></div>
    </section>`).join("");
  const araInp = /** @type {HTMLInputElement | null} */ ($("#tierAra"));
  const temBtn = $("#tierTemizle");
  const araUygula = (kaydir) => {
    if(!araInp) return;
    const q = (araInp.value || "").trim().toLocaleLowerCase("tr");
    if (!q){ tierFocusSec(null); return; }
    const tam = tumDersler.find(d => d.course.toLocaleLowerCase("tr") === q);
    const eslesen = tam || tumDersler.find(d =>
      d.course.toLocaleLowerCase("tr").startsWith(q)
      || d.name.toLocaleLowerCase("tr").includes(q));
    if (eslesen) tierFocusSec(eslesen.course, kaydir);
  };
  if (araInp){
    araInp.addEventListener("change", () => araUygula(true));
    araInp.addEventListener("input", () => {
      const q = (araInp.value || "").trim().toLocaleLowerCase("tr");
      if (!q) { tierFocusSec(null); return; }
      const tam = tumDersler.find(d => d.course.toLocaleLowerCase("tr") === q);
      if (tam) tierFocusSec(tam.course, false);
    });
    araInp.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); araUygula(true); }
      if (e.key === "Escape") { araInp.value = ""; tierFocusSec(null); }
    });
  }
  if (temBtn) temBtn.addEventListener("click", () => {
    if (araInp) araInp.value = "";
    tierFocusSec(null);
  });
  gruplar.forEach((g, i) => renderTierGroup(g, i));
  tierSenaryoBagla();
  requestAnimationFrame(drawTierLinks);
}

/* ★★ FAZ 80 — KADEMELERİN TASARIMI (kullanıcı 24.09.2026: "kademeler
   kısmının tasarımını iyileştirir misin").
   · Kutu yalnız ders KODU gösteriyordu; artık adı da (tek satır).
   · Kademe başlığı ZAMANI söylüyor: tamamlanmamış ilk kademe bu dönem, her
     sonraki kademe en az bir dönem sonra ("en erken 2027-2028 Bahar").
     "En erken": dersin açıldığı yarıyıl daha da geciktirebilir.
   · TAMAMLANMIŞ kademe tek satıra katlanıyor — üstü çizili kutular ekranın
     yarısını kaplıyordu; bağları "önce …" metninde zaten yazıyor.
   · Dar ekranda (tek sütun) çizgiler dinlenmede GİZLİ, bir derse dokununca
     yalnız o zincirin çizgileri çıkıyor: 390px'te bütün bağlar sağdaki
     oluğa üst üste biniyor, okunmayan bir yumak oluşuyordu. */
function donemIleri(kod, n){
  let y = +String(kod).slice(0, 4), s = String(kod).slice(4);
  if(!y || !["10", "20"].includes(s)) return "";
  for(let k = 0; k < n; k++){ if(s === "10") s = "20"; else { s = "10"; y++; } }
  return `${y - 1}-${y} ${s === "10" ? "Güz" : "Bahar"}`;
}
const kademeBitti = (t) => t.courses.length && t.courses.every(c => c.status === "DONE" && !c.assumed);
/* ★★ Faz 131 — kademede "bu dönem alınabilir" (READY) yalnız ÖNŞART'a
   bakıyordu (`sequence.plan_sequence`). Kullanıcının verisinde BLG 102E ve
   BLG 202E kehribar "alınabilir" boyanıyordu; "Alınamayan dersler" aynı
   dersleri "bu dönem açılmamış" diye sayıyordu — iki ekran çelişiyordu.
   Önşartı tamam ama arz engeli olan ders artık ayrı durumda: engelin
   kendi etiketiyle. */
const KADEME_ARZ_ENGELI = ["ACILMAMIS", "PROGRAMA_KAPALI", "EK_SINAV", "KREDI_ESIGI"];
function kademeDurumu(c){
  if(c.status !== "READY") return {s: c.status, not: ""};
  const b = (DATA.blockers || []).find(x => x.course === c.course
                                        && KADEME_ARZ_ENGELI.includes(x.reason));
  return b ? {s: "READY_KAPALI", not: LABELS[b.reason][0]} : {s: "READY", not: ""};
}
function renderTierGroup(grup, i){
  const stage = $("#tierStage" + i);
  /* Faz 254: geçilmiş sayılan kademe katlanmıyor ama "bu dönem" sonrakidir. */
  const ilkAcik = grup.tiers.findIndex(t => !t.courses.every(c => c.status === "DONE"));
  const cols = grup.tiers.map((t, j) => kademeBitti(t) ? `
    <div class="tier bitti">
      <h3>Kademe ${t.tier} · tamamlandı</h3>
      <div class="tierbitti">${t.courses.map(c => `<span class="mono"
        title="${esc(c.name || c.course)}">${esc(c.course)}</span>`).join(" · ")}</div>
    </div>` : `
    <div class="tier">
      <h3>Kademe ${t.tier} · ${t.courses.reduce((a,c)=>a+c.credits,0)} kredi${
        ilkAcik >= 0 && j >= ilkAcik && DATA.term ? `<span class="tierdonem"
          title="Her kademe en az bir dönem sürer; dersin açıldığı yarıyıl bu tarihi geciktirebilir">
          ${j === ilkAcik ? "bu dönem" : "en erken " + esc(donemIleri(DATA.term, j - ilkAcik))}</span>` : ""}</h3>
      <ul>${t.courses.map(c => { const kd = kademeDurumu(c); return `<li data-s="${kd.s}" data-c="${esc(c.course)}"
            title="${esc(c.name || c.course)}${kd.not ? " — önşartı tamam; " + esc(kd.not) : ""}">
        <span class="top"><span class="mono">${esc(c.course)}</span>
        <span class="mono" style="color:var(--ink-3)">${c.credits}</span></span>
        ${c.name ? `<span class="tad">${esc(c.name)}</span>` : ""}
        ${(c.needs && c.needs.length)
            ? `<span class="dep">önce <b>${c.needs.map(esc).join("</b> · <b>")}</b></span>` : ""}
        ${(c.outside && c.outside.length)
            ? `<span class="dispre" role="button" tabindex="0" aria-expanded="false"
                 title="Plan dışından önşart (anadalda alınmış olabilir)">+${c.outside.length} dış önşart</span>
               <span class="disout" hidden>plan dışı: <span class="mono">${c.outside.map(esc).join(" · ")}</span></span>` : ""}
        ${kd.not ? `<span class="tkapali">önşartı tamam · ${esc(kd.not)}</span>` : ""}${
          c.assumed ? `<span class="tkapali">geçilmiş sayılıyor</span>` : ""}
      </li>`; }).join("")}</ul>
    </div>`).join("");
  stage.innerHTML = `<svg class="tierlinks" id="tierLinks${i}" aria-hidden="true"></svg>` + cols;

  stage.querySelectorAll(".tier li").forEach(li => {
    li.addEventListener("click", () => {
      const code = li.dataset.c;
      tierFocus = (tierFocus === code) ? null : code;
      tierHover = null;
      const araInp = $("#tierAra");
      if (araInp) araInp.value = tierFocus || "";
      paintTierFocus();
    });
    /* Üstüne gelince önizleme; tıklayınca kilit. Kilit varken hover karışmaz
       ki dokunmatikte de (hover yok) tıkla-kilit tek davranış olsun. */
    li.addEventListener("mouseenter", () => {
      if (tierFocus) return;
      tierHover = li.dataset.c; paintTierFocus();
    });
    li.addEventListener("mouseleave", () => {
      if (tierFocus) return;
      tierHover = null; paintTierFocus();
    });
  });

  /* Dış-önşart rozeti: tıkla/enter ile kodları aç-kapa. stopPropagation ki
     rozete basmak dersi odaklamasın. */
  stage.querySelectorAll(".dispre").forEach(ch => {
    const list = ch.nextElementSibling;
    const ac = () => {
      const acik = ch.getAttribute("aria-expanded") === "true";
      ch.setAttribute("aria-expanded", acik ? "false" : "true");
      if (list) list.hidden = acik;
    };
    ch.addEventListener("click", e => { e.stopPropagation(); ac(); });
    ch.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); ac(); }
    });
  });

  const bagli = grup.tiers.reduce((a,t) =>
    a + t.courses.filter(c => (c.needs||[]).length).length, 0);
  const disari = new Set();
  grup.tiers.forEach(t => t.courses.forEach(c => (c.outside||[]).forEach(x => disari.add(x))));
  $("#tierFoot" + i).innerHTML =
    `${bagli} ders plan içinden bir önşarta bağlıdır` +
    (disari.size ? ` · ${disari.size} önşart plan dışındandır (anadalda alınmış olabilir)` : "") +
    ` · kademe 0: hemen alınabilir. Planların önşart zincirleri
      ${disLink("ituHelperOnsart", "İTÜ Helper Önşart Zinciri")} sayfasında da incelenebilir.`;
}

function drawTierLinks(){
  (DATA.tierGroups || []).forEach((g, i) => drawTierGroupLinks(g, i));
  paintTierFocus();
}

function drawTierGroupLinks(grup, i){
  const stage = $("#tierStage" + i), svg = $("#tierLinks" + i);
  if (!stage || !svg) return;
  const box = stage.getBoundingClientRect();
  const at = {};
  stage.querySelectorAll(".tier li").forEach(li => {
    const r = li.getBoundingClientRect();
    at[li.dataset.c] = {x: r.left - box.left + r.width / 2,
                        r: r.right - box.left,          /* sağ kenar (mobil oluk) */
                        t: r.top - box.top, b: r.bottom - box.top};
  });
  svg.setAttribute("width", stage.scrollWidth);
  svg.setAttribute("height", stage.scrollHeight);
  /* ★ Her bağ İKİ yol: önce zemin renginde KILIF (casing), sonra çizgi.
     Bütün kılıflar bütün çizgilerin ALTINDA olsun diye ayrı biriktirip
     kılıf+çizgi sırayla değil, önce hepsi-kılıf sonra hepsi-çizgi basılıyor;
     yoksa sonraki kılıf önceki çizgiyi örterdi. */
  const kilif = [], cizgi = [];
  (grup.tiers || []).forEach(t => t.courses.forEach(c => (c.needs||[]).forEach(dep => {
    const a = at[dep], b = at[c.course];
    if (!a || !b) return;                       /* ders çizilmemişse çizgi de yok */
    /* Kademeler AŞAĞI doğru: çizgi önşartın ALTINDAN çıkıp dersin ÜSTÜNE
       giriyor. */
    const dy = b.t - a.b;
    let dd;
    if (Math.abs(b.x - a.x) < 24) {
      /* ★ Dikey bağ — mobilde kutular TEK SÜTUNda alt alta olunca bütün
         çizgiler aynı x'te üst üste biniyor ve diyagram "tek bir çizgi" gibi
         görünüp dallanmayı gizliyordu (telefon raporu 28.08.2026). Çizgiyi
         kutunun SAĞ KENARINDAN çıkarıp sağdaki OLUĞA kavislendiriyoruz —
         kutu içeriğini (kredi sayısı) kesmiyor. Kavis dikey mesafeyle
         büyüdüğü için kademe ATLAYAN bağ aradaki kutuların etrafından geniş
         bir yayla dolaşıp komşu bağlardan ayrışıyor. (Masaüstünde kutular
         yatay yayıldığından bu dal nadiren çalışır.) */
      const rx = a.r;                               /* iki kutu da aynı sağ kenar */
      const oluk = Math.max(0, box.width - rx);
      const kav = Math.min(oluk * 0.85, 20 + dy * 0.14);
      const cx = rx + kav;
      dd = `M ${rx} ${a.b} C ${cx} ${a.b + dy*0.30}, ${cx} ${b.t - dy*0.30}, ${rx} ${b.t}`;
    } else {
      const d = Math.max(14, dy / 2);
      dd = `M ${a.x} ${a.b} C ${a.x} ${a.b+d}, ${b.x} ${b.t-d}, ${b.x} ${b.t}`;
    }
    kilif.push(`<path class="casing" d="${dd}"></path>`);
    cizgi.push(`<path class="line" d="${dd}" data-a="${esc(dep)}" data-b="${esc(c.course)}"></path>`);
  })));
  svg.innerHTML = kilif.join("") + cizgi.join("");
}

function renderTierDetay(code){
  const kutu = $("#tierDetay"), temBtn = $("#tierTemizle");
  if (temBtn) temBtn.hidden = !code;
  if (!kutu) return;
  if (!code){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const gruplar = (DATA.tierGroups || []).filter(g => (g.tiers || []).length);
  const g = gruplar.find(x => (x.tiers || []).some(t => (t.courses || []).some(c => c.course === code)));
  if (!g){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const z = tierYonluZincir(g.tiers, code), d = z.ders;
  if (!d){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const kd = kademeDurumu(d);
  const durumAd = d.assumed ? "Notu bekleniyor · geçilmiş sayılıyor"
    : kd.s === "DONE" ? "Tamamlandı"
    : kd.s === "READY" ? "Alınabilir"
    : kd.s === "READY_KAPALI" ? `Önşartı tamam · ${kd.not}`
    : "Önşart bekliyor";
  const programda = sel.some(x => x.course === code);
  const aday = candOf(code);
  const chipCiz = (liste, dogrudan) => liste.length
    ? `<div class="tierchipler">${liste.map(k => {
        const b = z.bilgi[k] || {};
        const st = b.status === "DONE" ? "DONE" : b.status === "READY" ? "READY" : "BLOCKED";
        const rol = dogrudan.has(k) ? "doğrudan" : "dolaylı";
        return `<button type="button" class="tierchip" data-st="${st}" data-tc="${esc(k)}"
          title="${esc(b.name || k)} (${rol})">${esc(k)}${dogrudan.has(k) ? "" : " ·"}</button>`;
      }).join("")}</div>`
    : `<div class="meta">Yok</div>`;
  const disOn = (d.outside || []).length
    ? `<div class="meta" style="margin-top:var(--sp-2)">Plan dışı önşart: <span class="mono">${
        d.outside.map(esc).join(" · ")}</span></div>` : "";
  kutu.innerHTML = `
    <div class="tierdetaybas">
      <div>
        <b class="mono">${esc(d.course)}</b>
        ${d.name ? ` · ${esc(d.name)}` : ""}
        <span class="chip">${esc(durumAd)}</span>
        <span class="meta"> · Kademe ${d.tier} · ${d.credits} kredi${
          z.derinlik ? ` · en fazla ${z.derinlik} kademe zincir açar` : ""}</span>
      </div>
      <div class="tierchipler">
        ${aday ? `<button type="button" class="ghost mini" id="tierDersAc">${
          programda ? "Programda aç" : "Şubeleri gör"}</button>` : ""}
        <button type="button" class="ghost mini" id="tierKapat">Kapat</button>
      </div>
    </div>
    <div class="tierzincir">
      <div>
        <h4>Önce gerekenler (${z.once.length})</h4>
        ${chipCiz(z.once, z.dogrudanOnce)}
        ${disOn}
      </div>
      <div>
        <h4>Bu dersin açtıkları (${z.sonra.length})</h4>
        ${chipCiz(z.sonra, z.dogrudanSonra)}
      </div>
    </div>`;
  kutu.hidden = false;
  kutu.querySelectorAll("[data-tc]").forEach(btn => btn.addEventListener("click", () => {
    const araInp = $("#tierAra");
    if (araInp) araInp.value = btn.dataset.tc;
    tierFocusSec(btn.dataset.tc, true);
  }));
  const kapat = $("#tierKapat");
  if (kapat) kapat.addEventListener("click", () => {
    const araInp = $("#tierAra");
    if (araInp) araInp.value = "";
    tierFocusSec(null);
  });
  const acBtn = $("#tierDersAc");
  if (acBtn) acBtn.addEventListener("click", () => {
    if (sel.some(x => x.course === code)) courseDialog(code);
    else if (candOf(code)) addDialog(code);
  });
}

function paintTierFocus(){
  const secili = tierHover || tierFocus;   /* hover kilidi geçici olarak eziyor */
  (DATA.tierGroups || []).forEach((g, i) => {
    const stage = $("#tierStage" + i);
    if (!stage) return;
    /* Zincir GRUBUN KENDİ grafından: iki program arasında önşart bağı yok,
       birinde seçilen ders öbürünü söndürmemeli ama aydınlatmamalı da. */
    const kendinde = (g.tiers || []).some(t =>
      t.courses.some(c => c.course === secili));
    const chain = (secili && kendinde) ? tierChain(g.tiers, secili) : null;
    stage.classList.toggle("focus", !!chain);
    stage.querySelectorAll(".tier li").forEach(li => {
      li.classList.toggle("on", !!chain && chain.has(li.dataset.c));
      li.classList.toggle("root", li.dataset.c === secili);
    });
    /* Yalnız çizgiler; kılıf her zaman zeminde kalsın diye .line hedefleniyor. */
    stage.querySelectorAll(".tierlinks path.line").forEach(p => p.classList.toggle(
      "on", !!chain && chain.has(p.dataset.a) && chain.has(p.dataset.b)));
  });
  renderTierDetay(tierFocus);
  onsartEtkiGoster(tierFocus);
}

addEventListener("resize", () => requestAnimationFrame(drawTierLinks));

/* ★ Tek giriş noktası. Sunucudan yeni durum gelince (program/dönem/transkript
   değişti) sayfa yenilenmeden buradan yeniden çiziliyor. */
/** `onceki` yoksa İLK açılış; varsa `applyState`ten geliyor (Faz 53). */
function boot(onceki){
  bildirimBolgesi();      /* canlı bölge ÖNCE var olsun (Faz 51) */
  if(!onceki) istemciKvEsle();
  setupBar();
  renderHeader();
  renderGpa();
  renderLoad();
  renderFloor();
  renderCredits();
  renderSuggestions();
  renderAcikDenklik();
  renderChanges();
  wireRefresh();
  wirePicks();
  renderBlockers();
  renderHero();
  renderSonraki();
  renderYenilikler();       // Faz 194
  renderNotSonrasi();       // Faz 164
  renderYeniDonem();        // Faz 140
  renderVarsayim();         // Faz 254
  renderYedekHatir();       // Faz 208 (öbür şeritlerden SONRA: tek bildirim)
  renderBasvuru();
  renderTiers();
  YH_SENARYO = null; YH_AYAR = null;   // Faz 61 — yeni durumda eski senaryo yok
  renderRoadmap();
  cevrimdisiDurumu();       // Faz 60
  if(!onceki){
    useMode(0);
  }else{
    /* Faz 53: kip anahtarıyla korunuyor; yoksa (program değişti, dönem
       kipi kalktı) ilk kipe düşülüyor. Kaydedilen program YÜKLENMİYOR. */
    /* Faz 54: kurulum işlerinden sonra VARSAYILAN kip (dönem ilk kez
       seçilince dönemlik kip açılsın — ilk kartın verdiği söz). */
    const i = onceki.varsayilan ? -1 : MODES.findIndex(m => m.key === onceki.kip);
    useMode(i >= 0 ? i : 0, {kayitli: false});
    if(i >= 0 && onceki.koru) seciliGeriKoy(onceki);
  }
  renderSaved();      // useMode'dan SONRA: MODES aday havuzu kurulmuş olmalı
  renderDevam();      // Faz 170 — renderSecNav'dan önce: görünürlüğü belli olsun
  if(typeof renderCalisma === "function") renderCalisma();  // Faz 178
  renderSecNav();     // en sona: hangi bölümlerin açık olduğu ancak burada belli
  // ★ Paylaşılan bağlantı (#crn=…) EN SON: kaydedilen programı da eziyor,
  // çünkü kullanıcı o bağlantıya bilerek tıkladı. ⚠️ Yalnız İLK açılışta —
  // yoksa her ayar değişikliği bağlantının programını yeniden yüklerdi.
  if(!onceki) baglantidanYukle();
  /* Faz 218: paylaşılan bağlantı (#sync=, #crn=) önceliklidir; kısayol yalnız onsuz. */
  if(!onceki && !/[#&](sync|crn)=/.test(location.hash || "") && typeof kisayolAc === "function") kisayolAc();
  gunlukTazele();           // Faz 245 — sitede, gerekiyorsa; sessiz
  _acildi = true;
}

/** `koru`: öneriyi değiştirmeyen bir işten sonra (izleme, kaydetme) sekme
    ve ızgara OLDUĞU GİBİ kalsın. Seçimdeki bir ders artık çözülemiyorsa
    (havuzdan çıktı) seçimi zorla tutmuyoruz — öneriye dönülüyor. */
function seciliGeriKoy(onceki){
  if(onceki.active < (M().schedules || []).length) active = onceki.active;
  const hepsi = onceki.sel.length && onceki.sel.every(x => sectionOf(x.course, x.crn));
  if(hepsi){ sel = onceki.sel.map(x => ({course: x.course, crn: x.crn})); render(); }
  else resetTo(active);
}
