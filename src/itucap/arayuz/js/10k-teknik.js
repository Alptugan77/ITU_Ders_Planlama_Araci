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
  const dolu = !PRG_MOD && subeDolu(p.sec), g = dersGecisi(p, m);
  return {sinif: (dolu ? " idolu" : "") + (g ? " igecis" : ""),
          not: [dolu ? "kontenjan dolu" : "", g ? `önceki ders ${g.nereden} (${g.ara} dk ara)` : ""].filter(Boolean).join(" · ")};
}
/** Lejantta yalnız bu haftada GÖRÜNEN işaretler. */
function isaretLejanti(){
  const secim = picks(), var_ = {dolu: false, gecis: false, kilit: false};
  secim.forEach(p => {
    if(!PRG_MOD && subeDolu(p.sec)) var_.dolu = true;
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
