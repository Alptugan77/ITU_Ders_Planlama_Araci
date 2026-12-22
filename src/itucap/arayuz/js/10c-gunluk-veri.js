/* ★★ FAZ 245 — GÜNLÜK VERİ (22.12.2026). Site kataloğu yalnız yeniden
   yayınlanınca tazeleniyor; final YERLERİ ise dönemin son haftalarında gün
   gün açıklanıyor. `gunluk-veri` akışı her sabah küçük bir dosya yazıyor
   (`gunluk_veri.py`), tarayıcı onu doğrudan okuyor: yeniden yayın yok,
   motor yeniden hesaplamıyor.

   · İstek yalnız sitede ve yalnız dosya işe yararken (finallerden 45 gün
     önce – son sınav) gidiyor; içinde öğrenciye ait hiçbir şey yok.
   · ⚠️ CRN dönemler arasında yeniden kullanılıyor: dönemi tutmayan dosya
     yok sayılıyor.
   · Dosya alınamazsa sessiz: katalogdaki finaller olduğu gibi duruyor. */
const GUNLUK = {finaller: /** @type {any} */ (null), alindi: 0};
const GUNLUK_SURE_MS = 6 * 3600e3, GUNLUK_YENIDEN_MS = 30 * 60e3, GUNLUK_FINAL_GUN = 45;

function gunlukFinalGerekli(an){
  const f = (AKADEMIK_TAKVIM[DATA.term] || {}).final, k = gunKodu(an.tarih);
  return !!f && k >= gunKodu(gunEkle(tarihG(f[0]), -GUNLUK_FINAL_GUN)) && k <= f[1];
}
async function gunlukDosya(ad){
  const r = await fetch(DATA.gunlukVeri + ad, {credentials: "omit", referrerPolicy: "no-referrer"});
  if(!r.ok) throw new Error(`${ad}: ${r.status}`);
  return r.json();
}
/** Dosyadaki finalleri ekrandaki şubelere yazar; değişen şube sayısını döner.
    Dosyada olmayan şube katalogdaki hâliyle kalıyor. */
function finalleriIsle(){
  const G = GUNLUK.finaller;
  if(!G || !G.finaller || G.term !== String(DATA.term)) return 0;
  const gorulen = new Set();
  let n = 0;
  const yaz = s => {
    if(!s || !s.crn || gorulen.has(s)) return;
    gorulen.add(s);
    const y = G.finaller[s.crn];
    if(!y) return;
    const yeni = y.map(([date, start, end, kind, place, tba]) => ({date, start, end, kind, place, tba: !!tba}));
    if(JSON.stringify(yeni) === JSON.stringify(s.finals || [])) return;
    s.finals = yeni; n++;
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
  const final = gunlukFinalGerekli(SIMDI());
  if(!final) return;
  GUNLUK.alindi = Date.now();
  try{
    GUNLUK.finaller = await gunlukDosya("finaller.json");
    if(finalleriIsle()) render(); else renderFinaller();
    renderBugun();
  }catch(e){
    GUNLUK.alindi = Date.now() - GUNLUK_SURE_MS + GUNLUK_YENIDEN_MS;      // yarım saat sonra yeniden
  }
}
document.addEventListener("visibilitychange", () => { gunlukTazele(); });

/* ★ Final yeri açıklandı mı, saati değişti mi? Son görülen hâl tarayıcıda
   (`itucap.sonFinal`); fark varsa Bugün'ün yapılacaklar listesinde duruyor
   ve "Gördüm" denene kadar kalkmıyor. İlk kez görülen ders sessiz. */
const SON_FINAL = "sonFinal";
function sonFinalOku(){
  try{ const v = JSON.parse(localStorage_get(SON_FINAL) || "null"); return v && v.term === DATA.term ? v.d : {}; }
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
  if(ilk) localStorage_set(SON_FINAL, JSON.stringify({term: DATA.term, d: eski}));
  return out;
}
function finalGoruldu(kod){
  const d = sonFinalOku(), p = bugunDersleri().find(x => x.cand.course === kod);
  if(p) d[kod] = finalImza((p.sec.finals || []).filter(f => f.date >= gunKodu(SIMDI().tarih)));
  localStorage_set(SON_FINAL, JSON.stringify({term: DATA.term, d}));
}

