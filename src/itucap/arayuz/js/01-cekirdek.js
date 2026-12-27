const DATA = __DATA__;
const DAYS = ["Pzt","Sal","Çar","Per","Cum"];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* ★ Faz 193 — son JS hataları (geri bildirim teşhisi için; yalnız bellekte,
   ileti + dosya adı + satır; adresin sorgu kısmı atılıyor). */
const JS_HATALARI = [];
function jsHatasiKaydet(ileti, dosya, satir){
  const ad = String(dosya || "").split("?")[0].split("#")[0].split("/").pop();
  JS_HATALARI.push(`${String(ileti || "hata").slice(0, 200)}${ad ? ` (${ad}${satir ? ":" + satir : ""})` : ""}`);
  if(JS_HATALARI.length > 10) JS_HATALARI.shift();
}
window.addEventListener("error", e => jsHatasiKaydet(e.message, e.filename, e.lineno));
window.addEventListener("unhandledrejection", e =>
  jsHatasiKaydet("söz reddedildi: " + ((e.reason && e.reason.message) || e.reason)));
/* ★ FAZ 174 — Uzun açıklamaları gizleyip tek tıkla açan bilgi (i) düğmesi. */
const bilgiDugmeHTML = (id, etiket) => `<button type="button" class="ibtn" data-ibilgi="${esc(id)}"
  aria-expanded="false" aria-controls="${esc(id)}" aria-label="${esc(etiket || "Açıklamayı göster")}"
  title="${esc(etiket || "Açıklamayı göster")}">i</button>`;
const bilgiKutuHTML = (id, icerik) => `<div class="ikutu" id="${esc(id)}" hidden>${icerik}</div>`;
document.addEventListener("click", (e) => {
  const b = e.target && e.target.closest ? e.target.closest("[data-ibilgi]") : null;
  if(!b) return;
  if(b.closest("summary")){ e.preventDefault(); e.stopPropagation(); }
  const hedef = document.getElementById(b.dataset.ibilgi);
  if(!hedef) return;
  const ac = hedef.hidden;
  hedef.hidden = !ac;
  b.setAttribute("aria-expanded", String(ac));
});
document.addEventListener("keydown", (e) => {
  if(e.key !== "Escape") return;
  const a = document.activeElement;
  if(a && a.matches && a.matches("[data-ibilgi][aria-expanded='true']")){
    const h = document.getElementById(a.dataset.ibilgi);
    if(h){ h.hidden = true; a.setAttribute("aria-expanded", "false"); e.stopPropagation(); }
  }
});
/** Uzun ders adı: 40 harfte "…" ile kesilir (Faz 261; eskiden iz bırakmadan kesiliyordu). */
const kisaAd = (s) => { const a = String(s || ""); return a.length > 40 ? a.slice(0, 39).trimEnd() + "…" : a; };
const hhmm = (m) => String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
/* ★ Faz 111 — saati olmayan şubenin yazısı. Ek/sınırsız sınav şubesi (OBS
   öğretim yöntemi) bir ders değil, azami süreyi dolduranın sınav hakkı
   (2547 s. Kanun m. 44/c): saati "ilan edilmemiş" değil, HİÇ yok. */
const saatsizYazi = (sec, kip) => sec && sec.sinav ? sec.sinav
  : (kip === "kisa" ? "saat ilan edilmemiş" : "saati ilan edilmemiş");
/* ★ Faz 67 — DIŞ SİTEYE YÖNLENDİRME. Adresler tek yerde:
   `config.DIS_BAGLANTILAR` (→ DATA.links). Yeni sekmede açılır ve
   `noreferrer`: hangi sayfadan gelindiği (ve adres çubuğundaki paylaşım
   parametresi) karşı siteye gönderilmez. ↗ işareti, bağlantının aracın
   DIŞINA çıktığını gösterir. */
const disLink = (k, etiket, url) => {
  const L = (DATA.links || {})[k] || {};
  const u = url || L.url;
  if(!u) return etiket ? esc(etiket) : "";
  return `<a class="dislink" href="${esc(u)}" target="_blank" rel="noopener noreferrer"
    title="${esc([L.aciklama, "yeni sekmede açılır"].filter(Boolean).join(" · "))}">${
    esc(etiket || L.ad || u)}<span aria-hidden="true"> ↗</span></a>`;
};

/* ★★ FAZ 40 — ders başına TON basamağı.
   Rolün rengi sabit; bu yalnız `--soft`u hangi yöne, ne kadar kaydıracağımızı
   söylüyor. İki hedef de JETON: tema değişince ton kendiliğinden yeni
   paletten hesaplanıyor — renk JS'te PİŞİRİLMİYOR. (Tema düğmesi yeniden
   render ETMİYOR; pişmiş renk eski temada kalırdı.)

   ⚠️ Merdiven TAHMİNLE değil ÖLÇÜYLE seçildi (tools/ton_merdiveni.py). Üç
   taban birden tutuluyor, dört rolde ve İKİ temada:
     · yazı kontrastı  ≥ 4.5  (WCAG AA)          — ölçülen en kötü 4.67
     · zemin farkı ΔE  ≥ 0.035 (OKLab)           — ölçülen en kötü 0.039
       (blok, boş hücreden ayrılmalı; yoksa ton uğruna blok kayboluyor)
     · basamaklar arası ΔE en büyük olsun        — ölçülen en kötü 0.0174
   İlk denemede merdivenin yarısı `--ground` yönündeydi ve ÖLÇÜLDÜ: o üç
   basamak arası ΔE 0.006, yani GÖRÜNMÜYORDU — `--soft` koyu temada zaten
   `--ground`a çok yakın. Ayrıntı: docs/faz40-ders-tonlari.md */
const TON_BASAMAK = [
  ["soft",    0], ["ground", 38],
  ["accent",  5], ["accent",  9], ["accent", 15], ["accent", 19],
  ["accent", 23], ["accent", 29], ["accent", 33],
];
/* ⚠️ PLAN DIŞI dersin tonu YOK. Rengi gri (`--soft`=yüzey, `--accent`=--ink-3);
   gri bir aileden merdiven çıkarmak ölçüldü ve İKİ tabanı da düşürüyordu
   (yazı 4.39 — AA altı; zemin ΔE 0.021 — blok boş hücreden ayrılmıyor).
   Renksizlik burada zaten BİLGİ: bu ders hiçbir planın parçası değil. */
const TONSUZ_ROL = new Set(["PLAN_DISI"]);

/* ★★ FAZ 155 — DERS RENKLERİ: HER DERSE AYRI RENK, PROGRAMA AYRI AİLE.
   Kullanıcı (03.12.2026): "use another system than shading … coloring them by
   hot or cold colors to differentiate the majors". Faz 40'ın tonları rolün
   İÇİNDE açıklık basamaklarıydı; yan yana iki anadal dersi neredeyse aynı
   yeşildi. Artık (varsayılan "ders" kipi) her ders kendi tonunda (hue) ve
   program o tonun AİLESİNDEN okunuyor: anadal soğuk, ÇAP sıcak, yandal mor.
   Ailedeki ton sayısını aşan derslerde Faz 40 merdiveninden bir basamak
   ekleniyor. "program" kipi eski görünüm: rol rengi + tonlar.
   Aileler `tasarim.DERS_AILELERI`nde; her renk ölçüldü (yazı ≥4.5). */
const DERS_AILELERI = __DERS_AILELERI__;
const DERS_AILE_VARSAYILAN = __DERS_AILE_VARSAYILAN__;
const DERS_KAT = [null, ["accent", 19], ["ground", 38], ["accent", 33]];
const RENK_ROLLER = ["ANADAL", "CAP", "YANDAL"];
function renkAyari(){
  let a = {};
  try{ a = JSON.parse(localStorage_get("dersRenk") || "{}") || {}; }catch(e){ a = {}; }
  const aile = {...DERS_AILE_VARSAYILAN};
  const verilen = (a && a.aile) || {};
  RENK_ROLLER.forEach(r => { if(DERS_AILELERI[verilen[r]]) aile[r] = verilen[r]; });
  /* İki program aynı aileyi alamaz — bozuk/eski kayıtta varsayılana dön. */
  if(new Set(RENK_ROLLER.map(r => aile[r])).size < RENK_ROLLER.length)
    Object.assign(aile, DERS_AILE_VARSAYILAN);
  return {mod: a.mod === "program" ? "program" : "ders", aile};
}
function renkAyariUygula(){
  const a = renkAyari(), kok = document.documentElement;
  kok.setAttribute("data-renk-kip", a.mod);
  RENK_ROLLER.forEach(r => {
    if(a.aile[r] === DERS_AILE_VARSAYILAN[r]) kok.removeAttribute("data-aile-" + r.toLowerCase());
    else kok.setAttribute("data-aile-" + r.toLowerCase(), a.aile[r]);
  });
  return a;
}
let RENK = renkAyariUygula();
function renkAyariYaz(a){
  localStorage_set("dersRenk", JSON.stringify(a));
  RENK = renkAyariUygula();
}
/** Ailenin renk şeridi (lejant, ayar penceresi) — temayla dönen jetonlar. */
function aileSeridi(aile){
  const n = (DERS_AILELERI[aile] || {n: 0}).n;
  return `linear-gradient(90deg, ${Array.from({length: n}, (_, i) =>
    `var(--dr-${aile}-${i}) ${(i / n * 100).toFixed(0)}% ${((i + 1) / n * 100).toFixed(0)}%`).join(", ")})`;
}
function tonKapasite(rol){
  if(RENK.mod !== "ders" || !RENK.aile[rol]) return TON_BASAMAK.length;
  return DERS_AILELERI[RENK.aile[rol]].n * DERS_KAT.length;
}

/** Ders kodundan KARARLI tercih — aynı ders her açılışta aynı basamağı ister. */
function tonTercihi(kod, kapasite){
  let h = 0;
  const s = String(kod || "");
  for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % (kapasite || TON_BASAMAK.length);
}

/* Görünümdeki dersler için basamak dağıtımı. Tercih hash'ten gelir; o basamak
   AYNI ROLDE doluysa ileri sondalanır. Yani 9 basamak dolana kadar hiçbir iki
   ders aynı tona düşmüyor.
   ⚠️ Bedeli: hafta değişince çakışan derslerin tonu kayabiliyor. Kabul edildi,
   çünkü ton bir İPUCU — kimlik kodun kendisi, her blokta yazılı. */
let TON_HARITA = {};
function tonHaritaKur(kodRolCiftleri){
  TON_HARITA = {};
  const dolu = {};
  const gorulen = new Set();
  const liste = kodRolCiftleri
    .filter(([kod, rol]) => kod && !TONSUZ_ROL.has(rol))
    .filter(([kod]) => !gorulen.has(kod) && gorulen.add(kod))
    .sort((a, b) => a[0].localeCompare(b[0], "tr"));   // kararlı sıra
  liste.forEach(([kod, rol]) => {
    const alinan = dolu[rol] = dolu[rol] || new Set();
    const kap = tonKapasite(rol);
    /* Faz 155 — "ders" kipinde önce ailenin TONLARI dolsun (ilk n yuva),
       sonra açıklık basamakları: tercih ilk katta. */
    const ilk = RENK.mod === "ders" && RENK.aile[rol] ? DERS_AILELERI[RENK.aile[rol]].n : kap;
    /* Faz 155 — "ders" kipinde SIRAYLA: aile listesi atama sırasında
       dizildi (ilk dersler en uzak tonlar + farklı zemin katı). Hash
       tercihi ilk üç dersi yan yana iki tona düşürebiliyordu. */
    const tercih = ilk !== kap ? alinan.size % ilk : tonTercihi(kod, ilk);
    /* Sondalama önce AYNI KATTA boş ton arar, kat dolunca bir sonrakine
       geçer — üç ÇAP dersi üç ayrı tona düşsün, ikisi aynı tonun iki
       açıklığına değil (ölçüldü: ilk sürümde öyle oluyordu). */
    let i = tercih;
    for(let k = 0; k < kap; k++){
      i = Math.floor(k / ilk) * ilk + (tercih + k) % ilk;
      if(!alinan.has(i)) break;
    }
    alinan.add(i);
    TON_HARITA[kod] = i;
  });
}

/** Bloğa yapıştırılacak satır içi jetonlar. Renk DEĞİL: yön + oran — tema
    değişince tarayıcı yeni paletten yeniden hesaplıyor. */
function tonStil(kod, rol){
  if(TONSUZ_ROL.has(rol)) return "";
  if(RENK.mod === "ders" && RENK.aile[rol]){
    const aile = RENK.aile[rol], n = DERS_AILELERI[aile].n;
    const i = TON_HARITA[kod] !== undefined ? TON_HARITA[kod] : tonTercihi(kod, n);
    const kat = DERS_KAT[Math.floor(i / n) % DERS_KAT.length];
    return kat ? `--tonhedef:var(--${kat[0]});--tonoran:${kat[1]}%` : "";
  }
  const i = TON_HARITA[kod] !== undefined ? TON_HARITA[kod] % TON_BASAMAK.length : tonTercihi(kod);
  const [hedef, oran] = TON_BASAMAK[i];
  return hedef === "soft" ? ""
    : `--tonhedef:var(--${hedef});--tonoran:${oran}%`;
}

/** Faz 155 — "ders" kipinde dersin rengi: `data-dr="soguk-2"`. Renk
    jetonları CSS'te (`[data-dr=…]` kuralları), satır içinde değil — tema
    değişince tarayıcı yeniden çözüyor. */
function drOz(kod, rol){
  if(TONSUZ_ROL.has(rol) || RENK.mod !== "ders" || !RENK.aile[rol]) return "";
  const aile = RENK.aile[rol], n = DERS_AILELERI[aile].n;
  const i = TON_HARITA[kod] !== undefined ? TON_HARITA[kod] : tonTercihi(kod, n);
  return `data-dr="${aile}-${i % n}"`;
}

/* ★ FAZ 40 — AYNI DERSİN BÜTÜN SAATLERİ.
   Ton bir ipucu; bu onu KESİNLİĞE çeviriyor. Bir bloğun üzerine gelince ya
   da klavyeyle odaklanınca o dersin haftadaki bütün buluşmaları
   işaretleniyor — ızgarada ve gün listesinde aynı anda.

   ⚠️ İşaret RENK DEĞİL (çerçeve + hafif büyütme): renk körlüğünde de
   okunuyor ve tonun kendisiyle yarışmıyor. */
function esDersBagla(){
  const hepsi = () => document.querySelectorAll("#grid .blk[data-course], "
                                              + "#daylist .row[data-course]");
  const isaretle = (kod) => hepsi().forEach(el =>
    el.classList.toggle("esder", !!kod && el.dataset.course === kod));
  hepsi().forEach(el => {
    el.addEventListener("mouseenter", () => isaretle(el.dataset.course));
    el.addEventListener("mouseleave", () => isaretle(null));
    el.addEventListener("focus",      () => isaretle(el.dataset.course));
    el.addEventListener("blur",       () => isaretle(null));
  });
}

/* ★ B3 — dönem: ekranda okunur ad, ham kod ise ipucunda. Çözülemediyse
   ham kod yazıyor; uydurma bir dönem adı ham koddan çok daha kötü. */
const donemYazi = () => DATA.termLabel || DATA.term || "";

/* ★ C3 — YER. Sunucu ilan edilmemiş binayı artık BOŞ gönderiyor
   (eskiden "belirsiz" yazıyordu ve bir bina adı sanılıyordu; ölçüldü:
   3630 buluşmanın 1542'si böyle). Kod tek başına da bir yer değil —
   tam ad ipucunda.
   ★ Faz 56 — "yer yok" DEĞİL: kayıt gününde CRN'nin yanındaki "yer yok"
   KONTENJAN DOLU diye okunuyordu (ızgarada "15:30–18:29 yer yok · 22305").
   Kontenjanın dili "dolu / N boş"; derslik ilan edilmediyse bu yazıyor.
   Terminal (`recommend._building_label`) aynı sözü kullanıyor. */
/* ★★ Faz 93 — DERSLİK (kullanıcı isteği 25.09.2026: "sadece programa bakarak
   derslere gidilebilecek şekilde sınıfları gösterir misin"). Izgarada yalnız
   bina kodu ("MED") duruyordu; derslik veride vardı ama hiç gösterilmiyordu.
   Artık "MED D102". Derslik ilan edilmemişse yalnız bina yazılıyor ve ipucu
   bunu SÖYLÜYOR — uydurulmuyor. Yardımcılar buluşmanın kendisini alıyor
   (eski çağrılar için bina kodu da kabul). */
const _yerBina = (m) => typeof m === "string" ? m : ((m && m.building) || "");
const _yerSinif = (m) => (m && typeof m === "object" && m.room) || "";
const yerYazi = (m) => {
  const b = _yerBina(m), r = _yerSinif(m);
  return b ? (r ? `${b} ${r}` : b) : "yer bildirilmedi";
};
const yerBaslik = (m) => {
  const b = _yerBina(m), r = _yerSinif(m);
  if(!b) return "OBS'de yer bildirilmemiş";
  const ad = (DATA.buildings || {})[b];
  return `${ad ? `${b} — ${ad}` : b} · ${r ? `derslik ${r}` : "derslik OBS'de bildirilmemiş"}`;
};
/* Takvim dosyası için: "MED D102 — Maden Fakültesi". */
const yerTakvim = (m) => {
  const b = _yerBina(m), r = _yerSinif(m);
  if(!b) return "";
  const ad = (DATA.buildings || {})[b];
  return `${r ? `${b} ${r}` : b}${ad ? ` — ${ad}` : ""}`;
};
/* ★★ Faz 213 — HARİTA VE YOL TARİFİ. Derslik kodu ("EEB 5307") yeni
   öğrenciye bir yer söylemiyor; bina süreleri de (aşağıda AYAZAGA_YURUME_DK,
   KAMPUS_ULASIM_TABLOSU) hiç ölçülmemiş tahminler. Koordinat kaynağı
   (OSM) bu ortamdan okunamadığı için koordinat UYDURULMUYOR: harita bir
   ARAMA bağlantısı ("İTÜ Elektrik-Elektronik Fakültesi Ayazağa"), yol
   tarifi de iki aramanın arası. Gerçek süreyi harita servisi o anki
   trafiğe göre veriyor; araç kendi tahminini "tahmini" diye yazmaya devam.
   Katalogdaki bina adı ("İnşaat Binası") haritada tanınmayabildiği için
   çok kullanılan binalar haritadaki bilinen adlarıyla yazıldı. */
const BINA_HARITA_ADI = {
  EEB: "İTÜ Elektrik-Elektronik Fakültesi", INB: "İTÜ İnşaat Fakültesi",
  FEB: "İTÜ Fen-Edebiyat Fakültesi", MED: "İTÜ Merkezi Derslik Binası",
  MEDB: "İTÜ Gölet Derslik Binası", MEDC: "İTÜ Merkezi Derslik C Binası",
  MDB: "İTÜ Maden Fakültesi", KMB: "İTÜ Kimya-Metalurji Fakültesi",
  BBB: "İTÜ Bilgisayar ve Bilişim Fakültesi", UUB: "İTÜ Uçak ve Uzay Bilimleri Fakültesi",
  GDB: "İTÜ Gemi İnşaatı ve Deniz Bilimleri Fakültesi", SDKM: "İTÜ Süleyman Demirel Kültür Merkezi",
  MMB: "İTÜ Mimarlık Fakültesi Taşkışla", TMB: "İTÜ Türk Musikisi Devlet Konservatuvarı",
  ISB: "İTÜ İşletme Fakültesi Maçka", MSB: "İTÜ Maçka Silahhane Binası",
  MKB: "İTÜ Makina Fakültesi Gümüşsuyu", DZB: "İTÜ Denizcilik Fakültesi Tuzla",
  YDY: "İTÜ Yabancı Diller Yüksekokulu",
};
const HARITA_DISI = /^(undeclared|online|çevrimiçi)/i;
/* Saf: bina kodu + yerleşke → harita araması. Bilinmeyen bina: katalog adı
   + yerleşke; adı da yoksa null (kod tek başına aranırsa başka yer çıkar). */
function haritaSorgusu(bina, kampus, adlar){
  const kod = String(bina || "").trim();
  if(!kod || HARITA_DISI.test(kod)) return null;
  const yerleske = String(kampus || "").trim().split(/\s+/)[0] || "";
  const bilinen = BINA_HARITA_ADI[kod.toUpperCase()];
  if(bilinen) return yerleske && !bilinen.includes(yerleske) ? `${bilinen} ${yerleske}` : bilinen;
  const ad = (adlar || {})[kod];
  if(!ad) return null;
  return `İTÜ ${ad}${yerleske ? ` ${yerleske}` : ""}`;
}
/* Adresler config.DIS_BAGLANTILAR'da (Faz 67: arayüzde elle dış adres yok). */
const haritaAdresi = (k) => ((DATA.links || {})[k] || {}).url || "";
function haritaUrl(bina, kampus){
  const q = haritaSorgusu(bina, kampus, DATA.buildings);
  const kok = haritaAdresi("haritaAra");
  return q && kok ? kok + encodeURIComponent(q) : "";
}
/* Saf: iki yer arası yol tarifi. Aynı yerleşke → yürüyüş, değilse toplu
   taşıma. Biri bilinmiyorsa "". */
function yolTarifiUrl(a, b, adlar, kok){
  const qa = haritaSorgusu(a && a.bina, a && a.kampus, adlar);
  const qb = haritaSorgusu(b && b.bina, b && b.kampus, adlar);
  if(!qa || !qb || qa === qb || !kok) return "";
  const ka = String((a && a.kampus) || "").split(/\s+/)[0];
  const kb = String((b && b.kampus) || "").split(/\s+/)[0];
  const mod = ka && kb && ka !== kb ? "transit" : "walking";
  return kok + "&origin=" + encodeURIComponent(qa) +
    "&destination=" + encodeURIComponent(qb) + "&travelmode=" + mod;
}
const haritaLinkHTML = (m, etiket) => {
  const u = m ? haritaUrl(_yerBina(m), m.campus) : "";
  return u ? ` <a class="haritalink" href="${esc(u)}" target="_blank" rel="noopener noreferrer"
    title="${esc(yerYazi(m))} haritada (yeni sekmede)">${etiket || "Haritada aç"}</a>` : "";
};
const yolTarifiHTML = (a, b) => {
  const u = yolTarifiUrl(a, b, DATA.buildings, haritaAdresi("haritaYol"));
  return u ? ` <a class="haritalink" href="${esc(u)}" target="_blank" rel="noopener noreferrer"
    title="Gerçek süre harita servisinden, yeni sekmede">Yol tarifi</a>` : "";
};

let LBL = DATA.secondLabel || "ÇAP";
/* ★ ÇAP ve yandal aynı anda olabiliyor: başlıklar TEK programa göre
   yazıldığında öbürü yokmuş gibi görünüyordu. */
const SECONDS = () => DATA.seconds || [];
/* ★ Seçili ama planı bulunamayan ikinci programlar. Bunları hiç yazmamak,
   "kaydım gitmiş" sanılmasına yol açıyordu (yandal kodu bozulunca tam da
   bu oldu). Planı yok diye SEÇİM yok sayılmıyor. */
const SECONDS_YOK = () => DATA.secondsMissing || [];
/* ★ Zaten girilmiş programın BAŞVURU eşiği hiçbir yerde ölçüt değil: yandal
   öğrencisine "Yandal başvurusu ≥ 2.50 ✗" demek yanlış bir kaygı üretir.
   Faz 57–71'de dört yerde ayrı ayrı yazılmıştı ve GNO paneli atlanmıştı
   (Faz 72, gerçek sitede yandal öğrencisiyle görüldü); artık tek kural. */
const kayitliBasvuru = (t) => t.kind === "basvuru"
  && SECONDS().some(x => x.kind === t.scope);
const ikinciYazi = () =>
  [...SECONDS().map(x => ` · <b>${esc(x.program)}</b> ${esc(x.label)}`),
   ...SECONDS_YOK().map(x => ` · <b>${esc(x.program)}</b> ${esc(x.label)}` +
       ` <span class="uyari" title="Bu programın planı katalogda bulunamadı;` +
       ` ilerleme ve taban hesaplanamıyor.">planı yok</span>`)].join("");
/* Faz 155 — lejant program ADIYLA ("HTAE anadal", "BLG ÇAP") ve "ders"
   kipinde ailenin renk şeridiyle: tek nokta artık blokların rengini
   söylemiyor, çünkü her ders ayrı renkte. */
function lejantOgeleri(){
  const ogeler = [{role: "ANADAL", program: DATA.anadal || "", label: "anadal"},
                  ...SECONDS().map(x => ({role: x.role === "YANDAL" ? "YANDAL" : "CAP",
                                          program: x.program || "", label: x.label}))];
  return ogeler.map(o => {
    const rol = o.role === "ANADAL" ? "anadal" : o.role === "YANDAL" ? "yandal" : "cap";
    const renk = RENK.mod === "ders" ? aileSeridi(RENK.aile[o.role]) : `var(--${rol})`;
    return `<span class="dot${RENK.mod === "ders" ? " aile" : ""}"><i style="background:${renk}"></i>${
      o.program ? `<b>${esc(o.program)}</b> ` : ""}${esc(o.label)}</span>`;
  }).join("") + isaretLejanti();
}

function renkPenceresi(){
  const dlg = $("#renkDlg");
  const roller = [{role: "ANADAL", ad: `${DATA.anadal || ""} anadal`.trim()},
                  ...SECONDS().map(x => ({role: x.role === "YANDAL" ? "YANDAL" : "CAP",
                                          ad: `${x.program || ""} ${x.label}`.trim()}))];
  const ciz = () => {
    const a = renkAyari();
    $("#renkKip").querySelectorAll("button").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.kip === a.mod)));
    $("#renkAileler").innerHTML = roller.map(r => `<div class="renksatir">
      <span class="renkad">${esc(r.ad)}</span>
      <div class="radios" role="group" aria-label="${esc(r.ad)} renk ailesi">${
        Object.entries(DERS_AILELERI).map(([k, v]) => `<button type="button"
          data-rol="${r.role}" data-aile="${k}" aria-pressed="${a.aile[r.role] === k}"
          ><i class="aileornek" style="background:${aileSeridi(k)}"></i>${esc(v.ad)}</button>`).join("")}
      </div></div>`).join("");
    $("#renkAileler").querySelectorAll("button[data-aile]").forEach(b =>
      b.addEventListener("click", () => {
        const a2 = renkAyari(), rol = b.dataset.rol, yeni = b.dataset.aile;
        /* Aynı aile iki programda olamaz: yeni aileyi taşıyan program bu
           programın eski ailesini alıyor (yer değiştirme). */
        const sahibi = RENK_ROLLER.find(x => x !== rol && a2.aile[x] === yeni);
        if(sahibi) a2.aile[sahibi] = a2.aile[rol];
        a2.aile[rol] = yeni;
        renkAyariYaz(a2); ciz(); renkleriYenile();
      }));
  };
  if(!dlg.dataset.bagli){
    dlg.dataset.bagli = "1";
    $("#renkKip").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      renkAyariYaz({...renkAyari(), mod: b.dataset.kip}); ciz(); renkleriYenile();
    }));
    $("#renkSifirla").addEventListener("click", () => {
      renkAyariYaz({mod: "ders", aile: {...DERS_AILE_VARSAYILAN}}); ciz(); renkleriYenile();
    });
    dlg.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dlg.close()));
  }
  ciz();
  pencereAdiVer(dlg);
  dlg.showModal();
}
/* Renk değişince ızgara ve lejant yeniden çizilsin (seçim, kaydırma aynı). */
function renkleriYenile(){
  if(typeof render === "function") render();
}
document.addEventListener("click", ev => {
  if(ev.target.closest && ev.target.closest("[data-renkler]")) renkPenceresi();
});

function renderHeader(){
  LBL = DATA.secondLabel || "ÇAP";
  /* Faz 272 — parçalar ayrı `span`: Hat temasında her program kendi hattının
     renginde bir rozet. Metin eskisiyle aynı ("HTAE + BLG ÇAP · 2026-2027 Güz"). */
  const programlar = [DATA.anadal ? ["ANADAL", DATA.anadal] : null,
    ...SECONDS().map(s => [s.role, `${s.program} ${s.label}`])].filter(Boolean);
  $("#eyebrow").innerHTML = [
    programlar.map(([rol, ad]) => `<span class="prg" data-role="${esc(rol)}">${esc(ad)}</span>`).join(`<span class="prgara"> + </span>`),
    donemYazi() ? `<span class="donemi">${esc(donemYazi())}</span>` : ""].filter(Boolean).join(`<span class="prgara"> · </span>`);
  if(DATA.termLabel) $("#eyebrow").title = "OBS dönem kodu: " + DATA.term;
  /* ★ Başlıkta program adı YOK (kullanıcı isteği 23.08.2026): araç ÇAP'a
     özel değil, yandalda ve ÇAP'sız kullanımda da aynı araç. Hangi programa
     baktığın zaten üstteki eyebrow'da yazıyor.
     ⚠️ Başlık artık BURADAN YAZILMIYOR — şablonda duruyor ve tek kaynağı
     `ui.AD_*` sabitleri. JS'ten ezmek ikinci bir kaynak demekti. */
  /* ★ C6 — başlık artık anadalı da kapsıyor. */
  $("#blockTitle").textContent = "Alınamayan dersler";
  $("#tierTitle").textContent = "Kademeler";      // Faz 294: anadal da haritada
  $("#gen").textContent = veriTarihi();
  $("#kaynaklar").innerHTML = `<div><b>Veri kaynakları:</b> ders, şube ve kontenjan
      bilgileri ${disLink("ituHelperVeri", "İTÜ Helper açık veri reposundan")}; ders
      planları, denklikler ve not dağılımları ${disLink("obsPlan", "İTÜ OBS")}'den
      alınmaktadır.</div>
    <div class="yararli"><b>Yararlı bağlantılar:</b> <span class="baglar">${[
      /* ★ Faz 141 (denetim I9) — telefonda parantezli "İTÜ Helper (önşart
         zinciri, program oluşturucu)" satır ortasında kırılıyordu: "(" bir
         satırda, bağlantılar ötekinde. Her bağlantı kendi adıyla, ayraç
         telefonda gizli ve bağlantılar dokunma listesi. */
      disLink("kepler", "Kepler (ders kaydı)"), disLink("obsProgram"), disLink("obsPlan"),
      disLink("yonerge"), disLink("ituHelper"),
      disLink("ituHelperOnsart", "İTÜ Helper önşart zinciri"),
      disLink("ituHelperProgram", "İTÜ Helper program oluşturucu"),
    ].join('<span class="ayrac" aria-hidden="true"> · </span>')}</span></div>`;
  /* ★ Faz 54: sitede "bu dosya" YOK — notlar tarayıcıda. Yanlış yeri
     söylemek, neyin nerede durduğunu (ve neyin kaybolabileceğini) gizler. */
  $("#gizlilik").textContent = (DATA.load && DATA.load.noTranscript) ? ""
    : siteMi() ? "Notlarınız yalnızca bu tarayıcıda saklanır; tarayıcı verileri silindiğinde kaybolur. Yedek almanız önerilir (Ayar)."
    : "Bu dosya notlarınızı içerir; paylaşmayınız.";
  const gb = $("#geriBildirimBtn");                  // Faz 193
  if(gb) gb.onclick = () => geriBildirimDialog();
  renderVeriYasi();
  renderAyarHatasi();
  /* ★ Transkript yokken GNO da yok; "dönem yükü sınırı 35 kredi" o zaman
     hesaplanmış bir sayı değil, varsayılan. Bilinmeyeni bilinen gibi
     göstermemek için transkript gelene kadar yazılmıyor. */
  /* ★ Faz 26 — sayılar kurulumdan SONRA: "3417 açık şube · dönem yükü
     sınırı" siteye ilk giren için bağlamı olmayan bir jargon. Faz 247: aracın
     ne yaptığını karşılama kartı söylüyor, burada ikinci kez yazmıyor. */
  $("#subtitle").textContent = DATA.onboarding && DATA.onboarding.blocking
    ? ""
    : [
        `${DATA.lessonCount} açık şube`,
        DATA.load && DATA.load.noTranscript
          ? "dönem yükü sınırı: transkript girilince"
          : DATA.load && DATA.load.noGrades
          ? "dönem yükü sınırı: harf notları girilince"
          /* ★ Kaynağı da yaz (UX 27.08.2026): kullanıcı 30 ayarlayıp
             başlıkta 40 görünce "bozuk mu" diyor. Yönetmelik GNO'ya göre
             tavanı yükseltiyor (MADDE 17) ve bunu söylemeden göstermek,
             ayarıyla çelişen bir sayıyı açıklamasız bırakıyordu. Dönem
             etiketindeki "(beyan)/(tahmin)" ile aynı desen. */
          : `dönem yükü sınırı ${DATA.maxLoad} ${DATA.unitLabel}`
            + ({yönetmelik: DATA.standing && DATA.standing.gozetim
                  ? " (gözetim listesi)" : " (yönetmelik)",              // Faz 166
                ayar: "", çağrı: ""}[(DATA.load || {}).limitSource] || ""),
        DATA.donem ? `${DATA.donem}. dönem (${DATA.donemSource})` : "",
      ].filter(Boolean).join(" · ");
}

/* ---------- verinin yaşı (Faz 25/D3) ----------
   ★ "0/240" üç gün önceki veriyse yanıltıcı. Alt bilgide bir kez yazmak
   yetmiyordu; kontenjana bakılan HER yerde tarih var (doluluk çubuğunun
   `title`'ı, kayıt kontrolü) ve veri bayatladıysa üstte uyarı çıkıyor. */
/** ★★ FAZ 54 — Kontenjanın AİT OLDUĞU an: son tazeleme. Dört yer (alt bilgi,
    doluluk çubuğu, kayıt kontrolü, arz notu) `generatedAt`ı — sayfanın
    ÜRETİLDİĞİ anı — yazıyordu. Sitede sayfa her açılışta tarayıcıda
    üretiliyor: 23 gün önceki kontenjan "bugün 20:56 itibarıyla" görünüyordu,
    aynı sayfanın başı "23 gün önce tazelendi" derken. Faz 25/D3 bunu tepede
    düzeltmişti; bu dört yer eski damgada kalmıştı (doluluk çubuğunun yorumu
    bile "yaşsız bir gerçek gibi durmasın" diyordu). */
/** Statik site mi (tarayıcıda Python)? Tazeleme yok, veri tarayıcıda. */
/* ★★ FAZ 193 — GERİ BİLDİRİM / HATA BİLDİR (liste 09.12.2026, madde 5).
   Bir hata ancak kullanıcı geliştiriciyi bulursa duyuluyordu. Pencere,
   öğrencinin yazdığı açıklama + GÜVENLİ teşhis bilgisiyle önceden doldurulmuş
   bir GitHub issue açıyor (ya da metni kopyalıyor). Teşhiste NOT, TRANSKRİPT,
   DERS, CRN, PLAN YOK: sürüm, katalog tarihi, tarayıcı, ekran ve son JS
   hataları (yalnız ileti + dosya adı + satır). Gönderilecek metin pencerede
   olduğu gibi görünüyor; kullanıcı onu GitHub'da göndermeden önce de görüyor. */
function geriBildirimTeshis(){
  const A = DATA.dataAge || {};
  const kip = siteMi() ? "statik site" : (LIVE ? "yerel uygulama" : "dosya");
  const satir = [
    ["Kip", kip],
    ["Dönem", DATA.termLabel || DATA.term || "—"],
    ["Katalog", A.refreshedAt || (typeof veriTarihi === "function" && veriTarihi()) || "—"],
    ["Görünüm", typeof GORUNUM === "string" && GORUNUM ? GORUNUM : "—"],
    ["Dil", localStorage_get("dil") || "tr"],
    ["Tema", `${tasarimAdi()}, ${localStorage_get("tema") || "sistem"}`],
    ["Ekran", `${window.innerWidth}×${window.innerHeight} (dpr ${window.devicePixelRatio || 1})`],
    ["Tarayıcı", navigator.userAgent],
  ];
  const hatalar = JS_HATALARI.slice(-5).map(h => `- ${h}`);
  return satir.map(([k, v]) => `- ${k}: ${v}`).join("\n")
    + `\n\nSon JavaScript hataları:\n${hatalar.length ? hatalar.join("\n") : "- yok"}`;
}
function geriBildirimMetni(tur, aciklama){
  const baslik = tur === "hata" ? "Hata" : "Öneri";
  return `### ${baslik}\n\n${(aciklama || "").trim() || "(açıklama yazılmadı)"}\n\n`
    + `### Teşhis (otomatik; not, ders ve plan bilgisi içermez)\n\n${geriBildirimTeshis()}\n`;
}
function geriBildirimAdresi(tur, aciklama){
  const L = (DATA.links || {}).geriBildirim;
  if(!L || !L.url) return "";
  const ilk = (aciklama || "").trim().split("\n")[0].slice(0, 70);
  const baslik = `${tur === "hata" ? "Hata" : "Öneri"}: ${ilk || "(başlık)"}`;
  /* GitHub adresi ~8 KB'ta kesiliyor: gövde kırpılıyor, kopyala düğmesi tamını veriyor. */
  const govde = geriBildirimMetni(tur, aciklama).slice(0, 6000);
  return `${L.url}?title=${encodeURIComponent(baslik)}&body=${encodeURIComponent(govde)}`
    + (tur === "hata" ? "&labels=bug" : "&labels=enhancement");
}
function geriBildirimDialog(tur = "hata", aciklama = ""){
  openDialog(`
    <div class="eyebrow">Geri bildirim</div>
    <div class="basliksatir">
      <h2>Hata bildir / öneri gönder</h2>
      ${bilgiDugmeHTML("gbBilgi", "Geri bildirim açıklaması")}
    </div>
    ${bilgiKutuHTML("gbBilgi", "Bildirim, aracın GitHub sayfasında herkese açık bir kayıt (issue) olarak açılır; göndermek için bir GitHub hesabı gerekir. Hesabınız yoksa metni kopyalayıp geliştiriciye başka bir yoldan iletebilirsiniz.")}
    <div class="radios" role="group" aria-label="Bildirim türü" id="gbTur" style="margin:var(--sp-3) 0">
      <button type="button" data-tur="hata" aria-pressed="${tur === "hata"}">Hata</button>
      <button type="button" data-tur="oneri" aria-pressed="${tur !== "hata"}">Öneri</button>
    </div>
    <label class="field"><span>Ne oldu? Ne bekliyordunuz?</span>
      <textarea id="gbAciklama" rows="5" maxlength="3000"
        placeholder="Örn. Yol haritasında BLG 223E iki kez görünüyor.">${esc(aciklama)}</textarea></label>
    <p class="hint">Lütfen notlarınızı, öğrenci numaranızı veya adınızı yazmayınız; bildirim herkese açıktır.</p>
    <details class="gbonizleme"><summary>Gönderilecek metin</summary><pre id="gbOnizleme"></pre></details>
    <div class="toolbar" style="margin-top:var(--sp-3)">
      <a class="ghost primary" id="gbGonder" target="_blank" rel="noopener noreferrer">GitHub'da bildir</a>
      <button type="button" class="ghost" id="gbKopyala">Metni kopyala</button>
    </div>`);
  const ciz = () => {
    const a = $("#gbAciklama").value;
    $("#gbOnizleme").textContent = geriBildirimMetni(tur, a);
    const u = geriBildirimAdresi(tur, a);
    const g = $("#gbGonder");
    if(u) g.setAttribute("href", u); else g.hidden = true;
  };
  $("#gbTur").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    tur = b.dataset.tur;
    $("#gbTur").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    ciz();
  }));
  $("#gbAciklama").addEventListener("input", ciz);
  $("#gbKopyala").addEventListener("click", async () => {
    const metin = geriBildirimMetni(tur, $("#gbAciklama").value);
    try{ await navigator.clipboard.writeText(metin); say2("Metin panoya kopyalandı."); }
    catch(_){ say2("Kopyalanamadı; metni “Gönderilecek metin” bölümünden seçebilirsiniz."); }
  });
  ciz();
}

function siteMi(){
  return LIVE && DATA.canRefresh === false;
}
/* ★ Faz 56 — anlık görüntü damgası ISO olarak geliyordu ve "Ne değişti"
   onu olduğu gibi basıyordu: "2026-09-22T17:00:45 → 2026-09-23T17:00:45".
   Aracın her yerde kullandığı biçim `22.09.2026 17:00`. Çözülemeyen damga
   OLDUĞU GİBİ kalıyor — uydurma bir tarih ham damgadan kötü. */
function tarihYaz(ham){
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(ham || ""));
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : String(ham || "");
}
/** Şu an, bu cihazın saatiyle. `toISOString` UTC veriyor: danışman özeti ve
    program resmi üç saat geriyi yazıyordu (Faz 263). */
function simdiYazi(t = new Date()){
  const i = n => String(n).padStart(2, "0");
  return `${i(t.getDate())}.${i(t.getMonth() + 1)}.${t.getFullYear()} ${i(t.getHours())}:${i(t.getMinutes())}`;
}
/* ★★ FAZ 148 — YARIM KALAN TAZELEME (denetim I8). Bir kaynak son
   tazelemede alınamadıysa şeritte yazıyor: hangisi, eski verisi ne zamandan.
   Eskiden şube tarihi "bugün" derken öğretim planları haftalarca eski
   kalabiliyordu ve hiçbir yerde görünmüyordu. */
function dusenKaynaklar(){
  return (DATA.dataSources || []).filter(k => k.status === "fail");
}
function kaynakUyarisi(){
  const d = dusenKaynaklar();
  if(!d.length) return "";
  const parca = d.map(k => `${esc(k.label)} (${k.lastOk
    ? `${esc(k.lastOk)} tarihli eski veri kullanılıyor` : "hiç alınamadı"})`);
  return `<span class="veriyazi kaynakuyari" role="status">Son tazelemede alınamadı: ${
    parca.join("; ")}.${LIVE && !siteMi() ? " Ayrıntı için <span class=\"mono\">make refresh</span> çıktısındaki adım raporuna bakınız." : ""}</span>`;
}
function veriTarihi(){
  const A = DATA.dataAge;
  return A && A.raw ? A.raw : "tarihi bilinmeyen bir tazeleme";
}
function veriYasiMetni(){
  const A = DATA.dataAge;
  if(!A) return "veri tazeleme tarihi bilinmiyor";
  if(A.days === null) return `veri ${A.raw}`;
  const t = A.calendarDays;
  const g = t === 0 ? "bugün" : (t === 1 ? "dün" : `${t} gün önce`);
  return `şube/kontenjan verisi ${g} tazelendi (${A.raw})`;
}

/* ★★ FAZ 60 — ÇEVRİMDIŞI AÇILDIYSA SÖYLE (fikirler Y.8).
   Statik site artık cihazdaki kopyadan da açılıyor (`sw.js`). Kayıt günü
   bu hayat kurtarır — ama kontenjan sayısı kopyanın tazelendiği ana ait.
   Onu canlıymış gibi göstermek, bu aracın baştan beri yapmadığı şey:
   katalog kopyadan geldiyse ya da bağlantı yoksa şerit tarihiyle yazıyor.
   Yalnız statik sitede (`make app` her zaman canlı veriyle çalışıyor). */
function cevrimdisiDurumu(){
  const el = $("#cevrimdisiNot");
  if(!el) return;
  const kopya = !!window.__ITUCAP_ONBELLEK__;
  const agYok = !!window.__ITUCAP_API__ && navigator.onLine === false;
  el.hidden = !(kopya || agYok);
  if(el.hidden) return;
  el.innerHTML = `<b>${agYok ? "Bağlantı yok" : "Cihazdaki kopyadan açıldı"}</b>.
    Planınız, CRN'leriniz ve yedekleriniz kullanılabilir durumdadır; ancak ${esc(veriYasiMetni())}.
    Kontenjanlar değişmiş olabilir; <b>CRN'leri OBS'de doğrulayınız</b>.`;
}
addEventListener("online", cevrimdisiDurumu);
addEventListener("offline", cevrimdisiDurumu);

/* ---------- kısa bildirim ----------
   ★ Bölüm gizliyken sonucun yazılacağı bir yer gerekiyordu. `alert` iki
   sebeple olmaz: kip bir pencere açıp sayfayı kilitler, ve tarayıcı
   otomasyonunda tüm olayları durdurur. `aria-live` ile okuyucuya da gidiyor. */
let _bildirimZaman = null;
/* ★★ FAZ 51 — CANLI BÖLGE AÇILIŞTA VAR OLMALI.
   Ölçüldü: sayfada `aria-live` taşıyan HİÇBİR öğe yoktu; bölge ilk
   bildirimle birlikte, İÇİ DOLU olarak DOM'a giriyordu. Ekran okuyucular
   canlı bölgeyi önceden tanıyıp sonraki DEĞİŞİKLİĞİ duyuruyor; hazır
   metinle sonradan eklenen bir bölge çoğu okuyucuda hiç okunmuyor. Yani
   "kaydedildi", "tazeleme bu ortamda yapılamıyor" gibi bütün kısa
   bildirimler görme engelli kullanıcıya SESSİZ geçiyordu. */
function bildirimBolgesi(){
  let el = $("#bildirim");
  if(!el){
    el = document.createElement("div");
    el.id = "bildirim"; el.className = "bildirim";
    el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  return el;
}

/** @param {string} text  @param {() => void} [geri] verilirse "Geri al" düğmesi (Faz 291) */
function say2(text, geri){
  const el = bildirimBolgesi();
  el.textContent = text;
  if(geri){
    const b = document.createElement("button");
    b.type = "button"; b.className = "ghost mini"; b.textContent = "Geri al";
    b.addEventListener("click", () => { geri(); el.classList.remove("acik"); el.textContent = ""; });
    el.append(" ", b);
  }
  el.classList.add("acik");
  clearTimeout(_bildirimZaman);
  _bildirimZaman = setTimeout(() => el.classList.remove("acik"), 6000);
}

/* ★★ Faz 38 — planladığın dönemin notları ÇOKTAN AÇIKLANMIŞ.
   Takvimden tahmin etmiyoruz: OBS o dönem için dağılım yayınlamışsa dönem
   bitmiş demektir. `settings.term` büyük olasılıkla bir yıl geride.
   ⚠️ Sessizce düzeltmiyoruz — hangi dönemi planladığı kullanıcının beyanı;
   biz yalnız çelişkiyi gösteriyoruz. */
function gecmisDonemUyarisi(){
  const n = DATA.termGraded || 0;
  if(!n) return "";
  return ` · <b class="stale" title="Bu dönem için ${n} dersin not dağılımı
    yayımlanmıştır; dönem tamamlanmış görünmektedir.">⚠ ${
    esc(DATA.termLabel || DATA.term)} tamamlanmış görünüyor</b>`;
}

/* ★★ FAZ 186 — CANLI KONTENJAN (statik site). Katalog dönem başında
   yayımlanıyor; kayıt günü kontenjan dakikalar içinde değişiyor. itu-helper
   OBS Ders Programı'nı 5 dakikada bir tazeleyip `lessons.psv` olarak
   yayımlıyor (raw.githubusercontent.com, CORS açık). Düğmeye basınca
   tarayıcı dosyayı ALIYOR — OBS'ye ya da bize istek yok, notlarınız
   gönderilmiyor — ve motor yalnız kontenjan/yazılan sayısını katalogdaki
   şubelere yazıyor (`canli_kontenjan.uygula`). Kendiliğinden alınmıyor:
   istek kullanıcının bastığı anda gidiyor. Kayıt haftasında düğme öne
   çıkıyor. Programınızdaki bir şubede yer açıldıysa ya da şube dolduysa
   bildirim adıyla söylüyor. */
function kayitHaftasiMi(bugun){
  const k = gunKodu(bugun || new Date());
  return KAYIT_TAKVIMI.some(([a, b, ad]) => /kayd|ekle-bırak/.test(ad)
    && k >= gunKodu(new Date(tarihG(a).getTime() - 86400000)) && k <= b);
}
function canliKontenjanParcasi(){
  const L = DATA.liveSeats;
  let not;
  /* Saat şeritte (`veriYasiMetni`, Türkiye saati) yazıyor; burada tekrar yok. */
  if(L && L.durum === "tamam")
    not = `<span class="veriyazi sitenot">Kontenjan itu-helper'dan alınmıştır;
      OBS'den 5 dakikaya kadar geride olabilir.</span>`;
  else if(L && L.durum === "baska_donem")
    not = `<span class="veriyazi sitenot">itu-helper verisi başka bir döneme aittir;
      güncel kontenjan bilgisi ${disLink("obsProgram")} sayfasındadır.</span>`;
  else
    not = `<span class="veriyazi sitenot">Site dönem başında güncellenir;
         güncel kontenjan bilgisi ${disLink("obsProgram")} sayfasındadır.</span>`;
  const kayit = kayitHaftasiMi();
  const etiket = L && L.durum === "tamam" ? "kontenjanı yenile"
    : (kayit ? "Kayıt haftası: güncel kontenjanı al" : "güncel kontenjanı al");
  return not + `<button class="ghost ${kayit ? "primary " : ""}mini" id="veriCanli"
    title="Kontenjan, itu-helper'ın 5 dakikada bir OBS'den tazelediği dosyadan alınır.
Yalnız bu dosya indirilir; notlarınız ve planınız hiçbir yere gönderilmez.">${etiket}</button>`;
}
/** itu-helper dosyasını indirip motora işler; `canliKontenjan` özetini döner
    (`acilan`/`dolan` CRN listeleri). Faz 219 bildirimleri de bunu kullanıyor. */
async function canliKontenjanCek(){
  KONTENJAN.aliniyor = true; kontenjanAniYaz();                  // Faz 308
  try{
    /* Adres tek yerde: `canli_kontenjan.KAYNAK_URL` (Faz 67 kuralı). */
    const res = await fetch(DATA.liveSeatsSource, {cache: "no-store", credentials: "omit",
                                                  referrerPolicy: "no-referrer"});
    if(!res.ok) throw new Error(`itu-helper yanıtı ${res.status}`);
    const psv = await res.text();
    await bekleBoyansin();
    const r = await api("/api/kontenjan/canli", {psv, crn: picks().map(p => String(p.sec.crn))});
    /* Faz 262 — `koru`: yalnız kontenjan değişti. Onsuz ızgara 1. öneriye
       dönüyor, kaydedilmemiş değişiklikler siliniyordu (bildirimler açıkken
       beş dakikada bir). */
    applyState(r, {koru: true});
    const k = r.canliKontenjan || {};
    KONTENJAN.alinamadi = false;
    KONTENJAN.baskaDonem = k.durum === "baska_donem";
    if(k.degisen || !KONTENJAN.degisti) KONTENJAN.degisti = Date.now();
    return k;
  }catch(e){ KONTENJAN.alinamadi = true; throw e; }
  finally{ KONTENJAN.aliniyor = false; kontenjanAniYaz(); }
}
async function canliKontenjanAl(btn){
  if(!btn || btn.disabled) return;
  const geri = dugmeMesgul(btn, "Kontenjan alınıyor…");
  const benim = new Map(picks().map(p => [String(p.sec.crn), p.cand.course]));
  try{
    const k = await canliKontenjanCek();
    if(k.durum === "baska_donem"){
      say2("itu-helper verisi başka bir döneme aittir; kontenjan değiştirilmedi");
      return;
    }
    if(k.durum !== "tamam"){
      say2("Kontenjan dosyası boş geldi; kontenjan değiştirilmedi");
      return;
    }
    const acilan = (k.acilan || []).filter(c => benim.has(c)).map(c => benim.get(c));
    const dolan = (k.dolan || []).filter(c => benim.has(c)).map(c => benim.get(c));
    const izli = yerHaberIsle(k).filter(x => !benim.has(x.crn)).map(x => x.course);     // Faz 262
    const parca = [`Kontenjan güncellendi: ${k.degisen} şube değişti`];
    if(acilan.length) parca.push(`programınızda yer açıldı: ${acilan.join(", ")}`);
    if(dolan.length) parca.push(`programınızda dolan: ${dolan.join(", ")}`);
    if(izli.length) parca.push(`izlediğiniz derste yer açıldı: ${[...new Set(izli)].join(", ")}`);
    say2(parca.join("; "));
  }catch(err){
    say2("Güncel kontenjan alınamadı: " + (err.message || String(err)));
  }finally{
    geri();
  }
}

function renderVeriYasi(){
  const el = $("#veriYasi");
  if(!el) return;
  /* ★ D3'ün ikinci yarısı: "Veriyi tazele" düğmesi YALNIZCA "Ne değişti"
     bölümünün içindeydi. O bölüm artık karşılaştırılacak bir şey yoksa
     gizleniyor — düğme de onunla birlikte kaybolurdu. Tazeleme, verinin
     yaşını yazan satırın yanına taşındı: soruyu soran cümlenin yanında
     cevabı veren düğme. */
  /* ⚠️ Metin ve düğme AYRI parça (Faz 46): tek metin düğümü içine gömülü
     bir düğme dar ekranda cümlenin ortasında kalıyordu. */
  /* ★ Faz 54: sitede tazeleme YOK (katalog siteyle yayınlanıyor). Eskiden
     düğme duruyordu ve basınca "bu ortamda yapılamıyor" diyordu — hiç
     çalışmayacak bir düğme. Yerine neden eski olduğu yazıyor. */
  el.innerHTML = `<span class="veriyazi">${esc(veriYasiMetni())}</span>`
    + (siteMi() ? canliKontenjanParcasi()
       : LIVE ? `<button class="ghost mini" id="veriTazele">tazele</button>` : "")
    + gecmisDonemUyarisi() + kaynakUyarisi();
  el.classList.toggle("stale", !!(DATA.dataAge && DATA.dataAge.stale) || dusenKaynaklar().length > 0);
  veriCipCiz();                                                    // Faz 234
  const kb = $("#veriCanli");                                     // Faz 186
  if(kb) kb.addEventListener("click", () => canliKontenjanAl(kb));
  const b = $("#veriTazele");
  if(b) b.addEventListener("click", () => {
    const asil = $("#refreshBtn");
    if(asil) asil.click();
    else say2("tazeleme bu ortamda yapılamıyor");
  });
}

/* ★★ FAZ 234 — DURUM SATIRLARI TEK ÇİPTE (sadeleştirme listesi, madde 2).
   Üst çubukta iki satır vardı: "21 açık şube · dönem yükü sınırı 25 kredi
   (yönetmelik) · 5. dönem (beyan)" ve "şube/kontenjan verisi bugün
   tazelendi (13.12.2026 10:59) tazele". Her ziyarette bakılan şey yalnız
   verinin yaşı; gerisi gerektiğinde. Çip yaşı söylüyor, tıklayınca iki satır
   açılıyor. Uyarı varsa (veri bayat, kaynak alınamadı, dönem bitmiş) çip
   ⚠ ile ve uyarı renginde: uyarı gizlenmiyor, yalnız kısalıyor.
   Kayıt haftasında sitede satırlar AÇIK başlıyor: "güncel kontenjanı al"
   o hafta en çok basılan düğme. */
function veriCipMetni(){
  const A = DATA.dataAge;
  if(!A || !A.raw) return "Veri tarihi bilinmiyor";
  const saat = (String(A.raw).split(" ")[1] || "").slice(0, 5);
  const t = A.calendarDays;
  if(t === 0 && saat) return `Veri: bugün ${saat}`;
  if(t === 1 && saat) return `Veri: dün ${saat}`;
  if(typeof t === "number" && t > 1) return `Veri: ${t} gün önce`;
  return `Veri: ${A.raw}`;
}
let VERI_ACIK_KAYIT = false;
function veriPanelAc(acik){
  const h = document.querySelector("header"), c = $("#veriCip");
  if(!h || !c) return;
  h.toggleAttribute("data-veriacik", !!acik);
  c.setAttribute("aria-expanded", acik ? "true" : "false");
}
function veriCipCiz(){
  const c = $("#veriCip");
  if(!c) return;
  const yazi = $("#veriCipYazi"), u = c.querySelector(".vcuyari");
  if(yazi) yazi.textContent = veriCipMetni();
  const uyari = !!(DATA.dataAge && DATA.dataAge.stale) || dusenKaynaklar().length > 0 || !!DATA.termGraded;
  c.classList.toggle("stale", uyari);
  if(u) u.hidden = !uyari;
  if(!VERI_ACIK_KAYIT && siteMi() && kayitHaftasiMi()){
    VERI_ACIK_KAYIT = true;
    /* Faz 255: kaydı olan Bugün'le açıyor; kontenjan düğmesi oradaki kayıt kutusunda. */
    if(acilisGorunumu() === "schedSection") veriPanelAc(true);
  }
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  if(!t || !t.closest) return;
  if(t.closest("#veriCip")){
    veriPanelAc(!document.querySelector("header[data-veriacik]"));
    return;
  }
  /* Masaüstünde panel bir açılır kutu: dışına tıklayınca kapanıyor. */
  if(!t.closest("#veriOzet") && matchMedia("(min-width:701px)").matches
     && document.querySelector("header[data-veriacik]")) veriPanelAc(false);
});
document.addEventListener("keydown", ev => {
  if(ev.key === "Escape" && document.querySelector("header[data-veriacik]")){
    veriPanelAc(false);
    const c = $("#veriCip"); if(c) c.focus();
  }
});

/* ---------- bozuk ayar dosyası (Faz 25/D1) ----------
   ⚠️ Sessizce varsayılana düşmek, kullanıcıya başka bir bölümün raporunu
   doğru sandırırdı. Sayfa AÇILIYOR ama ne olduğunu ve nerede olduğunu
   tepede yazıyor. */
function renderAyarHatasi(){
  const el = $("#ayarHatasi");
  if(!el) return;
  const hata = DATA.settingsError;
  const uyari = DATA.settingsWarnings || [];
  el.hidden = !hata && !uyari.length;
  el.classList.toggle("yumusak", !hata && uyari.length > 0);
  if(hata){
    el.innerHTML = `<b>Ayar dosyası okunamadı; varsayılan ayarlar kullanılıyor.</b>
      <div class="mono" style="margin-top:4px">${esc(hata)}</div>
      <div style="margin-top:6px">Seçilen bölüm ve dönem <b>kullanılmamaktadır</b>.
        Dosyayı düzeltiniz veya seçimleri aşağıdan yeniden yapınız.</div>`;
    return;
  }
  if(!uyari.length) return;
  /* ★★ FAZ 53 — dosya OKUNUYOR ama bazı satırlar yanlış tabloda duruyor ve
     hiçbir şey yapmıyor. Kullanıcının kendi dosyasında ölçüldü:
     `cap_baslangic_yariyili` `[regulation]` altındaydı — yorum "3 ya da 5
     yaz" diyor, yazılsa yarıyıl tabanı UYGULANMIYOR ve kimse söylemiyordu.
     Fatal değil (sayfa doğru çalışıyor), o yüzden kırmızı değil. */
  const yer = (u) => u.tablo ? `[${esc(u.tablo)}]` : "ilk tablo başlığından önce";
  el.innerHTML = `<b>Ayar dosyasında okunmayan ${uyari.length === 1 ? "bir satır"
      : uyari.length + " satır"} bulunmaktadır.</b>
    <ul style="margin:6px 0 0;padding-left:20px">${uyari.map(u => `<li>
      <span class="mono">${esc(u.anahtar)}</span> ${yer(u)} altında — ${u.golge
        ? `araç <span class="mono">[student]</span> altındaki değeri kullanmaktadır;
           bu satır <b>etkisiz bir kopyadır</b>`
        : `araç bu satırı <b>okumamaktadır</b>; varsayılan değer geçerlidir`}.</li>`).join("")}</ul>
    <div style="margin-top:6px">Düzeltmek için bu satırları
      <span class="mono">config/settings.toml</span> dosyasında
      <span class="mono">[student]</span> başlığının altına taşıyınız veya siliniz.</div>`;
}

/* ★★ FAZ 238 — TELEFONDA ÜST ÇUBUK (sadeleştirme listesi, madde 6). Dört
   yazılı düğme (Ara, Kılavuz, EN, Tema) ad sütununu daraltıyor, dönem satırı
   iki satıra sarıyordu. Telefonda Ara ve Kılavuz simge; Tema ve dil "⋯"
   düğmesinin arkasında (açılınca aynı satırda beliriyor). Masaüstü aynı. */
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  const b = t && t.closest ? t.closest("#ustMenuBtn") : null;
  const h = document.querySelector("header");
  if(!h) return;
  if(!b){
    /* Menüden seçince ya da dışarı tıklayınca kapanıyor. */
    if(h.hasAttribute("data-ustmenu")){
      h.removeAttribute("data-ustmenu");
      const m = $("#ustMenuBtn"); if(m) m.setAttribute("aria-expanded", "false");
    }
    return;
  }
  const acik = !h.hasAttribute("data-ustmenu");
  h.toggleAttribute("data-ustmenu", acik);
  b.setAttribute("aria-expanded", acik ? "true" : "false");
});
/* Faz 271 — açık/koyu artık tema penceresinde (`10g-tema.js`); düğme onu açar. */
$("#theme").addEventListener("click", () => temaPenceresi());
/* Faz 130 — tarayıcı/durum çubuğu rengi SEÇİLİ temayı izlesin. `<meta
   theme-color>` sistem temasına göre iki tane; kullanıcı Tema düğmesiyle
   sistemin tersini seçtiyse çubuk sayfadan ayrı renkte kalıyordu.
   Faz 271 — renk, seçili temanın üst çubuğu (`ust`). */
const TASARIMLAR = __TASARIMLAR__, TASARIM_VARSAYILAN = "__TASARIM_VARSAYILAN__";
function tasarimAdi(){
  const k = document.documentElement.getAttribute("data-tasarim");
  return TASARIMLAR.some(t => t.id === k) ? k : TASARIM_VARSAYILAN;
}
function temaRenginiUygula(){
  const t = document.documentElement.getAttribute("data-theme"), T = TASARIMLAR.find(x => x.id === tasarimAdi());
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    const koyu = t ? t === "dark" : /dark/.test(m.getAttribute("media") || "");
    m.setAttribute("content", (koyu ? T.gece : T.gunduz).ust);
  });
}
temaRenginiUygula();


/* ★ Faz 230 — hoşgörülü arama. Aday listesi ve Ctrl+K paleti aynı kuralı
   kullanıyor:
   1. **Katlama:** küçük harf, Türkçe İ/ı, aksan yok, noktalama boşluk.
      "ogrenme" → "Öğrenme", "isletme" → "İşletme".
   2. **Tam eşleşme:** sorgunun her kelimesi metinde geçiyor ya da boşluksuz
      sorgu boşluksuz metinde geçiyor ("blg223" → "BLG 223E").
   3. **Yakın eşleşme** (yalnız tam eşleşme HİÇ yoksa): 4+ harfli her kelime
      metindeki bir kelimenin başına en çok 1 (8+ harfte 2) düzeltme
      uzaklığında ("termodnamik" → "Termodinamik"). 4 harften kısa kelime
      yine tam geçmeli: "ab" gibi kısa sorgular her şeyle eşleşmesin. */
function hosgorKatla(s){
  return String(s || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#]+/g, " ").trim();
}
/** Optimal string alignment (bitişik yer değiştirme 1 sayılır); `sinir`i
    aşınca erken çıkar ve sinir+1 döner. */
function duzeltmeMesafesi(a, b, sinir){
  if(Math.abs(a.length - b.length) > sinir) return sinir + 1;
  let iki = null, onceki = Array.from({length: b.length + 1}, (_, j) => j);
  for(let i = 1; i <= a.length; i++){
    const simdi = [i];
    let enAz = i;
    for(let j = 1; j <= b.length; j++){
      const m = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + m);
      if(iki && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, iki[j - 2] + 1);
      simdi.push(d);
      if(d < enAz) enAz = d;
    }
    if(enAz > sinir) return sinir + 1;
    iki = onceki; onceki = simdi;
  }
  return onceki[b.length];
}
function hosgorHazirla(q){
  const katli = hosgorKatla(q);
  return {kelimeler: katli ? katli.split(" ") : [], sikisik: katli.replace(/ /g, "")};
}
/** Kelimenin metindeki bir kelimenin BAŞINA (önek: yazmayı bitirmemiş
    olabilir) yakın olup olmadığı. */
function hosgorYakinKelime(w, metinKelimeleri){
  if(w.length < 4) return false;
  const sinir = w.length >= 8 ? 2 : 1;
  return metinKelimeleri.some(t => {
    if(t.length + sinir < w.length) return false;
    for(let n = Math.max(1, w.length - sinir); n <= Math.min(t.length, w.length + sinir); n++){
      if(duzeltmeMesafesi(w, t.slice(0, n), sinir) <= sinir) return true;
    }
    return false;
  });
}
/** "tam" | "yakin" | "". `katli` metnin `hosgorKatla`dan geçmiş hâli. */
function hosgorEslesme(hazir, katli){
  const {kelimeler, sikisik} = hazir;
  if(!kelimeler.length) return "tam";
  if(kelimeler.every(w => katli.includes(w))) return "tam";
  if(sikisik.length >= 3 && katli.replace(/ /g, "").includes(sikisik)) return "tam";
  const metinKelimeleri = katli.split(" ");
  return kelimeler.every(w => katli.includes(w) || hosgorYakinKelime(w, metinKelimeleri)) ? "yakin" : "";
}
/** Listeyi süzer: tam eşleşme varsa yalnız onlar, yoksa yakın eşleşmeler.
    Dönen: {liste, yakin}. `metinOf(oge)` katlanmamış arama metni. */
function hosgorSuz(ogeler, q, metinOf, onbellek){
  const hazir = hosgorHazirla(q);
  if(!hazir.kelimeler.length) return {liste: ogeler, yakin: false};
  const katliOf = (o) => {
    if(!onbellek) return hosgorKatla(metinOf(o));
    let k = onbellek.get(o);
    if(k === undefined){ k = hosgorKatla(metinOf(o)); onbellek.set(o, k); }
    return k;
  };
  const sonuc = ogeler.map(o => [o, hosgorEslesme(hazir, katliOf(o))]);
  const tam = sonuc.filter(([, e]) => e === "tam").map(([o]) => o);
  if(tam.length) return {liste: tam, yakin: false};
  const yakin = sonuc.filter(([, e]) => e === "yakin").map(([o]) => o);
  return {liste: yakin, yakin: yakin.length > 0};
}
