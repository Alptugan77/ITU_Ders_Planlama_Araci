/* ★★ FAZ 57 — GNO HEDEFİ: "eşikte kalmak için bu dönem kaç ortalama?"
   Eşik çipleri bugünü söylüyordu (✓/✗); asıl soru yarındı: ÇAP'a devam
   2.50 isteyen öğrenci 2.61'deyken bu dönem 21 kredi alırsa kaça kadar
   düşebilir? Cevap bir TAHMİN değil (fikirler.md "GNO'n şu kadar olur"u
   reddediyor — alacağın nottan bağımsız sayı): alacağın notun EŞİĞİ.
     gereken = (hedef × (C' + T) − P') / T
   C', P': ortalamaya giren kredi ve puan; tekrar alınan dersin ESKİ notu
   çıkarılmış (İTÜ'de son not geçerli, Faz 9). T: programdaki kredi.
   ⚠️ Puan toplamı Python'dan yuvarlanmadan geliyor (`gpa.points`);
   value × credits 2 haneli yuvarlamayı gereken ortalamaya taşırdı. */
const HARF_PUAN = [["FF",0],["DD",1],["DD+",1.25],["DC",1.5],["DC+",1.75],["CC",2],
  ["CC+",2.25],["CB",2.5],["CB+",2.75],["BB",3],["BB+",3.25],["BA",3.5],["BA+",3.75],["AA",4]];
function gnoHedefleri(){
  const g = DATA.gpa, out = [], gor = new Map();
  /* ★ Faz 58: anahtar TABAN + eşik. Faz 57'de yalnız eşikti; ÇAP'ın kendi
     ortalaması (2.00) ile genel mezuniyet (2.00) aynı satıra birleşirdi —
     iki ayrı ortalamanın iki ayrı şartı. */
  /* `donemlik`: yalnız bu dönemin sonucuna bağlı hedef (dönem kredi sınırı);
     mezuniyete kadar kalan dersler satırı ona anlamsız, gösterilmiyor. */
  const ekle = (min, ad, taban, donemlik = false) => {
    const k = taban + ":" + min.toFixed(2);
    if(gor.has(k)){ const h0 = gor.get(k); h0.adlar.push(ad);
      h0.donemlik = h0.donemlik && donemlik; return; }
    const h = {min, adlar: [ad], taban, donemlik};
    gor.set(k, h); out.push(h);
  };
  /* Zaten girilmiş programın BAŞVURU eşiği hedef değil: ÇAP öğrencisine
     "ÇAP başvurusu için 3.71 gerekir" demek yanlış bir kaygı üretirdi. */
  (g.thresholds || []).filter(t => t.basis === "genel" && t.min > 0 && !kayitliBasvuru(t))
    .forEach(t => ekle(t.min, t.label, "genel"));
  const L = DATA.load;
  if(L && L.next && L.next.minGpa) ekle(L.next.minGpa,
    `dönem sınırının ${L.next.max} krediye çıkması`, "genel", true);
  if((g.secondGpa || []).length)
    (g.thresholds || []).filter(t => t.basis === "ikinci anadal" && t.min > 0)
      .forEach(t => ekle(t.min, t.label, "ikinci"));
  return out.sort((a, b) => (a.taban === "ikinci" ? 1 : 0) - (b.taban === "ikinci" ? 1 : 0) || a.min - b.min);
}
/* Bir ortalamanın bu dönemki hesabı: C', P' tekrar alınan dersin eski notu
   düşülmüş kredi ve puan; T bu ortalamaya giren programdaki kredi. */
function gnoTabani(C0, P0, secili){
  const g = DATA.gpa;
  const T = secili.reduce((a, p) => a + p.cand.credits, 0);
  const tekrar = secili.filter(p => (g.retake || {})[p.cand.course])
    .map(p => ({course: p.cand.course, ...g.retake[p.cand.course]}));
  const C = C0 - tekrar.reduce((a, r) => a + r.credits, 0);
  const P = P0 - tekrar.reduce((a, r) => a + r.points, 0);
  return {T, C, P, tekrar};
}
/* ★★ FAZ 69 — MEZUNİYETE KADAR KALAN BÜTÜN DERSLERDE gereken ortalama.
   Kullanıcı: "eşikler için gereken dönem ortalamasının dışında kalan bütün
   derslerden gereken dönem ortalamasını da hesaplayıp gösterir misin".
   Taban sunucudan (`gpa.remaining`, yol haritasıyla aynı kalan dersler):
   T = kalan kredi; C, P = bugünkü ortalamanın kredisi/puanı, kalan
   derslerden daha önce notu olup geçilmemişlerin (tekrar) payı düşülmüş. */
/* Hesabın kendisi — satır (kalanSatiri) ve danışman sorusu AYNI sayıyı
   kullanıyor (Faz 70). null: taban yok ya da hedef yalnız bu döneme bağlı. */
function kalanGereken(h, g, ik){
  const R = (g.remaining || {})[h.taban];
  if(!R || h.donemlik) return null;
  const C0 = h.taban === "ikinci" ? (ik ? ik.credits : 0) : g.credits;
  const P0 = h.taban === "ikinci" ? (ik ? ik.points : 0) : g.points;
  const T = R.credits, C = C0 - R.retakeCredits, P = P0 - R.retakePoints;
  if(!T) return {T};
  return {T, x: (h.min * (C + T) - P) / T, enIyi: (P + 4 * T) / (C + T)};
}
/* Faz 298 — aynı hesabın tablodaki kısa hâli. */
function kalanKisa(h, g, ik){
  const k = kalanGereken(h, g, ik);
  if(!k || !k.T) return "—";
  return k.x <= 1e-9 ? `<span class="gnook">her durumda ✓</span>`
    : k.x > 4 + 1e-9 ? `<span class="gnoyok">ulaşılamaz</span>`
    : `<b class="mono">≥ ${(Math.ceil(k.x * 100 - 1e-6) / 100).toFixed(2)}</b>`;
}
function kalanSatiri(h, g, ik){
  const k = kalanGereken(h, g, ik);
  if(!k) return "";
  const {T, x, enIyi} = k;
  const bas = `Mezuniyete kadar kalan tüm derslerde (<b class="mono">${T}</b> kredi):`;
  if(!T) return `<span class="gnokalan">${bas.replace(":", "")} — kalan ders bulunmamaktadır.</span>`;
  let metin;
  if(x <= 1e-9)
    metin = `<span class="gnook">her durumda ✓</span> — kalan derslerin tümünden FF alınsa
      bile ortalama eşiğin üzerinde kalır.`;
  else if(x > 4 + 1e-9)
    metin = `<span class="gnoyok">ulaşılamaz</span> — kalan derslerin tümü AA olsa bile
      ortalama en fazla <b class="mono">${enIyi.toFixed(2)}</b> olur; danışmanınızla
      görüşmeniz önerilir.`;
  else {
    const harf = HARF_PUAN.find(([, v]) => Number(v) + 1e-9 >= x);
    metin = `ortalama en az <b class="mono">${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)}</b>
      (her dersten en az <b class="mono">${harf ? harf[0] : "AA"}</b>).`;
  }
  return `<span class="gnokalan">${bas} ${metin}</span>`;
}
function renderGnoHedef(){
  const kutu = $("#gnoHedefBody");
  if(!kutu) return;
  const g = DATA.gpa;
  if(!g || !g.counted || typeof g.points !== "number"){ kutu.innerHTML = ""; return; }
  const hedefler = gnoHedefleri();
  if(!hedefler.length){ kutu.innerHTML = ""; return; }
  const secili = picks().filter(p => (p.cand.credits || 0) > 0);
  const tabanlar = {genel: gnoTabani(g.credits, g.points, secili)};
  const ik = (g.secondGpa || [])[0];
  if(ik){
    const kod = new Set(ik.codes);
    tabanlar.ikinci = gnoTabani(ik.credits, ik.points,
      secili.filter(p => kod.has(p.cand.course)));
  }
  const {T, tekrar} = tabanlar.genel;
  const baslik = `<div class="gnobaslik"><b>Eşikler için gereken ortalama</b>
    ${bilgiDugmeHTML("gnoHedefBilgi", "Hesaplama açıklaması")}
    <span class="meta">programdaki <b class="mono">${T}</b> kredi üzerinden${
      tekrar.length ? ` · tekrar: ${tekrar.map(r => `<span class="mono">${esc(r.course)}</span>
        (${esc(r.grade)})`).join(", ")}` : ""}</span></div>`;
  if(!T){
    kutu.innerHTML = `<div class="gnohedef">${baslik}<div class="meta">Programda kredili
      ders bulunmamaktadır; hesaplama için ders seçiniz.</div></div>`;
    return;
  }
  const satirlar = hedefler.map(h => {
    const {T, C, P} = tabanlar[h.taban];
    const ikinci = h.taban === "ikinci";
    const once = ikinci ? `Bu dönem, yalnız ${esc(ik.label)} dersleri
      (<b class="mono">${T}</b> kredi): ` : "Bu dönem: ";
    let sag, alt;
    if(!T){
      const simdi = C ? P / C : null;
      sag = `<span class="${simdi !== null && simdi + 1e-9 >= h.min ? "gnook" : "meta"}">${
        simdi === null ? "henüz yok" : "bu dönem değişmiyor"}</span>`;
      alt = simdi === null ? `Bu dönem ${esc(ik.label)} dersi ve notlu
          ${esc(ik.label)} dersi bulunmadığından ortalama henüz hesaplanamamaktadır.`
        : `Bu dönem ${esc(ik.label)} dersi bulunmamaktadır; ${esc(ik.label)} ortalaması
          <b class="mono">${simdi.toFixed(2)}</b> olarak kalır.`;
    } else {
      const x = (h.min * (C + T) - P) / T;
      const enIyi = (P + 4 * T) / (C + T);
      if(x <= 1e-9){
        sag = `<span class="gnook">her durumda ✓</span>`;
        alt = once + "tüm derslerden FF alınsa bile ortalama eşiğin üzerinde kalır.";
      } else if(x > 4 + 1e-9){
        sag = `<span class="gnoyok">yetmiyor</span>`;
        alt = once + `tüm dersler AA olsa bile ortalama en fazla <b class="mono">${enIyi.toFixed(2)}</b>
          olur; eşiğe birden fazla dönemde ulaşılabilir.`;
      } else {
        const harf = HARF_PUAN.find(([, v]) => Number(v) + 1e-9 >= x);
        sag = `<b class="mono">≥ ${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)}</b>`;
        alt = once + `her dersten en az <b class="mono">${harf ? harf[0] : "AA"}</b> alınması yeterlidir.`;
      }
      alt = alt.charAt(0).toUpperCase() + alt.slice(1);
    }
    const kalan = kalanKisa(h, g, ik);
    return `<details class="gnosatir" data-taban="${h.taban}"${kalan.includes("gnoyok") ? " open" : ""}>
      <summary><span><b class="mono">${h.min.toFixed(2)}</b> <span class="gnoad">${h.adlar.map(a => `<span>${esc(a)}</span>`).join(" · ")}</span></span>
      <span class="gereken">${sag}</span> <span class="gereken">${kalan}</span></summary>
      <span class="gnoalt">${alt}</span>
      ${kalanSatiri(h, g, ik)}</details>`;
  }).join("");
  kutu.innerHTML = `<div class="gnohedef">${baslik}
    ${bilgiKutuHTML("gnoHedefBilgi", `<div class="meta gnonot">Bu değerler gereken notun hesabıdır. GNO transkriptten
      alınmıştır (<span class="mono">${g.value.toFixed(2)}</span>, tahmini).
      Tekrar alınan derste eski not yerine yeni not sayılmıştır (İTÜ'de son not
      geçerlidir); derslerin harf notlu olduğu varsayılmıştır.${kalanNotu(g)}</div>`)}
    <div class="gnosatirbas" aria-hidden="true"><span>Eşik</span><span>Bu dönem</span><span>Mezuniyete kadar</span></div>
    ${satirlar}
    <div class="gnokurtarmabar">
      <button type="button" class="ghost mini" id="gnoKurtarmaAcBtn">GNO kurtarma planı</button>
    </div>
  </div>`;
  const kBtn = $("#gnoKurtarmaAcBtn");
  if(kBtn) kBtn.addEventListener("click", () => gnoKurtarmaDialog());
}

async function gnoKurtarmaDialog(){
  const gnoMevcut = DATA.gpa && typeof DATA.gpa.value === "number" ? DATA.gpa.value : 0;
  const varsayilanHedef = Math.min(4, Math.max(2, Number((gnoMevcut + 0.3).toFixed(2)))).toFixed(2);
  openDialog(`
    <div class="eyebrow">Tekrar stratejisi</div>
    <h2>GNO kurtarma planı</h2>
    <p class="modenote">Kredi ağırlığı ve not farkına göre hangi derslerin tekrarının ortalamanızı en çok artıracağını hesaplar.</p>
    <div class="gkkontrol">
      <label><span>Hedef GNO</span>
        <input type="number" id="gkHedefGno" min="0" max="4" step="0.05" value="${esc(varsayilanHedef)}"></label>
      <label><span>Beklenen tekrar notu</span>
        <select id="gkHedefNot">
          <option value="AA">AA (4.00)</option>
          <option value="BA+" >BA+ (3.75)</option>
          <option value="BA" selected>BA (3.50)</option>
          <option value="BB+">BB+ (3.25)</option>
          <option value="BB">BB (3.00)</option>
          <option value="CB">CB (2.50)</option>
          <option value="CC">CC (2.00)</option>
        </select></label>
      <button type="button" class="ghost" id="gkHesaplaBtn">Hesapla</button>
    </div>
    <div id="gkSonuc"></div>`);

  const sonucEl = $("#gkSonuc");
  const gnoInp = /** @type {HTMLInputElement | null} */ ($("#gkHedefGno"));
  const notSel = /** @type {HTMLSelectElement | null} */ ($("#gkHedefNot"));
  const btn = /** @type {HTMLButtonElement | null} */ ($("#gkHesaplaBtn"));

  const hesapla = async () => {
    if(!sonucEl) return;
    if(!LIVE && !window.__ITUCAP_API__){
      sonucEl.innerHTML = `<div class="modenote">GNO kurtarma hesabı yerel sunucu (<span class="mono">make app</span>) üzerinden tam transkript verisiyle çalışır.</div>`;
      return;
    }
    const hedefGno = Math.min(4, Math.max(0, Number(gnoInp && gnoInp.value) || 2.5));
    const hedefNot = (notSel && notSel.value) || "BA";
    sonucEl.innerHTML = `<div class="meta">Hesaplanıyor…</div>`;
    try{
      const r = await api("/api/gno-kurtarma", {hedefGno, hedefNot});
      const d = r && r.kurtarma;
      if(!d){
        sonucEl.innerHTML = `<div class="empty">Veri alınamadı.</div>`;
        return;
      }
      const satirlar = (d.onerilenPlan && d.onerilenPlan.length ? d.onerilenPlan : d.adaylar || []).slice(0, 12);
      sonucEl.innerHTML = `
        <div class="gkozetsatir">
          <span class="chip">Mevcut GNO: <b class="mono">${Number(d.mevcutGno || 0).toFixed(2)}</b> (${Number(d.mevcutKredi || 0)} kr)</span>
          <span class="chip">Tekrarla tavan GNO: <b class="mono">${Number(d.ulasabilecegiEnYuksekGno || 0).toFixed(2)}</b></span>
          ${d.hedefeUlasildi
            ? `<span class="chip ok">Hedef (${Number(d.hedefGno || hedefGno).toFixed(2)}) tekrarlarla ulaşılabilir</span>`
            : `<span class="chip bad">Yalnız tekrarla ulaşılamıyor${d.ekYeniDersKredisi != null ? ` · +${d.ekYeniDersKredisi} kr yeni ders (${esc(d.hedefNot)}) gerekebilir` : ""}</span>`}
        </div>
        ${satirlar.length ? `<div class="gkliste">
          ${satirlar.map(a => `<div class="gksatir">
            <div class="gkkod">
              <b class="mono">${esc(a.course)}</b>
              ${a.name ? `<span class="meta">${esc(a.name)}</span>` : ""}
              <span class="chip">${Number(a.credits)} kr</span>
              <span class="chip mono">${esc(a.currentGrade)} → ${esc(a.targetGrade)}</span>
              ${a.failed ? `<span class="chip bad">kaldı</span>` : (a.conditional ? `<span class="chip unknown">şartlı</span>` : "")}
              ${a.offered ? `<span class="chip ok">bu dönem açılıyor</span>` : `<span class="chip">bu dönem kapalı</span>`}
            </div>
            <div class="gketki">
              <b class="mono">+${Number(a.delta || 0).toFixed(3)}</b> GNO
              ${a.cumGpa != null ? `<span class="meta">· Kümülatif <span class="mono">${Number(a.cumGpa).toFixed(2)}</span></span>` : ""}
            </div>
          </div>`).join("")}
        </div>` : `<div class="empty">${esc(hedefNot)} notunun altında tekrarlanabilecek ders bulunmamaktadır.</div>`}`;
    }catch(err){
      const msg = err && typeof err === "object" && "message" in err ? String(err.message) : "Hesaplanamadı";
      sonucEl.innerHTML = `<div class="empty">${esc(msg)}</div>`;
    }
  };
  if(btn) btn.addEventListener("click", () => { void hesapla(); });
  if(notSel) notSel.addEventListener("change", () => { void hesapla(); });
  await hesapla();
}

/* ★★ FAZ 71 — DÖNEM SONU NOT SENARYOSU ("bu notları alırsam ne olur").
   GNO hedefi soruyu tersinden soruyordu (eşik için hangi ortalama gerekir);
   öğrencinin kurduğu cümle ise "MAT 210E'den CC, BLG 223E'den BB alırsam
   GNO'm, ÇAP ortalamam ve gelecek dönem kredi sınırım ne olur". Taban GNO
   hedefiyle AYNI (`gnoTabani`: tekrar alınan dersin eski notu düşülür);
   eşikler `DATA.gpa.thresholds`, kredi sınırı `DATA.load.bands`
   (kurallar.toml). Seçimler yalnız bu tarayıcıda hatırlanır (kolaylık);
   hiçbir kayda yazılmaz. */
let NOT_SENARYO = null;
function notSenaryo(){
  if(NOT_SENARYO) return NOT_SENARYO;
  try{ NOT_SENARYO = JSON.parse(localStorage_get("notSenaryo") || "{}") || {}; }
  catch(e){ NOT_SENARYO = {}; }
  return NOT_SENARYO;
}
let NOT_SENARYO_TEKRAR = null;
function notSenaryoTekrar(){
  if(NOT_SENARYO_TEKRAR) return NOT_SENARYO_TEKRAR;
  try{ NOT_SENARYO_TEKRAR = JSON.parse(localStorage_get("notSenaryoTekrar") || "{}") || {}; }
  catch(e){ NOT_SENARYO_TEKRAR = {}; }
  return NOT_SENARYO_TEKRAR;
}
function notSenaryoTekrarKaydet(m){
  NOT_SENARYO_TEKRAR = m;
  localStorage_set("notSenaryoTekrar", JSON.stringify(m));
}
const NS_PUAN = Object.fromEntries(HARF_PUAN);
const yuvarla2 = (x) => Math.round(x * 100 + 1e-9) / 100;
function senaryoHesapla(secili, notlar, ekstraListe){
  const g = DATA.gpa || {};
  const notlu = secili.filter(p => notlar[p.cand.course] in NS_PUAN);
  const ekstra = (ekstraListe || []).filter(e => e.hedef in NS_PUAN);
  const kr = (l) => l.reduce((a, p) => a + p.cand.credits, 0);
  const pu = (l) => l.reduce((a, p) => a + p.cand.credits * NS_PUAN[notlar[p.cand.course]], 0);
  const ekKredi = ekstra.reduce((a, e) => a + e.credits, 0);
  const ekYeniPuan = ekstra.reduce((a, e) => a + e.credits * NS_PUAN[e.hedef], 0);
  const ekEskiKredi = ekstra.reduce((a, e) => a + e.credits, 0);
  const ekEskiPuan = ekstra.reduce((a, e) => a + e.points, 0);
  const T = kr(notlu) + ekKredi;
  const r = {notlu, ekstra, eksik: secili.length - notlu.length, T, toplamT: T,
             donem: T ? (pu(notlu) + ekYeniPuan) / T : null,
             gno: null, ikinci: null};
  if(g.counted && T){
    const b = gnoTabani(g.credits, g.points, notlu);
    const C = b.C - ekEskiKredi;
    const P = b.P - ekEskiPuan;
    r.gno = (C + T) ? (P + pu(notlu) + ekYeniPuan) / (C + T) : null;
  }
  const ik = (g.secondGpa || [])[0];
  if(ik){
    const kod = new Set(ik.codes);
    const l = notlu.filter(p => kod.has(p.cand.course));
    const ekIk = ekstra.filter(e => kod.has(e.course));
    const b = gnoTabani(ik.credits, ik.points, l);
    const C = b.C - ekIk.reduce((a, e) => a + e.credits, 0);
    const P = b.P - ekIk.reduce((a, e) => a + e.points, 0);
    const Ti = kr(l) + ekIk.reduce((a, e) => a + e.credits, 0);
    const Pi = pu(l) + ekIk.reduce((a, e) => a + e.credits * NS_PUAN[e.hedef], 0);
    r.ikinciAd = ik.label;
    r.ikinciSimdi = ik.credits ? ik.points / ik.credits : null;
    r.ikinci = (C + Ti) ? (P + Pi) / (C + Ti) : r.ikinciSimdi;
  }
  return r;
}
/* Yönetmeliğin GNO bantlarından sınır — `policy.load_limit` ile aynı kural:
   GNO'nun tuttuğu bantların en yükseği. */
function bantSiniri(gno){
  const B = (DATA.load && DATA.load.bands) || [];
  const tutan = B.filter(b => gno + 1e-9 >= b.minGpa);
  return tutan.length ? Math.max(...tutan.map(b => b.max)) : null;
}
/* ★★ Faz 88 — "geçmişteki ortanca notla doldur". Derecelenebilen (Faz 87:
   yeterli veri, harf notlu) dersin olağan dönemlerindeki ortanca harf notu.
   Kişisel tahmin DEĞİL; öğrencinin "tipik bir sonuçla GNO'm ne olur"
   sorusuna başlangıç noktası. */
let NS_ORTANCA = null;          // son "ortanca" uygulamasının özeti (oturumluk)
const ortancaNot = (c) => { const z = zorlukOf(c); return z && z.median in NS_PUAN ? z.median : null; };
const ortancaIpucu = (c) => { const m = ortancaNot(c);
  return m ? ` <span class="meta nsortanca" title="Geçmişte dersi alan öğrencilerin ortanca harf notu (olağan dönemler, VF hariç)">ortanca <b class="mono">${m}</b></span>` : ""; };
function renderNotSenaryo(odak){
  const kutu = $("#notSenaryoBody");
  if(!kutu) return;
  const g = DATA.gpa;
  const secili = picks().filter(p => (p.cand.credits || 0) > 0);
  if(!g || !secili.length){ kutu.innerHTML = ""; return; }
  const notlar = notSenaryo();
  const seciliKod = new Set(secili.map(p => p.cand.course));
  const yukselt = (g.improvable || []).filter(x => !seciliKod.has(x.course));
  const yukseltHarita = Object.fromEntries(yukselt.map(x => [x.course, x]));
  const ekstraMap = notSenaryoTekrar();
  const ekstraListe = Object.keys(ekstraMap)
    .filter(k => yukseltHarita[k])
    .map(k => Object.assign({hedef: ekstraMap[k]}, yukseltHarita[k]));
  const r = senaryoHesapla(secili, notlar, ekstraListe);
  const secim = (c) => `<select class="nssec" data-ns="${esc(c)}"
      aria-label="${esc(c)} için beklenen not"><option value="">—</option>${
      HARF_PUAN.slice().reverse().map(([h]) =>
        `<option${notlar[c] === h ? " selected" : ""}>${h}</option>`).join("")}</select>`;
  const satirlar = secili.map(p => {
    const rt = (g.retake || {})[p.cand.course];
    return `<tr><td><b class="mono">${esc(p.cand.course)}</b>${ortancaIpucu(p.cand)} <span class="nsad">${esc(p.cand.name || "")}</span>${rt ? ` <span class="chip unknown"
        title="Eski not ortalamadan düşülür; son alınan not geçerlidir">tekrar · eski ${
        esc(rt.grade)}</span>` : ""}</td>
      <td class="mono sayi">${p.cand.credits}</td><td>${secim(p.cand.course)}</td></tr>`;
  }).join("") + ekstraListe.map(e => {
    const sec = `<select class="nssec-ek" data-nsek="${esc(e.course)}"
      aria-label="${esc(e.course)} için hedeflenen tekrar notu">${
      HARF_PUAN.slice().reverse().map(([h]) =>
        `<option${e.hedef === h ? " selected" : ""}>${h}</option>`).join("")}</select>`;
    return `<tr><td><b class="mono">${esc(e.course)}</b> <span class="nsad">${esc(e.name || "")}</span> <span class="chip unknown"
        title="Transkriptten simüle edilen tekrar; eski not yerine yeni not sayılır">tekrar simülasyonu · eski ${
        esc(e.grade)}</span></td>
      <td class="mono sayi">${e.credits}</td>
      <td>${sec} <button type="button" class="ghost mini" data-nstekrar-sil="${esc(e.course)}"
        aria-label="${esc(e.course)} tekrar simülasyonunu kaldır">×</button></td></tr>`;
  }).join("");
  const eklenebilir = yukselt.filter(x => !(x.course in ekstraMap));
  const ok = (v, min) => yuvarla2(v) + 1e-9 >= min;
  const esikler = !r.toplamT ? [] : (g.thresholds || [])
    .filter(t => t.min > 0 && !kayitliBasvuru(t))
    .map(t => {
      const v = t.basis === "ikinci anadal" ? r.ikinci : r.gno;
      return v === null ? "" : `<span class="cat ${ok(v, t.min) ? "ok" : "no"}">${
        esc(t.label)} ≥ ${t.min.toFixed(2)} ${ok(v, t.min) ? "✓" : "✗"}</span>`;
    }).join("");
  const ituBantlar = (!r.toplamT || r.gno === null) ? "" : [
    [1.80, "Akademik yetersizlik sınırı"],
    [2.00, "Mezuniyet tabanı"],
    [3.00, "Onur"],
    [3.50, "Yüksek onur"],
  ].filter(([min]) => min !== 2 || !(g.thresholds || []).some(t => t.kind === "mezuniyet" && t.min === 2 && t.basis !== "ikinci anadal")).map(([min, ad]) => {
    const m = Number(min);
    return `<span class="cat ${ok(r.gno, m) ? "ok" : "no"}">${
      esc(String(ad))} ≥ ${m.toFixed(2)} ${ok(r.gno, m) ? "✓" : "✗"}</span>`;
  }).join("");
  const L = DATA.load || {};
  const simdiSinir = L.max || null;
  const sonraSinir = r.gno !== null && DATA.unit === "kredi" ? bantSiniri(yuvarla2(r.gno)) : null;
  const ok2 = (a, b) => `<b class="mono">${a}</b>${b !== undefined && b !== null
    ? ` <span aria-hidden="true">→</span> <b class="mono">${b}</b>` : ""}`;
  const deltaBadge = (g.counted && r.gno !== null) ? (() => {
    const fark = +(yuvarla2(r.gno) - yuvarla2(g.value)).toFixed(2);
    if(!fark) return `<span class="nsdelta">(±0.00)</span>`;
    return `<span class="nsdelta ${fark > 0 ? "arti" : "eksi"}">(${fark > 0 ? "+" : ""}${fark.toFixed(2)})</span>`;
  })() : "";
  const sonuc = !r.toplamT
    ? `<div class="nsbos"><span class="meta">Sonucu görmek için en az bir ders için beklenen notu seçiniz.</span>${
        secili.some(p => ortancaNot(p.cand)) ? `<button type="button" class="ghost mini" id="nsOrtancaBtn">Geçmişteki ortanca notlarla doldur</button>` : ""}</div>`
    : `<div class="nssonuc">
        <div>Dönem ortalaması: <b class="mono">${r.donem.toFixed(2)}</b>
          <span class="meta">(${r.notlu.length + r.ekstra.length} ders, ${r.toplamT} kredi${
            r.ekstra.length ? `, ${r.ekstra.length} tekrar simülasyonu dahil` : ""})</span></div>
        <div>GNO (tahmini): ${g.counted ? ok2(g.value.toFixed(2), yuvarla2(r.gno).toFixed(2)) + deltaBadge
          : `<span class="meta">bilinmemektedir; harf notu girilmiş ders bulunmadığından
             yalnızca dönem ortalaması hesaplanmıştır.</span>`}</div>
        ${r.ikinciAd ? `<div>${esc(r.ikinciAd)} ortalaması: ${r.ikinciSimdi === null
          ? (r.ikinci === null ? `<span class="meta">henüz hesaplanamamaktadır</span>`
             : ok2("—", yuvarla2(r.ikinci).toFixed(2)))
          : ok2(r.ikinciSimdi.toFixed(2), r.ikinci === null ? null : yuvarla2(r.ikinci).toFixed(2))}</div>` : ""}
        ${sonraSinir ? `<div>Gelecek dönem kredi sınırı (yönetmelik): ${
          ok2(simdiSinir || "—", sonraSinir)} kredi</div>` : ""}
        ${esikler ? `<div class="nsesik">${esikler}</div>` : ""}
        ${ituBantlar ? `<div class="nsbantlar">${ituBantlar}</div>` : ""}
        ${r.eksik ? `<div class="meta">${r.eksik} ders için not seçilmediğinden hesaba
          katılmamıştır.</div>` : ""}
        <div class="nskalma" data-kalma="ns">${kalmaNsIcerik()}</div>
      </div>`;
  kutu.innerHTML = `<div class="gnohedef notsenaryo">
    <div class="gnobaslik"><b>Dönem sonu not senaryosu</b>
      ${bilgiDugmeHTML("nsBilgi", "Not senaryosu açıklaması")}</div>
    ${bilgiKutuHTML("nsBilgi", `<p>Programdaki dersler için beklenen notları seçiniz; sonuç anında hesaplanır, hiçbir kayda yazılmaz.</p>
      <div class="meta gnonot">Hesap tahminidir: GNO transkriptten alınmıştır; tekrar
        alınan derste eski not yerine yeni not sayılır. Kredi sınırı İTÜ Lisans Eğitim ve
        Öğretim Yönetmeliği MADDE 17'deki GNO bantlarından hesaplanır.</div>`)}
    <div class="nsust"><label>Tümüne uygula:
      <select id="nsHepsi" aria-label="Tüm derslere aynı notu uygula"><option value="">seçiniz</option>
        ${HARF_PUAN.slice().reverse().map(([h]) => `<option>${h}</option>`).join("")}
        ${secili.some(p => ortancaNot(p.cand)) ? `<option value="ortanca">geçmişteki ortanca not</option>` : ""}
        <option value="temizle">temizle</option></select></label>${
        notGirilebilir() ? ` <button type="button" class="ghost mini" data-dn-ac>Açıklanan notları gir</button>` : ""}</div>
    ${NS_ORTANCA ? `<div class="meta nsortancanot" role="status">${NS_ORTANCA.uygulanan} derse
      geçmişteki ortanca harf notu yazılmıştır${NS_ORTANCA.eksik ? `; <b>${NS_ORTANCA.eksik}</b>
      ders için geçmiş veri bulunmadığından notu elle seçiniz` : ""}. Ortanca not, dersi
      geçmişte alan öğrencilerin ortasındaki notudur (olağan dönemler, VF hariç); kişisel
      bir tahmin değildir.</div>` : ""}
    <div class="nskaydir"><table class="nstablo"><thead><tr><th>Ders</th>
      <th class="sayi">Kredi</th><th>Beklenen not</th></tr></thead>
      <tbody>${satirlar}</tbody></table></div>
    ${sonuc}
    ${eklenebilir.length ? `<div class="nstekrarbar"><label>Geçmişten ders yükseltme simüle et:
      <select id="nsTekrarEkle" aria-label="Geçmişte alınan bir dersi tekrar simülasyonuna ekle">
        <option value="">ders seçiniz (AA altı ${eklenebilir.length} ders)</option>
        ${eklenebilir.map(x => `<option value="${esc(x.course)}">${esc(x.course)} · eski ${
          esc(x.grade)} (${x.credits} kr)${x.name ? " — " + esc(x.name) : ""}</option>`).join("")}
      </select></label></div>` : ""}
  </div>`;
  kutu.querySelectorAll(".nssec").forEach(s => s.addEventListener("change", () => {
    NS_ORTANCA = null;                       // tek tek seçim: toplu uygulamanın notu eskidi
    if(s.value) notlar[s.dataset.ns] = s.value; else delete notlar[s.dataset.ns];
    localStorage_set("notSenaryo", JSON.stringify(notlar));
    renderNotSenaryo(s.dataset.ns);        // yeniden çizim odağı kaybettirmesin
  }));
  kutu.querySelectorAll(".nssec-ek").forEach(s => s.addEventListener("change", () => {
    ekstraMap[s.dataset.nsek] = s.value;
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo(s.dataset.nsek);
  }));
  kutu.querySelectorAll("[data-nstekrar-sil]").forEach(b => b.addEventListener("click", () => {
    delete ekstraMap[b.dataset.nstekrarSil];
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo();
  }));
  const ekSec = $("#nsTekrarEkle");
  if(ekSec) ekSec.addEventListener("change", () => {
    if(!ekSec.value) return;
    ekstraMap[ekSec.value] = "BA";
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo(ekSec.value);
  });
  if(odak){
    const hedef = [...kutu.querySelectorAll(".nssec,.nssec-ek")].find(
      x => (x.dataset.ns || x.dataset.nsek) === odak)
      || (odak === "*" ? $("#nsHepsi") : null);
    if(hedef) hedef.focus();
  }
  kalmaBagla(); kalmaOto();        // Faz 75 — FF seçilince kendiliğinden
  const hep = $("#nsHepsi"), ortBtn = $("#nsOrtancaBtn");
  if(ortBtn) ortBtn.addEventListener("click", () => { hep.value = "ortanca"; hep.dispatchEvent(new Event("change")); });
  if(hep) hep.addEventListener("change", () => {
    NS_ORTANCA = null;
    if(hep.value === "ortanca"){
      /* Faz 88 — verisi olan derse ortanca; olmayanın seçimine DOKUNULMUYOR
         (bilinmeyen, bilinen gibi doldurulmaz) ve sayısı söyleniyor. */
      NS_ORTANCA = {uygulanan: 0, eksik: 0};
      secili.forEach(p => { const m = ortancaNot(p.cand);
        if(m){ notlar[p.cand.course] = m; NS_ORTANCA.uygulanan++; } else NS_ORTANCA.eksik++; });
    }
    else {
      secili.forEach(p => { if(hep.value === "temizle") delete notlar[p.cand.course];
                            else if(hep.value) notlar[p.cand.course] = hep.value; });
      if(hep.value === "temizle") notSenaryoTekrarKaydet({});
    }
    localStorage_set("notSenaryo", JSON.stringify(notlar));
    renderNotSenaryo("*");
  });
}

/* ★★ FAZ 172 — DÖNEM İÇİ PUAN & FİNAL HEDEFİ HESAPLAYICI.
   Her dersin kendi ders izlencesi (vize, ödev, lab, quiz, final ağırlıkları)
   ve alınan puanlar tarayıcıda (`itucap.donemPuan`) saklanır; tam yedeğe
   de dahildir. Kalan ağırlık (ör. final) için her harf notu ve özel hedef
   puan adına gereken not anında hesaplanır; İTÜ final barajı da desteklenir. */
let DONEM_PUAN = null;
let DP_SECILI_DERS = "";
const DP_ESIKLER = [
  ["DD", 50], ["DC", 55], ["CC", 60], ["CB", 65],
  ["BB", 70], ["BA", 75], ["AA", 85],
];
const DP_SABLONLAR = {
  "1v": {
    ad: "1 Vize + Final (40/60)",
    bilesenler: [
      {ad: "Vize", agirlik: 40, puan: "", final: false},
      {ad: "Final", agirlik: 60, puan: "", final: true},
    ],
  },
  "2v": {
    ad: "2 Vize + Final (25/25/50)",
    bilesenler: [
      {ad: "Vize 1", agirlik: 25, puan: "", final: false},
      {ad: "Vize 2", agirlik: 25, puan: "", final: false},
      {ad: "Final", agirlik: 50, puan: "", final: true},
    ],
  },
  "vo": {
    ad: "Vize + Ödev + Final (30/20/50)",
    bilesenler: [
      {ad: "Vize", agirlik: 30, puan: "", final: false},
      {ad: "Ödev / Proje", agirlik: 20, puan: "", final: false},
      {ad: "Final", agirlik: 50, puan: "", final: true},
    ],
  },
  "vlo": {
    ad: "Vize + Lab + Ödev + Final (25/15/20/40)",
    bilesenler: [
      {ad: "Vize", agirlik: 25, puan: "", final: false},
      {ad: "Lab", agirlik: 15, puan: "", final: false},
      {ad: "Ödev", agirlik: 20, puan: "", final: false},
      {ad: "Final", agirlik: 40, puan: "", final: true},
    ],
  },
};
function donemPuanVerisi(){
  if(DONEM_PUAN) return DONEM_PUAN;
  try{
    const o = JSON.parse(localStorage_get("donemPuan") || "{}");
    DONEM_PUAN = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ DONEM_PUAN = {}; }
  return DONEM_PUAN;
}
function donemPuanKaydet(){
  localStorage_set("donemPuan", JSON.stringify(donemPuanVerisi()));
}
function donemPuanVarsayilan(){
  return {
    baraj: 40,
    hedef: 70,
    bilesenler: DP_SABLONLAR.vo.bilesenler.map(x => ({...x})),
  };
}
function donemPuanDersKaydi(ders, olustur){
  const tum = donemPuanVerisi();
  if(!tum[ders]){
    if(!olustur) return donemPuanVarsayilan();
    tum[ders] = donemPuanVarsayilan();
  }
  const k = tum[ders];
  if(!Array.isArray(k.bilesenler) || !k.bilesenler.length){
    k.bilesenler = DP_SABLONLAR.vo.bilesenler.map(x => ({...x}));
  }
  if(typeof k.baraj !== "number" || Number.isNaN(k.baraj)) k.baraj = 40;
  if(typeof k.hedef !== "number" || Number.isNaN(k.hedef)) k.hedef = 70;
  return k;
}
function donemPuanHesapla(kayit){
  const list = (kayit && kayit.bilesenler) || [];
  let toplamAgirlik = 0, notluAgirlik = 0, kalanAgirlik = 0, kazanilan = 0;
  let finalVar = false, finalNotlu = false;
  /** @type {number | null} */
  let finalPuan = null;
  list.forEach(b => {
    const w = Math.max(0, Number(b.agirlik) || 0);
    toplamAgirlik += w;
    if(b.final) finalVar = true;
    const bos = b.puan === "" || b.puan === null || b.puan === undefined;
    const p = bos ? NaN : Number(b.puan);
    if(!Number.isNaN(p) && p >= 0){
      const kisit = Math.min(100, Math.max(0, p));
      notluAgirlik += w;
      kazanilan += kisit * w / 100;
      if(b.final){ finalNotlu = true; finalPuan = kisit; }
    }else{
      kalanAgirlik += w;
    }
  });
  const baraj = Math.max(0, Math.min(100, Number(kayit && kayit.baraj) || 0));
  const mevcutOrtalama = notluAgirlik > 0 ? (kazanilan * 100 / notluAgirlik) : null;
  const barajAlti = finalVar && finalNotlu && baraj > 0 && finalPuan !== null && finalPuan < baraj;
  const gereken = (hedefToplam) => {
    const H = Number(hedefToplam) || 0;
    if(barajAlti) return {durum: "imkansiz", deger: null, neden: "baraj"};
    if(kalanAgirlik <= 1e-9){
      return {durum: kazanilan + 1e-9 >= H ? "tamam" : "imkansiz", deger: null, neden: "bitti"};
    }
    const ham = (H - kazanilan) * 100 / kalanAgirlik;
    if(ham > 100 + 1e-9) return {durum: "imkansiz", deger: ham, neden: "ust"};
    if(ham <= 1e-9){
      if(baraj > 0 && finalVar && !finalNotlu) return {durum: "baraj", deger: baraj, ham: 0};
      return {durum: "tamam", deger: 0};
    }
    if(baraj > 0 && finalVar && !finalNotlu && ham < baraj){
      return {durum: "baraj", deger: baraj, ham};
    }
    return {durum: "gerekli", deger: ham};
  };
  let tahminiHarf = "";
  if(kalanAgirlik <= 1e-9 && toplamAgirlik > 0){
    if(barajAlti) tahminiHarf = "FF";
    else {
      tahminiHarf = "FF";
      DP_ESIKLER.forEach(([h, min]) => { if(kazanilan + 1e-9 >= Number(min)) tahminiHarf = String(h); });
    }
  }
  return {toplamAgirlik, notluAgirlik, kalanAgirlik, kazanilan, mevcutOrtalama,
          baraj, finalVar, finalNotlu, barajAlti, gereken, tahminiHarf};
}
function donemPuanDersListesi(){
  const adHarita = new Map();
  picks().filter(p => !p.sec.busy).forEach(p => {
    adHarita.set(p.cand.course, p.cand.name || "");
  });
  Object.keys(donemPuanVerisi()).forEach(kod => {
    if(!adHarita.has(kod)){
      const c = candOf(kod);
      adHarita.set(kod, c ? (c.name || "") : "");
    }
  });
  return [...adHarita.entries()].map(([kod, ad]) => ({kod, ad}));
}
function donemPuanSonucHTML(ders, kayit){
  const h = donemPuanHesapla(kayit);
  const agirlikOk = Math.abs(h.toplamAgirlik - 100) < 1e-6;
  const kartHTML = (etiket, esik) => {
    const g = h.gereken(esik);
    let yazi = "", alt = "";
    if(g.durum === "tamam"){
      yazi = "Garanti ✓";
      alt = h.kalanAgirlik > 0 ? "puan eşiği aşıldı" : `toplam ${h.kazanilan.toFixed(1)}`;
    }else if(g.durum === "baraj"){
      yazi = `≥ ${g.deger.toFixed(0)} (baraj)`;
      alt = `puan gereksinimi: ${Math.max(0, g.ham || 0).toFixed(1)}`;
    }else if(g.durum === "imkansiz"){
      yazi = g.neden === "baraj" ? "Baraj altı" : "İmkânsız";
      alt = g.neden === "baraj" ? `final < ${h.baraj}`
        : (g.deger != null ? `gereken ${g.deger.toFixed(1)} > 100` : `toplam ${h.kazanilan.toFixed(1)}`);
    }else{
      yazi = `≥ ${g.deger.toFixed(1)}`;
      alt = `kalan %${+h.kalanAgirlik.toFixed(1)} üzerinden`;
    }
    return `<div class="dphedefkart ${g.durum}">
      <div><b>${esc(etiket)}</b> <span class="meta">(${esik})</span></div>
      <div class="dpdurum">${yazi}</div>
      <div class="meta">${alt}</div>
    </div>`;
  };
  const hedefPuan = Math.max(0, Math.min(100, Number(kayit.hedef) || 70));
  const hedefHarf = (() => {
    if(h.tahminiHarf) return h.tahminiHarf;
    let out = "DD";
    DP_ESIKLER.forEach(([harf, min]) => { if(hedefPuan + 1e-9 >= Number(min)) out = String(harf); });
    return out;
  })();
  return `
    <div class="dpagirlik">
      <span>Toplam ağırlık: <b class="mono ${agirlikOk ? "ok" : "uyari"}">%${+h.toplamAgirlik.toFixed(1)}</b>${
        agirlikOk ? " ✓" : " — %100 olmalıdır"}</span>
      <span>Notlandırılan: <b class="mono">%${+h.notluAgirlik.toFixed(1)}</b> · Kalan: <b class="mono">%${+h.kalanAgirlik.toFixed(1)}</b></span>
    </div>
    <div class="dpozet">
      <div>Kazanılan puan: <b class="mono">${h.kazanilan.toFixed(1)}</b> / 100</div>
      <div>Girilen ortalaması: <b class="mono">${h.mevcutOrtalama != null ? h.mevcutOrtalama.toFixed(1) : "—"}</b></div>
      ${h.tahminiHarf ? `<div>Tahmini harf (referans): <b class="mono">${esc(h.tahminiHarf)}</b></div>` : ""}
      ${h.barajAlti ? `<div style="color:var(--danger)"><b>Final barajı (${h.baraj}) altında</b></div>` : ""}
    </div>
    <div class="dphedefler">
      ${kartHTML("Özel hedef", hedefPuan)}
      ${DP_ESIKLER.map(([harf, min]) => kartHTML(harf, min)).join("")}
    </div>
    <div class="dpust" style="margin-bottom:0">
      <button type="button" class="ghost mini" id="dpSenaryoAktar" data-harf="${esc(hedefHarf)}">Not senaryosuna ${esc(hedefHarf)} olarak aktar</button>
      ${bilgiDugmeHTML("dpBilgi", "Harf eşiği açıklaması")}
    </div>
    ${bilgiKutuHTML("dpBilgi", "Harf eşikleri referans amaçlıdır; İTÜ'de bağıl değerlendirme nedeniyle sınıf ortalamasına göre değişebilir.")}`;
}
let DP_ACIK = false;
function renderDonemPuan(secDers, ac){
  const kutu = $("#donemPuanBody");
  if(!kutu) return;
  const dersler = donemPuanDersListesi();
  if(!dersler.length){ kutu.innerHTML = ""; return; }
  const cs = $("#creditSection");
  if(cs && cs.hidden){
    cs.hidden = false;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(ac === true) DP_ACIK = true;
  if(secDers && dersler.some(d => d.kod === secDers)) DP_SECILI_DERS = secDers;
  if(!DP_SECILI_DERS || !dersler.some(d => d.kod === DP_SECILI_DERS)) DP_SECILI_DERS = dersler[0].kod;
  const ders = DP_SECILI_DERS;
  const kayit = donemPuanDersKaydi(ders, false);
  const takvimOgeleri = (typeof kisiselTarihler === "function" ? kisiselTarihler() : [])
    .filter(x => x.course === ders && Number(x.weight) > 0);
  kutu.innerHTML = `<details class="gnohedef dpkutu dpkatli" id="dpKatli"${DP_ACIK ? " open" : ""}>
    <summary class="gnobaslik"><b>Dönem içi puan ve final hedefi</b>
      <span class="meta">vize / ödev / final</span></summary>
    <div class="dpust">
      <label>Ders
        <select id="dpDers" aria-label="Puan hesaplanacak ders">
          ${dersler.map(d => `<option value="${esc(d.kod)}"${d.kod === ders ? " selected" : ""}>${
            esc(d.kod)}${d.ad ? " — " + esc(d.ad) : ""}</option>`).join("")}
        </select></label>
      <label>Final barajı
        <input type="number" id="dpBaraj" min="0" max="100" step="1" value="${kayit.baraj}"
          aria-label="Final barajı puanı"></label>
      <label>Özel hedef puan
        <input type="number" id="dpHedef" min="0" max="100" step="1" value="${kayit.hedef}"
          aria-label="Özel hedef toplam puan"></label>
    </div>
    <div class="dpsablon">
      <span class="meta">Hazır dağılım:</span>
      ${Object.entries(DP_SABLONLAR).map(([k, s]) =>
        `<button type="button" class="ghost mini" data-dp-sablon="${k}">${esc(s.ad)}</button>`).join("")}
      ${takvimOgeleri.length ? `<button type="button" class="ghost mini" id="dpTakvimAktar">Takvimden ağırlıkları aktar (${takvimOgeleri.length})</button>` : ""}
    </div>
    <div class="nskaydir">
      <table class="dptablo">
        <thead><tr><th>Bileşen</th><th>Ağırlık (%)</th><th>Puan (0–100)</th><th>Final</th><th></th></tr></thead>
        <tbody>
          ${kayit.bilesenler.map((b, i) => `<tr data-dpi="${i}">
            <td><input type="text" data-dp-alan="ad" value="${esc(b.ad)}" aria-label="Bileşen adı"></td>
            <td><input type="number" data-dp-alan="agirlik" min="0" max="100" step="1" value="${esc(b.agirlik)}" aria-label="Ağırlık yüzdesi"></td>
            <td><input type="number" data-dp-alan="puan" min="0" max="100" step="0.5" value="${esc(b.puan)}" placeholder="bekleniyor" aria-label="Alınan puan"></td>
            <td><label class="dpfinal"><input type="checkbox" data-dp-alan="final"${b.final ? " checked" : ""} aria-label="Final sınavı"></label></td>
            <td><button type="button" class="ghost mini" data-dp-sil="${i}" aria-label="Bileşeni kaldır">×</button></td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <div class="dpust" style="margin-top:0">
      <button type="button" class="ghost mini" id="dpEkle">+ Bileşen ekle</button>
      <button type="button" class="ghost mini" id="dpSifirla">Puanları temizle</button>
    </div>
    <div id="dpSonuc">${donemPuanSonucHTML(ders, kayit)}</div>
  </details>`;

  const dpDet = $("#dpKatli");
  if(dpDet) dpDet.addEventListener("toggle", () => { DP_ACIK = dpDet.open; });

  const sonucYenile = () => {
    const el = $("#dpSonuc");
    if(!el) return;
    el.innerHTML = donemPuanSonucHTML(ders, donemPuanDersKaydi(ders, false));
    wireSenaryoAktar();
  };
  const wireSenaryoAktar = () => {
    const b = $("#dpSenaryoAktar");
    if(!b) return;
    b.addEventListener("click", () => {
      const harf = b.dataset.harf;
      if(!harf || !(harf in NS_PUAN)) return;
      const notlar = notSenaryo();
      notlar[ders] = harf;
      localStorage_set("notSenaryo", JSON.stringify(notlar));
      renderNotSenaryo();
      say2(`${ders} için not senaryosu ${harf} olarak güncellendi`);
    });
  };
  wireSenaryoAktar();

  $("#dpDers").addEventListener("change", (e) => renderDonemPuan(e.target.value, true));
  $("#dpBaraj").addEventListener("input", (e) => {
    const k = donemPuanDersKaydi(ders, true);
    k.baraj = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    donemPuanKaydet(); sonucYenile();
  });
  $("#dpHedef").addEventListener("input", (e) => {
    const k = donemPuanDersKaydi(ders, true);
    k.hedef = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    donemPuanKaydet(); sonucYenile();
  });
  kutu.querySelectorAll("[data-dp-sablon]").forEach(btn => btn.addEventListener("click", () => {
    const sab = DP_SABLONLAR[btn.dataset.dpSablon];
    if(!sab) return;
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler = sab.bilesenler.map(x => ({...x}));
    donemPuanKaydet(); renderDonemPuan(ders, true);
  }));
  const tkBtn = $("#dpTakvimAktar");
  if(tkBtn) tkBtn.addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    const aktarilan = takvimOgeleri.map(x => ({
      ad: x.title || (KISISEL_TUR && KISISEL_TUR[x.kind]) || "Etkinlik",
      agirlik: Math.max(0, Math.min(100, Number(x.weight) || 0)),
      puan: "",
      final: x.kind === "final",
    }));
    const top = aktarilan.reduce((a, b) => a + b.agirlik, 0);
    if(top < 100 && !aktarilan.some(x => x.final)){
      aktarilan.push({ad: "Final", agirlik: +(100 - top).toFixed(1), puan: "", final: true});
    }
    k.bilesenler = aktarilan;
    donemPuanKaydet(); renderDonemPuan(ders, true);
    say2("Takvimdeki ağırlıklar aktarıldı");
  });
  kutu.querySelectorAll("tr[data-dpi]").forEach(tr => {
    const i = Number(tr.dataset.dpi);
    tr.querySelectorAll("[data-dp-alan]").forEach(inp => {
      const evAd = inp.type === "checkbox" ? "change" : "input";
      inp.addEventListener(evAd, () => {
        const k = donemPuanDersKaydi(ders, true);
        if(!k.bilesenler[i]) return;
        const alan = inp.dataset.dpAlan;
        if(alan === "final") k.bilesenler[i].final = inp.checked;
        else if(alan === "agirlik") k.bilesenler[i].agirlik = Math.max(0, Math.min(100, Number(inp.value) || 0));
        else if(alan === "puan") k.bilesenler[i].puan = inp.value === "" ? "" : Math.max(0, Math.min(100, Number(inp.value)));
        else k.bilesenler[i].ad = inp.value;
        donemPuanKaydet(); sonucYenile();
      });
    });
  });
  kutu.querySelectorAll("[data-dp-sil]").forEach(btn => btn.addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    if(k.bilesenler.length <= 1) return;
    k.bilesenler.splice(Number(btn.dataset.dpSil), 1);
    donemPuanKaydet(); renderDonemPuan(ders, true);
  }));
  $("#dpEkle").addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler.push({ad: "Quiz / Ödev", agirlik: 10, puan: "", final: false});
    donemPuanKaydet(); renderDonemPuan(ders, true);
  });
  $("#dpSifirla").addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler.forEach(b => { b.puan = ""; });
    donemPuanKaydet(); renderDonemPuan(ders, true);
  });
}

/* ★★ FAZ 75 — KALMA RİSKİ: "bu dersten kalırsam mezuniyetim ne kadar gecikir?"
   Cevap haritayı yeniden kurarak ölçülüyor (`/api/kalmariski`, salt okunur):
   taban = bu dönemin PROGRAMI (ızgaradaki seçim) geçilmiş; her ders için o
   ders çıkarılıp yeniden kuruluyor. Önşart zinciri, açıldığı yarıyıl ve kredi
   sınırı haritanın kendi kuralları.
   KENDİLİĞİNDEN, ama yalnız sonucun GÖRÜNDÜĞÜ yerde (`kalmaOto`): yol
   haritası görünümü açıkken ya da not senaryosunda FF seçilmişken. Ölçüldü:
   gerçek katalogda Pyodide'de 6 ders için 0,35 sn; ızgaradaki her
   değişiklikte bunu ödemek gereksiz olurdu. Sonuç program, sınır ve durum
   sürümüne bağlı; biri değişince eski sonuç gösterilmiyor. Düğme, hata ya da
   otomatik tetik yokken elle hesaplamak için duruyor. */
let KALMA = null;          // {anahtar, veri, hata, yukleniyor}
function kalmaGirdi(){
  const ps = picks();
  const atama = yuvaAta(ps.map(p => p.cand)) || ps.map(p => p.cand.slotId || 0);   // Faz 81
  return {bu: ps.map((p, i) => ({course: p.cand.course, credits: p.cand.credits,
                                 role: p.cand.role, slotId: atama[i] || p.cand.slotId || 0})),
          maxLoad: (DATA.roadmap || {}).maxLoad};
}
function kalmaAnahtari(){
  const g = kalmaGirdi();
  return JSON.stringify([g.bu.map(x => x.course).sort(), g.maxLoad, DURUM_SURUMU]);
}
function kalmaHesaplanabilir(){
  const R = DATA.roadmap;
  return !!(R && !R.noTranscript && !R.error && R.maxLoad && picks().length
            && (LIVE || window.__ITUCAP_API__));
}
const kalmaGuncel = () => !!(KALMA && KALMA.anahtar === kalmaAnahtari());
async function kalmaYukle(){
  if(!kalmaHesaplanabilir()) return;
  const anahtar = kalmaAnahtari();
  KALMA = {anahtar, veri: null, hata: "", yukleniyor: true};
  kalmaCiz();
  await bekleBoyansin();         // "hesaplanıyor…" boyansın, sonra bloklayan hesap
  try{
    const r = await api("/api/kalmariski", kalmaGirdi());
    if(!KALMA || KALMA.anahtar !== anahtar) return;
    KALMA.veri = r.kalmaRiski;
  }catch(err){
    if(!KALMA || KALMA.anahtar !== anahtar) return;
    KALMA.hata = err.message || String(err);
  }
  KALMA.yukleniyor = false;
  kalmaCiz();
}
/* Yalnız yer tutucular yeniden dolduruluyor — not senaryosunun seçim
   kutuları yeniden çizilmesin (odak kaybolmasın). */
function kalmaCiz(){
  document.querySelectorAll("[data-kalma]").forEach(k => {
    k.innerHTML = k.dataset.kalma === "ns" ? kalmaNsIcerik() : kalmaPanelIcerik();
  });
  kalmaBagla();
  kalmaOto();
}
/* Sonuç görünür bir yerde isteniyorsa ve güncel değilse hesapla. Hata
   alınmış anahtar için yeniden denemiyor (sonsuz döngü olmasın). */
let KALMA_ZAMANLI = false;
function kalmaOto(){
  if(KALMA_ZAMANLI || !kalmaHesaplanabilir() || kalmaGuncel()) return;
  const gor = document.documentElement.dataset.gorunum;
  const notlar = typeof notSenaryo === "function" ? notSenaryo() : {};
  const ffVar = picks().some(p => notlar[p.cand.course] === "FF");
  if(!(gor === "roadmapSection" || (gor === "creditSection" && ffVar))) return;
  KALMA_ZAMANLI = true;
  setTimeout(() => { KALMA_ZAMANLI = false; if(!kalmaGuncel()) kalmaYukle(); }, 60);
}
function kalmaBagla(){
  document.querySelectorAll("[data-kalma] [data-kalmahesap]").forEach(b => {
    if(!b.dataset.bagli){ b.dataset.bagli = "1"; b.addEventListener("click", () => kalmaYukle()); }
  });
}
/* İkinci programın gecikmesi anadal bitişini aşmıyorsa iki programın BİRLİKTE
   tamamlandığı dönem (ikisinin en geç bitişi) değişmiyor — bunu söylemek
   "2 dönem gecikir"in yarattığı yanlış kaygıyı gideriyor. Diplomanın ne
   zaman verildiği yönergeye bağlı; burada yalnız dönem karşılaştırılıyor. */
const gecikmeYazi = (p, c) => {
  if(p.delay === null) return `${esc(p.label)} bitişi hesaplanamamaktadır`;
  if(p.delay <= 0) return `${esc(p.label)} bitişi değişmez`;
  const ana = (c.programs || []).find(x => x.role === "ANADAL");
  const asmaz = p.role !== "ANADAL" && ana && ana.finishSemester !== null
    && p.finishSemester !== null && p.finishSemester <= ana.finishSemester;
  return `${esc(p.label)} bitişi <b>${p.delay} dönem</b> gecikir${
    p.finish ? ` (${esc(p.finish.label)})` : ""}${asmaz
    ? ", ancak anadal bitişini aşmadığından iki programın birlikte tamamlanacağı dönem değişmez" : ""}`;
};
function kalmaDugme(metin){
  return KALMA && KALMA.yukleniyor && !kalmaGuncel() ? ""
    : `<button class="ghost mini" data-kalmahesap="1">${metin}</button>`;
}
function kalmaPanelIcerik(){
  if(!kalmaHesaplanabilir()) return "";
  const bas = `<b>Kalma riski</b> — bu dönemin programındaki bir dersten kalınması
    durumunda mezuniyet ne kadar gecikir?`;
  if(!kalmaGuncel()) return `<div class="note yhkalma">${bas}
    ${KALMA && KALMA.veri ? `<div class="meta">Program veya veriler değişmiştir.</div>` : ""}
    <div style="margin-top:6px">${kalmaDugme(KALMA && KALMA.veri ? "Yeniden hesapla" : "Hesapla")}</div></div>`;
  if(KALMA.yukleniyor) return `<div class="note yhkalma">${bas}
    <div class="meta" role="status">hesaplanıyor… (her ders için yol haritası yeniden kurulmaktadır)</div></div>`;
  if(KALMA.hata) return `<div class="note yhkalma">${bas}<div class="meta">Hesaplanamadı:
    ${esc(KALMA.hata)}</div></div>`;
  const V = KALMA.veri;
  /* ★★ Faz 88 — "kalırsam ne olur"un yanına "kalma ihtimali ne kadar":
     geçmişte kalma oranı = FF + VF (Faz 87: VF, vize barajı nedeniyle final
     hakkını kaybedenleri de gösteriyor). Aynı gecikmede kalma oranı yüksek
     ders önde. Oranı bilinmeyen dersin oranı UYDURULMUYOR. */
  const kalmaOrani = c => { const z = zorlukOf(candOf(c.course)); return z ? +(100 - z.passRate).toFixed(1) : null; };
  const gecikme = c => Math.max(...c.programs.map(p => p.delay || 0));
  const etkili = V.courses.filter(c => c.programs.some(p => p.delay !== 0))
    .sort((a, b) => gecikme(b) - gecikme(a) || (kalmaOrani(b) ?? -1) - (kalmaOrani(a) ?? -1));
  const etkisiz = V.courses.length - etkili.length;
  const RISK_ORAN = 20;
  const riskli = etkili.filter(c => gecikme(c) > 0 && (kalmaOrani(c) ?? 0) >= RISK_ORAN);
  return `<div class="note yhkalma">${bas}
    ${riskli.length ? `<div class="yhsatir kalmariskli"><b>Öncelik:</b> ${riskli.map(c =>
      `<b class="mono">${esc(c.course)}</b>`).join(", ")} — hem mezuniyeti geciktirebilir hem
      de geçmişte bu dersi geçemeyen öğrenci oranı %${RISK_ORAN} veya üzerindedir.</div>` : ""}
    ${etkili.map(c => { const o = kalmaOrani(c);
      return `<div class="yhsatir"><b class="mono">${esc(c.course)}</b> —
      ${c.programs.filter(p => p.delay !== 0).map(p => gecikmeYazi(p, c)).join("; ")}<span class="meta"> ·
      ${o === null ? "geçmiş kalma oranı bilinmemektedir"
        : `geçmişte kalma oranı <b class="mono">%${o}</b> (FF + VF)`}</span></div>`; }).join("")}
    ${etkisiz ? `<div class="yhsatir">${etkili.length ? "Diğer " : ""}<b>${etkisiz}</b> dersten
      kalınması bitişi değiştirmemektedir.</div>` : ""}
    <div class="meta" style="margin-top:6px">Taban: programdaki ${V.courses.length} dersin
      geçildiği varsayımı — ${V.base.map(b => `${esc(b.label)} ${b.finish
        ? esc(b.finish.label) : "bitiş hesaplanamamaktadır"}`).join(", ")}. Kalınan ders
      sonraki uygun döneme yerleştirilmiştir; önşart zinciri, dersin açıldığı yarıyıl ve
      dönem kredi sınırı yol haritasındaki kurallarla hesaplanmıştır. Kalma oranı OBS not
      dağılımının olağan dönemlerinden alınmıştır; kişisel bir tahmin değildir. GNO etkisi
      için "Kredi ve not" bölümündeki not senaryosu kullanılabilir.</div></div>`;
}
/* Not senaryosunda FF seçilen dersler için aynı sonuç. */
function kalmaNsIcerik(){
  const notlar = notSenaryo();
  const secili = new Set(picks().map(p => p.cand.course));
  const ff = Object.keys(notlar).filter(c => notlar[c] === "FF" && secili.has(c)).sort();
  if(!ff.length || !kalmaHesaplanabilir()) return "";
  if(!kalmaGuncel() || KALMA.yukleniyor || KALMA.hata)
    return `<div class="meta">FF seçilen ${ff.length} dersin mezuniyet tarihine etkisi:
      ${KALMA && KALMA.yukleniyor && kalmaGuncel() ? "hesaplanıyor…"
        : KALMA && KALMA.hata && kalmaGuncel() ? "hesaplanamadı — " + esc(KALMA.hata)
        : kalmaDugme("Hesapla")}</div>`;
  return ff.map(k => {
    const c = KALMA.veri.courses.find(x => x.course === k);
    return c ? `<div><b class="mono">${esc(k)}</b> dersinden kalınırsa:
      ${c.programs.map(p => gecikmeYazi(p, c)).join("; ")}</div>` : "";
  }).join("");
}

/* Kalan-ders satırının dayandığı şey — sayı ile birlikte yazılıyor. */
function kalanNotu(g){
  const R = (g.remaining || {}).genel;
  if(!R || !R.credits) return "";
  return ` “Kalan tüm dersler” satırı, planlardaki henüz tamamlanmamış
    <b class="mono">${R.courses}</b> dersin (${R.pools ? `<b class="mono">${R.pools}</b>
    seçmeli havuz dahil; ` : ""}bu dönemin programı dahil) mezuniyet anındaki ortalamasını
    gösterir${R.retake.length ? `; daha önce başarılamayan
    <span class="mono">${R.retake.map(esc).join(", ")}</span> tekrar sayılmıştır` : ""}.${
    R.poolAssumed ? ` <span>Kredisi planda yazmayan <b class="mono">${R.poolAssumed}</b> seçmeli, havuzdaki derslerin en sık kredisiyle sayılmıştır.</span>` : ""}
    ÇAP'a devam ve başvuru eşikleri ise her dönem ve başvuru anında ayrıca sağlanmalıdır.`;
}

/* Şartlı geçer dersler (DC+…DD) — MADDE 20/2-b.
   ★ İki ayrı soruyu ayrı cümlede tutuyor: ders tamamlandı mı (evet), mezun
   olunabilir mi (genel ortalamaya bağlı). Faz 11'de "şart bilinmiyor"
   deniyordu; şart MADDE 31/1'de bulundu — GNO ≥ 2.00. */
function condText(g){
  const r = g.conditionalRule || {};
  const list = `<span class="mono">${g.conditional.slice(0,6).map(esc).join(", ")}</span>`;
  const more = g.conditional.length > 6 ? ` (+${g.conditional.length - 6})` : "";
  if(r.minGpa == null)
    return `<b>${g.conditional.length}</b> dersin notu <b>şartlı geçer</b>
      aralığında (DC+…DD): ${list}${more}. `;
  return `<b>${g.conditional.length}</b> dersin notu <b>şartlı geçer</b>
    aralığında (DC+…DD): ${list}${more}. Bu dersler
    <b>tamamlanmış sayılır</b>; şart, mezuniyette genel ortalamanın
    <b class="mono">${r.minGpa.toFixed(2)}</b> düzeyine ulaşmış olmasıdır
    (${esc(r.source || "MADDE 31")}). ${r.ok === false
      ? `<b style="color:var(--danger)">Mevcut ortalama bu değerin altındadır.</b>`
      : `Mevcut durumda bu şart karşılanmaktadır.`} `;
}

/* ---------- değişim raporu ---------- */
/* ---------- denkliği açık gereken dersler (kullanıcı isteği 27.08.2026) ----------
   ★ "Almam gereken bir dersin denkliği bu dönem açıksa onları listeleyip
   bilgilerini göster." Aday listesinden AYRI: buradaki açık ders (kaynak)
   planımda olmayabilir ama denklikle bir gereksinimi (hedef) karşılıyor. */
function renderAcikDenklik(){
  const liste = DATA.openEquivalents || [];
  const sec = $("#denklikSection");
  if(!sec) return;
  sec.hidden = !liste.length;
  if(!liste.length){ $("#denklikBody").innerHTML = ""; return; }
  const saat = (secs) => (secs[0] && secs[0].meetings.length)
    ? secs[0].meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ")
    : saatsizYazi(secs[0], "kisa");
  $("#denklikBody").innerHTML = liste.map(e => {
    /* Açık ve henüz alınmamış kaynaklar — asıl gösterilecek olanlar. */
    const acik = e.sources.filter(k => k.open && !k.passed);
    const kaynakHTML = acik.map(k => {
      const s = k.sections[0] || {};
      /* Aday havuzunda mı — tıklayıp eklenebilir mi? Değilse bilgi kartı
         (yine de CRN/saat/kontenjan görünüyor). Sessiz tıklanamazlık yerine
         görünüm ve ipucu farklı.
         ⚠️ Faz 49'da bakıldı ve BİLEREK `CAND` bırakıldı: buradaki
         tıklanamazlık SESSİZ değil (kartın görünümü ve `title`ı söylüyor),
         yani ızgaradaki hatanın sınıfında değil. `addDialog` artık tam
         havuza düşüyor, yani açmak isteyen tek satır uzakta — ama bu
         öğrencinin verisinde ölçülecek tek bir kart bile çıkmadı
         (`openEquivalents` boş), ölçmeden değiştirmiyoruz. */
      const eklenebilir = !!CAND[k.code];
      return `<div class="denkkaynak${eklenebilir ? "" : " bilgi"}"
          data-course="${esc(k.code)}"${eklenebilir
            ? ` role="button" tabindex="0" title="Programa eklemek için tıklayınız"`
            : ` title="Aday havuzunda değildir; bilgi amaçlıdır"`}>
        <div><b class="mono">${esc(k.code)}</b>
          ${k.name ? `<span class="denkad">${esc(k.name)}</span>` : ""}
          ${k.sections.some(x => x.online) ? `<span class="chip online"
            style="margin-left:6px">çevrimiçi</span>` : ""}${
          /* ★ Faz 111 — şube bölümünüze açıksa dilekçe gerekmiyor. */
          k.notTakable ? `<span class="chip prereq" style="margin-left:6px"
            title="${esc(k.notTakable)}">bu dönem alınamaz</span>` : ""}${
          k.dilekcesiz ? `<span class="chip prereq" style="margin-left:6px"
            title="Şube, OBS'de programlarınızın (anadal veya ÇAP/yandal) alabileceği şube olarak listelenmiştir${
              k.dilekcesizCrn.length < k.sections.length
                ? ": CRN " + esc(k.dilekcesizCrn.join(", ")) : ""}">dilekçesiz</span>` : ""}</div>
        <div class="denkmeta mono">
          ${k.sections.length === 1 ? `CRN ${esc(s.crn)} · ` : ""}${esc(saat(k.sections))}
          ${s.instructor ? ` · ${esc(s.instructor)}` : ""}</div>
        <div style="margin-top:4px">${doluluk(k.sections)}</div>
        ${k.notTakable ? `<div class="denkmeta">Bu dönem alınamaz — ${esc(k.notTakable)}.</div>` : ""}
      </div>`;
    }).join("");
    const kapali = e.sources.filter(k => !k.open && !k.passed);
    const alinmis = e.sources.filter(k => k.passed);
    /* Başka bölümden mi (kod öneki farklı)? Dilekçe çerçevesi için. */
    const hedefOn = e.target.split(" ")[0];
    const capraz = acik.some(k => k.code.split(" ")[0] !== hedefOn);
    /* mode="or": kaynaklar birbirinin ALTERNATİFİ (resmi OBS). Kapalı olan
       "eksik" değil, sadece başka bir seçenek — AND uyarısı verme.
       mode="and": çok kaynaklı beyan; kapalı olan tamamlanmayı engeller. */
    let not = "";
    if (e.mode === "and" && e.sources.length > 1) {
      not = `<div class="denknot">${
        alinmis.length ? `<b>${alinmis.map(k => esc(k.code)).join(", ")}</b> zaten alınmış. ` : ""
        }${kapali.length ? `⚠ <b>${kapali.map(k => esc(k.code)).join(", ")}</b> bu dönem
          açılmamıştır; denkliğin tamamlanması için bu ders de gereklidir.`
        : (alinmis.length ? "Bu açık ders de alındığında denklik tamamlanır." : "")}</div>`;
    }
    /* Köken çerçevesi: resmi = OBS + dilekçe; beyan = kendi bildirdiğin. */
    if (!e.declared) {
      /* ★ Faz 111 — şubesi bölümünüze açık kaynak dilekçesiz alınıyor. */
      /* ★ Faz 124 — önşartı eksik kaynak "alınabilir" sayılmıyor. */
      const serbest = acik.filter(k => k.dilekcesiz && !k.notTakable);
      const onay = e.confidence === "requires_approval"
        ? "bölüm/yönetim kurulu onayı gerekebilir"
        : acik.length && acik.every(k => k.notTakable)
          ? `${acik.some(k => k.dilekcesiz) ? "şubesi programınıza açık (dilekçe gerekmez), ancak " : ""
            }<b>şartları sağlanmadığından bu dönem alınamaz</b>`
        : serbest.length === acik.length && acik.length
          ? "şubesi programınıza açık olduğundan <b>dilekçe gerekmez</b>"
          : serbest.length
            ? `<b>${serbest.map(k => esc(k.code)).join(", ")}</b> şubesi programınıza açık
               olduğundan dilekçesiz alınabilir, diğerleri dilekçeyle saydırılır`
            : "dilekçeyle saydırılır";
      not += `<div class="denknot">OBS resmî ders denkliği${
        capraz ? " — <b>başka bölümden</b>" : ""}; ${onay}. Danışmanınızla doğrulayınız.</div>`;
    }
    /* Başlık: OR ise "birini al", tek/AND ise "denkliği açık". */
    const baslik = acik.length && acik.every(k => k.notTakable)          // Faz 124
      ? "— denkliği bu dönem açık, ancak şartları sağlanmamaktadır:"
      : e.mode === "or"
      ? (acik.length > 1 ? "— yerine şu açık derslerden biri alınabilir:"
                         : "— yerine bu açık ders alınabilir:")
      : "— denkliği açık:";
    return `<div class="denkrow">
      <div class="denkhedef">
        <span class="tag ${e.needed ? "CAP" : "unknown"}">${e.needed
          ? "gereken" : "beyan"}</span>
        <b class="mono">${esc(e.target)}</b>
        ${e.targetName ? `<span class="denkad">${esc(e.targetName)}</span>` : ""}
        <span class="denkok">${baslik}</span></div>
      ${kaynakHTML}
      ${not}
    </div>`;
  }).join("");
  /* Kaynağa tıklama = programa ekle penceresi — YALNIZ aday havuzundaysa. */
  $("#denklikBody").querySelectorAll(".denkkaynak:not(.bilgi)[data-course]")
    .forEach(el => bind(el, () => addDialog(el.dataset.course)));
}

function renderChanges(){
  const c = DATA.changes;
  const btn = $("#refreshBtn");
  /* ★★ D3 — İLK GİREN KİŞİYE BOŞ BÖLÜM GÖSTERİLİYORDU. Ölçüt `LIVE`
     olduğu için, hiç tazeleme yapmamış birine "Ne değişti" başlığı ve
     altında "en az iki tazeleme gerekiyor" cümlesi çıkıyordu: henüz
     kullanmadığı bir özelliğin boş kabuğu, üstelik bölüm çubuğunda da
     bir sıra kaplıyordu.

     Yeni ölçüt KARŞILAŞTIRILACAK BİR ŞEY OLMASI. Tazeleme düğmesi
     kaybolmuyor — araç çubuğuna değil, ilk tazelemeden sonra bu bölüme
     dönüyor; `LIVE` iken zaten üstteki veri-yaşı satırından da
     tazelenebiliyor. */
  const karsilastirilabilir = !!(c && c.since && c.until && c.since !== c.until);
  $("#changeSection").hidden = !(karsilastirilabilir || (c && c.count));
  if(btn){ btn.hidden = !LIVE; }
  if(!karsilastirilabilir){
    $("#changeWhen").textContent = LIVE
      ? "Karşılaştırma için en az iki veri tazelemesi gereklidir."
      : "Karşılaştırma verisi yok.";
    $("#changeBody").innerHTML = "";
    return;
  }
  $("#changeWhen").textContent =
    `${tarihYaz(c.since)} → ${tarihYaz(c.until)} · yalnızca ilgili dersler`;
  const group = (title, cls, items, line) => items.length ? `
    <div class="chipline"><span class="chip ${cls}">${title}</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${items.length}</span></div>
    <div class="blocklist">${items.slice(0, 24).map(i =>
      `<div class="blockitem"><b class="mono">${esc(i.course)}</b> ${line(i)}</div>`
    ).join("")}</div>` : "";
  const html =
    group("açıldı", "credit", c.opened, i => `${i.sections} şube — ${esc((i.name||"").slice(0,34))}`) +
    group("yeni şube", "credit", c.newSections, i => `CRN ${esc(i.crn)} · ${i.free} boş`) +
    group("yer açıldı", "credit", c.freed, i => `CRN ${esc(i.crn)} · ${i.free} boş`) +
    group("kontenjan doldu", "supply", c.filled, i => `CRN ${esc(i.crn)} · ${i.capacity}/${i.capacity}`) +
    group("şube kapandı", "supply", c.closed, i => `CRN ${esc(i.crn)}`);
  $("#changeBody").innerHTML = html ||
    `<div class="empty">İlgili derslerde değişiklik bulunmamaktadır.</div>`;
}

/* ---------- denklik önerileri ---------- */
/** ★ Uygulanmış beyanlar — GERİ ALINABİLİR olmalı. Tek tıkla uygulanan bir
    şey tek tıkla kaldırılabilmeli; yanlış bir denklik tamamlamadığın şartı
    tamamlanmış gösterir ve kullanıcı hatasını fark ettiğinde dosyayı elle
    düzenlemek zorunda kalmamalı. */
function appliedHTML(){
  const eq = DATA.equivalences || [];
  if(!eq.length) return "";
  return `<div class="chipline"><span class="chip unknown">uygulanmış beyan</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${eq.length}</span></div>
    <div class="blocklist">${eq.map(e => `
      <div class="blockitem" style="display:flex;justify-content:space-between;gap:8px">
        <span><b class="mono">${e.sources.map(esc).join(" + ")}</b>
          <span style="color:var(--ink-3)"> → </span>
          <b class="mono">${esc(e.target)}</b></span>
        ${LIVE ? `<button class="rm" data-uneq="${esc(e.target)}">kaldır</button>` : ""}
      </div>`).join("")}</div>`;
}

function wireApplied(){
  $("#suggestBody").querySelectorAll("[data-uneq]").forEach(b =>
    b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "…";
      try{ applyState(await api("/api/equivalence/remove", {target: b.dataset.uneq})); }
      catch(err){ b.disabled = false; b.textContent = "hata"; }
    }));
}

function renderSuggestions(){
  const items = DATA.suggestions || [];
  const applied = DATA.equivalences || [];
  $("#suggestSection").hidden = !(items.length || applied.length);
  if(!items.length){
    $("#suggestBody").innerHTML = applied.length
      ? `<div class="modenote" style="margin-bottom:6px">Yeni aday denklik yok.</div>`
        + appliedHTML()
      : "";
    wireApplied();
    return;
  }
  const LABEL = {yuksek: ["yüksek güven", "credit"],
                 orta: ["orta güven", "prereq"],
                 dusuk: ["düşük güven", "supply"]};
  const high = items.filter(i => i.confidence === "yuksek");
  let html = "";
  ["yuksek", "orta", "dusuk"].forEach(level => {
    const group = items.filter(i => i.confidence === level);
    if(!group.length) return;
    const [label, cls] = LABEL[level];
    html += `<div class="chipline"><span class="chip ${cls}">${label}</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${group.length}</span></div>${
      /* ★ Faz 108 — kredisi ya da AKTS'si farklı ders çoğunlukla denk sayılmaz
         (kullanıcı 27.09.2026). Düğme kalıyor (karar öğrencinin) ama
         uygulamadan önce neye bakılacağı yazıyor. */
      group.some(i => (i.sources || []).length > 1) ? `<div class="modenote" style="margin:4px 0 6px">“+” ile
        birleşen dersler BİRLİKTE denk sayılır: ikisinin toplamı hedef dersin kredisini
        tutuyor (ör. ders + laboratuvarı).</div>` : ""}${
      level === "dusuk" ? `<div class="modenote" style="margin:4px 0 6px">Kredisi, AKTS'si ya da
        dili farklı dersler çoğunlukla denk sayılmaz. Uygulamadan önce
        ${disLink("obsDenklik", "İTÜ'nün resmî denklik listesine")} bakınız ya da
        danışmanınıza sorunuz.</div>` : ""}
      <div class="optlist" style="max-height:none">${group.map(i => `
        <div class="opt" style="cursor:default">
          <span>${(i.sources || [i.source]).map(k => `<b class="mono">${esc(k)}</b>`).join(" + ")}
            <span style="color:var(--ink-3)"> → </span>
            <b class="mono">${esc(i.target)}</b>
            <span class="tag ${i.role === "ANADAL" ? "ANADAL" : "CAP"}"
              style="margin-left:6px">${esc(i.role)}</span>
            <div class="meta">${esc(i.sourceName)} · notun
              <b class="mono">${esc(i.sourceGrade)}</b> · ${esc(i.reasons.join(", "))}</div></span>
          ${LIVE ? `<button class="ghost" data-eq="${esc(i.target)}"
            data-src="${esc((i.sources || [i.source]).join(","))}" style="white-space:nowrap">Uygula</button>`
          : `<span class="meta mono">make app</span>`}
        </div>`).join("")}</div>`;
  });
  if(LIVE && high.length > 1){
    html += `<div style="margin-top:14px">
      <button class="ghost primary" id="eqAll">Yüksek güvenli ${high.length}
        eşleşmenin tümünü uygula</button></div>`;
  }
  if(!siteMi()) html += `<div class="modenote" style="margin-top:10px">Uygulanan denklikler
    <span class="mono">config/denklikler.toml</span> dosyasına yazılır; bu
    dosyada görüntülenebilir ve silinebilir.</div>`;
  $("#suggestBody").innerHTML = html + appliedHTML();
  $("#suggestBody").querySelectorAll("[data-eq]").forEach(b =>
    b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "…";
      try{ applyState(await api("/api/equivalence",
          {target: b.dataset.eq, sources: b.dataset.src.split(",")})); }
      catch(err){ hataBildir(b, err); }
    }));
  wireApplied();
  const all = $("#eqAll");
  if(all) all.addEventListener("click", async () => {
    all.disabled = true; all.textContent = "uygulanıyor…";
    try{
      let next;
      for(const i of high){
        next = await api("/api/equivalence", {target: i.target, sources: i.sources || [i.source]});
      }
      applyState(next);
    }catch(err){ hataBildir(all, err); }
  });
}

/* ---------- kaydedilen program (en üstteki bölüm) ----------
   ★ Kayıtlı program, aşağıdaki ÇALIŞMA ızgarasından ayrı duruyor: ızgara
   düzenlendikçe değişiyor, bu ise sabit bir kayıt.

   ⚠️ Aday havuzu KİPE göre değişiyor. Kaydedilen ders o anki kipin havuzunda
   olmayabilir (varsayılan artık "N. dönem + alttan"). O yüzden şubeyi BÜTÜN
   kiplerde arıyoruz — bulamazsak kodu ve CRN'i yine gösterip "bu kipte yok"
   diyoruz. Sessizce eksik göstermek, kullanıcının kaydettiğini sandığı dersi
   kaybetmesi demek olurdu. */
function findSection(course, crn){
  for(const m of MODES){
    const c = (m.candidates || []).find(x => x.course === course);
    const s = c && (c.sections || []).find(x => x.crn === crn);
    if(s) return {cand: c, sec: s, mode: m};
  }
  return null;
}

function modeIndexFor(picks){
  for(let i = 0; i < MODES.length; i++){
    const ok = picks.every(p => (MODES[i].candidates || []).some(
      c => c.course === p.course && (c.sections || []).some(s => s.crn === p.crn)));
    if(ok) return i;
  }
  return -1;
}

/* ★★ FAZ 163 — KAYDEDİLEN PROGRAMIN DENETİMİ (sıralı listenin 2. maddesi).
   Sunucu (`kayit_denetimi.denetle`) kaydedilen programı güncel katalogla
   karşılaştırıyor: şube kaldırıldı mı, CRN başka derse mi geçti, saat
   değişti mi (kayıt anındaki saatlerle), kontenjan doldu mu, güncel
   saatlerle çakışma var mı. Burada yalnız gösterim ve YERİNE GEÇEBİLECEK
   şube: adayların şubeleri program kısıtından zaten geçmiş; aynı dersin
   boş yeri olan, programın kalanıyla ve meşgul saatlerle çakışmayan şubesi.
   Değiştir tek tık; kaydedilen program güncellenir (eski CRN geri
   yazılabilir, ızgaraya dokunulmaz). */
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const saatListesi = sl => (sl || []).map(([d, b, e]) =>
  `${GUN_KISA[d - 1] || "?"} ${hhmm(b)}–${hhmm(e)}`).join(", ") || "saat yok";
/* Faz 255: kaydolduğunuz şubenin dolması sorun değil (içindekilerden biri
   sizsiniz). Dersler başlayınca ya da "kayıt oldu" işaretlenince söylenmiyor. */
function kayitSorunlari(){
  const basladi = !!kayitSonrasi() || (takvimDurumu(SIMDI().tarih) || {tur: "once"}).tur !== "once";   // Faz 311: kayıt bitince de
  return ((DATA.savedCheck && DATA.savedCheck.main) || [])
    .filter(x => x.tur !== "dolu" || !(basladi || kayitKontrolAl(x.crn)));
}
function altSaatDegisen(ad){
  const a = DATA.savedCheck && DATA.savedCheck.alts && DATA.savedCheck.alts[ad];
  return (a || []).filter(x => x.tur === "saat").map(x => x.course);
}
function kayitSorunMetni(x){
  if(x.tur === "yok") return "artık veride yok; şube kaldırılmış olabilir";
  if(x.tur === "baska_ders") return `bu CRN artık ${x.simdiki} dersine ait`;
  if(x.tur === "saat") return `saati değişti: ${saatListesi(x.eski)} → ${saatListesi(x.yeni)}`;
  if(x.tur === "dolu") return `kontenjan dolu (${x.enrolled}/${x.capacity})`;
  if(x.tur === "cakisma") return `${x.ile} ile çakışıyor`;
  if(x.tur === "onsart") return `önşartı eksik: ${x.eksik.join(", ")}; bu dönem alınamaz`;   // Faz 254
  return "";
}
/** Kaydedilen programda `course`un yerine geçebilecek şubeler (en çok 3). */
function kayitYerine(course, crn){
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const digerleri = saved.filter(p => p.course !== course)
    .map(p => findSection(p.course, p.crn)).filter(Boolean)
    .filter(h => !kayitSorunlari().some(x => x.course === h.cand.course
      && (x.tur === "yok" || x.tur === "baska_ders")));
  const adaylar = new Map();
  for(const m of MODES){
    const c = (m.candidates || []).find(x => x.course === course);
    (c && c.sections || []).forEach(sb => { if(sb.crn !== crn) adaylar.set(sb.crn, sb); });
  }
  return [...adaylar.values()]
    .filter(sb => (sb.meetings || []).length && !sb.sinav)
    .filter(sb => !sb.capacity || yerSayisi(sb) > 0)
    .filter(sb => !digerleri.some(h => clash(sb, h.sec)) && !mesgulCakisir(sb))
    .sort((a, b) => yerSayisi(b) - yerSayisi(a))
    .slice(0, 3);
}
async function kayitDegistir(course, eski, yeni, dugme){
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const liste = saved.map(p => ({course: p.course, crn: p.course === course && p.crn === eski ? yeni : p.crn}));
  const geri = dugmeMesgul(dugme, "Kaydediliyor…");
  await bekleBoyansin();
  try{
    applyState(await api("/api/picks", {picks: liste, saatleriKoru: true}), {koru: true});
    alertLine(`${course}: kaydedilen programda CRN ${eski} yerine ${yeni} yazıldı.`);
  }catch(err){ geri(); hataBildir(dugme, err); }
}
function kayitDenetimImza(sorunlar){
  return (DATA.term || "") + "|" + (sorunlar || [])
    .map(x => [x.tur || "", x.course || "", x.crn || "", x.ile || ""].join(":"))
    .sort().join(",");
}
function kayitDenetimKapaliMi(sorunlar){
  if(!sorunlar || !sorunlar.length) return false;
  return localStorage_get("kayitDenetimKapali") === kayitDenetimImza(sorunlar);
}
function renderKayitDenetim(){
  const el = $("#kayitDenetim");
  if(!el) return;
  const tumu = kayitSorunlari();
  if(!tumu.length || !LIVE || kayitDenetimKapaliMi(tumu)){
    el.hidden = true; el.innerHTML = ""; return;
  }
  el.hidden = false;
  /* Faz 254: önşartı düşen derste şube saati, kontenjanı konuşmanın anlamı yok. */
  const dusen = tumu.filter(x => x.tur === "onsart");
  const sorunlar = [...dusen, ...tumu.filter(x => !dusen.some(y => y.course === x.course))];
  const dersler = [...new Set(sorunlar.map(x => x.course))];
  const yalnizOnsart = dusen.length === sorunlar.length;
  el.innerHTML = `<div class="kdust"><h2 class="kdbaslik" id="kdBaslik">${yalnizOnsart
      ? `Kaydedilen programda ${dersler.length} dersin önşartı eksik kaldı` : `Kaydedilen programda ${dersler.length === 1
      ? "1 ders" : dersler.length + " ders"} değişti`}</h2>
      <button type="button" class="kapatx" id="kdKapat" aria-label="Uyarıyı kapat" title="Kapat"><span aria-hidden="true">×</span></button></div>
    <p class="kdmetin">${yalnizOnsart ? "Geçen dönemin sonucu bu dersleri etkiledi. Programı yeniden kurup kaydediniz."
      : "Veri kaydettiğiniz tarihten bu yana tazelendi. Kayıttan önce bu dersleri gözden geçiriniz."}</p>
    <ul class="kdliste">${dersler.map(course => {
      const ilk = sorunlar.find(x => x.course === course);
      const yer = ["yok", "baska_ders", "dolu", "cakisma", "saat"].some(t =>
        sorunlar.some(x => x.course === course && x.tur === t)) ? kayitYerine(course, ilk.crn) : [];
      return `<li><b class="mono">${esc(course)}</b> <span class="mono meta">CRN ${esc(ilk.crn)}</span>
        <span class="kdsorun">${sorunlar.filter(x => x.course === course)
          .map(x => esc(kayitSorunMetni(x))).join(" · ")}</span>${yer.length
          ? `<div class="kdyerine"><span class="meta">Programınıza sığan şube:</span>${yer.map(sb =>
              `<button type="button" class="ghost mini" data-kdders="${esc(course)}" data-kdeski="${esc(ilk.crn)}"
                data-kdyeni="${esc(sb.crn)}">CRN ${esc(sb.crn)} · ${esc(saatListesi(
                  (sb.meetings || []).map(m => [m.day, m.start, m.end])))}${sb.capacity
                  ? ` · ${yerSayisi(sb)} yer` : ""}</button>`).join("")}</div>`
          : ["yok", "baska_ders", "dolu", "cakisma"].some(t => sorunlar.some(x => x.course === course && x.tur === t))
            ? `<div class="kdyerine kdsorun">Aynı dersin programınıza sığan boş şubesi bulunmamaktadır.</div>` : ""}</li>`;
    }).join("")}</ul>`;
  el.querySelectorAll("[data-kdyeni]").forEach(b => b.addEventListener("click", () =>
    kayitDegistir(b.dataset.kdders, b.dataset.kdeski, b.dataset.kdyeni, b)));
  const kapat = $("#kdKapat");
  if(kapat) kapat.addEventListener("click", () => {
    localStorage_set("kayitDenetimKapali", kayitDenetimImza(tumu));
    renderSaved();
  });
}

/* ★ FAZ 173 (#11) — Kaydedilen program ve alternatifler için özel etiketler ve notlar.
   Yerel depolamada (`itucap.planNotlari`) saklanır ve tam yedeğe dahildir. */
const PLAN_ETIKETLERI = ["Cuma boş", "Sabah yok", "Güvenli kontenjan", "Tercih edilen hocalar", "Hafif yük"];
let PLAN_NOTLARI = null;
function planNotlariOku(){
  if(PLAN_NOTLARI) return PLAN_NOTLARI;
  try{
    const o = JSON.parse(localStorage_get("planNotlari") || "{}");
    PLAN_NOTLARI = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ PLAN_NOTLARI = {}; }
  return PLAN_NOTLARI;
}
function planNotuGetir(anahtar){
  const k = planNotlariOku()[anahtar];
  if(!k || typeof k !== "object") return {etiketler: [], not: ""};
  return {
    etiketler: Array.isArray(k.etiketler) ? k.etiketler.filter(Boolean).slice(0, 6) : [],
    not: typeof k.not === "string" ? k.not.trim() : "",
  };
}
function planNotuKaydet(anahtar, veri){
  const tum = planNotlariOku();
  const etiketler = [...new Set((veri && veri.etiketler || []).map(x => String(x || "").trim()).filter(Boolean))].slice(0, 6);
  const not = String((veri && veri.not) || "").trim().slice(0, 140);
  if(!etiketler.length && !not) delete tum[anahtar];
  else tum[anahtar] = {etiketler, not};
  localStorage_set("planNotlari", JSON.stringify(tum));
}
function planNotuHTML(anahtar){
  const p = planNotuGetir(anahtar);
  if(!p.etiketler.length && !p.not) return "";
  return `<div class="plannotlar">${p.etiketler.map(e => `<span class="plannotchip">${esc(e)}</span>`).join("")}${
    p.not ? `<span class="plannotyazi">${esc(p.not)}</span>` : ""}</div>`;
}
function planNotDialog(anahtar, baslik){
  const mevcut = planNotuGetir(anahtar);
  const secili = new Set(mevcut.etiketler);
  openDialog(`<div class="eyebrow">Plan etiketi ve notu</div>
    <h2 style="margin-bottom:4px">${esc(baslik)}</h2>
    <p class="modenote" style="margin:2px 0 10px">Kayıtlı programlarınızı ve alternatiflerinizi
      ayırt etmek için hızlı etiketler seçebilir veya kısa bir not ekleyebilirsiniz.</p>
    <div class="field"><span>Hızlı etiketler</span>
      <div class="planetiketsec" id="pnEtiketler">
        ${PLAN_ETIKETLERI.map(e => `<button type="button" class="ghost mini" data-pnet="${esc(e)}"
          aria-pressed="${secili.has(e)}">${esc(e)}</button>`).join("")}
      </div></div>
    <label class="field"><span>Kısa not (isteğe bağlı)</span>
      <input type="text" id="pnNot" maxlength="140" value="${esc(mevcut.not)}"
        placeholder="Örn. BLG 223E dolarsa bu programa geç"></label>
    <div style="margin-top:14px;display:flex;gap:var(--sp-2)">
      <button type="button" class="ghost primary" id="pnKaydet">Kaydet</button>
      ${mevcut.etiketler.length || mevcut.not ? `<button type="button" class="ghost" id="pnTemizle">Temizle</button>` : ""}
    </div>`);
  $("#pnEtiketler").querySelectorAll("[data-pnet]").forEach(b => b.addEventListener("click", () => {
    const e = b.dataset.pnet;
    if(secili.has(e)) secili.delete(e); else secili.add(e);
    b.setAttribute("aria-pressed", String(secili.has(e)));
  }));
  $("#pnKaydet").addEventListener("click", () => {
    planNotuKaydet(anahtar, {etiketler: [...secili], not: $("#pnNot").value});
    $("#detail").close();
    renderSaved();
    say2("Plan etiketi kaydedildi");
  });
  const tmz = $("#pnTemizle");
  if(tmz) tmz.addEventListener("click", () => {
    planNotuKaydet(anahtar, {etiketler: [], not: ""});
    $("#detail").close();
    renderSaved();
    say2("Plan etiketi temizlendi");
  });
}

