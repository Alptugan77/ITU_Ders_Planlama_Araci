/* ★★ FAZ 277 — İŞARET DİLİ (kullanıcı 25.12.2026: "engineering-grade visual
   metaphors … texture + shape for schedule states").

   Bir ders bloğunun üç durumu renkten bağımsız okunuyor, her temada aynı:
     · dolu şube       → 45° tarama (teknik resimde kesit, "burası dolu")
     · sıkışık geçiş   → üst kenarda ikaz şeridi: sorun dersin BAŞINDA
     · saate kilitli   → köşede üçgen, içinde kilit
   Renk hâlâ programı ve dersi söylüyor. ÇAP/yandal dersi ayrıca YAZIYLA
   etiketli; şekil şifresi değil, çünkü şifreyi öğrenmek gerekirdi. */
/* `function`, `const` değil: önceki parçalar bunları açılış çiziminde çağırıyor. */
function rolYazi(r){ return r === "CAP" ? "ÇAP" : r || ""; }
/** İkinci programın dersinde küçük etiket; tek programda ve anadalda boş. */
function rolEtiketi(role){
  return SECONDS().length && (role === "CAP" || role === "YANDAL")
    ? ` <span class="roletiket" data-role="${role}">${role === "CAP" ? "ÇAP" : "yandal"}</span>` : "";
}
function subeDolu(sec){ return !!(sec && sec.capacity) && yerSayisi(sec) === 0; }
/** Bu derse bir önceki dersten yetişmek zor mu (bina ya da yerleşke)? */
function dersGecisi(p, m){
  if(!p || p.sec.online || !m || !m.day) return null;
  return [...kampusGecisAnalizi(picks()), ...binaGecisAnalizi(picks())].find(g =>
    g.day === m.day && g.baslangic === m.start && g.sonraDers === p.cand.course) || null;
}
/** Bloğun sınıfları (başında boşlukla) ve `title` ekleri. */
function dersIsaretleri(p, m){
  const dolu = subeDolu(p.sec), g = dersGecisi(p, m);
  return {sinif: (dolu ? " idolu" : "") + (g ? " igecis" : ""),
          not: [dolu ? "kontenjan dolu" : "", g ? `önceki ders ${g.nereden} (${g.ara} dk ara)` : ""].filter(Boolean).join(" · ")};
}
/** Lejantta yalnız bu haftada GÖRÜNEN işaretler. */
function isaretLejanti(){
  const secim = picks(), var_ = {dolu: false, gecis: false, kilit: false};
  secim.forEach(p => {
    if(subeDolu(p.sec)) var_.dolu = true;
    if(kilitliMi(p.cand.course, p.sec.crn)) var_.kilit = true;
    if(!var_.gecis && (p.sec.meetings || []).some(m => dersGecisi(p, m))) var_.gecis = true;
  });
  return [["dolu", "idolu", "dolu şube"], ["gecis", "igecis", "sıkışık geçiş"], ["kilit", "ikilit", "saate kilitli"]]
    .filter(([k]) => var_[k]).map(([, s, ad]) => `<span class="dot isaret"><i class="${s}"></i>${ad}</span>`).join("");
}
/* Sıkışık geçiş, iki duraklı bir hat: nereden, kaçta çıkıyor, nereye, kaçta
   başlıyor. Eskiden parantez içinde beş bilgi taşıyan tek cümleydi. */
function gecisHattiHTML(g, yol){
  const durak = (saat, yer, ders) => `<li><b class="mono">${hhmm(saat)}</b><span>${esc(yer)}</span><small class="mono">${esc(ders)}</small></li>`;
  return `<div class="gecishat"><div class="ghust"><b>${DAYS[g.day - 1]}</b> <span>${g.ara} dk ara</span></div>
    <ol>${durak(g.bitis, g.nereden, g.onceDers)}${durak(g.baslangic, g.nereye, g.sonraDers)}</ol>
    <div class="ghalt"><span>${esc(yol)}</span>${yolTarifiHTML(g.neredenYer, g.nereyeYer)}</div></div>`;
}

/* ★ FAZ 279 — Üst çubuktaki arama alanının örnek sorusu bulunulan sayfaya
   uyar ve sayfa değişince değişir. Zamanla dönmüyor: kendiliğinden değişen
   yazı durdurulabilir olmak zorunda (WCAG 2.2.2) ve okurken kaçıyor.
   Her soru `asistanCevapla`nın yanıtladığı bir soru (`tests/test_faz279…`);
   program kaydı isteyenler yalnız kayıtlı program varken öneriliyor. */
function araSorusu(id){
  const kayitli = !!((DATA.savedPicks && DATA.savedPicks.picks) || []).length;
  const engel = ((DATA && DATA.blockers) || []).find(b => b.course);
  const dersler = ["Hangi dersleri almalıyım?", "What courses should I take?"], mezun = ["Ne zaman mezun olurum?", "When will I graduate?"];
  const yarin = SORU_ORNEKLERI[0], kredi = ["Kaç kredi alabilirim?", "How many credits can I take?"];
  const S = {
    schedSection: kayitli ? ["Hangi gün boşum?", "Which day am I free?"] : kredi,
    candSection: dersler, suggestSection: dersler,
    blockSection: engel ? [`${engel.course} dersini neden alamıyorum?`, `Why can't I take ${engel.course}?`] : dersler,
    devamSection: kayitli ? SORU_ORNEKLERI[5] : kredi,
    calismaSection: kayitli ? SORU_ORNEKLERI[1] : kredi, takvimSection: kayitli ? SORU_ORNEKLERI[1] : SORU_ORNEKLERI[2],
    panels: mezun, roadmapSection: mezun, tierSection: mezun,
    creditSection: gnoHedefSorusu() || kredi, setupbar: ["Alttan dersim var mı?", "Do I have courses left from earlier semesters?"],
    basvuruSection: ["ÇAP şartları neler?", "What are the double major requirements?"],
    araclarSection: ["Boş derslik var mı?", "Is there an empty classroom?"],
  };
  return S[id] || (kayitli ? yarin : dersler);
}
function araSorusuYaz(){
  const el = $("#araSoru");
  if(!el || !DATA) return;
  const s = araSorusu(GORUNUM);
  el.textContent = `${iki("ya da sorun:", "or ask:")} ${iki(s[0], s[1])}`;
}

/* ★★ FAZ 278 — KADEMELER BİR HAT ŞEMASI (25.12.2026: "tier stage as a metro-map
   schematic with … rounded orthogonal connectors").

   Eğriler kartların ve başlıkların üstünden geçiyordu. Artık her önşart bir
   hat: alttan çıkıyor, iki kademenin ARASINDAKİ boşlukta yatay gidiyor,
   dersin üstünden giriyor. Yalnız yatay ve dikey; hiçbir hat kartı kesmiyor.
     · bir önşartın bütün dersleri aynı gövdeden dallanıyor (renk onun rengi);
     · aynı boşlukta yan yana giden hatlar ayrı şeritte (aralık boyama), sağa
       gidenlerde sağdaki kaynak üstte: kesişme en az;
     · kademe ATLAYAN hat aradaki sırayı kartların arasındaki oluktan geçiyor;
     · birden çok önşartı olan derse hatlar ayrı noktalardan giriyor.
   Saf işlev: ölçüleri alıyor, yolları veriyor (`tests/test_faz278…`). */
/** @param {Record<string, {x:number,l:number,r:number,t:number,b:number,s?:number}>} kutu
    @param {[string, string][]} bag
    @param {boolean} [tekSutun] telefon: kartlar alt alta, hatlar sağdaki olukta */
function onsartHatlari(kutu, bag, tekSutun){
  const hepsi = Object.values(kutu).sort((p, q) => p.t - q.t), satir = [];
  hepsi.forEach(k => {
    const son = satir[satir.length - 1];
    if(son && k.t < son.b - 2){ son.b = Math.max(son.b, k.b); k.s = satir.length - 1; }
    else { satir.push({t: k.t, b: k.b}); k.s = satir.length - 1; }
  });
  const sol = [...new Set(hepsi.map(k => Math.round(k.l)))].sort((a, b) => a - b);
  const hatlar = bag.map(([a, b]) => ({a, b, A: kutu[a], B: kutu[b], oluk: /** @type {number|null} */ (null), px: 0}))
    .filter(h => h.A && h.B && (h.B.s || 0) > (h.A.s || 0));
  const kaynaklar = [...new Set(hatlar.map(h => h.a))];
  if(tekSutun){
    /* Her kaynağa bir şerit; dikeyde çakışmayanlar aynı şeridi paylaşıyor. */
    const son = [], serit = Object.fromEntries(kaynaklar.sort((p, q) => kutu[p].b - kutu[q].b).map(a => {
      const alt = Math.max(...hatlar.filter(h => h.a === a).map(h => h.B.t + 14));
      let s = son.findIndex(y => y < kutu[a].b - 20);
      if(s < 0) s = son.length < 4 ? son.length : son.indexOf(Math.min(...son));
      son[s] = alt;
      return [a, s];
    }));
    return hatlar.map(h => {
      const x = h.A.r + 9 + serit[h.a] * 6, y1 = h.A.b - 14, y2 = h.B.t + 14;
      return {a: h.a, b: h.b, d: yuvarlakYol([[h.A.r, y1], [x, y1], [x, y2], [h.B.r, y2]]), ilk: [h.A.r, y1], son: [h.B.r, y2]};
    });
  }
  const en = hepsi.length ? hepsi[0].r - hepsi[0].l : 0, ara = sol.length > 1 ? Math.max(8, sol[1] - sol[0] - en) : 24;
  const oluklar = sol.length ? [sol[0] - ara / 2, ...sol.map(l => l + en + ara / 2)] : [];
  hatlar.forEach(h => {
    if((h.B.s || 0) - (h.A.s || 0) > 1)
      h.oluk = oluklar.reduce((e, x) => Math.abs(x - h.A.x) + Math.abs(x - h.B.x) < Math.abs(e - h.A.x) + Math.abs(e - h.B.x) ? x : e, oluklar[0]);
  });
  new Set(hatlar.map(h => h.b)).forEach(b => {      // girişler: soldan gelen solda
    const g = hatlar.filter(h => h.b === b).sort((p, q) => (p.oluk ?? p.A.x) - (q.oluk ?? q.A.x));
    g.forEach((h, i) => {
      h.px = h.B.x + (i - (g.length - 1) / 2) * 16;
      /* Tam üstteki kart BAŞKA bir hattın kaynağıysa iki hat aynı dikeyde üst üste
         biner ve "o hat buraya giriyor" sanılırdı: giriş, geldiği yana kayar. */
      const cakisan = kaynaklar.some(k => k !== h.a && kutu[k].s === (h.B.s || 0) - 1 && Math.abs(kutu[k].x - h.px) < 8);
      if(cakisan) h.px += (h.oluk ?? h.A.x) < h.px ? -24 : 24;
    });
  });
  const olukKaymasi = h => { const n = [...new Set(hatlar.filter(o => o.oluk === h.oluk).map(o => o.a))];
    return (h.oluk || 0) + (n.indexOf(h.a) - (n.length - 1) / 2) * Math.min(6, (ara - 8) / n.length); };
  /* Boşluk başına şeritler. */
  const parca = [];
  const ekle = (bosluk, a, x1, x2) => { if(Math.abs(x1 - x2) < 3) return;
    const v = parca.find(p => p.bosluk === bosluk && p.a === a);
    if(v){ v.x1 = Math.min(v.x1, x1, x2); v.x2 = Math.max(v.x2, x1, x2); v.saga += x2 - x1; }
    else parca.push({bosluk, a, bas: x1, x1: Math.min(x1, x2), x2: Math.max(x1, x2), saga: x2 - x1, serit: 0}); };
  hatlar.forEach(h => {
    const s = h.A.s || 0, e = (h.B.s || 0) - 1;
    if(h.oluk === null) ekle(s, h.a, h.A.x, h.px);
    else { ekle(s, h.a, h.A.x, olukKaymasi(h)); ekle(e, h.a, olukKaymasi(h), h.px); }
  });
  const seritSay = {};
  [...new Set(parca.map(p => p.bosluk))].forEach(b => {
    const g = parca.filter(p => p.bosluk === b).sort((p, q) => (p.saga >= 0 ? -p.bas : p.bas) - (q.saga >= 0 ? -q.bas : q.bas));
    const dolu = [];
    g.forEach(p => { let k = 0;
      while((dolu[k] || []).some(o => p.x1 < o.x2 + 12 && o.x1 < p.x2 + 12)) k++;
      (dolu[k] = dolu[k] || []).push(p); p.serit = k; });
    seritSay[b] = dolu.length;
  });
  const y = (bosluk, a) => { const p = parca.find(o => o.bosluk === bosluk && o.a === a), ust = satir[bosluk].b, alt = satir[bosluk + 1].t;
    return ust + (alt - ust) * ((p ? p.serit : 0) + 1) / ((seritSay[bosluk] || 1) + 1); };
  return hatlar.map(h => {
    const s = h.A.s || 0, e = (h.B.s || 0) - 1, y1 = y(s, h.a);
    const n = h.oluk === null ? [[h.A.x, h.A.b], [h.A.x, y1], [h.px, y1], [h.px, h.B.t]]
      : [[h.A.x, h.A.b], [h.A.x, y1], [olukKaymasi(h), y1], [olukKaymasi(h), y(e, h.a)], [h.px, y(e, h.a)], [h.px, h.B.t]];
    return {a: h.a, b: h.b, d: yuvarlakYol(n), ilk: n[0], son: n[n.length - 1]};
  });
}
/** Dik açılı kırık çizgi, köşeleri yuvarlatılmış (en çok 9px). */
function yuvarlakYol(n, yaricap = 9){
  const p = n.filter((k, i) => !i || Math.hypot(k[0] - n[i - 1][0], k[1] - n[i - 1][1]) > .5), f = v => (+v.toFixed(1)).toString();
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for(let i = 1; i < p.length; i++){
    const [x, y] = p[i], o = p[i - 1], s = p[i + 1];
    if(!s){ d += `L${f(x)} ${f(y)}`; continue; }
    const g = Math.hypot(x - o[0], y - o[1]), c = Math.hypot(s[0] - x, s[1] - y), r = Math.min(yaricap, g / 2, c / 2);
    d += `L${f(x - (x - o[0]) / g * r)} ${f(y - (y - o[1]) / g * r)}Q${f(x)} ${f(y)} ${f(x + (s[0] - x) / c * r)} ${f(y + (s[1] - y) / c * r)}`;
  }
  return d;
}
/** Hattın rengi: önşart dersinin sırası, programın renk ailesinden. */
function hatRengi(role, i){
  const rol = role === "ANADAL" ? "ANADAL" : role === "YANDAL" ? "YANDAL" : "CAP", aile = RENK.aile[rol];
  const n = (DERS_AILELERI[aile] || {n: 3}).n;
  return RENK.mod === "ders" && aile ? `var(--dr-${aile}-${i % n})` : `var(--${rol === "ANADAL" ? "anadal" : rol === "YANDAL" ? "yandal" : "cap"})`;
}
