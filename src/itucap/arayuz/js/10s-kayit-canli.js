/* ★★ FAZ 308 — KAYIT GÜNÜNDE KONTENJAN KENDİLİĞİNDEN GÜNCEL.
   Kayıt provasında (26 Ocak 13:50) Bugün "30 boş yer" diyordu; sayı 22 gün
   önce yayımlanan katalogdandı ve bunu yalnız üst çubuktaki küçük çip
   söylüyordu. "Kontenjanı yenile" doğrusunu getiriyordu ama sayfa yeniden
   açılınca eski sayı geri geliyordu: telefon Kepler'e geçince sekmeyi kapatır.

   · Kayıt ve ekle-bırak günlerinde dosya açılışta ve ekran açıkken beş
     dakikada bir alınıyor (öbür günler yine yalnız düğmeyle). Kayıt günü
     listesi açıkken de; liste kaydırıldığı yerde kalıyor.
   · Sayının saati yanında yazıyor. Alınamadıysa ya da kaynak kayıt sürerken
     on beş dakikadır aynıysa o da yazıyor: OBS'ye bakılacak an.
   · Haber yalnız sizin şubeniz dolunca; aynı haber ikinci kez gelmiyor. */
const KONTENJAN_DURAGAN_MS = 15 * 60 * 1000;
var KONTENJAN = {aliniyor: false, alinamadi: false, baskaDonem: false, degisti: 0};

/** Kontenjanın dakikada değiştiği gün mü: kayıt ya da ekle-bırak, sabah sekizden sonra. */
function kontenjanGunu(an = SIMDI()){
  const g = gunKodu(an.tarih);
  return an.dk >= 480 && KAYIT_TAKVIMI.some(([bas, son, ad]) => /kaydı|ekle-bırak/.test(ad) && g >= bas && g <= son);
}
const kontenjanKendiliginden = () => siteMi() && !!DATA.liveSeatsSource && !KONTENJAN.baskaDonem
  && !document.hidden && picks().length > 0 && kontenjanGunu();
const kayitListesiAcik = () => !!document.querySelector("dialog[open] #kgListe");

/** Sayıların ait olduğu an: bugünse saat, değilse gün ve saat. Bilinmiyorsa "". */
function kontenjanSaati(an = SIMDI()){
  const m = /^(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d)$/.exec((DATA.dataAge && DATA.dataAge.raw) || "");
  if(!m) return "";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return iso === gunKodu(an.tarih) ? m[4] : `${gunYazi(iso)} ${m[4]}`;
}
/** Kayıt kutusunun ve listenin altındaki satırın içi. */
function kontenjanAniYazi(an = SIMDI()){
  if(KONTENJAN.aliniyor) return `<span>Kontenjan alınıyor…</span>`;
  const saat = kontenjanSaati(an), k = kayitPenceresi(an), sure = Date.now() - KONTENJAN.degisti;
  const duragan = !!KONTENJAN.degisti && sure >= KONTENJAN_DURAGAN_MS && !!k && k.acik;
  return [KONTENJAN.alinamadi ? "<span>Güncel kontenjan alınamadı.</span>" : "",
    saat ? `<span>Kontenjan ${esc(saat)} itibarıyla.</span>` : "",
    duragan ? `<span>Kaynak ${Math.floor(sure / 60000)} dakikadır değişmedi.</span>` : "",
    KONTENJAN.alinamadi || duragan ? disLink("obsProgram", "OBS Ders Programı") : ""].filter(Boolean).join(" ");
}
const kontenjanAniHTML = () => `<span class="bgalt kontenjanani" data-kontenjan-ani>${kontenjanAniYazi()}</span>`;
function kontenjanAniYaz(){
  document.querySelectorAll("[data-kontenjan-ani]").forEach(e => { e.innerHTML = kontenjanAniYazi(); });
}
/** Motorun yanıtından: girmediğiniz şubelerden son bakıştan beri dolanlar.
    `son` = bu tarayıcının son gördüğü {crn: boş yer} (Faz 262); `yerHaberIsle`den ÖNCE. */
function programdaDolan(k, son){
  const benim = new Map(picks().map(p => [String(p.sec.crn), p.cand.course]));
  return ((k && k.durum === "tamam" && k.izlenen) || [])
    .filter(x => benim.has(x.crn) && !x.bos && (x.crn in son ? son[x.crn] : x.once) && !kayitKontrolAl(x.crn))
    .map(x => ({crn: x.crn, course: benim.get(x.crn)}));
}
/** Kayıt günü listesi açıksa yeni sayılarla yerinde çizilir: kaydırma, açık yedekler ve odak kalır. */
function kayitListesiTazele(){
  if(!kayitListesiAcik()) return;
  const d = $("#detail"), b = $("#detailBody"), y = [d.scrollTop, b.scrollTop];
  const acik = [...b.querySelectorAll("[data-kg-yedekkutu]:not([hidden])")].map(e => /** @type {HTMLElement} */ (e).dataset.kgYedekkutu);
  const kapali = [...b.querySelectorAll("details")].map(e => e.open), o = /** @type {HTMLElement|null} */ (document.activeElement);
  const nitelik = o && b.contains(o) ? [...o.attributes].find(x => /^data-kg-|^id$/.test(x.name)) : null;
  crnDialog();
  b.querySelectorAll("[data-kg-yedekac]").forEach(e => { if(acik.includes(/** @type {HTMLElement} */ (e).dataset.kgYedekac)) /** @type {HTMLElement} */ (e).click(); });
  b.querySelectorAll("details").forEach((e, i) => { if(i < kapali.length) e.open = kapali[i]; });
  const yeni = nitelik && /** @type {HTMLElement|null} */ (b.querySelector(`[${nitelik.name}="${CSS.escape(nitelik.value)}"]`));
  if(yeni) yeni.focus({preventScroll: true});
  d.scrollTop = y[0]; b.scrollTop = y[1];
}
document.addEventListener("visibilitychange", () => { if(!document.hidden && kontenjanGunu()) bildirimTuru(); });
setTimeout(() => { if(kontenjanGunu()) bildirimTuru(); }, 1200);

