/* ★★ FAZ 294 — ÖNŞART HARİTASI: TELEFONDA DA HATLAR, ANADAL DA HARİTADA.
   (kullanıcı 26.12.2026: "can you visually show the connected course like in the
   computer in the phone view also show the main major's courses in a connected
   way too")

   Telefonda kartlar alt alta tek sütundu ve hatlar ancak bir derse basınca
   çıkıyordu; anadalın dersleri hiç yoktu. İkisinin de nedeni yerleşimdi: 38
   bağlı dersi kademe kademe, sırasına bakmadan dizince hatlar yumak oluyor
   (Geomatik planında ölçüldü, 1440px'te bile okunmuyordu). Artık önce YERLEŞİM
   hesaplanıyor, sonra hat çiziliyor:

     1. `onsartSadele`   — dolaylı bağ çizilmiyor: A→B→C varken A→C'yi zincir
        zaten söylüyor. Kartta ve ayrıntıda doğrudan önşartların hepsi yazılı.
     2. `haritaYerlesimi` — birbirine bağlı dersler ayrı BANT; kısa zincirler
        yan yana. Bant içinde satır = kademe; ders, önşartının altına gelene
        kadar aynı kademedeki yerlerle değiştiriliyor.
     3. `onsartHatlari`  — kademe atlayan hat kartların arasındaki oluktan ya da
        boş bir sütundan geçiyor; aynı yerden geçenler ayrı şeritte.

   Üçü de saf işlev. `tests/test_faz294…` İTÜ planlarının biçimindeki rastgele
   zincirlerle deniyor: hat kart kesmiyor, iki hat üst üste binmiyor. */
/** @param {Array<{tier?: number, courses: Array<{course: string, needs?: string[]}>}>} tiers
    @returns {[string, string][]} */
function onsartSadele(tiers){
  /** @type {Record<string, string[]>} */
  const needs = {};
  tiers.forEach(t => t.courses.forEach(c => { needs[c.course] = c.needs || []; }));
  /** @type {Record<string, Set<string>>} */
  const ata = {};
  const atalar = k => {
    if(ata[k]) return ata[k];
    const s = ata[k] = new Set();
    needs[k].forEach(n => { if(needs[n]){ s.add(n); atalar(n).forEach(x => s.add(x)); } });
    return s;
  };
  const bag = /** @type {[string, string][]} */ ([]);
  Object.keys(needs).forEach(k => needs[k].forEach(n => {
    if(needs[n] && !needs[k].some(o => o !== n && needs[o] && atalar(o).has(n))) bag.push([n, k]);
  }));
  return bag;
}

/** Bağlı dersleri bantlara ve hücrelere dağıtır.
    @param {Array<{tier: number, courses: Array<{course: string}>}>} tiers
    @param {[string, string][]} bag
    @param {number} sutun
    @param {boolean} [hepsi] tek bant, bağı olmayanlar da içinde (Faz 295: dönem dönem)
    @returns {Array<Array<{kademe: number, hucre: (string|null)[]}>>} bant → satır → hücre */
function haritaYerlesimi(tiers, bag, sutun, hepsi = false){
  /** @type {Record<string, number>} */
  const kademe = {};
  /** @type {Record<string, string>} */
  const kok = {};
  /** @type {Record<string, string[]>} */
  const grup = {};
  const bagli = new Set(bag.flat()), bul = k => { while(kok[k] !== k) k = kok[k]; return k; };
  tiers.forEach(t => t.courses.forEach(c => { kademe[c.course] = t.tier; kok[c.course] = c.course; }));
  bag.forEach(([a, b]) => { kok[bul(a)] = bul(b); });
  Object.keys(kademe).filter(k => bagli.has(k)).forEach(k => (grup[bul(k)] = grup[bul(k)] || []).push(k));
  const parca = (hepsi ? [Object.keys(kademe)] : Object.values(grup)).map(uye => {
    /** @type {Record<number, number>} */
    const say = {};
    uye.forEach(k => { say[kademe[k]] = (say[kademe[k]] || 0) + 1; });
    const enCok = Math.max(...Object.values(say));
    return {uye, en: hepsi ? sutun : Math.min(sutun, enCok), genis: hepsi || enCok > sutun, sol: 0};
  }).sort((p, q) => q.uye.length - p.uye.length);
  /** @type {Array<{en: number, genis: boolean, parca: typeof parca}>} */
  const bant = [];
  parca.forEach(p => {
    const v = p.genis ? null : bant.find(b => !b.genis && b.en + p.en <= sutun);
    if(v){ p.sol = v.en; v.en += p.en; v.parca.push(p); }
    else bant.push({en: p.en, genis: p.genis, parca: [p]});
  });
  return bant.map(b => {
    /** @type {Array<{kademe: number, hucre: (string|null)[]}>} */
    const satir = [];
    [...new Set(b.parca.flatMap(p => p.uye.map(k => kademe[k])))].sort((x, y) => x - y).forEach(k => {
      /* Sığmayan kademe (yalnız `genis` bantta) birden çok satıra iniyor. */
      const n = Math.max(1, Math.ceil(b.parca[0].uye.filter(u => kademe[u] === k).length / sutun));
      for(let i = 0; i < n; i++) satir.push({kademe: k, hucre: Array(sutun).fill(null)});
    });
    b.parca.forEach(p => haritaYerlestir(p.uye, bag.filter(([a]) => p.uye.includes(a)), kademe, satir, p.sol, p.en));
    return satir;
  });
}
/** Bir zinciri kendi sütunlarına yerleştirir: önce önşartlarının ortalamasına göre,
    sonra aynı kademedeki iki hücreyi değiştirerek (toplam yol kısalıyorsa kalıyor).
    @param {string[]} uye @param {[string, string][]} bag @param {Record<string, number>} kademe
    @param {Array<{kademe: number, hucre: (string|null)[]}>} satir @param {number} sol @param {number} en */
function haritaYerlestir(uye, bag, kademe, satir, sol, en){
  /** @type {Record<string, [number, number]>} */
  const yer = {};
  const dolu = (s, c) => satir[s].hucre[c], koy = (h, u) => { satir[h[0]].hucre[h[1]] = u; if(u) yer[u] = h; };
  const yol = () => bag.reduce((t, [a, b]) => {
    const [s1, c1] = yer[a], [s2, c2] = yer[b], boy = s2 - s1, yan = Math.abs(c1 - c2);
    if(boy === 1) return t + yan * 2;
    const bos = c => { for(let s = s1 + 1; s < s2; s++) if(dolu(s, c)) return false; return true; };
    return t + (boy + yan) * 2 + (bos(c1) || bos(c2) ? 0 : 5);
  }, 0);
  const kademeler = [...new Set(uye.map(u => kademe[u]))].sort((x, y) => x - y).map(k => {
    /** @type {[number, number][]} */
    const hucre = [];
    satir.forEach((s, i) => { if(s.kademe === k) for(let c = 0; c < en; c++) hucre.push([i, sol + c]); });
    uye.filter(u => kademe[u] === k).map(u => {
      const ust = bag.filter(([a, b]) => b === u && yer[a]).map(([a]) => yer[a][1]);
      return {u, x: ust.length ? ust.reduce((t, c) => t + c, 0) / ust.length : sol + en, n: bag.filter(b => b.includes(u)).length};
    }).sort((p, q) => p.x - q.x || q.n - p.n || (p.u < q.u ? -1 : 1)).forEach((o, i) => koy(hucre[i], o.u));
    return hucre;
  });
  let boy = yol();
  for(let tur = 0, degisti = true; degisti && tur < 12; tur++){
    degisti = false;
    kademeler.forEach(h => h.forEach((p, i) => h.slice(i + 1).forEach(q => {
      const a = dolu(p[0], p[1]), b = dolu(q[0], q[1]);
      if(!a && !b) return;
      koy(p, b); koy(q, a);
      const y = yol();
      if(y < boy - 1e-9){ boy = y; degisti = true; } else { koy(p, a); koy(q, b); }
    })));
  }
}

/* ★★ FAZ 295 — AYNI DERSLER DÖNEM DÖNEM (kullanıcı 26.12.2026: "can you add a
   option to list them term by term too").

   Kademe "en erken ne zaman" diyor; öğrencinin elindeki resmî ders planı ise
   yarıyıl yarıyıl. Anadalda satırlar o yarıyıllar ve planın TAMAMI içinde:
   bağı olmayan dersler ve seçmeliler de kendi yarıyılında.

   ÇAP/yandal planında yarıyıl yazmıyor (OBS düz liste veriyor), uydurmuyoruz:
   ders yol haritasında hangi döneme konduysa orada. Yol haritası yoksa
   önşartlarına göre alınabileceği en erken dönemde. Hangisi olduğu altta yazıyor. */
/** @param {any} grup  `DATA.tierGroups` ögesi
    @param {any} yol  `DATA.roadmap`
    @param {string} term  bu dönemin kodu @param {number} simdi  öğrencinin yarıyılı
    @returns {{kaynak: "plan"|"yol"|"erken", satir: Array<{tier: number, ad: string, kisa: string, not: string, courses: any[]}>}} */
function donemSatirlari(grup, yol, term, simdi){
  const dersler = grup.tiers.flatMap(t => t.courses);
  const secmeli = (grup.electives || []).map(e => ({course: "#" + e.id, secmeli: true, kod: e.course, name: e.name || e.label, label: e.label, term: e.term,
    credits: e.credits || 0, status: e.done ? "DONE" : "SECMELI", needs: []}));
  const hepsi = [...dersler, ...secmeli];
  /** @type {Record<number, {tier: number, ad: string, kisa: string, not: string, courses: any[]}>} */
  const satir = {};
  const koy = (tier, ad, kisa, not, c) => { (satir[tier] = satir[tier] || {tier, ad, kisa, not, courses: []}).courses.push(c); };
  const bitir = kaynak => ({kaynak, satir: Object.values(satir).sort((a, b) => a.tier - b.tier)});
  if(hepsi.some(c => c.term)){
    hepsi.forEach(c => c.term ? koy(c.term, `${c.term}. yarıyıl`, `${c.term}. yarıyıl`, c.term === simdi ? "bu dönem" : "", c)
      : koy(99, "Yarıyılı yazmayan", "Yarıyılsız", "", c));
    return bitir("plan");
  }
  const donemler = (yol && yol.terms) || [], erken = enErkenDonem(grup.tiers);
  /** @type {Record<string, number>} */
  const yer = {};
  /** @type {Record<string, number[]>} */
  const havuz = {};
  donemler.forEach((t, i) => t.items.forEach(o => {
    if(o.slotId) yer["#" + o.slotId] = i;
    if(o.course) yer[o.course] = i;
    else if((o.roles || []).includes(grup.role)) (havuz[o.pool] = havuz[o.pool] || []).push(i);
  }));
  hepsi.forEach(c => {
    if(c.status === "DONE"){ koy(-1, "Alınanlar", "Alınanlar", "", c); return; }
    const i = donemler.length ? yer[c.course] ?? yer["#" + c.slot] ?? (c.secmeli ? (havuz[c.label] || []).shift() : undefined)
      : c.secmeli ? undefined : erken[c.course];
    const ad = i === undefined ? "" : donemler.length ? donemler[i].label : donemIleri(term, i);
    if(i === undefined || !ad) koy(999, "Dönemi belli olmayan", "Belirsiz", "", c);
    else koy(i, ad, donemKisa(ad), i ? "" : "bu dönem", c);
  });
  return bitir(donemler.length ? "yol" : "erken");
}
/** Dönem dizisinde hat yalnız önceki dönemden sonrakine: "veya"lı önşartta iki
    ders aynı dönemde durabiliyor, aralarına hat çizmek "biri olmadan öbürü olmaz"
    derdi. @param {Array<{tier: number, courses: any[]}>} satir */
function donemBaglari(satir){
  /** @type {Record<string, number>} */
  const yer = {};
  satir.forEach(t => t.courses.forEach(c => { yer[c.course] = t.tier; }));
  return onsartSadele(satir.map(t => ({courses: t.courses.map(c => ({course: c.course, needs: (c.needs || []).filter(n => yer[n] < t.tier)}))})));
}

/** Kart ölçülerinden hat yolları. Yalnız yatay ve dikey; hiçbiri kart kesmiyor.
    `serit`: her satırın altındaki boşlukta yan yana giden yatay hat sayısı —
    çizen, boşluğu ona göre açıyor.
    @param {Record<string, {x:number,l:number,r:number,t:number,b:number,s?:number}>} kutu
    @param {[string, string][]} bag */
function onsartHatlari(kutu, bag){
  const hepsi = Object.values(kutu).sort((p, q) => p.t - q.t), satir = /** @type {{t:number,b:number}[]} */ ([]);
  hepsi.forEach(k => {
    const son = satir[satir.length - 1];
    if(son && k.t < son.b - 2) son.b = Math.max(son.b, k.b); else satir.push({t: k.t, b: k.b});
    k.s = satir.length - 1;
  });
  const sol = [...new Set(hepsi.map(k => Math.round(k.l)))].sort((a, b) => a - b), en = hepsi.length ? hepsi[0].r - hepsi[0].l : 0;
  const ara = sol.length > 1 ? Math.max(8, Math.min(...sol.slice(1).map((l, i) => l - sol[i])) - en) : 24;
  /** @type {Record<string, string>} */
  const hucre = {};
  const sutunu = k => sol.indexOf(Math.round(k.l));
  Object.keys(kutu).forEach(k => { hucre[kutu[k].s + "," + sutunu(kutu[k])] = k; });
  const hatlar = bag.filter(([a, b]) => kutu[a] && kutu[b] && (kutu[b].s || 0) > (kutu[a].s || 0)).map(([a, b]) => ({a, b, ax: kutu[a].x,
    bas: kutu[a].s || 0, bit: (kutu[b].s || 0) - 1, bx: kutu[b].x, kanal: /** @type {any} */ (null), x: kutu[a].x, px: 0}));
  const kaynak = new Set(hatlar.map(h => h.a));

  /* 1. Kademe atlayan hat hangi kanaldan insin: kartların arasındaki oluk ya da
     o satırlarda boş duran bir sütun. Aynı dersin hatları aynı gövdede. */
  const kanallar = /** @type {any[]} */ ([]);
  if(sol.length) [sol[0] - ara, ...sol.map(l => l + en)].forEach((l, i) => kanallar.push({x: l + ara / 2, gen: ara, oluk: true, i, yol: []}));
  sol.forEach((l, i) => kanallar.push({x: l + en / 2, gen: en, oluk: false, i, yol: []}));
  hatlar.filter(h => h.bit > h.bas).sort((p, q) => (q.bit - q.bas) - (p.bit - p.bas)).forEach(h => {
    let enAz = Infinity;
    kanallar.forEach(k => {
      if(!k.oluk) for(let r = h.bas + 1; r <= h.bit; r++) if(hucre[r + "," + k.i]) return;
      const baska = k.yol.filter(d => d.a !== h.a && d.bas <= h.bit && h.bas <= d.bit).length;
      const bedel = Math.abs(k.x - h.ax) + Math.abs(k.x - h.bx) + baska * (k.oluk ? 22 : 10) + (k.oluk ? en / 4 : 0)
        + (baska + 1 > (k.gen - 3) / 4.5 ? 900 : 0) - (k.yol.some(d => d.a === h.a) ? en * .6 : 0);
      if(bedel < enAz){ enAz = bedel; h.kanal = k; }
    });
    const v = h.kanal.yol.find(d => d.a === h.a);
    if(v) v.bit = Math.max(v.bit, h.bit); else h.kanal.yol.push({a: h.a, bas: h.bas, bit: h.bit, i: 0, x: 0});
  });
  kanallar.forEach(k => {
    const serit = /** @type {any[][]} */ ([]);
    k.yol.sort((p, q) => p.bas - q.bas || kutu[p.a].x - kutu[q.a].x).forEach(d => {
      const ust = hucre[d.bas + "," + k.i];
      /* Boş sütunun ortası, üstteki ya da alttaki kartın kendi hattının yeri. */
      d.i = !k.oluk && ((ust && ust !== d.a && kaynak.has(ust)) || hucre[(d.bit + 1) + "," + k.i]) ? 1 : 0;
      while((serit[d.i] || []).some(o => o.bas <= d.bit && d.bas <= o.bit)) d.i++;
      (serit[d.i] = serit[d.i] || []).push(d);
    });
    const n = serit.length, adim = k.oluk ? Math.min(6, (k.gen - 3) / n) : Math.min(10, (k.gen - 12) / (n + 1));
    k.yol.forEach(d => { d.x = k.x + (k.oluk ? d.i - (n - 1) / 2 : (d.i % 2 ? 1 : -1) * Math.ceil(d.i / 2)) * adim; });
  });
  hatlar.forEach(h => { if(h.kanal) h.x = h.kanal.yol.find(d => d.a === h.a).x; });

  /* 2. Girişler: tam üstteki önşart ortadan, öbürleri geldiği yandan. Üstteki
     kart BAŞKA bir hattın kaynağıysa orta boş kalıyor ("o hat buraya giriyor"
     sanılırdı). */
  [...new Set(hatlar.map(h => h.b))].forEach(b => {
    const g = hatlar.filter(h => h.b === b), B = kutu[b], ust = hucre[((B.s || 0) - 1) + "," + sutunu(B)];
    const duz = g.find(h => Math.abs(h.x - B.x) < 1.5), adim = Math.min(14, (en - 14) / (g.length + 1));
    const l = g.filter(h => h !== duz).sort((p, q) => p.x - q.x), solda = l.filter(h => h.x < B.x).length;
    if(duz) duz.px = duz.x;
    const ortaKapali = duz || (ust && kaynak.has(ust)) || l.length % 2 === 0;
    l.forEach((h, i) => { h.px = B.x + (ortaKapali ? (i < solda ? i - solda : i - solda + 1) : i - (l.length - 1) / 2) * adim; });
    /* Yukarıdan inen yabancı bir hatla aynı dikeye düşen girişler birlikte kayıyor. */
    const inen = hatlar.filter(h => h.b !== b && h.bas <= (B.s || 0) - 1 && h.bit >= (B.s || 0) - 1 && !g.some(o => o.a === h.a)).map(h => h.x);
    const cakisma = d => l.reduce((t, h) => t + inen.filter(x => Math.abs(x - h.px - d) < 3).length, 0);
    const kay = duz ? 0 : [0, 3, -3, 5, -5].reduce((e, d) => cakisma(d) < cakisma(e) ? d : e, 0);
    l.forEach(h => { h.px += kay; });
  });

  /* 3. Boşluklardaki yatay parçalar: en az kesişme veren sırayla ayrı şeritlere. */
  const parca = /** @type {Array<{g:number,a:string,l:number,r:number,ust:Set<number>,alt:Set<number>,serit:number}>} */ ([]);
  const ekle = (g, a, x1, x2) => {
    let v = parca.find(p => p.g === g && p.a === a);
    if(!v) parca.push(v = {g, a, l: Infinity, r: -Infinity, ust: new Set(), alt: new Set(), serit: 0});
    v.ust.add(x1); v.alt.add(x2); v.l = Math.min(v.l, x1, x2); v.r = Math.max(v.r, x1, x2);
  };
  hatlar.forEach(h => {
    if(!h.kanal){ ekle(h.bas, h.a, h.ax, h.px); return; }
    ekle(h.bas, h.a, h.ax, h.x); ekle(h.bit, h.a, h.x, h.px);
    for(let g = h.bas + 1; g < h.bit; g++) ekle(g, h.a, h.x, h.x);
  });
  const icinde = (x, p) => x > p.l + 1 && x < p.r - 1 ? 1 : 0;
  const ustteyse = (p, q) => {        // p, q'nun üstünde çizilirse kaç kesişme
    let t = 0;
    q.ust.forEach(x => { t += icinde(x, p); p.alt.forEach(y => { if(Math.abs(x - y) < 4) t += 20; }); });
    p.alt.forEach(x => { t += icinde(x, q); });
    return t;
  };
  const serit = satir.map((_, g) => {
    let l = parca.filter(p => p.g === g && p.r - p.l >= 1.5).sort((p, q) => p.l - q.l || p.r - q.r);
    const toplam = m => m.reduce((t, p, i) => t + m.slice(i + 1).reduce((u, q) => u + ustteyse(p, q), 0), 0);
    let en_ = toplam(l);
    for(let tur = 0, degisti = true; degisti && tur < 8; tur++){
      degisti = false;
      for(let i = 0; i < l.length; i++) for(let j = 0; j < l.length; j++){
        if(i === j) continue;
        const m = l.slice(); m.splice(j, 0, ...m.splice(i, 1));
        const t = toplam(m);
        if(t < en_){ l = m; en_ = t; degisti = true; }
      }
    }
    l.forEach((p, i) => { p.serit = Math.max(-1, ...l.slice(0, i).filter(o => p.l < o.r + 8 && o.l < p.r + 8).map(o => o.serit)) + 1; });
    return l.length ? Math.max(...l.map(p => p.serit)) + 1 : 0;
  });
  const y = (g, a) => { const p = parca.find(o => o.g === g && o.a === a);
    return satir[g].b + (satir[g + 1].t - satir[g].b) * ((p ? p.serit : 0) + 1) / ((serit[g] || 1) + 1); };
  return {serit, hatlar: hatlar.map(h => {
    const A = kutu[h.a], B = kutu[h.b], y1 = y(h.bas, h.a), y2 = y(h.bit, h.a);
    const n = h.kanal ? [[h.ax, A.b], [h.ax, y1], [h.x, y1], [h.x, y2], [h.px, y2], [h.px, B.t]]
      : [[h.ax, A.b], [h.ax, y1], [h.px, y1], [h.px, B.t]];
    return {a: h.a, b: h.b, d: yuvarlakYol(n), ilk: n[0], son: n[n.length - 1]};
  })};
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
/** Hatların rengi programın renk ailesinden. Yan yana inen iki hat aynı tona
    düşmesin: her kaynak, aynı yükseklikteki hatlarda en az kullanılan tonu alıyor.
    @param {Array<{a: string, ilk: number[], son: number[]}>} hatlar @param {string} role
    @returns {Record<string, string>} */
function hatRenkleri(hatlar, role){
  const rol = role === "ANADAL" ? "ANADAL" : role === "YANDAL" ? "YANDAL" : "CAP", aile = RENK.aile[rol];
  const n = RENK.mod === "ders" && aile ? (DERS_AILELERI[aile] || {n: 3}).n : 0;
  /** @type {Record<string, {ton: number, ust: number, alt: number}>} */
  const kaynak = {};
  hatlar.forEach(h => { const k = kaynak[h.a] = kaynak[h.a] || {ton: 0, ust: h.ilk[1], alt: h.son[1]}; k.alt = Math.max(k.alt, h.son[1]); });
  const l = Object.values(kaynak).sort((p, q) => p.ust - q.ust);
  l.forEach((k, i) => {
    const say = Array(n).fill(0);
    l.slice(0, i).forEach(o => { if(o.alt > k.ust && k.alt > o.ust) say[o.ton]++; });
    k.ton = n ? say.reduce((e, s, t) => s < say[e] || (s === say[e] && (t - i % n + n) % n < (e - i % n + n) % n) ? t : e, i % n) : 0;
  });
  return Object.fromEntries(Object.entries(kaynak).map(([a, k]) => [a, n ? `var(--dr-${aile}-${k.ton})` : `var(--${rol.toLowerCase()})`]));
}
