/* ================= KURULUM: program · dönem · geçilen dersler =================
   Faz 8. Bu üç şey aracın en çok kullanılan işlemleri ama en zor işlemiydi —
   dosya düzenlemek gerekiyordu. Artık sayfadan yapılıyor.

   ★ `make ui` (statik dosya) ile açıldığında DATA.live yok: paneller salt
   okunur görünür ve nedenini yazar. Sunucusuz sahte bir "kaydet" düğmesi
   göstermek, kaydetmediğini gizlemek olurdu. */
let LIVE = !!DATA.live;
let SETUP = DATA.setup || null;

/* ★ Faz 250 — Sitede hesap artık arka planda (motor.js): ekran donmuyor, ama
   o yüzden "basıldı mı?" belirsiz kalırdı. Çeyrek saniyeyi aşan istekte
   sayfanın üstünde ince bir şerit kayıyor. Sayaç: üst üste binen isteklerde
   şerit sonuncusu bitince kalkıyor. */
let _apiSayi = 0, _apiZaman = 0;
function apiMesgul(n){
  _apiSayi = Math.max(0, _apiSayi + n);
  clearTimeout(_apiZaman);
  const kok = document.documentElement;
  if(_apiSayi) _apiZaman = window.setTimeout(() => kok.classList.add("hesapliyor"), 250);
  else kok.classList.remove("hesapliyor");
}
/** @param {{sessiz?: boolean}} [secenek] sessiz: kullanıcının başlatmadığı iş; şerit yok */
async function api(path, payload, secenek){
  if(secenek && secenek.sessiz) return apiGonder(path, payload);
  apiMesgul(1);
  try{ return await apiGonder(path, payload); }
  finally{ apiMesgul(-1); }
}
async function apiGonder(path, payload){
  /* ★ Taşıyıcıdan bağımsız uç çağrısı.
     `make app` → HTTP ile 127.0.0.1'e. Statik site → tarayıcıdaki Python
     (Pyodide) doğrudan `State.dispatch` çağırıyor, ağa hiç çıkılmıyor.
     İkisi de AYNI uç adlarını ve aynı cevabı kullanıyor; arayüz hangi
     taşıyıcıda olduğunu bilmek zorunda değil. */
  if(window.__ITUCAP_API__) return window.__ITUCAP_API__(path, payload);
  let res;
  try{
    res = await fetch(path, {
      method: "POST", headers: {"Content-Type": "application/json",
                                "X-Itucap-Token": DATA.token || ""},
      body: JSON.stringify(payload)});
  }catch(err){
    // ★ En sık karşılaşılacak hata: kullanıcı terminalde Ctrl+C yapmış.
    // "Failed to fetch" demek yerine ne olduğunu söyle.
    throw new Error("sunucuya ulaşılamadı; `make app` komutunun çalıştığını kontrol ediniz");
  }
  const body = await res.json().catch(() => ({error: "cevap okunamadı"}));
  if(!res.ok) throw new Error(body.error || ("hata " + res.status));
  return body;
}

/* ★★ FAZ 51 — HATA GÖRME ENGELLİ KULLANICIYA DA ULAŞSIN.
   Ölçüldü: bir uç 500 dönünce hata GÖRÜNÜYOR — ama yalnız düğmenin
   ETİKETİ olarak ("hata: deneme"). Sekiz çağrı yerinin hepsi böyle. İki
   sorun: (a) hiçbiri canlı bölgeye düşmüyor, yani ekran okuyucu hiçbir şey
   söylemiyor; (b) düğmenin erişilebilir ADI hatayla değişiyor — geri
   dönen kullanıcı "hata: …" adlı bir düğme buluyor, ne yaptığını bilmiyor.
   ⚠️ Görsel biçim DEĞİŞTİRİLMEDİ: hatayı eylemin durduğu yerde göstermek
   doğru ve yerleşik. Eklenen tek şey, aynı cümlenin canlı bölgeye de
   düşmesi ve düğmenin asıl adının `aria-label`da korunması. */
function hataBildir(btn, err){
  const mesaj = (err && err.message) || String(err || "hata");
  if(btn){
    if(!btn.dataset.asilAd) btn.dataset.asilAd = (btn.textContent || "").trim();
    btn.disabled = false;
    btn.textContent = "hata: " + mesaj;
    btn.title = mesaj;
    /* Erişilebilir ad eski eylemi söylemeye devam ediyor. */
    if(btn.dataset.asilAd)
      btn.setAttribute("aria-label", btn.dataset.asilAd + " — hata: " + mesaj);
  }
  say2("hata: " + mesaj);
  return mesaj;
}

/** Sunucudan gelen yeni durumu uygula — sayfa yenilenmeden.

    ★★ FAZ 53 — `boot()` İLK AÇILIŞ İÇİN yazılmıştı ve her durum
    değişikliğinde baştan koşuyordu: kip 0'a dönüyor, KAYDEDİLEN PROGRAM
    yeniden yükleniyor, paylaşılan bağlantı (#crn=…) yeniden uygulanıyordu.
    Ölçüldü (gerçek veri): tam kipte (tüm adaylar) bir dersi kilitleyen kullanıcı
    "5. dönem + alttan"a atılıyor, ızgarada kilitli öneri değil kaydettiği
    eski program duruyor ve şerit "bu kipte bağlamıyor · ekranda CRN 10123"
    diyordu — kilit çalışıyordu ama ekran bozuk gösteriyordu.

    Artık kip KORUNUYOR (anahtarıyla). Öneriyi değiştiren işlerden sonra
    (kilit, meşgul saat, tavan, ayar) o kipin 1. önerisi gösteriliyor;
    öneriyi değiştirmeyen işlerde (`koru`: izleme, kaydetme) ızgara ve sekme
    olduğu gibi kalıyor. Kaydedilen programı açılışta yüklemek ve bağlantıyı
    uygulamak yalnız İLK açılışın işi. */
/* Faz 75 — sunucudan her yeni durum bir sürüm; istek üzerine hesaplanan
   önbellekler (kalma riski) buna bağlı: transkript değişince eski sonuç
   geçersiz. `var` — kanca bu dosya yürürken de çağırabilir. */
var DURUM_SURUMU = 0;
function applyState(next, secenek){
  DURUM_SURUMU++;
  const onceki = {kip: (MODES[mode] || {}).key, active, sel: sel.slice(),
                  koru: !!(secenek && secenek.koru),
                  varsayilan: !!(secenek && secenek.varsayilanKip)};
  /* ★ Faz 164 — transkript yazan uç `notFarki` döndürüyor. Mezuniyet
     tahmininin değişimi için ESKİ yol haritası şimdi okunmalı: birazdan
     yenisiyle değişiyor. `notFarki` DATA'da kalmıyor; sonraki durumlar onu
     taşımadığı için eski fark sonsuza kadar görünürdü. */
  if(next && "notFarki" in next){
    NOT_FARKI = next.notFarki ? {...next.notFarki, eskiBitis: bitisOzeti(DATA.roadmap)} : null;
    next = {...next}; delete next.notFarki;
  }
  /* Faz 266 — durum başka sekmeden geldi: ızgara kaydedilen programı ya da
     dokunulmamış ilk öneriyi gösteriyorsa yeni kaydedilene geçsin; kullanıcının
     kaydetmediği değişiklik varsa ona dokunma. */
  const eskiKayit = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const kaydiIzle = !!(secenek && secenek.baskaSekme && _acildi)
    && (eskiKayit.length ? programAnahtari(sel) === programAnahtari(eskiKayit) : active === 0 && !edited());
  Object.assign(DATA, next);
  LIVE = !!DATA.live;
  SETUP = DATA.setup || null;
  MODES.length = 0;
  MODES.push(...((DATA.modes && DATA.modes.length) ? DATA.modes
    : [{key:"all", label:"__AD_KISA__", note:"",
        candidates: DATA.candidates, schedules: DATA.schedules}]));
  /* ⚠️⚠️ FAZ 54 — Sitede İLK durum da buradan geliyor: kabuk boş veriyle
     çiziliyor, `boot()` hiç koşmuyor, sitenin kancası doğrudan bu işlev.
     Faz 53 bunu "durum değişikliği" sandı: boş kabuğun tek kipi ("all")
     korunuyor, kaydedilen program YÜKLENMİYOR ve paylaşılan bağlantı
     (#crn=…) HİÇ UYGULANMIYORDU. İlk kez koşan boot, ilk açılıştır. */
  finalleriIsle();          // Faz 245 — yeni durum katalogdan geldi; günlük dosya üstüne
  boot(_acildi ? onceki : undefined);
  if(kaydiIzle) startFromSaved();
  if(secenek && secenek.baskaSekme) say2("Başka sekmedeki değişiklik alındı");
}
/** `boot()` en az bir kez tamamlandı mı (Faz 54 — bkz. applyState). */
let _acildi = false;

function setupBar(){
  const s = SETUP;
  const who = s
    ? `<b>${esc(s.anadalProgram)}</b> anadal`
      + ((SECONDS().length || SECONDS_YOK().length)
         ? ikinciYazi() : " · ikinci program yok")
      + ` · <b>${DATA.donem || "?"}. dönem</b> (${esc(DATA.donemSource)})`
      + ` · <b>${s.transcript.length}</b> ders girilmiş`
    : `<b>${esc(DATA.anadal)}</b>` + ikinciYazi()
      + ` · <b>${DATA.donem || "?"}. dönem</b>`;
  /* ★ "Ders ara" YANLIŞ addı (24.08.2026): düğme GEÇİLEN dersleri düzenleme
     penceresini açıyor. İlk giren kişi "alacağım dersi arayacağım" diye
     tıklayıp transkript ekranına düşüyordu. Aday tablosundaki süzgeç
     gerçek "ders ara" işini görüyor; bu düğmenin adı ne yaptığını söylüyor. */
  $("#setupbar").innerHTML = `<div class="who">${who}</div>
    ${LIVE ? `
      <button class="ghost" data-setup="program">Program</button>
      <button class="ghost" data-setup="donem">Dönem</button>
      <button class="ghost primary" data-setup="plan">Plandan işaretle</button>
      <button class="ghost" data-setup="dersler">Başarılan dersler</button>
      <button class="ghost" data-setup="tercih">Tercihler${
        tercihSayisi() ? ` <span class="chip">${tercihSayisi()}</span>` : ""}</button>`
    : `<span class="ro">Düzenlemek için <span class="mono">make app</span></span>
       <button class="ghost" disabled>Program</button>
       <button class="ghost" disabled>Dönem</button>
       <button class="ghost" disabled>Plandan işaretle</button>
       <button class="ghost" disabled>Başarılan dersler</button>
       <button class="ghost" disabled>Tercihler</button>`}
    ${veriKutusu()}${yerelVeriKutusu()}`;
  $("#setupbar").querySelectorAll("[data-setup]").forEach(b =>
    b.addEventListener("click", () => ({program: programDialog, donem: termDialog,
                                        plan: checklistDialog, tercih: tercihDialog,
                                        dersler: courseDialogSetup})[b.dataset.setup]()));
  wireVeriKutusu();
  wireYerelVeriKutusu();
}

/* ★ Faz 172 — Tarayıcıda tutulan verilerin ortak anahtar listesi.
   Sitede tam yedeğe (IndexedDB + localStorage) girer; yerelde ayrı
   tarayıcı verisi yedeğiyle cihazlar arası aktarılır. */
const YEDEK_YEREL_ANAHTARLAR = [
  "devam", "kisiselTarihler", "donemPuan", "planNotlari",
  "kayitKontrol", "dersNotlari", "secmeliIstek", "mesgulTurleri",
  "notSenaryo", "notSenaryoTekrar", "dersRenk", "stajKayit", "haftalikCalisma",
  "calismaKartlar", "calismaSure",
  "intibak", "yatayTahmin", "yazPlan", "ringDurak", "bosDerslik",
  "tema", "tasarim", "dil", "izgaraYogunluk", "kayitDenetimKapali", "sade", "kademeDizi", "kayitEksik",
];
function yerelVeriOzet(yerel){
  const o = {devamSayi: 0, takvimSayi: 0, puanSayi: 0, senaryoSayi: 0};
  if(!yerel || typeof yerel !== "object" || Array.isArray(yerel)) return o;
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
}
function yerelOzetParcalari(O){
  const p = [];
  if(Number(O.devamSayi) > 0) p.push(`<b>${Number(O.devamSayi)}</b> devam kaydı`);
  if(Number(O.takvimSayi) > 0) p.push(`<b>${Number(O.takvimSayi)}</b> takvim öğesi`);
  if(Number(O.puanSayi) > 0) p.push(`<b>${Number(O.puanSayi)}</b> puan tablosu`);
  return p.length ? " · " + p.join(" · ") : "";
}
function yerelVeriTopla(){
  const out = {};
  YEDEK_YEREL_ANAHTARLAR.forEach(k => {
    const v = localStorage_get(k);
    if(v != null) out[k] = v;
  });
  return out;
}
function yerelVeriIndir(){
  const yerel = yerelVeriTopla();
  const yedek = {tur: "itucap-tarayici-yedek", surum: 1,
                 tarih: new Date().toISOString(), yerel};
  const blob = new Blob([JSON.stringify(yedek)], {type: "application/json"});
  void dosyaKaydet(blob, `itucap-tarayici-yedek-${yedek.tarih.slice(0, 10)}.json`);
  return Object.keys(yerel).length;
}
function yerelVeriOku(metin){
  let yedek;
  try{ yedek = JSON.parse(metin); }
  catch(e){ throw new Error("JSON dosyası okunamadı"); }
  if(!yedek || !yedek.yerel || typeof yedek.yerel !== "object" || Array.isArray(yedek.yerel))
    throw new Error("geçerli bir tarayıcı verisi yedeği değil");
  if(yedek.tur !== "itucap-tarayici-yedek" && yedek.tur !== "itucap-yedek")
    throw new Error("bu dosya uyumlu bir yedek değil");
  /* Bilinmeyen alan (daha yeni bir sürümün yedeği) yüklemeyi durdurmuyor:
     yazarken yalnız listedekiler alınıyor (Faz 267). */
  for(const k of Object.keys(yedek.yerel)){
    if(typeof yedek.yerel[k] !== "string") throw new Error("yedekteki tarayıcı verisi bozuk");
  }
  return {yedek, ozet: {...yerelVeriOzet(yedek.yerel), tarih: yedek.tarih || ""}};
}
/** Tarayıcı kayıtlarının YERİNE `yerel`dekileri koyar (olmayan siliniyor).
    Döner: `/api/kv`ye gidecek nesne. */
function yerelVeriYaz(yerel){
  const yazilacak = {};
  YEDEK_YEREL_ANAHTARLAR.forEach(k => {
    const v = yerel && typeof yerel[k] === "string" ? yerel[k] : null;
    try{
      if(v === null) localStorage.removeItem("itucap." + k);
      else localStorage.setItem("itucap." + k, v);
    }catch(e){ /* gizli sekme */ }
    YEREL_IZ[k] = v;
    yazilacak[k] = v;
  });
  return yazilacak;
}
async function yerelVeriUygula(yedek){
  const yazilacak = yerelVeriYaz(yedek.yerel);
  if(LIVE){
    try{ await api("/api/kv", {items: yazilacak}); }catch(e){ /* sessiz */ }
  }
  location.reload();
}
/** Çalışma notlarına bağlı dosyaların kimlikleri (`yerel` verilirse o kayıttan). */
function calismaAktifDosyaIdleri(yerel){
  try{
    const meta = JSON.parse((yerel ? yerel.haftalikCalisma : localStorage_get("haftalikCalisma")) || "{}");
    /** @type {string[]} */
    const idler = [];
    Object.values(meta || {}).forEach(haftalar => {
      if(!haftalar || typeof haftalar !== "object") return;
      Object.values(haftalar).forEach(w => {
        if(!w || !Array.isArray(w.dosyalar)) return;
        w.dosyalar.forEach(d => { if(d && d.id) idler.push(String(d.id)); });
      });
    });
    return idler;
  }catch(e){ return []; }
}
function _depoBoyutYaz(b){
  const n = Math.max(0, Number(b) || 0);
  if(n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  if(n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}
function yerelVeriKutusu(){
  if(siteMi()) return "";
  return `<div class="verikutusu" id="yerelVeriKutusu">
    <b>Cihazlar arası aktarım (devam, takvim ve puanlar).</b> Program ve transkript
    verileri bilgisayarınızda saklanır; devam takibi, vize/ödev takvimi, dönem içi
    puanlar ve görünüm tercihleri ise bu tarayıcıda tutulur. Tek dosyayla yedekleyip
    başka bir cihaza aktarabilirsiniz.
    <div class="veridugmeler">
      <button class="ghost" id="yerelYedekIndir" type="button">Tarayıcı yedeğini indir</button>
      <button class="ghost" id="yerelYedekSec" type="button">Yedekten yükle…</button>
      <button class="ghost" id="yerelSifreliBtn" type="button">Şifreli QR / bağlantı</button>
      <button class="ghost mini" id="yerelYetimTemizle" type="button" hidden>Yetim dosyaları temizle</button>
    </div>
    <div class="veriyedek" id="yerelDepoDurum"></div>
    <div class="veriyedek" id="yerelVeriDurum" role="status" aria-live="polite"></div>
  </div>`;
}
async function yerelDepoDurumYenile(){
  const depoEl = $("#yerelDepoDurum");
  const yetimBtn = /** @type {HTMLButtonElement | null} */ ($("#yerelYetimTemizle"));
  if(!LIVE || !depoEl) return;
  try{
    const d = await api("/api/materyal/depo", {activeIds: calismaAktifDosyaIdleri()});
    const top = Number(d && d.count) || 0;
    const by = Number(d && d.bytes) || 0;
    const lim = Number(d && d.limitBytes) || 0;
    const orp = Number(d && d.orphanCount) || 0;
    depoEl.textContent = top
      ? `Çalışma deposu: ${top} dosya (${_depoBoyutYaz(by)}${lim ? ` / ${_depoBoyutYaz(lim)}` : ""})${
          orp ? ` · ${orp} yetim dosya` : ""}`
      : "";
    if(yetimBtn) yetimBtn.hidden = !orp;
  }catch(e){}
}
function wireYerelVeriKutusu(){
  if(!$("#yerelVeriKutusu")) return;
  const durum = $("#yerelVeriDurum");
  const yetimBtn = /** @type {HTMLButtonElement | null} */ ($("#yerelYetimTemizle"));
  const yb = $("#yerelSifreliBtn");
  if(yb) yb.addEventListener("click", () => sifreliAktarimDialog());
  if(typeof GORUNUM !== "undefined" && GORUNUM === "setupbar") void yerelDepoDurumYenile();
  if(yetimBtn) yetimBtn.addEventListener("click", async () => {
    yetimBtn.disabled = true;
    try{
      const r = await api("/api/materyal/temizle", {activeIds: calismaAktifDosyaIdleri()});
      durum.textContent = `Yetim dosyalar temizlendi (${Number(r && r.removed) || 0} dosya silindi).`;
      await yerelDepoDurumYenile();
    }catch(e){ durum.textContent = e.message; }
    yetimBtn.disabled = false;
  });
  $("#yerelYedekIndir").addEventListener("click", () => {
    const n = yerelVeriIndir();
    durum.textContent = `Tarayıcı yedeği indirildi (${n} alan).`;
  });
  $("#yerelYedekSec").addEventListener("click", () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json,.json"; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const dosya = inp.files[0];
      inp.remove();
      if(!dosya) return;
      let sonuc;
      try{ sonuc = yerelVeriOku(await dosya.text()); }
      catch(e){
        durum.innerHTML = `<span style="color:var(--danger)">Yüklenmedi: ${esc(e.message)}.</span>`;
        return;
      }
      const O = sonuc.ozet;
      durum.innerHTML = `<b>Bu yedek, tarayıcıdaki devam, takvim ve puan kayıtlarının yerine geçecektir.</b>
        Yedek: ${esc((O.tarih || "").slice(0, 10))}${yerelOzetParcalari(O) || " · görünüm tercihleri"}.
        <div class="veridugmeler">
          <button class="ghost" type="button" data-yy="once">Önce mevcut verileri indir</button>
          <button class="ghost primary" type="button" data-yy="uygula">Yedeği yükle</button>
          <button class="ghost" type="button" data-yy="vazgec">Vazgeç</button></div>`;
      const b = (k) => durum.querySelector(`[data-yy="${k}"]`);
      b("once").addEventListener("click", () => yerelVeriIndir());
      b("vazgec").addEventListener("click", () => { durum.textContent = ""; });
      b("uygula").addEventListener("click", () => yerelVeriUygula(sonuc.yedek));
    });
    inp.click();
  });
}

/* ★★ FAZ 54 — SİTEDE VERİNİN YEDEĞİ. Transkript, bölüm, kilitler YALNIZ bu
   tarayıcının deposunda. Tarayıcı verisini silmek, başka cihaza geçmek ya
   da Safari'nin 7 gün girilmeyen sitenin deposunu temizlemesi hepsini
   götürüyordu ve geri almanın yolu yoktu. Yedek bir dosya; indirmek ve
   yüklemek tamamen tarayıcıda. Yerel uygulamada (`make app`) veri zaten
   `data/` altında ve yedekleniyor — orada bu kutu yok. */
function veriKutusu(){
  if(!siteMi() || !window.__ITUCAP_YEDEK__) return "";
  const n = SETUP ? SETUP.transcript.length : 0;
  return `<div class="verikutusu" id="veriKutusu">
    <b>Verileriniz yalnızca bu tarayıcıda saklanır.</b> Bölüm bilginiz,
    ${n ? `<b>${n}</b> dersiniz` : "dersleriniz"}, kilitleriniz, kaydedilen program,
    devam takibiniz, vize/ödev takviminiz ve dönem içi puanlarınız
    bu tarayıcının deposunda tutulur; hiçbir sunucuya gönderilmez. Tarayıcı verileri
    silindiğinde, başka bir cihaza geçildiğinde veya tarayıcı yer açmak için
    temizlik yaptığında bu veriler <b>kaybolur</b>.
    ${veriYeriNotu() ? `<p class="modenote veriyeri">${veriYeriNotu()}</p>` : ""}
    <label class="tickbox" style="margin-top:8px"><input type="checkbox" id="yedekMateryalDahil"> Çalışma dosyalarını (görsel/PDF) dahil et</label>
    <div class="veridugmeler">
      <button class="ghost" id="yedekIndir">Tam yedek indir</button>
      <button class="ghost" id="yedekSec">Yedekten yükle…</button>
      <button class="ghost" id="siteSifreliBtn" type="button">Şifreli QR / bağlantı</button>
      <button class="ghost mini" id="veriYetimTemizle" type="button" hidden>Yetim dosyaları temizle</button>
      <button class="ghost mini" id="veriSilBtn" type="button">Bu cihazdaki verileri sil…</button>
    </div>
    <div class="verikalici" id="veriKalici"></div>
    <div class="veriyedek" id="veriDepoBilgi"></div>
    <div class="veriyedek" id="veriYedek" role="status" aria-live="polite"></div>
  </div>`;
}

/** Yedek dosyasını seç → doğrula → NE OLACAĞINI söyle → onaylanırsa yükle.
    İki yerden çağrılıyor: Ayar'daki veri kutusu ve (yeni cihazda) ilk kart. */
function yedekDosyaSec(durum){
  const Y = window.__ITUCAP_YEDEK__;
  if(!Y || !durum) return;
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "application/json,.json"; inp.hidden = true;
  document.body.appendChild(inp);
  inp.addEventListener("change", async () => {
    const dosya = inp.files[0];
    inp.remove();
    if(!dosya) return;
    /* Sayfa hesaplayıcıdan önce açılıyor (Faz 251): özet onu bekleyebilir. */
    durum.textContent = "Yedek okunuyor… Hesaplayıcı henüz hazır değilse birkaç saniye sürebilir.";
    let sonuc;
    try{ sonuc = await Y.oku(dosya); }
    catch(e){
      durum.innerHTML = `<span style="color:var(--danger)">Yüklenmedi: ${esc(e.message)}.</span>`;
      return;
    }
    /* ⚠️ Uygulamadan ÖNCE ne olacağı söyleniyor: yedek şimdiki verinin
       YERİNE geçiyor. Önce şimdikini indirmek tek tık. */
    const O = sonuc.ozet, simdi = SETUP ? SETUP.transcript.length : 0;
    const say = (n, ad) => Number(n) > 0 ? `${Number(n)} ${ad}` : "";
    const ne = [O.anadal || "bölüm yok", `${Number(O.ders) || 0} ders`, say(O.devamSayi, "devam kaydı"), say(O.takvimSayi, "takvim öğesi"),
      say(O.puanSayi, "puan tablosu"), say(O.materyalSayi, "çalışma dosyası")].filter(Boolean);
    durum.innerHTML = `<b>Bu yedek, mevcut verilerin yerine geçecektir.</b>
      <ul class="syncliste">${ne.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="meta">Yedeğin tarihi: ${esc((O.tarih || "").slice(0, 10))}. Bu cihazda şu an: ${esc((SETUP && SETUP.anadalProgram) || "bölüm yok")}, ${simdi} ders.</p>
      <div class="veridugmeler">
        ${simdi || (SETUP && SETUP.anadalProgram)
          ? `<button class="ghost" data-yedek="once">Önce mevcut verileri indir</button>` : ""}
        <button class="ghost primary" data-yedek="uygula">Yedeği yükle</button>
        <button class="ghost" data-yedek="vazgec">Vazgeç</button></div>`;
    const b = (k) => durum.querySelector(`[data-yedek="${k}"]`);
    if(b("once")) b("once").addEventListener("click", () => Y.indir({materyalDahil: false}));
    b("vazgec").addEventListener("click", () => { durum.textContent = ""; });
    b("uygula").addEventListener("click", async () => {
      b("uygula").disabled = true; b("uygula").textContent = "yükleniyor…";
      try{ await Y.uygula(sonuc.yedek); }
      catch(e){ hataBildir(b("uygula"), e); }
    });
  });
  inp.click();
}

async function wireVeriKutusu(){
  const Y = window.__ITUCAP_YEDEK__;
  if(!$("#veriKutusu") || !Y) return;
  const durum = $("#veriYedek");
  $("#yedekIndir").addEventListener("click", async () => {
    try{
      const materyalDahil = !!($("#yedekMateryalDahil") && $("#yedekMateryalDahil").checked);
      const n = await Y.indir({materyalDahil});
      if(n == null){ durum.textContent = "Yedek kaydedilmedi."; return; }      // paylaşım kapatıldı (Faz 265)
      durum.textContent = `Tam yedek indirildi (${n} dosya + tarayıcı kayıtları${materyalDahil ? " + çalışma dosyaları" : ""}). Dosya notlarınızı içerdiğinden güvenli bir yerde saklayınız.`;
    }catch(e){ hataBildir($("#yedekIndir"), e); }
  });
  $("#yedekSec").addEventListener("click", () => yedekDosyaSec(durum));
  const sb = $("#siteSifreliBtn");
  if(sb) sb.addEventListener("click", () => sifreliAktarimDialog());
  $("#veriSilBtn").addEventListener("click", () => veriSilSor(durum));
  const depoEl = $("#veriDepoBilgi"), yetimBtn = $("#veriYetimTemizle");
  const depoYenile = async () => {
    if(!Y.depoBilgisi || !depoEl) return;
    try{
      const d = await Y.depoBilgisi(calismaAktifDosyaIdleri());
      depoEl.textContent = d.count
        ? `Çalışma deposu: ${d.count} dosya (${_depoBoyutYaz(d.bytes)})${d.orphanCount ? ` · ${d.orphanCount} yetim dosya` : ""}`
        : "";
      if(yetimBtn) yetimBtn.hidden = !d.orphanCount;
    }catch(e){}
  };
  depoYenile();
  if(yetimBtn && Y.yetimTemizle) yetimBtn.addEventListener("click", async () => {
    yetimBtn.disabled = true;
    try{
      const r = await Y.yetimTemizle(calismaAktifDosyaIdleri());
      durum.textContent = `Yetim dosyalar temizlendi (${Number(r && r.removed) || 0} dosya silindi).`;
      await depoYenile();
    }catch(e){ durum.textContent = e.message; }
    yetimBtn.disabled = false;
  });
  /* Kalıcı depolama: tarayıcı SORULMADAN temizleyebilir mi? Soru tarayıcıya
     yalnız DÜĞMEYLE gidiyor — Firefox izin penceresi açıyor, habersiz
     açılması şaşırtırdı. */
  const k = $("#veriKalici");
  const yaz = (v) => {
    k.innerHTML = v === true
      ? "✓ Tarayıcı bu siteye <b>kalıcı depolama</b> izni vermiştir; veriler yer açmak için silinmez."
      : v === false
        ? `⚠️ Tarayıcı yer açmak için bu sitenin verilerini <b>silebilir</b>.
           <button class="ghost mini" id="kaliciIste">Kalıcı depolama iste</button>`
        : "Bu tarayıcı kalıcı depolamayı desteklemiyor; yedek almanız önerilir.";
    const b = $("#kaliciIste");
    if(b) b.addEventListener("click", async () => {
      const r = await Y.kaliciIste();
      yaz(r);
      if(r === false) say2("tarayıcı isteği kabul etmedi; yedek indirmeniz önerilir");
    });
  };
  try{ yaz(await Y.kalici()); }catch(e){ yaz(null); }
}

/** Kaç tercih etkin — çubukta rozet olarak. Sıfırsa rozet YOK: "0" yazmak
    kullanıcıya bir şey söylemiyor, yer kaplıyor. */
function tercihSayisi(){
  const P = (SETUP && SETUP.prefs) || {};
  return (P.enErken ? 1 : 0) + ((P.bosGunler || []).length ? 1 : 0)
    + (P.kampus ? 1 : 0) + (P.cevrimici ? 1 : 0)
    + (P.finalAraligi ? 1 : 0)
    + ((P.istenenHocalar || []).length ? 1 : 0)
    + ((P.istenmeyenHocalar || []).length ? 1 : 0);
}

function openSetup(html, wire){
  SETUP_KIRLI = false;                 /* Faz 55 — bkz. pencereDisinaTiklama */
  $("#setupBody").innerHTML = html + `
    <div class="dlgactions">
      <span class="msg" id="setupMsg"></span>
      <button class="ghost" data-close>Kapat</button>
      <button class="ghost primary" id="setupSave">Kaydet</button>
    </div>`;
  $("#setupBody").querySelectorAll("[data-close]").forEach(b =>
    b.addEventListener("click", () => $("#setup").close()));
  wire();
  pencereAdiVer($("#setup"), $("#setupBody"));      /* Faz 51 */
  $("#setup").showModal();
}

/** Pencerenin adını İLK BAŞLIĞINDAN türetir (Faz 51).
    Üç ayrı pencere açıcı var; üçü de buradan geçiyor ki biri unutulmasın. */
function pencereAdiVer(dlg, govde){
  if(!dlg) return;
  const bas = (govde || dlg).querySelector("h1,h2,h3");
  if(bas){
    if(!bas.id) bas.id = "dlgbaslik-" + (dlg.id || "x");
    dlg.setAttribute("aria-labelledby", bas.id);
  }else{
    dlg.removeAttribute("aria-labelledby");
  }
}

function say(text, bad){
  const el = $("#setupMsg");
  if(el){ el.textContent = text; el.className = "msg" + (bad ? " bad" : ""); }
}

/* ★ Düğmeyi MEŞGUL göster: dönen halka + metin, ve tıklamayı kilitle. Geri
   döndüren işlev veriyor — eski içeriği aynen geri koyuyor. "Kaydediliyor
   olduğu belli olsun" (kullanıcı 28.08.2026); yalnız soluklaştırmak yetmiyordu. */
function dugmeMesgul(btn, metin){
  if(!btn) return () => {};
  const eski = btn.innerHTML;
  btn.disabled = true;
  btn.classList.add("mesgul");
  btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(metin)}`;
  return () => { btn.disabled = false; btn.classList.remove("mesgul"); btn.innerHTML = eski; };
}

/* ★ Meşgul göstergesini tarayıcı BOYASIN diye bir kare bekle. Statik sitede
   (Pyodide) kaydetme ana iş parçacığını BLOKLUYOR — halkayı boyamadan hesaba
   girersek dönme ancak 7 sn sonra görünür, kullanıcı "bastım mı, başladı mı?"
   diye takılırdı (kullanıcı raporu 31.08.2026). İki rAF: biri stil değişsin,
   biri ekrana çizilsin. Yerel (fetch) sürümde bir karelik gecikme fark etmez. */
const bekleBoyansin = () => new Promise(r =>
  requestAnimationFrame(() => requestAnimationFrame(r)));

/* ★ Faz 54: `secenek` applyState'e gidiyor. Kurulum işleri (program, dönem,
   transkript) DURUMU değiştiriyor: varsayılan kipe dönülüyor — dönem ilk kez
   seçilince "N. dönem + alttan" kipi açılmalı (ilk kartın sözü bu). Tercih ve
   meşgul saat yalnız öneriyi değiştiriyor: kip korunuyor. */
/**
 * @param {() => Promise<any>} fn
 * @param {{varsayilanKip?: boolean}} [secenek]
 */
async function save(fn, secenek = {varsayilanKip: true}){
  const btn = $("#setupSave");
  const geri = dugmeMesgul(btn, "Kaydediliyor…");
  say("kaydediliyor…");
  await bekleBoyansin();          // ★ halka BOYANSIN, sonra bloklayan hesap
  /* ★ ÖLÇÜLDÜ: ÇAP + yandal birlikte kaydedilince sunucu her şeyi baştan
     hesaplıyor ve bu 7 saniye sürüyor. Ekranda tek satır "kaydediliyor…"
     yazıp durunca kullanıcı takıldı sanıp pencereyi kapatıyor ya da
     tekrar tıklıyordu. Üç saniyeyi geçen bekleme ARTIK KENDİNİ SÖYLÜYOR;
     sayacı uydurmuyoruz, geçen gerçek süreyi yazıyoruz. */
  const t0 = Date.now();
  const sayac = setInterval(() => {
    const sn = Math.round((Date.now() - t0) / 1000);
    if(sn >= 3) say(`kaydediliyor… ${sn} sn — plan yeniden hesaplanıyor, `
                    + `lütfen pencereyi kapatmayınız`);
  }, 1000);
  try{
    applyState(await fn(), secenek);
    say("kaydedildi ✓");
    setTimeout(() => $("#setup").close(), 550);
    return true;
  }catch(err){
    say(err.message, true);
    return false;
  }finally{
    clearInterval(sayac);
    geri();
  }
}

/* ---------- 1. program seçimi ---------- */
/* ★ ÇAP ve yandal AYNI ANDA alınabiliyor (23.08.2026): 'İkisi' seçilince
   iki ayrı bölüm+plan kutusu birden açılıyor. Her tür KENDİ listesinden
   seçiliyor — o türde planı olmayan bölüm hiç görünmüyor. */
const KIND_LABEL = {cap: "ÇAP", yandal: "Yandal"};

function programDialog(){
  const s = SETUP;
  /* ★ Anadal listesi YALNIZ lisans planı olan bölümler (24.08.2026).
     Aynı ilke ÇAP/yandal listesinde zaten vardı: seçtirip sonra
     "plan yok" demek, seçim sunmamaktan kötü. Anadalda dead-end daha da
     pahalı — rapor komple boş çıkıyor ve araç bozuk görünüyor. */
  const adi = {};
  /* ⚠️ Adı koduyla AYNI olan kayıt "ad" sayılmıyor: sunucu eskiden
     bilinmeyen ada kodu koyuyordu ve liste "ECN — ECN" yazıyordu. */
  s.programs.forEach(p => {
    if(p.name && p.name.toUpperCase() !== p.code.toUpperCase() && !adi[p.code])
      adi[p.code] = p.name;
  });
  const codes = [...new Set(s.programs.filter(p => p.plan_type === "lisans")
                                      .map(p => p.code))].sort();
  /* ★ Kod tek başına bir tanım değil: "AIN" ne demek olduğunu kimse bilmiyor.
     Ad da yazınca yerleşik `select` yazarak-arama'sı hem koda hem ada çalışıyor. */
  /* Adı bilinmiyorsa SÖYLÜYORUZ. Kodu tek başına bırakmak, kullanıcıya
     "bu kod ne demek" sorusunu cevapsız bırakırdı; kodu ad diye yazmak
     ise yanlış bilgi olurdu. */
  const label = (c) => adi[c] ? `${c} — ${adi[c]}` : `${c} — (adı katalogda yok)`;
  const opts = (sel) =>
    /* ★ Boş seçim GERÇEK bir seçenek: yoksa liste alfabetik ilk bölümde
       (AIN) açılıyor ve dokunmadan Kaydet'e basan herkes o bölüme yazılıyor. */
    (sel ? "" : `<option value="" selected>— bölüm seçiniz —</option>`) +
    codes.map(c => `<option value="${esc(c)}"${c === sel ? " selected" : ""}
      >${esc(label(c))}</option>`).join("");
  const kindsOf = (k) => k === "ikisi" ? ["cap", "yandal"] : (k === "yok" ? [] : [k]);
  /* ★★ TÜRETİLEN KODLAR ARTIK KUTUDA DEĞİL (kullanıcı isteği 27.08.2026):
     *"alabileceğim ders kodlarını anadal çap ve yandala göre otomatik ekler
     misin, orada sadece ekstra program türleri girilebilsin"*.

     Sunucu `programCodes` alanında yalnız EKSTRALARI gönderiyor;
     `derivedPrograms` seçimlerden türetilenler. Kutu artık bölüm
     değiştikçe eskiyen bir kopya taşımıyor — eskisi tam da bu yüzden
     tehlikeliydi: anadalını değiştiren kişinin ders havuzu eski koda göre
     süzülmeye devam ediyordu ve ekranda hiçbir yerde yazmıyordu. */
  const ozelKod = (s.programCodes || []).length > 0;
  /* ★ C8 — boş seçenek ÖNDE. Kutu ilk bölümde (ARC — Mimarlık KKTC) açılıp
     "Kaydet"e basan kişiye tamamen yanlış ama GEÇERLİ GÖRÜNEN bir kurulum
     üretiyordu. */
  const secondOpts = (k, sel) => {
    const liste = (s.secondPrograms || {})[k] || [];
    if(!liste.length) return `<option value="">bu tipte plan yok — make all-plans</option>`;
    return (sel ? "" : `<option value="" selected>— ${KIND_LABEL[k]} bölümü seçiniz —</option>`)
      + liste.map(p => `<option value="${esc(p.code)}"${p.code === sel ? " selected" : ""}
        >${esc(p.code)} — ${esc(p.name || p.code)}</option>`).join("");
  };
  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Program seçimi</h2>
    <p class="modenote" style="margin:2px 0 4px">Bir tek anadal yeter.
      <b>Çift anadal veya yandal programına kayıtlı değilseniz “Yok” seçeneğini
      bırakınız</b>; araç bu durumda yalnızca anadal için çalışır.</p>
    <div class="grid2">
      <label class="field"><span>Anadal <b style="color:var(--anadal)">*</b></span>
        <!-- ★ C7 — 127 satırlık kutuda arama yoktu ve liste KODA göre
             sıralıydı: öğrenci "Bilgisayar" diye arıyor, liste
             "AIN, ARC, BES…" diye gidiyordu. -->
        <input type="search" id="fAnadalQ" autocomplete="off"
          placeholder="Bölüm arama — “bilgisayar”, “BLG”, “makina”…"
          style="margin-bottom:6px">
        <select id="fAnadal" size="1">${opts(s.anadalProgram)}</select>
        <span class="hint" id="fAnadalSayi">Listede
          <b class="mono">${codes.length}</b> bölüm var.
          Bölümünüz listede yoksa o bölümün ders planı henüz alınmamıştır.</span></label>
      <label class="field"><span>İkinci program</span>
        <div class="radios" id="fKind">
          ${[["yok","Yok"],["cap","ÇAP"],["yandal","Yandal"],["ikisi","İkisi"]].map(([k,l]) =>
            `<button data-k="${k}" aria-pressed="${k===s.secondKind}">${l}</button>`).join("")}
        </div>
        <span class="hint">İsteğe bağlı.</span></label>
    </div>
    ${["cap","yandal"].map(k => `
      <div id="fWrap-${k}" hidden>
        <label class="field"><span>${KIND_LABEL[k]} bölümü</span>
          <select id="fProg-${k}">${secondOpts(k,
            ((s.secondChoice || {})[k] || {}).program)}</select></label>
        <label class="field"><span>${KIND_LABEL[k]} planı</span>
          <select id="fPlan-${k}"></select>
          <span class="hint" id="fPlanNot-${k}">Plan seçilmezse en güncel OBS planı kullanılır.</span></label>
      </div>`).join("")}
    <details class="adv"${ozelKod ? " open" : ""}>
      <summary>Gelişmiş</summary>
      <div class="field"><span>Kayıt yapılabilen program kodları</span>
        <div class="kodlar" id="fTuretilen"></div>
        <span class="hint">Bir şubenin "Dersi Alabilen Programlar" listesinde bu
          kodlardan biri bulunuyorsa ders alınabilir. Kodlar yukarıdaki seçimlerden
          <b>otomatik</b> olarak türetilir ve seçimler değiştiğinde güncellenir.</span>
      </div>
      <div class="field" id="fOneriKutu" hidden><span>Bunlar da eklenebilir</span>
        <div class="kodlar" id="fOneri"></div>
        <!-- ⚠️ Otomatik EKLENMİYOR: "bu kodla da kayıt yapabilirsin" bir
             iddia ve yanlışsa alamayacağın dersi alabilir gösterir. -->
        <span class="hint">Aynı bölümün diğer dildeki programı. Yalnızca bu
          programa kayıt yapılabiliyorsa ekleyiniz; <b>emin değilseniz eklemeyiniz</b>.
          Aksi hâlde alınamayacak dersler alınabilir olarak gösterilebilir.</span>
      </div>
      <label class="field"><span>Ekstra program kodları</span>
        <input type="text" id="fCodes" value="${esc((s.programCodes || []).join(", "))}"
          placeholder="genellikle boş bırakılır">
        <span class="hint">Yukarıdakilere <b>ek olarak</b> kayıt yapılabilen
          kodlar. Anadal, ÇAP ve yandal kodlarının buraya yazılması gerekmez.
          Kodları virgülle ayırınız.</span></label>
    </details>`, () => {
    let kind = s.secondKind;
    /* ★★ FAZ 54 — PLANIN KİMİN İÇİN OLDUĞU YAZIYOR. ÇAP planları (anadal,
       hedef) çiftine tanımlı: BLG'nin 38 planının biri Harita, biri İnşaat
       öğrencisi için. Liste hepsini tek yığın halinde, "en güncel" önde
       veriyordu; hangisinin SENİN planın olduğu yazmıyordu. Motor otomatik
       seçimde anadala uyanı arıyor (`plans.ikinci_plan`) — pencere de aynı
       ayrımı gösteriyor. Anadal değişince liste de değişiyor. */
    /* `normalize.base_program_code` ile AYNI kural (testte karşılaştırılıyor):
       "HTAE" → "HTA". Plan bağları bazen dilsiz koda yazılı. */
    const tabanKod = (c) => (c && c.length > 2 && c.endsWith("E")) ? c.slice(0, -1) : c;
    const planUygunMu = (p, an) => {
      const h = (p.hosts || "").split(" ");
      return !!an && (h.includes(an) || h.includes(tabanKod(an)));
    };
    const fillPlans = (k) => {
      const code = $("#fProg-" + k).value;
      const an = $("#fAnadal").value;
      const secili = ((s.secondChoice || {})[k] || {}).planId;
      const list = s.plans.filter(p => p.plan_type === k && p.program_code === code);
      const uygun = list.filter(p => planUygunMu(p, an));
      const diger = list.filter(p => !planUygunMu(p, an));
      const secenek = (p) => `<option value="${p.id}"${p.id === secili ? " selected" : ""}
          >${p.id} · ${p.slots} slot · ${esc((p.title || "").slice(0, 54))}</option>`;
      const grup = (ad, ps) => ps.length
        ? `<optgroup label="${esc(ad)}">${ps.map(secenek).join("")}</optgroup>` : "";
      $("#fPlan-" + k).innerHTML =
        `<option value="">${an && uygun.length ? `otomatik — ${esc(an)} için en güncel`
                                                 : "otomatik (en güncel)"}</option>`
        + (an ? grup(`${an} öğrencileri için (${uygun.length})`, uygun)
                + grup(`başka bölümlerin planları (${diger.length})`, diger)
              : list.map(secenek).join(""));
      if(!list.length) $("#fPlan-" + k).innerHTML +=
        `<option disabled>bu bölümde ${KIND_LABEL[k]} planı yok</option>`;
      const not = $("#fPlanNot-" + k);
      if(not) not.innerHTML = !code || !list.length ? "Plan seçilmezse en güncel OBS planı kullanılır."
        : !an ? "Planlar anadala göre ayrıldığından önce anadal seçiniz."
        : uygun.length ? `<b>${uygun.length}</b> plan ${esc(an)} öğrencileri için ilan edilmiştir;
            plan seçilmezse en güncel olanı kullanılır.`
        : `⚠️ Bu bölümün ${KIND_LABEL[k]} planlarından hiçbiri ${esc(an)} için ilan
            edilmemiştir. Otomatik seçim en güncel planı kullanır; <b>bu plan sizin
            planınız olmayabilir</b>. Lütfen OBS'den doğrulayınız.`;
    };
    /* ★★ Türetilen kodlar CANLI: kullanıcı bölümü değiştirince rozetler
       anında değişiyor. Kaydedilmiş değeri göstermek, "otomatik" sözünü
       kaydetmeden önce tutmamak olurdu — ve tam da eski hatanın kaynağıydı:
       kutudaki kod, ekrandaki seçimle uyuşmuyordu. */
    const turetilenKodlar = () => {
      const acik = kindsOf(kind);
      return [...new Set([$("#fAnadal").value,
        ...acik.map(k => $("#fProg-" + k) && $("#fProg-" + k).value)]
        .filter(Boolean).map(x => x.toUpperCase()))];
    };
    const cizKodlar = () => {
      const t = turetilenKodlar();
      $("#fTuretilen").innerHTML = t.length
        ? t.map(c => `<span class="kod" title="seçimlerden türetildi">${esc(c)}</span>`).join("")
        : `<span class="hint">bölüm seçildiğinde burada görüntülenir</span>`;
      /* Öneri, ARTIK SEÇİLİ OLANA göre süzülüyor: kullanıcı ekstra kutusuna
         elle yazdıysa ya da bölümü değiştirdiyse öneri de değişmeli. */
      const yazili = new Set(($("#fCodes").value || "").split(/[,\s]+/)
        .filter(Boolean).map(x => x.toUpperCase()));
      const esler = s.languageSiblings || {};
      const oneri = t.map(k => esler[k] && {...esler[k], from: k})
        .filter(o => o && !t.includes(o.code) && !yazili.has(o.code))
        .filter((o, i, a) => a.findIndex(x => x.code === o.code) === i);
      $("#fOneriKutu").hidden = !oneri.length;
      $("#fOneri").innerHTML = oneri.map(o =>
        `<button type="button" class="kod ekle" data-kod="${esc(o.code)}"
           title="${esc(o.code)} koduna açık ${o.sections} şube var">
           + ${esc(o.code)}</button>`).join("");
      $("#fOneri").querySelectorAll("[data-kod]").forEach(b =>
        b.addEventListener("click", () => {
          const v = ($("#fCodes").value || "").split(/[,\s]+/).filter(Boolean);
          v.push(b.dataset.kod);
          $("#fCodes").value = [...new Set(v)].join(", ");
          cizKodlar();
        }));
    };
    const sync = () => {
      const acik = kindsOf(kind);
      ["cap","yandal"].forEach(k => {
        $("#fWrap-" + k).hidden = !acik.includes(k);
        if(acik.includes(k)) fillPlans(k);
      });
      cizKodlar();
    };
    /* Yazarak süzme — seçili olan her zaman listede kalıyor, yoksa
       süzgeç yazarken kullanıcının seçimi sessizce düşerdi. */
    const anadalQ = $("#fAnadalQ");
    if(anadalQ) anadalQ.addEventListener("input", () => {
      const q = hosgorKatla(anadalQ.value);                     // Faz 284: "insaat" → "İnşaat"
      const secili = $("#fAnadal").value;
      const uyan = codes.filter(c => !q
        || hosgorKatla(label(c)).includes(q) || c === secili);
      $("#fAnadal").innerHTML =
        (secili ? "" : `<option value="">— bölüm seçiniz —</option>`)
        + uyan.map(c => `<option value="${esc(c)}"${c === secili ? " selected" : ""}
            >${esc(label(c))}</option>`).join("");
      $("#fAnadalSayi").innerHTML = q
        ? `<b class="mono">${uyan.length}</b> bölüm eşleşti`
        : `Listede <b class="mono">${codes.length}</b> bölüm var.`;
    });
    $("#fKind").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        kind = b.dataset.k;
        $("#fKind").querySelectorAll("button").forEach(x =>
          x.setAttribute("aria-pressed", x.dataset.k === kind));
        sync();
      }));
    ["cap","yandal"].forEach(k =>
      $("#fProg-" + k).addEventListener("change", () => { fillPlans(k); cizKodlar(); }));
    /* Anadal değişince de rozetler değişmeli — türetmenin ilk kaynağı o.
       Faz 54: plan listeleri de (hangi plan kimin için). */
    $("#fAnadal").addEventListener("change", () => {
      kindsOf(kind).forEach(k => fillPlans(k));
      cizKodlar();
    });
    $("#fCodes").addEventListener("input", cizKodlar);
    sync();
    $("#setupSave").addEventListener("click", () => {
      const anadal = $("#fAnadal").value;
      /* ★ Sunucu da reddediyor ama hata orada "anadal programı boş olamaz"
         diye çıkıyor; burada söylemek, kullanıcıyı alana geri götürüyor. */
      if(!anadal){
        say("Lütfen önce anadal bölümünü seçiniz", true);
        $("#fAnadal").focus();
        return;
      }
      const secim = {};
      kindsOf(kind).forEach(k => secim[k] = {
        program: $("#fProg-" + k).value,
        planId: $("#fPlan-" + k).value || null,
      });
      const eksik = kindsOf(kind).filter(k => !secim[k].program);
      if(eksik.length){
        say(eksik.map(k => KIND_LABEL[k]).join(" ve ") + " bölümü seçilmedi; lütfen seçiniz", true);
        return;
      }
      /* ⚠️ Kutuya YALNIZ EKSTRALAR gidiyor. Anadal/ÇAP/yandal kodları
         `allowed_programs` içinde her okumada yeniden türetiliyor; dosyaya
         yazmak, program değiştiğinde eski kodları geride bırakırdı — ve
         bırakıyordu da. */
      save(() => api("/api/programs", {
        anadalProgram: anadal,
        secondKind: kind,
        secondPrograms: secim,
        programCodes: $("#fCodes").value.split(/[,\s]+/).filter(Boolean),
      }));
    });
  });
}

/* ---------- 1b. tercihler (Faz 27) ----------
   ★★ Bunlar YUMUŞAK. "Sabah dersi istemiyorum"u eleme kuralı yapmak,
   gerçek veride kayıt edilebilir tek programı imkânsız gösterebilirdi
   (14 ÇAP dersinden yalnız 2–3'ü bir dönemde alınabiliyor). Tercih, iki
   ÇALIŞAN program arasında seçim yaptırıyor; çalışan tek programı elemiyor.
   Pencere bunu AÇIKÇA yazıyor, yoksa kullanıcı "istemiyorum dedim ama yine
   koydu" diye aracı hatalı sanar. */
const TERCIH_GUN = [[1, "Pzt"], [2, "Sal"], [3, "Çar"], [4, "Per"], [5, "Cum"]];
const TERCIH_SAAT = [[0, "önemsiz"], [510, "08:30"], [570, "09:30"],
                     [630, "10:30"], [690, "11:30"]];

/* ★★ FAZ 57 — KAMPÜS TERCİHİ NE KADAR VERİYLE ÇALIŞIYOR (fikirler.md F.2).
   Ölçüm (Faz 37, iki kez): buluşmaların %42,5'inde bina ilan edilmemiş.
   Kampüsü bilinmeyen buluşma kampüs değişimi SAYILMIYOR — yani tercih o
   derslerde hiç uygulanmıyor. Kutuyu işaretleyen bunu bilmeli; kendi
   adaylarında ölçülüp yazılıyor. Hepsi biliniyorsa hiçbir şey yazmıyor. */
function kampusKapsami(){
  let top = 0, yok = 0;
  (M().candidates || []).forEach(c => (c.sections || []).forEach(s => {
    if(s.online) return;
    (s.meetings || []).forEach(m => { top++; if(!m.campus) yok++; });
  }));
  if(!top || !yok) return "";
  return `<span class="hint" style="display:block">Aday derslerin
    <b class="mono">${top}</b> yüz yüze ders saatinden <b class="mono">${yok}</b>
    tanesinde bina/kampüs ilan edilmemiştir; bu tercih söz konusu saatlerde uygulanamaz.</span>`;
}

/* ★ Faz 172 — Öğretim üyesi tercihi yardımcıları. Python `_hoca_eslesir`
   kuralıyla aynı alt-dize eşleşmesi (case-insensitive). */
function hocaNormalize(s){ return String(s || "").trim().toLocaleLowerCase("tr"); }
function hocaListesindeMi(ad, liste){
  const temiz = hocaNormalize(ad), duz = String(ad || "").trim().toLowerCase();
  if(!temiz || !Array.isArray(liste) || !liste.length) return false;
  return liste.some(p => {
    const q = hocaNormalize(p), qd = String(p || "").trim().toLowerCase();
    return (q && temiz.includes(q)) || (qd && duz.includes(qd));
  });
}
function hocaTercihDurumu(ad){
  const P = (SETUP && SETUP.prefs) || {};
  if(hocaListesindeMi(ad, P.istenenHocalar)) return "iste";
  if(hocaListesindeMi(ad, P.istenmeyenHocalar)) return "kacin";
  return "";
}
function hocaRozet(ad){
  const d = hocaTercihDurumu(ad);
  if(d === "iste") return ` <span class="chip hocaiste" title="Tercih edilen öğretim üyesi">tercih edilen hoca</span>`;
  if(d === "kacin") return ` <span class="chip hocakacin" title="Tercih edilmeyen öğretim üyesi">kaçınılan hoca</span>`;
  return "";
}
function tumAdayHocalari(){
  const say = new Map();
  (M().candidates || []).forEach(c => {
    const buDers = new Set();
    (c.sections || []).forEach(s => {
      const ad = (s.instructor || "").trim();
      if(ad) buDers.add(ad);
    });
    buDers.forEach(ad => say.set(ad, (say.get(ad) || 0) + 1));
  });
  return [...say.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "tr"))
    .map(([ad, dersSayisi]) => ({ad, dersSayisi}));
}
async function hocaTercihHizli(ad, hedef){
  if(!LIVE || !ad) return;
  const P = (SETUP && SETUP.prefs) || {};
  const temiz = hocaNormalize(ad);
  const cikar = (arr) => (arr || []).filter(x => {
    const q = hocaNormalize(x);
    return q && q !== temiz && !temiz.includes(q);
  });
  let varL = [...(P.istenenHocalar || [])];
  let yokL = [...(P.istenmeyenHocalar || [])];
  const simdi = hocaTercihDurumu(ad);
  if(hedef === "iste"){
    yokL = cikar(yokL);
    varL = simdi === "iste" ? cikar(varL) : [...cikar(varL), ad];
  }else if(hedef === "kacin"){
    varL = cikar(varL);
    yokL = simdi === "kacin" ? cikar(yokL) : [...cikar(yokL), ad];
  }
  const r = await api("/api/tercih", {
    enErken: P.enErken || 0,
    bosGunler: [...(P.bosGunler || [])],
    kampus: !!P.kampus,
    cevrimici: !!P.cevrimici,
    finalAraligi: !!P.finalAraligi,
    istenenHocalar: varL,
    istenmeyenHocalar: yokL,
  });
  applyState(r, {});
  say2(hedef === "iste"
    ? (simdi === "iste" ? "Hoca tercihi kaldırıldı" : "Tercih edilen hocalara eklendi")
    : (simdi === "kacin" ? "Hoca tercihi kaldırıldı" : "Kaçınılan hocalara eklendi"));
}

function tercihDialog(){
  const P = (SETUP && SETUP.prefs) || {};
  let erken = P.enErken || 0;
  let gunler = new Set(P.bosGunler || []);
  const adayHocalar = tumAdayHocalari();
  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Tercihler</h2>
    <p class="modenote" style="margin:2px 0 4px">Tercihler <b>eleme değil,
      sıralama</b> amacıyla kullanılır: araç önce uygulanabilir programları
      belirler, ardından tercihlerinize en uygun olanı öne alır. Tercihlere
      uymayan tek bir uygulanabilir program varsa bu program yine de gösterilir.</p>

    <label class="field"><span>Şu saatten önce ders istemiyorum</span>
      <div class="radios" id="fErken">
        ${TERCIH_SAAT.map(([v, l]) =>
          `<button data-v="${v}" aria-pressed="${v === erken}">${l}</button>`).join("")}
      </div></label>

    <label class="field"><span>Boş kalmasını istediğim günler</span>
      <div class="terms" id="fGun">
        ${TERCIH_GUN.map(([v, l]) => `<button data-v="${v}"
          aria-pressed="${gunler.has(v)}" style="width:auto;padding:8px 12px"
          >${l}</button>`).join("")}
      </div>
      <span class="hint">Beş günün tamamı seçilemez.</span></label>

    <!-- ★ Faz 80 — iki onay kutusu 190px'lik ızgara sütunlarındaydı ve
         .tickbox satır KAYDIRMIYOR (white-space:nowrap): "Aynı gün kampüs
         değiştirmek istemiyorum" yandaki kutunun üstüne taşıyordu (1400px'te
         ölçüldü). Alt alta liste; etiket gerekirse kayıyor. -->
    <div class="tickliste" style="margin-top:14px">
      <label class="tickbox"><input type="checkbox" id="fKampus"
        ${P.kampus ? "checked" : ""}> Aynı gün kampüs değiştirmek istemiyorum${
        kampusKapsami()}</label>
      <label class="tickbox"><input type="checkbox" id="fOnline"
        ${P.cevrimici ? "checked" : ""}> Çevrimiçi şubeyi yeğlerim</label>
      <label class="tickbox"><input type="checkbox" id="fFinalAraligi"
        ${P.finalAraligi ? "checked" : ""}> Final sınavlarının aynı güne veya ardışık günlere gelmemesini yeğlerim</label>
    </div>

    <details class="adv"${(P.istenenHocalar || []).length
      || (P.istenmeyenHocalar || []).length ? " open" : ""}>
      <summary>Öğretim üyesi</summary>
      <label class="field"><span>Tercih edilen öğretim üyeleri</span>
        <input type="text" id="fHocaVar"
          value="${esc((P.istenenHocalar || []).join(", "))}"
          placeholder="Buzluca, Şule Itır"></label>
      <label class="field"><span>Tercih edilmeyen öğretim üyeleri</span>
        <input type="text" id="fHocaYok"
          value="${esc((P.istenmeyenHocalar || []).join(", "))}">
        <span class="hint">Adın bir kısmı yeterlidir; adları virgülle ayırınız.
          ⚠️ 3417 şubenin 887'sinde öğretim üyesi ilan edilmemiştir; bu şubeler
          tercih puanını etkilemez.</span></label>
      ${adayHocalar.length ? `<div class="hocasecici" id="hocaSecici">
        <div class="hocasecici-ust">
          <b>Bu dönemin aday derslerindeki öğretim üyeleri (${adayHocalar.length})</b>
          <span>Tek tıkla listeye ekleyin</span>
        </div>
        <input type="search" id="hocaSeciciAra" placeholder="Öğretim üyesi ara…"
          aria-label="Öğretim üyesi listesinde ara">
        <div class="hocasecici-list" id="hocaSeciciListe"></div>
      </div>` : ""}
    </details>
    <div class="tercihonizle">
      <button class="ghost" id="fOnizle" type="button">Kaydetmeden dene</button>
      <span class="hint">1. önerinin bu tercihlerle nasıl değişeceğini gösterir;
        hiçbir şey kaydedilmez.</span>
      <div id="fOnizleSonuc" aria-live="polite"></div>
    </div>`, () => {
    $("#fErken").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        erken = +b.dataset.v;
        $("#fErken").querySelectorAll("button").forEach(x =>
          x.setAttribute("aria-pressed", +x.dataset.v === erken));
      }));
    $("#fGun").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        const v = +b.dataset.v;
        if(gunler.has(v)) gunler.delete(v);
        else if(gunler.size >= 4) { say("beş günün tamamı boş olarak seçilemez", true); return; }
        else gunler.add(v);
        b.setAttribute("aria-pressed", gunler.has(v));
        say("");
      }));
    const ayir = (id) => $(id).value.split(",").map(s => s.trim()).filter(Boolean);
    const hocaSeciciCiz = () => {
      const listeEl = $("#hocaSeciciListe");
      if(!listeEl) return;
      const q = hocaNormalize($("#hocaSeciciAra") && $("#hocaSeciciAra").value);
      const varL = ayir("#fHocaVar"), yokL = ayir("#fHocaYok");
      const goster = (q ? adayHocalar.filter(h => hocaNormalize(h.ad).includes(q)) : adayHocalar).slice(0, 40);
      listeEl.innerHTML = goster.map(h => {
        const isVar = hocaListesindeMi(h.ad, varL);
        const isYok = !isVar && hocaListesindeMi(h.ad, yokL);
        return `<div class="hocasatir">
          <span><b>${esc(h.ad)}</b> <span class="meta">(${h.dersSayisi} ders)</span></span>
          <span class="hocasatir-eylem">
            <button type="button" class="ghost mini" data-hs-ad="${esc(h.ad)}" data-hs-tur="iste"
              aria-pressed="${isVar}">Tercih et</button>
            <button type="button" class="ghost mini" data-hs-ad="${esc(h.ad)}" data-hs-tur="kacin"
              aria-pressed="${isYok}">Kaçın</button>
          </span>
        </div>`;
      }).join("") || `<div class="meta">Eşleşen öğretim üyesi bulunamadı.</div>`;
      listeEl.querySelectorAll("[data-hs-ad]").forEach(btn => btn.addEventListener("click", () => {
        const ad = btn.dataset.hsAd, tur = btn.dataset.hsTur;
        const temiz = hocaNormalize(ad);
        const cikar = (arr) => arr.filter(x => {
          const z = hocaNormalize(x);
          return z && z !== temiz && !temiz.includes(z);
        });
        let vL = ayir("#fHocaVar"), yL = ayir("#fHocaYok");
        if(tur === "iste"){
          const zaten = hocaListesindeMi(ad, vL);
          yL = cikar(yL);
          vL = zaten ? cikar(vL) : [...cikar(vL), ad];
        }else{
          const zaten = hocaListesindeMi(ad, yL);
          vL = cikar(vL);
          yL = zaten ? cikar(yL) : [...cikar(yL), ad];
        }
        $("#fHocaVar").value = vL.join(", ");
        $("#fHocaYok").value = yL.join(", ");
        SETUP_KIRLI = true;
        hocaSeciciCiz();
      }));
    };
    if($("#hocaSeciciAra")){
      $("#hocaSeciciAra").addEventListener("input", hocaSeciciCiz);
      $("#fHocaVar").addEventListener("input", hocaSeciciCiz);
      $("#fHocaYok").addEventListener("input", hocaSeciciCiz);
      hocaSeciciCiz();
    }
    /* Kaydet ve "Kaydetmeden dene" AYNI gövdeyi gönderiyor — iki ayrı
       toplama yolu ayrışırsa önizleme başka bir şeyi denemiş olurdu. */
    const govde = () => {
      return {enErken: erken, bosGunler: [...gunler],
              kampus: $("#fKampus").checked, cevrimici: $("#fOnline").checked,
              finalAraligi: !!($("#fFinalAraligi") && $("#fFinalAraligi").checked),
              istenenHocalar: ayir("#fHocaVar"), istenmeyenHocalar: ayir("#fHocaYok")};
    };
    $("#setupSave").addEventListener("click", () => {
      save(() => api("/api/tercih", govde()), {});   // kip korunur (Faz 54)
    });
    $("#fOnizle").addEventListener("click", async () => {
      const btn = $("#fOnizle"), bitti = dugmeMesgul(btn, "hesaplanıyor…");
      try{
        const r = await api("/api/tercih/onizle", {...govde(), mode: M().key});
        $("#fOnizleSonuc").innerHTML = tercihOnizleme((M().schedules || [])[0],
                                                      r.onizleme && r.onizleme.schedule);
      }catch(err){
        $("#fOnizleSonuc").innerHTML = `<div class="note ayarhata">Denenemedi —
          ${esc(err.message || String(err))}</div>`;
      }finally{ bitti(); }
    });
  });
}

/* ★★ FAZ 59 — TERCİHİ KAYDETMEDEN DENE (fikirler §3.6).
   Tercihin bedelini görmek için kaydedip ana ekrana bakmak, beğenmezsen
   pencereyi yeniden açıp geri almak gerekiyordu. Sunucu ayarların
   BELLEKTEKİ kopyasıyla raporu kuruyor (`/api/tercih/onizle`, salt okunur);
   burada bugünkü 1. öneriyle yan yana: hangi ders/şube değişiyor, haftanın
   şekli, tercih puanı ve — karşılanamıyorsa — ne bırakılmalı. */
function tercihOnizleme(once, sonra){
  if(!sonra) return `<div class="note tercihsonuc">Bu tercihlerle program
    oluşturulamadı. Tercihler eleme yapmadığından neden başka bir kısıttır.</div>`;
  const o = new Map(((once && once.picks) || []).map(p => [p.course, p.section.crn]));
  const y = new Map(sonra.picks.map(p => [p.course, p.section.crn]));
  const degisim = [
    ...[...y.keys()].filter(k => !o.has(k)).map(k => `+ <b class="mono">${esc(k)}</b>`),
    ...[...o.keys()].filter(k => !y.has(k)).map(k => `− <b class="mono">${esc(k)}</b>`),
    ...[...y.keys()].filter(k => o.has(k) && o.get(k) !== y.get(k)).map(k =>
      `<b class="mono">${esc(k)}</b> şubesi <span class="mono">${esc(o.get(k))} → ${
        esc(y.get(k))}</span>`)];
  const sekil = (x) => {
    const s = x && x.shape;
    if(!s || s.earliest == null) return "—";
    return `${s.days.length} gün · <span class="mono">${hhmm(s.earliest)}–${hhmm(s.latest)}</span>
      · boş gün: ${(s.freeDays || []).map(d => DAYS[d - 1]).join(" ") || "yok"}`;
  };
  const d = sonra.prefDelta || 0;
  return `<div class="note tercihsonuc">
    <div><b>1. öneri bu tercihlerle</b>${degisim.length ? "" : " — <b>değişmiyor</b>"}</div>
    ${degisim.length ? `<div class="tercihdegisim">${degisim.join(" · ")}</div>` : ""}
    <div class="meta">mevcut: ${sekil(once)}<br>bu tercihlerle: ${sekil(sonra)}</div>
    ${(sonra.prefReasons || []).length ? `<div>Tercih puanı <b class="mono">${
      d > 0 ? "+" : ""}${d}</b>: ${sonra.prefReasons.map(esc).join(" · ")}</div>`
      : `<div>Tercihleriniz bu öneride tamamen karşılanmaktadır ✓</div>`}
    ${tercihCaresi(sonra)}
    <div class="meta">Değişiklikler kaydedilmedi. Uygulamak için “Kaydet” düğmesini kullanınız.</div></div>`;
}

/* ---------- 2. dönem seçimi ---------- */
function termDialog(){
  const cur = SETUP.donem;
  const capCur = SETUP.capBaslangic || 0;
  /* ★ Faz 65 — ÇAP'ı olmayana "ÇAP'a başladığın yarıyıl" sorulmuyordu değil,
     SORULUYORDU (gerçek sitede BLGE + "Yok" ile görüldü). Soru yalnız ÇAP
     varken; yoksa dönem düğmesi TEK TIKLA kaydediyor — kurulum listesi
     "Tek tıklama" diyordu, iki tık gerekiyordu. */
  const capVar = ["cap", "ikisi"].includes(SETUP.secondKind);
  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Yarıyıl bilgisi</h2>
    <p class="modenote" style="margin:2px 0 4px">&#8220;Dönemlik + alttan&#8221;
      öneri kipi bu bilgiyi kullanır. Dönemlik: bu yarıyılın plan dersleri;
      alttan: önceki yarıyıllardan kalan dersler.</p>
    <label class="field"><span>Dönem</span>
      <div class="terms" id="fTerm">
        <button data-t="0" aria-pressed="${!cur}" style="width:auto;padding:8px 12px"
          >otomatik</button>
        ${[1,2,3,4,5,6,7,8].map(n =>
          `<button data-t="${n}" aria-pressed="${cur === n}">${n}</button>`).join("")}
      </div>
      <!-- ⚠️ FAZ 41: burada eskiden dönem bilinmiyorken de "0. dönem (tahmin)"
           yazıyordu. "0. dönem" diye bir şey yok ve "(tahmin)" YAPILMAMIŞ bir
           tahmini yapılmış gösteriyordu — transkript yokken çıkarılacak bir
           şey yok. Bilinmiyorsa bilinmediğini yazıyor. -->
      <span class="hint">${DATA.donem
        ? `Şu an kullanılan: <b class="mono">${DATA.donem}. dönem</b>
           (${esc(DATA.donemSource || "ayar")}).`
        : `<b>Yarıyıl bilgisi bulunmamaktadır.</b> Başarılan dersler de
           girilmediğinden yarıyıl çıkarılamamaktadır; öneri bu nedenle planın
           tüm dönemlerinden ders içermektedir.`}
        Otomatik seçimde yarıyıl, başarılan slotların en ileri döneminden
        çıkarılır; kayıt donduran veya yaz okuluna devam eden öğrencilerde
        sonuç farklı olabilir.
      </span></label>
    ${capVar ? `<label class="field" style="margin-top:14px"><span>ÇAP'a başlanan yarıyıl</span>
      <div class="terms" id="fCap">
        <button data-t="0" aria-pressed="${!capCur}" style="width:auto;padding:8px 12px"
          >bilmiyorum</button>
        <button data-t="3" aria-pressed="${capCur === 3}">3</button>
        <button data-t="5" aria-pressed="${capCur === 5}">5</button>
      </div>
      <span class="hint">Bulunulan yarıyıl <b>değil</b>, ikinci anadala
        <b>başlanan</b> yarıyıldır. Yönerge, yarıyıl tabanını bu bilgiye bağlar:
        3'te başlayan her dönem en az <b>6</b>, 5'te başlayan en az <b>9</b>
        kredilik dersi ikinci anadaldan almak zorunda.
        &#8220;Bilmiyorum&#8221; seçilirse araç hiçbir taban iddia etmez.
      </span></label>` : ""}`, () => {
    let pick = cur || 0;
    let capPick = capCur || 0;
    const kaydet = () => save(() => api("/api/donem", {donem: pick, capBaslangic: capPick}));
    if(capVar) $("#fCap").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        capPick = +b.dataset.t;
        $("#fCap").querySelectorAll("button").forEach(x =>
          x.setAttribute("aria-pressed", +x.dataset.t === capPick));
      }));
    $("#fTerm").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        pick = +b.dataset.t;
        $("#fTerm").querySelectorAll("button").forEach(x =>
          x.setAttribute("aria-pressed", +x.dataset.t === pick));
        if(!capVar) kaydet();
      }));
    $("#setupSave").addEventListener("click", kaydet);
  });
}

/* ---------- 3b. plandan tik atarak giriş ---------- */
/* ★ 60+ dersi tek tek aramak işkence. Plan zaten elimizde: dönem dönem
   listele, kullanıcı tiklesin. 0 kredili derste not listesi BL/BZ ile
   başlıyor — o dersler harf notu almıyor. */
function checklistDialog(){
  const plans = (SETUP.checklist || []);
  if(!plans.length){
    /* ★ İki ayrı boş, iki ayrı cevap (24.08.2026). Karşılama kartındaki 2.
       adıma 1. adımı atlayarak tıklayan kişi "Plan bulunamadı." görüyordu —
       ne olduğu, ne yapması gerektiği belli olmayan bir çıkmaz. */
    const yok = !SETUP.anadalProgram;
    openDialog(`
      <div class="eyebrow">Kurulum</div>
      <h2 style="margin-bottom:4px">${yok ? "Bölüm seçilmedi" : "Plan bulunamadı"}</h2>
      <p class="modenote">${yok
        ? `İşaretlenecek ders listesi <b>bölümünüzün planından</b> alınır;
           bölüm seçilmeden gösterilecek bir plan bulunmamaktadır.`
        : `Seçilen bölümün ders planı katalogda bulunmamaktadır. Program
           seçimini değiştirebilir veya başarılan dersleri tek tek girebilirsiniz.`}</p>
      <div class="dlgactions">
        <button class="ghost primary" id="goProgram">Program seçimini aç</button>
      </div>`);
    $("#goProgram").addEventListener("click", () => {
      $("#detail").close(); programDialog();
    });
    return;
  }
  const passFail = SETUP.passFail || ["BL", "BZ"];
  const state = {};            // course -> {grade, taken}
  plans.forEach(p => p.terms.forEach(t => t.slots.forEach(sl =>
    sl.options.forEach(o => {
      state[o.course] = {taken: o.taken, grade: o.grade || "",
                         ip: o.status === "IN_PROGRESS", credits: o.credits,
                         via: o.via || ""};
    }))));

  /* ★★ FAZ 47 — DÖNEMDEN ÖNERİLEN TİKLER (kullanıcı 18.09.2026:
     *"5. dönem olan birisi geçtiği dersleri işaretlemek için otomatik tik
     attırabilir"*).

     ⚠️⚠️ ÖNERİ, İDDİA DEĞİL. Bu repoda kural: bilinmeyen, bilinen gibi
     gösterilmez. "5. dönemdesin" demek "1–4. dönemin hepsini geçtin"
     DEMEK DEĞİL — ders bırakmış, kalmış, yatay geçmiş olabilir. O yüzden:
     · yalnız transkript HENÜZ BOŞKEN öneriliyor (girdiysen dokunulmuyor),
     · kaç ders işaretlendiği pencerenin tepesinde SAYIYLA yazıyor,
     · "hepsini kaldır" tek tık,
     · ve hiçbiri Kaydet'e basmadan yazılmıyor.
     1. dönemdeysen hiçbir şey işaretlenmiyor — geçmiş dönemin yok. */
  const donem = DATA.donem || 0;
  const bostu = !(SETUP.transcript || []).length;
  let onerilen = [];
  if(donem > 1 && bostu){
    plans.forEach(p => p.terms.forEach(t => {
      if(!t.term || t.term >= donem) return;
      t.slots.forEach(sl => { if(sl.required) sl.options.forEach(o => {
        if(state[o.course] && !state[o.course].taken && !state[o.course].via){
          state[o.course].taken = true;
          onerilen.push(o.course);
        }
      }); });
    }));
  }

  const gradeOptions = (course) => {
    const st = state[course];
    const zero = st && (st.credits === 0);
    // 0 kredili derste BL/BZ önce; kredili derste harf notları önce.
    const list = zero ? [...passFail, ...SETUP.grades.filter(g => !passFail.includes(g))]
                      : SETUP.grades;
    const value = st.ip ? "--" : (st.grade || "");
    return `<select class="g" data-course="${esc(course)}"${st.taken ? "" : " disabled"}>
      ${list.map(g => `<option${g === value ? " selected" : ""}>${g}</option>`).join("")}
      <option value="--"${value === "--" ? " selected" : ""}>devam</option>
      <option value=""${value === "" ? " selected" : ""}>bilmiyorum</option>
    </select>`;
  };

  const slotHTML = (sl) => {
    const many = sl.options.length > 1;
    const head = many
      ? `<div class="eyebrow" style="margin:10px 0 4px">${esc(sl.pool || sl.category
          || "seçmeli havuz")} · ${sl.options.length} seçenek</div>` : "";
    /* ★ Faz 97 — İngilizce eşiyle karşılanmış ders (Faz 320: anadalda da): tik KİLİTLİ,
       not seçimi yok. Tiklenebilseydi transkripte notsuz ikinci bir ders
       eklenirdi (bkz. server.plan_checklist). */
    return head + sl.options.map(o => o.via ? `
      <label class="ckrow ckvia" title="${esc(`${o.via} (${o.viaGrade || ""}) bu dersin İngilizce karşılığıdır ve planınızda bu dersi karşılar. Ayrıca işaretlemeniz gerekmez.`)}">
        <input type="checkbox" checked disabled data-via="${esc(o.course)}">
        <span class="mono ckcode">${esc(o.course)}</span>
        <span class="ckname">${o.name ? esc(kisaAd(o.name)) : ""}</span>
        <span class="mono ckcr">${o.credits ?? "–"}</span>
        <span class="ckviayazi">✓ ${esc(o.via)} ile karşılandı</span>
      </label>` : `
      <label class="ckrow">
        <input type="checkbox" data-course="${esc(o.course)}"${
          state[o.course].taken ? " checked" : ""}>
        <span class="mono ckcode">${esc(o.course)}</span>
        <span class="ckname">${o.name ? esc(kisaAd(o.name))
          : `<span class="uyari">katalogda yok</span>`}</span>
        <span class="mono ckcr"${o.credits === null || o.credits === undefined
          ? ` title="Kredisi katalogda yok."` : ""}>${o.credits ?? "–"}</span>
        ${gradeOptions(o.course)}
      </label>`).join("");
  };

  const body = plans.map(p => `
    <div class="field"><span>${esc(p.role)} · ${esc(p.program)}</span>
      ${p.terms.map(t => `
        <div class="ckterm">
          ${p.termBased && t.term ? `<div class="cktermhead">${t.term}. dönem</div>` : ""}
          ${t.slots.map(slotHTML).join("")}
        </div>`).join("")}
    </div>`).join("");

  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Plandan işaretle</h2>
    <p class="modenote" style="margin:2px 0 6px">Alınan dersleri işaretleyiniz.
      <b>0 kredili</b> dersler harf notu almaz — onlarda
      <b class="mono">BL</b> (başarılı) / <b class="mono">BZ</b> (başarısız).
      Notu bilinmeyen ders <b>DD</b> olarak sayılır.</p>
    <!-- ★ Faz 65 — kurulum listesi "en kolayı: transkriptini yapıştır"
         diyordu ama "Dersleri gir" buraya açılıyordu ve buradan yapıştırmaya
         yol YOKTU. Tikle girilen ders notsuz (DD) sayılıyor; GNO ve kredi
         tavanı için gerçek notlar ancak yapıştırmayla geliyor. -->
    <p class="modenote" style="margin:0 0 6px">Dersleri notlarıyla birlikte girmek için:
      <button class="ghost mini" id="ckYapistir">transkript yapıştır</button>
      (GNO ve kredi sınırı gerçek notlardan hesaplanır).</p>
    ${onerilen.length ? `<div class="note" style="border-left:3px solid var(--warn);
      padding-left:10px;margin:8px 0">
      <b>${onerilen.length} ders işaretlendi.</b> ${donem}. yarıyılda olduğunuz
      belirtildiğinden 1–${donem - 1}. yarıyılların zorunlu dersleri işaretlenmiştir.
      <b>Bu işaretleme bir tahmindir:</b> başarılamayan dersin işaretini kaldırınız.
      <button class="ghost mini" id="ckUndo" style="margin-left:6px"
        >tüm işaretleri kaldır</button></div>`
      : (donem === 1 ? `<div class="note" style="margin:8px 0">
          <b>1. yarıyıldasınız;</b> önceki yarıyıl bulunmadığından liste boş başlar.
          Yaz okulunda veya muafiyetle alınan ders varsa işaretleyiniz.</div>` : "")}
    <div class="chipline"><span class="chip">işaretle</span>
      <span style="color:var(--ink-3);font-size:var(--fs-sm)" id="ckCount"></span>
      <button class="ghost" id="ckAllTerm" style="margin-left:auto"
        >Önceki yarıyılların zorunlu derslerini işaretle</button></div>
    <div class="scroll" style="max-height:420px">${body}</div>`, () => {
    const box = $("#setupBody");
    const count = () => {
      $("#ckCount").textContent =
        Object.values(state).filter(x => x.taken).length + " ders işaretli";
    };
    count();
    box.querySelectorAll('input[type=checkbox][data-course]').forEach(cb =>
      cb.addEventListener("change", () => {
        const st = state[cb.dataset.course];
        st.taken = cb.checked;
        const sel = box.querySelector(`select.g[data-course="${CSS.escape(cb.dataset.course)}"]`);
        if(sel){ sel.disabled = !cb.checked; }
        count();
      }));
    box.querySelectorAll("select.g").forEach(sel =>
      sel.addEventListener("change", () => {
        const st = state[sel.dataset.course];
        st.ip = sel.value === "--";
        st.grade = (sel.value === "--" || sel.value === "") ? "" : sel.value;
      }));
    const geriAl = $("#ckUndo");
    if(geriAl) geriAl.addEventListener("click", () => {
      onerilen.forEach(k => { if(state[k]) state[k].taken = false; });
      onerilen = [];
      box.querySelectorAll('input[type=checkbox][data-course]').forEach(cb => {
        cb.checked = state[cb.dataset.course].taken;
        const sel = box.querySelector(`select.g[data-course="${CSS.escape(cb.dataset.course)}"]`);
        if(sel) sel.disabled = !cb.checked;
      });
      count();
      geriAl.closest(".note").remove();
    });
    $("#ckYapistir").addEventListener("click", () => {
      $("#setup").close();            // açık pencerede showModal hata verir
      courseDialogSetup();
    });
    const bulk = $("#ckAllTerm");
    if(bulk) bulk.addEventListener("click", () => {
      // Bulunduğun dönemden ÖNCEKİ tüm zorunlu dersleri işaretle — çoğu
      // öğrenci için doğru başlangıç, tek tek düzeltmesi kolay.
      const upto = DATA.donem || 0;
      plans.forEach(p => p.terms.forEach(t => {
        if(!t.term || t.term >= upto) return;
        t.slots.forEach(sl => { if(sl.required) sl.options.forEach(o => {
          if(!state[o.course].via) state[o.course].taken = true; }); });
      }));
      box.querySelectorAll('input[type=checkbox][data-course]').forEach(cb => {
        cb.checked = state[cb.dataset.course].taken;
        const sel = box.querySelector(`select.g[data-course="${CSS.escape(cb.dataset.course)}"]`);
        if(sel) sel.disabled = !cb.checked;
      });
      count();
    });

    /* ★★ FAZ 47 — TİK GERİ ÇEKİLİNCE DERS DÜŞÜYOR (kullanıcı bildirdi
       18.09.2026). Ölçüldü: pencere yalnız TİKLİ dersleri gönderiyordu ve
       `replace:false` ile ekliyordu; tik geri çekilince hiçbir şey olmuyor,
       ders transkriptte kalıyordu (37 → 38 satır, geri çekince yine 38).

       ⚠️ `replace:true` YAPILMADI — o, elle girilmiş ve plan dışı dersleri
       de silerdi. `remove` YALNIZ bu pencerenin gösterdiği ve tiklenmemiş
       dersleri taşıyor; pencerenin görmediği hiçbir satıra dokunulmuyor. */
    $("#setupSave").addEventListener("click", () => save(() => api("/api/transcript", {
      items: Object.entries(state).filter(([, v]) => v.taken)
        .map(([course, v]) => ({course, grade: v.grade, inProgress: v.ip})),
      remove: Object.entries(state).filter(([, v]) => !v.taken && !v.via)
        .map(([course]) => course),
      replace: false,        // ★ EKLER: plan DIŞI dersler korunur
    })));
  });
}

/* ---------- 3. geçilen dersler ---------- */
function courseDialogSetup(){
  // sayfada tutulan çalışma kopyası; 'Kaydet'e kadar sunucuya gitmiyor
  let rows = SETUP.transcript.map(t => ({...t}));
  const grades = SETUP.grades;
  /* ★★ FAZ 72 — yapıştırma çalışma kopyasını ESKİ bırakıyordu. "Bu 21 dersi
     ekle" sunucuya yazıyor, pencere 550 ms sonra kapanıyordu; o arada liste
     hâlâ "Girilmiş dersler (0)" gösteriyor ve "Kaydet" yeniden açılıyordu.
     Kaydet'e basılırsa ESKİ liste replace:true ile gidip yapıştırılan
     transkripti siliyordu (gerçek sitede ölçüldü: 20 ders → GNO bilinmiyor).
     Tek tek eklenip kaydedilmemiş dersler de pencereyle birlikte
     kayboluyordu. Artık: bekleyen düzenleme yapıştırmadan ÖNCE kaydediliyor,
     başarıdan sonra liste sunucudaki transkriptle yenileniyor. */
  const govde = () => ({
    items: rows.map(r => ({course: r.course, grade: r.grade,
                           inProgress: r.status === "IN_PROGRESS"})),
    replace: true,
  });
  const ozet = () => JSON.stringify(govde().items);
  let kayitli = ozet();
  const calisma = {
    bekleyen: () => ozet() !== kayitli ? govde() : null,
    yenile: () => { rows = SETUP.transcript.map(t => ({...t})); kayitli = ozet(); draw(); },
  };

  const gradeSelect = (r, i) => {
    const value = r.status === "IN_PROGRESS" ? "--" : (r.grade || "");
    return `<select data-i="${i}" class="g">
      ${grades.map(g => `<option${g === value ? " selected" : ""}>${g}</option>`).join("")}
      <option value="--"${value === "--" ? " selected" : ""}>devam</option>
      <option value=""${value === "" ? " selected" : ""}>bilmiyorum</option>
    </select>`;
  };

  const draw = () => {
    /* ★ E — "BLG 105E · (adsız) · –". Katalogda BULUNMAYAN ders böyle
       görünüyordu: boş ad ve sıfıra benzeyen bir tire. Kullanıcı kendi
       yazdığı kodun yanlış mı yoksa dersin eski mi olduğunu anlayamıyordu.
       Ölçüldü: transkript kodları katalogla eşleşmeyebiliyor (eski/kapanmış
       ders), ve plan slotlarının 67'si de katalogda olmayan derse bakıyor.
       Artık SEBEBİ yazıyor — kredi hanesindeki tire de açıklanıyor. */
    const yok = (r) => !r.name && r.credits === null && r.credits !== 0;
    $("#trBody").innerHTML = rows.length ? rows.map((r, i) => `<tr>
        <td><b class="mono">${esc(r.course)}</b>
          <div class="meta" style="color:var(--ink-3);font-size:var(--fs-sm)">${
            yok(r) ? `<span class="uyari">bu ders katalogda yok</span>`
                   : esc((r.name || "").slice(0, 44))}</div></td>
        <td>${gradeSelect(r, i)}</td>
        <td class="mono" style="color:var(--ink-3)"${
          r.credits === null || r.credits === undefined
            ? ` title="Kredisi katalogda yok; kredi toplamına katılmıyor."` : ""
          }>${r.credits ?? "–"}</td>
        <td style="text-align:right"><button class="rm" data-rm="${i}">çıkar</button></td>
      </tr>`).join("")
      : `<tr><td colspan="4"><div class="empty">Henüz ders girilmemiş.</div></td></tr>`;
    $("#trCount").textContent = rows.length;
    $("#trBody").querySelectorAll("select.g").forEach(sel =>
      sel.addEventListener("change", () => {
        const r = rows[+sel.dataset.i];
        r.grade = sel.value === "--" || sel.value === "" ? null : sel.value;
        r.status = sel.value === "--" ? "IN_PROGRESS" : "PASSED";
        r.inProgress = sel.value === "--";
      }));
    $("#trBody").querySelectorAll("[data-rm]").forEach(b =>
      b.addEventListener("click", () => { rows.splice(+b.dataset.rm, 1); draw(); }));
  };

  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Başarılan dersler</h2>
    <p class="modenote" style="margin:2px 0 4px">Notu bilinmeyen ders en düşük
      geçer not olan <b>DD</b> olarak sayılır. Böylece &#8220;MIN CC&#8221; koşulu
      bulunan bir önşart yanlışlıkla sağlanmış gösterilmez.</p>

    <!-- ★ KOLAY YOL ÖNDE (ilk kullanıcı incelemesi D2). Kart "transkriptini
         olduğu gibi yapıştır" diyordu ama pencerede öne çıkan şey tek tek
         ders yazmaktı; yapıştırma katlanmış bir <details> içindeydi. -->
    <label class="field"><span>1 · Transkript yapıştırma (önerilen)</span>
      <textarea id="trPaste" style="margin-top:4px"
        placeholder="OBS not dökümünü olduğu gibi yapıştırınız; sütunlu biçim de kabul edilir:&#10;MAT 103E    Mathematics I    4.0   6.0   BB&#10;FIZ 101E    Physics I        3.0   4.5   CB"
        ></textarea>
      <span class="hint">Sütunlu döküm veya <span class="mono">KOD NOT</span>
        biçimi kabul edilir. <b>Bulunan dersler uygulanmadan önce gösterilir.</b>
        Yapıştırılan dersler mevcut listeye <b>eklenir</b>; mevcut kayıtlar silinmez.</span>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        <button class="ghost primary" id="trOnizle" type="button">Önizle</button>
        <button class="ghost" id="trPdfBtn" type="button"
          title="OBS veya e-Devlet PDF transkriptini tarayıcınızda okur; dosya hiçbir yere gönderilmez"
          >PDF transkript yükle (OBS / e-Devlet)</button>
        <input type="file" id="trPdf" accept=".pdf,application/pdf" hidden>
      </div>
      <div id="trOnizleme" style="margin-top:10px"></div></label>

    <label class="field"><span>2 · Tek tek ekleme</span>
      <input type="search" id="trSearch" placeholder="Kod veya ad — örn. MAT 103E"
        autocomplete="off">
      <div class="hits" id="trHits" hidden></div></label>

    <div class="field"><span>Girilmiş dersler (<span id="trCount">0</span>)</span>
      <div class="scroll">
        <table class="trtable">
          <thead><tr><th>Ders</th><th>Not</th><th>Kredi</th><th></th></tr></thead>
          <tbody id="trBody"></tbody>
        </table>
      </div>
    </div>

    ${(SETUP.backups || []).length ? `<details class="field">
      <summary style="cursor:pointer;font-size:var(--fs-md);color:var(--seal)"
        >Yedekten geri yükle (${SETUP.backups.length})</summary>
      <div class="hint" style="margin:6px 0">Silme içeren her kayıttan önce yedek
        alınır. Geri yükleme işlemi de yedeklendiğinden yanlış bir yedek
        seçildiğinde veri kaybı oluşmaz.</div>
      <div class="blocklist">${SETUP.backups.slice(0, 8).map(b => `
        <div class="blockitem" style="display:flex;justify-content:space-between;gap:8px">
          <span><b class="mono">${esc(b.stamp)}</b>
            <span style="color:var(--ink-3)"> ${b.courses} ders</span></span>
          <button class="rm" data-restore="${esc(b.file)}"
            style="color:var(--seal)">geri yükle</button>
        </div>`).join("")}</div>
    </details>` : ""}

`, () => {
    draw();

    let timer = null;
    $("#trSearch").addEventListener("input", () => {
      clearTimeout(timer);
      const q = $("#trSearch").value.trim();
      if(q.length < 2){ $("#trHits").hidden = true; return; }
      timer = setTimeout(async () => {
        const {results} = await api("/api/courses", {q});       // Faz 284: sitede de çalışsın
        if($("#trSearch").value.trim() !== q) return;            // geciken eski cevap
        const have = new Set(rows.map(r => r.course));
        $("#trHits").hidden = false;
        $("#trHits").innerHTML = results.length ? results.map(c => `
          <button class="hit" data-code="${esc(c.code)}" data-name="${esc(c.name || "")}"
            data-credits="${c.credits ?? ""}"${have.has(c.code) ? " disabled" : ""}>
            <span><b class="mono">${esc(c.code)}</b>
              <span class="meta"> ${esc(kisaAd(c.name))}</span></span>
            <span class="meta mono">${have.has(c.code) ? "listede"
              : (c.credits ?? "–") + " kredi"}</span></button>`).join("")
          : `<div class="empty" style="padding:12px">eşleşen ders yok</div>`;
        $("#trHits").querySelectorAll("[data-code]").forEach(b =>
          b.addEventListener("click", () => {
            rows.unshift({course: b.dataset.code, name: b.dataset.name,
                          credits: b.dataset.credits ? +b.dataset.credits : null,
                          grade: "DD", status: "PASSED", known: false});
            $("#trSearch").value = ""; $("#trHits").hidden = true; draw();
          }));
      }, 180);
    });

    $("#setupBody").querySelectorAll("[data-restore]").forEach(b =>
      b.addEventListener("click", () => save(() =>
        api("/api/transcript/restore", {file: b.dataset.restore}))));

    /* ★★ ÖNİZLEME (ilk kullanıcı incelemesi A1). Eskiden yapıştır → kaydet
       tek adımdı ve sessizce yanlış sonuç üretebiliyordu: pencere kapanıyor,
       işlem başarılıymış gibi görünüyordu. Artık uygulamadan ÖNCE ne
       bulunduğu gösteriliyor. */
    $("#trOnizle").addEventListener("click", async () => {
      const kutu = $("#trOnizleme");
      const metin = $("#trPaste").value;
      if(!metin.trim()){ kutu.innerHTML =
        `<div class="empty">önce transkript metnini yapıştırınız</div>`; return; }
      kutu.innerHTML = `<div class="empty">okunuyor…</div>`;
      try{
        const r = await api("/api/transcript/preview", {text: metin});
        trOnizlemeCiz(r.preview || {}, calisma);
      }catch(err){
        kutu.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
      }
    });

    /* ★ Faz 161 — PDF transkript (OBS / e-Devlet): tarayıcıda okunur, hiçbir
       yere gönderilmez; çıkan metin kutuya yazılır ve aynı önizleme açılır. */
    const pdfBtn = $("#trPdfBtn"), pdfIn = $("#trPdf");
    if(pdfBtn && pdfIn){
      pdfBtn.addEventListener("click", () => pdfIn.click());
      pdfIn.addEventListener("change", async () => {
        const dosya = pdfIn.files && pdfIn.files[0];
        pdfIn.value = "";
        if(!dosya) return;
        const kutu = $("#trOnizleme");
        kutu.innerHTML = `<div class="empty">PDF okunuyor…</div>`;
        try{
          const b64 = await new Promise((ok, hata) => {
            const fr = new FileReader();
            fr.onload = () => ok(String(fr.result || ""));
            fr.onerror = () => hata(new Error("PDF dosyası okunamadı"));
            fr.readAsDataURL(dosya);
          });
          const r = await api("/api/transcript/pdf", {pdfBase64: b64});
          if(r.text) $("#trPaste").value = r.text;
          trOnizlemeCiz(r.preview || {}, calisma);
        }catch(err){
          kutu.innerHTML = `<div class="empty">${esc(err.message || err)}</div>`;
        }
      });
    }

    // ★ replace:true — ekrandaki liste TAM liste. 'çıkar' düğmesinin
    //   çalışması için gerekli; yoksa silinen ders DB'de kalırdı.
    $("#setupSave").addEventListener("click", () => save(() => api("/api/transcript", govde())));
  });
}

/* ---------- yapıştırma önizlemesi (ilk kullanıcı incelemesi A1) ----------
   ⚠️ Üç sayı AYRI: bulundu · atlandı · notu okunamadı. Tek bir "10 ders
   eklendi" satırı, atlanan 8 satırı ve okunamayan 2 notu gizliyordu. */
function trOnizlemeCiz(p, calisma = null){
  const kutu = $("#trOnizleme");
  if(!p.count && !(p.bad || []).length){
    kutu.innerHTML = `<div class="empty">bu metinde ders satırı bulunamadı</div>`;
    return;
  }
  const rozet = (n, ad, sinif) => n
    ? `<span class="ozet ${sinif || ""}"><b class="mono">${n}</b> ${ad}</span>` : "";
  kutu.innerHTML = `
    <div class="ozetler">
      ${rozet(p.count, "ders bulundu", "ok")}
      ${rozet(p.passed, "geçilmiş")}
      ${rozet(p.inProgress, "devam ediyor")}
      ${rozet(p.failed, "kalınmış")}
      ${rozet(p.badTotal, "satır atlandı", "kotu")}
      ${rozet(p.warningTotal, "notu okunamadı", "uyari")}
    </div>
    ${p.count ? `<div class="scroll" style="max-height:190px;margin-top:8px">
      <table class="trtable"><tbody>${(p.items || []).map(i => `<tr>
        <td><b class="mono">${esc(i.course)}</b></td>
        <td class="mono">${i.grade || (i.status === "IN_PROGRESS" ? "devam" : "—")}</td>
      </tr>`).join("")}</tbody></table>
      ${p.count > p.shown ? `<div class="hint">…ve ${p.count - p.shown} ders daha
        (hepsi eklenecek)</div>` : ""}
    </div>` : ""}
    ${(p.warnings || []).length ? `<div class="note" style="margin-top:8px">
      <b>Notu okunamayan satırlar</b> (başarılı, DD olarak sayıldı):
      <div class="hint">${p.warnings.map(esc).join("<br>")}</div></div>` : ""}
    ${(p.bad || []).length ? `<div class="note" style="margin-top:8px">
      <b>Atlanan satırlar</b> (ders kodu bulunamadı):
      <div class="hint mono">${p.bad.map(esc).join("<br>")}${
        p.badTotal > p.bad.length ? `<br>…+${p.badTotal - p.bad.length}` : ""}</div></div>` : ""}
    <button class="ghost primary" id="trUygula" style="margin-top:10px"
      ${p.count ? "" : "disabled"}>Bu ${p.count} dersi ekle</button>`;
  const btn = $("#trUygula");
  if(btn) btn.addEventListener("click", async () => {
    const tamam = await save(async () => {
      const bekleyen = calisma && calisma.bekleyen();     // Faz 72
      if(bekleyen) await api("/api/transcript", bekleyen);
      return api("/api/transcript/paste", {text: $("#trPaste").value, replace: false});
    });
    // Aynı görevde (tıklama araya giremeden): liste artık kaydedilen transkript.
    if(tamam && calisma) calisma.yenile();
  });
}

/* ---------- dönem kredi yükü (yönetmelik) ---------- */
/* ---------- İkinci anadaldan asgari yarıyıl kredisi ----------
   ÇAP/Yandal Yönergesi: 3. yarıyılda başlayan her yarıyıl en az 6, 5'te
   başlayan en az 9 kredilik dersi İKİNCİ ANADALDAN almak zorunda.

   ★ MADDE 17'deki banttan AYRI kural ve ikisi karıştırılmamalı:
     MADDE 17/1 → TOPLAM yük bandı (13–22); ÇAP öğrencisi MUAF.
     bu kural   → yalnız ikinci anadaldan alınacak TABAN.
   "ÇAP muaf" diye bunu da atlamak, öğrenciyi ÇAP'tan ilişik kesilmeye
   götürebilirdi. O yüzden ayrı bir panelde ve seçime göre CANLI hesaplanıyor.

   ★ İndirim OTOMATİK DEĞİL: yönerge "düşürülebilir" diyor, "düşürülür"
   demiyor. Tabanı sessizce yarıya çekmek, alınmamış bir FYK kararını
   alınmış varsaymak olurdu. Bir ÇARE olarak gösteriliyor. */
/* Yarıyıl tabanının bu dönemki durumu — renderFloor ve danışman özeti
   AYNI hesabı kullanıyor (Faz 61). Yalnız İKİNCİ programın kredileri. */
function tabanDurumu(F){
  const ikinci = picks().filter(p => p.cand.role !== "ANADAL");
  const kredi = +ikinci.reduce((a,p) => a + (p.cand.credits || 0), 0).toFixed(1);
  return {ikinci, kredi, ok: kredi + 1e-9 >= F.min, eksik: +(F.min - kredi).toFixed(1)};
}

/* ★ Faz 129 — bu dönem ikinci anadaldan ALINABİLECEK derslerin toplamı
   (aday havuzu: önşartı ve kredi eşiği tutan, açık şubesi olanlar; aynı
   yuvanın denk dersi ayrıca sayılmıyor). Tabanın karşılanıp
   karşılanamayacağının üst sınırı. */
function tabanArzi(){
  const gorulen = new Set(), dersler = [];
  (M().candidates || []).filter(c => c.role === "CAP").forEach(c => {
    const yuva = c.slotId || c.course;
    if(gorulen.has(yuva)) return;
    gorulen.add(yuva);
    dersler.push({course: c.course, credits: c.credits});
  });
  return {dersler, kredi: Math.round(10 * dersler.reduce((a, d) => a + (+d.credits || 0), 0)) / 10};
}

/* ---------- ★★ Faz 298 — bir kural tek satır ----------
   Kredi sınırı, akademik durum, ÇAP tabanı, bitirme, İngilizce ve staj
   telefonda alt alta 1700 px uzun açıklamaydı. Satırda adı, değeri ve
   çubuğu duruyor; açıklaması dokununca açılıyor. Bir şey eksik ya da
   yanlışsa satır açık geliyor (`acik`). Kullanıcının açıp kapattığı,
   sayfa yeniden çizilince de öyle kalıyor. */
const KURAL_ACIK = {};
document.addEventListener("click", e => {
  const s = e.target instanceof Element && e.target.closest(".kural>summary");
  const k = /** @type {HTMLDetailsElement | null} */ (s && s.parentElement);
  if(k) KURAL_ACIK[k.dataset.kural] = !k.open;
});
function kuralSatiri({anahtar, ad, deger, durum = "", oran = null, govde, acik = false, id = ""}){
  const ac = anahtar in KURAL_ACIK ? KURAL_ACIK[anahtar] : acik;
  return `<details class="kural ${durum}" data-kural="${anahtar}"${id ? ` id="${id}"` : ""}${ac ? " open" : ""}>
    <summary><span class="kuralad">${ad}</span> <span class="kuraldeger">${deger}</span>${oran === null ? ""
      : `<span class="kuralcubuk"><i style="width:${Math.max(2, Math.min(100, oran))}%"></i></span>`}</summary>
    <div class="kuralgovde">${govde}</div>
  </details>`;
}

function renderFloor(){
  const box = $("#floorBody");
  const F = DATA.secondFloor;
  if(!box) return;
  if(!F){ box.innerHTML = ""; return; }

  if(F.undeclared){
    box.innerHTML = kuralSatiri({anahtar: "taban", ad: "İkinci anadal dönem tabanı", deger: "hesaplanamıyor", acik: true,
      govde: `<div>
      <b>İkinci anadal yarıyıl tabanı hesaplanamamaktadır.</b>
      Yönerge, ÇAP'a 3. yarıyılda başlayan öğrenci için her dönem en az 6,
      5. yarıyılda başlayan öğrenci için en az 9 kredi şartı öngörmektedir;
      ancak başlanan yarıyıl belirtilmemiştir.
      ${LIVE
        ? `Bu bilgi “Dönem” düğmesinden girilebilir.`
        : `Bu bilgi <span class="mono">config/settings.toml</span> dosyasındaki
           <span class="mono">${esc(F.setting)}</span> alanına yazılabilir.`}</div>`});
    return;
  }

  const {ikinci, kredi, ok, eksik} = tabanDurumu(F);
  const R = F.relief;
  const indirimYeterMi = R && kredi + 1e-9 >= R.min;

  /* ★ Motor tabanı hiç karşılayamıyorsa bunu SÖYLÜYORUZ. Sessiz kalıp en
     yüksek puanlı programı sunmak, kullanıcıyı kayıt gününde şaşırtırdı. */
  const oneriler = M().schedules || [];
  const hicbiriOlmuyor = oneriler.length > 0 &&
    oneriler.every(s => (s.floorGaps || []).length);
  /* ★★ Faz 129 — SEBEP ARZ MI? (kullanıcının verisi: üç önerinin üçü de
     "TABAN ✗"; mesaj "arz, saat çakışması veya önşart" diye üç ihtimal
     sayıyordu. Oysa bu dönem alınabilecek BÜTÜN ÇAP dersleri 7,5 kredi —
     hiçbir program 9'a ulaşamaz.) Arz tabanın altındaysa bu ölçülüp yazılıyor. */
  const arz = tabanArzi();
  const arzYetmiyor = arz.kredi + 1e-9 < F.min;

  box.innerHTML = kuralSatiri({anahtar: "taban", ad: "İkinci anadal dönem tabanı", durum: ok ? "ok" : "eksik",
    deger: `<b class="mono">${kredi}</b> / ${F.min} kredi${F.verified ? "" : " <b>⚠</b>"}`,
    oran: F.min ? kredi / F.min * 100 : 0, acik: !ok, govde: `
    ${hicbiriOlmuyor ? `<div class="note" style="border-left-color:var(--warn)">${arzYetmiyor
      ? `<b>Bu dönem ikinci anadaldan alınabilecek derslerin tamamı
        ${arz.kredi} kredidir; taban ${F.min} kredi olduğundan hiçbir program
        tabanı karşılayamaz.</b> Alınabilecek dersler: ${arz.dersler.map(d =>
          `<span class="mono">${esc(d.course)}</span> (${d.credits})`).join(", ") || "yok"}.
        Açılmayan veya önşartı eksik dersler "Alınamayan dersler" bölümünde
        listelenmiştir. Tabanın indirilmesi için başvuru yapılabilir (aşağıda);
        dönem başında yeni şubeler de açılabilir.`
      : `<b>Bu dönem açılan derslerle tabanı karşılayan çakışmasız bir program
        bulunamamıştır.</b> İkinci anadaldan alınabilecek dersler toplam
        ${arz.kredi} kredi olduğu hâlde oluşturulan ${oneriler.length} öneriden
        hiçbiri ${F.min} krediye ulaşmamaktadır; sebep saat çakışması veya yük
        sınırıdır. Tabanın indirilmesi mümkündür (aşağıda). Danışmanınızla
        görüşmeniz önerilir.`}</div>` : ""}
    <div>
        ÇAP'a <b>${F.startTerm}.</b> yarıyılda başlandığından her dönem
        ikinci anadaldan en az <b class="mono">${F.min}</b> kredilik ders
        alınması gerekmektedir.
        <div class="meta">Bu kural, dönem kredi
          bandından (MADDE 17) ayrıdır; ÇAP öğrencisi kredi bandından muaftır,
          bu tabandan muaf değildir.</div>
        ${F.source ? `<div class="meta">${esc(F.source)}</div>` : ""}
    </div>
    ${ok ? "" : `<div class="note" style="border-left-color:var(--danger);margin-top:12px">
      <b>Seçili programda ikinci anadaldan ${kredi} kredi bulunmaktadır; taban ${F.min} kredidir.</b>
      ${eksik} kredi eksiktir.
      ${R ? `<div style="margin-top:6px">Yönerge, tabanın
        <b>${R.min}</b> krediye kadar indirilmesine izin vermektedir; ancak
        indirim <b>başvuru ile</b> yapılır:
        ${R.conditions.map(c => `<span class="chip credit"
          style="margin:0 4px 0 0">${esc(c)}</span>`).join("")}
        gereklidir${R.deadline ? `; son tarih: <b>${esc(R.deadline)}</b>` : ""}.
        ${indirimYeterMi
          ? `<b style="color:var(--ok)">İndirim onaylanırsa mevcut seçim
             yeterli olacaktır.</b>`
          : `İndirim onaylansa bile ${+(R.min - kredi).toFixed(1)} kredi
             daha gerekmektedir.`}</div>` : ""}
    </div>`}`});
}

function renderLoad(){
  const L = DATA.load;
  if(!L || !L.max){ $("#loadBody").innerHTML = ""; return; }
  const fix = LIVE && L.conflict
    ? `<button class="ghost" id="loadFix">Sınırı ${L.max} krediye düşür</button>` : "";
  $("#loadBody").innerHTML = kuralSatiri({anahtar: "sinir", ad: "Dönem kredi sınırı",
    deger: `${L.min ? "" : "en çok "}<b class="mono">${L.min ? L.min + "–" : ""}${L.max}</b> kredi${L.verified ? "" : " <b>⚠</b>"}`,
    durum: L.conflict ? "eksik" : "", acik: !!(L.conflict || L.noTranscript || L.noGrades), govde: `
        <div class="meta">
          ${L.noTranscript
            /* ★★ İnceleme B4 — Faz 26 kararının uygulanmamış yarısı.
               Transkript yokken GNO 0.00 bir ÖLÇÜM değil, veri yokluğu.
               "GNO'ndan hesaplandı" demek onu ölçülmüş gibi sunuyordu; üstelik
               sayı süs değil, motor gerçekten bu tavanla program kuruyor.
               ⚠️ Tavanı gizlemiyoruz — motor bir sayı kullanmak ZORUNDA.
               Söylediğimiz şey değişiyor: "hesaplandı" değil, "VARSAYILDI". */
            ? `transkript girilmedi; <b>en düşük band varsayıldı</b>:`
            : L.noGrades ? `harf notu girilmedi; <b>en düşük band varsayıldı</b>:`
            : (({"yönetmelik": "kullanılan değer (GNO'dan hesaplandı)",
                 "ayar": "elle ayarlanmış değer (settings.toml)",
                 "çağrı": "bu çalıştırmaya özel değer"}[L.limitSource] || "ayarlı değer") + ":")}
          <b class="mono">${L.declared || "—"}</b></div>
        ${L.noTranscript ? `<div class="note" style="margin-bottom:8px">
          <b>GNO bilinmemektedir</b>; başarılan dersler henüz girilmemiştir.
          Dersler girildiğinde kredi sınırı değişebilir.
          ${LIVE ? `<button class="ghost" data-setup="plan"
            style="margin-left:6px">Geçtiğiniz dersleri girin</button>` : ""}</div>` : ""}
        ${L.noGrades ? `<div class="note" style="margin-bottom:8px">
          <b>GNO bilinmemektedir.</b> Başarılan dersler girilmiş, ancak hiçbirinin
          harf notu girilmemiştir; notu bilinmeyen ders ortalamaya katılmaz. Notlar
          transkript yapıştırılarak girildiğinde kredi sınırı değişebilir.
          ${LIVE || window.__ITUCAP_API__ ? `<button class="ghost" data-setup="dersler"
            style="margin-left:6px">Transkript yapıştır</button>` : ""}</div>` : ""}
        ${L.reasons.map(r => `<div>· ${esc(r)}</div>`).join("")}
        ${L.source ? `<div class="meta">${esc(L.source)}</div>` : ""}
    ${L.conflict ? `<div class="note" style="border-left-color:var(--danger)">
      <b>Ayarlanan sınır (${L.declared}), yönetmeliğin izin verdiği değerden
      (${L.max}) yüksektir.</b> ${L.next ? `${L.next.max} krediye çıkmak için GNO ≥
      ${L.next.minGpa.toFixed(2)} gerekmektedir; mevcut GNO ${DATA.gpa.value.toFixed(2)}.` : ""}
      Program <b>${L.declared}</b> krediye kadar oluşturulmaktadır; bu durum
      kayıt sırasında reddedilebilir. ${fix}</div>` : ""}`})
    + (DATA.gpa && DATA.gpa.counted ? "" : akademikDurumHTML());      // GNO varsa onun altında (`renderGpa`)
  $("#loadBody").querySelectorAll("[data-setup]").forEach(b =>
    b.addEventListener("click", () => ({program: programDialog, donem: termDialog,
                                        plan: checklistDialog, tercih: tercihDialog,
                                        dersler: courseDialogSetup})[b.dataset.setup]()));
  const btn = $("#loadFix");
  if(btn) btn.addEventListener("click", async () => {
    btn.disabled = true; btn.textContent = "…";
    try{ applyState(await api("/api/maxload", {maxLoad: L.max})); }
    catch(err){ hataBildir(btn, err); }
  });
}

/* ---------- ★ Faz 166 — akademik durum (gözetim listesi, MADDE 21) ----------
   MADDE 17'nin 13–22 bandı "gözetim listesinde bulunmayan" öğrenciler için;
   listedekinin tavanı 18. Araç bu ayrımı hiç yapmıyordu: 1. sınıfta GNO'su
   1.80'in altındaki öğrenciye 22 kredilik program öneriyordu. Sınıf
   MADDE 15/1'den, planda tamamlanan krediyle (Faz 258). Her cümle ayrı öğe:
   çeviri katmanı cümleyi bütün görüyor. */
function akademikDurumHTML(){
  const S = DATA.standing;
  if(!S) return "";
  const f2 = v => Number(v).toFixed(2);
  const yakin = !S.gozetim && S.pay < 0.2;
  const satir = [];
  satir.push(`<p>${S.sinif}. sınıf için gözetim eşiği ${f2(S.esik)}; tahmini GNO ${f2(S.gpa)}.</p>`);
  if(S.gozetim){
    satir.push(`<p>Dönem kredi yükü en çok ${S.maxKredi} kredidir.</p>`);
    satir.push(`<p>Daha önce kalınan, şartlı geçilen ve önşartı sağlanan dersler yarıyıl gözetmeksizin alınabilir.</p>`);
    satir.push(`<p>GNO ${f2(S.esik)} üstüne çıkınca normal statüye dönülür.</p>`);
  }else{
    satir.push(`<p>Eşiğin ${f2(S.pay)} üstündesiniz.</p>`);
    if(yakin) satir.push(`<p>Eşiğe yakınsınız; bu dönemin notları durumu değiştirebilir.</p>`);
  }
  if(S.sonrakiEsik && S.gpa < S.sonrakiEsik) satir.push(
    `<p>${S.sinif + 1}. sınıfta eşik ${f2(S.sonrakiEsik)}; mevcut GNO bunun altındadır.</p>`);
  const K = DATA.sinif;
  satir.push(S.dayanak === "kredi" && K && K.kredi !== null
    ? `<p class="meta">Sınıf, planda tamamlanan krediden belirlenir (30, 60 ve 95 kredi); sizin krediniz ${K.kredi}. GNO transkriptten hesaplanan tahmindir.</p>`
    : `<p class="meta">Sınıf, beyan edilen ${S.yariyil}. yarıyıldan çıkarılmıştır. GNO transkriptten hesaplanan tahmindir.</p>`);
  if(S.source) satir.push(`<p class="meta">${esc(S.source)}</p>`);
  return kuralSatiri({anahtar: "durum", id: "akademikDurum", ad: "Akademik durum",
    deger: S.gozetim ? "gözetim listesi" : yakin ? "normal, eşiğe yakın" : "normal",
    durum: S.gozetim ? "eksik" : yakin ? "yakin" : "ok", acik: !!(S.gozetim || yakin), govde: satir.join("")});
}

/* ---------- GNO ---------- */
function renderGpa(){
  const g = DATA.gpa;
  if(!g || !g.counted){ $("#gpaBody").innerHTML = ""; return; }
  /* Eşikler AŞAMAYA göre gruplanıyor: başvuru / devam / mezuniyet.
     Yedisini tek sırada kırmızı kırmızı dizmek "yedi kuralda kaldın"
     izlenimi veriyordu; oysa mezuniyet eşiği bugünün sınavı değil.
     ok === null → henüz hesaplanamıyor; ✗ değil "—". */
  const STAGE = {basvuru: "Başvuru", devam: "Devam", mezuniyet: "Mezuniyet"};
  const style = t => t.ok === null
    ? "background:transparent;color:var(--ink-3);border-color:var(--border-strong)"
    : t.ok ? "background:var(--ok-soft);color:var(--ok)"
           : "background:transparent;color:var(--danger);border-color:currentColor";
  const mark = t => t.ok === null ? "—" : (t.ok ? "✓" : "✗");
  const esikler = g.thresholds.filter(t => !kayitliBasvuru(t));
  const groups = Object.keys(STAGE).filter(k => esikler.some(t => t.kind === k));
  const loose = esikler.filter(t => !groups.includes(t.kind));
  /* ★ Hangi PROGRAMIN kuralı olduğu yazıyor. ÇAP ve yandal aynı anda
     alınabiliyor ve eşikleri farklı maddelerden geliyor; etiketsiz
     gösterirsek biri öbürünün kuralı sanılır. 'genel' olanda etiket yok —
     ikisine de uygulanan kural. */
  const cokProgram = (DATA.seconds || []).length > 1;
  const chipOf = t => `
    <span class="cat" style="${style(t)}"
      title="${esc([t.note, t.why, t.source].filter(Boolean).join(" · "))}"
      >${cokProgram && t.scopeLabel ? `<b>${esc(t.scopeLabel)}</b> · ` : ""}
      ${esc(t.label)} ≥ ${t.min.toFixed(2)}
      ${mark(t)}${t.verified ? "" : " ⚠"}${t.tolerance ? " ¹" : ""}</span>`;
  const chips = groups.map(k => `
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px">
      <span class="eyebrow" style="min-width:74px">${STAGE[k]}</span>
      ${esikler.filter(t => t.kind === k).map(chipOf).join("")}
    </div>`).join("") + (loose.length ? `
    <div class="cats" style="margin-top:8px">${loose.map(chipOf).join("")}</div>` : "");
  const unverified = esikler.filter(t => !t.verified).length;
  const tolerated = esikler.filter(t => t.tolerance);
  const pending = esikler.filter(t => t.ok === null);
  const saglanan = esikler.filter(t => t.ok === true).length;
  /* Faz 298 — önce sayı; eşiklerin hepsi tutuyorsa haplar tek satıra iniyor.
     Ortalamayı eksik gösteren (kredisi ya da notu bilinmeyen) dersler açıkta. */
  $("#gpaBody").innerHTML = `
    <div class="gnobas">
      <div class="gnosayi"><b class="mono">${g.value.toFixed(2)}</b>
        <span><b>GNO (tahmini)</b>${bilgiDugmeHTML("gpaBilgi", "GNO açıklaması")}<br>
          <span class="meta">/ 4.00 · <span class="mono">${g.counted}</span> ders,
          <span class="mono">${g.credits}</span> kredi</span></span></div>
      <span class="kuralcubuk"><i style="width:${Math.min(100, g.value / 4 * 100)}%"></i></span>
      ${bilgiKutuHTML("gpaBilgi", "Transkriptten hesaplanmıştır; <b>OBS'deki resmî GNO değildir</b>. Kesin değer için OBS'ye başvurunuz.")}
    </div>
    ${g.noCredit.length || g.uncertain.length ? `<div class="note" style="margin-top:var(--sp-5)">
      ${g.noCredit.length ? `Kredisi bilinmeyen <b>${g.noCredit.length}</b> ders
        ortalamaya katılmadı (<span class="mono">${g.noCredit.slice(0,5).map(esc).join(", ")}</span>). ` : ""}
      ${g.uncertain.length ? `Notu girilmemiş <b>${g.uncertain.length}</b> ders
        ortalamaya katılmadı; GNO yalnızca notu bilinen derslerden hesaplanmıştır
        (önşart denetiminde bu dersler en düşük geçer not olan <b>DD</b> ile
        sayılır). ` : ""}</div>` : ""}
    ${akademikDurumHTML()}
    ${esikler.length ? kuralSatiri({anahtar: "esik", ad: "GNO eşikleri",
      deger: `<b class="mono">${saglanan}</b> / ${esikler.length} sağlanıyor`,
      durum: saglanan === esikler.length ? "ok" : esikler.some(t => t.ok === false) ? "yakin" : "", acik: saglanan < esikler.length,
      govde: `<div class="cats">${chips}</div>
    ${unverified || pending.length || tolerated.length || (g.conditional || []).length ? `<div class="esiknot">
      ${(g.conditional || []).length ? condText(g) : ""}
      ${pending.length ? `<b>${pending.length}</b> <span>eşik henüz hesaplanamamaktadır (—):</span>
        ${pending.map(t => `<span>${esc(t.why || t.label)}</span>`).join(" ")} ` : ""}
      ${tolerated.length ? `<b>¹</b> ${tolerated.map(t =>
        esc(t.label)).join(", ")}: yönerge, eşiğin altına bir defaya mahsus
        düşülmesine izin verir; ikinci kez düşülmesi durumunda kayıt silinir. ` : ""}
      ${unverified ? `Eşiklerden <b>${unverified}</b> tanesi mevzuattan
        <b>doğrulanmamıştır</b> (⚠ işaretli).${siteMi() ? "" : ` Teyit edildikten sonra
        <span class="mono">config/kurallar.toml</span> dosyasında
        <span class="mono">dogrulandi = true</span> olarak işaretlenebilir.`}` : ""}
    </div>` : ""}`}) : (g.conditional || []).length ? `<div class="note">${condText(g)}</div>` : ""}`;
}

