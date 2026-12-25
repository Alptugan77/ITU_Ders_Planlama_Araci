/* itucap — çevrimdışı katman (Faz 60, fikirler Y.8).
 *
 * Kayıt günü bağlantı en kötü anında: OBS yavaş, yurt ağı dolu, telefon
 * çekmiyor. Site her açılışta motoru, kataloğu ve Pyodide'i ağdan
 * indiriyordu; bağlantı yoksa hiç açılmıyordu — planladığın program, CRN
 * listesi, yedek plan dahil.
 *
 * Kurallar:
 *   · YALNIZ kendi kökenimiz ve yalnız GET/HEAD. CDN'e ve başka hiçbir yere
 *     dokunmuyoruz (gizlilik: bu dosya hiçbir isteği değiştirmiyor, yalnız
 *     kendi dosyalarımızın kopyasını tutuyor).
 *   · ★ Faz 268 — motor, katalog, app.js SÜRÜMLÜ adresle isteniyor
 *     (`?v=<içerik özeti>`, `site_kur.surumle`): ÖNBELLEK ÖNCE. Adres aynıysa
 *     içerik aynı; değişen dosya yeni adresle geliyor.
 *   · Sayfa ve sürümsüz dosyalar: AĞ ÖNCE. Bağlantı yoksa (ya da cevap
 *     gelmezse) kayıtlı kopya.
 *   · Pyodide (~10 MB, sürümlü): ÖNBELLEK ÖNCE — sürüm değişince önbellek adı
 *     da değişiyor, eskisi siliniyor.
 *   · ★ Sürümsüz bir dosya kopyadan gelirse `X-Itucap-Onbellek: 1` taşıyor.
 *     Sayfa bunu görünce "çevrimdışı açıldı, kontenjanlar şu tarihteki
 *     hâliyle" diyor: eski kontenjanı canlıymış gibi göstermek, bu aracın
 *     yapmadığı şey.
 *   · `ders-icerik/`, `gecmis-hoca/` ve `kontenjan-gecmis.json` ilk kurulumda
 *     topluca indirilmez (`DOSYALAR` dışında tutulur); istendiğinde
 *     `agOnce` tarafından çalışma anında önbelleğe alınır.
 *
 * Büyük harfli yer tutucuları (`SURUM`, `DOSYALAR`…) `tools/site_kur.py`
 * yazıyor.
 */
"use strict";
const SURUM = "__SURUM__";
const KABUK = "itucap-kabuk-" + SURUM;
const PYODIDE = "itucap-pyodide-__PYODIDE__";
/* Yayından yayına KALAN dosyalar: sürümlü adresler ve yazı tipleri. Eskiden her
   yayın hepsini yeniden indiriyordu (GitHub Pages'in ETag'i her yayında
   değişiyor): ölçüldü, 12,5 MB. */
const DEPO = "itucap-dosya";
const DOSYALAR = __DOSYALAR__;
const OZETLER = __OZETLER__;                 // sürümsüz dosyaların özetleri (simgeler…)
const SAYFA_IZI = "__SAYFA_IZI__";           // bu sürümün sayfasında geçen app.js adresi
const ISARET = "X-Itucap-Onbellek";
const BEKLE_MS = 8000;
const SAYFA_BEKLE_MS = 2000;

const pyodideYolu = (url) => new URL(url).pathname.includes("/pyodide/");
const yaziYolu = (url) => new URL(url).pathname.includes("/fonts/");
const kokYolu = (url) => [".", "index.html"].some((y) => new URL(y, self.registration.scope).pathname === url.pathname);
const surumu = (url) => (/^[0-9a-f]{16}$/.exec(new URL(url).searchParams.get("v") || "") || [""])[0];

async function ozet(bayt){
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bayt));
  return [...h.subarray(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* Sürümlü dosyayı sakla. ⚠️ Yayın sürerken ağ ESKİ gövdeyi verebiliyor; yeni
   adla saklansaydı sonsuza kadar kalırdı. Özeti tutmayan, sürümsüz adıyla
   yalnız bu sürümün kabuğunda duruyor: çevrimdışı yedek, önbellek değil. */
async function surumluSakla(url, res){
  const govde = await res.arrayBuffer();
  const kopya = new Response(govde, {status: res.status, statusText: res.statusText, headers: res.headers});
  if(await ozet(govde) === surumu(url)) await (await caches.open(DEPO)).put(url, kopya);
  else if(await benimMi(KABUK)) await (await caches.open(KABUK)).put(url.split("?")[0], kopya);
}

self.addEventListener("install", (e) => {
  /* Kayıt, site TAMAMEN açıldıktan sonra yapılıyor (app.js): dosyalar
     tarayıcının HTTP önbelleğinde, bu indirme çoğunlukla ağa çıkmıyor.
     ★ Faz 268 — sayfa ya da sürümlü dosyalardan biri alınamazsa kurulum
     DÜŞÜYOR: önceki sürüm bütün hâliyle kalıyor, inenler `DEPO`da bekliyor,
     sonraki açılışta kaldığı yerden sürüyor. Eskiden yarım kurulan sürüm,
     çalışan eskisini siliyordu. */
  e.waitUntil((async () => {
    const kabuk = await caches.open(KABUK), py = await caches.open(PYODIDE), depo = await caches.open(DEPO);
    try{
      await Promise.all(DOSYALAR.map(async (yol) => {
        const url = new URL(yol, self.registration.scope).href, sayfa = yol === "./", v = surumu(url);
        const kalici = v || yaziYolu(url) ? depo : (pyodideYolu(url) ? py : null);
        if(kalici && await kalici.match(url)) return;           // değişmemiş: bir daha inmiyor
        const onceki = OZETLER[yol] && await caches.match(url);
        if(onceki && await ozet(await onceki.clone().arrayBuffer()) === OZETLER[yol]){
          await kabuk.put(url, onceki);
          return;
        }
        try{
          /* `no-cache` burada da: yeni sürüm kurulurken HTTP önbelleği ESKİ
             dosyayı verebiliyor (max-age). Yeniden doğrulama 304'le gövdeyi
             yeniden indirmiyor; ilk ziyarette çift indirme yok. */
          const res = await fetch(url, {cache: "no-cache"});
          if(!res.ok) return;
          if(v) await surumluSakla(url, res);
          else if(!sayfa) await (kalici || kabuk).put(url, res);
          else if((await res.clone().text()).includes(SAYFA_IZI)) await kabuk.put(url, res);
          else throw new Error("sayfa başka bir yayından");
        }catch(err){
          if(sayfa || v) throw err;                             // ötekiler olmadan da açılıyor
        }
      }));
    }catch(err){
      await caches.delete(KABUK);
      throw err;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for(const ad of await caches.keys())
      if(ad.startsWith("itucap-") && ![KABUK, PYODIDE, DEPO].includes(ad)) await caches.delete(ad);
    await self.clients.claim();
  })());
});

/* Eski yayının dosyaları, sayfa motoru KURDUKTAN sonra siliniyor (app.js
   haber veriyor): bu sürüm, eski sayfa hâlâ dosya isterken etkinleşebiliyor. */
self.addEventListener("message", (e) => {
  const betik = String((e.data && e.data.eskileriSil) || ""), kayit = self.registration;
  /* Yalnız kendi sayfam sorunca ve sırada yeni sürüm yokken: onun inen
     dosyaları da burada duruyor. */
  if(!SAYFA_IZI || !betik.endsWith(SAYFA_IZI) || kayit.installing || kayit.waiting) return;
  e.waitUntil((async () => {
    const kalan = new Set(DOSYALAR.map((yol) => new URL(yol, self.registration.scope).href));
    const depo = await caches.open(DEPO);
    for(const istek of await depo.keys())
      if(!yaziYolu(istek.url) && !kalan.has(istek.url)) await depo.delete(istek);
  })());
});

async function isaretli(res){
  const h = new Headers(res.headers);
  h.set(ISARET, "1");
  return new Response(await res.blob(), {status: res.status, statusText: res.statusText,
                                         headers: h});
}

/* ★ Devir teslim: yeni sürüm etkinleşince eski önbelleği SİLİYOR; ama eski
   SW o an hâlâ bir sayfaya hizmet ediyorsa `caches.open(eskiAd)` onu YENİDEN
   yaratıyordu (ölçüldü: güncellemeden sonra iki kabuk önbelleği). Önbelleği
   `install` yaratıyor; yoksa bu SW'nin yerine yenisi geçmiş demektir — o zaman
   yalnız ağa git, hiçbir şey saklama. */
async function benimMi(ad){ return caches.has(ad); }

/* ⚠️ `no-cache`: ağ denemesi tarayıcının HTTP önbelleğine düşmesin.
   GitHub Pages `max-age=600` gönderiyor; o 10 dakikada çevrimdışı `fetch`
   HTTP önbelleğindeki kopyayı döndürür — dosya İŞARETSİZ gelir, sayfa
   canlı sanır. Test sunucusu aynı başlığı gönderiyor ve bunu ölçüyor.
   Yeniden doğrulama çevrimiçiyken ucuz (304). */
const agdan = (istek) => fetch(istek.url, {cache: "no-cache", credentials: "same-origin"});

/* Ağ `ms` içinde cevap vermezse (ya da hiç yoksa) kopya. */
async function yaris(ag, ms, kopya){
  const zaman = new Promise((ok) => setTimeout(() => ok(null), ms));
  try{
    const res = await Promise.race([ag, zaman]);
    if(res) return res;
  }catch(err){ /* çevrimdışı */ }
  ag.catch(() => {});
  return kopya();
}

/* Saklama cevabı BEKLETMİYOR: eskiden dosyanın tamamı inip yazılmadan sayfaya
   tek bayt gitmiyordu. 4 MB'lık katalog yavaş hatta 8 saniyeyi aşınca da
   çevrimiçi öğrenciye "çevrimdışı, eski kopya" deniyordu (ölçüldü, 1,6 Mbps). */
async function agOnce(e){
  if(!(await benimMi(KABUK))) return fetch(e.request);
  const istek = e.request, depo = await caches.open(KABUK);
  const eski = await depo.match(istek, {ignoreSearch: true});
  const ag = agdan(istek);
  e.waitUntil(ag.then((res) => res.ok ? depo.put(istek, res.clone()) : null).catch(() => {}));
  return eski ? yaris(ag, BEKLE_MS, () => isaretli(eski)) : ag;
}

/* ★ Faz 268 — sayfa. Kopyası SAKLANMIYOR; onu yalnız kurulum yazıyor: yeni
   sayfa, dosyaları inmeden eski sürümün yanına konursa çevrimdışı açılış iki
   yayını karıştırırdı. Sayfanın TAMAMI kısa sürede inmezse kopya açılıyor:
   kendi motoru ve kataloğuyla, bütün. Yeni yayın arkada iniyor, hazır olunca
   sayfa "Yenile" diyor (app.js). */
async function sayfa(e){
  if(!(await benimMi(KABUK))) return fetch(e.request);
  const eski = await (await caches.open(KABUK)).match("./", {ignoreSearch: true});
  if(!eski) return fetch(e.request);
  const ag = agdan(e.request).then(async (res) => new Response(await res.blob(),
    {status: res.status, statusText: res.statusText, headers: res.headers}));
  return yaris(ag, SAYFA_BEKLE_MS, () => eski);
}

async function surumlu(e){
  const url = e.request.url, tam = await (await caches.open(DEPO)).match(url);
  if(tam) return tam;
  const ag = agdan(e.request);
  e.waitUntil(ag.then((res) => res.ok ? surumluSakla(url, res.clone()) : null).catch(() => {}));
  const kopya = (await benimMi(KABUK)) && await (await caches.open(KABUK)).match(url, {ignoreSearch: true});
  return kopya ? yaris(ag, BEKLE_MS, () => isaretli(kopya)) : ag;
}

async function onbellekOnce(istek, ad = PYODIDE){
  if(!(await benimMi(ad))) return fetch(istek);
  const depo = await caches.open(ad);
  const eski = await depo.match(istek.url);
  if(eski){
    /* app.js paketlenmiş Pyodide var mı diye HEAD atıyor; çevrimdışıyken
       ağa giderse CDN'e düşer ve açılış hiç olmaz. */
    return istek.method === "HEAD"
      ? new Response(null, {status: 200, headers: {[ISARET]: "1"}}) : eski;
  }
  const res = await fetch(istek);
  if(res.ok && istek.method === "GET") await depo.put(istek, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if(r.method !== "GET" && r.method !== "HEAD") return;
  const url = new URL(r.url);
  if(url.origin !== self.location.origin) return;       // CDN'e ve başka yere dokunma
  if(pyodideYolu(r.url)) e.respondWith(onbellekOnce(r));
  /* Faz 271 — yazı tipi hiç değişmiyor: ağı beklemeden, yazı titremeden.
     Kurulumda yalnız varsayılan temanınkiler iniyor; ötekiler ilk kullanımda. */
  else if(yaziYolu(r.url)) e.respondWith(onbellekOnce(r, DEPO));
  else if(r.method !== "GET") return;
  else if(r.mode === "navigate" && kokYolu(url)) e.respondWith(sayfa(e));
  else e.respondWith(surumu(r.url) ? surumlu(e) : agOnce(e));
});

/* Faz 219 — sayfa açıkken gösterilen bildirime dokununca siteyi öne getirir.
   (Android Chrome sayfadan `new Notification` kabul etmiyor; sayfa bildirimi
   bu kayıt üzerinden `showNotification` ile gösteriyor.) Push YOK: sunucu
   yok, site kapalıyken hiçbir bildirim gelmez. */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then((liste) => {
    const acik = liste.find((c) => new URL(c.url).origin === self.location.origin);
    return acik ? acik.focus() : self.clients.openWindow("./");
  }));
});
