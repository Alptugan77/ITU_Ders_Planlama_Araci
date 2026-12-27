/* itucap — statik site çalıştırıcısı.
 *
 * Motor (Python, Pyodide) tarayıcıda, `motor.js`te ve olağan yolda bir Web
 * Worker'da çalışıyor (Faz 250). Arayüzün kendisi `ui.py`'deki şablon; burada
 * yalnız ikisini birbirine bağlayan katman var:
 *
 *   1. Kullanıcının verisini ve son durumunu IndexedDB'den oku
 *   2. Motoru arka planda başlat (motor.js)
 *   3. Sayfayı BEKLEMEDEN aç (Faz 251): dönen öğrenciye son durumu, ilk
 *      gelene kurulumda hesaplanmış boş durumu ver. İkisi de yoksa yükleme
 *      ekranı ve motorun ilk hesabı
 *   4. Arayüzün `api()` çağrılarını ağa değil, motora yönlendir; motor hazır
 *      değilse çağrı bekliyor
 *   5. Her yazmadan sonra kullanıcı verisini ve yeni durumu geri kaydet
 *
 * ★ GİZLİLİK — bu dosyanın en önemli özelliği ne YAPMADIĞI:
 *   kullanıcı verisi tarayıcı dışına ASLA gönderilmez. `fetch` yalnız
 *   statik site dosyalarını (motor, katalog) ve isteğe bağlı herkese açık
 *   canlı kontenjan dosyasını (`raw.githubusercontent.com/itu-helper/data`)
 *   okumak için kullanılır; kişisel veri içeren hiçbir istek atılmaz.
 */
"use strict";

/* ★★ Pyodide sürümü BURADA da motor.js'te de SABİT DEĞİL —
   `manifest.json`dan geliyor. Sürüm `tools/site_kur.py`de tek yerde duruyor.

   Sebep: 22.08.2026'da site `ModuleNotFoundError: sqlite3` ile açılmadı.
   Yerelde `pyodide@latest` ile test edilmişti, burada ise 0.28.3 yazıyordu.
   O sürümde sqlite3 stdlib'de yok — motor `import sqlite3` ile ayakta.
   Test edilen sürüm ile yayınlanan sürüm aynı olmalı; sabit iki yerde
   durdukça bir gün yine ayrışırdı. */
const DB_ADI = "itucap", DEPO = "kullanici";
// Kullanıcıya ait, kalıcı olması gereken dosyalar. Katalog burada YOK:
// o herkese açık ve her açılışta yeniden indiriliyor.
const KULLANICI_DOSYALARI = [
  "/app/data/user.sqlite3",
  "/app/config/settings.toml",
  "/app/config/denklikler.toml",
];

/* ★ Faz 268 — `manifest.json`un içeriği; kurulum (`site_kur.surumle`) buraya
   yazıyor. Dosyaların içerik özetleri de içinde: sayfa hep KENDİ yayınının
   motoruyla ve kataloğuyla açılıyor. Kurulmamış sitede (test) ağdan okunuyor. */
/** @type {any} */
const GOMULU = null;
const MOTOR_YOLU = "./motor.js" + (GOMULU ? "?v=" + GOMULU.ozet["motor.js"] : "");
const BU_BETIK = (/** @type {HTMLScriptElement|null} */ (document.currentScript) || {src: ""}).src;

const el = (id) => document.getElementById(id);

/* ==================================================================
   ★★ FAZ 52 — İLERLEME GERÇEK İŞİ GÖSTERİYOR.

   Ölçüm (önce, ~200 KB/s'lik bağlantı, toplam 93 sn):
     0,2 sn  %16,7  Python çalışma ortamı … 68,2 sn BOYUNCA KIPIRDAMADI
    68,4 sn  %33    Motor
    72,6 sn  %50    Ders kataloğu (14,8 sn donuk)
    88,5 sn  %100   Hesaplanıyor … %100'DEYKEN 4,7 sn daha
   Çubuk ADIM sayıyordu ve adımlar eşit değildi (68 sn ile 0,0 sn).

   Şimdi:
     · %90'ı İNEN BAYT — motor.js'teki `fetch` sarmalayıcısı akan her
       parçayı sayıp haber veriyor, beklenen boyları `manifest.json` biliyor (site_kur yazıyor),
     · %10'u biten adım,
     · bayt akmıyor ama iş sürüyorsa (derleme, hesap) kayan şerit,
     · indirme 12 sn takılırsa "sayfayı kapatma" uyarısı,
     · çubuk %100'e ancak GERÇEKTEN bitince varıyor.
   ⚠️ Beklenen boylar bilinmiyorsa (eski kurulum, CDN'den Pyodide) uydurma
   bir sayı gösterilmiyor: o zaman çubuk adım sayar, eskisi gibi.
   ================================================================== */
const DIL_EN = (() => {
  try{ return localStorage.getItem("itucap.dil") === "en"; }catch(e){ return false; }
})();
const ASAMALAR = ["python", "motor", "katalog", "veri", "hesap"];
const ETIKET = DIL_EN ? {
  python:  "Downloading Python runtime",
  motor:   "Loading planner engine",
  katalog: "Downloading course catalog",
  veri:    "Restoring saved data",
  hesap:   "Calculating timetable",
} : {
  python:  "Python çalışma ortamı indiriliyor",
  motor:   "Motor dosyaları yükleniyor",
  katalog: "Ders kataloğu indiriliyor",
  veri:    "Kayıtlı veriler geri yükleniyor",
  hesap:   "Program hesaplanıyor",
};
const LISTE_AD_EN = {
  python:  "Python runtime",
  motor:   "Planner engine",
  katalog: "Course catalog",
  veri:    "Saved data",
  hesap:   "Calculating timetable",
};
const PYODIDE_ADLARI = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm",
                        "python_stdlib.zip", "pyodide-lock.json"];
const IZ = {
  beklenen: {}, toplam: 0, alinan: {},
  asama: null, asamaBas: 0, biten: 0,
  t0: performance.now(), sonDegisim: performance.now(),
  pyHazirlaniyor: false, yuzde: -1, zaman: null, bitti: false,
  sureler: {},   // Faz 185 — aşama süreleri (ms), "hazır" satırında yazılıyor
};

function mb(n){
  return (n / 1e6).toLocaleString(DIL_EN ? "en-US" : "tr-TR",
    {minimumFractionDigits: 1, maximumFractionDigits: 1});
}
function sn(ms){
  const s = ms / 1000;
  const birim = DIL_EN ? " s" : " sn";
  return s < 10
    ? s.toLocaleString(DIL_EN ? "en-US" : "tr-TR", {maximumFractionDigits: 1}) + birim
    : Math.round(s) + birim;
}
function yukleyiciyiCevir(){
  if(!DIL_EN) return;
  document.documentElement.lang = "en";
  const kap = el("yukCubukKap");
  if(kap) kap.setAttribute("aria-label", "Loading progress");
  for(const [k, ad] of Object.entries(LISTE_AD_EN)){
    const li = document.querySelector(`#yukListe li[data-a="${k}"]`);
    if(li && li.firstChild && li.firstChild.nodeType === 3) li.firstChild.nodeValue = ad;
  }
  const giz = document.querySelector("#yukleniyor .gizlilik");
  if(giz) giz.innerHTML = "<b>Your grades never leave your browser.</b> " +
    "This site has no server: everything runs locally on your device and saved data stays " +
    "in this browser. Only the public course catalog is published.";
  const ac = document.querySelector("#yukleniyor .acilim");
  if(ac) ac.textContent = "Course Planning Tool";
}

function baytEkle(anahtar, n){
  const ust = IZ.beklenen[anahtar] || 0;
  // Sunucu sıkıştırıp açarsa akan bayt dosya boyunu aşabilir: tavanla.
  IZ.alinan[anahtar] = Math.min(ust, (IZ.alinan[anahtar] || 0) + n);
  IZ.sonDegisim = performance.now();
}
const alinanToplam = () =>
  Object.values(IZ.alinan).reduce((a, b) => a + b, 0);
const pyodideIndi = () => PYODIDE_ADLARI.every(k =>
  !(k in IZ.beklenen) || (IZ.alinan[k] || 0) >= IZ.beklenen[k]);

/* Faz 280 — her adımın KENDİ baytı: [inen, toplam]. Boyu bilinmeyen adım [0, 0]. */
function asamaBayt(ad){
  const adimi = (/** @type {string} */ k) =>
    PYODIDE_ADLARI.includes(k) ? "python" : k === "katalog.sqlite3.gz" ? "katalog" : "motor";
  let inen = 0, toplam = 0;
  for(const k of Object.keys(IZ.beklenen)) if(adimi(k) === ad){
    toplam += IZ.beklenen[k]; inen += IZ.alinan[k] || 0;
  }
  return [inen, toplam];
}
/** Kontrol listesinin sağ sütunu: beklerken boy, inerken inen / toplam. */
function listeYaz(){
  for(const ad of ASAMALAR){
    const li = listeOgesi(ad), s = li && li.querySelector(".sure");
    if(!s || (li.dataset.durum !== "bekliyor" && li.dataset.durum !== "simdi")) continue;
    const [inen, toplam] = asamaBayt(ad);
    const m = toplam < 5e4 ? "" : li.dataset.durum === "simdi" && inen < toplam
      ? `${mb(inen)} / ${mb(toplam)} MB` : mb(toplam) + " MB";
    if(s.textContent !== m) s.textContent = m;
  }
}

function listeOgesi(ad){
  return document.querySelector(`#yukListe li[data-a="${ad}"]`);
}
function durumYaz(metin){
  const a = el("yukAdim");
  if(a && a.textContent !== metin) a.textContent = metin;   // canlı bölge
}
function asama(ad){
  const simdi = performance.now();
  if(IZ.asama){
    const li = listeOgesi(IZ.asama);
    if(li){
      li.dataset.durum = "bitti";
      const s = li.querySelector(".sure");
      if(s) s.textContent = sn(simdi - IZ.asamaBas);
    }
    IZ.biten++;
  }
  if(IZ.asama) IZ.sureler[IZ.asama] = Math.round(simdi - IZ.asamaBas);  // Faz 185
  IZ.asama = ad; IZ.asamaBas = simdi; IZ.pyHazirlaniyor = false;
  const li = listeOgesi(ad);
  if(li) li.dataset.durum = "simdi";
  durumYaz(ETIKET[ad] + "…");
  ciz();
}
function oran(){
  if(IZ.bitti) return 1;
  if(IZ.toplam > 0)
    return Math.min(0.99, 0.9 * (alinanToplam() / IZ.toplam)
                          + 0.1 * (IZ.biten / ASAMALAR.length));
  return Math.min(0.99, IZ.biten / ASAMALAR.length);
}
function ciz(){
  const simdi = performance.now();
  const kap = el("yukCubukKap"), cubuk = el("yukCubuk");
  const o = oran();
  cipYaz();
  listeYaz();
  if(cubuk) cubuk.style.width = (o * 100).toFixed(1) + "%";
  const yuzde = Math.round(o * 100);
  if(kap && yuzde !== IZ.yuzde){
    IZ.yuzde = yuzde;
    kap.setAttribute("aria-valuenow", String(yuzde));
  }
  // Python bitti mi, yoksa derleniyor mu? (bayt tamam, ortam hazır değil)
  if(IZ.asama === "python" && IZ.toplam > 0 && pyodideIndi() && !IZ.pyHazirlaniyor){
    IZ.pyHazirlaniyor = true;
    durumYaz(DIL_EN ? "Preparing Python runtime…" : "Python çalışma ortamı hazırlanıyor…");
  }
  const indiriyor = (IZ.asama === "python" && !pyodideIndi()) ||
                    (IZ.asama === "katalog" && IZ.toplam > 0);
  if(kap) kap.classList.toggle("calisiyor", !indiriyor && !IZ.bitti);
  const sayi = el("yukSayi");
  if(sayi){
    const gecen = sn(simdi - IZ.t0);
    sayi.textContent = IZ.toplam > 0
      ? `${mb(alinanToplam())} / ${mb(IZ.toplam)} MB · ${gecen}`
      : gecen;
  }
  // Takılma: indirirken 12 sn hiç bayt gelmediyse söyle — kullanıcı
  // "dondu" sanıp sayfayı kapatmasın.
  const uyari = el("yukUyari");
  if(uyari){
    const takildi = indiriyor && simdi - IZ.sonDegisim > 12000;
    if(takildi && uyari.hidden){
      uyari.textContent = DIL_EN
        ? "Connection appears slow; download is still running, so please don't close the page. " +
          "After the first load, large files are served from cache."
        : "Bağlantı yavaş görünmektedir; indirme devam ettiğinden " +
          "lütfen sayfayı kapatmayınız. İlk açılıştan sonra büyük dosyalar önbellekten yüklenir.";
      uyari.hidden = false;
    }else if(!takildi && !uyari.hidden){
      uyari.hidden = true;
    }
  }
}
function izlemeyiBaslat(manifest){
  const y = manifest && manifest.yuk;
  if(y && y.dosyalar && y.toplam > 0){
    IZ.beklenen = y.dosyalar;
    IZ.toplam = y.toplam;
  }
  ciz();
  IZ.zaman = setInterval(ciz, 500);
}
function izlemeyiBitir(){
  IZ.bitti = true;
  clearInterval(IZ.zaman);
}

/* Hata: donmuş bir ekran değil, ne olduğu + tek tıkla yeniden deneme. */
function hataGoster(err){
  izlemeyiBitir();
  if(el("yukleniyor")) el("yukleniyor").classList.remove("hemen");
  if(EKRAN_ACIK){ cipHata(err); return; }        // Faz 251 — sayfa duruyor
  const li = IZ.asama && listeOgesi(IZ.asama);
  if(li) li.dataset.durum = "hata";
  const kap = el("yukCubukKap");
  if(kap) kap.classList.remove("calisiyor");
  durumYaz(DIL_EN ? "Failed to load" : "Yüklenemedi");
  const kutu = el("yukHata");
  if(!kutu) return;
  const ad = li ? li.firstChild.textContent.trim() : (DIL_EN ? "loading" : "yükleme");
  kutu.innerHTML = DIL_EN
    ? `<h2>Could not open the site</h2>
       <p>Loading stopped at the <b></b> step. This is usually caused by a dropped
         connection; retrying is often enough. If the issue persists, please report
         the error below on GitHub.</p>
       <code></code>
       <button type="button" id="yukTekrar">Try again</button>`
    : `<h2>Site açılamadı</h2>
       <p>Yükleme <b></b> adımında durdu. Bu durum genellikle bir bağlantı
         kesintisinden kaynaklanır; yeniden denenmesi çoğunlukla yeterlidir. Sorun
         devam ederse aşağıdaki hata iletisini GitHub üzerinden bildiriniz.</p>
       <code></code>
       <button type="button" id="yukTekrar">Yeniden dene</button>`;
  kutu.querySelector("b").textContent = ad;             // innerHTML'e değil
  kutu.querySelector("code").textContent = String((err && err.message) || err);
  kutu.hidden = false;
  const yuk = el("yukleniyor");
  if(yuk) yuk.removeAttribute("aria-busy");
  const tekrar = el("yukTekrar");
  if(tekrar){
    tekrar.addEventListener("click", () => location.reload());
    tekrar.focus();
  }
}

/* ---------------------------------------------------------------- IndexedDB
   Neden localStorage değil: `user.sqlite3` ikili veri ve büyüyebilir;
   localStorage yalnız metin tutuyor ve ~5MB'da tıkanıyor. */
function idb(){
  return new Promise((ok, hata) => {
    const r = indexedDB.open(DB_ADI, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(DEPO);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => hata(r.error);
  });
}
async function idbOku(anahtar){
  const db = await idb();
  return new Promise((ok, hata) => {
    const r = db.transaction(DEPO, "readonly").objectStore(DEPO).get(anahtar);
    r.onsuccess = () => ok(r.result || null);
    /* ⚠️ Faz 250: okuma hatası "kayıt yok" DEĞİL. Eskiden ikisi de boş
       sayılıyordu; ardından ilk kurulumun boş dosyaları kaydın üstüne
       yazılabilirdi. */
    r.onerror = () => hata(r.error);
  });
}
async function idbYaz(anahtar, deger){
  const db = await idb();
  return new Promise((ok, hata) => {
    const t = db.transaction(DEPO, "readwrite");
    t.objectStore(DEPO).put(deger, anahtar);
    t.oncomplete = () => ok();
    t.onerror = () => hata(t.error);
  });
}

/* Hepsi TEK işlemde (Faz 251): kullanıcı dosyaları ile onlardan hesaplanan
   durum ayrı düşerse sayfa bir sonraki açılışta eski programı gösterirdi. */
async function idbYazToplu(kayitlar){
  const db = await idb();
  return new Promise((ok, hata) => {
    const t = db.transaction(DEPO, "readwrite");
    for(const [anahtar, deger] of kayitlar) t.objectStore(DEPO).put(deger, anahtar);
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => hata(t.error);
  });
}

async function idbSil(anahtar){
  const db = await idb();
  return new Promise((ok, hata) => {
    const t = db.transaction(DEPO, "readwrite");
    t.objectStore(DEPO).delete(anahtar);
    t.oncomplete = () => ok();
    t.onerror = () => hata(t.error);
  });
}

/* ------------------------------------------------------ kullanıcı verisi */
/* Kaydedilmiş kullanıcı dosyaları. Boşsa ilk ziyaret. */
async function kullaniciOku(){
  const db = await idb(), oku = [...KULLANICI_DOSYALARI, DURUM_ANAHTARI, NESIL_ANAHTARI];
  const [durum, nesil, ...degerler] = await new Promise((ok, hata) => {
    const d = db.transaction(DEPO, "readonly").objectStore(DEPO), cevap = [];
    oku.forEach((yol, i) => {
      const r = d.get(yol);
      r.onerror = () => hata(r.error);
      r.onsuccess = () => {
        cevap[i] = r.result;
        if(i === oku.length - 1) ok([...cevap.slice(-2), ...cevap.slice(0, -2)]);
      };
    });
  });
  const dosyalar = {};
  KULLANICI_DOSYALARI.forEach((yol, i) => { if(degerler[i] != null) dosyalar[yol] = degerler[i]; });
  return {dosyalar, durum: durum || null, nesil: nesil || NESILSIZ};
}

/* ★★ FAZ 266 — İKİ SEKME. Her sekmenin motoru ve kullanıcı dosyaları kendi
   belleğinde; her değişiklikte dosyaların TAMAMI depoya yazılıyor. Açık
   kalmış eski bir sekmede bir ders izlemeye alınınca, öbür sekmede girilen
   transkript geri gelmemek üzere siliniyordu (ölçüldü).

   Her yazmada depoya bir nesil damgası da giriyor: {n: her yazma, d: durumu
   değiştiren yazma}. Yazmadan önce damgaya bakılıyor; başka sekme yazmışsa
   motor önce onun dosyalarını alıyor, değişiklik onların üstüne yapılıyor.
   Okuma, hesap ve kayıt bütün sekmelerde tek kilitle sırayla (Web Locks).
   Ekran da güncel kalıyor: görünen sekme haber gelince, arkadaki sekme öne
   gelince öbürünün kaydettiği son durumu çiziyor. */
const NESIL_ANAHTARI = "nesil", NESILSIZ = {n: 0, d: 0};
let NESIL = NESILSIZ, EKRAN_NESLI = 0;       // motorun bildiği yazma; ekrandaki durum
const KANAL = typeof BroadcastChannel === "function" ? new BroadcastChannel("itucap-veri") : null;
let _yazSirasi = Promise.resolve();
async function yazKilidi(is){
  if(!navigator.locks){                      // eski tarayıcı: en azından bu sekmede sırayla
    const s = _yazSirasi.then(is);
    _yazSirasi = s.catch(() => {});
    return s;
  }
  /* Telefonun durdurduğu bir sekme kilidi bırakmayabilir: 10 saniye sonra kilitsiz. */
  const dur = new AbortController(), z = setTimeout(() => dur.abort(), 10000);
  let girdi = false;
  try{
    return await navigator.locks.request("itucap-yaz", {signal: dur.signal},
      () => { girdi = true; clearTimeout(z); return is(); });
  }catch(e){
    if(girdi || !dur.signal.aborted) throw e;
    return is();
  }finally{ clearTimeout(z); }
}
/** Başka sekme yazmışsa motora onun dosyalarını ver. Kilit içinde çağrılır. */
async function esitle(motor){
  const simdi = (await idbOku(NESIL_ANAHTARI)) || NESILSIZ;
  if(simdi.n === NESIL.n) return;
  const {dosyalar, durum, nesil} = await kullaniciOku();
  await motor.yukle({kullanici: dosyalar});
  NESIL = nesil;
  if(durum && durum.v === 1) SON_DURUM = durum;      // /api/kv bunun üstüne yamıyor
}

/* Yazma sonrası: motorun döndürdüğü kullanıcı dosyalarını sakla.
   ★ Katalog KAYDEDİLMİYOR — 8.7 MB'ı her seferinde IndexedDB'ye yazmak
   hem yavaş hem gereksiz; o zaten herkese açık ve yeniden indirilebilir.
   ⚠️ Faz 250: motor arkada çalıştığı için ikinci istek birincinin kaydı
   bitmeden sonuçlanabilir. Kayıtlar SIRAYLA yazılıyor: yoksa eski bir
   transkript yenisinin üstüne düşebilirdi. */
let _kayitSirasi = Promise.resolve();
/** `tur`: "tam" durumu değiştiren yazma, "kv" yalnız /api/kv; yoksa damga
    değişmiyor (ilk kurulum, arkada yeniden hesap). */
function kullaniciKaydet(dosyalar, tur){
  const kayitlar = KULLANICI_DOSYALARI.filter(y => dosyalar && dosyalar[y] != null)
    .map(y => [y, dosyalar[y]]);
  if(SON_DURUM) kayitlar.push([DURUM_ANAHTARI, SON_DURUM]);
  if(tur){
    const n = Date.now() + Math.random();            // sekmeler aynı sayıyı üretmesin
    NESIL = {n, d: tur === "tam" ? n : NESIL.d};
    if(tur === "tam") EKRAN_NESLI = n;
    kayitlar.push([NESIL_ANAHTARI, NESIL]);
  }
  if(!kayitlar.length) return Promise.resolve();
  const is = _kayitSirasi.then(() => idbYazToplu(kayitlar))
    .then(() => { if(tur === "tam" && KANAL) KANAL.postMessage("yazildi"); });
  _kayitSirasi = is.catch(() => {});       // biri düşerse sıradaki yine yazılsın
  return is;
}

/* ------------------------------------------------------- Faz 251: son durum
   ★★ Dönen öğrenci kendi programını görmek için telefonda ~19 saniye
   bekliyordu: Python inip açılıyor, sonra AYNI veriden AYNI durum yeniden
   hesaplanıyordu. Durum yalnız üç şeye bağlı: motorun kodu, katalog ve
   kullanıcının dosyaları. Üçü de değişmediyse son hesap hâlâ doğru.

   Kayıt: {v, kod, katalog, canli, ham, ekler, yama}
     · kod, katalog — biri değiştiyse kayıt yine gösteriliyor, arkada yenisi
                 hesaplanıp değiştiriliyor.
     · canli   — kontenjan o oturumda canlı alınmıştı; motor yeniden açılınca
                 katalogdaki sayılara dönüyor, o yüzden yine yenileniyor.
     · ham     — motorun cevabı, JSON METNİ olarak (arayüz nesnenin üstüne
                 yazıyor; metin değişmiyor). `ekler` duruma ait olmayan alanlar.
     · yama    — tam durum döndürmeyen yazmaların (/api/kv) değiştirdiği alan.
   Kullanıcı dosyalarıyla aynı işlemde, aynı depoda; cihazdan çıkmıyor.

   ★★ Faz 264 — kod değişince kayıt ATILMIYOR. Atılıyordu ("biçimi başka
   olabilir"): her yayından sonraki ilk açılış, telefonda ~20 MB'lık yükleme
   ekranına düşüyordu. Ölçüldü: durumdan alan eksiltince arayüz ya olduğu gibi
   çiziliyor ya da hemen hata veriyor; hata veren kayıt zaten atılıp motor
   bekleniyor (`calistir`). Biçim bağdaşmayacak kadar değişirse `v` artar. */
const DURUM_ANAHTARI = "durum";
let SON_DURUM = null, DURUM_NO = 0;          // DURUM_NO yalnız TAM durumda artıyor
function sayfaSurumu(){
  const m = document.querySelector('meta[name="itucap-surum"]');
  const [kod, katalog] = ((m && m.getAttribute("content")) || "").split(".");
  return kod && katalog ? {kod, katalog} : null;
}
function durumSakla(surum, ham, ekler, canli){
  DURUM_NO++;
  SON_DURUM = surum ? {v: 1, ...surum, canli: !!canli, ham, ekler: ekler || [], yama: {}} : null;
}
/* Durumda saate bağlı tek şey verinin yaşı (`ui._veri_yasi`): "bugün", "8 gün
   önce". Motor beklenmediği için burada yeniden sayılıyor; damga Türkiye saati. */
function yasTazele(durum, an){
  const A = durum && durum.dataAge;
  const m = A && /^(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)$/.exec(A.raw || "");
  if(!m) return durum;
  const TR = 3 * 3600e3, GUN = 86400e3;
  const simdi = (an || new Date()).getTime() + TR;
  const t = Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]);
  const gun = (simdi - t) / GUN;
  durum.dataAge = {...A, days: Math.round(gun * 10) / 10,
                   calendarDays: Math.floor(simdi / GUN) - Math.floor(t / GUN), stale: gun > 2};
  return durum;
}
function kayittanDurum(kayit){
  if(!kayit || kayit.v !== 1 || typeof kayit.ham !== "string") return null;
  const durum = JSON.parse(kayit.ham);
  for(const k of kayit.ekler || []) delete durum[k];
  Object.assign(durum, kayit.yama || {});
  return yasTazele(durum);
}
/** Motoru beklemeden gösterilecek durum: {durum, kesin} ya da null. */
async function hemenDurum(surum, vardi, kayit){
  if(!surum) return null;
  try{
    if(vardi){
      const durum = kayittanDurum(kayit);
      if(!durum) return null;
      SON_DURUM = kayit;
      return {durum, kesin: kayit.kod === surum.kod && kayit.katalog === surum.katalog && !kayit.canli};
    }
    const res = await fetch("./ilk-durum.json");
    if(!res.ok) return null;
    const ham = await res.text();
    const durum = yasTazele(JSON.parse(ham));
    durumSakla(surum, ham, [], false);
    return {durum, kesin: true};
  }catch(e){
    console.warn("[itucap] hemen açılamadı, motor bekleniyor:", e);
    return null;
  }
}
/* Arkada hesaplanan durum ekrandakinden farklıysa değiştir. Kullanıcı bir
   pencerede ya da kutuda yazıyorsa BEKLE: ekran altından çekilmesin. Bu
   sırada kendi isteğinin cevabı geldiyse o zaten daha yeni; vazgeç. */
function arkadanUygula(yeni, eski, baskaSekme){
  const no = DURUM_NO;
  const ayni = Object.keys(yeni).every(k => k === "generatedAt" || k === "dataAge" || k === "token"
    || JSON.stringify(yeni[k]) === JSON.stringify(eski[k]));
  if(ayni) return;
  const dene = () => {
    if(DURUM_NO !== no) return;
    const e = document.activeElement;
    if(document.querySelector("dialog[open]") || (e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))){
      setTimeout(dene, 700);
      return;
    }
    window.__ITUCAP_APPLY__(yeni, baskaSekme ? {koru: true, baskaSekme} : {koru: true});
  };
  dene();
}

/* Motor hazırlanırken sayfanın köşesindeki küçük durum kutusu (Faz 251). */
const CIP = {ac: false, el: null, zaman: 0};
function cipYaz(){
  if(!CIP.ac || !CIP.el) return;
  const o = Math.round(oran() * 100);
  CIP.el.querySelector(".motorcipSayi").textContent = DIL_EN ? `${o}%` : `%${o}`;
  /** @type {HTMLElement} */ (CIP.el.querySelector(".motorcipCubuk")).style.transform = `scaleX(${o / 100})`;
}
function cipAc(ilkZiyaret){
  CIP.ac = true;
  /* Hızlı cihazda bir an görünüp kaybolmasın. */
  CIP.zaman = setTimeout(() => {
    if(!CIP.ac) return;
    const kap = document.createElement("div");
    kap.id = "motorCip"; kap.className = "motorcip"; kap.setAttribute("role", "status");
    const b = document.createElement("b");
    b.textContent = DIL_EN ? "Getting the calculator ready" : "Hesaplayıcı hazırlanıyor";
    const sayi = document.createElement("span");
    sayi.className = "motorcipSayi"; sayi.setAttribute("aria-hidden", "true");
    const alt = document.createElement("span");
    alt.className = "motorcipAlt";
    alt.textContent = ilkZiyaret
      ? (DIL_EN ? "You can already choose your programme." : "Bölümünüzü şimdiden seçebilirsiniz.")
      : (DIL_EN ? "Your plan is here. Changes are applied when it is ready."
                : "Planınız burada. Değişiklikler hazır olunca işlenir.");
    const cubuk = document.createElement("i");
    cubuk.className = "motorcipCubuk";
    kap.append(b, sayi, alt, cubuk);
    CIP.el = kap;
    document.body.appendChild(kap);
    cipYaz();
  }, 700);
}
function cipKapat(){
  CIP.ac = false;
  clearTimeout(CIP.zaman);
  if(CIP.el) CIP.el.remove();
  CIP.el = null;
}
function cipHata(err){
  cipKapat();
  const kap = document.createElement("div");
  kap.id = "motorCip"; kap.className = "motorcip hata"; kap.setAttribute("role", "alert");
  const b = document.createElement("b");
  b.textContent = DIL_EN ? "The calculator could not be loaded" : "Hesaplayıcı açılamadı";
  const alt = document.createElement("span");
  alt.className = "motorcipAlt";
  alt.textContent = DIL_EN
    ? "The connection may have dropped. You can keep reading, but changes will not be saved."
    : "Bağlantı kopmuş olabilir. Sayfada gezebilirsiniz, ancak değişiklikler kaydedilmez.";
  alt.title = String((err && err.message) || err);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "ghost";
  btn.textContent = DIL_EN ? "Try again" : "Yeniden dene";
  btn.addEventListener("click", () => location.reload());
  kap.append(b, alt, btn);
  document.body.appendChild(kap);
}

/* ------------------------------------------------------------- Faz 250: motor
   Olağan yol: `motor.js` bir modül Worker'ında. Worker hiç açılmazsa (eski
   tarayıcı, engelleyen eklenti) AYNI motor sayfanın içinde kuruluyor. */
function isciMotoru(haber){
  return new Promise((ok, hata) => {
    const isci = new Worker(MOTOR_YOLU, {type: "module", name: "itucap-motor"});
    const bekleyen = new Map();
    let no = 0, burada = false;
    const iste = (is, veri) => new Promise((o, h) => {
      bekleyen.set(++no, {o, h});
      isci.postMessage({no, is, veri});
    });
    isci.onmessage = (e) => {
      const m = e.data || {};
      if(m.haber){
        if(m.haber.tur !== "burada"){ haber(m.haber); return; }
        burada = true;
        const motor = {arkada: true};              // `motorKur`un döndürdüğü işler
        for(const is of ["baslat", "yukle", "durum", "cagir", "yedekOzet"]) motor[is] = v => iste(is, v);
        ok(motor);
        return;
      }
      const b = bekleyen.get(m.no);
      if(!b) return;
      bekleyen.delete(m.no);
      if("hata" in m) b.h(new Error(m.hata)); else b.o(m.sonuc);
    };
    isci.onerror = (e) => {
      if(e.preventDefault) e.preventDefault();
      const err = new Error(e.message || "motor.js açılamadı");
      if(!burada){ isci.terminate(); hata(err); return; }
      for(const b of bekleyen.values()) b.h(err);
      bekleyen.clear();
    };
  });
}
async function motoruAc(haber){
  if(typeof Worker === "function"){
    try{ return await isciMotoru(haber); }
    catch(e){ console.warn("[itucap] arka plan motoru açılamadı, sayfada çalışıyor:", e); }
  }
  const {motorKur} = await import(MOTOR_YOLU);
  return motorKur(haber);
}

/* ★ Faz 52: bu betik artık yükleyicinin HEMEN ARKASINDAN, `async` olarak
   geliyor — indirme HTML bitmeden başlasın diye. Arayüzün kendisi
   (`__ITUCAP_APPLY__`) sayfanın sonunda tanımlanıyor; onu beslemeden önce
   DOM'un bitmesini bekliyoruz. */
function domHazir(){
  return document.readyState === "loading"
    ? new Promise(ok => document.addEventListener("DOMContentLoaded", ok,
                                                  {once: true}))
    : Promise.resolve();
}

/* ★★ FAZ 60 — ÇEVRİMDIŞI KATMAN (fikirler Y.8). Site AÇILDIKTAN sonra
   kaydediliyor: ilk ziyarette büyük indirmeyle yarışmasın, önbelleğe alma
   tarayıcının HTTP önbelleğinden beslensin. Yalnız güvenli bağlamda
   (https ya da localhost) — tarayıcı başka türlü izin vermiyor zaten. */
function guncellemeBildir(){
  if(el("swGuncelle")) return;
  const en = document.documentElement.lang === "en";
  const bar = document.createElement("div");
  bar.id = "swGuncelle";
  bar.setAttribute("role", "status");
  bar.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:90;display:flex;align-items:center;" +
    "gap:10px;padding:10px 14px;background:var(--seal);color:var(--on-seal);" +
    "border-radius:var(--r,8px);box-shadow:var(--shadow-toast);font-size:13px;font-weight:500";
  const txt = document.createElement("span");
  txt.textContent = en ? "Updated catalog or version ready." : "Güncel katalog veya yeni sürüm hazır.";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = en ? "Reload" : "Yenile";
  btn.style.cssText =
    "font:inherit;font-weight:600;padding:4px 10px;border:1px solid currentColor;" +
    "border-radius:var(--r-sm,6px);background:transparent;color:inherit;cursor:pointer";
  btn.addEventListener("click", () => location.reload());
  const kapat = document.createElement("button");
  kapat.type = "button";
  kapat.setAttribute("aria-label", en ? "Dismiss" : "Kapat");
  kapat.textContent = "×";
  kapat.style.cssText =
    "font:inherit;font-size:16px;line-height:1;padding:2px 6px;border:0;" +
    "background:transparent;color:inherit;cursor:pointer;opacity:.85";
  kapat.addEventListener("click", () => bar.remove());
  bar.append(txt, btn, kapat);
  document.body.appendChild(bar);
}
/* ★ Faz 268 — sayfa kendi yayınının dosyalarıyla açılıyor (GOMULU); ağdaki
   yayının hangisi olduğunu ayrıca soruyor. Üç cevap: aynı (kontenjan notu
   varsa kalkıyor), yeni bir yayın var, ya da ağ yok (sayfa söylüyor). */
let YAYIN_SOZU = null, YAYIN_ANI = 0;
async function yeniYayinVarMi(){
  YAYIN_ANI = Date.now();
  let yeni = false, kopya = true;
  try{
    const res = await fetch("./manifest.json", {cache: "no-cache"});
    kopya = !!res.headers.get("X-Itucap-Onbellek");
    if(res.ok && !kopya) yeni = (await res.json()).yayin !== GOMULU.yayin;
  }catch(e){ /* ağ yok */ }
  if(kopya !== !!window.__ITUCAP_ONBELLEK__){
    window.__ITUCAP_ONBELLEK__ = kopya;
    if(EKRAN_ACIK && window.cevrimdisiDurumu) window.cevrimdisiDurumu();
  }
  return yeni;
}
/** Yeni yayın varsa dosyaları inene kadar bekle, sonra "Yenile" çubuğu. */
async function yayiniIzle(reg, soz){
  /* Tarayıcı bunu açılışta kendisi de yapıyor ama geciktirebiliyor. */
  await reg.update().catch(() => {});
  if(await soz){
    const isci = reg.installing;
    if(isci) await new Promise(ok => isci.addEventListener("statechange", ok, {once: true}));
    if(!isci || isci.state !== "redundant") guncellemeBildir();      // yarım kaldıysa sonraki sefere
  }else if(navigator.serviceWorker.controller)
    navigator.serviceWorker.controller.postMessage({eskileriSil: BU_BETIK});
}
function cevrimdisiKatmanKur(){
  if(!("serviceWorker" in navigator) || !window.isSecureContext) return;
  const oncekiKontrol = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    if(GOMULU){
      yayiniIzle(reg, YAYIN_SOZU);
      /* Ana ekrandaki uygulama günlerce açık kalıyor: öne gelince de bak. */
      document.addEventListener("visibilitychange", () => {
        if(document.visibilityState === "visible" && Date.now() - YAYIN_ANI > 3600e3)
          yayiniIzle(reg, yeniYayinVarMi());
      });
      return;
    }
    reg.addEventListener("updatefound", () => {
      const yeni = reg.installing;
      if(!yeni) return;
      yeni.addEventListener("statechange", () => {
        if(yeni.state === "installed" && oncekiKontrol) guncellemeBildir();
      });
    });
  }).catch(() => {
    /* Kayıt olmazsa site yine çalışıyor; yalnız çevrimdışı açılmıyor. */
  });
}

function hizliCebimGoster(){
  const kap = el("yukKabin");
  if(!kap) return;
  let ham = null;
  try{ ham = localStorage.getItem("itucap.hizliCebim"); }catch(e){ return; }
  if(!ham) return;
  let veri;
  try{ veri = JSON.parse(ham); }catch(e){ return; }
  const picks = Array.isArray(veri && veri.picks)
    ? veri.picks.filter(p => p && p.course && p.crn)
    : [];
  if(!picks.length) return;

  kap.textContent = "";
  const bas = document.createElement("div");
  bas.id = "yukKabinBas";
  const b = document.createElement("strong");
  b.textContent = DIL_EN ? "Saved CRNs (instant peek)" : "Kayıtlı CRN’ler (hızlı bakış)";
  const sag = document.createElement("span");
  const term = typeof veri.term === "string" && veri.term.trim() ? veri.term.trim() : "";
  sag.textContent = term
    ? `${term} · ${picks.length} ${DIL_EN ? "courses" : "ders"}`
    : `${picks.length} ${DIL_EN ? "courses" : "ders"}`;
  bas.appendChild(b);
  bas.appendChild(sag);

  const liste = document.createElement("div");
  liste.id = "yukKabinListe";
  for(const p of picks){
    const cip = document.createElement("span");
    cip.className = "yukCip";
    const kod = document.createElement("b");
    kod.textContent = String(p.course);
    const crn = document.createElement("code");
    crn.textContent = String(p.crn);
    cip.appendChild(kod);
    cip.appendChild(crn);
    liste.appendChild(cip);
  }

  const btn = document.createElement("button");
  btn.id = "yukKabinKopya";
  btn.type = "button";
  const kopyaEtiketi = DIL_EN ? "Copy all CRNs" : "Tüm CRN’leri kopyala";
  btn.textContent = kopyaEtiketi;
  const crnMetni = picks.map(p => String(p.crn)).join(", ");
  btn.addEventListener("click", () => {
    const done = () => {
      btn.textContent = DIL_EN ? "Copied!" : "Kopyalandı!";
      setTimeout(() => { btn.textContent = kopyaEtiketi; }, 1600);
    };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(crnMetni).then(done).catch(() => {});
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = crnMetni;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try{ if(document.execCommand("copy")) done(); }catch(e){}
    ta.remove();
  });

  kap.appendChild(bas);
  kap.appendChild(liste);
  kap.appendChild(btn);
  kap.hidden = false;
}

/* ★★ Faz 214 — İLK KARE. Arayüz (06-haftalik-program.js `sonEkranYaz`)
   programın son hâlini `itucap.sonEkran`a yazıyor; burada, Python daha
   inmeden, bugünün (bugün ders yoksa sıradaki günün) dersleri saat, ders ve
   derslikle çiziliyor. Saf seçim `sonEkranSec`; DOM yalnız textContent. */
const SON_GUN_TR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const SON_GUN_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
function sonEkranSec(veri, gun){
  if(!veri || veri.v !== 1 || !Array.isArray(veri.dersler)) return null;
  const gunler = {};
  veri.dersler.forEach(d => {
    if(!d || typeof d.k !== "string" || !Array.isArray(d.m)) return;
    d.m.forEach(m => {
      if(!m || !(m.g >= 1 && m.g <= 7) || typeof m.b !== "number" || typeof m.s !== "number") return;
      (gunler[m.g] = gunler[m.g] || []).push({b: m.b, s: m.s, k: d.k, a: String(d.a || ""),
        y: d.o ? "" : String(m.y || ""), o: !!d.o});
    });
  });
  for(let i = 0; i < 7; i++){
    const g = ((gun - 1 + i) % 7) + 1;
    if(gunler[g]) return {gun: g, bugun: i === 0, donem: String(veri.donem || ""),
      tarih: String(veri.tarih || ""), satirlar: gunler[g].sort((x, y) => x.b - y.b)};
  }
  return null;
}
function sonEkranGoster(an){
  const kap = el("yukSonEkran");
  if(!kap) return;
  let veri = null;
  try{ veri = JSON.parse(localStorage.getItem("itucap.sonEkran") || "null"); }catch(e){ return; }
  const t = an || new Date();
  const sec = sonEkranSec(veri, ((t.getDay() + 6) % 7) + 1);
  if(!sec) return;
  const iki = n => String(n).padStart(2, "0");
  const saat = dk => `${iki(Math.floor(dk / 60))}:${iki(dk % 60)}`;
  const yeni = (etiket, sinif, metin) => {
    const e = document.createElement(etiket);
    if(sinif) e.className = sinif;
    if(metin != null) e.textContent = metin;
    return e;
  };
  kap.textContent = "";
  const bas = yeni("div", "sonBas");
  const gunAdi = (DIL_EN ? SON_GUN_EN : SON_GUN_TR)[sec.gun - 1];
  bas.appendChild(yeni("strong", "", sec.bugun ? (DIL_EN ? "Today" : "Bugün") : gunAdi));
  bas.appendChild(yeni("span", "", DIL_EN
    ? "Your schedule from last visit · updating"
    : "Son açılıştaki programınız · güncelleniyor"));
  kap.appendChild(bas);
  const ol = yeni("ol", "sonListe");
  sec.satirlar.forEach(r => {
    const li = yeni("li");
    li.appendChild(yeni("span", "sonSaat", `${saat(r.b)}–${saat(r.s)}`));
    li.appendChild(yeni("b", "", r.k));
    li.appendChild(yeni("span", "sonYer", r.o ? (DIL_EN ? "online" : "çevrimiçi") : r.y));
    ol.appendChild(li);
  });
  kap.appendChild(ol);
  kap.hidden = false;
}

/* ------------------------------------------------------------------ boot */
let KATALOG_BAYT = 0;
let ISTEK_SAYISI = 0;            // api() çağrıları (Faz 251 — ısınma kararı)
let EKRAN_ACIK = false;          // Faz 251 — sayfa göründü mü (motor hazır olmayabilir)
/* Motorun ilerleme haberleri (bkz. motor.js `motorKur`). */
function motorHaberi(o){
  if(o.tur === "bayt") baytEkle(o.ad, o.n);
  else if(o.tur === "tamam"){
    if(!(IZ.alinan[o.ad] >= IZ.beklenen[o.ad])) baytEkle(o.ad, IZ.beklenen[o.ad]);
  }
  /* Faz 60 — katalog cihazdaki kopyadan (sw.js): sayfa bunu söyleyecek. */
  else if(o.tur === "onbellek"){
    window.__ITUCAP_ONBELLEK__ = true;
    if(EKRAN_ACIK && window.cevrimdisiDurumu) window.cevrimdisiDurumu();     // Faz 251
  }
  else if(o.tur === "vtYukleniyor")
    durumYaz(DIL_EN ? "Loading database support…" : "Veritabanı desteği yükleniyor…");
  else if(o.tur === "asama"){
    asama(o.ad);
    if(o.ad === "katalog") durumYaz(DIL_EN
      ? `Downloading course catalog (${mb(KATALOG_BAYT)} MB)…`
      : `Ders kataloğu indiriliyor (${mb(KATALOG_BAYT)} MB)…`);
  }
}
/* ★ Faz 251 — önce SAYFA insin. app.js `<head>`te; motorun ~18 MB'lık
   indirmesi hemen başlasa HTML'nin kalanıyla aynı hattı paylaşıyordu:
   1,6 Mbps'de sayfa 3 yerine 12 sn'de iniyordu. Toplam aynı (hat dolu),
   sıra farklı. Son bayt gelince (ayrıştırma bitmeden) motor başlıyor. */
function sayfaIndi(){
  return new Promise(ok => {
    const bak = () => {
      const n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if(document.readyState !== "loading" ||
         (n && /** @type {PerformanceNavigationTiming} */ (n).responseEnd > 0)) ok();
      else setTimeout(bak, 25);
    };
    bak();
  });
}
async function calistir(){
  const t0 = performance.now();
  const surum = sayfaSurumu();
  // Hepsi birden: tanım, kayıtlı veri ve motorun kendisi birbirini beklemesin.
  const manifestSozu = GOMULU ? Promise.resolve(GOMULU) : fetch("./manifest.json").then(r => r.json());
  if(GOMULU) YAYIN_SOZU = yeniYayinVarMi();
  const motorSozu = motoruAc(motorHaberi);
  manifestSozu.catch(() => {});                  // hataları aşağıda, beklenince çıkıyor
  motorSozu.catch(() => {});
  yukleyiciyiCevir();
  /* Sayfa birazdan açılacak: indirme ayrıntıları bir an görünüp kaybolmasın. */
  const kap = el("yukleniyor");
  if(kap && surum) kap.classList.add("hemen");
  const {dosyalar: kullanici, durum: kayitliDurum, nesil: ilkNesil} = await kullaniciOku();
  NESIL = ilkNesil; EKRAN_NESLI = ilkNesil.d;
  const vardi = Object.keys(kullanici).length > 0;

  const hazirSozu = (async () => {
    const manifest = await manifestSozu;
    KATALOG_BAYT = (manifest.catalog && manifest.catalog.bytes) || 0;
    izlemeyiBaslat(manifest);
    const motor = await motorSozu;
    await sayfaIndi();
    return {motor, ...(await motor.baslat({manifest, kullanici}))};
  })();
  hazirSozu.catch(() => {});

  // Arayüzün api() çağrılarını motora yönlendir. Motor hazır değilse bekler.
  window.__ITUCAP_API__ = async (path, payload) => {
    ISTEK_SAYISI++;
    let motor, saltOkunur;
    try{ ({motor, saltOkunur} = await hazirSozu); }
    catch(e){
      throw new Error(DIL_EN ? "the calculator could not be loaded; reload the page"
                             : "hesaplayıcı açılamadı; sayfayı yenileyiniz");
    }
    // Motor sayfadaysa (yedek yol) hesap ekranı donduruyor: önce bir kare boyansın.
    if(!motor.arkada) await new Promise(ok => setTimeout(ok, 0));
    const cagir = async () => {
      const {ham, dosyalar, ekler} = await motor.cagir({yol: path, govde: JSON.stringify(payload || {})});
      const cevap = JSON.parse(ham);
      if(cevap.error) throw new Error(cevap.error);
      if(dosyalar){
        const tam = !!(cevap.setup && cevap.modes);
        if(tam) durumSakla(surum, ham, ekler, cevap.liveSeats);
        else if(SON_DURUM && cevap.clientKv)
          SON_DURUM = {...SON_DURUM, yama: {...SON_DURUM.yama, clientKv: JSON.parse(ham).clientKv}};
        await kullaniciKaydet(dosyalar, tam ? "tam" : "kv");
      }
      return cevap;
    };
    /* Yazmayan istek (arama, önizleme) kilit beklemesin; motor eskimişse beklesin. */
    if((saltOkunur || []).includes(path)
       && ((await idbOku(NESIL_ANAHTARI)) || NESILSIZ).n === NESIL.n) return cagir();
    return yazKilidi(async () => { await esitle(motor); return cagir(); });
  };

  /* Faz 266 — başka sekmenin kaydettiği durumu çiz. O durum aynı motor ve
     katalogla hesaplanmışsa yeniden hesap yok. */
  const baskaSekmeyiAl = async () => {
    if(document.visibilityState !== "visible" || !EKRAN_ACIK) return;
    const {dosyalar, durum: kayit, nesil} = await kullaniciOku();
    if(nesil.d === EKRAN_NESLI) return;
    /* Öbür sekmede veriler silinmiş (Faz 267): ekranda da kalmasın. */
    if(!Object.keys(dosyalar).length){ location.replace(location.pathname); return; }
    const eski = kayittanDurum(SON_DURUM) || {};
    let yeni = null;
    if(kayit && surum && kayit.kod === surum.kod && kayit.katalog === surum.katalog){
      yeni = kayittanDurum(kayit);
      if(yeni){ SON_DURUM = kayit; EKRAN_NESLI = nesil.d; }
    }
    if(!yeni){
      const {motor} = await hazirSozu;
      yeni = await yazKilidi(async () => {
        await esitle(motor);
        const {ham} = await motor.durum(), d = JSON.parse(ham);
        durumSakla(surum, ham, [], d.liveSeats);
        EKRAN_NESLI = NESIL.d;
        await kullaniciKaydet(null);
        return d;
      });
    }
    DURUM_NO++;                                      // bekleyen daha eski bir çizim varsa vazgeçsin
    arkadanUygula(yeni, eski, true);
  };
  const sekmeyeBak = () => { baskaSekmeyiAl().catch(e => console.warn("[itucap] öbür sekme:", e)); };
  if(KANAL) KANAL.onmessage = sekmeyeBak;
  document.addEventListener("visibilitychange", sekmeyeBak);
  window.addEventListener("pageshow", e => { if(e.persisted) sekmeyeBak(); });

  /* ★★ FAZ 54 — YEDEK. Sitede transkriptin, bölümün ve kilitlerin YALNIZ bu
     tarayıcının deposunda (IndexedDB). Tarayıcı verisi silinince, başka
     cihaza geçince ya da Safari 7 gün ziyaret edilmeyen sitenin deposunu
     temizleyince HEPSİ gidiyordu ve geri almanın yolu yoktu. Yedek bir JSON
     dosyası: indirmek ve yüklemek tamamen tarayıcıda, hiçbir yere gitmiyor.
     ⚠️ Yüklemede YALNIZ bilinen üç dosya yazılıyor (yol listeden), SQLite
     başlığı ve TOML Python'da doğrulanıyor — uygulanmadan önce özet
     gösteriliyor. */
  /* ★ Faz 172 — Tam yedek: IndexedDB dosyalarıyla birlikte tarayıcıda tutulan
     devam, takvim, dönem içi puan, not senaryosu ve görünüm tercihleri. */
  const YEDEK_YEREL_ANAHTARLAR = [
    "devam", "kisiselTarihler", "donemPuan", "planNotlari",
    "kayitKontrol", "dersNotlari", "secmeliIstek", "mesgulTurleri",
    "notSenaryo", "notSenaryoTekrar", "dersRenk", "stajKayit", "haftalikCalisma",
    "calismaKartlar", "calismaSure",
    "intibak", "yatayTahmin", "yazPlan", "ringDurak", "bosDerslik",
    "tema", "tasarim", "dil", "izgaraYogunluk", "kayitDenetimKapali", "sade", "kademeDizi", "kayitEksik",
  ];
  const yerelTopla = () => {
    const out = {};
    for(const k of YEDEK_YEREL_ANAHTARLAR){
      try{
        const v = localStorage.getItem("itucap." + k);
        if(v != null) out[k] = v;
      }catch(e){ /* gizli sekme */ }
    }
    return out;
  };
  const yedekTip = (v) => (v && typeof v === "object" && !Array.isArray(v)) ? v : null;
  const yerelOzet = (yerel) => {
    const o = {devamSayi: 0, takvimSayi: 0, puanSayi: 0, senaryoSayi: 0, yerelVar: false};
    if(!yedekTip(yerel)) return o;
    o.yerelVar = true;
    try{
      const dv = JSON.parse(yerel.devam || "{}");
      o.devamSayi = Object.values(dv || {}).reduce((a, d) =>
        a + (d && typeof d === "object" ? Object.keys(d).length : 0), 0);
    }catch(e){}
    try{
      const tk = JSON.parse(yerel.kisiselTarihler || "[]");
      o.takvimSayi = Array.isArray(tk) ? tk.length : 0;
    }catch(e){}
    try{
      const dp = JSON.parse(yerel.donemPuan || "{}");
      o.puanSayi = dp && typeof dp === "object" ? Object.keys(dp).length : 0;
    }catch(e){}
    try{
      const ns = JSON.parse(yerel.notSenaryo || "{}");
      const nt = JSON.parse(yerel.notSenaryoTekrar || "{}");
      o.senaryoSayi = Object.keys(ns || {}).length + Object.keys(nt || {}).length;
    }catch(e){}
    return o;
  };
  const b64 = (u8) => {
    let s = ""; for(let i = 0; i < u8.length; i += 0x8000)
      s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const b64ten = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const MAT_IDB_ADI = "itucap_materyal";
  const MAT_IDB_DEPO = "dosyalar";
  const matIdbAc = () => {
    if(typeof indexedDB === "undefined") return Promise.resolve(null);
    return new Promise(ok => {
      try{
        const r = indexedDB.open(MAT_IDB_ADI, 1);
        r.onupgradeneeded = () => {
          if(!r.result.objectStoreNames.contains(MAT_IDB_DEPO))
            r.result.createObjectStore(MAT_IDB_DEPO, {keyPath: "id"});
        };
        r.onsuccess = () => ok(r.result);
        r.onerror = () => ok(null);
      }catch(e){ ok(null); }
    });
  };
  const matHepsiniOku = async () => {
    const db = await matIdbAc();
    if(!db) return [];
    return await new Promise(ok => {
      try{
        const req = db.transaction(MAT_IDB_DEPO, "readonly").objectStore(MAT_IDB_DEPO).getAll();
        req.onsuccess = () => ok(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => ok([]);
      }catch(e){ ok([]); }
    });
  };
  const matSilToplu = async (idler) => {
    if(!idler.length) return 0;
    const db = await matIdbAc();
    if(!db) return 0;
    return await new Promise(ok => {
      try{
        const tx = db.transaction(MAT_IDB_DEPO, "readwrite");
        const store = tx.objectStore(MAT_IDB_DEPO);
        idler.forEach(id => store.delete(id));
        tx.oncomplete = () => ok(idler.length);
        tx.onerror = () => ok(0);
      }catch(e){ ok(0); }
    });
  };
  const matTemizleVeYaz = async (kayitlar) => {
    const db = await matIdbAc();
    if(!db) return 0;
    return await new Promise(ok => {
      try{
        const tx = db.transaction(MAT_IDB_DEPO, "readwrite");
        const store = tx.objectStore(MAT_IDB_DEPO);
        store.clear();
        let yazilan = 0;
        kayitlar.forEach(k => {
          const hamB64 = k && (k.bytesB64 || k.b64);
          if(!k || typeof k.id !== "string" || typeof hamB64 !== "string") return;
          const u8 = b64ten(hamB64);
          store.put({
            id: k.id,
            term: String(k.term || ""),
            course: String(k.course || ""),
            week: Number(k.week || 0),
            name: String(k.name || "dosya"),
            mime: String(k.mime || "application/octet-stream"),
            size: u8.byteLength,
            bytes: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength),
          });
          yazilan++;
        });
        tx.oncomplete = () => ok(yazilan);
        tx.onerror = () => ok(0);
      }catch(e){ ok(0); }
    });
  };
  window.__ITUCAP_YEDEK__ = {
    async indir(secenek){
      const dosyalar = {};
      for(const yol of KULLANICI_DOSYALARI){
        const v = await idbOku(yol);
        if(v == null) continue;
        dosyalar[yol] = typeof v === "string" ? {metin: v} : {b64: b64(new Uint8Array(v))};
      }
      const yerel = yerelTopla();
      const materyalDahil = !!(secenek && secenek.materyalDahil);
      const materyal = [];
      if(materyalDahil){
        const hepsi = await matHepsiniOku();
        for(const r of hepsi){
          if(!r || typeof r.id !== "string" || !r.bytes) continue;
          materyal.push({
            id: r.id,
            term: String(r.term || ""),
            course: String(r.course || ""),
            week: Number(r.week || 0),
            name: String(r.name || ""),
            mime: String(r.mime || ""),
            size: Number(r.size || 0),
            bytesB64: b64(new Uint8Array(r.bytes)),
          });
        }
      }
      const yedek = materyalDahil
        ? {tur: "itucap-yedek", surum: 2, tarih: new Date().toISOString(), dosyalar, yerel, materyal}
        : {tur: "itucap-yedek", surum: 1, tarih: new Date().toISOString(), dosyalar, yerel};
      const blob = new Blob([JSON.stringify(yedek)], {type: "application/json"});
      /* Faz 265: iPhone uygulamasında paylaşım penceresi (arayüzdeki işlev).
         Kapatılırsa `null`: yedek alınmış SAYILMIYOR. */
      if(!await window.dosyaKaydet(blob, `itucap-yedek-${yedek.tarih.slice(0, 10)}.json`)) return null;
      /* Faz 208: arayüz son yedeğin zamanını kaydeder (yedek hatırlatıcı). */
      try{ window.dispatchEvent(new CustomEvent("itucap-yedek-indi")); }catch(e){}
      return Object.keys(dosyalar).length;
    },
    /** Dosyayı OKU ve DOĞRULA; yazma. `{yedek, ozet}` ya da hata fırlatır. */
    async oku(dosya){
      let yedek;
      try{ yedek = JSON.parse(await dosya.text()); }
      catch(e){ throw new Error("bu bir itucap yedeği değil (JSON okunamadı)"); }
      if(!yedek || yedek.tur !== "itucap-yedek" || (yedek.surum !== 1 && yedek.surum !== 2) || !yedek.dosyalar)
        throw new Error("bu bir itucap yedeği değil");
      const bilinmeyen = Object.keys(yedek.dosyalar).filter(y => !KULLANICI_DOSYALARI.includes(y));
      if(bilinmeyen.length) throw new Error("yedekte beklenmeyen dosya var: " + bilinmeyen.join(", "));
      if(yedek.yerel != null){
        if(!yedekTip(yedek.yerel)) throw new Error("yedekteki tarayıcı verisi bozuk");
        /* Bilinmeyen alan daha yeni bir sürümden: atlanıyor, `uygula` yalnız
           listedekileri yazıyor. Durdurmak, yeni yedeği eski sürüme (telefonda
           önbellekten açılan sayfaya) yükletmiyordu (Faz 267). */
        for(const k of Object.keys(yedek.yerel)){
          if(typeof yedek.yerel[k] !== "string") throw new Error("yedekteki tarayıcı verisi bozuk");
        }
      }
      let materyalSayi = 0, materyalBayt = 0;
      if(yedek.materyal != null){
        if(!Array.isArray(yedek.materyal)) throw new Error("yedekteki materyal verisi bozuk");
        for(const m of yedek.materyal){
          const hamB64 = m && (m.bytesB64 || m.b64);
          if(!m || typeof m !== "object" || typeof m.id !== "string" || typeof hamB64 !== "string")
            throw new Error("yedekteki materyal verisi bozuk");
          materyalSayi++;
          materyalBayt += Number(m.size) || Math.floor(hamB64.length * 3 / 4);
        }
      }
      const db = yedek.dosyalar["/app/data/user.sqlite3"];
      if(!db || !db.b64) throw new Error("yedekte transkript veritabanı yok");
      const bayt = b64ten(db.b64);
      if(new TextDecoder().decode(bayt.subarray(0, 15)) !== "SQLite format 3")
        throw new Error("yedekteki veritabanı bozuk");
      const ayar = yedek.dosyalar["/app/config/settings.toml"];
      const ozet = JSON.parse(await (await hazirSozu).motor.yedekOzet({bayt, ayar: (ayar && ayar.metin) || ""}));
      if(ozet.hata) throw new Error(ozet.hata);
      return {yedek, ozet: {...ozet, ...yerelOzet(yedek.yerel),
                             materyalSayi, materyalBayt, tarih: yedek.tarih}};
    },
    /** Doğrulanmış yedeği depoya yaz ve sayfayı yeniden aç. */
    async uygula(yedek){
      /* ⚠️ Yedekte OLMAYAN dosya depodan SİLİNİYOR: yoksa yedeğin
         transkripti ile şimdiki denklik beyanları karışırdı. */
      await yazKilidi(async () => {
        for(const yol of KULLANICI_DOSYALARI){
          const d = yedek.dosyalar[yol];
          if(d) await idbYaz(yol, d.metin != null ? d.metin : b64ten(d.b64));
          else await idbSil(yol);
        }
        await idbSil(DURUM_ANAHTARI);            // eski durum yeni veriye ait değil (Faz 251)
        const n = Date.now() + Math.random();    // öbür sekmeler yedeği görsün (Faz 266)
        await idbYaz(NESIL_ANAHTARI, {n, d: n});
        if(KANAL) KANAL.postMessage("yazildi");
      });
      if(yedek.yerel && yedekTip(yedek.yerel)){
        for(const k of YEDEK_YEREL_ANAHTARLAR){
          try{
            if(typeof yedek.yerel[k] === "string") localStorage.setItem("itucap." + k, yedek.yerel[k]);
            else localStorage.removeItem("itucap." + k);
          }catch(e){ /* gizli sekme */ }
        }
      }
      if(Array.isArray(yedek.materyal)){
        await matTemizleVeYaz(yedek.materyal);
      }
      location.reload();
    },
    /** ★ Faz 267 — bu cihazdaki BÜTÜN kullanıcı verisini sil (okulun ya da
        bir arkadaşın bilgisayarı). Uygulamanın kendi dosyaları kalıyor. */
    async sil(){
      await yazKilidi(async () => {
        for(const yol of [...KULLANICI_DOSYALARI, DURUM_ANAHTARI]) await idbSil(yol);
        const n = Date.now() + Math.random();    // açık kalan öbür sekme de boşalsın
        await idbYaz(NESIL_ANAHTARI, {n, d: n});
        if(KANAL) KANAL.postMessage("yazildi");
      });
      await matTemizleVeYaz([]);
      for(const depo of [localStorage, sessionStorage])
        for(const k of Object.keys(depo)) if(k.startsWith("itucap.")) depo.removeItem(k);
      location.replace(location.pathname);
    },
    async depoBilgisi(aktifIdler){
      const aktif = Array.isArray(aktifIdler) ? new Set(aktifIdler.map(String)) : null;
      const liste = await matHepsiniOku();
      let bytes = 0, orphanCount = 0, orphanBytes = 0;
      liste.forEach(r => {
        const sz = Number(r && (r.size || (r.bytes && r.bytes.byteLength))) || 0;
        bytes += sz;
        if(aktif && r && !aktif.has(String(r.id))){
          orphanCount++;
          orphanBytes += sz;
        }
      });
      return {count: liste.length, bytes, orphanCount, orphanBytes};
    },
    async yetimTemizle(aktifIdler){
      const aktif = new Set((aktifIdler || []).map(String));
      const liste = await matHepsiniOku();
      const silinecek = liste.filter(r => r && !aktif.has(String(r.id))).map(r => String(r.id));
      const removed = await matSilToplu(silinecek);
      return {removed, depo: await this.depoBilgisi(aktifIdler)};
    },
    async kalici(){
      return navigator.storage && navigator.storage.persisted
        ? await navigator.storage.persisted() : null;
    },
    async kaliciIste(){
      return navigator.storage && navigator.storage.persist
        ? await navigator.storage.persist() : null;
    },
  };

  /* ★★ Faz 251 — SAYFAYI HEMEN AÇ. Motor arkada iniyor; bu arada okumak,
     gezmek, bölüm seçmek serbest. Yazan istekler motoru bekliyor. */
  let hemen = await hemenDurum(surum, vardi, kayitliDurum);
  if(hemen){
    await domHazir();
    /* Çizilemeyen bir kayıt her açılışta aynı yerde takılmasın: at, motoru bekle. */
    try{ window.__ITUCAP_APPLY__(hemen.durum); }
    catch(e){ console.error(e); hemen = null; await idbSil(DURUM_ANAHTARI).catch(() => {}); }
  }
  if(hemen){
    ekraniAc();
    cipAc(!vardi);
    console.log(`[itucap] ekran ${((performance.now() - t0) / 1000).toFixed(1)}s`,
                vardi ? "(son durum)" : "(ilk durum)");
  }else{
    if(kap) kap.classList.remove("hemen");
    try{ sonEkranGoster(); }catch(e){ /* ilk kare olmazsa yükleme sürüyor */ }
    hizliCebimGoster();
  }

  const {motor, dosyalar} = await hazirSozu;
  /* İlk kurulumu / göçü de sakla. Bu arada bu sekmede ya da başkasında bir
     şey yazıldıysa `dosyalar` ondan ESKİ: üstüne yazma (Faz 266). */
  await yazKilidi(async () => {
    await esitle(motor);
    if(NESIL.n === ilkNesil.n) await kullaniciKaydet(dosyalar);
  });
  if(!hemen || !hemen.kesin){
    const no = DURUM_NO;
    const {ham, ms} = await motor.durum();
    IZ.sureler.durum = ms;                                           // Faz 185
    /* Bu arada kullanıcının kendi isteği tam durum getirdiyse o daha yeni:
       ne ekrana ne kayda dokun. */
    if(DURUM_NO === no){
      const durum = JSON.parse(ham);
      durumSakla(surum, ham, [], durum.liveSeats);
      EKRAN_NESLI = NESIL.d;
      await kullaniciKaydet(null);
      if(hemen) arkadanUygula(durum, hemen.durum);
      else{
        await domHazir();
        izlemeyiBitir();
        ciz();                                   // son kare: %100, ancak şimdi
        window.__ITUCAP_APPLY__(durum);
        ekraniAc();
      }
    }
  }
  if(!IZ.bitti) izlemeyiBitir();
  cipKapat();
  sekmeyeBak();                                  // açılırken başka sekme yazdıysa (Faz 266)
  /* İlk ziyaret: bölüm birazdan kaydedilecek. Python'un ilk hesabı soğukken
     ~1,5 kat yavaş; kullanıcı listeden seçerken motor boş durumla ısınsın.
     İstek geldiyse gerek yok, arkada değilse ekranı dondurur. */
  if(hemen && !vardi && motor.arkada)
    setTimeout(() => { if(!ISTEK_SAYISI) motor.durum().catch(() => {}); }, 800);
  cevrimdisiKatmanKur();                  // Faz 60 — ancak her şey açıldıktan sonra
  if(IZ.asama) IZ.sureler[IZ.asama] = Math.round(performance.now() - IZ.asamaBas);
  // ★ Faz 185 — aşama süreleri de yazılıyor: telefonda yavaşlığı ölçen
  // araç (ve geliştirici konsolu) hangi aşamanın uzun sürdüğünü görüyor.
  console.log(`[itucap] hazır ${((performance.now()-t0)/1000).toFixed(1)}s`,
              vardi ? "(kayıtlı veri geri yüklendi)" : "(ilk ziyaret)",
              JSON.stringify(IZ.sureler));
}

/* Yükleme ekranını kaldır: sayfa artık kullanıcının. */
function ekraniAc(){
  EKRAN_ACIK = true;
  const yuk = el("yukleniyor");
  if(yuk) yuk.remove();
}

calistir().catch(err => {
  console.error(err);
  hataGoster(err);
});
