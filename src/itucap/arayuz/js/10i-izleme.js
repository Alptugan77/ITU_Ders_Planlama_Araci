/* ★★ FAZ 262 — "KONTENJANI İZLE" SİTEDE DE ÇALIŞIYOR.
   Düğme dersi yalnız listeye yazıyor, sonra `make watch` çalıştırmayı
   söylüyordu: sitede terminal yok. "İzlediğim bir derste yer açılınca"
   bildirimi de hiç gelmiyordu; liste, durumda olmayan `DATA.watch`tan
   okunuyordu.

   Artık site bir sekmede açıkken beş dakikada bir itu-helper dosyası
   (Faz 186) alınıyor; motor (`canli_kontenjan.izlenenler`) izlenen derslerin
   şubelerini, sonradan AÇILAN yeni şubeleri ve programınıza kapalı olanları
   ayırıyor. Haber: bu tarayıcının son gördüğünde (hiç görmediyse yayımlanan
   katalogda) yer yokken şimdi olan şube. Son görülenler `itucap.yerDurum`da,
   yalnız bu cihazda: sayfa yenilenince aynı haber tekrar gelmiyor. */
const YER_ANAHTAR = "itucap.yerDurum";
var YER_HABER = /** @type {Array<{crn: string, course: string, bos: number, yeni: boolean}>} */ ([]);

function yerDurumOku(){
  let k = null;
  try{ k = JSON.parse(localStorage.getItem(YER_ANAHTAR) || "null"); }catch(e){ k = null; }
  return k && k.donem === (DATA.term || "") && k.d ? k : {donem: DATA.term || "", d: {}, ozet: {}, zaman: ""};
}
/** Saf: `izlenen` motorun satırları, `son` = {crn: boş yer}. */
function yerHaberleri(izlenen, son){
  const d = {...son}, haber = [], ozet = {};
  (izlenen || []).forEach(x => {
    const once = x.crn in son ? son[x.crn] : x.once;
    if(!once && x.bos) haber.push(x);
    d[x.crn] = x.bos;
    const o = ozet[x.course] || (ozet[x.course] = {sube: 0, bos: 0});
    o.sube++; o.bos += x.bos;
  });
  return {haber, d, ozet};
}
/** Motorun yanıtını işler: son görüleni yazar, haber olan şubeleri döner. */
function yerHaberIsle(k){
  if(!k || k.durum !== "tamam") return [];
  const {haber, d, ozet} = yerHaberleri(k.izlenen, yerDurumOku().d);
  try{
    const t = new Date();
    localStorage.setItem(YER_ANAHTAR, JSON.stringify({donem: DATA.term || "", d, ozet,
      zaman: `${bugunKodu(t)}T${hhmm(t.getHours() * 60 + t.getMinutes())}`}));
  }catch(e){ /* gizli sekme */ }
  if(haber.length){
    const yeni = new Set(haber.map(x => x.crn));
    YER_HABER = [...haber, ...YER_HABER.filter(x => !yeni.has(x.crn))].slice(0, 12);
    renderKontenjanFark();
  }
  return haber;
}
function izlemeBildirimAcik(){ return bildirimIzinli() && !!bildirimAyar().kontenjan; }
/** Pencere açıkken ya da bir kutuya yazılırken ekran yeniden çizilmesin. */
function ekranMesgul(){
  const e = document.activeElement;
  return !!document.querySelector("dialog[open]") || !!(e && e.matches("input,select,textarea"));
}
async function bildirimKontenjanTuru(simdi){
  if(!siteMi() || !DATA.liveSeatsSource || simdi - BILDIRIM_KONTENJAN_SON < BILDIRIM_KONTENJAN_MS) return 0;
  const bildir = izlemeBildirimAcik(), kayit = kontenjanKendiliginden();                 // Faz 308
  if(!watching().size && !(bildir && picks().length) && !kayit) return 0;
  if(ekranMesgul() && !(kayit && kayitListesiAcik())) return 0;      // bir dakika sonra yeniden bakılıyor
  BILDIRIM_KONTENJAN_SON = simdi;
  let k;
  try{ k = await canliKontenjanCek(); }catch(e){ return 0; }
  const dolan = programdaDolan(k, yerDurumOku().d), haber = yerHaberIsle(k);
  kayitListesiTazele();
  if(dolan.length){
    if(bildir) dolan.forEach(x => bildirimGonder(dilde("Programınızdaki şube doldu"), `${x.course} · CRN ${x.crn}`, `doldu:${x.crn}`));
    say2(`Programınızda dolan: ${dolan.map(x => x.course).join(", ")}`);
  }
  if(!haber.length) return 0;
  if(bildir) haber.forEach(x =>
    bildirimGonder(dilde(x.yeni ? "Yeni şube açıldı" : "Şubede yer açıldı"), `${x.course} · CRN ${x.crn}`, `yer:${x.crn}`));
  if(!dolan.length) say2(`Yer açıldı: ${[...new Set(haber.map(x => x.course))].join(", ")}`);
  return haber.length;
}
/** Haftalık programın üstündeki kontenjan kutusuna giren satırlar. */
function yerHaberHTML(){
  return YER_HABER.map(x => `<div class="devamrisksatir">
      <span><b class="mono">${esc(x.course)}</b> <span class="meta mono">CRN ${esc(x.crn)}</span> · ${
        x.yeni ? `<b>yeni şube açıldı</b> (${x.bos} boş)` : `<b>yer açıldı</b> (${x.bos} boş)`}</span>
      ${candOf(x.course) ? `<button type="button" class="ghost mini" data-kf-ders="${esc(x.course)}">Şubeye bak</button>`
        : disLink("obsProgram", "OBS Ders Programı")}
    </div>`).join("");
}
/** Ders penceresindeki not (yalnız site). */
function izlemeNotuHTML(izleniyor){
  return `<div class="why" style="margin-top:8px">${!izleniyor
    ? "İzlediğiniz derste yer açılınca ya da yeni şube eklenince haber verilir."
    : izlemeBildirimAcik() ? "Bu ders izleniyor; yer açılınca bildirim gelecek."
    : "Bu ders izleniyor. Bildirimler kapalı; yer açılınca yalnız sitede yazar."}
    <span>Site bir sekmede açıkken beş dakikada bir bakılır.</span></div>`;
}
/** Engeller bölümündeki kutu (yalnız site). */
function izlemeKutusuHTML(){
  const n = watching().size;
  return `<div class="field kgwatchkutu"><div class="why">İzlediğiniz derste yer açılınca ya da yeni şube eklenince haber verilir.
    <span>Site bir sekmede açıkken beş dakikada bir bakılır.</span></div>
    <button type="button" class="ghost mini" style="margin-top:var(--sp-2)" data-izleme-ac>${
      n ? `İzlediğim dersler (${n})` : "Bildirimleri aç"}</button></div>`;
}
/* Kutu iki yerde (Engeller, kayıt günü listesi); düğme tek yerden bağlı. */
document.addEventListener("click", ev => {
  const e = /** @type {any} */ (ev.target);
  if(e && e.closest && e.closest("[data-izleme-ac]")) bildirimDialog({kontenjan: true});
});
/** İzle/bırak düğmesinden sonra. Ders penceresinden izlemeye alındıysa ve
    bildirim kapalıysa ayar penceresi açılıyor; listedeki küçük düğmede yalnız yazı. */
function izlemeSonrasi(ders, pencere){
  if(!siteMi()) return;
  BILDIRIM_KONTENJAN_SON = 0;                 // ilk bakış beş dakika beklemesin
  if(!watching().has(ders)){
    YER_HABER = YER_HABER.filter(x => x.course !== ders);
    renderKontenjanFark();
    say2(`${ders} artık izlenmiyor`);
    return;
  }
  if(pencere && bildirimDestekli() && !izlemeBildirimAcik()) bildirimDialog({kontenjan: true});
  else say2(`${ders} izleniyor`);
}
/** Arama kutusunun düğmesi (Faz 244 kuralı: yalnız öğrenci basınca yazar). */
async function izlemeDegistir(ders){
  try{
    applyState(await api("/api/watch", {course: ders}), {koru: true});
    detayKapat();
    if(siteMi()) izlemeSonrasi(ders, true);
    else say2(watching().has(ders) ? `${ders} izleniyor` : `${ders} artık izlenmiyor`);
  }catch(err){ hataBildir(null, err); }
}
const izlemeNasil = () => siteMi()
  ? iki("Site bir sekmede açıkken beş dakikada bir bakılır.", "Checked every five minutes while the site is open in a tab.")
  : iki("Bu bilgisayarda `make watch` çalışırken bakılır.", "Checked while `make watch` runs on this computer.");
/** "BLG 336E'de yer açılınca haber ver", "watch BLG 336E" */
function izlemeDersCevabi(d){
  if(d.yok || !DATA.live) return null;
  return watching().has(d.kod)
    ? {bas: iki(`${d.kod} zaten izleniyor.`, `You're already watching ${d.kod}.`),
       satir: [siteMi() ? dilde(izlemeDurumYazi(d.kod)) : "", izlemeNasil()], git: bildirimAyarGit()}
    : {bas: iki(`${d.kod} dersinde yer açılınca ya da yeni şube eklenince haber verebilirim.`, `I can tell you when a seat opens or a new section is added in ${d.kod}.`),
       satir: [izlemeNasil()], git: pencere(`${d.kod} dersini izle`, `Watch ${d.kod}`, () => { void izlemeDegistir(d.kod); })};
}
const bildirimAyarGit = () => pencere("Bildirimler", "Notifications", () => bildirimDialog());
/** "hangi dersleri izliyorum", "yer açılınca haber ver", "bildirimleri nasıl açarım" */
function izlemeCevabi(q){
  const l = [...watching()];
  if(/ (ders|sinav|final|odev|class|exam)\S*( \S+){0,3} (hatirlat\S*|remind\S*)(?= )/.test(q)) return null;
  if(/ (bildirim|notification)/.test(q) && !/ (yer|kontenjan|sube|dolu|izle|seat|spot|quota|watch)/.test(q)) return {
    bas: iki("Dersten 10 dakika önce ve yer açılınca bildirim alabilirsiniz.", "You can be notified 10 minutes before class and when a seat opens."),
    satir: [iki("Bildirimler yalnız site bir sekmede açıkken gelir.", "Notifications only arrive while the site is open in a tab.")], git: bildirimAyarGit()};
  return {bas: l.length ? iki(`${l.length} dersi izliyorsunuz: ${l.join(", ")}.`, `You're watching ${adet(l.length, "course")}: ${l.join(", ")}.`)
      : iki("İzlediğiniz ders yok. Kodunu yazarsanız izlemeye alabilirim, örneğin “BLG 336E izle”.", "You aren't watching any course. Type its code to watch it, for example “watch BLG 336E”."),
    satir: [...(siteMi() ? l.slice(0, 6).map(k => `${k}: ${dilde(izlemeDurumYazi(k))}`) : []), izlemeNasil()], git: bildirimAyarGit()};
}
function izlemeDurumYazi(ders){
  const o = yerDurumOku().ozet[ders];
  if(!o) return yerDurumOku().zaman ? "bu dönem şubesi yok" : "henüz bakılmadı";
  return o.bos ? `${o.sube} şubede ${o.bos} boş yer` : `${o.sube} şube, yer yok`;
}
/** Bildirimler penceresindeki liste. */
function izlemeListesiHTML(){
  const l = [...watching()];
  if(!l.length) return `<p class="hint">İzlediğiniz ders yok. Bir dersin penceresindeki “Kontenjanı izle” düğmesiyle eklenir.</p>`;
  const z = yerDurumOku().zaman;
  return `<div class="dlgbolum">İzlediğiniz dersler</div>
    ${l.map(k => `<div class="devamrisksatir"><span><b class="mono">${esc(k)}</b>
      <span class="meta">${izlemeDurumYazi(k)}</span></span>
      <button type="button" class="ghost mini" data-izleme-birak="${esc(k)}">İzlemeyi bırak</button></div>`).join("")}
    ${z ? `<p class="hint">Son bakış: <span class="mono">${esc(tarihYaz(z))}</span></p>` : ""}`;
}
function izlemeListesiBagla(kok){
  kok.querySelectorAll("[data-izleme-birak]").forEach(b => b.addEventListener("click", async () => {
    b.disabled = true;
    try{
      applyState(await api("/api/watch", {course: b.dataset.izlemeBirak}), {koru: true});
      izlemeSonrasi(b.dataset.izlemeBirak, false);
      const y = kok.querySelector("#izlemeListe");
      if(y){ y.innerHTML = izlemeListesiHTML(); izlemeListesiBagla(kok); }
    }catch(err){ hataBildir(b, err); }
  }));
}
