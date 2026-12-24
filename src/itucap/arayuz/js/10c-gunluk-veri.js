/* ★★ FAZ 245 — GÜNLÜK VERİ (22.12.2026). Site kataloğu yalnız yeniden
   yayınlanınca tazeleniyor; final YERLERİ ise dönemin son haftalarında gün
   gün açıklanıyor. `gunluk-veri` akışı her sabah küçük bir dosya yazıyor
   (`gunluk_veri.py`), tarayıcı onu doğrudan okuyor: yeniden yayın yok,
   motor yeniden hesaplamıyor.

   · İstek yalnız sitede; final dosyası yalnız işe yararken (finallerden 45
     gün önce – son sınav). İstekte öğrenciye ait hiçbir şey yok.
   · Faz 246: ikinci, birkaç KB'lık dosyada yemekhane menüsü ve Öğrenci
     İşleri duyuruları.
   · ⚠️ CRN dönemler arasında yeniden kullanılıyor: dönemi tutmayan dosya
     yok sayılıyor.
   · Dosya alınamazsa sessiz: katalogdaki finaller olduğu gibi duruyor. */
const GUNLUK = {finaller: /** @type {any} */ (null), bilgi: /** @type {any} */ (null), alindi: 0};
const GUNLUK_SURE_MS = 6 * 3600e3, GUNLUK_YENIDEN_MS = 30 * 60e3, GUNLUK_FINAL_GUN = 45;

function gunlukFinalGerekli(an){
  const t = surenDonem(an.tarih);                     // Faz 253: katalog bahara geçse de güz finalleri
  if(t !== String(DATA.term) && !DATA.oncekiKayit) return false;
  const f = (AKADEMIK_TAKVIM[t] || {}).final, k = gunKodu(an.tarih);
  return !!f && k >= gunKodu(gunEkle(tarihG(f[0]), -GUNLUK_FINAL_GUN)) && k <= f[1];
}
async function gunlukDosya(ad){
  const r = await fetch(DATA.gunlukVeri + ad, {credentials: "omit", referrerPolicy: "no-referrer"});
  if(!r.ok) throw new Error(`${ad}: ${r.status}`);
  return r.json();
}
function finalYaz(s, y){
  if(!y) return 0;
  const yeni = y.map(([date, start, end, kind, place, tba]) => ({date, start, end, kind, place, tba: !!tba}));
  if(JSON.stringify(yeni) === JSON.stringify(s.finals || [])) return 0;
  s.finals = yeni;
  return 1;
}
/** Dosyadaki finalleri ekrandaki şubelere yazar; değişen şube sayısını döner.
    Dosyada olmayan şube katalogdaki hâliyle kalıyor. */
function finalleriIsle(){
  const G = GUNLUK.finaller;
  if(!G || !G.finaller) return 0;
  const o = DATA.oncekiKayit;
  if(o && G.term === String(o.term)){                 // Faz 253
    o.fetched = G.zaman;
    return (o.picks || []).reduce((a, p) => a + finalYaz(p, G.finaller[p.crn]), 0);
  }
  if(G.term !== String(DATA.term)) return 0;
  const gorulen = new Set();
  let n = 0;
  const yaz = s => {
    if(!s || !s.crn || gorulen.has(s)) return;
    gorulen.add(s);
    n += finalYaz(s, G.finaller[s.crn]);
  };
  [DATA, ...MODES].forEach(k => {
    (k.candidates || []).forEach(c => (c.sections || []).forEach(yaz));
    (k.schedules || []).forEach(s => (s.picks || []).forEach(p => yaz(p.section)));
  });
  DATA.finalOzet = {...(DATA.finalOzet || {}), crns: Object.keys(G.finaller).length, fetched: G.zaman};
  return n;
}
async function gunlukTazele(){
  if(!siteMi() || !DATA.gunlukVeri || document.hidden) return;
  if(Date.now() - GUNLUK.alindi < GUNLUK_SURE_MS) return;
  GUNLUK.alindi = Date.now();
  const is = [gunlukDosya("gunluk.json").then(v => { GUNLUK.bilgi = v; })];
  if(gunlukFinalGerekli(SIMDI())) is.push(gunlukDosya("finaller.json").then(v => {
    GUNLUK.finaller = v;
    if(finalleriIsle()) render(); else renderFinaller();
  }));
  const sonuc = await Promise.allSettled(is);
  if(sonuc.some(x => x.status === "rejected"))
    GUNLUK.alindi = Date.now() - GUNLUK_SURE_MS + GUNLUK_YENIDEN_MS;      // yarım saat sonra yeniden
  if(sonuc.some(x => x.status === "fulfilled")) renderBugun();
}
document.addEventListener("visibilitychange", () => { gunlukTazele(); });

/* ★ Final yeri açıklandı mı, saati değişti mi? Son görülen hâl tarayıcıda
   (`itucap.sonFinal`); fark varsa Bugün'ün yapılacaklar listesinde duruyor
   ve "Gördüm" denene kadar kalkmıyor. İlk kez görülen ders sessiz. */
const SON_FINAL = "sonFinal";
function sonFinalOku(){
  try{ const v = JSON.parse(localStorage_get(SON_FINAL) || "null"); return v && v.term === surenDonem() ? v.d : {}; }
  catch(e){ return {}; }
}
const finalImza = l => l.map(f => [f.date, f.start, f.place || ""]);
function finalDegisen(liste, bugunIso){
  const eski = sonFinalOku(), out = [];
  let ilk = false;
  liste.forEach(p => {
    const l = (p.sec.finals || []).filter(f => f.date >= bugunIso), kod = p.cand.course;
    if(!l.length) return;
    if(!eski[kod]){ eski[kod] = finalImza(l); ilk = true; return; }
    l.forEach((f, i) => {
      const e = eski[kod][i];
      if(!e || (e[0] === f.date && e[1] === f.start && e[2] === (f.place || ""))) return;
      const metin = e[0] !== f.date || e[1] !== f.start ? `final günü ya da saati değişti: ${gunYazi(f.date)} ${hhmm(f.start)}`
        : !e[2] ? `final yeri açıklandı: ${f.place}`
        : f.place ? `final yeri değişti: ${f.place}` : "final yeri kaldırıldı; yeniden açıklanacak";
      out.push({kod, metin});
    });
  });
  if(ilk) localStorage_set(SON_FINAL, JSON.stringify({term: surenDonem(), d: eski}));
  return out;
}
function finalGoruldu(kod){
  const d = sonFinalOku();
  const p = sinavListesi(bugunDersleri()).find(x => x.cand.course === kod && (x.sec.finals || []).length);
  if(p) d[kod] = finalImza((p.sec.finals || []).filter(f => f.date >= gunKodu(SIMDI().tarih)));
  localStorage_set(SON_FINAL, JSON.stringify({term: surenDonem(), d}));
}

/* ★★ FAZ 246 — YEMEKHANE VE DUYURULAR (Bugün'ün altı). Menü İTÜ Mobil'in
   herkese açık ucundan, duyurular Öğrenci İşleri sayfasından; ikisini de
   günlük akış topluyor. Dosya yoksa bölümler hiç çizilmiyor. */
const OGUN_SAAT = {ogle: [690, 840], aksam: [1020, 1170]};      // hafta içi 11:30–14:00, 17:00–19:30
const OGUN_AD = {ogle: "Öğle", aksam: "Akşam"};
const menuGunu = iso => ((GUNLUK.bilgi && GUNLUK.bilgi.menu && GUNLUK.bilgi.menu.gun) || {})[iso] || null;
/** Hafta sonu öğle yemeği 12:00'de başlıyor. */
const ogunSaati = (ogun, tarih) => ogun === "ogle" && haftaGunu(tarih) > 5 ? [720, 840] : OGUN_SAAT[ogun];
/** Bitmemiş ilk iki öğün: [{ogun, tarih, m}]. */
function siradakiOgunler(an, kac = 2){
  const out = [];
  for(let i = 0; i < 3 && out.length < kac; i++){
    const tarih = gunEkle(an.tarih, i), g = menuGunu(gunKodu(tarih));
    if(!g) continue;
    ["ogle", "aksam"].forEach(ogun => {
      if(g[ogun] && out.length < kac && (i > 0 || an.dk < ogunSaati(ogun, tarih)[1])) out.push({ogun, tarih, m: g[ogun]});
    });
  }
  return out;
}
const YEMEK_ADI = m => m.yemek.join(", ");
function bugunMenuHTML(an){
  const l = siradakiOgunler(an);
  if(!l.length) return "";
  return `<section class="bgbolum bgsonra" aria-labelledby="bgMenuBaslik"><h3 id="bgMenuBaslik">Yemekhane</h3>
    <ul class="bgmenu">${l.map(x => {
      const s = ogunSaati(x.ogun, x.tarih), fark = gunFarki(gunKodu(x.tarih), gunKodu(an.tarih));
      return `<li><span class="bgogun"><b>${OGUN_AD[x.ogun]}</b>${fark ? ` <span>${fark === 1 ? "yarın" : esc(gunYazi(gunKodu(x.tarih)))}</span>` : ""}
        <span class="mono">${hhmm(s[0])}–${hhmm(s[1])}</span></span><span data-cevirme lang="tr">${esc(YEMEK_ADI(x.m))}</span></li>`;
    }).join("")}</ul>
    <button type="button" class="ghost mini" data-bg-menu>Haftanın menüsü</button></section>`;
}
function menuDialog(){
  const gunler = Object.keys((GUNLUK.bilgi && GUNLUK.bilgi.menu && GUNLUK.bilgi.menu.gun) || {}).sort()
    .filter(k => k >= gunKodu(SIMDI().tarih));
  /* Faz 248: odak başlıkta. Yoksa ilk odaklanılabilir öğe en alttaki
     bağlantı oluyor ve sekiz günlük menü SONUNDAN açılıyordu. */
  openDialog(`<h2 tabindex="-1" autofocus>Yemekhane menüsü</h2>
    ${gunler.length ? gunler.map(k => `<section class="menugun"><h3>${esc(tarihYazi(tarihG(k)))}</h3>
      ${["ogle", "aksam"].filter(o => menuGunu(k)[o]).map(o => { const m = menuGunu(k)[o];
        return `<p class="menuogun"><b>${OGUN_AD[o]}</b>${m.kcal ? ` <span class="meta mono">${m.kcal} kcal</span>` : ""}</p>
        <ul data-cevirme lang="tr">${m.yemek.map((y, i) => { const a = (m.alerjen || [])[i] || [];
          return `<li>${esc(y)}${a.length ? ` <span class="meta">${esc(a.join("; "))}</span>` : ""}</li>`; }).join("")}</ul>`; }).join("")}
      </section>`).join("") : `<p class="empty">Menü şu an alınamadı.</p>`}
    <p class="hint">Kaynak: İTÜ Mobil. Yemeklerin yanındaki gri yazı alerjenlerdir. Saatler: hafta içi öğle 11:30–14:00, akşam 17:00–19:30;
      hafta sonu öğle 12:00–14:00. Maçka ve Taşkışla'da yalnız öğle yemeği var. Menü değişebilir; ${disLink("yemekhane", "resmî saatler")}.</p>`);
}

/* Bağlantı dışarıdan geliyor: yalnız https ve itu.edu.tr açılıyor. */
function guvenliDuyuru(d){
  try{ const u = new URL(d.url); return u.protocol === "https:" && /(^|\.)itu\.edu\.tr$/.test(u.hostname); }
  catch(e){ return false; }
}
function sonDuyurular(an, gun = 30){
  const sinir = gunKodu(gunEkle(an.tarih, -gun));
  return ((GUNLUK.bilgi && GUNLUK.bilgi.duyurular && GUNLUK.bilgi.duyurular.liste) || [])
    .filter(d => d && d.tarih >= sinir && guvenliDuyuru(d));
}
function bugunDuyuruHTML(an){
  const l = sonDuyurular(an).slice(0, 3);
  if(!l.length) return "";
  return `<section class="bgbolum bgensonra" aria-labelledby="bgDuyuruBaslik"><h3 id="bgDuyuruBaslik">Öğrenci İşleri duyuruları</h3>
    <ul class="bgduyuru">${l.map(d => `<li><span class="meta">${esc(gunYazi(d.tarih))}</span>
      <span data-cevirme lang="tr">${disLink("duyurular", d.baslik, d.url)}</span></li>`).join("")}</ul>
    <p class="meta">${disLink("duyurular", "Bütün duyurular")}</p></section>`;
}

