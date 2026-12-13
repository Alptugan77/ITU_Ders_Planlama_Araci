/* itucap — statik site çalıştırıcısı.
 *
 * Motoru (Python) tarayıcıda Pyodide ile çalıştırır. Arayüzün kendisi
 * `ui.py`'deki şablon; burada yalnız ONU BESLEYEN katman var:
 *
 *   1. Pyodide'i yükle
 *   2. Motor dosyalarını ve katalogu sanal dosya sistemine yaz
 *   3. Kullanıcının verisini IndexedDB'den geri yükle
 *   4. `server.State` kur, ilk durumu arayüze ver
 *   5. Arayüzün `api()` çağrılarını ağa değil, Python'a yönlendir
 *   6. Her yazmadan sonra kullanıcı verisini IndexedDB'ye geri kaydet
 *
 * ★ GİZLİLİK — bu dosyanın en önemli özelliği ne YAPMADIĞI:
 *   kullanıcı verisi tarayıcı dışına ASLA gönderilmez. `fetch` yalnız
 *   statik site dosyalarını (motor, katalog) ve isteğe bağlı herkese açık
 *   canlı kontenjan dosyasını (`raw.githubusercontent.com/itu-helper/data`)
 *   okumak için kullanılır; kişisel veri içeren hiçbir istek atılmaz.
 */
"use strict";

/* ★★ Pyodide sürümü BURADA SABİT DEĞİL — `manifest.json`dan geliyor.
   Sürüm `tools/site_kur.py`de tek yerde duruyor.

   Sebep: 22.08.2026'da site `ModuleNotFoundError: sqlite3` ile açılmadı.
   Yerelde `pyodide@latest` ile test edilmişti, burada ise 0.28.3 yazıyordu.
   O sürümde sqlite3 stdlib'de yok — motor `import sqlite3` ile ayakta.
   Test edilen sürüm ile yayınlanan sürüm aynı olmalı; sabit iki yerde
   durdukça bir gün yine ayrışırdı. */
const cdnUrl = (v) => `https://cdn.jsdelivr.net/pyodide/v${v}/full/`;
const DB_ADI = "itucap", DEPO = "kullanici";
// Kullanıcıya ait, kalıcı olması gereken dosyalar. Katalog burada YOK:
// o herkese açık ve her açılışta yeniden indiriliyor.
const KULLANICI_DOSYALARI = [
  "/app/data/user.sqlite3",
  "/app/config/settings.toml",
  "/app/config/denklikler.toml",
];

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
     · %90'ı İNEN BAYT — `fetch` sarmalayıcısı akan her parçayı sayıyor,
       beklenen boyları `manifest.json` biliyor (site_kur yazıyor),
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
const PYODIDE_ADLARI = ["pyodide.js", "pyodide.asm.mjs", "pyodide.asm.wasm",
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

/* İsteğin yolu hangi beklenen dosya? Pyodide CDN'den gelirse yolu farklı
   (`/pyodide/v…/full/…`), o yüzden eşleme yolun SONUNA göre. */
function baytAnahtari(url){
  let yol;
  try{ yol = new URL(url, location.href).pathname; }catch(e){ return null; }
  for(const k of Object.keys(IZ.beklenen))
    if(yol === "/" + k || yol.endsWith("/" + k)) return k;
  return null;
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

/* `fetch` sarmalayıcısı: yanıt gövdesini SAYAN bir akışa çeviriyor.
   ⚠️ Başlıklar AYNEN korunuyor — `WebAssembly.instantiateStreaming`
   `application/wasm` türünü şart koşuyor; kaybolsaydı Pyodide dosyayı
   İKİNCİ KEZ indirirdi. Yükleme bitince asıl `fetch` geri konuyor. */
const _asilFetch = window.fetch.bind(window);
window.fetch = async function(girdi, secenek){
  const res = await _asilFetch(girdi, secenek);
  /* ⚠️ Pyodide `fetch`e DİZGE değil `URL` NESNESİ veriyor. İlk sürüm
     yalnız dizge ve `Request.url` okuyordu: ölçüldü, 17,3 MB'ın yalnız
     5,2'si sayıldı, `.wasm` (9,6 MB) hiç sayılmadı ve indirme sürerken
     yanlış "takıldı" uyarısı çıktı. `String(URL)` tam adresi veriyor. */
  const url = girdi && typeof girdi === "object" && typeof girdi.url === "string"
    ? girdi.url : String(girdi || "");
  const anahtar = IZ.bitti ? null : baytAnahtari(url);
  if(!anahtar || !res.body || !res.ok ||
     (secenek && (secenek.method || "").toUpperCase() === "HEAD")) return res;
  const okuyucu = res.body.getReader();
  const akis = new ReadableStream({
    async pull(denetim){
      try{
        const {done, value} = await okuyucu.read();
        if(done){ denetim.close(); return; }
        baytEkle(anahtar, value.byteLength);
        denetim.enqueue(value);
      }catch(e){ denetim.error(e); }
    },
    cancel(neden){ return okuyucu.cancel(neden); },
  });
  return new Response(akis, {status: res.status, statusText: res.statusText,
                             headers: res.headers});
};
/* `<script>` ile gelenler (`pyodide.js`, `pyodide.asm.mjs`) akıtılamıyor;
   bitince sayılıyor. */
try{
  new PerformanceObserver(liste => {
    for(const g of liste.getEntries()){
      if(g.initiatorType === "fetch") continue;          // akıştan sayıldı
      const k = baytAnahtari(g.name);
      if(k && !(IZ.alinan[k] >= IZ.beklenen[k])) baytEkle(k, IZ.beklenen[k]);
    }
  }).observe({type: "resource", buffered: true});
}catch(e){ /* eski tarayıcı: adım kipi yine çalışır */ }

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
  window.fetch = _asilFetch;              // sarmalayıcı yalnız yükleme için
}

/* Hata: donmuş bir ekran değil, ne olduğu + tek tıkla yeniden deneme. */
function hataGoster(err){
  izlemeyiBitir();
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
  return new Promise((ok) => {
    const r = db.transaction(DEPO, "readonly").objectStore(DEPO).get(anahtar);
    r.onsuccess = () => ok(r.result || null);
    r.onerror = () => ok(null);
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

async function idbSil(anahtar){
  const db = await idb();
  return new Promise((ok, hata) => {
    const t = db.transaction(DEPO, "readwrite");
    t.objectStore(DEPO).delete(anahtar);
    t.oncomplete = () => ok();
    t.onerror = () => hata(t.error);
  });
}

/* --------------------------------------------------------------- yükleme */
async function dosyaYaz(py, hedef, yol, ikili = false){
  const res = await fetch(yol);
  if(!res.ok) throw new Error(`${yol} alınamadı (${res.status})`);
  py.FS.writeFile(hedef, ikili
    ? new Uint8Array(await res.arrayBuffer())
    : await res.text());
}

/* ★ Faz 185 — katalog Pyodide'yle AYNI ANDA iniyor (`calistir` başta
   çağırıyor). Eskiden Pyodide (~13 MB) bitince başlıyordu: telefonda 4 MB
   katalog yolun sonuna birkaç saniye ekliyordu. Hata burada yutulmuyor;
   `katalogYukle` beklediğinde ortaya çıkıyor. */
function katalogIndir(manifest){
  const soz = katalogBaytlari(manifest);
  soz.catch(() => {});            // erken "işlenmemiş ret" uyarısı olmasın
  return soz;
}
async function katalogYukle(py, soz){
  py.FS.writeFile("/app/data/reference.sqlite3", await soz);
}
async function katalogBaytlari(manifest){
  const res = await fetch("./" + manifest.catalog.file);
  /* Faz 60 — katalog cihazdaki kopyadan geldiyse (sw.js işaretliyor) sayfa
     bunu SÖYLEYECEK: eski kontenjanı canlıymış gibi göstermemek için. */
  if(res.headers.get("X-Itucap-Onbellek")) window.__ITUCAP_ONBELLEK__ = true;
  if(!res.ok) throw new Error("katalog alınamadı");
  let buf;
  if(typeof DecompressionStream === "function"){
    buf = await new Response(
      res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }else{
    // Eski tarayıcı: sunucu Content-Encoding ile açmış olabilir.
    buf = await res.arrayBuffer();
  }
  return new Uint8Array(buf);
}

/* Kullanıcının kaydedilmiş verisini sanal diske geri koyar.
   Yoksa sessizce geçer — ilk ziyaret. */
async function kullaniciGeriYukle(py){
  let bulundu = false;
  for(const yol of KULLANICI_DOSYALARI){
    const veri = await idbOku(yol);
    if(veri == null) continue;
    py.FS.writeFile(yol, typeof veri === "string" ? veri : new Uint8Array(veri));
    bulundu = true;
  }
  return bulundu;
}

/* Yazma sonrası: değişen kullanıcı dosyalarını geri kaydet.
   ★ Katalog KAYDEDİLMİYOR — 8.7 MB'ı her seferinde IndexedDB'ye yazmak
   hem yavaş hem gereksiz; o zaten herkese açık ve yeniden indirilebilir. */
async function kullaniciKaydet(py){
  for(const yol of KULLANICI_DOSYALARI){
    let veri;
    try{ veri = py.FS.readFile(yol); }
    catch(e){ continue; }                       // dosya henüz yok
    const metin = yol.endsWith(".toml");
    await idbYaz(yol, metin ? new TextDecoder().decode(veri) : veri);
  }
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
function cevrimdisiKatmanKur(){
  if(!("serviceWorker" in navigator) || !window.isSecureContext) return;
  const oncekiKontrol = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("./sw.js").then((reg) => {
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
async function calistir(){
  yukleyiciyiCevir();
  try{ sonEkranGoster(); }catch(e){ /* ilk kare olmazsa yükleme sürüyor */ }
  hizliCebimGoster();
  const t0 = performance.now();
  const manifest = await (await _asilFetch("./manifest.json")).json();
  izlemeyiBaslat(manifest);
  const katalogSozu = katalogIndir(manifest);       // Faz 185 — paralel

  asama("python");
  const surum = (manifest.pyodide && manifest.pyodide.version) || "";
  // Pakete alınmış kopya asıl yol: CDN'e istek atmıyoruz (gizlilik) ve
  // CDN engellense de site çalışıyor. CDN yalnız son çare.
  let indexURL = "./pyodide/";
  try{
    if(!(await _asilFetch("./pyodide/pyodide.js", {method: "HEAD"})).ok)
      indexURL = cdnUrl(surum);
  }catch(e){ indexURL = cdnUrl(surum); }
  await new Promise((ok, hata) => {
    const s = document.createElement("script");
    s.src = indexURL + "pyodide.js";
    s.onload = ok;
    s.onerror = () => hata(new Error("Pyodide yüklenemedi: " + s.src));
    document.head.appendChild(s);
  });
  const py = await loadPyodide({ indexURL });

  /* Motorun her modülü `import sqlite3` ile ayakta. Bazı Pyodide
     sürümlerinde sqlite3 stdlib'den ayrılmış ve ayrı yükleniyor; bazılarında
     vendor edilmiş. İkisini de karşılayalım — ve olmuyorsa anlaşılır bir
     hata verelim, ham bir ModuleNotFoundError değil. */
  try{
    py.runPython("import sqlite3");
  }catch(e){
    durumYaz(DIL_EN ? "Loading database support…" : "Veritabanı desteği yükleniyor…");
    try{
      await py.loadPackage("sqlite3");
      py.runPython("import sqlite3");
    }catch(e2){
      throw new Error(
        `Bu Pyodide sürümünde (${surum || "?"}) sqlite3 yok ve yüklenemedi. ` +
        `Site sqlite3 içeren bir sürümle kurulmalı ` +
        `(tools/site_kur.py → PYODIDE_VERSION).`);
    }
  }

  asama("motor");
  py.FS.mkdirTree("/app/itucap");
  py.FS.mkdirTree("/app/config");
  py.FS.mkdirTree("/app/data");
  await Promise.all([
    ...manifest.engine.map(f => dosyaYaz(py, `/app/itucap/${f}.py`, `./itucap/${f}.py`)),
    ...manifest.schema.map(f => dosyaYaz(py, `/app/itucap/${f}`, `./itucap/${f}`)),
    ...manifest.config.map(f => dosyaYaz(py, `/app/config/${f}`, `./config/${f}`)),
  ]);

  asama("katalog");
  durumYaz(DIL_EN
    ? `Downloading course catalog (${mb(manifest.catalog.bytes)} MB)…`
    : `Ders kataloğu indiriliyor (${mb(manifest.catalog.bytes)} MB)…`);
  await katalogYukle(py, katalogSozu);

  asama("veri");
  const vardi = await kullaniciGeriYukle(py);

  asama("hesap");
  await py.runPythonAsync(`
import sys, pathlib
sys.path.insert(0, "/app")
from itucap import config
# Sanal dosya sistemine yerleş — paket kökü burada /app.
config.ROOT     = pathlib.Path("/app")
config.DATA_DIR = config.ROOT / "data"
config.ARCHIVE_DIR = config.DATA_DIR / "raw_archive"
config.REF_DB   = config.DATA_DIR / "reference.sqlite3"
config.USER_DB  = config.DATA_DIR / "user.sqlite3"

from itucap import policy as POL, declared, server as SRV
POL.DEFAULT_PATH      = config.ROOT / "config" / "kurallar.toml"
declared.CATALOG_PATH = config.ROOT / "config" / "katalog-duzeltmeleri.toml"
declared.DEFAULT_PATH = config.ROOT / "config" / "denklikler.toml"

if not (config.ROOT / "config" / "settings.toml").exists():
    (config.ROOT / "config" / "settings.toml").write_text(
        '[student]\\nanadal_program = ""\\nsecond_kind = "yok"\\n', encoding="utf-8")

_state = SRV.State(label="ben", n_schedules=3)
# Faz 185 — yol haritasının "bu dönem alırsan" / yaz okulu hesabı görünüm
# açılınca (/api/yoletki); her açılışta ve değişiklikte 18 kurulum yapılmıyor.
_state.yol_etkisi_ertele = True

def _durum():
    import json
    return json.dumps(_state.snapshot(), ensure_ascii=False)

def _salt_okunur():
    import json
    return json.dumps(sorted(SRV.READ_ONLY_PATHS))

def _yedek_ozet(db_yolu, ayar_metni):
    """Yedek dosyasının İÇİNİ doğrula ve özetle — uygulamadan önce (Faz 54)."""
    import json, sqlite3, tomllib
    out = {"ders": None, "anadal": None, "hata": ""}
    try:
        c = sqlite3.connect(db_yolu)
        out["ders"] = c.execute("SELECT COUNT(*) FROM earned_course").fetchone()[0]
        c.close()
    except Exception as exc:
        out["hata"] = f"veritabanı okunamadı ({exc})"
    if ayar_metni:
        try:
            out["anadal"] = tomllib.loads(ayar_metni).get("student", {}).get("anadal_program") or ""
        except Exception as exc:
            out["hata"] = (out["hata"] + " · " if out["hata"] else "") + f"ayar dosyası okunamadı ({exc})"
    return json.dumps(out, ensure_ascii=False)

def _cagir(path, govde):
    """Arayüzün api() çağrısı — HTTP yok, doğrudan State.dispatch.
    Sunucudakiyle AYNI yönlendirme; iki sürüm ayrışamaz."""
    import json
    try:
        r = _state.dispatch(path, json.loads(govde or "{}"))
    except ValueError as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)
    except Exception as exc:
        return json.dumps({"error": f"beklenmedik hata: {exc}"}, ensure_ascii=False)
    if r is None:
        return json.dumps({"error": "böyle bir uç yok: " + path})
    return json.dumps(r, ensure_ascii=False)
`);

  // Arayüzün api() çağrılarını Python'a yönlendir.
  // Salt-okunur uçlarda (arama, önizleme, yol haritası) IndexedDB'ye yazmaya gerek yok.
  const cagir = py.globals.get("_cagir");
  let saltOkunur = new Set();
  try{
    const so = py.globals.get("_salt_okunur");
    if(so) saltOkunur = new Set(JSON.parse(so()));
  }catch(e){ /* sahte Pyodide testi */ }
  window.__ITUCAP_API__ = async (path, payload) => {
    // Eşzamanlı Python hesaplaması başlamadan tarayıcıya bir kare boyama fırsatı ver.
    await new Promise(ok => setTimeout(ok, 0));
    const ham = cagir(path, JSON.stringify(payload || {}));
    const cevap = JSON.parse(ham);
    if(cevap.error) throw new Error(cevap.error);
    if(!saltOkunur.has(path)) await kullaniciKaydet(py);
    return cevap;
  };

  /* ★★ FAZ 54 — YEDEK. Sitede transkriptin, bölümün ve kilitlerin YALNIZ bu
     tarayıcının deposunda (IndexedDB). Tarayıcı verisi silinince, başka
     cihaza geçince ya da Safari 7 gün ziyaret edilmeyen sitenin deposunu
     temizleyince HEPSİ gidiyordu ve geri almanın yolu yoktu. Yedek bir JSON
     dosyası: indirmek ve yüklemek tamamen tarayıcıda, hiçbir yere gitmiyor.
     ⚠️ Yüklemede YALNIZ bilinen üç dosya yazılıyor (yol listeden), SQLite
     başlığı ve TOML Python'da doğrulanıyor — uygulanmadan önce özet
     gösteriliyor. */
  const yedekOzet = py.globals.get("_yedek_ozet");
  /* ★ Faz 172 — Tam yedek: IndexedDB dosyalarıyla birlikte tarayıcıda tutulan
     devam, takvim, dönem içi puan, not senaryosu ve görünüm tercihleri. */
  const YEDEK_YEREL_ANAHTARLAR = [
    "devam", "kisiselTarihler", "donemPuan", "planNotlari",
    "kayitKontrol", "dersNotlari", "secmeliIstek", "mesgulTurleri",
    "notSenaryo", "notSenaryoTekrar", "dersRenk", "stajKayit", "haftalikCalisma",
    "calismaKartlar", "calismaSure",
    "tema", "dil", "izgaraYogunluk", "kayitDenetimKapali", "sade",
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
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `itucap-yedek-${yedek.tarih.slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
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
        const bYerel = Object.keys(yedek.yerel).filter(k => !YEDEK_YEREL_ANAHTARLAR.includes(k));
        if(bYerel.length) throw new Error("yedekte beklenmeyen alan var: " + bYerel.join(", "));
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
      py.FS.writeFile("/tmp/yedek-kontrol.sqlite3", bayt);
      const ayar = yedek.dosyalar["/app/config/settings.toml"];
      const ozet = JSON.parse(yedekOzet("/tmp/yedek-kontrol.sqlite3",
                                        (ayar && ayar.metin) || ""));
      if(ozet.hata) throw new Error(ozet.hata);
      return {yedek, ozet: {...ozet, ...yerelOzet(yedek.yerel),
                             materyalSayi, materyalBayt, tarih: yedek.tarih}};
    },
    /** Doğrulanmış yedeği depoya yaz ve sayfayı yeniden aç. */
    async uygula(yedek){
      /* ⚠️ Yedekte OLMAYAN dosya depodan SİLİNİYOR: yoksa yedeğin
         transkripti ile şimdiki denklik beyanları karışırdı. */
      for(const yol of KULLANICI_DOSYALARI){
        const d = yedek.dosyalar[yol];
        if(d) await idbYaz(yol, d.metin != null ? d.metin : b64ten(d.b64));
        else await idbSil(yol);
      }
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

  const durum = py.globals.get("_durum");
  const tDurum = performance.now();
  const data = JSON.parse(durum());
  IZ.sureler.durum = Math.round(performance.now() - tDurum);         // Faz 185
  await kullaniciKaydet(py);             // ilk kurulumu da sakla

  await domHazir();
  const son = listeOgesi(IZ.asama);
  if(son){
    son.dataset.durum = "bitti";
    const s = son.querySelector(".sure");
    if(s) s.textContent = sn(performance.now() - IZ.asamaBas);
  }
  izlemeyiBitir();
  ciz();                                  // son kare: %100, ancak şimdi
  window.__ITUCAP_APPLY__(data);
  const yuk = el("yukleniyor");
  if(yuk) yuk.remove();
  cevrimdisiKatmanKur();                  // Faz 60 — ancak her şey açıldıktan sonra
  if(IZ.asama) IZ.sureler[IZ.asama] = Math.round(performance.now() - IZ.asamaBas);
  // ★ Faz 185 — aşama süreleri de yazılıyor: telefonda yavaşlığı ölçen
  // araç (ve geliştirici konsolu) hangi aşamanın uzun sürdüğünü görüyor.
  console.log(`[itucap] hazır ${((performance.now()-t0)/1000).toFixed(1)}s`,
              vardi ? "(kayıtlı veri geri yüklendi)" : "(ilk ziyaret)",
              JSON.stringify(IZ.sureler));
}

calistir().catch(err => {
  console.error(err);
  hataGoster(err);
});
