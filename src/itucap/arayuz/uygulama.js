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
  }).join("");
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
  const ikili = SECONDS().length > 1;
  $("#eyebrow").textContent = [DATA.anadal,
      ...SECONDS().map(s => `${s.program} ${s.label}`)].filter(Boolean).join(" + ")
    + (donemYazi() ? ` · ${donemYazi()}` : "");
  if(DATA.termLabel) $("#eyebrow").title = "OBS dönem kodu: " + DATA.term;
  /* ★ Başlıkta program adı YOK (kullanıcı isteği 23.08.2026): araç ÇAP'a
     özel değil, yandalda ve ÇAP'sız kullanımda da aynı araç. Hangi programa
     baktığın zaten üstteki eyebrow'da yazıyor.
     ⚠️ Başlık artık BURADAN YAZILMIYOR — şablonda duruyor ve tek kaynağı
     `ui.AD_*` sabitleri. JS'ten ezmek ikinci bir kaynak demekti. */
  /* ★ C6 — başlık artık anadalı da kapsıyor. */
  $("#blockTitle").textContent = "Alınamayan dersler";
  $("#tierTitle").textContent = ikili ? "Kademeler" : `${LBL} kademeleri`;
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
  if(gb) gb.onclick = geriBildirimDialog;
  renderVeriYasi();
  renderAyarHatasi();
  /* ★ Transkript yokken GNO da yok; "dönem yükü sınırı 35 kredi" o zaman
     hesaplanmış bir sayı değil, varsayılan. Bilinmeyeni bilinen gibi
     göstermemek için transkript gelene kadar yazılmıyor. */
  /* ★ Faz 26 — İLK SATIR ne olduğunu söylemeli, sayı dökmemeli.
     "3417 açık şube · dönem yükü sınırı: transkript girilince" siteye ilk
     giren için anlamsız: bağlamı olmayan bir jargon. Kurulum sürerken araç
     kendini tanıtıyor; kurulum bitince sayılar geri geliyor, çünkü o zaman
     bakılan şey onlar. */
  $("#subtitle").textContent = DATA.onboarding && DATA.onboarding.blocking
    ? "İTÜ'nün açık derslerinden çakışmasız haftalık program kurar — "
      + "önşart, kontenjan ve kredi tavanını denetleyerek."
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
    ["Tema", document.documentElement.dataset.tema || localStorage_get("tema") || "—"],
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
function geriBildirimDialog(){
  openDialog(`
    <div class="eyebrow">Geri bildirim</div>
    <div class="basliksatir">
      <h2>Hata bildir / öneri gönder</h2>
      ${bilgiDugmeHTML("gbBilgi", "Geri bildirim açıklaması")}
    </div>
    ${bilgiKutuHTML("gbBilgi", "Bildirim, aracın GitHub sayfasında herkese açık bir kayıt (issue) olarak açılır; göndermek için bir GitHub hesabı gerekir. Hesabınız yoksa metni kopyalayıp geliştiriciye başka bir yoldan iletebilirsiniz.")}
    <div class="radios" role="group" aria-label="Bildirim türü" id="gbTur" style="margin:var(--sp-3) 0">
      <button type="button" data-tur="hata" aria-pressed="true">Hata</button>
      <button type="button" data-tur="oneri" aria-pressed="false">Öneri</button>
    </div>
    <label class="field"><span>Ne oldu? Ne bekliyordunuz?</span>
      <textarea id="gbAciklama" rows="5" maxlength="3000"
        placeholder="Örn. Yol haritasında BLG 223E iki kez görünüyor."></textarea></label>
    <p class="hint">Lütfen notlarınızı, öğrenci numaranızı veya adınızı yazmayınız; bildirim herkese açıktır.</p>
    <details class="gbonizleme"><summary>Gönderilecek metin</summary><pre id="gbOnizleme"></pre></details>
    <div class="toolbar" style="margin-top:var(--sp-3)">
      <a class="ghost primary" id="gbGonder" target="_blank" rel="noopener noreferrer">GitHub'da bildir</a>
      <button type="button" class="ghost" id="gbKopyala">Metni kopyala</button>
    </div>`);
  let tur = "hata";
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

function say2(text){
  const el = bildirimBolgesi();
  el.textContent = text;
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
  return not + `<button class="${kayit ? "" : "ghost "}mini" id="veriCanli"
    title="Kontenjan, itu-helper'ın 5 dakikada bir OBS'den tazelediği dosyadan alınır.
Yalnız bu dosya indirilir; notlarınız ve planınız hiçbir yere gönderilmez.">${etiket}</button>`;
}
async function canliKontenjanAl(btn){
  if(!btn || btn.disabled) return;
  const geri = dugmeMesgul(btn, "Kontenjan alınıyor…");
  const benim = new Map(picks().map(p => [String(p.sec.crn), p.cand.course]));
  try{
    /* Adres tek yerde: `canli_kontenjan.KAYNAK_URL` (Faz 67 kuralı). */
    const res = await fetch(DATA.liveSeatsSource, {cache: "no-store", credentials: "omit",
                                                  referrerPolicy: "no-referrer"});
    if(!res.ok) throw new Error(`itu-helper yanıtı ${res.status}`);
    const psv = await res.text();
    await bekleBoyansin();
    const r = await api("/api/kontenjan/canli", {psv});
    applyState(r);
    const k = r.canliKontenjan || {};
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
    const parca = [`Kontenjan güncellendi: ${k.degisen} şube değişti`];
    if(acilan.length) parca.push(`programınızda yer açıldı: ${acilan.join(", ")}`);
    if(dolan.length) parca.push(`programınızda dolan: ${dolan.join(", ")}`);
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
  const kb = $("#veriCanli");                                     // Faz 186
  if(kb) kb.addEventListener("click", () => canliKontenjanAl(kb));
  const b = $("#veriTazele");
  if(b) b.addEventListener("click", () => {
    const asil = $("#refreshBtn");
    if(asil) asil.click();
    else say2("tazeleme bu ortamda yapılamıyor");
  });
}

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

$("#theme").addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme");
  const dark = cur ? cur === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const yeni = dark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", yeni);
  localStorage_set("tema", yeni);      // ★ sonraki açılışta bu tema açılsın
  temaRenginiUygula();
});
/* Faz 130 — tarayıcı/durum çubuğu rengi SEÇİLİ temayı izlesin. `<meta
   theme-color>` sistem temasına göre iki tane; kullanıcı Tema düğmesiyle
   sistemin tersini seçtiyse çubuk sayfadan ayrı renkte kalıyordu. */
function temaRenginiUygula(){
  const t = document.documentElement.getAttribute("data-theme");
  const renk = t === "dark" ? "__TEMA_GECE__" : t === "light" ? "__TEMA_GUNDUZ__" : "";
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    if(!m.dataset.ilk) m.dataset.ilk = m.getAttribute("content");
    m.setAttribute("content", renk || m.dataset.ilk);
  });
}
temaRenginiUygula();

/* ================= KURULUM: program · dönem · geçilen dersler =================
   Faz 8. Bu üç şey aracın en çok kullanılan işlemleri ama en zor işlemiydi —
   dosya düzenlemek gerekiyordu. Artık sayfadan yapılıyor.

   ★ `make ui` (statik dosya) ile açıldığında DATA.live yok: paneller salt
   okunur görünür ve nedenini yazar. Sunucusuz sahte bir "kaydet" düğmesi
   göstermek, kaydetmediğini gizlemek olurdu. */
let LIVE = !!DATA.live;
let SETUP = DATA.setup || null;

async function api(path, payload){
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
  boot(_acildi ? onceki : undefined);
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
  "tema", "dil", "izgaraYogunluk", "kayitDenetimKapali", "sade",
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
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `itucap-tarayici-yedek-${yedek.tarih.slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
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
  const bilinmeyen = Object.keys(yedek.yerel).filter(k => !YEDEK_YEREL_ANAHTARLAR.includes(k));
  if(bilinmeyen.length) throw new Error("yedekte beklenmeyen alan var: " + bilinmeyen.join(", "));
  for(const k of Object.keys(yedek.yerel)){
    if(typeof yedek.yerel[k] !== "string") throw new Error("yedekteki tarayıcı verisi bozuk");
  }
  return {yedek, ozet: {...yerelVeriOzet(yedek.yerel), tarih: yedek.tarih || ""}};
}
async function yerelVeriUygula(yedek){
  const yazilacak = {};
  YEDEK_YEREL_ANAHTARLAR.forEach(k => {
    try{
      if(typeof yedek.yerel[k] === "string"){
        localStorage.setItem("itucap." + k, yedek.yerel[k]);
        yazilacak[k] = yedek.yerel[k];
      }else{
        localStorage.removeItem("itucap." + k);
        yazilacak[k] = null;
      }
    }catch(e){ /* gizli sekme */ }
  });
  if(LIVE){
    try{ await api("/api/kv", {items: yazilacak}); }catch(e){ /* sessiz */ }
  }
  location.reload();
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
    </div>
    <div class="veriyedek" id="yerelVeriDurum" role="status" aria-live="polite"></div>
  </div>`;
}
function wireYerelVeriKutusu(){
  if(!$("#yerelVeriKutusu")) return;
  const durum = $("#yerelVeriDurum");
  const yb = $("#yerelSifreliBtn");
  if(yb) yb.addEventListener("click", () => sifreliAktarimDialog());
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
    <div class="veridugmeler">
      <button class="ghost" id="yedekIndir">Tam yedek indir</button>
      <button class="ghost" id="yedekSec">Yedekten yükle…</button>
      <button class="ghost" id="siteSifreliBtn" type="button">Şifreli QR / bağlantı</button>
    </div>
    <div class="verikalici" id="veriKalici"></div>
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
    let sonuc;
    try{ sonuc = await Y.oku(dosya); }
    catch(e){
      durum.innerHTML = `<span style="color:var(--danger)">Yüklenmedi: ${esc(e.message)}.</span>`;
      return;
    }
    /* ⚠️ Uygulamadan ÖNCE ne olacağı söyleniyor: yedek şimdiki verinin
       YERİNE geçiyor. Önce şimdikini indirmek tek tık. */
    const O = sonuc.ozet, simdi = SETUP ? SETUP.transcript.length : 0;
    durum.innerHTML = `<b>Bu yedek, mevcut verilerin yerine geçecektir.</b>
      Yedek: ${esc((O.tarih || "").slice(0, 10))} · ${esc(O.anadal || "bölüm yok")} ·
      <b>${Number(O.ders) || 0}</b> ders${yerelOzetParcalari(O)}. Mevcut: ${esc((SETUP && SETUP.anadalProgram) || "bölüm yok")} ·
      <b>${simdi}</b> ders.
      <div class="veridugmeler">
        ${simdi || (SETUP && SETUP.anadalProgram)
          ? `<button class="ghost" data-yedek="once">Önce mevcut verileri indir</button>` : ""}
        <button class="ghost primary" data-yedek="uygula">Yedeği yükle</button>
        <button class="ghost" data-yedek="vazgec">Vazgeç</button></div>`;
    const b = (k) => durum.querySelector(`[data-yedek="${k}"]`);
    if(b("once")) b("once").addEventListener("click", () => Y.indir());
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
      const n = await Y.indir();
      durum.textContent = `Tam yedek indirildi (${n} dosya + tarayıcı kayıtları). Dosya notlarınızı içerdiğinden güvenli bir yerde saklayınız.`;
    }catch(e){ hataBildir($("#yedekIndir"), e); }
  });
  $("#yedekSec").addEventListener("click", () => yedekDosyaSec(durum));
  const sb = $("#siteSifreliBtn");
  if(sb) sb.addEventListener("click", () => sifreliAktarimDialog());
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
      const q = anadalQ.value.trim().toLocaleLowerCase("tr");
      const secili = $("#fAnadal").value;
      const uyan = codes.filter(c => !q
        || label(c).toLocaleLowerCase("tr").includes(q) || c === secili);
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
    /* ★ Faz 97 — İngilizce eşiyle karşılanmış ÇAP/yandal dersi: tik KİLİTLİ,
       not seçimi yok. Tiklenebilseydi transkripte notsuz ikinci bir ders
       eklenirdi (bkz. server.plan_checklist). */
    return head + sl.options.map(o => o.via ? `
      <label class="ckrow ckvia" title="${esc(`${o.via} (${o.viaGrade || ""}) bu dersin İngilizce karşılığıdır; ÇAP/yandal gereksinimini karşılar. Ayrıca işaretlemeniz gerekmez.`)}">
        <input type="checkbox" checked disabled data-via="${esc(o.course)}">
        <span class="mono ckcode">${esc(o.course)}</span>
        <span class="ckname">${o.name ? esc(o.name.slice(0, 40)) : ""}</span>
        <span class="mono ckcr">${o.credits ?? "–"}</span>
        <span class="ckviayazi">✓ ${esc(o.via)} ile karşılandı</span>
      </label>` : `
      <label class="ckrow">
        <input type="checkbox" data-course="${esc(o.course)}"${
          state[o.course].taken ? " checked" : ""}>
        <span class="mono ckcode">${esc(o.course)}</span>
        <span class="ckname">${o.name ? esc(o.name.slice(0, 40))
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
        const res = await fetch("/api/courses?q=" + encodeURIComponent(q));
        const {results} = await res.json();
        const have = new Set(rows.map(r => r.course));
        $("#trHits").hidden = false;
        $("#trHits").innerHTML = results.length ? results.map(c => `
          <button class="hit" data-code="${esc(c.code)}" data-name="${esc(c.name || "")}"
            data-credits="${c.credits ?? ""}"${have.has(c.code) ? " disabled" : ""}>
            <span><b class="mono">${esc(c.code)}</b>
              <span class="meta"> ${esc((c.name || "").slice(0, 40))}</span></span>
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

function renderFloor(){
  const box = $("#floorBody");
  const F = DATA.secondFloor;
  if(!box) return;
  if(!F){ box.innerHTML = ""; return; }

  if(F.undeclared){
    box.innerHTML = `<div class="note" style="margin-top:12px">
      <b>İkinci anadal yarıyıl tabanı hesaplanamamaktadır.</b>
      Yönerge, ÇAP'a <b>3.</b> yarıyılda başlayan öğrenci için her dönem en az
      <b>6</b>, <b>5.</b> yarıyılda başlayan öğrenci için en az <b>9</b> kredi
      şartı öngörmektedir; ancak başlanan yarıyıl belirtilmemiştir.
      ${LIVE
        ? `Bu bilgi <b>Dönem</b> düğmesinden girilebilir.`
        : `Bu bilgi <span class="mono">config/settings.toml</span> dosyasındaki
           <span class="mono">${esc(F.setting)}</span> alanına yazılabilir.`}</div>`;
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

  box.innerHTML = `
    ${hicbiriOlmuyor ? `<div class="note" style="margin-top:12px;
        border-left-color:var(--warn)">${arzYetmiyor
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
    <div class="gauge" style="margin-top:14px;padding-top:14px;
         border-top:1px solid var(--border)">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${ok ? "ok" : ""}"
          style="width:${Math.min(100, F.min ? kredi / F.min * 100 : 0)}%"></i></div>
        <div class="gaugelabel"><b class="mono" style="font-size:var(--fs-base)">${kredi}</b>
          / ${F.min} kredi ${F.verified ? "" : "<b>⚠</b>"}
          <span style="color:var(--ink-3)">— ${esc(LBL)} tarafından</span></div>
      </div>
      <div style="flex:2;min-width:250px;font-size:var(--fs-md);color:var(--ink-2)">
        <b>İkinci anadaldan yarıyıl tabanı.</b>
        ÇAP'a <b>${F.startTerm}.</b> yarıyılda başlandığından her dönem
        ikinci anadaldan en az <b class="mono">${F.min}</b> kredilik ders
        alınması gerekmektedir.
        <div style="color:var(--ink-3);margin-top:4px">Bu kural, dönem kredi
          bandından (MADDE 17) ayrıdır; ÇAP öğrencisi kredi bandından muaftır,
          bu tabandan muaf değildir.</div>
        ${F.source ? `<div style="color:var(--ink-3)">${esc(F.source)}</div>` : ""}
      </div>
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
    </div>`}`;
}

function renderLoad(){
  const L = DATA.load;
  if(!L || !L.max){ $("#loadBody").innerHTML = ""; return; }
  const fix = LIVE && L.conflict
    ? `<button class="ghost" id="loadFix">Sınırı ${L.max} krediye düşür</button>` : "";
  $("#loadBody").innerHTML = `
    <div class="gauge" style="margin-bottom:12px">
      <div class="gaugebar" style="max-width:230px">
        <div class="gaugelabel" style="margin-top:0">
          ${L.min ? "" : "en çok "}<b class="mono" style="font-size:var(--fs-base)">${L.min ? L.min + "–" : ""}${L.max}</b>
          kredi ${L.verified ? "" : "<b>⚠</b>"}</div>
        <div class="gaugelabel" style="color:var(--ink-3)">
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
      </div>
      <div style="flex:2;min-width:250px;font-size:var(--fs-md);color:var(--ink-2)">
        ${L.noTranscript ? `<div class="note" style="margin-bottom:8px">
          <b>GNO bilinmemektedir.</b> Aşağıdaki gerekçelerde yer alan “GNO 0.00”
          hesaplanmış bir değer <b>değildir</b>; başarılan dersler henüz
          girilmemiştir. Dersler girildiğinde kredi sınırı değişebilir.
          ${LIVE ? `<button class="ghost" data-setup="plan"
            style="margin-left:6px">Dersleri girin</button>` : ""}</div>` : ""}
        ${L.noGrades ? `<div class="note" style="margin-bottom:8px">
          <b>GNO bilinmemektedir.</b> Başarılan dersler girilmiş, ancak hiçbirinin
          harf notu girilmemiştir; notu bilinmeyen ders ortalamaya katılmaz. Aşağıdaki
          gerekçelerde yer alan “GNO 0.00” hesaplanmış bir değer <b>değildir</b>. Notlar
          transkript yapıştırılarak girildiğinde kredi sınırı değişebilir.
          ${LIVE || window.__ITUCAP_API__ ? `<button class="ghost" data-setup="dersler"
            style="margin-left:6px">Transkript yapıştır</button>` : ""}</div>` : ""}
        ${L.reasons.map(r => `<div>· ${esc(r)}</div>`).join("")}
        ${L.source ? `<div style="color:var(--ink-3);margin-top:4px">${esc(L.source)}</div>` : ""}
      </div>
    </div>
    ${L.conflict ? `<div class="note" style="border-left-color:var(--danger)">
      <b>Ayarlanan sınır (${L.declared}), yönetmeliğin izin verdiği değerden
      (${L.max}) yüksektir.</b> ${L.next ? `${L.next.max} krediye çıkmak için GNO ≥
      ${L.next.minGpa.toFixed(2)} gerekmektedir; mevcut GNO ${DATA.gpa.value.toFixed(2)}.` : ""}
      Program <b>${L.declared}</b> krediye kadar oluşturulmaktadır; bu durum
      kayıt sırasında reddedilebilir. ${fix}</div>` : ""}
    ${akademikDurumHTML()}`;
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
   yönetmelikte tanımlı değil; beyan edilen yarıyıldan çıkarılıyor ve bu
   yazılıyor. Her cümle ayrı öğe: çeviri katmanı cümleyi bütün görüyor. */
function akademikDurumHTML(){
  const S = DATA.standing;
  if(!S) return "";
  const f2 = v => Number(v).toFixed(2);
  const yakin = !S.gozetim && S.pay < 0.2;
  const satir = [];
  satir.push(`<p class="addurum"><b>${S.gozetim ? "Gözetim listesindesiniz" : "Akademik durum: normal"}</b></p>`);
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
  satir.push(`<p class="meta">Sınıf, beyan edilen ${S.yariyil}. yarıyıldan çıkarılmıştır. GNO transkriptten hesaplanan tahmindir.</p>`);
  if(S.source) satir.push(`<p class="meta">${esc(S.source)}</p>`);
  return `<div class="note akademikdurum${S.gozetim ? " gozetimde" : yakin ? " yakin" : ""}"
    id="akademikDurum">${satir.join("")}</div>`;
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
  $("#gpaBody").innerHTML = `
    <div class="gauge" style="margin-bottom:14px;padding-bottom:14px;
         border-bottom:1px solid var(--border)">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i style="width:${Math.min(100, g.value / 4 * 100)}%"></i></div>
        <div class="gaugelabel"><b class="mono" style="font-size:var(--fs-base)">${g.value.toFixed(2)}</b>
          / 4.00 · <span class="mono">${g.counted}</span> ders,
          <span class="mono">${g.credits}</span> kredi</div>
      </div>
      <div style="flex:2;min-width:250px;font-size:var(--fs-md);color:var(--ink-2)">
        <div style="display:flex;align-items:center;gap:var(--sp-2)">
          <b>GNO (tahmini)</b>
          ${bilgiDugmeHTML("gpaBilgi", "GNO açıklaması")}
        </div>
        ${bilgiKutuHTML("gpaBilgi", "Transkriptten hesaplanmıştır; <b>OBS'deki resmî GNO değildir</b>. Kesin değer için OBS'ye başvurunuz.")}
        <div class="cats" style="margin-top:8px">${chips}</div>
      </div>
    </div>
    ${g.partial || unverified || (g.conditional || []).length
      ? `<div class="note" style="margin-bottom:14px">
      ${g.noCredit.length ? `Kredisi bilinmeyen <b>${g.noCredit.length}</b> ders
        ortalamaya katılmadı (<span class="mono">${g.noCredit.slice(0,5).map(esc).join(", ")}</span>). ` : ""}
      ${g.uncertain.length ? `Notu girilmemiş <b>${g.uncertain.length}</b> ders
        ortalamaya katılmadı; GNO yalnızca notu bilinen derslerden hesaplanmıştır
        (önşart denetiminde bu dersler en düşük geçer not olan <b>DD</b> ile
        sayılır). ` : ""}
      ${(g.conditional || []).length ? condText(g) : ""}
      ${pending.length ? `<b>${pending.length}</b> eşik henüz hesaplanamamaktadır
        (—): ${pending.map(t => esc(t.why || t.label)).join(" ")} ` : ""}
      ${tolerated.length ? `<b>¹</b> ${tolerated.map(t =>
        esc(t.label)).join(", ")}: yönerge, eşiğin altına bir defaya mahsus
        düşülmesine izin verir; ikinci kez düşülmesi durumunda kayıt silinir. ` : ""}
      ${unverified ? `Eşiklerden <b>${unverified}</b> tanesi mevzuattan
        <b>doğrulanmamıştır</b> (⚠ işaretli). Teyit edildikten sonra
        <span class="mono">config/kurallar.toml</span> dosyasında
        <span class="mono">dogrulandi = true</span> olarak işaretlenebilir.` : ""}
    </div>` : ""}`;
}

/* ★★ FAZ 57 — GNO HEDEFİ: "eşikte kalmak için bu dönem kaç ortalama?"
   Eşik çipleri bugünü söylüyordu (✓/✗); asıl soru yarındı: ÇAP'a devam
   2.50 isteyen öğrenci 2.61'deyken bu dönem 21 kredi alırsa kaça kadar
   düşebilir? Cevap bir TAHMİN değil (fikirler.md "GNO'n şu kadar olur"u
   reddediyor — alacağın nottan bağımsız sayı): alacağın notun EŞİĞİ.
     gereken = (hedef × (C' + T) − P') / T
   C', P': ortalamaya giren kredi ve puan; tekrar alınan dersin ESKİ notu
   çıkarılmış (İTÜ'de son not geçerli, Faz 9). T: programdaki kredi.
   ⚠️ Puan toplamı Python'dan yuvarlanmadan geliyor (`gpa.points`);
   value × credits 2 haneli yuvarlamayı gereken ortalamaya taşırdı. */
const HARF_PUAN = [["FF",0],["DD",1],["DD+",1.25],["DC",1.5],["DC+",1.75],["CC",2],
  ["CC+",2.25],["CB",2.5],["CB+",2.75],["BB",3],["BB+",3.25],["BA",3.5],["BA+",3.75],["AA",4]];
function gnoHedefleri(){
  const g = DATA.gpa, out = [], gor = new Map();
  /* ★ Faz 58: anahtar TABAN + eşik. Faz 57'de yalnız eşikti; ÇAP'ın kendi
     ortalaması (2.00) ile genel mezuniyet (2.00) aynı satıra birleşirdi —
     iki ayrı ortalamanın iki ayrı şartı. */
  /* `donemlik`: yalnız bu dönemin sonucuna bağlı hedef (dönem kredi sınırı);
     mezuniyete kadar kalan dersler satırı ona anlamsız, gösterilmiyor. */
  const ekle = (min, ad, taban, donemlik = false) => {
    const k = taban + ":" + min.toFixed(2);
    if(gor.has(k)){ const h0 = gor.get(k); h0.adlar.push(ad);
      h0.donemlik = h0.donemlik && donemlik; return; }
    const h = {min, adlar: [ad], taban, donemlik};
    gor.set(k, h); out.push(h);
  };
  /* Zaten girilmiş programın BAŞVURU eşiği hedef değil: ÇAP öğrencisine
     "ÇAP başvurusu için 3.71 gerekir" demek yanlış bir kaygı üretirdi. */
  (g.thresholds || []).filter(t => t.basis === "genel" && t.min > 0 && !kayitliBasvuru(t))
    .forEach(t => ekle(t.min, t.label, "genel"));
  const L = DATA.load;
  if(L && L.next && L.next.minGpa) ekle(L.next.minGpa,
    `dönem sınırının ${L.next.max} krediye çıkması`, "genel", true);
  if((g.secondGpa || []).length)
    (g.thresholds || []).filter(t => t.basis === "ikinci anadal" && t.min > 0)
      .forEach(t => ekle(t.min, t.label, "ikinci"));
  return out.sort((a, b) => (a.taban === "ikinci") - (b.taban === "ikinci") || a.min - b.min);
}
/* Bir ortalamanın bu dönemki hesabı: C', P' tekrar alınan dersin eski notu
   düşülmüş kredi ve puan; T bu ortalamaya giren programdaki kredi. */
function gnoTabani(C0, P0, secili){
  const g = DATA.gpa;
  const T = secili.reduce((a, p) => a + p.cand.credits, 0);
  const tekrar = secili.filter(p => (g.retake || {})[p.cand.course])
    .map(p => ({course: p.cand.course, ...g.retake[p.cand.course]}));
  const C = C0 - tekrar.reduce((a, r) => a + r.credits, 0);
  const P = P0 - tekrar.reduce((a, r) => a + r.points, 0);
  return {T, C, P, tekrar};
}
/* ★★ FAZ 69 — MEZUNİYETE KADAR KALAN BÜTÜN DERSLERDE gereken ortalama.
   Kullanıcı: "eşikler için gereken dönem ortalamasının dışında kalan bütün
   derslerden gereken dönem ortalamasını da hesaplayıp gösterir misin".
   Taban sunucudan (`gpa.remaining`, yol haritasıyla aynı kalan dersler):
   T = kalan kredi; C, P = bugünkü ortalamanın kredisi/puanı, kalan
   derslerden daha önce notu olup geçilmemişlerin (tekrar) payı düşülmüş. */
/* Hesabın kendisi — satır (kalanSatiri) ve danışman sorusu AYNI sayıyı
   kullanıyor (Faz 70). null: taban yok ya da hedef yalnız bu döneme bağlı. */
function kalanGereken(h, g, ik){
  const R = (g.remaining || {})[h.taban];
  if(!R || h.donemlik) return null;
  const C0 = h.taban === "ikinci" ? (ik ? ik.credits : 0) : g.credits;
  const P0 = h.taban === "ikinci" ? (ik ? ik.points : 0) : g.points;
  const T = R.credits, C = C0 - R.retakeCredits, P = P0 - R.retakePoints;
  if(!T) return {T};
  return {T, x: (h.min * (C + T) - P) / T, enIyi: (P + 4 * T) / (C + T)};
}
function kalanSatiri(h, g, ik){
  const k = kalanGereken(h, g, ik);
  if(!k) return "";
  const {T, x, enIyi} = k;
  const bas = `Mezuniyete kadar kalan tüm derslerde (<b class="mono">${T}</b> kredi):`;
  if(!T) return `<span class="gnokalan">${bas.replace(":", "")} — kalan ders bulunmamaktadır.</span>`;
  let metin;
  if(x <= 1e-9)
    metin = `<span class="gnook">her durumda ✓</span> — kalan derslerin tümünden FF alınsa
      bile ortalama eşiğin üzerinde kalır.`;
  else if(x > 4 + 1e-9)
    metin = `<span class="gnoyok">ulaşılamaz</span> — kalan derslerin tümü AA olsa bile
      ortalama en fazla <b class="mono">${enIyi.toFixed(2)}</b> olur; danışmanınızla
      görüşmeniz önerilir.`;
  else {
    const harf = HARF_PUAN.find(([, v]) => v + 1e-9 >= x);
    metin = `ortalama en az <b class="mono">${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)}</b>
      (her dersten en az <b class="mono">${harf[0]}</b>).`;
  }
  return `<span class="gnokalan">${bas} ${metin}</span>`;
}
function renderGnoHedef(){
  const kutu = $("#gnoHedefBody");
  if(!kutu) return;
  const g = DATA.gpa;
  if(!g || !g.counted || typeof g.points !== "number"){ kutu.innerHTML = ""; return; }
  const hedefler = gnoHedefleri();
  if(!hedefler.length){ kutu.innerHTML = ""; return; }
  const secili = picks().filter(p => (p.cand.credits || 0) > 0);
  const tabanlar = {genel: gnoTabani(g.credits, g.points, secili)};
  const ik = (g.secondGpa || [])[0];
  if(ik){
    const kod = new Set(ik.codes);
    tabanlar.ikinci = gnoTabani(ik.credits, ik.points,
      secili.filter(p => kod.has(p.cand.course)));
  }
  const {T, tekrar} = tabanlar.genel;
  const baslik = `<div class="gnobaslik"><b>Eşikler için gereken ortalama</b>
    ${bilgiDugmeHTML("gnoHedefBilgi", "Hesaplama açıklaması")}
    <span class="meta">programdaki <b class="mono">${T}</b> kredi üzerinden${
      tekrar.length ? ` · tekrar: ${tekrar.map(r => `<span class="mono">${esc(r.course)}</span>
        (${esc(r.grade)})`).join(", ")}` : ""}</span></div>`;
  if(!T){
    kutu.innerHTML = `<div class="gnohedef">${baslik}<div class="meta">Programda kredili
      ders bulunmamaktadır; hesaplama için ders seçiniz.</div></div>`;
    return;
  }
  const satirlar = hedefler.map(h => {
    const {T, C, P} = tabanlar[h.taban];
    const ikinci = h.taban === "ikinci";
    const once = ikinci ? `Bu dönem, yalnız ${esc(ik.label)} dersleri
      (<b class="mono">${T}</b> kredi): ` : "Bu dönem: ";
    let sag, alt;
    if(!T){
      const simdi = C ? P / C : null;
      sag = `<span class="${simdi !== null && simdi + 1e-9 >= h.min ? "gnook" : "meta"}">${
        simdi === null ? "henüz yok" : "bu dönem değişmiyor"}</span>`;
      alt = simdi === null ? `Bu dönem ${esc(ik.label)} dersi ve notlu
          ${esc(ik.label)} dersi bulunmadığından ortalama henüz hesaplanamamaktadır.`
        : `Bu dönem ${esc(ik.label)} dersi bulunmamaktadır; ${esc(ik.label)} ortalaması
          <b class="mono">${simdi.toFixed(2)}</b> olarak kalır.`;
    } else {
      const x = (h.min * (C + T) - P) / T;
      const enIyi = (P + 4 * T) / (C + T);
      if(x <= 1e-9){
        sag = `<span class="gnook">her durumda ✓</span>`;
        alt = once + "tüm derslerden FF alınsa bile ortalama eşiğin üzerinde kalır.";
      } else if(x > 4 + 1e-9){
        sag = `<span class="gnoyok">bu dönem yeterli değil</span>`;
        alt = once + `tüm dersler AA olsa bile ortalama en fazla <b class="mono">${enIyi.toFixed(2)}</b>
          olur; eşiğe birden fazla dönemde ulaşılabilir.`;
      } else {
        const harf = HARF_PUAN.find(([, v]) => v + 1e-9 >= x);
        sag = `<b class="mono">≥ ${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)}</b>`;
        alt = once + `her dersten en az <b class="mono">${harf[0]}</b> alınması yeterlidir.`;
      }
      alt = alt.charAt(0).toUpperCase() + alt.slice(1);
    }
    return `<div class="gnosatir" data-taban="${h.taban}">
      <span><b class="mono">${h.min.toFixed(2)}</b> — ${h.adlar.map(esc).join(" · ")}</span>
      <span class="gereken">${sag}</span>
      <span class="gnoalt">${alt}</span>
      ${kalanSatiri(h, g, ik)}</div>`;
  }).join("");
  kutu.innerHTML = `<div class="gnohedef">${baslik}
    ${bilgiKutuHTML("gnoHedefBilgi", `<div class="meta gnonot">Bu değerler gereken notun hesabıdır. GNO transkriptten
      alınmıştır (<span class="mono">${g.value.toFixed(2)}</span>, tahmini).
      Tekrar alınan derste eski not yerine yeni not sayılmıştır (İTÜ'de son not
      geçerlidir); derslerin harf notlu olduğu varsayılmıştır.${kalanNotu(g)}</div>`)}
    ${satirlar}
  </div>`;
}

/* ★★ FAZ 71 — DÖNEM SONU NOT SENARYOSU ("bu notları alırsam ne olur").
   GNO hedefi soruyu tersinden soruyordu (eşik için hangi ortalama gerekir);
   öğrencinin kurduğu cümle ise "MAT 210E'den CC, BLG 223E'den BB alırsam
   GNO'm, ÇAP ortalamam ve gelecek dönem kredi sınırım ne olur". Taban GNO
   hedefiyle AYNI (`gnoTabani`: tekrar alınan dersin eski notu düşülür);
   eşikler `DATA.gpa.thresholds`, kredi sınırı `DATA.load.bands`
   (kurallar.toml). Seçimler yalnız bu tarayıcıda hatırlanır (kolaylık);
   hiçbir kayda yazılmaz. */
let NOT_SENARYO = null;
function notSenaryo(){
  if(NOT_SENARYO) return NOT_SENARYO;
  try{ NOT_SENARYO = JSON.parse(localStorage_get("notSenaryo") || "{}") || {}; }
  catch(e){ NOT_SENARYO = {}; }
  return NOT_SENARYO;
}
let NOT_SENARYO_TEKRAR = null;
function notSenaryoTekrar(){
  if(NOT_SENARYO_TEKRAR) return NOT_SENARYO_TEKRAR;
  try{ NOT_SENARYO_TEKRAR = JSON.parse(localStorage_get("notSenaryoTekrar") || "{}") || {}; }
  catch(e){ NOT_SENARYO_TEKRAR = {}; }
  return NOT_SENARYO_TEKRAR;
}
function notSenaryoTekrarKaydet(m){
  NOT_SENARYO_TEKRAR = m;
  localStorage_set("notSenaryoTekrar", JSON.stringify(m));
}
const NS_PUAN = Object.fromEntries(HARF_PUAN);
const yuvarla2 = (x) => Math.round(x * 100 + 1e-9) / 100;
function senaryoHesapla(secili, notlar, ekstraListe){
  const g = DATA.gpa || {};
  const notlu = secili.filter(p => notlar[p.cand.course] in NS_PUAN);
  const ekstra = (ekstraListe || []).filter(e => e.hedef in NS_PUAN);
  const kr = (l) => l.reduce((a, p) => a + p.cand.credits, 0);
  const pu = (l) => l.reduce((a, p) => a + p.cand.credits * NS_PUAN[notlar[p.cand.course]], 0);
  const ekKredi = ekstra.reduce((a, e) => a + e.credits, 0);
  const ekYeniPuan = ekstra.reduce((a, e) => a + e.credits * NS_PUAN[e.hedef], 0);
  const ekEskiKredi = ekstra.reduce((a, e) => a + e.credits, 0);
  const ekEskiPuan = ekstra.reduce((a, e) => a + e.points, 0);
  const T = kr(notlu) + ekKredi;
  const r = {notlu, ekstra, eksik: secili.length - notlu.length, T, toplamT: T,
             donem: T ? (pu(notlu) + ekYeniPuan) / T : null,
             gno: null, ikinci: null};
  if(g.counted && T){
    const b = gnoTabani(g.credits, g.points, notlu);
    const C = b.C - ekEskiKredi;
    const P = b.P - ekEskiPuan;
    r.gno = (C + T) ? (P + pu(notlu) + ekYeniPuan) / (C + T) : null;
  }
  const ik = (g.secondGpa || [])[0];
  if(ik){
    const kod = new Set(ik.codes);
    const l = notlu.filter(p => kod.has(p.cand.course));
    const ekIk = ekstra.filter(e => kod.has(e.course));
    const b = gnoTabani(ik.credits, ik.points, l);
    const C = b.C - ekIk.reduce((a, e) => a + e.credits, 0);
    const P = b.P - ekIk.reduce((a, e) => a + e.points, 0);
    const Ti = kr(l) + ekIk.reduce((a, e) => a + e.credits, 0);
    const Pi = pu(l) + ekIk.reduce((a, e) => a + e.credits * NS_PUAN[e.hedef], 0);
    r.ikinciAd = ik.label;
    r.ikinciSimdi = ik.credits ? ik.points / ik.credits : null;
    r.ikinci = (C + Ti) ? (P + Pi) / (C + Ti) : r.ikinciSimdi;
  }
  return r;
}
/* Yönetmeliğin GNO bantlarından sınır — `policy.load_limit` ile aynı kural:
   GNO'nun tuttuğu bantların en yükseği. */
function bantSiniri(gno){
  const B = (DATA.load && DATA.load.bands) || [];
  const tutan = B.filter(b => gno + 1e-9 >= b.minGpa);
  return tutan.length ? Math.max(...tutan.map(b => b.max)) : null;
}
/* ★★ Faz 88 — "geçmişteki ortanca notla doldur". Derecelenebilen (Faz 87:
   yeterli veri, harf notlu) dersin olağan dönemlerindeki ortanca harf notu.
   Kişisel tahmin DEĞİL; öğrencinin "tipik bir sonuçla GNO'm ne olur"
   sorusuna başlangıç noktası. */
let NS_ORTANCA = null;          // son "ortanca" uygulamasının özeti (oturumluk)
const ortancaNot = (c) => { const z = zorlukOf(c); return z && z.median in NS_PUAN ? z.median : null; };
const ortancaIpucu = (c) => { const m = ortancaNot(c);
  return m ? ` <span class="meta nsortanca" title="Geçmişte dersi alan öğrencilerin ortanca harf notu (olağan dönemler, VF hariç)">ortanca <b class="mono">${m}</b></span>` : ""; };
function renderNotSenaryo(odak){
  const kutu = $("#notSenaryoBody");
  if(!kutu) return;
  const g = DATA.gpa;
  const secili = picks().filter(p => (p.cand.credits || 0) > 0);
  if(!g || !secili.length){ kutu.innerHTML = ""; return; }
  const notlar = notSenaryo();
  const seciliKod = new Set(secili.map(p => p.cand.course));
  const yukselt = (g.improvable || []).filter(x => !seciliKod.has(x.course));
  const yukseltHarita = Object.fromEntries(yukselt.map(x => [x.course, x]));
  const ekstraMap = notSenaryoTekrar();
  const ekstraListe = Object.keys(ekstraMap)
    .filter(k => yukseltHarita[k])
    .map(k => Object.assign({hedef: ekstraMap[k]}, yukseltHarita[k]));
  const r = senaryoHesapla(secili, notlar, ekstraListe);
  const secim = (c) => `<select class="nssec" data-ns="${esc(c)}"
      aria-label="${esc(c)} için beklenen not"><option value="">—</option>${
      HARF_PUAN.slice().reverse().map(([h]) =>
        `<option${notlar[c] === h ? " selected" : ""}>${h}</option>`).join("")}</select>`;
  const satirlar = secili.map(p => {
    const rt = (g.retake || {})[p.cand.course];
    return `<tr><td class="mono">${esc(p.cand.course)}</td>
      <td>${esc(p.cand.name || "")}${rt ? ` <span class="chip unknown"
        title="Eski not ortalamadan düşülür; son alınan not geçerlidir">tekrar · eski ${
        esc(rt.grade)}</span>` : ""}</td>
      <td class="mono sayi">${p.cand.credits}</td><td>${secim(p.cand.course)}${ortancaIpucu(p.cand)}</td></tr>`;
  }).join("") + ekstraListe.map(e => {
    const sec = `<select class="nssec-ek" data-nsek="${esc(e.course)}"
      aria-label="${esc(e.course)} için hedeflenen tekrar notu">${
      HARF_PUAN.slice().reverse().map(([h]) =>
        `<option${e.hedef === h ? " selected" : ""}>${h}</option>`).join("")}</select>`;
    return `<tr><td class="mono">${esc(e.course)}</td>
      <td>${esc(e.name || "")} <span class="chip unknown"
        title="Transkriptten simüle edilen tekrar; eski not yerine yeni not sayılır">tekrar simülasyonu · eski ${
        esc(e.grade)}</span></td>
      <td class="mono sayi">${e.credits}</td>
      <td>${sec} <button type="button" class="ghost mini" data-nstekrar-sil="${esc(e.course)}"
        aria-label="${esc(e.course)} tekrar simülasyonunu kaldır">×</button></td></tr>`;
  }).join("");
  const eklenebilir = yukselt.filter(x => !(x.course in ekstraMap));
  const ok = (v, min) => yuvarla2(v) + 1e-9 >= min;
  const esikler = !r.toplamT ? [] : (g.thresholds || [])
    .filter(t => t.min > 0 && !kayitliBasvuru(t))
    .map(t => {
      const v = t.basis === "ikinci anadal" ? r.ikinci : r.gno;
      return v === null ? "" : `<span class="cat ${ok(v, t.min) ? "ok" : "no"}">${
        esc(t.label)} ≥ ${t.min.toFixed(2)} ${ok(v, t.min) ? "✓" : "✗"}</span>`;
    }).join("");
  const ituBantlar = (!r.toplamT || r.gno === null) ? "" : [
    [1.80, "Akademik yetersizlik sınırı"],
    [2.00, "Mezuniyet tabanı"],
    [3.00, "Onur"],
    [3.50, "Yüksek onur"],
  ].map(([min, ad]) => `<span class="cat ${ok(r.gno, min) ? "ok" : "no"}">${
    esc(ad)} ≥ ${min.toFixed(2)} ${ok(r.gno, min) ? "✓" : "✗"}</span>`).join("");
  const L = DATA.load || {};
  const simdiSinir = L.max || null;
  const sonraSinir = r.gno !== null && DATA.unit === "kredi" ? bantSiniri(yuvarla2(r.gno)) : null;
  const ok2 = (a, b) => `<b class="mono">${a}</b>${b !== undefined && b !== null
    ? ` <span aria-hidden="true">→</span> <b class="mono">${b}</b>` : ""}`;
  const deltaBadge = (g.counted && r.gno !== null) ? (() => {
    const fark = +(yuvarla2(r.gno) - yuvarla2(g.value)).toFixed(2);
    if(!fark) return `<span class="nsdelta">(±0.00)</span>`;
    return `<span class="nsdelta ${fark > 0 ? "arti" : "eksi"}">(${fark > 0 ? "+" : ""}${fark.toFixed(2)})</span>`;
  })() : "";
  const sonuc = !r.toplamT
    ? `<div class="meta">Sonucu görmek için en az bir ders için beklenen notu seçiniz.</div>`
    : `<div class="nssonuc">
        <div>Dönem ortalaması: <b class="mono">${r.donem.toFixed(2)}</b>
          <span class="meta">(${r.notlu.length + r.ekstra.length} ders, ${r.toplamT} kredi${
            r.ekstra.length ? `, ${r.ekstra.length} tekrar simülasyonu dahil` : ""})</span></div>
        <div>GNO (tahmini): ${g.counted ? ok2(g.value.toFixed(2), yuvarla2(r.gno).toFixed(2)) + deltaBadge
          : `<span class="meta">bilinmemektedir; harf notu girilmiş ders bulunmadığından
             yalnızca dönem ortalaması hesaplanmıştır.</span>`}</div>
        ${r.ikinciAd ? `<div>${esc(r.ikinciAd)} ortalaması: ${r.ikinciSimdi === null
          ? (r.ikinci === null ? `<span class="meta">henüz hesaplanamamaktadır</span>`
             : ok2("—", yuvarla2(r.ikinci).toFixed(2)))
          : ok2(r.ikinciSimdi.toFixed(2), r.ikinci === null ? null : yuvarla2(r.ikinci).toFixed(2))}</div>` : ""}
        ${sonraSinir ? `<div>Gelecek dönem kredi sınırı (yönetmelik): ${
          ok2(simdiSinir || "—", sonraSinir)} kredi</div>` : ""}
        ${esikler ? `<div class="nsesik">${esikler}</div>` : ""}
        ${ituBantlar ? `<div class="nsbantlar">${ituBantlar}</div>` : ""}
        ${r.eksik ? `<div class="meta">${r.eksik} ders için not seçilmediğinden hesaba
          katılmamıştır.</div>` : ""}
        <div class="nskalma" data-kalma="ns">${kalmaNsIcerik()}</div>
      </div>`;
  kutu.innerHTML = `<div class="gnohedef notsenaryo">
    <div class="gnobaslik"><b>Dönem sonu not senaryosu</b>
      ${bilgiDugmeHTML("nsBilgi", "Not senaryosu açıklaması")}</div>
    ${bilgiKutuHTML("nsBilgi", `<p>Programdaki dersler için beklenen notları seçiniz; sonuç anında hesaplanır, hiçbir kayda yazılmaz.</p>
      <div class="meta gnonot">Hesap tahminidir: GNO transkriptten alınmıştır; tekrar
        alınan derste eski not yerine yeni not sayılır. Kredi sınırı İTÜ Lisans Eğitim ve
        Öğretim Yönetmeliği MADDE 17'deki GNO bantlarından hesaplanır.</div>`)}
    <div class="nsust"><label>Tümüne uygula:
      <select id="nsHepsi" aria-label="Tüm derslere aynı notu uygula"><option value="">seçiniz</option>
        ${HARF_PUAN.slice().reverse().map(([h]) => `<option>${h}</option>`).join("")}
        ${secili.some(p => ortancaNot(p.cand)) ? `<option value="ortanca">geçmişteki ortanca not</option>` : ""}
        <option value="temizle">temizle</option></select></label></div>
    ${eklenebilir.length ? `<div class="nstekrarbar"><label>Geçmişten ders yükseltme simüle et:
      <select id="nsTekrarEkle" aria-label="Geçmişte alınan bir dersi tekrar simülasyonuna ekle">
        <option value="">ders seçiniz (AA altı ${eklenebilir.length} ders)</option>
        ${eklenebilir.map(x => `<option value="${esc(x.course)}">${esc(x.course)} · eski ${
          esc(x.grade)} (${x.credits} kr)${x.name ? " — " + esc(x.name) : ""}</option>`).join("")}
      </select></label></div>` : ""}
    ${NS_ORTANCA ? `<div class="meta nsortancanot" role="status">${NS_ORTANCA.uygulanan} derse
      geçmişteki ortanca harf notu yazılmıştır${NS_ORTANCA.eksik ? `; <b>${NS_ORTANCA.eksik}</b>
      ders için geçmiş veri bulunmadığından notu elle seçiniz` : ""}. Ortanca not, dersi
      geçmişte alan öğrencilerin ortasındaki notudur (olağan dönemler, VF hariç); kişisel
      bir tahmin değildir.</div>` : ""}
    <div class="nskaydir"><table class="nstablo"><thead><tr><th>Ders</th><th>Ad</th>
      <th class="sayi">Kredi</th><th>Beklenen not</th></tr></thead>
      <tbody>${satirlar}</tbody></table></div>
    ${sonuc}
  </div>`;
  kutu.querySelectorAll(".nssec").forEach(s => s.addEventListener("change", () => {
    NS_ORTANCA = null;                       // tek tek seçim: toplu uygulamanın notu eskidi
    if(s.value) notlar[s.dataset.ns] = s.value; else delete notlar[s.dataset.ns];
    localStorage_set("notSenaryo", JSON.stringify(notlar));
    renderNotSenaryo(s.dataset.ns);        // yeniden çizim odağı kaybettirmesin
  }));
  kutu.querySelectorAll(".nssec-ek").forEach(s => s.addEventListener("change", () => {
    ekstraMap[s.dataset.nsek] = s.value;
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo(s.dataset.nsek);
  }));
  kutu.querySelectorAll("[data-nstekrar-sil]").forEach(b => b.addEventListener("click", () => {
    delete ekstraMap[b.dataset.nstekrarSil];
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo();
  }));
  const ekSec = $("#nsTekrarEkle");
  if(ekSec) ekSec.addEventListener("change", () => {
    if(!ekSec.value) return;
    ekstraMap[ekSec.value] = "BA";
    notSenaryoTekrarKaydet(ekstraMap);
    renderNotSenaryo(ekSec.value);
  });
  if(odak){
    const hedef = [...kutu.querySelectorAll(".nssec,.nssec-ek")].find(
      x => (x.dataset.ns || x.dataset.nsek) === odak)
      || (odak === "*" ? $("#nsHepsi") : null);
    if(hedef) hedef.focus();
  }
  kalmaBagla(); kalmaOto();        // Faz 75 — FF seçilince kendiliğinden
  const hep = $("#nsHepsi");
  if(hep) hep.addEventListener("change", () => {
    NS_ORTANCA = null;
    if(hep.value === "ortanca"){
      /* Faz 88 — verisi olan derse ortanca; olmayanın seçimine DOKUNULMUYOR
         (bilinmeyen, bilinen gibi doldurulmaz) ve sayısı söyleniyor. */
      NS_ORTANCA = {uygulanan: 0, eksik: 0};
      secili.forEach(p => { const m = ortancaNot(p.cand);
        if(m){ notlar[p.cand.course] = m; NS_ORTANCA.uygulanan++; } else NS_ORTANCA.eksik++; });
    }
    else {
      secili.forEach(p => { if(hep.value === "temizle") delete notlar[p.cand.course];
                            else if(hep.value) notlar[p.cand.course] = hep.value; });
      if(hep.value === "temizle") notSenaryoTekrarKaydet({});
    }
    localStorage_set("notSenaryo", JSON.stringify(notlar));
    renderNotSenaryo("*");
  });
}

/* ★★ FAZ 172 — DÖNEM İÇİ PUAN & FİNAL HEDEFİ HESAPLAYICI.
   Her dersin kendi ders izlencesi (vize, ödev, lab, quiz, final ağırlıkları)
   ve alınan puanlar tarayıcıda (`itucap.donemPuan`) saklanır; tam yedeğe
   de dahildir. Kalan ağırlık (ör. final) için her harf notu ve özel hedef
   puan adına gereken not anında hesaplanır; İTÜ final barajı da desteklenir. */
let DONEM_PUAN = null;
let DP_SECILI_DERS = "";
const DP_ESIKLER = [
  ["DD", 50], ["DC", 55], ["CC", 60], ["CB", 65],
  ["BB", 70], ["BA", 75], ["AA", 85],
];
const DP_SABLONLAR = {
  "1v": {
    ad: "1 Vize + Final (40/60)",
    bilesenler: [
      {ad: "Vize", agirlik: 40, puan: "", final: false},
      {ad: "Final", agirlik: 60, puan: "", final: true},
    ],
  },
  "2v": {
    ad: "2 Vize + Final (25/25/50)",
    bilesenler: [
      {ad: "Vize 1", agirlik: 25, puan: "", final: false},
      {ad: "Vize 2", agirlik: 25, puan: "", final: false},
      {ad: "Final", agirlik: 50, puan: "", final: true},
    ],
  },
  "vo": {
    ad: "Vize + Ödev + Final (30/20/50)",
    bilesenler: [
      {ad: "Vize", agirlik: 30, puan: "", final: false},
      {ad: "Ödev / Proje", agirlik: 20, puan: "", final: false},
      {ad: "Final", agirlik: 50, puan: "", final: true},
    ],
  },
  "vlo": {
    ad: "Vize + Lab + Ödev + Final (25/15/20/40)",
    bilesenler: [
      {ad: "Vize", agirlik: 25, puan: "", final: false},
      {ad: "Lab", agirlik: 15, puan: "", final: false},
      {ad: "Ödev", agirlik: 20, puan: "", final: false},
      {ad: "Final", agirlik: 40, puan: "", final: true},
    ],
  },
};
function donemPuanVerisi(){
  if(DONEM_PUAN) return DONEM_PUAN;
  try{
    const o = JSON.parse(localStorage_get("donemPuan") || "{}");
    DONEM_PUAN = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ DONEM_PUAN = {}; }
  return DONEM_PUAN;
}
function donemPuanKaydet(){
  localStorage_set("donemPuan", JSON.stringify(donemPuanVerisi()));
}
function donemPuanVarsayilan(){
  return {
    baraj: 40,
    hedef: 70,
    bilesenler: DP_SABLONLAR.vo.bilesenler.map(x => ({...x})),
  };
}
function donemPuanDersKaydi(ders, olustur){
  const tum = donemPuanVerisi();
  if(!tum[ders]){
    if(!olustur) return donemPuanVarsayilan();
    tum[ders] = donemPuanVarsayilan();
  }
  const k = tum[ders];
  if(!Array.isArray(k.bilesenler) || !k.bilesenler.length){
    k.bilesenler = DP_SABLONLAR.vo.bilesenler.map(x => ({...x}));
  }
  if(typeof k.baraj !== "number" || Number.isNaN(k.baraj)) k.baraj = 40;
  if(typeof k.hedef !== "number" || Number.isNaN(k.hedef)) k.hedef = 70;
  return k;
}
function donemPuanHesapla(kayit){
  const list = (kayit && kayit.bilesenler) || [];
  let toplamAgirlik = 0, notluAgirlik = 0, kalanAgirlik = 0, kazanilan = 0;
  let finalVar = false, finalNotlu = false, finalPuan = null;
  list.forEach(b => {
    const w = Math.max(0, Number(b.agirlik) || 0);
    toplamAgirlik += w;
    if(b.final) finalVar = true;
    const bos = b.puan === "" || b.puan === null || b.puan === undefined;
    const p = bos ? NaN : Number(b.puan);
    if(!Number.isNaN(p) && p >= 0){
      const kisit = Math.min(100, Math.max(0, p));
      notluAgirlik += w;
      kazanilan += kisit * w / 100;
      if(b.final){ finalNotlu = true; finalPuan = kisit; }
    }else{
      kalanAgirlik += w;
    }
  });
  const baraj = Math.max(0, Math.min(100, Number(kayit && kayit.baraj) || 0));
  const mevcutOrtalama = notluAgirlik > 0 ? (kazanilan * 100 / notluAgirlik) : null;
  const barajAlti = finalVar && finalNotlu && baraj > 0 && finalPuan < baraj;
  const gereken = (hedefToplam) => {
    const H = Number(hedefToplam) || 0;
    if(barajAlti) return {durum: "imkansiz", deger: null, neden: "baraj"};
    if(kalanAgirlik <= 1e-9){
      return {durum: kazanilan + 1e-9 >= H ? "tamam" : "imkansiz", deger: null, neden: "bitti"};
    }
    const ham = (H - kazanilan) * 100 / kalanAgirlik;
    if(ham > 100 + 1e-9) return {durum: "imkansiz", deger: ham, neden: "ust"};
    if(ham <= 1e-9){
      if(baraj > 0 && finalVar && !finalNotlu) return {durum: "baraj", deger: baraj, ham: 0};
      return {durum: "tamam", deger: 0};
    }
    if(baraj > 0 && finalVar && !finalNotlu && ham < baraj){
      return {durum: "baraj", deger: baraj, ham};
    }
    return {durum: "gerekli", deger: ham};
  };
  let tahminiHarf = "";
  if(kalanAgirlik <= 1e-9 && toplamAgirlik > 0){
    if(barajAlti) tahminiHarf = "FF";
    else {
      tahminiHarf = "FF";
      DP_ESIKLER.forEach(([h, min]) => { if(kazanilan + 1e-9 >= min) tahminiHarf = h; });
    }
  }
  return {toplamAgirlik, notluAgirlik, kalanAgirlik, kazanilan, mevcutOrtalama,
          baraj, finalVar, finalNotlu, barajAlti, gereken, tahminiHarf};
}
function donemPuanDersListesi(){
  const adHarita = new Map();
  picks().filter(p => !p.sec.busy).forEach(p => {
    adHarita.set(p.cand.course, p.cand.name || "");
  });
  Object.keys(donemPuanVerisi()).forEach(kod => {
    if(!adHarita.has(kod)){
      const c = candOf(kod);
      adHarita.set(kod, c ? (c.name || "") : "");
    }
  });
  return [...adHarita.entries()].map(([kod, ad]) => ({kod, ad}));
}
function donemPuanSonucHTML(ders, kayit){
  const h = donemPuanHesapla(kayit);
  const agirlikOk = Math.abs(h.toplamAgirlik - 100) < 1e-6;
  const kartHTML = (etiket, esik) => {
    const g = h.gereken(esik);
    let yazi = "", alt = "";
    if(g.durum === "tamam"){
      yazi = "Garanti ✓";
      alt = h.kalanAgirlik > 0 ? "puan eşiği aşıldı" : `toplam ${h.kazanilan.toFixed(1)}`;
    }else if(g.durum === "baraj"){
      yazi = `≥ ${g.deger.toFixed(0)} (baraj)`;
      alt = `puan gereksinimi: ${Math.max(0, g.ham || 0).toFixed(1)}`;
    }else if(g.durum === "imkansiz"){
      yazi = g.neden === "baraj" ? "Baraj altı" : "İmkânsız";
      alt = g.neden === "baraj" ? `final < ${h.baraj}`
        : (g.deger != null ? `gereken ${g.deger.toFixed(1)} > 100` : `toplam ${h.kazanilan.toFixed(1)}`);
    }else{
      yazi = `≥ ${g.deger.toFixed(1)}`;
      alt = `kalan %${+h.kalanAgirlik.toFixed(1)} üzerinden`;
    }
    return `<div class="dphedefkart ${g.durum}">
      <div><b>${esc(etiket)}</b> <span class="meta">(${esik})</span></div>
      <div class="dpdurum">${yazi}</div>
      <div class="meta">${alt}</div>
    </div>`;
  };
  const hedefPuan = Math.max(0, Math.min(100, Number(kayit.hedef) || 70));
  const hedefHarf = (() => {
    if(h.tahminiHarf) return h.tahminiHarf;
    let out = "DD";
    DP_ESIKLER.forEach(([harf, min]) => { if(hedefPuan + 1e-9 >= min) out = harf; });
    return out;
  })();
  return `
    <div class="dpagirlik">
      <span>Toplam ağırlık: <b class="mono ${agirlikOk ? "ok" : "uyari"}">%${+h.toplamAgirlik.toFixed(1)}</b>${
        agirlikOk ? " ✓" : " — %100 olmalıdır"}</span>
      <span>Notlandırılan: <b class="mono">%${+h.notluAgirlik.toFixed(1)}</b> · Kalan: <b class="mono">%${+h.kalanAgirlik.toFixed(1)}</b></span>
    </div>
    <div class="dpozet">
      <div>Kazanılan puan: <b class="mono">${h.kazanilan.toFixed(1)}</b> / 100</div>
      <div>Girilen ortalaması: <b class="mono">${h.mevcutOrtalama != null ? h.mevcutOrtalama.toFixed(1) : "—"}</b></div>
      ${h.tahminiHarf ? `<div>Tahmini harf (referans): <b class="mono">${esc(h.tahminiHarf)}</b></div>` : ""}
      ${h.barajAlti ? `<div style="color:var(--danger)"><b>Final barajı (${h.baraj}) altında</b></div>` : ""}
    </div>
    <div class="dphedefler">
      ${kartHTML("Özel hedef", hedefPuan)}
      ${DP_ESIKLER.map(([harf, min]) => kartHTML(harf, min)).join("")}
    </div>
    <div class="dpust" style="margin-bottom:0">
      <button type="button" class="ghost mini" id="dpSenaryoAktar" data-harf="${esc(hedefHarf)}">Not senaryosuna ${esc(hedefHarf)} olarak aktar</button>
      ${bilgiDugmeHTML("dpBilgi", "Harf eşiği açıklaması")}
    </div>
    ${bilgiKutuHTML("dpBilgi", "Harf eşikleri referans amaçlıdır; İTÜ'de bağıl değerlendirme nedeniyle sınıf ortalamasına göre değişebilir.")}`;
}
let DP_ACIK = false;
function renderDonemPuan(secDers, ac){
  const kutu = $("#donemPuanBody");
  if(!kutu) return;
  const dersler = donemPuanDersListesi();
  if(!dersler.length){ kutu.innerHTML = ""; return; }
  const cs = $("#creditSection");
  if(cs && cs.hidden){
    cs.hidden = false;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(ac === true) DP_ACIK = true;
  if(secDers && dersler.some(d => d.kod === secDers)) DP_SECILI_DERS = secDers;
  if(!DP_SECILI_DERS || !dersler.some(d => d.kod === DP_SECILI_DERS)) DP_SECILI_DERS = dersler[0].kod;
  const ders = DP_SECILI_DERS;
  const kayit = donemPuanDersKaydi(ders, false);
  const takvimOgeleri = (typeof kisiselTarihler === "function" ? kisiselTarihler() : [])
    .filter(x => x.course === ders && Number(x.weight) > 0);
  kutu.innerHTML = `<details class="gnohedef dpkutu dpkatli" id="dpKatli"${DP_ACIK ? " open" : ""}>
    <summary class="gnobaslik"><b>Dönem içi puan ve final hedefi</b>
      <span class="meta">vize / ödev / final</span></summary>
    <div class="dpust">
      <label>Ders
        <select id="dpDers" aria-label="Puan hesaplanacak ders">
          ${dersler.map(d => `<option value="${esc(d.kod)}"${d.kod === ders ? " selected" : ""}>${
            esc(d.kod)}${d.ad ? " — " + esc(d.ad) : ""}</option>`).join("")}
        </select></label>
      <label>Final barajı
        <input type="number" id="dpBaraj" min="0" max="100" step="1" value="${kayit.baraj}"
          aria-label="Final barajı puanı"></label>
      <label>Özel hedef puan
        <input type="number" id="dpHedef" min="0" max="100" step="1" value="${kayit.hedef}"
          aria-label="Özel hedef toplam puan"></label>
    </div>
    <div class="dpsablon">
      <span class="meta">Hazır dağılım:</span>
      ${Object.entries(DP_SABLONLAR).map(([k, s]) =>
        `<button type="button" class="ghost mini" data-dp-sablon="${k}">${esc(s.ad)}</button>`).join("")}
      ${takvimOgeleri.length ? `<button type="button" class="ghost mini" id="dpTakvimAktar">Takvimden ağırlıkları aktar (${takvimOgeleri.length})</button>` : ""}
    </div>
    <div class="nskaydir">
      <table class="dptablo">
        <thead><tr><th>Bileşen</th><th>Ağırlık (%)</th><th>Puan (0–100)</th><th>Final</th><th></th></tr></thead>
        <tbody>
          ${kayit.bilesenler.map((b, i) => `<tr data-dpi="${i}">
            <td><input type="text" data-dp-alan="ad" value="${esc(b.ad)}" aria-label="Bileşen adı"></td>
            <td><input type="number" data-dp-alan="agirlik" min="0" max="100" step="1" value="${esc(b.agirlik)}" aria-label="Ağırlık yüzdesi"></td>
            <td><input type="number" data-dp-alan="puan" min="0" max="100" step="0.5" value="${esc(b.puan)}" placeholder="bekleniyor" aria-label="Alınan puan"></td>
            <td><label class="dpfinal"><input type="checkbox" data-dp-alan="final"${b.final ? " checked" : ""} aria-label="Final sınavı"></label></td>
            <td><button type="button" class="ghost mini" data-dp-sil="${i}" aria-label="Bileşeni kaldır">×</button></td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <div class="dpust" style="margin-top:0">
      <button type="button" class="ghost mini" id="dpEkle">+ Bileşen ekle</button>
      <button type="button" class="ghost mini" id="dpSifirla">Puanları temizle</button>
    </div>
    <div id="dpSonuc">${donemPuanSonucHTML(ders, kayit)}</div>
  </details>`;

  const dpDet = $("#dpKatli");
  if(dpDet) dpDet.addEventListener("toggle", () => { DP_ACIK = dpDet.open; });

  const sonucYenile = () => {
    const el = $("#dpSonuc");
    if(!el) return;
    el.innerHTML = donemPuanSonucHTML(ders, donemPuanDersKaydi(ders, false));
    wireSenaryoAktar();
  };
  const wireSenaryoAktar = () => {
    const b = $("#dpSenaryoAktar");
    if(!b) return;
    b.addEventListener("click", () => {
      const harf = b.dataset.harf;
      if(!harf || !(harf in NS_PUAN)) return;
      const notlar = notSenaryo();
      notlar[ders] = harf;
      localStorage_set("notSenaryo", JSON.stringify(notlar));
      renderNotSenaryo();
      say2(`${ders} için not senaryosu ${harf} olarak güncellendi`);
    });
  };
  wireSenaryoAktar();

  $("#dpDers").addEventListener("change", (e) => renderDonemPuan(e.target.value, true));
  $("#dpBaraj").addEventListener("input", (e) => {
    const k = donemPuanDersKaydi(ders, true);
    k.baraj = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    donemPuanKaydet(); sonucYenile();
  });
  $("#dpHedef").addEventListener("input", (e) => {
    const k = donemPuanDersKaydi(ders, true);
    k.hedef = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    donemPuanKaydet(); sonucYenile();
  });
  kutu.querySelectorAll("[data-dp-sablon]").forEach(btn => btn.addEventListener("click", () => {
    const sab = DP_SABLONLAR[btn.dataset.dpSablon];
    if(!sab) return;
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler = sab.bilesenler.map(x => ({...x}));
    donemPuanKaydet(); renderDonemPuan(ders, true);
  }));
  const tkBtn = $("#dpTakvimAktar");
  if(tkBtn) tkBtn.addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    const aktarilan = takvimOgeleri.map(x => ({
      ad: x.title || (KISISEL_TUR && KISISEL_TUR[x.kind]) || "Etkinlik",
      agirlik: Math.max(0, Math.min(100, Number(x.weight) || 0)),
      puan: "",
      final: x.kind === "final",
    }));
    const top = aktarilan.reduce((a, b) => a + b.agirlik, 0);
    if(top < 100 && !aktarilan.some(x => x.final)){
      aktarilan.push({ad: "Final", agirlik: +(100 - top).toFixed(1), puan: "", final: true});
    }
    k.bilesenler = aktarilan;
    donemPuanKaydet(); renderDonemPuan(ders, true);
    say2("Takvimdeki ağırlıklar aktarıldı");
  });
  kutu.querySelectorAll("tr[data-dpi]").forEach(tr => {
    const i = Number(tr.dataset.dpi);
    tr.querySelectorAll("[data-dp-alan]").forEach(inp => {
      const evAd = inp.type === "checkbox" ? "change" : "input";
      inp.addEventListener(evAd, () => {
        const k = donemPuanDersKaydi(ders, true);
        if(!k.bilesenler[i]) return;
        const alan = inp.dataset.dpAlan;
        if(alan === "final") k.bilesenler[i].final = inp.checked;
        else if(alan === "agirlik") k.bilesenler[i].agirlik = Math.max(0, Math.min(100, Number(inp.value) || 0));
        else if(alan === "puan") k.bilesenler[i].puan = inp.value === "" ? "" : Math.max(0, Math.min(100, Number(inp.value)));
        else k.bilesenler[i].ad = inp.value;
        donemPuanKaydet(); sonucYenile();
      });
    });
  });
  kutu.querySelectorAll("[data-dp-sil]").forEach(btn => btn.addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    if(k.bilesenler.length <= 1) return;
    k.bilesenler.splice(Number(btn.dataset.dpSil), 1);
    donemPuanKaydet(); renderDonemPuan(ders, true);
  }));
  $("#dpEkle").addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler.push({ad: "Quiz / Ödev", agirlik: 10, puan: "", final: false});
    donemPuanKaydet(); renderDonemPuan(ders, true);
  });
  $("#dpSifirla").addEventListener("click", () => {
    const k = donemPuanDersKaydi(ders, true);
    k.bilesenler.forEach(b => { b.puan = ""; });
    donemPuanKaydet(); renderDonemPuan(ders, true);
  });
}

/* ★★ FAZ 75 — KALMA RİSKİ: "bu dersten kalırsam mezuniyetim ne kadar gecikir?"
   Cevap haritayı yeniden kurarak ölçülüyor (`/api/kalmariski`, salt okunur):
   taban = bu dönemin PROGRAMI (ızgaradaki seçim) geçilmiş; her ders için o
   ders çıkarılıp yeniden kuruluyor. Önşart zinciri, açıldığı yarıyıl ve kredi
   sınırı haritanın kendi kuralları.
   KENDİLİĞİNDEN, ama yalnız sonucun GÖRÜNDÜĞÜ yerde (`kalmaOto`): yol
   haritası görünümü açıkken ya da not senaryosunda FF seçilmişken. Ölçüldü:
   gerçek katalogda Pyodide'de 6 ders için 0,35 sn; ızgaradaki her
   değişiklikte bunu ödemek gereksiz olurdu. Sonuç program, sınır ve durum
   sürümüne bağlı; biri değişince eski sonuç gösterilmiyor. Düğme, hata ya da
   otomatik tetik yokken elle hesaplamak için duruyor. */
let KALMA = null;          // {anahtar, veri, hata, yukleniyor}
function kalmaGirdi(){
  const ps = picks();
  const atama = yuvaAta(ps.map(p => p.cand)) || ps.map(p => p.cand.slotId || 0);   // Faz 81
  return {bu: ps.map((p, i) => ({course: p.cand.course, credits: p.cand.credits,
                                 role: p.cand.role, slotId: atama[i] || p.cand.slotId || 0})),
          maxLoad: (DATA.roadmap || {}).maxLoad};
}
function kalmaAnahtari(){
  const g = kalmaGirdi();
  return JSON.stringify([g.bu.map(x => x.course).sort(), g.maxLoad, DURUM_SURUMU]);
}
function kalmaHesaplanabilir(){
  const R = DATA.roadmap;
  return !!(R && !R.noTranscript && !R.error && R.maxLoad && picks().length
            && (LIVE || window.__ITUCAP_API__));
}
const kalmaGuncel = () => !!(KALMA && KALMA.anahtar === kalmaAnahtari());
async function kalmaYukle(){
  if(!kalmaHesaplanabilir()) return;
  const anahtar = kalmaAnahtari();
  KALMA = {anahtar, veri: null, hata: "", yukleniyor: true};
  kalmaCiz();
  await bekleBoyansin();         // "hesaplanıyor…" boyansın, sonra bloklayan hesap
  try{
    const r = await api("/api/kalmariski", kalmaGirdi());
    if(!KALMA || KALMA.anahtar !== anahtar) return;
    KALMA.veri = r.kalmaRiski;
  }catch(err){
    if(!KALMA || KALMA.anahtar !== anahtar) return;
    KALMA.hata = err.message || String(err);
  }
  KALMA.yukleniyor = false;
  kalmaCiz();
}
/* Yalnız yer tutucular yeniden dolduruluyor — not senaryosunun seçim
   kutuları yeniden çizilmesin (odak kaybolmasın). */
function kalmaCiz(){
  document.querySelectorAll("[data-kalma]").forEach(k => {
    k.innerHTML = k.dataset.kalma === "ns" ? kalmaNsIcerik() : kalmaPanelIcerik();
  });
  kalmaBagla();
  kalmaOto();
}
/* Sonuç görünür bir yerde isteniyorsa ve güncel değilse hesapla. Hata
   alınmış anahtar için yeniden denemiyor (sonsuz döngü olmasın). */
let KALMA_ZAMANLI = false;
function kalmaOto(){
  if(KALMA_ZAMANLI || !kalmaHesaplanabilir() || kalmaGuncel()) return;
  const gor = document.documentElement.dataset.gorunum;
  const notlar = typeof notSenaryo === "function" ? notSenaryo() : {};
  const ffVar = picks().some(p => notlar[p.cand.course] === "FF");
  if(!(gor === "roadmapSection" || (gor === "creditSection" && ffVar))) return;
  KALMA_ZAMANLI = true;
  setTimeout(() => { KALMA_ZAMANLI = false; if(!kalmaGuncel()) kalmaYukle(); }, 60);
}
function kalmaBagla(){
  document.querySelectorAll("[data-kalma] [data-kalmahesap]").forEach(b => {
    if(!b.dataset.bagli){ b.dataset.bagli = "1"; b.addEventListener("click", () => kalmaYukle()); }
  });
}
/* İkinci programın gecikmesi anadal bitişini aşmıyorsa iki programın BİRLİKTE
   tamamlandığı dönem (ikisinin en geç bitişi) değişmiyor — bunu söylemek
   "2 dönem gecikir"in yarattığı yanlış kaygıyı gideriyor. Diplomanın ne
   zaman verildiği yönergeye bağlı; burada yalnız dönem karşılaştırılıyor. */
const gecikmeYazi = (p, c) => {
  if(p.delay === null) return `${esc(p.label)} bitişi hesaplanamamaktadır`;
  if(p.delay <= 0) return `${esc(p.label)} bitişi değişmez`;
  const ana = (c.programs || []).find(x => x.role === "ANADAL");
  const asmaz = p.role !== "ANADAL" && ana && ana.finishSemester !== null
    && p.finishSemester !== null && p.finishSemester <= ana.finishSemester;
  return `${esc(p.label)} bitişi <b>${p.delay} dönem</b> gecikir${
    p.finish ? ` (${esc(p.finish.label)})` : ""}${asmaz
    ? ", ancak anadal bitişini aşmadığından iki programın birlikte tamamlanacağı dönem değişmez" : ""}`;
};
function kalmaDugme(metin){
  return KALMA && KALMA.yukleniyor && !kalmaGuncel() ? ""
    : `<button class="ghost mini" data-kalmahesap="1">${metin}</button>`;
}
function kalmaPanelIcerik(){
  if(!kalmaHesaplanabilir()) return "";
  const bas = `<b>Kalma riski</b> — bu dönemin programındaki bir dersten kalınması
    durumunda mezuniyet ne kadar gecikir?`;
  if(!kalmaGuncel()) return `<div class="note yhkalma">${bas}
    ${KALMA && KALMA.veri ? `<div class="meta">Program veya veriler değişmiştir.</div>` : ""}
    <div style="margin-top:6px">${kalmaDugme(KALMA && KALMA.veri ? "Yeniden hesapla" : "Hesapla")}</div></div>`;
  if(KALMA.yukleniyor) return `<div class="note yhkalma">${bas}
    <div class="meta" role="status">hesaplanıyor… (her ders için yol haritası yeniden kurulmaktadır)</div></div>`;
  if(KALMA.hata) return `<div class="note yhkalma">${bas}<div class="meta">Hesaplanamadı:
    ${esc(KALMA.hata)}</div></div>`;
  const V = KALMA.veri;
  /* ★★ Faz 88 — "kalırsam ne olur"un yanına "kalma ihtimali ne kadar":
     geçmişte kalma oranı = FF + VF (Faz 87: VF, vize barajı nedeniyle final
     hakkını kaybedenleri de gösteriyor). Aynı gecikmede kalma oranı yüksek
     ders önde. Oranı bilinmeyen dersin oranı UYDURULMUYOR. */
  const kalmaOrani = c => { const z = zorlukOf(candOf(c.course)); return z ? +(100 - z.passRate).toFixed(1) : null; };
  const gecikme = c => Math.max(...c.programs.map(p => p.delay || 0));
  const etkili = V.courses.filter(c => c.programs.some(p => p.delay !== 0))
    .sort((a, b) => gecikme(b) - gecikme(a) || (kalmaOrani(b) ?? -1) - (kalmaOrani(a) ?? -1));
  const etkisiz = V.courses.length - etkili.length;
  const RISK_ORAN = 20;
  const riskli = etkili.filter(c => gecikme(c) > 0 && (kalmaOrani(c) ?? 0) >= RISK_ORAN);
  return `<div class="note yhkalma">${bas}
    ${riskli.length ? `<div class="yhsatir kalmariskli"><b>Öncelik:</b> ${riskli.map(c =>
      `<b class="mono">${esc(c.course)}</b>`).join(", ")} — hem mezuniyeti geciktirebilir hem
      de geçmişte bu dersi geçemeyen öğrenci oranı %${RISK_ORAN} veya üzerindedir.</div>` : ""}
    ${etkili.map(c => { const o = kalmaOrani(c);
      return `<div class="yhsatir"><b class="mono">${esc(c.course)}</b> —
      ${c.programs.filter(p => p.delay !== 0).map(p => gecikmeYazi(p, c)).join("; ")}<span class="meta"> ·
      ${o === null ? "geçmiş kalma oranı bilinmemektedir"
        : `geçmişte kalma oranı <b class="mono">%${o}</b> (FF + VF)`}</span></div>`; }).join("")}
    ${etkisiz ? `<div class="yhsatir">${etkili.length ? "Diğer " : ""}<b>${etkisiz}</b> dersten
      kalınması bitişi değiştirmemektedir.</div>` : ""}
    <div class="meta" style="margin-top:6px">Taban: programdaki ${V.courses.length} dersin
      geçildiği varsayımı — ${V.base.map(b => `${esc(b.label)} ${b.finish
        ? esc(b.finish.label) : "bitiş hesaplanamamaktadır"}`).join(", ")}. Kalınan ders
      sonraki uygun döneme yerleştirilmiştir; önşart zinciri, dersin açıldığı yarıyıl ve
      dönem kredi sınırı yol haritasındaki kurallarla hesaplanmıştır. Kalma oranı OBS not
      dağılımının olağan dönemlerinden alınmıştır; kişisel bir tahmin değildir. GNO etkisi
      için "Kredi ve not" bölümündeki not senaryosu kullanılabilir.</div></div>`;
}
/* Not senaryosunda FF seçilen dersler için aynı sonuç. */
function kalmaNsIcerik(){
  const notlar = notSenaryo();
  const secili = new Set(picks().map(p => p.cand.course));
  const ff = Object.keys(notlar).filter(c => notlar[c] === "FF" && secili.has(c)).sort();
  if(!ff.length || !kalmaHesaplanabilir()) return "";
  if(!kalmaGuncel() || KALMA.yukleniyor || KALMA.hata)
    return `<div class="meta">FF seçilen ${ff.length} dersin mezuniyet tarihine etkisi:
      ${KALMA && KALMA.yukleniyor && kalmaGuncel() ? "hesaplanıyor…"
        : KALMA && KALMA.hata && kalmaGuncel() ? "hesaplanamadı — " + esc(KALMA.hata)
        : kalmaDugme("Hesapla")}</div>`;
  return ff.map(k => {
    const c = KALMA.veri.courses.find(x => x.course === k);
    return c ? `<div><b class="mono">${esc(k)}</b> dersinden kalınırsa:
      ${c.programs.map(p => gecikmeYazi(p, c)).join("; ")}</div>` : "";
  }).join("");
}

/* Kalan-ders satırının dayandığı şey — sayı ile birlikte yazılıyor. */
function kalanNotu(g){
  const R = (g.remaining || {}).genel;
  if(!R || !R.credits) return "";
  return ` “Kalan tüm dersler” satırı, planlardaki henüz tamamlanmamış
    <b class="mono">${R.courses}</b> dersin (${R.pools ? `<b class="mono">${R.pools}</b>
    seçmeli havuz dahil; ` : ""}bu dönemin programı dahil) mezuniyet anındaki ortalamasını
    gösterir${R.retake.length ? `; daha önce başarılamayan
    <span class="mono">${R.retake.map(esc).join(", ")}</span> tekrar sayılmıştır` : ""}${
    R.poolAssumed ? `; kredisi planda yazmayan ${R.poolAssumed} havuz 3 kredi varsayılmıştır` : ""}.
    ÇAP'a devam ve başvuru eşikleri ise her dönem ve başvuru anında ayrıca sağlanmalıdır.`;
}

/* Şartlı geçer dersler (DC+…DD) — MADDE 20/2-b.
   ★ İki ayrı soruyu ayrı cümlede tutuyor: ders tamamlandı mı (evet), mezun
   olunabilir mi (genel ortalamaya bağlı). Faz 11'de "şart bilinmiyor"
   deniyordu; şart MADDE 31/1'de bulundu — GNO ≥ 2.00. */
function condText(g){
  const r = g.conditionalRule || {};
  const list = `<span class="mono">${g.conditional.slice(0,6).map(esc).join(", ")}</span>`;
  const more = g.conditional.length > 6 ? ` (+${g.conditional.length - 6})` : "";
  if(r.minGpa == null)
    return `<b>${g.conditional.length}</b> dersin notu <b>şartlı geçer</b>
      aralığında (DC+…DD): ${list}${more}. `;
  return `<b>${g.conditional.length}</b> dersin notu <b>şartlı geçer</b>
    aralığında (DC+…DD): ${list}${more}. Bu dersler
    <b>tamamlanmış sayılır</b>; şart, mezuniyette genel ortalamanın
    <b class="mono">${r.minGpa.toFixed(2)}</b> düzeyine ulaşmış olmasıdır
    (${esc(r.source || "MADDE 31")}). ${r.ok === false
      ? `<b style="color:var(--danger)">Mevcut ortalama bu değerin altındadır.</b>`
      : `Mevcut durumda bu şart karşılanmaktadır.`} `;
}

/* ---------- değişim raporu ---------- */
/* ---------- denkliği açık gereken dersler (kullanıcı isteği 27.08.2026) ----------
   ★ "Almam gereken bir dersin denkliği bu dönem açıksa onları listeleyip
   bilgilerini göster." Aday listesinden AYRI: buradaki açık ders (kaynak)
   planımda olmayabilir ama denklikle bir gereksinimi (hedef) karşılıyor. */
function renderAcikDenklik(){
  const liste = DATA.openEquivalents || [];
  const sec = $("#denklikSection");
  if(!sec) return;
  sec.hidden = !liste.length;
  if(!liste.length){ $("#denklikBody").innerHTML = ""; return; }
  const saat = (secs) => (secs[0] && secs[0].meetings.length)
    ? secs[0].meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ")
    : saatsizYazi(secs[0], "kisa");
  $("#denklikBody").innerHTML = liste.map(e => {
    /* Açık ve henüz alınmamış kaynaklar — asıl gösterilecek olanlar. */
    const acik = e.sources.filter(k => k.open && !k.passed);
    const kaynakHTML = acik.map(k => {
      const s = k.sections[0] || {};
      /* Aday havuzunda mı — tıklayıp eklenebilir mi? Değilse bilgi kartı
         (yine de CRN/saat/kontenjan görünüyor). Sessiz tıklanamazlık yerine
         görünüm ve ipucu farklı.
         ⚠️ Faz 49'da bakıldı ve BİLEREK `CAND` bırakıldı: buradaki
         tıklanamazlık SESSİZ değil (kartın görünümü ve `title`ı söylüyor),
         yani ızgaradaki hatanın sınıfında değil. `addDialog` artık tam
         havuza düşüyor, yani açmak isteyen tek satır uzakta — ama bu
         öğrencinin verisinde ölçülecek tek bir kart bile çıkmadı
         (`openEquivalents` boş), ölçmeden değiştirmiyoruz. */
      const eklenebilir = !!CAND[k.code];
      return `<div class="denkkaynak${eklenebilir ? "" : " bilgi"}"
          data-course="${esc(k.code)}"${eklenebilir
            ? ` role="button" tabindex="0" title="Programa eklemek için tıklayınız"`
            : ` title="Aday havuzunda değildir; bilgi amaçlıdır"`}>
        <div><b class="mono">${esc(k.code)}</b>
          ${k.name ? `<span class="denkad">${esc(k.name)}</span>` : ""}
          ${k.sections.some(x => x.online) ? `<span class="chip online"
            style="margin-left:6px">çevrimiçi</span>` : ""}${
          /* ★ Faz 111 — şube bölümünüze açıksa dilekçe gerekmiyor. */
          k.notTakable ? `<span class="chip prereq" style="margin-left:6px"
            title="${esc(k.notTakable)}">bu dönem alınamaz</span>` : ""}${
          k.dilekcesiz ? `<span class="chip prereq" style="margin-left:6px"
            title="Şube, OBS'de programlarınızın (anadal veya ÇAP/yandal) alabileceği şube olarak listelenmiştir${
              k.dilekcesizCrn.length < k.sections.length
                ? ": CRN " + esc(k.dilekcesizCrn.join(", ")) : ""}">dilekçesiz</span>` : ""}</div>
        <div class="denkmeta mono">
          ${k.sections.length === 1 ? `CRN ${esc(s.crn)} · ` : ""}${esc(saat(k.sections))}
          ${s.instructor ? ` · ${esc(s.instructor)}` : ""}</div>
        <div style="margin-top:4px">${doluluk(k.sections)}</div>
        ${k.notTakable ? `<div class="denkmeta">Bu dönem alınamaz — ${esc(k.notTakable)}.</div>` : ""}
      </div>`;
    }).join("");
    const kapali = e.sources.filter(k => !k.open && !k.passed);
    const alinmis = e.sources.filter(k => k.passed);
    /* Başka bölümden mi (kod öneki farklı)? Dilekçe çerçevesi için. */
    const hedefOn = e.target.split(" ")[0];
    const capraz = acik.some(k => k.code.split(" ")[0] !== hedefOn);
    /* mode="or": kaynaklar birbirinin ALTERNATİFİ (resmi OBS). Kapalı olan
       "eksik" değil, sadece başka bir seçenek — AND uyarısı verme.
       mode="and": çok kaynaklı beyan; kapalı olan tamamlanmayı engeller. */
    let not = "";
    if (e.mode === "and" && e.sources.length > 1) {
      not = `<div class="denknot">${
        alinmis.length ? `<b>${alinmis.map(k => esc(k.code)).join(", ")}</b> zaten alınmış. ` : ""
        }${kapali.length ? `⚠ <b>${kapali.map(k => esc(k.code)).join(", ")}</b> bu dönem
          açılmamıştır; denkliğin tamamlanması için bu ders de gereklidir.`
        : (alinmis.length ? "Bu açık ders de alındığında denklik tamamlanır." : "")}</div>`;
    }
    /* Köken çerçevesi: resmi = OBS + dilekçe; beyan = kendi bildirdiğin. */
    if (!e.declared) {
      /* ★ Faz 111 — şubesi bölümünüze açık kaynak dilekçesiz alınıyor. */
      /* ★ Faz 124 — önşartı eksik kaynak "alınabilir" sayılmıyor. */
      const serbest = acik.filter(k => k.dilekcesiz && !k.notTakable);
      const onay = e.confidence === "requires_approval"
        ? "bölüm/yönetim kurulu onayı gerekebilir"
        : acik.length && acik.every(k => k.notTakable)
          ? `${acik.some(k => k.dilekcesiz) ? "şubesi programınıza açık (dilekçe gerekmez), ancak " : ""
            }<b>şartları sağlanmadığından bu dönem alınamaz</b>`
        : serbest.length === acik.length && acik.length
          ? "şubesi programınıza açık olduğundan <b>dilekçe gerekmez</b>"
          : serbest.length
            ? `<b>${serbest.map(k => esc(k.code)).join(", ")}</b> şubesi programınıza açık
               olduğundan dilekçesiz alınabilir, diğerleri dilekçeyle saydırılır`
            : "dilekçeyle saydırılır";
      not += `<div class="denknot">OBS resmî ders denkliği${
        capraz ? " — <b>başka bölümden</b>" : ""}; ${onay}. Danışmanınızla doğrulayınız.</div>`;
    }
    /* Başlık: OR ise "birini al", tek/AND ise "denkliği açık". */
    const baslik = acik.length && acik.every(k => k.notTakable)          // Faz 124
      ? "— denkliği bu dönem açık, ancak şartları sağlanmamaktadır:"
      : e.mode === "or"
      ? (acik.length > 1 ? "— yerine şu açık derslerden <b>biri</b> alınabilir:"
                         : "— yerine bu açık ders alınabilir:")
      : "— denkliği açık:";
    return `<div class="denkrow">
      <div class="denkhedef">
        <span class="tag ${e.needed ? "CAP" : "unknown"}">${e.needed
          ? "gereken" : "beyan"}</span>
        <b class="mono">${esc(e.target)}</b>
        ${e.targetName ? `<span class="denkad">${esc(e.targetName)}</span>` : ""}
        <span class="denkok">${baslik}</span></div>
      ${kaynakHTML}
      ${not}
    </div>`;
  }).join("");
  /* Kaynağa tıklama = programa ekle penceresi — YALNIZ aday havuzundaysa. */
  $("#denklikBody").querySelectorAll(".denkkaynak:not(.bilgi)[data-course]")
    .forEach(el => bind(el, () => addDialog(el.dataset.course)));
}

function renderChanges(){
  const c = DATA.changes;
  const btn = $("#refreshBtn");
  /* ★★ D3 — İLK GİREN KİŞİYE BOŞ BÖLÜM GÖSTERİLİYORDU. Ölçüt `LIVE`
     olduğu için, hiç tazeleme yapmamış birine "Ne değişti" başlığı ve
     altında "en az iki tazeleme gerekiyor" cümlesi çıkıyordu: henüz
     kullanmadığı bir özelliğin boş kabuğu, üstelik bölüm çubuğunda da
     bir sıra kaplıyordu.

     Yeni ölçüt KARŞILAŞTIRILACAK BİR ŞEY OLMASI. Tazeleme düğmesi
     kaybolmuyor — araç çubuğuna değil, ilk tazelemeden sonra bu bölüme
     dönüyor; `LIVE` iken zaten üstteki veri-yaşı satırından da
     tazelenebiliyor. */
  const karsilastirilabilir = !!(c && c.since && c.until && c.since !== c.until);
  $("#changeSection").hidden = !(karsilastirilabilir || (c && c.count));
  if(btn){ btn.hidden = !LIVE; }
  if(!karsilastirilabilir){
    $("#changeWhen").textContent = LIVE
      ? "Karşılaştırma için en az iki veri tazelemesi gereklidir."
      : "Karşılaştırma verisi yok.";
    $("#changeBody").innerHTML = "";
    return;
  }
  $("#changeWhen").textContent =
    `${tarihYaz(c.since)} → ${tarihYaz(c.until)} · yalnızca ilgili dersler`;
  const group = (title, cls, items, line) => items.length ? `
    <div class="chipline"><span class="chip ${cls}">${title}</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${items.length}</span></div>
    <div class="blocklist">${items.slice(0, 24).map(i =>
      `<div class="blockitem"><b class="mono">${esc(i.course)}</b> ${line(i)}</div>`
    ).join("")}</div>` : "";
  const html =
    group("açıldı", "credit", c.opened, i => `${i.sections} şube — ${esc((i.name||"").slice(0,34))}`) +
    group("yeni şube", "credit", c.newSections, i => `CRN ${esc(i.crn)} · ${i.free} boş`) +
    group("yer açıldı", "credit", c.freed, i => `CRN ${esc(i.crn)} · ${i.free} boş`) +
    group("kontenjan doldu", "supply", c.filled, i => `CRN ${esc(i.crn)} · ${i.capacity}/${i.capacity}`) +
    group("şube kapandı", "supply", c.closed, i => `CRN ${esc(i.crn)}`);
  $("#changeBody").innerHTML = html ||
    `<div class="empty">İlgili derslerde değişiklik bulunmamaktadır.</div>`;
}

/* ---------- denklik önerileri ---------- */
/** ★ Uygulanmış beyanlar — GERİ ALINABİLİR olmalı. Tek tıkla uygulanan bir
    şey tek tıkla kaldırılabilmeli; yanlış bir denklik tamamlamadığın şartı
    tamamlanmış gösterir ve kullanıcı hatasını fark ettiğinde dosyayı elle
    düzenlemek zorunda kalmamalı. */
function appliedHTML(){
  const eq = DATA.equivalences || [];
  if(!eq.length) return "";
  return `<div class="chipline"><span class="chip unknown">uygulanmış beyan</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${eq.length}</span></div>
    <div class="blocklist">${eq.map(e => `
      <div class="blockitem" style="display:flex;justify-content:space-between;gap:8px">
        <span><b class="mono">${e.sources.map(esc).join(" + ")}</b>
          <span style="color:var(--ink-3)"> → </span>
          <b class="mono">${esc(e.target)}</b></span>
        ${LIVE ? `<button class="rm" data-uneq="${esc(e.target)}">kaldır</button>` : ""}
      </div>`).join("")}</div>`;
}

function wireApplied(){
  $("#suggestBody").querySelectorAll("[data-uneq]").forEach(b =>
    b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "…";
      try{ applyState(await api("/api/equivalence/remove", {target: b.dataset.uneq})); }
      catch(err){ b.disabled = false; b.textContent = "hata"; }
    }));
}

function renderSuggestions(){
  const items = DATA.suggestions || [];
  const applied = DATA.equivalences || [];
  $("#suggestSection").hidden = !(items.length || applied.length);
  if(!items.length){
    $("#suggestBody").innerHTML = applied.length
      ? `<div class="modenote" style="margin-bottom:6px">Yeni aday denklik yok.</div>`
        + appliedHTML()
      : "";
    wireApplied();
    return;
  }
  const LABEL = {yuksek: ["yüksek güven", "credit"],
                 orta: ["orta güven", "prereq"],
                 dusuk: ["düşük güven", "supply"]};
  const high = items.filter(i => i.confidence === "yuksek");
  let html = "";
  ["yuksek", "orta", "dusuk"].forEach(level => {
    const group = items.filter(i => i.confidence === level);
    if(!group.length) return;
    const [label, cls] = LABEL[level];
    html += `<div class="chipline"><span class="chip ${cls}">${label}</span>
      <span style="color:var(--ink-3);font-size:var(--fs-md)">${group.length}</span></div>${
      /* ★ Faz 108 — kredisi ya da AKTS'si farklı ders çoğunlukla denk sayılmaz
         (kullanıcı 27.09.2026). Düğme kalıyor (karar öğrencinin) ama
         uygulamadan önce neye bakılacağı yazıyor. */
      group.some(i => (i.sources || []).length > 1) ? `<div class="modenote" style="margin:4px 0 6px">“+” ile
        birleşen dersler BİRLİKTE denk sayılır: ikisinin toplamı hedef dersin kredisini
        tutuyor (ör. ders + laboratuvarı).</div>` : ""}${
      level === "dusuk" ? `<div class="modenote" style="margin:4px 0 6px">Kredisi, AKTS'si ya da
        dili farklı dersler çoğunlukla denk sayılmaz. Uygulamadan önce
        ${disLink("obsDenklik", "İTÜ'nün resmî denklik listesine")} bakınız ya da
        danışmanınıza sorunuz.</div>` : ""}
      <div class="optlist" style="max-height:none">${group.map(i => `
        <div class="opt" style="cursor:default">
          <span>${(i.sources || [i.source]).map(k => `<b class="mono">${esc(k)}</b>`).join(" + ")}
            <span style="color:var(--ink-3)"> → </span>
            <b class="mono">${esc(i.target)}</b>
            <span class="tag ${i.role === "ANADAL" ? "ANADAL" : "CAP"}"
              style="margin-left:6px">${esc(i.role)}</span>
            <div class="meta">${esc(i.sourceName)} · notun
              <b class="mono">${esc(i.sourceGrade)}</b> · ${esc(i.reasons.join(", "))}</div></span>
          ${LIVE ? `<button class="ghost" data-eq="${esc(i.target)}"
            data-src="${esc((i.sources || [i.source]).join(","))}" style="white-space:nowrap">Uygula</button>`
          : `<span class="meta mono">make app</span>`}
        </div>`).join("")}</div>`;
  });
  if(LIVE && high.length > 1){
    html += `<div style="margin-top:14px">
      <button class="ghost primary" id="eqAll">Yüksek güvenli ${high.length}
        eşleşmenin tümünü uygula</button></div>`;
  }
  html += `<div class="modenote" style="margin-top:10px">Uygulanan denklikler
    <span class="mono">config/denklikler.toml</span> dosyasına yazılır; bu
    dosyada görüntülenebilir ve silinebilir.</div>`;
  $("#suggestBody").innerHTML = html + appliedHTML();
  $("#suggestBody").querySelectorAll("[data-eq]").forEach(b =>
    b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "…";
      try{ applyState(await api("/api/equivalence",
          {target: b.dataset.eq, sources: b.dataset.src.split(",")})); }
      catch(err){ hataBildir(b, err); }
    }));
  wireApplied();
  const all = $("#eqAll");
  if(all) all.addEventListener("click", async () => {
    all.disabled = true; all.textContent = "uygulanıyor…";
    try{
      let next;
      for(const i of high){
        next = await api("/api/equivalence", {target: i.target, sources: i.sources || [i.source]});
      }
      applyState(next);
    }catch(err){ hataBildir(all, err); }
  });
}

/* ---------- kaydedilen program (en üstteki bölüm) ----------
   ★ Kayıtlı program, aşağıdaki ÇALIŞMA ızgarasından ayrı duruyor: ızgara
   düzenlendikçe değişiyor, bu ise sabit bir kayıt.

   ⚠️ Aday havuzu KİPE göre değişiyor. Kaydedilen ders o anki kipin havuzunda
   olmayabilir (varsayılan artık "N. dönem + alttan"). O yüzden şubeyi BÜTÜN
   kiplerde arıyoruz — bulamazsak kodu ve CRN'i yine gösterip "bu kipte yok"
   diyoruz. Sessizce eksik göstermek, kullanıcının kaydettiğini sandığı dersi
   kaybetmesi demek olurdu. */
function findSection(course, crn){
  for(const m of MODES){
    const c = (m.candidates || []).find(x => x.course === course);
    const s = c && (c.sections || []).find(x => x.crn === crn);
    if(s) return {cand: c, sec: s, mode: m};
  }
  return null;
}

function modeIndexFor(picks){
  for(let i = 0; i < MODES.length; i++){
    const ok = picks.every(p => (MODES[i].candidates || []).some(
      c => c.course === p.course && (c.sections || []).some(s => s.crn === p.crn)));
    if(ok) return i;
  }
  return -1;
}

/* ★★ FAZ 163 — KAYDEDİLEN PROGRAMIN DENETİMİ (sıralı listenin 2. maddesi).
   Sunucu (`kayit_denetimi.denetle`) kaydedilen programı güncel katalogla
   karşılaştırıyor: şube kaldırıldı mı, CRN başka derse mi geçti, saat
   değişti mi (kayıt anındaki saatlerle), kontenjan doldu mu, güncel
   saatlerle çakışma var mı. Burada yalnız gösterim ve YERİNE GEÇEBİLECEK
   şube: adayların şubeleri program kısıtından zaten geçmiş; aynı dersin
   boş yeri olan, programın kalanıyla ve meşgul saatlerle çakışmayan şubesi.
   Değiştir tek tık; kaydedilen program güncellenir (eski CRN geri
   yazılabilir, ızgaraya dokunulmaz). */
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const saatListesi = sl => (sl || []).map(([d, b, e]) =>
  `${GUN_KISA[d - 1] || "?"} ${hhmm(b)}–${hhmm(e)}`).join(", ") || "saat yok";
function kayitSorunlari(){
  return ((DATA.savedCheck && DATA.savedCheck.main) || []);
}
function altSaatDegisen(ad){
  const a = DATA.savedCheck && DATA.savedCheck.alts && DATA.savedCheck.alts[ad];
  return (a || []).filter(x => x.tur === "saat").map(x => x.course);
}
function kayitSorunMetni(x){
  if(x.tur === "yok") return "artık veride yok; şube kaldırılmış olabilir";
  if(x.tur === "baska_ders") return `bu CRN artık ${x.simdiki} dersine ait`;
  if(x.tur === "saat") return `saati değişti: ${saatListesi(x.eski)} → ${saatListesi(x.yeni)}`;
  if(x.tur === "dolu") return `kontenjan dolu (${x.enrolled}/${x.capacity})`;
  if(x.tur === "cakisma") return `${x.ile} ile çakışıyor`;
  return "";
}
/** Kaydedilen programda `course`un yerine geçebilecek şubeler (en çok 3). */
function kayitYerine(course, crn){
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const digerleri = saved.filter(p => p.course !== course)
    .map(p => findSection(p.course, p.crn)).filter(Boolean)
    .filter(h => !kayitSorunlari().some(x => x.course === h.cand.course
      && (x.tur === "yok" || x.tur === "baska_ders")));
  const adaylar = new Map();
  for(const m of MODES){
    const c = (m.candidates || []).find(x => x.course === course);
    (c && c.sections || []).forEach(sb => { if(sb.crn !== crn) adaylar.set(sb.crn, sb); });
  }
  return [...adaylar.values()]
    .filter(sb => (sb.meetings || []).length && !sb.sinav)
    .filter(sb => !sb.capacity || yerSayisi(sb) > 0)
    .filter(sb => !digerleri.some(h => clash(sb, h.sec)) && !mesgulCakisir(sb))
    .sort((a, b) => yerSayisi(b) - yerSayisi(a))
    .slice(0, 3);
}
async function kayitDegistir(course, eski, yeni, dugme){
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const liste = saved.map(p => ({course: p.course, crn: p.course === course && p.crn === eski ? yeni : p.crn}));
  const geri = dugmeMesgul(dugme, "Kaydediliyor…");
  await bekleBoyansin();
  try{
    applyState(await api("/api/picks", {picks: liste, saatleriKoru: true}), {koru: true});
    alertLine(`${course}: kaydedilen programda CRN ${eski} yerine ${yeni} yazıldı.`);
  }catch(err){ geri(); hataBildir(dugme, err); }
}
function kayitDenetimImza(sorunlar){
  return (DATA.term || "") + "|" + (sorunlar || [])
    .map(x => [x.tur || "", x.course || "", x.crn || "", x.ile || ""].join(":"))
    .sort().join(",");
}
function kayitDenetimKapaliMi(sorunlar){
  if(!sorunlar || !sorunlar.length) return false;
  return localStorage_get("kayitDenetimKapali") === kayitDenetimImza(sorunlar);
}
function renderKayitDenetim(){
  const el = $("#kayitDenetim");
  if(!el) return;
  const sorunlar = kayitSorunlari();
  if(!sorunlar.length || !LIVE || kayitDenetimKapaliMi(sorunlar)){
    el.hidden = true; el.innerHTML = ""; return;
  }
  el.hidden = false;
  const dersler = [...new Set(sorunlar.map(x => x.course))];
  el.innerHTML = `<div class="kdust"><h2 class="kdbaslik" id="kdBaslik">Kaydedilen programda ${dersler.length === 1
      ? "1 ders" : dersler.length + " ders"} değişti</h2>
      <button type="button" class="ghost mini" id="kdKapat" aria-label="Uyarıyı kapat">Kapat</button></div>
    <p class="kdmetin">Veri kaydettiğiniz tarihten bu yana tazelendi. Kayıttan önce bu dersleri gözden geçiriniz.</p>
    <ul class="kdliste">${dersler.map(course => {
      const ilk = sorunlar.find(x => x.course === course);
      const yer = ["yok", "baska_ders", "dolu", "cakisma", "saat"].some(t =>
        sorunlar.some(x => x.course === course && x.tur === t)) ? kayitYerine(course, ilk.crn) : [];
      return `<li><b class="mono">${esc(course)}</b> <span class="mono meta">CRN ${esc(ilk.crn)}</span>
        <span class="kdsorun">${sorunlar.filter(x => x.course === course)
          .map(x => esc(kayitSorunMetni(x))).join(" · ")}</span>${yer.length
          ? `<div class="kdyerine"><span class="meta">Programınıza sığan şube:</span>${yer.map(sb =>
              `<button type="button" class="ghost mini" data-kdders="${esc(course)}" data-kdeski="${esc(ilk.crn)}"
                data-kdyeni="${esc(sb.crn)}">CRN ${esc(sb.crn)} · ${esc(saatListesi(
                  (sb.meetings || []).map(m => [m.day, m.start, m.end])))}${sb.capacity
                  ? ` · ${yerSayisi(sb)} yer` : ""}</button>`).join("")}</div>`
          : ["yok", "baska_ders", "dolu", "cakisma"].some(t => sorunlar.some(x => x.course === course && x.tur === t))
            ? `<div class="kdyerine kdsorun">Aynı dersin programınıza sığan boş şubesi bulunmamaktadır.</div>` : ""}</li>`;
    }).join("")}</ul>`;
  el.querySelectorAll("[data-kdyeni]").forEach(b => b.addEventListener("click", () =>
    kayitDegistir(b.dataset.kdders, b.dataset.kdeski, b.dataset.kdyeni, b)));
  const kapat = $("#kdKapat");
  if(kapat) kapat.addEventListener("click", () => {
    localStorage_set("kayitDenetimKapali", kayitDenetimImza(sorunlar));
    renderSaved();
  });
}

/* ★ FAZ 173 (#11) — Kaydedilen program ve alternatifler için özel etiketler ve notlar.
   Yerel depolamada (`itucap.planNotlari`) saklanır ve tam yedeğe dahildir. */
const PLAN_ETIKETLERI = ["Cuma boş", "Sabah yok", "Güvenli kontenjan", "Tercih edilen hocalar", "Hafif yük"];
let PLAN_NOTLARI = null;
function planNotlariOku(){
  if(PLAN_NOTLARI) return PLAN_NOTLARI;
  try{
    const o = JSON.parse(localStorage_get("planNotlari") || "{}");
    PLAN_NOTLARI = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ PLAN_NOTLARI = {}; }
  return PLAN_NOTLARI;
}
function planNotuGetir(anahtar){
  const k = planNotlariOku()[anahtar];
  if(!k || typeof k !== "object") return {etiketler: [], not: ""};
  return {
    etiketler: Array.isArray(k.etiketler) ? k.etiketler.filter(Boolean).slice(0, 6) : [],
    not: typeof k.not === "string" ? k.not.trim() : "",
  };
}
function planNotuKaydet(anahtar, veri){
  const tum = planNotlariOku();
  const etiketler = [...new Set((veri && veri.etiketler || []).map(x => String(x || "").trim()).filter(Boolean))].slice(0, 6);
  const not = String((veri && veri.not) || "").trim().slice(0, 140);
  if(!etiketler.length && !not) delete tum[anahtar];
  else tum[anahtar] = {etiketler, not};
  localStorage_set("planNotlari", JSON.stringify(tum));
}
function planNotuHTML(anahtar){
  const p = planNotuGetir(anahtar);
  if(!p.etiketler.length && !p.not) return "";
  return `<div class="plannotlar">${p.etiketler.map(e => `<span class="plannotchip">${esc(e)}</span>`).join("")}${
    p.not ? `<span class="plannotyazi">${esc(p.not)}</span>` : ""}</div>`;
}
function planNotDialog(anahtar, baslik){
  const mevcut = planNotuGetir(anahtar);
  const secili = new Set(mevcut.etiketler);
  openDialog(`<div class="eyebrow">Plan etiketi ve notu</div>
    <h2 style="margin-bottom:4px">${esc(baslik)}</h2>
    <p class="modenote" style="margin:2px 0 10px">Kayıtlı programlarınızı ve alternatiflerinizi
      ayırt etmek için hızlı etiketler seçebilir veya kısa bir not ekleyebilirsiniz.</p>
    <div class="field"><span>Hızlı etiketler</span>
      <div class="planetiketsec" id="pnEtiketler">
        ${PLAN_ETIKETLERI.map(e => `<button type="button" class="ghost mini" data-pnet="${esc(e)}"
          aria-pressed="${secili.has(e)}">${esc(e)}</button>`).join("")}
      </div></div>
    <label class="field"><span>Kısa not (isteğe bağlı)</span>
      <input type="text" id="pnNot" maxlength="140" value="${esc(mevcut.not)}"
        placeholder="Örn. BLG 223E dolarsa bu programa geç"></label>
    <div style="margin-top:14px;display:flex;gap:var(--sp-2)">
      <button type="button" class="ghost primary" id="pnKaydet">Kaydet</button>
      ${mevcut.etiketler.length || mevcut.not ? `<button type="button" class="ghost" id="pnTemizle">Temizle</button>` : ""}
    </div>`);
  $("#pnEtiketler").querySelectorAll("[data-pnet]").forEach(b => b.addEventListener("click", () => {
    const e = b.dataset.pnet;
    if(secili.has(e)) secili.delete(e); else secili.add(e);
    b.setAttribute("aria-pressed", String(secili.has(e)));
  }));
  $("#pnKaydet").addEventListener("click", () => {
    planNotuKaydet(anahtar, {etiketler: [...secili], not: $("#pnNot").value});
    $("#detail").close();
    renderSaved();
    say2("Plan etiketi kaydedildi");
  });
  const tmz = $("#pnTemizle");
  if(tmz) tmz.addEventListener("click", () => {
    planNotuKaydet(anahtar, {etiketler: [], not: ""});
    $("#detail").close();
    renderSaved();
    say2("Plan etiketi temizlendi");
  });
}

/* ============================================================================
   ★ FAZ 175 — 12 YENİ ÖZELLİK ÇEKİRDEĞİ
   1. Kayıt Günü Modu (CRN takip, tek tık kopyala, anında yedek şube)
   2. Sınav Haftası Yoğunluk & Çakışma Uyarıcısı
   3. Dersten Çekilme (W) Simülatörü
   4. Etkileşimli Önşart & Mezuniyet Etkisi
   5. Devamsızlık Risk Uyarısı & Bugünkü Ders Hızlı İşaret
   6. Ayazağa Bina Geçiş Süresi Uyarıcısı
   7. Kontenjan Açılma Farkı & İzleme Bildirimi
   8. Çoklu Arkadaş Ortak Boş Saat Izgarası (arkadasBolumu içinde)
   9. Ders Bağlantı & Not Kartı (Ninova, izlence, ofis saati, not)
  10. Seçmeli İstek Listesi (☆/★)
  11. Tek Sayfa Dönem Özeti Yazdır (PDF)
  12. Renkli Kişisel / Staj / Kulüp / Çalışma Blokları (.ics dahil)
   ============================================================================ */

/* --- #1 Kayıt günü takip listesi (localStorage: itucap.kayitKontrol) --- */
function kayitKontrolAnahtar(){ return (DATA && DATA.term) ? String(DATA.term) : "aktif"; }
function kayitKontrolOku(){
  try{
    const o = JSON.parse(localStorage_get("kayitKontrol") || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ return {}; }
}
function kayitKontrolAl(crn){
  const tum = kayitKontrolOku();
  const d = tum[kayitKontrolAnahtar()];
  return !!(d && d[String(crn)]);
}
function kayitKontrolAyarla(crn, deger){
  const tum = kayitKontrolOku();
  const k = kayitKontrolAnahtar();
  if(!tum[k] || typeof tum[k] !== "object") tum[k] = {};
  if(deger) tum[k][String(crn)] = 1; else delete tum[k][String(crn)];
  localStorage_set("kayitKontrol", JSON.stringify(tum));
}

/* --- #2 Sınav haftası yoğunluk ve aynı gün çakışma analizi --- */
function takvimYogunlukAnalizi(olaylar){
  const aktif = (olaylar || []).filter(o => o && !o.done && /^\d{4}-\d{2}-\d{2}$/.test(o.date || ""));
  const gunHarita = new Map();
  aktif.forEach(o => {
    if(!gunHarita.has(o.date)) gunHarita.set(o.date, []);
    gunHarita.get(o.date).push(o);
  });
  const ayniGun = [...gunHarita.entries()]
    .filter(([, arr]) => arr.length >= 2)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, ogeler]) => ({date, ogeler}));
  const gunler = [...gunHarita.keys()].sort();
  const yogunHaftalar = [];
  let sonEklenenBitis = "";
  for(let i = 0; i < gunler.length; i++){
    const bas = gunler[i];
    if(sonEklenenBitis && bas <= sonEklenenBitis) continue;
    const basMs = Date.parse(bas + "T00:00:00Z");
    const pencere = [];
    let son = bas;
    for(let j = i; j < gunler.length; j++){
      const gMs = Date.parse(gunler[j] + "T00:00:00Z");
      if((gMs - basMs) / 86400000 > 6) break;
      son = gunler[j];
      pencere.push(...gunHarita.get(gunler[j]));
    }
    if(pencere.length >= 3){
      const dersler = [...new Set(pencere.map(x => x.course || x.title).filter(Boolean))];
      yogunHaftalar.push({bas, son, sayi: pencere.length, dersler});
      sonEklenenBitis = son;
    }
  }
  return {ayniGun, yogunHaftalar};
}

/* --- #3 Dersten çekilme (W) simülatörü --- */
function cekilmeSimuleEt(course){
  const ps = picks();
  const hedef = ps.find(p => p.cand.course === course);
  if(!hedef) return null;
  const kalan = ps.filter(p => p.cand.course !== course);
  const eskiKredi = +ps.reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
  const yeniKredi = +kalan.reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
  const eskiAkts = +ps.reduce((a, p) => a + (p.cand.ects || 0), 0).toFixed(1);
  const yeniAkts = +kalan.reduce((a, p) => a + (p.cand.ects || 0), 0).toFixed(1);
  const sf = DATA.secondFloor;
  let tabanRisk = null;
  if(sf && sf.min){
    const ikKredi = +kalan.filter(p => p.cand.role !== "ANADAL").reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
    tabanRisk = {min: sf.min, kalan: ikKredi, bozulur: ikKredi + 1e-9 < sf.min};
  }
  const acilanlar = hedef.cand.opens || [];
  let zincirDerinlik = 0, tumTorunlar = acilanlar.slice();
  (DATA.tierGroups || []).forEach(g => {
    const z = typeof tierYonluZincir === "function" ? tierYonluZincir(g.tiers, course) : null;
    if(z && z.ders){
      if(z.derinlik > zincirDerinlik) zincirDerinlik = z.derinlik;
      if(z.sonra.length > tumTorunlar.length) tumTorunlar = z.sonra;
    }
  });
  const kritik = !!hedef.cand.critical || zincirDerinlik >= 2;
  return {
    course,
    name: hedef.cand.name || "",
    credits: hedef.cand.credits || 0,
    ects: hedef.cand.ects || 0,
    role: hedef.cand.role || "ANADAL",
    eskiKredi, yeniKredi, eskiAkts, yeniAkts,
    tabanRisk,
    acilanlar,
    tumTorunlar,
    zincirDerinlik,
    kritik,
    kalanDers: kalan.length,
  };
}
function cekilmeDialog(basCourse){
  const ps = picks();
  if(!ps.length){ openDialog(`<div class="empty">Programda ders bulunmamaktadır.</div>`); return; }
  const secili = (basCourse && ps.some(p => p.cand.course === basCourse)) ? basCourse : ps[0].cand.course;
  const s = cekilmeSimuleEt(secili);
  openDialog(`
    <div class="eyebrow">Dersten çekilme simülatörü</div>
    <div class="basliksatir">
      <h2>Dersten çekilirsem (W) ne olur?</h2>
      ${bilgiDugmeHTML("cekilmeBilgi", "Çekilme simülatörü açıklaması")}
    </div>
    ${bilgiKutuHTML("cekilmeBilgi", "İTÜ dersten çekilme (W) tarihinden önce bir dersi bırakmanın kredi yükü, ÇAP yarıyıl tabanı ve önşart zinciri üzerindeki tahmini etkisini gösterir. Gerçek çekilme işlemi OBS/Kepler üzerinden yapılır.")}
    <label class="field"><span>Simüle edilecek ders</span>
      <select id="cekDersSec">${ps.map(p => `<option value="${esc(p.cand.course)}"${p.cand.course === secili ? " selected" : ""}>${
        esc(p.cand.course)}${p.cand.name ? " — " + esc(p.cand.name) : ""} (${p.cand.credits} kr)</option>`).join("")}</select>
    </label>
    <div class="cekilmeozet">
      <div class="cekilmekart">
        <span class="meta">Dönem kredisi</span>
        <b><span class="mono">${s.eskiKredi}</span> → <span class="mono">${s.yeniKredi}</span> kredi</b>
        <span class="meta">${s.eskiAkts} → ${s.yeniAkts} AKTS (${s.kalanDers} ders)</span>
      </div>
      ${s.tabanRisk ? `<div class="cekilmekart ${s.tabanRisk.bozulur ? "uyari" : "ok"}">
        <span class="meta">${esc(LBL || "İkinci program")} yarıyıl tabanı</span>
        <b><span class="mono">${s.tabanRisk.kalan}</span> / ${s.tabanRisk.min} kredi</b>
        <span class="meta">${s.tabanRisk.bozulur ? "Taban altına düşer!" : "Taban korunur ✓"}</span>
      </div>` : ""}
      <div class="cekilmekart ${s.kritik ? "uyari" : "ok"}">
        <span class="meta">Mezuniyet etkisi</span>
        <b>${s.kritik ? "Uzama riski (+1 dönem)" : "Kritik yolda değil"}</b>
        <span class="meta">${s.tumTorunlar.length ? `${s.tumTorunlar.length} ders bu derse bağlı` : "Bağlı ders bulunmuyor"}</span>
      </div>
    </div>
    ${s.tumTorunlar.length ? `<div class="field"><span>Etkilenen önşart zinciri (${s.tumTorunlar.length} ders)</span>
      <div style="display:flex;flex-wrap:wrap;gap:var(--sp-1);margin-top:var(--sp-1)">${
        s.tumTorunlar.slice(0, 14).map(k => `<span class="chip mono">${esc(k)}</span>`).join("")}${
        s.tumTorunlar.length > 14 ? `<span class="meta">+${s.tumTorunlar.length - 14}</span>` : ""}</div></div>` : ""}
    <div style="margin-top:var(--sp-4);display:flex;gap:var(--sp-2);flex-wrap:wrap">
      <button type="button" class="ghost danger" id="cekUygula">Bu dersi programdan çıkar</button>
    </div>`);
  $("#cekDersSec").addEventListener("change", (e) => cekilmeDialog(e.target.value));
  $("#cekUygula").addEventListener("click", () => {
    $("#detail").close();
    removeCourse(secili);
  });
}

/* --- #4 Önşart & mezuniyet gecikme etki paneli (Kademeler) --- */
function onsartEtkiGoster(kod){
  const el = $("#zincirEtki");
  if(!el) return;
  if(!kod){ el.hidden = true; el.innerHTML = ""; return; }
  let z = null, grp = null;
  for(const g of (DATA.tierGroups || [])){
    const r = typeof tierYonluZincir === "function" ? tierYonluZincir(g.tiers, kod) : null;
    if(r && r.ders){ z = r; grp = g; break; }
  }
  if(!z){ el.hidden = true; el.innerHTML = ""; return; }
  const toplamKademe = (grp.tiers || []).length;
  const kalanZincir = z.derinlik + 1;
  const gecikmeRiski = z.ders.status !== "done" && (kalanZincir >= toplamKademe || z.derinlik >= 2);
  el.hidden = false;
  el.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--sp-2)">
      <div><b class="mono">${esc(kod)}</b>${z.ders.name ? ` · ${esc(z.ders.name)}` : ""}
        <span class="chip">${gecikmeRiski ? "Mezuniyeti +1 dönem uzatabilir" : "Doğrudan uzama riski düşük"}</span></div>
      <button type="button" class="ghost mini" id="zincirEtkiKapat">Kapat</button>
    </div>
    <div class="meta">
      <b>Önce gerekenler (${z.once.length}):</b> ${z.once.length ? z.once.map(esc).join(", ") : "yok"} ·
      <b>Bu dersin açtıkları (${z.sonra.length}):</b> ${z.sonra.length ? z.sonra.slice(0, 10).map(esc).join(", ") + (z.sonra.length > 10 ? ` +${z.sonra.length - 10}` : "") : "yok"}
    </div>
    ${z.ders.status !== "done" ? `<div class="meta">Bu ders ertelenirse veya başarısız olunursa arkasındaki <b>${z.derinlik}</b> kademelik zincir bir sonraki döneme kayar.</div>` : ""}`;
  const kb = $("#zincirEtkiKapat");
  if(kb) kb.addEventListener("click", () => { el.hidden = true; el.innerHTML = ""; });
}

/* --- #5 Devamsızlık risk uyarısı ve bugünkü dersler hızlı işaretleme --- */
function renderDevamRiskSerit(){
  const el = $("#devamRiskSerit");
  if(!el) return;
  if(typeof devamDersleri !== "function" || typeof devamHesap !== "function"){ el.hidden = true; return; }
  const {liste} = devamDersleri();
  if(!liste.length){ el.hidden = true; el.innerHTML = ""; return; }
  const bugunIso = typeof devamBugunIso === "function" ? devamBugunIso() : gunKodu(new Date());
  const riskli = [];
  const bugunOturumlar = [];
  liste.forEach(p => {
    const h = devamHesap(p);
    if(h.g + h.y > 0 && (h.durum === "asti" || h.durum === "sinir")) riskli.push(h);
    if(h.ot){
      const k = devamDersKaydi(h.ders, false);
      h.ot.filter(o => o.iso === bugunIso).forEach(o => {
        bugunOturumlar.push({ders: h.ders, ad: p.cand.name || "", o, durum: (k.d && k.d[o.k]) || ""});
      });
    }
  });
  if(!riskli.length && !bugunOturumlar.length){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.className = "devamrisk" + (riskli.length ? " uyari" : "");
  el.innerHTML = `
    <div class="devamrisksatir">
      <b>${riskli.length ? `Devamsızlık riski (${riskli.length} ders)` : "Bugünün dersleri — hızlı devam işareti"}</b>
      <button type="button" class="ghost mini" id="drDevamAc">Devam takibini aç</button>
    </div>
    ${riskli.map(h => `<div class="devamrisksatir">
      <span><b class="mono">${esc(h.ders)}</b> · ${h.kalan < 0 ? `<span class="over">VF riski (${-h.kalan} fazla)</span>` : `son <b class="mono">${h.kalan}</b> devamsızlık hakkı`}</span>
      <span class="meta mono">%${h.oran ?? "—"}</span>
    </div>`).join("")}
    ${bugunOturumlar.map(({ders, o, durum}) => `<div class="devamrisksatir">
      <span><b class="mono">${esc(ders)}</b> <span class="meta mono">${hhmm(o.m.start)}–${hhmm(o.m.end)}</span></span>
      <span style="display:flex;gap:var(--sp-1)">
        <button type="button" class="ghost mini" data-dr-isaret="g" data-dr-ders="${esc(ders)}" data-dr-ot="${esc(o.k)}"
          aria-pressed="${durum === "g"}">✓ Geldim</button>
        <button type="button" class="ghost mini" data-dr-isaret="y" data-dr-ders="${esc(ders)}" data-dr-ot="${esc(o.k)}"
          aria-pressed="${durum === "y"}">✗ Gelmedim</button>
      </span>
    </div>`).join("")}`;
  const ac = $("#drDevamAc");
  if(ac) ac.addEventListener("click", () => gorunumAc("devamSection", true));
  el.querySelectorAll("[data-dr-isaret]").forEach(b => b.addEventListener("click", () => {
    const k = devamDersKaydi(b.dataset.drDers, true);
    k.d[b.dataset.drOt] = k.d[b.dataset.drOt] === b.dataset.drIsaret ? "" : b.dataset.drIsaret;
    if(!k.d[b.dataset.drOt]) delete k.d[b.dataset.drOt];
    devamKaydet();
    renderDevam();
    renderDevamRiskSerit();
    say2("Devam kaydı güncellendi");
  }));
}

/* --- #6 Ayazağa bina-bina yürüyüş süresi uyarıcısı --- */
const AYAZAGA_YURUME_DK = {
  "EEB|INB": 11, "EEB|MED": 9, "EEB|FEB": 10, "EEB|KMB": 12, "EEB|UUB": 8, "EEB|GMB": 10, "EEB|MDB": 11, "EEB|SDK": 12,
  "INB|MED": 8, "INB|FEB": 9, "INB|KMB": 6, "INB|UUB": 10, "INB|MDB": 5, "INB|GMB": 7, "INB|SDK": 13,
  "MED|FEB": 6, "MED|KMB": 8, "MED|UUB": 9, "MED|MDB": 9, "MED|GMB": 8, "MED|SDK": 7, "MED|YDY": 10,
  "FEB|KMB": 7, "FEB|UUB": 9, "FEB|MDB": 8, "FEB|GMB": 9, "FEB|SDK": 8, "FEB|YDY": 11,
  "KMB|UUB": 11, "KMB|MDB": 6, "KMB|GMB": 7, "KMB|SDK": 12,
  "UUB|MDB": 11, "UUB|GMB": 9, "UUB|SDK": 11,
  "EEB|YDY": 13, "INB|YDY": 14, "KMB|YDY": 13,
};
function binaKoduCikar(bina){
  const m = /^([A-ZÇĞİÖŞÜ]{2,4})\b/.exec(String(bina || "").trim().toUpperCase());
  return m ? m[1] : "";
}
function binaYurumeDakika(a, b){
  const ka = binaKoduCikar(a), kb = binaKoduCikar(b);
  if(!ka || !kb || ka === kb) return 0;
  const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
  return AYAZAGA_YURUME_DK[key] || 0;
}
function binaGecisAnalizi(liste){
  const duz = [];
  (liste || []).forEach(p => {
    const sec = p.sec || p.section;
    const ders = (p.cand && p.cand.course) || p.course || "";
    if(!sec || sec.online) return;
    (sec.meetings || []).forEach(m => {
      if(m.day && m.start != null && m.end != null && m.building){
        duz.push({ders, day: m.day, start: m.start, end: m.end, building: m.building, campus: m.campus || ""});
      }
    });
  });
  const uyarilar = [];
  for(let gun = 1; gun <= 5; gun++){
    const g = duz.filter(x => x.day === gun).sort((a, b) => a.start - b.start);
    for(let i = 1; i < g.length; i++){
      const once = g[i - 1], sonra = g[i];
      if(once.campus && sonra.campus && once.campus !== sonra.campus) continue;
      const ara = sonra.start - once.end;
      if(ara < 0 || ara > 15) continue;
      const dk = binaYurumeDakika(once.building, sonra.building);
      if(dk >= 8 && ara < dk){
        uyarilar.push({
          day: gun,
          onceDers: once.ders,
          sonraDers: sonra.ders,
          nereden: binaKoduCikar(once.building),
          nereye: binaKoduCikar(sonra.building),
          ara,
          yurumeDk: dk,
          bitis: once.end,
          baslangic: sonra.start,
        });
      }
    }
  }
  return uyarilar;
}

const KAMPUS_ULASIM_TABLOSU = {
  "Ayazağa|Gümüşsuyu": [60, "M2 Metro + yürüyüş · ~50 dk"],
  "Ayazağa|Maçka": [60, "M2 Metro + yürüyüş · ~50 dk"],
  "Ayazağa|Taşkışla": [60, "M2 Metro + yürüyüş · ~45 dk"],
  "Gümüşsuyu|Maçka": [30, "yürüyüş · ~20 dk"],
  "Gümüşsuyu|Taşkışla": [20, "Taksim yürüyüş · ~12 dk"],
  "Maçka|Taşkışla": [25, "Maçka Parkı / Teleferik · ~15 dk"],
  "Ayazağa|Tuzla": [120, "Marmaray + M2 Metro · ~110 dk"],
  "Gümüşsuyu|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
  "Maçka|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
  "Taşkışla|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
};
function kisaKampus(k){
  return String(k || "").trim().split(/\s+/)[0] || "";
}
function kampusUlasimBilgisi(a, b){
  const ka = kisaKampus(a), kb = kisaKampus(b);
  if(!ka || !kb || ka === kb) return null;
  const key = ka.localeCompare(kb, "tr") <= 0 ? `${ka}|${kb}` : `${kb}|${ka}`;
  const row = KAMPUS_ULASIM_TABLOSU[key];
  return row ? {min: row[0], route: row[1]} : {min: 60, route: "yerleşkeler arası ulaşım"};
}
function kampusGecisAnalizi(secimler){
  const duz = [];
  (secimler || []).forEach(p => {
    const s = p && p.sec;
    const ders = p && p.cand && p.cand.course;
    if(!s || !ders || s.online) return;
    (s.meetings || []).forEach(m => {
      if(m.day && m.campus) duz.push({ders, day: m.day, start: m.start, end: m.end, campus: m.campus});
    });
  });
  const uyarilar = [];
  for(let gun = 1; gun <= 5; gun++){
    const g = duz.filter(x => x.day === gun).sort((a, b) => a.start - b.start);
    for(let i = 1; i < g.length; i++){
      const once = g[i - 1], sonra = g[i];
      const u = kampusUlasimBilgisi(once.campus, sonra.campus);
      if(!u) continue;
      const ara = sonra.start - once.end;
      if(ara >= 0 && ara < u.min){
        uyarilar.push({
          day: gun,
          onceDers: once.ders,
          sonraDers: sonra.ders,
          nereden: kisaKampus(once.campus),
          nereye: kisaKampus(sonra.campus),
          ara,
          esik: u.min,
          yol: u.route,
          bitis: once.end,
          baslangic: sonra.start,
        });
      }
    }
  }
  return uyarilar;
}

/* --- #7 Kontenjan açılma farkı & izleme bildirimi --- */
function kontenjanFarkHesapla(once, simdi, izlenenSet){
  const degisen = [];
  if(!once || typeof once !== "object" || !simdi || typeof simdi !== "object") return degisen;
  Object.entries(simdi).forEach(([crn, cur]) => {
    const prev = once[crn];
    if(!prev || typeof prev.free !== "number" || typeof cur.free !== "number") return;
    const fark = cur.free - prev.free;
    const izli = !izlenenSet || izlenenSet.has(cur.course) || izlenenSet.has(crn);
    if(!izli) return;
    if(prev.free === 0 && cur.free > 0){
      degisen.push({tur: "acildi", crn, course: cur.course, once: prev.free, simdi: cur.free, fark});
    }else if(fark > 0){
      degisen.push({tur: "artti", crn, course: cur.course, once: prev.free, simdi: cur.free, fark});
    }else if(cur.free > 0 && cur.free <= 3 && prev.free > 3){
      degisen.push({tur: "azaldi", crn, course: cur.course, once: prev.free, simdi: cur.free, fark});
    }
  });
  return degisen;
}
function renderKontenjanFark(){
  const el = $("#kontenjanFark");
  if(!el) return;
  const izlenen = new Set();
  (DATA.watch || []).forEach(c => izlenen.add(c));
  ((DATA.savedPicks && DATA.savedPicks.picks) || []).forEach(p => { izlenen.add(p.course); izlenen.add(p.crn); });
  sel.forEach(p => { izlenen.add(p.course); izlenen.add(p.crn); });
  const simdi = {};
  Object.values(TUM_CAND()).forEach(c => (c.sections || []).forEach(s => {
    if(s.crn && (izlenen.has(c.course) || izlenen.has(s.crn))){
      simdi[s.crn] = {course: c.course, free: typeof s.free === "number" ? s.free : 0};
    }
  }));
  let eski = null;
  try{ eski = JSON.parse(localStorage_get("kontenjanAnlik") || "null"); }catch(e){ eski = null; }
  const genAt = (DATA.dataAge && DATA.dataAge.refreshedAt) || veriTarihi();
  if(!eski || !eski.map){
    localStorage_set("kontenjanAnlik", JSON.stringify({at: genAt, map: simdi}));
    el.hidden = true; el.innerHTML = "";
    return;
  }
  const farklar = eski.at !== genAt ? kontenjanFarkHesapla(eski.map, simdi, izlenen) : [];
  if(eski.at !== genAt && !farklar.length){
    localStorage_set("kontenjanAnlik", JSON.stringify({at: genAt, map: simdi}));
  }
  if(!farklar.length){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--sp-2)">
      <b>Kontenjan değişimi (${farklar.length} şube)</b>
      <button type="button" class="ghost mini" id="kfKapat">Tamam</button>
    </div>
    ${farklar.slice(0, 6).map(f => `<div class="devamrisksatir">
      <span><b class="mono">${esc(f.course)}</b> <span class="meta mono">CRN ${esc(f.crn)}</span> · ${
        f.tur === "acildi" ? `<b>+${f.simdi} yer açıldı!</b>`
        : f.tur === "artti" ? `+${f.fark} yer (${f.simdi} boş)`
        : `son ${f.simdi} yer kaldı`}</span>
      <button type="button" class="ghost mini" data-kf-ders="${esc(f.course)}">Şubeye bak</button>
    </div>`).join("")}`;
  $("#kfKapat").addEventListener("click", () => {
    localStorage_set("kontenjanAnlik", JSON.stringify({at: genAt, map: simdi}));
    el.hidden = true; el.innerHTML = "";
  });
  el.querySelectorAll("[data-kf-ders]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.kfDers;
    if(sel.some(x => x.course === k)) courseDialog(k); else addDialog(k);
  }));
}

/* --- #9 Ders başına bağlantılar & hızlı notlar (localStorage: itucap.dersNotlari) --- */
function guvenliUrl(u){
  const s = String(u || "").trim();
  if(!s) return "";
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : "";
}
let DERS_NOTLARI = null;
function dersNotlariOku(){
  if(DERS_NOTLARI) return DERS_NOTLARI;
  try{
    const o = JSON.parse(localStorage_get("dersNotlari") || "{}");
    DERS_NOTLARI = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ DERS_NOTLARI = {}; }
  return DERS_NOTLARI;
}
function dersNotuGetir(kod){
  const k = dersNotlariOku()[kod];
  if(!k || typeof k !== "object") return {ninova: "", syllabus: "", ofis: "", not: ""};
  return {
    ninova: guvenliUrl(k.ninova),
    syllabus: guvenliUrl(k.syllabus),
    ofis: String(k.ofis || "").trim().slice(0, 120),
    not: String(k.not || "").trim().slice(0, 300),
  };
}
function dersNotuKaydet(kod, v){
  const tum = dersNotlariOku();
  const temiz = {
    ninova: guvenliUrl(v && v.ninova),
    syllabus: guvenliUrl(v && v.syllabus),
    ofis: String((v && v.ofis) || "").trim().slice(0, 120),
    not: String((v && v.not) || "").trim().slice(0, 300),
  };
  if(!temiz.ninova && !temiz.syllabus && !temiz.ofis && !temiz.not) delete tum[kod];
  else tum[kod] = temiz;
  localStorage_set("dersNotlari", JSON.stringify(tum));
}
function dersNotuBolumuHTML(kod){
  const d = dersNotuGetir(kod);
  const dolu = !!(d.ninova || d.syllabus || d.ofis || d.not);
  const linkler = [
    d.ninova ? `<a class="dislink" href="${esc(d.ninova)}" target="_blank" rel="noopener noreferrer">Ninova ↗</a>` : "",
    d.syllabus ? `<a class="dislink" href="${esc(d.syllabus)}" target="_blank" rel="noopener noreferrer">İzlence ↗</a>` : "",
  ].filter(Boolean).join(" · ");
  return `<details class="dersnotkutu"${dolu ? " open" : ""}>
    <summary>Ders bağlantıları ve notlar${dolu ? " · kayıtlı" : ""}</summary>
    ${linkler ? `<div style="margin-top:var(--sp-2);font-size:var(--fs-sm)">${linkler}</div>` : ""}
    <div class="dersnotgrid">
      <label>Ninova bağlantısı (https://)
        <input type="url" id="dnNinova" placeholder="Ninova ders adresi" value="${esc(d.ninova)}"></label>
      <label>İzlence / kaynak bağlantısı
        <input type="url" id="dnSyllabus" placeholder="İzlence veya kaynak adresi" value="${esc(d.syllabus)}"></label>
      <label class="tam">Ofis saatleri / e-posta
        <input type="text" id="dnOfis" maxlength="120" placeholder="Örn. Çar 14:00–16:00 · EEB 3204" value="${esc(d.ofis)}"></label>
      <label class="tam">Kişisel not
        <input type="text" id="dnNot" maxlength="300" placeholder="Devam şartı, kaynak kitap, proje grubu vb." value="${esc(d.not)}"></label>
    </div>
    <div style="margin-top:var(--sp-2);display:flex;gap:var(--sp-2);align-items:center">
      <button type="button" class="ghost mini" id="dnKaydet">Notu kaydet</button>
      <span class="meta" id="dnDurum" role="status"></span>
    </div>
  </details>`;
}
function dersNotuBagla(kod){
  const btn = $("#dnKaydet");
  if(!btn) return;
  btn.addEventListener("click", () => {
    dersNotuKaydet(kod, {
      ninova: $("#dnNinova") ? $("#dnNinova").value : "",
      syllabus: $("#dnSyllabus") ? $("#dnSyllabus").value : "",
      ofis: $("#dnOfis") ? $("#dnOfis").value : "",
      not: $("#dnNot") ? $("#dnNot").value : "",
    });
    const st = $("#dnDurum");
    if(st) st.textContent = "Kaydedildi ✓";
    say2("Ders notu kaydedildi");
  });
}

/* --- #10 Seçmeli istek listesi (localStorage: itucap.secmeliIstek) --- */
let SECMELI_ISTEK = null;
function secmeliIstekOku(){
  if(SECMELI_ISTEK) return SECMELI_ISTEK;
  try{
    const a = JSON.parse(localStorage_get("secmeliIstek") || "[]");
    SECMELI_ISTEK = new Set(Array.isArray(a) ? a.map(String).filter(Boolean) : []);
  }catch(e){ SECMELI_ISTEK = new Set(); }
  return SECMELI_ISTEK;
}
function secmeliIstekMi(kod){ return secmeliIstekOku().has(String(kod || "")); }
function secmeliIstekDegistir(kod){
  const s = secmeliIstekOku(), k = String(kod || "");
  if(!k) return false;
  if(s.has(k)) s.delete(k); else s.add(k);
  localStorage_set("secmeliIstek", JSON.stringify([...s]));
  const wrap = $("#candIstekWrap");
  if(wrap) wrap.hidden = s.size === 0;
  return s.has(k);
}

/* --- #11 Tek sayfa yazdırılabilir dönem özeti (PDF) --- */
function donemOzetiHTML(){
  const ps = picks().slice().sort((a, b) => a.cand.course.localeCompare(b.cand.course));
  const finaller = typeof finalSatirlari === "function" ? finalSatirlari() : [];
  const bugunIso = gunKodu(new Date());
  const tarihler = (typeof kisiselTarihler === "function" ? kisiselTarihler() : [])
    .filter(k => !k.done && k.date >= bugunIso);
  const gunler = [1, 2, 3, 4, 5].map(g => {
    const bloklar = ps.flatMap(p => (p.sec.meetings || []).filter(m => m.day === g).map(m => ({
      ders: p.cand.course, crn: p.sec.crn, start: m.start, end: m.end,
      yer: p.sec.online ? "çevrimiçi" : yerYazi(m),
    }))).sort((a, b) => a.start - b.start);
    return {gun: GUN_TAM[g - 1], bloklar};
  });
  // Şablonda literal body/head/html etiketleri tek kalmalı (site_kur kabuk eşlemesi).
  const ac = "<!doctype html><" + 'html lang="tr"><' + 'head><meta charset="utf-8"><title>Dönem Özeti — ' + esc(donemYazi() || "İTÜ") + "</title><" + "style>";
  const orta = "<" + "/style><" + "/head><" + "body>";
  const kapat = "<" + "/body><" + "/html>";
  return `${ac}
    body{font-family:system-ui,-apple-system,sans-serif;color:#111;margin:16mm;font-size:10pt;line-height:1.4}
    h1{font-size:15pt;margin:0 0 2mm} h2{font-size:11pt;margin:6mm 0 2mm;border-bottom:1px solid #cbd5e1;padding-bottom:1mm}
    .meta{color:#475569;font-size:8.5pt;margin-bottom:4mm}
    .grid{display:grid;grid-template-columns:repeat(5,1fr);gap:3mm}
    .col{border:1px solid #cbd5e1;border-radius:4px;padding:2mm}
    .col h3{margin:0 0 2mm;font-size:9.5pt;border-bottom:1px solid #e2e8f0;padding-bottom:1mm}
    .blk{margin-bottom:2mm;padding:1.5mm;background:#f8fafc;border-left:2px solid #002855;font-size:8.5pt}
    table{width:100%;border-collapse:collapse;font-size:9pt}
    th,td{text-align:left;padding:1.5mm 2mm;border-bottom:1px solid #e2e8f0}
    th{color:#475569;font-size:8pt} .mono{font-family:ui-monospace,monospace}
    @media print{body{margin:10mm}}
  ${orta}
  <h1>Dönem Özeti ${donemYazi() ? "— " + esc(donemYazi()) : ""}</h1>
  <div class="meta">${ps.length} ders · ${totals().credits} kredi · ${totals().ects} AKTS · Notlar/GNO dahil değildir</div>
  <h2>Haftalık ders programı</h2>
  <div class="grid">${gunler.map(g => `<div class="col"><h3>${esc(g.gun)}</h3>${
    g.bloklar.length ? g.bloklar.map(b => `<div class="blk"><b class="mono">${esc(b.ders)}</b><br>
      <span class="mono">${hhmm(b.start)}–${hhmm(b.end)}</span> · ${esc(b.yer)}</div>`).join("")
    : `<div class="meta">Boş</div>`}</div>`).join("")}</div>
  <h2>CRN listesi</h2>
  <div class="mono" style="margin-bottom:3mm">${esc(ps.map(p => p.sec.crn).join(" "))}</div>
  ${tarihler.length ? `<h2>Yaklaşan vize, ödev ve teslimler</h2>
    <table><thead><tr><th>Tarih</th><th>Ders</th><th>Başlık</th><th>Tür</th><th>Ağırlık</th><th>Yer</th></tr></thead>
    <tbody>${tarihler.map(k => `<tr><td class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</td>
      <td class="mono">${esc(k.course || "Genel")}</td><td>${esc(k.title)}</td>
      <td>${esc(KISISEL_TUR[k.kind] || k.kind)}</td><td>${k.weight ? "%" + esc(k.weight) : "—"}</td>
      <td>${esc(k.place || "—")}</td></tr>`).join("")}</tbody></table>` : ""}
  ${finaller.length ? `<h2>Final sınavları</h2>
    <table><thead><tr><th>Tarih</th><th>Saat</th><th>Ders</th><th>Yer</th></tr></thead>
    <tbody>${finaller.map(({p, f}) => `<tr><td class="mono">${esc(isoToDmy(f.date))}</td>
      <td class="mono">${hhmm(f.start)}${f.end ? "–" + hhmm(f.end) : ""}</td>
      <td class="mono">${esc(p.cand.course)}</td><td>${esc(f.place || "—")}</td></tr>`).join("")}</tbody></table>` : ""}
  ${kapat}`;
}
function donemOzetiYazdir(){
  const w = window.open("", "_blank", "noopener,noreferrer");
  if(!w){ window.print(); return; }
  w.document.open();
  w.document.write(donemOzetiHTML());
  w.document.close();
  setTimeout(() => { try{ w.focus(); w.print(); }catch(e){} }, 120);
}

/* --- #12 Renkli kişisel / staj / kulüp / çalışma blokları (localStorage: itucap.mesgulTurleri) --- */
const MESGUL_TURLERI = {
  mesgul: "Meşgul",
  staj: "Staj / İş",
  kulup: "Kulüp",
  calisma: "Çalışma",
  kisisel: "Spor / Kişisel",
};
let MESGUL_TUR_MAP = null;
function mesgulTurOku(){
  if(MESGUL_TUR_MAP) return MESGUL_TUR_MAP;
  try{
    const o = JSON.parse(localStorage_get("mesgulTurleri") || "{}");
    MESGUL_TUR_MAP = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ MESGUL_TUR_MAP = {}; }
  return MESGUL_TUR_MAP;
}
function mesgulTurAnahtar(b){ return b && b.ok ? `${b.day}:${b.start}-${b.end}` : ""; }
function mesgulTurGetir(b){
  const k = mesgulTurAnahtar(b);
  return (k && mesgulTurOku()[k]) || "mesgul";
}
function mesgulTurKaydet(day, start, end, tur){
  const m = mesgulTurOku();
  const k = `${day}:${start}-${end}`;
  if(!tur || tur === "mesgul") delete m[k]; else m[k] = tur;
  localStorage_set("mesgulTurleri", JSON.stringify(m));
}

function hizliCebimYaz(saved){
  if(!LIVE) return;
  const items = (saved || []).filter(p => p && p.course && p.crn)
    .map(p => ({course: p.course, crn: p.crn}));
  if(items.length){
    localStorage_set("hizliCebim", JSON.stringify({
      term: DATA.termLabel || DATA.term || "",
      picks: items,
    }));
  }else{
    try{ localStorage.removeItem("itucap.hizliCebim"); }catch(e){}
  }
}

function renderSaved(){
  renderKayitDenetim();                     // Faz 163
  const sec = $("#savedSection");
  if(!sec) return;
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  hizliCebimYaz(saved);
  sec.hidden = !saved.length && !(DATA.alternatives || []).length;
  renderAlternatifler();                     // Faz 77
  if(!saved.length){
    $("#savedWhen").textContent = "Ana program kaydedilmemiştir; alternatif programlar aşağıdadır.";
    $("#savedList").innerHTML = ""; $("#savedActions").innerHTML = "";
    return;
  }

  const when = (DATA.savedPicks.savedAt || "").replace("T", " ").slice(0, 16);
  $("#savedWhen").textContent = (when ? when + " tarihinde kaydedildi" : "kaydedildi")
    + (donemYazi() ? " · " + donemYazi() : "");

  let kredi = 0, akts = 0, eksik = 0;
  const sorunlu = kayitSorunlari();                        // Faz 163
  const sorunSatiri = p => sorunlu.filter(x => x.course === p.course)
    .map(x => `<div class="miss">${esc(kayitSorunMetni(x))}</div>`).join("");
  const calismaBtn = ders => {
    const n = typeof calismaDersOzet === "function" ? calismaDersOzet(ders).dosyaSayisi : 0;
    return `<div class="savedcalisma"><button type="button" class="ghost mini" data-calisma-ders="${esc(ders)}">Haftalık çalışma${
      n ? ` (${n})` : ""}</button></div>`;
  };
  const kart = saved.map(p => {
    const hit = findSection(p.course, p.crn);
    if(!hit){ eksik++; return `<div class="savedcard">
      <b class="mono">${esc(p.course)}</b><span class="crn mono">${esc(p.crn)}</span>
      ${calismaBtn(p.course)}
      ${sorunSatiri(p) || `<div class="miss">şube bu dönemin verisinde bulunmamaktadır</div>`}</div>`; }
    kredi += hit.cand.credits || 0; akts += hit.cand.ects || 0;
    const saat = (hit.sec.meetings || []).map(m =>
      `${DAYS[m.day-1] || "?"} ${hhmm(m.start)}`).join(" · ") || saatsizYazi(hit.sec);
    return `<div class="savedcard ${hit.cand.role === "ANADAL" ? "" : "ikinci"}"
      style="${tonStil(p.course, hit.cand.role)}" ${drOz(p.course, hit.cand.role)}>
      <b class="mono">${esc(p.course)}</b><span class="crn mono">${esc(p.crn)}</span>
      <div class="when">${esc(hit.cand.name || "")}</div>
      <div class="when mono">${esc(saat)}</div>${calismaBtn(p.course)}${sorunSatiri(p)}</div>`;
  }).join("");

  $("#savedList").innerHTML = `${planNotuHTML("__ANA__")}
    <div class="savedgrid" style="margin-top:var(--sp-3)">${kart}</div>
    <div class="savedtotals">${saved.length} ders · <b class="mono">${kredi}</b> kredi
      · <b class="mono">${akts}</b> AKTS
      ${eksik ? ` · <b style="color:var(--warn)">${eksik} şube bulunamadı</b>` : ""}</div>`;

  const i = modeIndexFor(saved);
  const uyariKapali = !!(sorunlu.length && LIVE && kayitDenetimKapaliMi(sorunlu));
  $("#savedActions").innerHTML =
    `<button class="ghost primary" id="savedOpen">Programa yükle</button>
     <button class="ghost" id="savedCrn">CRN listesi</button>
     <button type="button" class="ghost" id="savedCalisma">Haftalık çalışma</button>
     <button type="button" class="ghost" id="savedNotBtn">Etiket / not</button>${
       uyariKapali ? `<button type="button" class="ghost" id="kdGoster">Değişiklik uyarısını göster</button>` : ""}`;
  $("#savedOpen").addEventListener("click", () => {
    if(i >= 0 && i !== mode) useMode(i);       /* dersin bulunduğu kipe geç */
    sel = saved.map(p => ({course: p.course, crn: p.crn}))
               .filter(p => sectionOf(p.course, p.crn));
    render();
    /* ★★ FAZ 47 — YÜKLEYİNCE HAFTALIK PROGRAMA GEÇ (kullanıcı 18.09.2026).
       Burada `scrollIntoView` vardı; Faz 46'da görünüm kipine geçince
       ÇALIŞMAZ oldu — hedef bölüm kapalı, kaydırılacak bir şey yok.
       Kullanıcı "yükle"ye basıp aynı ekranda kalıyordu: program yüklendi
       ama göründüğü yer kapalı. Görünüm değişikliği kaydırmanın yerini
       alıyor. */
    gorunumAc("schedSection", true);
  });
  $("#savedCrn").addEventListener("click", () => {
    const line = saved.map(p => p.crn).join(" ");
    openDialog(`<div class="eyebrow">Kayıt günü</div>
      <h2 style="margin-bottom:4px">Kaydedilen CRN'ler</h2>
      <p class="modenote" style="margin:2px 0 10px">Ders kaydı sırasında
        ${disLink("kepler")} sistemindeki “Ders Kayıt İşlemleri” ekranına girilecek
        numaralar. Araç, ders kaydı işlemini sizin adınıza yapmaz.</p>
      <label class="field"><span>Tümü (kopyala)</span>
        <input type="text" class="mono" readonly value="${esc(line)}"></label>
      `);
  });
  $("#savedList").querySelectorAll("[data-calisma-ders]").forEach(b => b.addEventListener("click", () => {
    if(typeof calismaDerseGit === "function") calismaDerseGit(b.dataset.calismaDers);
  }));
  const sc = $("#savedCalisma");
  if(sc) sc.addEventListener("click", () => gorunumAc("calismaSection", true));
  const sNot = $("#savedNotBtn");
  if(sNot) sNot.addEventListener("click", () => planNotDialog("__ANA__", "Kaydedilen program"));
  const goster = $("#kdGoster");
  if(goster) goster.addEventListener("click", () => {
    localStorage_set("kayitDenetimKapali", "");
    renderSaved();
  });
}

/* ★★ FAZ 77 — ALTERNATİF PROGRAMLAR (Plan B, Plan C…).
   Kayıt gününde bir şube dolunca çoğu zaman tek ders değil bütün program
   değişiyor (çakışmalar zincirleniyor). Öğrenci birkaç TAM program
   hazırlamak istiyor; araç yalnız bir tane saklıyordu. Ana program
   (`savedPicks`) aynen duruyor; alternatifler adlarıyla, aynı dönem
   anahtarıyla kullanıcı veritabanında (`saved_alt`). Her alternatifin tek
   satırlık özeti karşılaştırma için: ders, kredi, kampüs günü, saat
   aralığı, çakışma ve dolu şube — bunlar ELDEKİ veriyle hesaplanıyor;
   şubesi artık bulunmayan ders "bulunamadı" diye sayılıyor. */
const ALT_ONERI = ["Plan B", "Plan C", "Plan D", "Plan E", "Plan F", "Plan G"];
function altOzet(liste){
  const hits = liste.map(p => ({p, hit: findSection(p.course, p.crn)}));
  const var_ = hits.filter(x => x.hit);
  const kredi = +var_.reduce((a, x) => a + (x.hit.cand.credits || 0), 0).toFixed(1);
  const gun = new Set();
  let ilk = Infinity, son = -Infinity;
  var_.forEach(x => {
    if(x.hit.sec.online) return;
    (x.hit.sec.meetings || []).forEach(m => {
      gun.add(m.day); ilk = Math.min(ilk, m.start); son = Math.max(son, m.end);
    });
  });
  const carpisan = [];
  var_.forEach((a, i) => var_.slice(i + 1).forEach(b => {
    if(clash(a.hit.sec, b.hit.sec)) carpisan.push(`${a.p.course} ↔ ${b.p.course}`);
  }));
  return {n: liste.length, kredi, eksik: hits.length - var_.length,
          gun: [...gun].sort((a, b) => a - b), ilk, son, carpisan,
          dolu: var_.filter(x => x.hit.sec.capacity && yerSayisi(x.hit.sec) === 0)
                    .map(x => x.p.course)};
}
const programAnahtari = (liste) => liste.map(p => p.course + "@" + p.crn).sort().join("|");
function altYukle(a){
  const i = modeIndexFor(a.picks);
  if(i >= 0 && i !== mode) useMode(i);
  geriKaydet(`${a.name} yüklendi`);
  sel = a.picks.map(p => ({course: p.course, crn: p.crn})).filter(p => sectionOf(p.course, p.crn));
  render();
  gorunumAc("schedSection", true);
}
function renderAlternatifler(){
  const kutu = $("#altList");
  if(!kutu) return;
  const alts = DATA.alternatives || [];
  if(!alts.length){ kutu.innerHTML = ""; return; }
  const simdi = currentKey();
  kutu.innerHTML = `<div class="altbaslik"><h3>Alternatif programlar</h3>
      <span class="meta">${alts.length} / ${DATA.alternativesMax || alts.length}</span>
      <button class="ghost mini" id="altKarsilastir">Yan yana karşılaştır</button></div>
    ${alts.map((a, i) => {
      const o = altOzet(a.picks);
      const when = (a.savedAt || "").replace("T", " ").slice(0, 16);
      return `<div class="altsatir">
        <div class="altad"><b>${esc(a.name)}</b>${programAnahtari(a.picks) === simdi
          ? ` <span class="chip credit">ızgarada</span>` : ""}
          <span class="meta">${esc(when)}</span></div>
        ${planNotuHTML(a.name)}
        <div class="altozet">${o.n} ders · <b class="mono">${o.kredi}</b> kredi${o.gun.length
          ? ` · ${o.gun.length} gün kampüste (${o.gun.map(d => DAYS[d - 1]).join(" ")})
             · <span class="mono">${hhmm(o.ilk)}–${hhmm(o.son)}</span>` : ""}${o.carpisan.length
          ? ` · <span class="uyari">çakışma: ${o.carpisan.map(esc).join(", ")}</span>` : ""}${o.dolu.length
          ? ` · <span class="uyari">dolu: ${o.dolu.map(esc).join(", ")}</span>` : ""}${o.eksik
          ? ` · <span class="uyari">${o.eksik} şube bu dönemin verisinde bulunamadı</span>` : ""}${
          altSaatDegisen(a.name).length
          ? ` · <span class="uyari">saati değişen: ${altSaatDegisen(a.name).map(esc).join(", ")}</span>` : ""}</div>
        <div class="altdugmeler">
          <button class="ghost mini" data-altyukle="${i}">Programa yükle</button>
          <button class="ghost mini" data-altcrn="${i}">CRN'ler</button>
          <button type="button" class="ghost mini" data-altnot="${i}">Etiket / not</button>
          ${LIVE ? `<button class="ghost mini" data-altsil="${i}">Sil</button>` : ""}</div>
      </div>`;
    }).join("")}`;
  const kk = $("#altKarsilastir");
  if(kk) kk.addEventListener("click", () => karsilastirDialog("kayitli"));
  kutu.querySelectorAll("[data-altyukle]").forEach(b =>
    b.addEventListener("click", () => altYukle(alts[+b.dataset.altyukle])));
  kutu.querySelectorAll("[data-altcrn]").forEach(b => b.addEventListener("click", () => {
    const a = alts[+b.dataset.altcrn];
    openDialog(`<div class="eyebrow">Kayıt günü</div>
      <h2 style="margin-bottom:4px">${esc(a.name)} — CRN'ler</h2>
      <p class="modenote" style="margin:2px 0 10px">${disLink("kepler")} “Ders Kayıt
        İşlemleri” ekranına girilecek numaralar.</p>
      <label class="field"><span>Tümü (kopyala)</span>
        <input type="text" class="mono" readonly value="${esc(a.picks.map(p => p.crn).join(" "))}"></label>`);
  }));
  kutu.querySelectorAll("[data-altnot]").forEach(b => b.addEventListener("click", () => {
    const a = alts[+b.dataset.altnot];
    if(a) planNotDialog(a.name, a.name);
  }));
  /* Silme geri alınamıyor: ilk dokunuş sorar, ikincisi siler. */
  kutu.querySelectorAll("[data-altsil]").forEach(b => b.addEventListener("click", async () => {
    const a = alts[+b.dataset.altsil];
    if(b.dataset.onay !== "1"){
      b.dataset.onay = "1"; b.textContent = `“${a.name}” silinsin mi? Onaylayınız`; return;
    }
    const geri = dugmeMesgul(b, "Siliniyor…");
    try{
      planNotuKaydet(a.name, {etiketler: [], not: ""});
      applyState(await api("/api/alternatif/sil", {name: a.name}), {koru: true});
    }catch(err){ geri(); hataBildir(b, err); }
  }));
}
function altKaydetDialog(){
  if(!sel.length) return;
  const alts = DATA.alternatives || [];
  const adlar = alts.map(a => a.name);
  const oneri = ALT_ONERI.find(x => !adlar.includes(x)) || "";
  const seciliEt = new Set();
  openDialog(`<div class="eyebrow">Alternatif program</div>
    <h2 style="margin-bottom:4px">Alternatif olarak kaydet</h2>
    <p class="modenote" style="margin:2px 0 10px">Izgaradaki program
      (<b class="mono">${sel.length}</b> ders) adıyla saklanır; ana kaydedilen program
      değişmez. Kayıt gününde bir şube dolduğunda alternatife tek dokunuşla geçilebilir
      ve CRN'leri “Kayıt günü” penceresinde de listelenir. En çok
      <b>${DATA.alternativesMax || 5}</b> alternatif kaydedilebilir.</p>
    <label class="field"><span>Ad</span>
      <input type="text" id="altAd" maxlength="40" value="${esc(oneri)}"></label>
    ${adlar.length ? `<div class="hint">Kayıtlı: ${adlar.map(esc).join(", ")} — aynı ad
      yazılırsa o alternatifin üzerine kaydedilir.</div>` : ""}
    <div class="field"><span>Etiketler (isteğe bağlı)</span>
      <div class="planetiketsec" id="altEtiketler">
        ${PLAN_ETIKETLERI.map(e => `<button type="button" class="ghost mini" data-altet="${esc(e)}"
          aria-pressed="false">${esc(e)}</button>`).join("")}
      </div></div>
    <label class="field"><span>Kısa not (isteğe bağlı)</span>
      <input type="text" id="altNot" maxlength="140" placeholder="Örn. Cuma boş, güvenli kontenjan"></label>
    <div style="margin-top:10px"><button class="ghost primary" id="altKaydetOk">Kaydet</button>
      <span class="hint" id="altDurum" role="status"></span></div>`);
  $("#altEtiketler").querySelectorAll("[data-altet]").forEach(b => b.addEventListener("click", () => {
    const e = b.dataset.altet;
    if(seciliEt.has(e)) seciliEt.delete(e); else seciliEt.add(e);
    b.setAttribute("aria-pressed", String(seciliEt.has(e)));
  }));
  const ok = $("#altKaydetOk");
  ok.addEventListener("click", async () => {
    const geri = dugmeMesgul(ok, "Kaydediliyor…");
    await bekleBoyansin();
    try{
      const ad = ($("#altAd").value || "").trim();
      const not = ($("#altNot").value || "").trim();
      applyState(await api("/api/alternatif", {name: ad, picks: sel}), {koru: true});
      if(ad && (seciliEt.size || not)) planNotuKaydet(ad, {etiketler: [...seciliEt], not});
      renderSaved();
      $("#detail").close();
    }catch(err){
      geri(); $("#altDurum").textContent = err.message || String(err);
    }
  });
}

/* ---------- programı kaydet / CRN listesi ---------- */
function savedKey(){
  return (DATA.savedPicks && DATA.savedPicks.picks || [])
    .map(p => p.course + "@" + p.crn).sort().join("|");
}
function currentKey(){
  return sel.map(x => x.course + "@" + x.crn).sort().join("|");
}
function renderSaveState(){
  renderSaved();                 // kaydedilen bölüm her çizimde güncel kalsın
  renderDevam();                 // Faz 170 — kaydedilen program değişince devam da
  if(typeof renderCalisma === "function") renderCalisma();  // Faz 178
  const btn = $("#savePicks"), mark = $("#savedMark");
  const saved = DATA.savedPicks || {picks: [], savedAt: ""};
  const dirty = currentKey() !== savedKey();
  if(btn){
    /* ★ Düğme KALICI bir eleman; kaydederken dugmeMesgul onu "meşgul" (dönen
       halka, KİLİTLİ) yapıyor. Her yeniden çizimde TEMİZ duruma döndür — yoksa
       kaydedip başka programa/kipe geçince düğme "Kaydediliyor…" kilitli takılı
       kalıyor ve yeni programı KAYDEDEMİYORDUN (kullanıcı raporu 31.08.2026).
       Kaydetme sırasındaki meşgul hâli await boyunca duruyor; bu sıfırlama
       ancak kaydetme bitip sayfa yeniden çizilince çalışıyor. */
    btn.disabled = false;
    btn.classList.remove("mesgul");
    btn.textContent = "Programı kaydet";
    btn.hidden = !LIVE || !dirty || !sel.length;
  }
  const alt = $("#altKaydet");                 // Faz 77
  if(alt) alt.hidden = !LIVE || !sel.length;
  if(mark){
    mark.hidden = !(saved.picks.length && !dirty);
    mark.textContent = "kaydedildi" + (saved.savedAt
      ? " · " + saved.savedAt.replace("T", " ").slice(0, 16) : "");
  }
}
function wirePicks(){
  const btn = $("#savePicks");
  if(btn && LIVE) btn.onclick = async () => {
    const geri = dugmeMesgul(btn, "Kaydediliyor…");
    await bekleBoyansin();          // ★ halka boyansın (Pyodide blokluyor)
    try{
      // ★ Önce kaydet, sonra durumu tazele. (Başarıda sayfa yeniden
      //   kuruluyor, düğme zaten yenileniyor; geri() yalnız hata yolunda.)
      // ★ Faz 53: `koru` — kip ve ızgara OLDUĞU GİBİ kalıyor. Eskiden
      //   applyState kip 0'a dönüp kaydedileni yeniden yüklüyordu; başka
      //   kipte kaydeden kişi kendini öbür kipte buluyordu.
      applyState(await api("/api/picks", {picks: sel}), {koru: true});
    }catch(err){
      geri(); hataBildir(btn, err);
    }
  };
  const alt = $("#altKaydet");
  if(alt && LIVE) alt.onclick = altKaydetDialog;
  const crn = $("#crnBtn");
  if(crn) crn.onclick = crnDialog;
  const yukle = $("#crnLoad");
  if(yukle) yukle.onclick = crnLoadDialog;
  const ics = $("#icsBtn");
  if(ics) ics.onclick = takvimDialog;
  const png = $("#pngBtn");
  if(png) png.onclick = resimDialog;                  // Faz 135: önizlemeli pencere
  const dan = $("#danismanBtn");
  if(dan) dan.onclick = danismanDialog;
  const pay = $("#shareBtn");
  if(pay) pay.onclick = paylasDialog;
  const bd = $("#bosDerslikBtn");                    // Faz 189
  if(bd) bd.onclick = bosDerslikDialog;
}

function paylasDialog(){
  const url = paylasBaglantisi();
  if(!url){ openDialog(`<div class="empty">Programda ders bulunmamaktadır.</div>`); return; }
  openDialog(`
    <div class="eyebrow">Paylaş</div>
    <h2 style="margin-bottom:4px">Program bağlantısı</h2>
    <p class="modenote" style="margin:2px 0 10px">Bağlantı <b>yalnızca CRN'leri</b>
      içerir. Notlarınız, transkriptiniz ve bölüm bilginiz <b>bağlantıya eklenmez</b>;
      bağlantıyı açan kişi yalnızca haftalık programı görür.</p>
    <label class="field"><span>Kopyala</span>
      <input type="text" id="shareUrl" class="mono" readonly value="${esc(url)}">
      <span class="hint" id="shareCopied">Tıklandığında seçilir.</span></label>
    ${arkadasBolumu()}`);
  arkadasBagla();
  const inp = $("#shareUrl");
  if(inp) inp.addEventListener("click", () => {
    inp.select();
    navigator.clipboard && navigator.clipboard.writeText(url)
      .then(() => { $("#shareCopied").textContent = "kopyalandı ✓"; })
      .catch(() => {});
  });
}

/* ---------- arkadaşla karşılaştır (Faz 142) ----------
   ★ Denetim N5. "Bağlantı" bir yöne çalışıyordu: arkadaşın bağlantını açınca
   SENİN programını görüyor ama kendi programını kaybediyordu (bağlantı
   ızgarayı eziyor). Burada arkadaşın bağlantısı (ya da CRN'leri) yalnız
   OKUNUYOR: ortak dersler, aynı şube, ortak boş saatler. Izgaraya dokunan
   tek şey kullanıcının "onun şubesine geç" tıkı (geri alınabilir).
   ✔ Gizlilik: bağlantı yalnız CRN taşıyor; hiçbir şey kaydedilmiyor. */
let ARKADAS_GRUP = [];
function arkadasBolumu(){
  ARKADAS_GRUP = [];
  return `<div class="arkadas">
    <h3 class="arkbaslik">Arkadaşla karşılaştır</h3>
    <p class="modenote">Arkadaşınızın paylaştığı bağlantıyı ya da CRN'lerini yapıştırınız:
      ortak dersler, aynı şubeler ve ortak boş saatler gösterilir.
      Birden fazla arkadaş (en çok 4 kişi) ekleyerek grupça boş saatleri de görebilirsiniz.
      Programınız değişmez.</p>
    <label class="field"><span>Arkadaş adı (isteğe bağlı — çoklu karşılaştırma için)</span>
      <input type="text" id="arkAd" maxlength="24" placeholder="Örn. Ali, Ece"></label>
    <label class="field"><span>Arkadaşın bağlantısı veya CRN'leri</span>
      <textarea id="arkIn" rows="2" class="mono"
        placeholder="…#crn=12486,13524 ya da 12486 13524"></textarea></label>
    <div class="dlgactions"><span class="msg" id="arkMsg" role="status" aria-live="polite"></span>
      <button class="ghost" type="button" id="arkGrupEkle">Gruba ekle</button>
      <button class="ghost primary" id="arkGo">Karşılaştır</button></div>
    <div id="arkGrupChips" style="display:flex;flex-wrap:wrap;gap:var(--sp-2);margin-top:var(--sp-2)"></div>
    <div id="arkSonuc"></div></div>`;
}

/** Bağlantıdan ya da düz metinden CRN'ler (bağlantıda yalnız `crn=` kısmı). */
function arkadasCrnleri(metin){
  const m = /[#&?]crn=([\d,]+)/.exec(metin || "");
  return ((m ? m[1] : metin || "").match(/\d{3,}/g) || [])
    .filter((c, i, a) => a.indexOf(c) === i);
}

const _ARK_BAS = 8 * 60 + 30, _ARK_SON = 17 * 60 + 30, _ARK_EN_AZ = 60;
/** İki veya daha fazla programın da boş olduğu gündüz aralıkları (en az bir saat). */
function ortakBosSaatler(benim, onun){
  const out = [];
  for(let gun = 1; gun <= 5; gun++){
    const dolu = [...benim, ...onun].filter(m => m.day === gun && m.start != null && m.end != null)
      /* Bitişler "11:29" biçiminde: beşe yuvarlayınca boşluk 11:30'da başlar. */
      .map(m => [Math.max(m.start, _ARK_BAS), Math.min(Math.ceil(m.end / 5) * 5, _ARK_SON)])
      .filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
    let t = _ARK_BAS;
    const bos = [];
    dolu.forEach(([a, b]) => { if(a - t >= _ARK_EN_AZ) bos.push([t, a]); t = Math.max(t, b); });
    if(_ARK_SON - t >= _ARK_EN_AZ) bos.push([t, _ARK_SON]);
    if(bos.length) out.push({gun, bos});
  }
  return out;
}

function arkadasIzgaraHTML(bos, ortakBloklar){
  const bosMap = new Map((bos || []).map(g => [g.gun, g.bos]));
  return `<div class="arkadasgrid">${[1, 2, 3, 4, 5].map(gun => {
    const gunBos = bosMap.get(gun) || [];
    const gunOrtak = (ortakBloklar || []).filter(x => x.day === gun).sort((a, b) => a.start - b.start);
    return `<div class="arkadasgun"><b>${DAYS[gun - 1]}</b>
      ${gunOrtak.map(x => `<div class="arkadasblok ortak"><b class="mono">${esc(x.course)}</b><br><span class="mono">${hhmm(x.start)}–${hhmm(x.end)}</span></div>`).join("")}
      ${gunBos.map(([a, b]) => `<div class="arkadasblok bos">Boş<br><span class="mono">${hhmm(a)}–${hhmm(b)}</span></div>`).join("")}
      ${!gunOrtak.length && !gunBos.length ? `<span class="meta">—</span>` : ""}
    </div>`;
  }).join("")}</div>`;
}

function arkadasKarsilastir(bulunan){
  const zaman = mt => (mt || []).filter(m => m.day && m.start != null)
    .map(m => `${GUNAD[m.day - 1]} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ") || "saat yok";
  const ps = picks();
  const benimDers = new Map(ps.map(p => [p.cand.course, p]));
  const ayni = [], farkliSube = [], yalnizOnun = [];
  bulunan.forEach(x => {
    const p = benimDers.get(x.course);
    if(!p) yalnizOnun.push(x);
    else if(p.sec.crn === x.crn) ayni.push(x);
    else farkliSube.push({x, p});
  });
  const yalnizBenim = ps.filter(p => !bulunan.some(x => x.course === p.cand.course));
  const benimSaat = ps.flatMap(p => p.sec.meetings || []);
  const onunSaat = bulunan.flatMap(x => x.meetings || []);
  const bos = ortakBosSaatler(benimSaat, onunSaat);
  const ortakBloklar = ayni.flatMap(x => (x.meetings || []).filter(m => m.day && m.start != null)
    .map(m => ({course: x.course, day: m.day, start: m.start, end: m.end})));
  const satir = (kod, ad, ek) => `<li><b class="mono">${esc(kod)}</b>${
    ad ? ` <span class="ydad">${esc(ad)}</span>` : ""}${ek || ""}</li>`;
  return `
    <div class="arkozet"><b class="mono">${ayni.length}</b> aynı şube ·
      <b class="mono">${farkliSube.length}</b> aynı ders, farklı şube ·
      <b class="mono">${yalnizOnun.length}</b> yalnız onda ·
      <b class="mono">${yalnizBenim.length}</b> yalnız sizde</div>
    ${ayni.length ? `<h4>Aynı şube (birlikte derstesiniz)</h4><ul class="arkliste">${
      ayni.map(x => satir(x.course, x.name, ` <span class="meta">CRN ${esc(x.crn)} · ${esc(zaman(x.meetings))}</span>`)).join("")}</ul>` : ""}
    ${farkliSube.length ? `<h4>Aynı ders, farklı şube</h4><ul class="arkliste">${
      farkliSube.map(({x, p}) => satir(x.course, x.name,
        ` <span class="meta">sizde ${esc(zaman(p.sec.meetings))} · onda ${esc(zaman(x.meetings))}</span>
         <button class="ghost mini" data-arkgec="${esc(x.course)}" data-crn="${esc(x.crn)}"
           >onun şubesine geç</button>`)).join("")}</ul>` : ""}
    ${yalnizOnun.length ? `<h4>Yalnız onun programında</h4><ul class="arkliste">${
      yalnizOnun.map(x => satir(x.course, x.name, ` <span class="meta">${esc(zaman(x.meetings))}</span>`)).join("")}</ul>` : ""}
    <h4>İkinizin de boş olduğu saatler</h4>
    ${bos.length ? `<ul class="arkliste">${bos.map(g => `<li><b>${GUNAD[g.gun - 1]}</b> ${
      g.bos.map(([a, b]) => `<span class="mono">${hhmm(a)}–${hhmm(b)}</span>`).join(", ")}</li>`).join("")}</ul>
      ${arkadasIzgaraHTML(bos, ortakBloklar)}
      <p class="modenote">Yalnız ders saatlerine göre; 08:30–17:30 arası, en az bir saatlik
        aralıklar. Saati ilan edilmemiş dersler hesaba katılmamıştır.</p>`
      : `<p class="modenote">08:30–17:30 arasında ikinizin de boş olduğu bir saatlik aralık bulunmamaktadır.</p>`}`;
}

function arkadasGrupHTML(grup){
  const ps = picks();
  const benimSaat = ps.flatMap(p => p.sec.meetings || []);
  const digerSaat = grup.flatMap(g => g.bulunan.flatMap(x => x.meetings || []));
  const bos = ortakBosSaatler(benimSaat, digerSaat);
  const benimCrn = new Map(ps.map(p => [p.sec.crn, p]));
  const ortakBloklar = [];
  const ortakDersler = [];
  benimCrn.forEach((p, crn) => {
    const kimler = grup.filter(g => g.bulunan.some(x => x.crn === crn)).map(g => g.ad);
    if(kimler.length){
      ortakDersler.push({course: p.cand.course, crn, kimler});
      (p.sec.meetings || []).filter(m => m.day && m.start != null).forEach(m =>
        ortakBloklar.push({course: p.cand.course, day: m.day, start: m.start, end: m.end}));
    }
  });
  return `
    <h4>Grup özeti (Siz + ${grup.map(g => esc(g.ad)).join(", ")})</h4>
    ${ortakDersler.length ? `<ul class="arkliste">${ortakDersler.map(o =>
      `<li><b class="mono">${esc(o.course)}</b> <span class="meta">CRN ${esc(o.crn)} · ${o.kimler.map(esc).join(", ")} ile aynı şube</span></li>`).join("")}</ul>` : ""}
    <h4>Herkesin ortak boş olduğu saatler (${grup.length + 1} kişi)</h4>
    ${bos.length ? `<ul class="arkliste">${bos.map(g => `<li><b>${GUNAD[g.gun - 1]}</b> ${
      g.bos.map(([a, b]) => `<span class="mono">${hhmm(a)}–${hhmm(b)}</span>`).join(", ")}</li>`).join("")}</ul>
      ${arkadasIzgaraHTML(bos, ortakBloklar)}`
      : `<p class="modenote">08:30–17:30 arasında tüm grubun ortak boş olduğu bir saatlik aralık bulunmamaktadır.</p>`}`;
}

function arkadasBagla(){
  const go = $("#arkGo"), grupBtn = $("#arkGrupEkle");
  if(!go) return;
  const not = (metin, kotu) => {
    const el = $("#arkMsg");
    if(el){ el.textContent = metin; el.className = "msg" + (kotu ? " bad" : ""); }
  };
  const grupCiz = () => {
    const ch = $("#arkGrupChips");
    if(!ch) return;
    ch.innerHTML = ARKADAS_GRUP.map((g, i) => `<span class="chip">${esc(g.ad)} (${g.bulunan.length} ders)
      <button type="button" class="ghost mini" data-ark-sil="${i}" aria-label="${esc(g.ad)} kaldır">×</button></span>`).join("");
    ch.querySelectorAll("[data-ark-sil]").forEach(b => b.addEventListener("click", () => {
      ARKADAS_GRUP.splice(+b.dataset.arkSil, 1);
      grupCiz();
      const kutu = $("#arkSonuc");
      if(kutu) kutu.innerHTML = ARKADAS_GRUP.length >= 2 ? arkadasGrupHTML(ARKADAS_GRUP)
        : ARKADAS_GRUP.length === 1 ? arkadasKarsilastir(ARKADAS_GRUP[0].bulunan) : "";
    }));
  };
  const coz = async () => {
    const liste = arkadasCrnleri($("#arkIn").value);
    if(!liste.length){ not("bağlantıda CRN bulunamadı", true); return null; }
    not("aranıyor…");
    const cevap = await api("/api/crn", {crns: liste});
    const bulunan = (cevap.crn && cevap.crn.found) || [];
    const eksik = (cevap.crn && cevap.crn.missing) || [];
    if(!bulunan.length){ not(`hiçbiri bu dönemin verisinde bulunamadı (${eksik.join(", ")})`, true); return null; }
    not(eksik.length ? `${eksik.length} CRN bu dönemin verisinde bulunamadı: ${eksik.join(", ")}` : "");
    return bulunan;
  };
  const baglaGec = (bulunan) => {
    const kutu = $("#arkSonuc");
    if(!kutu) return;
    kutu.querySelectorAll("[data-arkgec]").forEach(b => b.addEventListener("click", () => {
      injectSections(bulunan.filter(x => x.course === b.dataset.arkgec));
      choose(b.dataset.arkgec, b.dataset.crn);
      b.disabled = true; b.textContent = "geçildi ✓";
      say2(`${b.dataset.arkgec}: arkadaşınızın şubesine geçildi (geri alınabilir)`);
    }));
  };
  go.addEventListener("click", async () => {
    try{
      const bulunan = await coz();
      if(!bulunan) return;
      ARKADAS_GRUP = [];
      grupCiz();
      const kutu = $("#arkSonuc");
      kutu.innerHTML = arkadasKarsilastir(bulunan);
      baglaGec(bulunan);
    }catch(err){ not(err.message, true); }
  });
  if(grupBtn) grupBtn.addEventListener("click", async () => {
    if(ARKADAS_GRUP.length >= 4){ not("En fazla 4 arkadaş eklenebilir", true); return; }
    try{
      const bulunan = await coz();
      if(!bulunan) return;
      const ad = ($("#arkAd") && $("#arkAd").value.trim()) || `Arkadaş ${ARKADAS_GRUP.length + 1}`;
      ARKADAS_GRUP.push({ad, bulunan});
      if($("#arkAd")) $("#arkAd").value = "";
      if($("#arkIn")) $("#arkIn").value = "";
      grupCiz();
      const kutu = $("#arkSonuc");
      kutu.innerHTML = ARKADAS_GRUP.length >= 2 ? arkadasGrupHTML(ARKADAS_GRUP) : arkadasKarsilastir(bulunan);
      if(ARKADAS_GRUP.length === 1) baglaGec(bulunan);
    }catch(err){ not(err.message, true); }
  });
}

/* ---------- CRN'den program yükle ----------
   ★ Kullanıcı isteği 23.08.2026. OBS'de kaydını yaptıktan sonra CRN'leri
   yapıştırıp GERÇEK programını görebilmek için.

   ⚠️ Planında OLMAYAN ders de yükleniyor ('plan dışı' etiketiyle). Gizleseydik
   kullanıcı gerçek programını göremezdi — serbest seçmeli, ortak zorunlu ya da
   başka bir bölümden alınan ders de kayıtta olabiliyor.
   ⚠️ Bulunamayan CRN sessizce atılmıyor: 8 yapıştırıp 6 ders görürsen hangi
   ikisinin düştüğünü bilmelisin. */
function crnLoadDialog(){
  openDialog(`
    <div class="eyebrow">Kayıt sonrası</div>
    <h2 style="margin-bottom:4px">CRN'den program yükle</h2>
    <p class="modenote" style="margin:2px 0 10px">Kepler'de kayıt yapıldıysa kayıtlı
      derslerin CRN'leri buraya yapıştırılarak kesinleşen program ızgarada
      görüntülenebilir. Bu işlem yalnızca <b>görüntüleme</b> amaçlıdır; araç Kepler'e
      veya OBS'ye veri göndermez.</p>
    <label class="field"><span>CRN'ler (boşluk, virgül veya satır ile ayrılmış)</span>
      <textarea id="crnIn" rows="4" class="mono"
        placeholder="12486 13524 12550"></textarea></label>
    <div class="dlgactions"><span class="msg" id="crnMsg"></span>
      <button class="ghost primary" id="crnGo">Yükle</button></div>`);
  const not = (metin, kotu) => {
    const el = $("#crnMsg");
    if(el){ el.textContent = metin; el.className = "msg" + (kotu ? " bad" : ""); }
  };
  $("#crnGo").addEventListener("click", async () => {
    const liste = ($("#crnIn").value.match(/\d{3,}/g) || []);
    if(!liste.length){ not("CRN bulunamadı", true); return; }
    not("aranıyor…");
    try{
      const cevap = await api("/api/crn", {crns: liste});
      const bulunan = (cevap.crn && cevap.crn.found) || [];
      const eksik = (cevap.crn && cevap.crn.missing) || [];
      if(!bulunan.length){
        not(`hiçbiri bulunamadı (${eksik.join(", ")})`, true); return;
      }
      loadFromCrn(bulunan);
      $("#detail").close();
      if(eksik.length)
        alertLine(`${bulunan.length} ders yüklendi · ${eksik.length} CRN ` +
                  `bu dönemin verisinde bulunamadı: ${eksik.join(", ")}`);
    }catch(err){ not(err.message, true); }
  });
}

/* Bulunan şubeleri aday havuzuna ENJEKTE edip seçime alıyor.
   Havuza koymadan `sel`e yazmak işe yaramaz: ızgara `CAND` üzerinden
   çiziliyor ve bilmediği dersi gösteremez. */
/* Şubeleri havuza yazar ve dersin aday nesnesini döndürür.
   ⚠️ Aday havuzuna da (`M().candidates`) giriyor: yalnız `CAND`'a yazmak
   ızgarayı doldururdu ama ders aday tablosunda görünmezdi ve "nereden
   geldi bu" sorusunu cevapsız bırakırdı. */
function injectSections(bulunan){
  const dokunulan = [];
  bulunan.forEach(x => {
    const sec = {crn: x.crn, capacity: x.capacity, enrolled: x.enrolled,
                 free: Math.max(0, (x.capacity||0) - (x.enrolled||0)),
                 instructor: x.instructor || "", online: !!x.online,
                 sinav: x.sinav || null,                       /* Faz 111 */
                 finals: x.finals || [],                       /* Faz 150 */
                 meetings: (x.meetings || []).map(m => ({
                   day: m.day, start: m.start, end: m.end,
                   building: m.building, room: m.room || "", campus: m.campus}))};
    let cand = CAND[x.course];
    if(cand){
      if(!cand.sections.some(s => s.crn === x.crn)) cand.sections.push(sec);
    }else{
      cand = {course: x.course, name: x.name, altName: x.altName || "",
              role: x.role === "PLAN_DISI" ? "PLAN_DISI" : x.role,
              ects: x.ects, credits: x.credits, unlocks: 0, tier: 0,
              critical: false, required: false, slotId: 0, planId: 0,
              /* ★ `pool` BOŞ ve `slotId` 0 — plan dışı ders HİÇBİR SLOTU
                 doldurmuyor. Kredisi yüke ve çakışmaya girer, ilerleme
                 yüzdesine girmez. Projenin ana hata sınıfı tam burada:
                 alınmamış bir şartı alınmış saymak. */
              pool: "", score: 0, opens: [], denkOf: x.denkOf || "",
              reasons: [x.role === "PLAN_DISI"
                        ? "plan dışı; hiçbir şartı karşılamaz"
                        : x.denkOf ? `${x.denkOf} yerine (resmî denklik)` : "CRN ile eklendi"],
              sections: [sec]};
      CAND[x.course] = cand;
      MODES.forEach(m => { if(!(m.candidates || []).some(c => c.course === x.course))
        (m.candidates = m.candidates || []).push(cand); });
    }
    dokunulan.push(cand);
  });
  return dokunulan;
}

function loadFromCrn(bulunan){
  injectSections(bulunan);
  sel = bulunan.map(x => ({course: x.course, crn: x.crn}));
  render();
  /* ★★ FAZ 48 — aynı sınıf: kapalı bölüme kaydırmak hiçbir şey yapmıyordu.
     CRN'den program yükleyen kişi listeyi girip "tamam" diyor ve aynı
     ekranda kalıyordu. */
  gorunumAc("schedSection", true);
}

/* ---------- plan dışı ders ekleme (Faz 25/B1) ----------
   ★ Araç bugüne kadar YALNIZ planındaki dersleri ekletiyordu. Oysa normal
   bir ders seçim aracının asıl sorularından biri "şu dersi programıma
   sığdırabilir miyim": başka bölümün dersi, serbest seçmeli, ya da sırf
   merak edilen bir ders. Katalog (3417 şube) zaten elimizdeydi. */
let KATALOG_ISTEK = 0;

function katalogDialog(){
  if(!LIVE){
    openDialog(`<div class="eyebrow">Ders ara</div>
      <h2 style="margin-bottom:4px">Bu kopya salt okunur</h2>
      <p class="modenote">Katalog araması için uygulamayı <span class="mono">make app</span>
        ile başlatınız.</p>`);
    return;
  }
  openDialog(`
    <div class="eyebrow">Katalog</div>
    <h2 style="margin-bottom:4px">Ders ara ve programa ekle</h2>
    <p class="modenote" style="margin:2px 0 10px">Planda bulunmayan dersler de
      eklenebilir; bu dersler <b>plan dışı</b> olarak işaretlenir. Kredileri dönem
      yüküne ve çakışma denetimine <b>dahil edilir</b>, ancak hiçbir plan şartını
      <b>karşılamaz</b>.</p>
    <label class="field"><span>Kod veya ad</span>
      <input type="search" id="katQ" autocomplete="off"
        placeholder="örn. MAT 271, olasılık, thermodynamics"></label>
    <div id="katSonuc" style="margin-top:10px"></div>`);
  const kutu = $("#katQ");
  kutu.focus();
  /* Harf başına sorgu atmıyoruz; 220 ms dursun diye bekliyoruz.
     ⚠️ Sıra numarası ayrıca gerekiyor: geciken ESKİ cevap, yeni aramanın
     sonucunu ezerse kullanıcı yazdığından başka bir liste görür. */
  let zaman = 0;
  kutu.addEventListener("input", () => {
    clearTimeout(zaman);
    const q = kutu.value.trim();
    if(q.length < 2){
      ++KATALOG_ISTEK;
      $("#katSonuc").innerHTML = `<div class="empty">en az iki harf yaz</div>`;
      return;
    }
    $("#katSonuc").innerHTML = `<div class="empty">aranıyor…</div>`;
    zaman = setTimeout(() => {
      const istek = ++KATALOG_ISTEK;
      api("/api/katalog", {q}).then(r => {
        if(istek !== KATALOG_ISTEK) return;      /* eski cevap geç geldi */
        katalogCiz(r.katalog || {});
      }).catch(err => {
        if(istek === KATALOG_ISTEK)
          $("#katSonuc").innerHTML = `<div class="empty">${esc(err.message)}</div>`;
      });
    }, 220);
  });
}

/* Katalogda ilan edilmiş kredi tabanını tutmuyorsan rozet (Faz 37).
   Kazanılmış kredi bilinmiyorsa (transkript yok) İDDİA ETMİYORUZ. */
function katalogKrediUyarisi(it){
  const floor = it && it.creditFloor;
  if(!floor) return "";
  const c = DATA.credits;
  if(!c || !c.rules || !c.rules.length) return "";
  if(c.earned + 1e-9 >= floor) return "";
  return `<span class="tag" style="margin-left:6px;background:var(--warn-soft);
    color:var(--warn-ink)" title="Katalog bu ders için asgari ${floor} kredi
    ilan etmiştir; mevcut krediniz ${c.earned}.">${floor} kredi gerekir</span>`;
}

function katalogCiz(k){
  const items = k.items || [];
  if(!items.length){
    $("#katSonuc").innerHTML = `<div class="empty">${esc(k.note
      || "açık şubesi olan eşleşen ders bulunamadı")}</div>`;
    return;
  }
  $("#katSonuc").innerHTML = `
    <div class="optlist">${items.map(it => `
      <button class="opt" data-kat="${esc(it.course)}">
        <span><b class="mono">${esc(it.course)}</b>
          <span class="tag ${it.role}" style="margin-left:6px">${
            it.role === "PLAN_DISI" ? "plan dışı" : it.role}</span>${
          /* ★ Faz 37 — katalogda ilan edilmiş kredi tabanını tutmuyorsan
             rozet çıkar. ENGEL değil (plan dışı ekleme senin kararın), ama
             sessiz de kalmıyor: kayıt gününde öğrenilecek bir sürpriz. */
          katalogKrediUyarisi(it)}
          <div class="meta">${esc(it.name)}${it.altName && it.altName !== it.name
            ? " · " + esc(it.altName) : ""}</div></span>
        <span class="meta mono" style="text-align:right;white-space:nowrap">
          ${it.credits} kredi<br>${it.sectionCount} şube</span>
      </button>`).join("")}</div>
    ${k.truncated ? `<div class="modenote" style="margin-top:8px">İlk ${
      items.length} sonuç gösterilmektedir; daha fazla sonuç için aramayı daraltınız.</div>` : ""}`;
  $("#katSonuc").querySelectorAll("[data-kat]").forEach(b =>
    b.addEventListener("click", () => katalogEkle(b.dataset.kat)));
}

async function katalogEkle(course){
  $("#katSonuc").innerHTML = `<div class="empty">şubeler getiriliyor…</div>`;
  try{
    const r = await api("/api/ders", {course});
    const bulunan = (r.crn || {}).found || [];
    if(!bulunan.length){
      $("#katSonuc").innerHTML = `<div class="empty">bu dersin açık şubesi bulunmamaktadır</div>`;
      return;
    }
    injectSections(bulunan);
    renderCandFilters(); renderCandidates();
    $("#detail").close();
    addDialog(course);            /* şube seçimi normal akışla */
  }catch(err){
    $("#katSonuc").innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

function alertLine(metin){
  const el = $("#schedSummary");
  if(!el) return;
  const d = document.createElement("div");
  d.className = "note";
  d.style.marginTop = "8px";
  d.textContent = metin;
  el.appendChild(d);
}

/* ---------- akademik takvim (Faz 143) ----------
   ★ Denetim N3. Araç dönem başını, tatilleri ve final haftasını bilmiyordu:
   takvim dosyası "önümüzdeki pazartesi"den 15 hafta sayıyor, telefondaki
   "sıradaki ders" ara tatilde de ders gösteriyordu.
   Kaynak: İTÜ akademik takvimi, lisans/önlisans tablosu (02.12.2026'da
   okundu). Resmî tatil olarak yalnız takvim dışındaki SABİT günler eklendi
   (2429 sayılı Kanun: 29 Ekim, 23 Nisan). Dini bayramlar tabloda yok ve
   uydurulmadı; 2027 Ramazan Bayramı zaten bahar tatiline denk geliyor.
   ⚠️ Yeni yılın takvimi ilan edilince buraya bir satır eklenmeli; takvimi
   olmayan dönemde araç eski davranışa ("tarihler tahminidir") döner. */
const AKADEMIK_TAKVIM = {
  "202710": {bas: "2026-09-28", son: "2026-12-31", final: ["2027-01-02", "2027-01-17"],
    tatil: [["2026-10-29", "2026-10-29", "Cumhuriyet Bayramı"],
            ["2026-11-16", "2026-11-20", "ara tatil"]]},
  "202720": {bas: "2027-02-01", son: "2027-04-30", final: ["2027-05-02", "2027-05-14"],
    tatil: [["2027-03-08", "2027-03-12", "bahar tatili"],
            ["2027-04-23", "2027-04-23", "Ulusal Egemenlik ve Çocuk Bayramı"]]},
};
/* Kayıt ve ilan tarihleri (bir sonraki kayıt dönemi için "Kayıt günü"nde). */
const KAYIT_TAKVIMI = [
  ["2027-01-04", "2027-01-04", "Bahar dönemi ders programı ilan edilir"],
  ["2027-01-26", "2027-01-26", "Bahar kaydı: 4. sınıf, Double Degree ve DDP (10:00–13:00), 3. sınıf (14:00–17:00)"],
  ["2027-01-27", "2027-01-27", "Bahar kaydı: 2. sınıf (10:00–13:00), 1. sınıf ve düzensiz (14:00'ten itibaren)"],
  ["2027-01-28", "2027-01-29", "Bahar kaydı herkese yeniden açık"],
  ["2027-02-01", "2027-02-12", "Bahar ekle-bırak"],
  ["2027-02-15", "2027-02-19", "Bahar dersten çekilme (transkriptte T)"],
];
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
               "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** "2027-02-01" → yerel gece yarısı. */
const tarihG = s => { const [y, a, g] = s.split("-").map(Number); return new Date(y, a - 1, g); };
const gunYazi = s => { const d = tarihG(s); return `${d.getDate()} ${AYLAR[d.getMonth()]}`; };
const aralikYazi = (a, b) => a === b ? gunYazi(a)
  : tarihG(a).getMonth() === tarihG(b).getMonth()
    ? `${tarihG(a).getDate()}–${gunYazi(b)}` : `${gunYazi(a)}–${gunYazi(b)}`;
const gunKodu = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${
  String(d.getDate()).padStart(2, "0")}`;

/** Bugün, aktif dönemin takviminde nerede? Takvim yoksa null. */
function takvimDurumu(tarih, term){
  const t = AKADEMIK_TAKVIM[term || DATA.term];
  if(!t || !tarih) return null;
  const k = gunKodu(tarih);
  if(k < t.bas) return {tur: "once", metin: `Dönem ${gunYazi(t.bas)}'de başlıyor`};
  const tatil = t.tatil.find(([a, b]) => a <= k && k <= b);
  if(tatil && k <= t.son) return {tur: "tatil", metin: `${tatil[2][0].toLocaleUpperCase("tr") + tatil[2].slice(1)} (${aralikYazi(tatil[0], tatil[1])}): ders yok`};
  if(k <= t.son) return {tur: "ders"};
  if(k < t.final[0]) return {tur: "bitti", metin: `Dersler bitti; finaller ${aralikYazi(t.final[0], t.final[1])}`};
  if(k <= t.final[1]) return {tur: "final", metin: `Final dönemi (${aralikYazi(t.final[0], t.final[1])}): haftalık ders yok`};
  return {tur: "sonra", metin: "Dönem sona erdi"};
}

/** Bugünden sonraki ilk `n` kayıt tarihi. */
function yaklasanKayitTarihleri(bugun, n = 3){
  const k = gunKodu(bugun);
  return KAYIT_TAKVIMI.filter(([, b]) => b >= k).slice(0, n);
}

/* ★★ FAZ 184 — TAKVİM BİLİNEN YILIN ÖTESİNDE. `AKADEMIK_TAKVIM` ve
   `KAYIT_TAKVIMI` elle giriliyor (İTÜ yılda bir ilan ediyor). Eklenmeyen bir
   dönemde yoklama sayacı, haftalık çalışmanın haftaları ve `.ics` sessizce
   tahmine düşüyordu; yalnız devam takibi bunu söylüyordu. Artık her yerde
   aynı cümle, aynı bağlantıyla. Bakımcı tarafı: `pipeline donem-izle`
   takvimde olmayan dönemi uyarı olarak yazıyor. */
function takvimBilinmiyorMu(term){
  const t = String(term || DATA.term || "");
  return t.length === 6 && !AKADEMIK_TAKVIM[t];
}
function takvimEksikNotu(term){
  if(!takvimBilinmiyorMu(term)) return "";
  const t = String(term || DATA.term);
  const ad = (DATA.termLabel && t === DATA.term) ? DATA.termLabel : t;
  return `<p class="takvimeksik meta" role="note">İTÜ'nün ${esc(ad)} akademik takvimi araçta
    henüz yok; tarihler (dönem başı, tatiller, haftalar) tahminidir. Esas olan
    ${disLink("akademikTakvim", "İTÜ akademik takvimi")}.</p>`;
}

function kayitTakvimiHTML(){
  const liste = yaklasanKayitTarihleri(new Date());
  if(!liste.length)
    return `<div class="kayittakvim"><span class="meta">Bir sonraki kayıt tarihleri araçta henüz
      yok; ${disLink("akademikTakvim", "İTÜ akademik takvimi")} ilan edilince eklenir.</span></div>`;
  return `<div class="kayittakvim"><b>Yaklaşan tarihler</b>
    <ul>${liste.map(([a, b, ad]) => `<li><span class="tarih">${esc(aralikYazi(a, b))}</span> <span>${esc(ad)}</span></li>`).join("")}</ul>
    <span class="meta">İTÜ akademik takviminden; değişiklik için ${disLink("akademikTakvim", "akademik takvim")} esastır.</span></div>`;
}

/* ---------- takvime aktar (Faz 25/B3) ----------
   Program yalnız gün + saat: bir `.ics` dosyası olarak inebilir ve telefon
   takvimine tek dokunuşla girer. Tamamen tarayıcıda üretiliyor — hiçbir yere
   veri gitmiyor (statik sitede de böyle; sunucu yok).

   ⚠️ Bu bir ders takvimi DEĞİL, haftalık tekrar eden bir taslak: akademik
   takvim (dönem başlangıcı, tatiller, telafi) elimizde yok. O yüzden
   dosyada bunu yazan bir açıklama var ve tekrar 15 haftayla sınırlı —
   "sonsuza kadar her hafta" demek, olmayan bir bilgiyi iddia etmek olurdu. */
const ICS_HAFTA = 15;
const ICS_GUN = ["MO", "TU", "WE", "TH", "FR"];

function icsTarih(gun, dakika, ofsetGun){
  /* Dönem başlangıcı bilinmediği için ÖNÜMÜZDEKİ pazartesiden başlatıyoruz.
     Kullanıcı takvimde tarihleri kaydırabilir; yanlış bir tarihi doğruymuş
     gibi yazmaktansa bunu dosyada AÇIKÇA söylüyoruz. */
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - (d.getDay() || 7)) % 7 || 7) + (gun - 1) + ofsetGun);
  d.setMinutes(dakika);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}T${
    p(d.getHours())}${p(d.getMinutes())}00`;
}

/* ★ Faz 143 — aktif dönemin takvimi varsa tekrar dönem sonunda biter,
   tatil günleri (EXDATE) atlanır ve başlangıç dönem başı (dönem başladıysa
   bu hafta). Takvim yoksa ya da dönem bittiyse eski taslak davranışı. */
function icsDonemi(bugun){
  const t = AKADEMIK_TAKVIM[DATA.term];
  if(!t || gunKodu(bugun) > t.son) return null;
  const bas = tarihG(t.bas) > bugun ? tarihG(t.bas) : new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate());
  bas.setDate(bas.getDate() - ((bas.getDay() + 6) % 7));       // o haftanın pazartesisi
  const tatilGunleri = [];
  t.tatil.forEach(([a, b]) => {
    for(const d = tarihG(a); d <= tarihG(b); d.setDate(d.getDate() + 1)) tatilGunleri.push(new Date(d));
  });
  return {t, bas, tatilGunleri};
}

function icsDamga(d, dakika){
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(Math.floor(dakika / 60))}${p(dakika % 60)}00`;
}

/* ★ FAZ 162 / 171 — Kişisel vize, ödev, proje, lab, quiz ve sınav takvimi (GG/AA/YYYY). */
const KISISEL_TUR = {vize: "Vize", odev: "Ödev", proje: "Proje", lab: "Lab", quiz: "Quiz", diger: "Diğer"};
const TK_AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
                  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const TK_HAFTA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function isoToDmy(iso){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || "");
}
function dmyToIso(metin){
  const s = String(metin || "").trim();
  let g, a, y;
  let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  if(m){ g = Number(m[1]); a = Number(m[2]); y = Number(m[3]); }
  else {
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if(!m) return null;
    y = Number(m[1]); a = Number(m[2]); g = Number(m[3]);
  }
  if(y < 2000 || y > 2100 || a < 1 || a > 12 || g < 1 || g > 31) return null;
  const d = new Date(y, a - 1, g);
  if(d.getFullYear() !== y || d.getMonth() !== a - 1 || d.getDate() !== g) return null;
  return `${y}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}`;
}
function dmyOtomatikBicim(ham){
  const r = String(ham || "").replace(/\D/g, "").slice(0, 8);
  if(r.length <= 2) return r;
  if(r.length <= 4) return `${r.slice(0, 2)}/${r.slice(2)}`;
  return `${r.slice(0, 2)}/${r.slice(2, 4)}/${r.slice(4)}`;
}
function saatOtomatikBicim(ham){
  const r = String(ham || "").replace(/\D/g, "").slice(0, 4);
  if(r.length <= 2) return r;
  return `${r.slice(0, 2)}:${r.slice(2)}`;
}
function gecerliSaat(s){
  const m = /^(\d{2}):(\d{2})$/.exec(String(s || "").trim());
  if(!m) return "";
  const h = Number(m[1]), dk = Number(m[2]);
  return (h >= 0 && h <= 23 && dk >= 0 && dk <= 59) ? `${m[1]}:${m[2]}` : "";
}
function kisiselTarihler(){
  try{
    const arr = JSON.parse(localStorage_get("kisiselTarihler") || "[]");
    return Array.isArray(arr) ? arr.filter(x => x && x.date && x.title) : [];
  }catch(e){ return []; }
}
function kisiselTarihKaydet(liste){
  const sirali = [...liste].sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  localStorage_set("kisiselTarihler", JSON.stringify(sirali));
  return sirali;
}
function icsAlarm(trigger, metin){
  return ["BEGIN:VALARM", `TRIGGER:${trigger}`, "ACTION:DISPLAY",
          `DESCRIPTION:${icsKacis(metin)}`, "END:VALARM"];
}

function icsMetni(){
  const opt = arguments[0] || {};
  const alarmDk = Number(opt.alarmDk || 0);
  const sinavAlarm = !!opt.sinavAlarm;
  const finalDahil = opt.finalDahil !== false;
  const kisiselDahil = opt.kisiselDahil !== false;
  const donem = icsDonemi(new Date());
  const sat = ["BEGIN:VCALENDAR", "VERSION:2.0",
               "PRODID:-//itucap//__AD_ASCII__//TR",
               "CALSCALE:GREGORIAN"];
  let saatsiz = 0, sinavli = 0;
  picks().forEach(p => {
    if(!p.sec.meetings.length){ p.sec.sinav ? sinavli++ : saatsiz++; return; }
    p.sec.meetings.forEach((m, i) => {
      const ad = `${p.cand.course}${p.cand.name ? " — " + p.cand.name : ""}`;
      const alarm = alarmDk > 0 ? icsAlarm(`-PT${alarmDk}M`, `${p.cand.course} ${alarmDk} dk sonra`) : [];
      if(donem){
        const ilk = new Date(donem.bas); ilk.setDate(ilk.getDate() + m.day - 1);
        if(ilk < tarihG(donem.t.bas)) ilk.setDate(ilk.getDate() + 7);
        const istisna = donem.tatilGunleri.filter(d => d >= ilk && ((d.getDay() + 6) % 7) + 1 === m.day);
        sat.push("BEGIN:VEVENT",
          `UID:${p.sec.crn}-${m.day}-${m.start}-${i}@itucap`,
          `DTSTART:${icsDamga(ilk, m.start)}`,
          `DTEND:${icsDamga(ilk, m.end)}`,
          `RRULE:FREQ=WEEKLY;UNTIL=${donem.t.son.replace(/-/g, "")}T235959;BYDAY=${ICS_GUN[m.day-1] || "MO"}`,
          ...(istisna.length ? [`EXDATE:${istisna.map(d => icsDamga(d, m.start)).join(",")}`] : []),
          `SUMMARY:${icsKacis(ad)}`,
          `LOCATION:${icsKacis(yerTakvim(m))}`,
          `DESCRIPTION:${icsKacis(
            `CRN ${p.sec.crn}${p.sec.instructor ? " · " + p.sec.instructor : ""}` +
            "\n" +
            `İTÜ akademik takvimine göre ${aralikYazi(donem.t.bas, donem.t.son)}; ` +
            `${donem.t.tatil.map(x => x[2]).join(", ")} hariç. ` +
            `Telafi dersleri ve değişiklikler için akademik takvim esastır.`)}`,
          ...alarm,
          "END:VEVENT");
        return;
      }
      sat.push("BEGIN:VEVENT",
        `UID:${p.sec.crn}-${m.day}-${m.start}-${i}@itucap`,
        `DTSTART:${icsTarih(m.day, m.start, 0)}`,
        `DTEND:${icsTarih(m.day, m.end, 0)}`,
        `RRULE:FREQ=WEEKLY;COUNT=${ICS_HAFTA};BYDAY=${ICS_GUN[m.day-1] || "MO"}`,
        `SUMMARY:${icsKacis(ad)}`,
        `LOCATION:${icsKacis(yerTakvim(m))}`,
        /* ⚠️ Satır sonu BURADA gerçek satır sonu; `\n` kaçışını `icsKacis`
           yapıyor. Elle kaçırırsak ters bölü ikinci kez kaçırılıyor ve
           takvim uygulamasında "\\n" diye görünüyor (ölçüldü). */
        `DESCRIPTION:${icsKacis(
          `CRN ${p.sec.crn}${p.sec.instructor ? " · " + p.sec.instructor : ""}` +
          "\n" +
          `Tarihler tahminidir: akademik takvim bu araçta bulunmadığından ` +
          `başlangıç olarak önümüzdeki pazartesi alınmıştır. Lütfen dönem başına göre düzenleyiniz.`)}`,
        ...alarm,
        "END:VEVENT");
    });
  });
  /* ★★ Faz 150 — FİNALLER GERÇEK TARİHLİ. Haftalık dersler tahmini
     başlangıçlı bir taslak; final ise OBS'nin ilan ettiği gün ve saat —
     tekrar yok, tahmin yok. */
  const p2 = (n) => String(n).padStart(2, "0");
  const anTarih = (iso, dk) => `${iso.replace(/-/g, "")}T${p2(Math.floor(dk / 60))}${p2(dk % 60)}00`;
  let finalSay = 0;
  if(finalDahil) finalSatirlari().forEach(({p, f}) => {
    finalSay++;
    const sAlarm = sinavAlarm ? icsAlarm("-P1D", `Yarın sınav: ${p.cand.course}`) : [];
    sat.push("BEGIN:VEVENT",
      `UID:final-${p.sec.crn}-${f.date}-${f.start}@itucap`,
      `DTSTART:${anTarih(f.date, f.start)}`,
      `DTEND:${anTarih(f.date, f.end)}`,
      `SUMMARY:${icsKacis(`${f.kind === "ek" ? "Ek sınav" : "Final"}: ${p.cand.course}${
        p.cand.name ? " — " + p.cand.name : ""}`)}`,
      `LOCATION:${icsKacis(f.place || "Yer bölümce duyurulacak")}`,
      `DESCRIPTION:${icsKacis(`CRN ${p.sec.crn}\nKaynak: İTÜ OBS final sınav takvimi. ` +
        `Sınav öncesinde OBS'den doğrulayınız.`)}`,
      ...sAlarm,
      "END:VEVENT");
  });
  let kisiselSay = 0;
  if(kisiselDahil) kisiselTarihler().forEach((k, idx) => {
    kisiselSay++;
    const turAd = KISISEL_TUR[k.kind] || "Etkinlik";
    const ozet = `${turAd}${k.course ? " (" + k.course + ")" : ""}: ${k.title}`;
    const gunIso = String(k.date).replace(/-/g, "");
    const kAlarm = sinavAlarm ? icsAlarm("-P1D", `Yarın: ${ozet}`) : [];
    const acikParca = [
      k.weight ? `Ağırlık: %${k.weight}` : "",
      k.note || "",
      "__AD_KISA__ kişisel vize/teslim takviminden eklendi.",
    ].filter(Boolean).join("\n");
    const yerSatir = k.place ? [`LOCATION:${icsKacis(k.place)}`] : [];
    if(k.time && /^\d\d:\d\d$/.test(k.time)){
      const [h, m] = k.time.split(":").map(Number);
      const basDk = h * 60 + m, bitDk = Math.min(23 * 60 + 59, basDk + 90);
      sat.push("BEGIN:VEVENT",
        `UID:kisisel-${k.id || idx}-${gunIso}@itucap`,
        `DTSTART:${anTarih(k.date, basDk)}`,
        `DTEND:${anTarih(k.date, bitDk)}`,
        `SUMMARY:${icsKacis(ozet)}`,
        ...yerSatir,
        `DESCRIPTION:${icsKacis(acikParca)}`,
        ...kAlarm,
        "END:VEVENT");
    }else{
      const ert = new Date(k.date + "T00:00:00");
      ert.setDate(ert.getDate() + 1);
      const ertIso = `${ert.getFullYear()}${p2(ert.getMonth() + 1)}${p2(ert.getDate())}`;
      sat.push("BEGIN:VEVENT",
        `UID:kisisel-${k.id || idx}-${gunIso}@itucap`,
        `DTSTART;VALUE=DATE:${gunIso}`,
        `DTEND;VALUE=DATE:${ertIso}`,
        `SUMMARY:${icsKacis(ozet)}`,
        ...yerSatir,
        `DESCRIPTION:${icsKacis(acikParca)}`,
        ...kAlarm,
        "END:VEVENT");
    }
  });
  let mesgulSay = 0;
  if(opt.mesgulDahil) (DATA.busy || []).filter(b => b && b.ok).forEach((b, idx) => {
    mesgulSay++;
    const tur = MESGUL_TURLERI[mesgulTurGetir(b)] || "Meşgul";
    const baslik = b.label ? `${tur}: ${b.label}` : tur;
    if(donem){
      const ilk = new Date(donem.bas); ilk.setDate(ilk.getDate() + b.day - 1);
      if(ilk < tarihG(donem.t.bas)) ilk.setDate(ilk.getDate() + 7);
      sat.push("BEGIN:VEVENT",
        `UID:mesgul-${b.day}-${b.start}-${idx}@itucap`,
        `DTSTART:${icsDamga(ilk, b.start)}`,
        `DTEND:${icsDamga(ilk, b.end)}`,
        `RRULE:FREQ=WEEKLY;UNTIL=${donem.t.son.replace(/-/g, "")}T235959;BYDAY=${ICS_GUN[b.day-1] || "MO"}`,
        `SUMMARY:${icsKacis(baslik)}`,
        `DESCRIPTION:${icsKacis("__AD_KISA__ kişisel zaman bloğu.")}`,
        "END:VEVENT");
    }else{
      sat.push("BEGIN:VEVENT",
        `UID:mesgul-${b.day}-${b.start}-${idx}@itucap`,
        `DTSTART:${icsTarih(b.day, b.start, 0)}`,
        `DTEND:${icsTarih(b.day, b.end, 0)}`,
        `RRULE:FREQ=WEEKLY;COUNT=${ICS_HAFTA};BYDAY=${ICS_GUN[b.day-1] || "MO"}`,
        `SUMMARY:${icsKacis(baslik)}`,
        `DESCRIPTION:${icsKacis("__AD_KISA__ kişisel zaman bloğu.")}`,
        "END:VEVENT");
    }
  });
  const takvimSay = typeof icsTakvimOlaylari === "function" ? icsTakvimOlaylari(new Date(), sat) : 0;
  sat.push("END:VCALENDAR");
  return {metin: sat.join("\r\n"), saatsiz, sinavli, finalSay, kisiselSay, mesgulSay, takvimSay};
}

/* ★ Faz 165 — AKADEMİK TAKVİM DE DOSYADA. Faz 143 haftalık dersleri dönem
   tarihlerine bağladı, ama kaydın, ekle-bırakın ve dersten çekilmenin
   SON GÜNLERİ yalnız "Kayıt günü" penceresinde yazıyordu; telefonun
   takviminde yoktu. Bugünden sonraki takvim günleri tüm gün olayı olarak
   ekleniyor; kayıt tarihleri bir gün önce 09:00'da hatırlatılıyor.
   Kaynak `AKADEMIK_TAKVIM` / `KAYIT_TAKVIMI` — uydurulan tarih yok. */
const SEZON_AD = {"10": "Güz", "20": "Bahar", "30": "Yaz"};

function icsTakvimOlaylari(bugun, sat){
  const k = gunKodu(bugun);
  const gun = iso => iso.replace(/-/g, "");
  const ertesi = iso => { const d = tarihG(iso); d.setDate(d.getDate() + 1); return gunKodu(d).replace(/-/g, ""); };
  const aciklama = "İTÜ akademik takviminden. Değişiklikler için akademik takvim esastır.";
  let n = 0;
  const ekle = (uid, a, b, ad, hatirlat) => {
    n++;
    sat.push("BEGIN:VEVENT", `UID:takvim-${uid}-${gun(a)}@itucap`,
      `DTSTART;VALUE=DATE:${gun(a)}`, `DTEND;VALUE=DATE:${ertesi(b)}`,
      `SUMMARY:${icsKacis(ad)}`, "TRANSP:TRANSPARENT",
      `DESCRIPTION:${icsKacis(aciklama)}`,
      ...(hatirlat ? ["BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT15H",
                      `DESCRIPTION:${icsKacis(ad)}`, "END:VALARM"] : []),
      "END:VEVENT");
  };
  Object.keys(AKADEMIK_TAKVIM).sort().forEach(term => {
    const t = AKADEMIK_TAKVIM[term], sezon = SEZON_AD[term.slice(4)] || "";
    if(t.bas >= k) ekle(`bas-${term}`, t.bas, t.bas, `${sezon} dönemi: derslerin ilk günü`, false);
    t.tatil.forEach(([a, b, ad], i) => {
      if(b >= k) ekle(`tatil-${term}-${i}`, a, b, `${buyukBas(ad)} (ders yok)`, false);
    });
    if(t.son >= k) ekle(`son-${term}`, t.son, t.son, `${sezon} dönemi: son ders günü`, false);
    if(t.final[1] >= k) ekle(`final-${term}`, t.final[0], t.final[1], `${sezon} dönemi: final sınavları`, false);
  });
  KAYIT_TAKVIMI.forEach(([a, b, ad], i) => {
    if(b >= k) ekle(`kayit-${i}`, a, b, ad, true);
  });
  return n;
}

const icsKacisHam = (s) => String(s ?? "")
  .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
  .replace(/\n/g, "\\n");
/* ★ Faz 162 — dosya da seçili dilde; açıklama satır satır çevriliyor
   (çeviri boşlukları tekleştiriyor, satır sonu kaybolmasın). */
const icsKacis = s => icsKacisHam(String(s ?? "").split("\n").map(dilde).join("\n"));

function icsIndir(opt){
  const {metin, saatsiz, sinavli} = icsMetni(opt);
  const blob = new Blob([metin], {type: "text/calendar;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ders-programi.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  if(saatsiz) alertLine(
    `${saatsiz} dersin saati ilan edilmediğinden takvim dosyasına eklenmemiştir.`);
  /* Faz 111 — ek sınav şubesinin ders saati yok; sınav tarihi OBS'de ilan edilir. */
  if(sinavli) alertLine(
    `${sinavli} ek sınav şubesinin ders saati olmadığından takvim dosyasına eklenmemiştir.`);
}

function tkDersSecenekleri(){
  const kodlar = new Set();
  ((DATA.savedPicks && DATA.savedPicks.picks) || []).forEach(p => p.course && kodlar.add(p.course));
  picks().forEach(p => p.cand && p.cand.course && kodlar.add(p.cand.course));
  return [...kodlar].sort((a, b) => a.localeCompare(b, "tr"));
}

function tkKalanGun(iso, bugun){
  const b = bugun || (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
  const fark = Math.round((new Date(iso + "T00:00:00") - b) / 86400000);
  if(fark < 0) return "geçti";
  if(fark === 0) return "bugün";
  if(fark === 1) return "yarın";
  return `${fark} gün kaldı`;
}

let TAKVIM_AYAR = {alarmDk: 15, sinavAlarm: true, finalDahil: true, kisiselDahil: true, mesgulDahil: true};
function takvimDialog(){
  const dersSec = tkDersSecenekleri();
  const liste = kisiselTarihler();
  const mesgulSay = (DATA.busy || []).filter(b => b && b.ok).length;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const satirlar = liste.length ? `<div class="takvimlist">${liste.map(k => `
    <div class="takvimsatir">
      <div>
        <span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
        ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}
        <span>${esc(k.title)}</span>
      </div>
      <div>
        <span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
        <span class="meta">(${esc(tkKalanGun(k.date, bugun))})</span>
        <button type="button" class="ghost mini" data-kt-sil="${esc(k.id)}"
          aria-label="${esc(k.title)} tarihini sil">×</button>
      </div>
    </div>`).join("")}</div>`
    : `<div class="meta">Henüz kişisel vize, ödev veya teslim tarihi eklenmemiştir.</div>`;
  const donem = icsDonemi(new Date());
  openDialog(`
    <div class="eyebrow">Takvim ve kişisel tarihler</div>
    <h2 style="margin-bottom:4px">Takvime aktar (.ics)</h2>
    <p class="modenote">Haftalık dersler${donem ? " (İTÜ akademik takvimindeki resmî tatiller otomatik hariç tutulur)" : ""},
      final sınavları, akademik takvim tarihleri ve kişisel vize/teslim tarihleriniz tek <code>.ics</code> dosyasına aktarılır.</p>
    ${takvimEksikNotu()}
    <div class="takvimsec">
      <label>Ders hatırlatıcısı:
        <select id="icsAlarmSec">
          ${[[0, "Yok"], [15, "15 dk önce"], [30, "30 dk önce"], [60, "1 saat önce"]].map(([v, ad]) =>
            `<option value="${v}"${TAKVIM_AYAR.alarmDk === v ? " selected" : ""}>${ad}</option>`).join("")}
        </select>
      </label>
      <label><input type="checkbox" id="icsSinavAlarm"${TAKVIM_AYAR.sinavAlarm ? " checked" : ""}> Sınav ve teslimlerde 1 gün önce hatırlat</label>
      <label><input type="checkbox" id="icsFinalDahil"${TAKVIM_AYAR.finalDahil ? " checked" : ""}> Finalleri ekle</label>
      <label><input type="checkbox" id="icsKisiselDahil"${TAKVIM_AYAR.kisiselDahil ? " checked" : ""}> Kişisel tarihleri ekle (${liste.length})</label>
      ${mesgulSay ? `<label><input type="checkbox" id="icsMesgulDahil"${TAKVIM_AYAR.mesgulDahil ? " checked" : ""}> Kişisel / staj / kulüp bloklarını ekle (${mesgulSay})</label>` : ""}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:var(--sp-2);margin-bottom:var(--sp-4)">
      <button type="button" class="ghost primary" id="icsIndirBtn">Takvimi indir (.ics)</button>
      <button type="button" class="ghost" id="icsTamTakvim">Tam takvimi aç</button>
    </div>
    <div class="dlgbolum">Hızlı vize / ödev ekle (GG/AA/YYYY)</div>
    <form class="takvimform" id="kisiselTarihForm">
      <select id="ktDers" aria-label="Ders">
        <option value="">Genel</option>
        ${dersSec.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
      </select>
      <select id="ktTur" aria-label="Tür">
        ${Object.entries(KISISEL_TUR).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}
      </select>
      <input type="text" id="ktBaslik" placeholder="Başlık (örn. 1. Vize)" required aria-label="Etkinlik başlığı">
      <input type="text" id="ktTarih" class="mono" inputmode="numeric" maxlength="10"
        placeholder="GG/AA/YYYY" required aria-label="Tarih (GG/AA/YYYY)">
      <input type="text" id="ktSaat" class="mono" inputmode="numeric" maxlength="5"
        placeholder="SS:DD" aria-label="Saat (SS:DD, isteğe bağlı)">
      <button type="submit" class="ghost">Ekle</button>
    </form>
    <div id="ktHata" class="tkhata" role="alert" hidden></div>
    ${satirlar}`);
  const okuAyar = () => {
    TAKVIM_AYAR = {
      alarmDk: Number(($("#icsAlarmSec") && $("#icsAlarmSec").value) || 0),
      sinavAlarm: !!($("#icsSinavAlarm") && $("#icsSinavAlarm").checked),
      finalDahil: !!($("#icsFinalDahil") && $("#icsFinalDahil").checked),
      kisiselDahil: !!($("#icsKisiselDahil") && $("#icsKisiselDahil").checked),
      mesgulDahil: !!($("#icsMesgulDahil") && $("#icsMesgulDahil").checked),
    };
    return TAKVIM_AYAR;
  };
  const indirBtn = $("#icsIndirBtn");
  if(indirBtn) indirBtn.addEventListener("click", () => icsIndir(okuAyar()));
  const tamBtn = $("#icsTamTakvim");
  if(tamBtn) tamBtn.addEventListener("click", () => {
    const d = $("#detail"); if(d && d.open) d.close();
    gorunumAc("takvimSection", true);
  });
  const ktT = $("#ktTarih"), ktS = $("#ktSaat");
  if(ktT) ktT.addEventListener("input", () => { ktT.value = dmyOtomatikBicim(ktT.value); });
  if(ktS) ktS.addEventListener("input", () => { ktS.value = saatOtomatikBicim(ktS.value); });
  const form = $("#kisiselTarihForm");
  if(form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    okuAyar();
    const baslik = ($("#ktBaslik").value || "").trim();
    const iso = dmyToIso($("#ktTarih").value);
    const hata = $("#ktHata");
    if(!baslik || !iso){
      if(hata){ hata.hidden = false; hata.textContent = "Geçerli bir tarih giriniz (GG/AA/YYYY, örn. 15/11/2026)."; }
      return;
    }
    const yeni = {
      id: "kt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
      course: $("#ktDers").value || "",
      kind: $("#ktTur").value || "vize",
      title: baslik,
      date: iso,
      time: gecerliSaat($("#ktSaat").value),
      done: false,
    };
    kisiselTarihKaydet([...kisiselTarihler(), yeni]);
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
    takvimDialog();
  });
  $("#detailBody").querySelectorAll("[data-kt-sil]").forEach(b => b.addEventListener("click", () => {
    okuAyar();
    kisiselTarihKaydet(kisiselTarihler().filter(x => x.id !== b.dataset.ktSil));
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
    takvimDialog();
  }));
}

/* ★★ FAZ 171 — SİTE İÇİ AYLIK VİZE / ÖDEV / SINAV TAKVİMİ (GG/AA/YYYY). */
let TK_DURUM = {
  yil: new Date().getFullYear(),
  ay: new Date().getMonth(),       // 0..11
  seciliGun: gunKodu(new Date()),  // YYYY-MM-DD
  durumSuz: "yaklasan",            // yaklasan | hepsi | tamam
  turSuz: "",                      // "" | vize | odev | proje | lab | quiz | diger
  dersSuz: "",                     // "" | ders kodu
  duzenleId: null,
};

function tkTakvimOlayHaritasi(){
  const harita = new Map();
  const ekle = (iso, o) => {
    if(!iso) return;
    if(!harita.has(iso)) harita.set(iso, []);
    harita.get(iso).push(o);
  };
  kisiselTarihler().forEach(k => ekle(k.date, {
    kaynak: "kisisel", id: k.id, tur: k.kind || "diger",
    etiket: `${k.course ? k.course + " " : ""}${k.title}`,
    baslik: k.title, course: k.course || "", time: k.time || "",
    place: k.place || "", weight: k.weight || "", note: k.note || "", done: !!k.done,
  }));
  finalSatirlari().forEach(({p, f}) => ekle(f.date, {
    kaynak: "final", tur: "final",
    etiket: `${f.kind === "ek" ? "Ek sınav" : "Final"}: ${p.cand.course}`,
    baslik: `${f.kind === "ek" ? "Ek sınav" : "Final"} — ${p.cand.name || p.cand.course}`,
    course: p.cand.course, time: hhmm(f.start), place: f.place || "",
  }));
  Object.keys(AKADEMIK_TAKVIM).forEach(term => {
    const t = AKADEMIK_TAKVIM[term], sezon = SEZON_AD[term.slice(4)] || "";
    ekle(t.bas, {kaynak: "akademik", tur: "akademik", etiket: `${sezon}: ilk ders`, baslik: `${sezon} dönemi: derslerin ilk günü`});
    ekle(t.son, {kaynak: "akademik", tur: "akademik", etiket: `${sezon}: son ders`, baslik: `${sezon} dönemi: son ders günü`});
    t.tatil.forEach(([a, b, ad]) => {
      for(const d = tarihG(a); d <= tarihG(b); d.setDate(d.getDate() + 1)){
        ekle(gunKodu(d), {kaynak: "tatil", tur: "akademik", etiket: buyukBas(ad), baslik: `${buyukBas(ad)} (ders yok)`});
      }
    });
  });
  KAYIT_TAKVIMI.forEach(([a, , ad]) => ekle(a, {kaynak: "akademik", tur: "akademik", etiket: ad, baslik: ad}));
  return harita;
}

function renderYaklasanTarihler(){
  const el = $("#yaklasanTarihler");
  if(!el) return;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const bugunIso = gunKodu(bugun);
  const sinir = new Date(bugun); sinir.setDate(sinir.getDate() + 14);
  const sinirIso = gunKodu(sinir);
  const liste = kisiselTarihler().filter(k => !k.done && k.date >= bugunIso && k.date <= sinirIso);
  if(!liste.length){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `<div class="yaklasanbas">
      <h3 id="yaklasanBaslik">Yaklaşan vize ve teslimler (14 gün)</h3>
      <button type="button" class="ghost mini" id="yaklasanAc">Takvimi aç</button>
    </div>
    <div class="takvimlist">${liste.slice(0, 5).map(k => `<div class="takvimsatir">
      <div><span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
        ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}<span>${esc(k.title)}</span>${
          k.weight ? ` <span class="meta">(%${esc(k.weight)})</span>` : ""}</div>
      <div><span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
        <span class="meta">(${esc(tkKalanGun(k.date, bugun))})</span></div>
    </div>`).join("")}</div>`;
  const ac = $("#yaklasanAc");
  if(ac) ac.addEventListener("click", () => gorunumAc("takvimSection", true));
}

/* ★ FAZ 173 (#9) — Toplu vize / ödev içe aktarma (metin yapıştırma veya CSV/TXT).
   Biçim: Ders, Başlık, GG/AA/YYYY, [Ağırlık%], [SS:DD], [Tür], [Yer]
   Ayırıcı olarak sekme (\t), noktalı virgül (;) veya virgül (,) kabul edilir. */
function topluTakvimTurCoz(s){
  const k = String(s || "").trim().toLocaleLowerCase("tr");
  if(!k) return "";
  if(/^(vize|midterm|sınav|sinav|exam)$/.test(k)) return "vize";
  if(/^(ödev|odev|hw|homework|assignment|teslim)$/.test(k)) return "odev";
  if(/^(proje|project)$/.test(k)) return "proje";
  if(/^(lab|laboratuvar|laboratory)$/.test(k)) return "lab";
  if(/^(quiz|kısa sınav|kisa sinav)$/.test(k)) return "quiz";
  if(/^(diğer|diger|other)$/.test(k)) return "diger";
  return "";
}
function topluTakvimTurTahmin(baslik){
  const k = String(baslik || "").toLocaleLowerCase("tr");
  if(/(proje|project)/.test(k)) return "proje";
  if(/(\blab\b|laboratuvar|laboratory)/.test(k)) return "lab";
  if(/(quiz|kısa\s*sınav|kisa\s*sinav)/.test(k)) return "quiz";
  if(/(ödev|odev|\bhw\b|homework|assignment|teslim)/.test(k)) return "odev";
  if(/(vize|midterm|sınav|sinav|exam|final)/.test(k)) return "vize";
  return "diger";
}
function topluTakvimCoz(metin){
  const satirlar = String(metin || "").split(/\r?\n/);
  const gecerli = [], hatali = [];
  satirlar.forEach((hamSatir, idx) => {
    const ham = hamSatir.trim();
    if(!ham || ham.startsWith("#")) return;
    const ayir = ham.includes("\t") ? "\t" : (ham.includes(";") ? ";" : ",");
    const parcalar = ham.split(ayir).map(p => p.trim().replace(/^["']|["']$/g, "").trim());
    if(idx === 0 && (
      /^(ders|course|kod|code)$/i.test(parcalar[0] || "") ||
      /^(tarih|date)$/i.test(parcalar[2] || "") ||
      /^(tarih|date)$/i.test(parcalar[1] || "")
    )) return;
    let ders = "", baslik = "", tarihHam = "", kalan = [];
    if(parcalar.length >= 3 && dmyToIso(parcalar[2])){
      ders = /^(genel|-)$/i.test(parcalar[0]) ? "" : parcalar[0].toUpperCase().replace(/\s+/g, " ");
      baslik = parcalar[1];
      tarihHam = parcalar[2];
      kalan = parcalar.slice(3);
    }else if(parcalar.length >= 2 && dmyToIso(parcalar[1])){
      baslik = parcalar[0];
      tarihHam = parcalar[1];
      kalan = parcalar.slice(2);
    }else{
      const neden = parcalar.length < 2 ? "En az başlık ve tarih (GG/AA/YYYY) gereklidir"
        : "Tarih GG/AA/YYYY biçiminde okunamadı";
      hatali.push({satir: idx + 1, metin: ham, neden});
      return;
    }
    const iso = dmyToIso(tarihHam);
    if(!baslik || !iso){
      hatali.push({satir: idx + 1, metin: ham, neden: !baslik ? "Başlık boş bırakılamaz" : "Geçersiz tarih"});
      return;
    }
    let agirlik = "", saat = "", tur = "", yer = "";
    kalan.forEach(tok => {
      if(!tok) return;
      const saatM = /^(\d{1,2}):(\d{2})$/.exec(tok);
      if(!saat && saatM){
        const norm = `${saatM[1].padStart(2, "0")}:${saatM[2]}`;
        const g = gecerliSaat(norm);
        if(g){ saat = g; return; }
      }
      const agM = /^%?\s*(\d{1,3}(?:[.,]\d+)?)\s*%?$/.exec(tok);
      if(agirlik === "" && agM){
        const v = Number(agM[1].replace(",", "."));
        if(!Number.isNaN(v) && v >= 0 && v <= 100){ agirlik = v; return; }
      }
      const tCoz = topluTakvimTurCoz(tok);
      if(!tur && tCoz){ tur = tCoz; return; }
      if(!yer) yer = tok;
    });
    gecerli.push({
      course: ders,
      title: baslik,
      date: iso,
      time: saat,
      kind: tur || topluTakvimTurTahmin(baslik),
      weight: agirlik,
      place: yer,
    });
  });
  return {gecerli, hatali};
}

function topluTakvimDialog(){
  const dersSec = tkDersSecenekleri();
  const d1 = dersSec[0] || "BLG 223E", d2 = dersSec[1] || "MAT 271E";
  const ornek = [
    `${d1}, 1. Vize, 14/11/2026, 25%, 10:00, Vize, MED A11`,
    `${d1}, Ödev 1, 25/11/2026, 15%, 23:59, Ödev`,
    `${d2}, Ara Sınav, 20/11/2026, 30%, 14:30, Vize, FEB D201`,
  ].join("\n");
  openDialog(`
    <div class="eyebrow">Toplu içe aktarma</div>
    <div class="basliksatir">
      <h2>Toplu vize / ödev içe aktar</h2>
      ${bilgiDugmeHTML("tkTopluBilgi", "Biçim kılavuzu")}
    </div>
    ${bilgiKutuHTML("tkTopluBilgi", `<p>Her satıra bir kayıt yapıştırın veya CSV / TXT dosyası seçin. Biçim: <code class="mono">Ders, Başlık, GG/AA/YYYY, [Ağırlık%], [SS:DD], [Tür], [Yer]</code>. Virgül, noktalı virgül veya sekme ile ayrılmış tablolar doğrudan okunur.</p>`)}
    <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-2)">
      <label class="ghost mini" style="cursor:pointer;display:inline-flex;align-items:center">
        CSV / TXT dosyası seç
        <input type="file" id="tkTopluDosya" accept=".csv,.txt,.tsv,text/csv,text/plain" hidden>
      </label>
      <button type="button" class="ghost mini" id="tkTopluOrnek">Örnek doldur</button>
    </div>
    <textarea id="tkTopluMetin" rows="6" class="mono" style="width:100%;font-size:var(--fs-sm);padding:var(--sp-3);border:1px solid var(--border);border-radius:var(--r-sm);background:var(--surface);color:var(--ink)"
      aria-label="Toplu vize ve ödev satırları"
      placeholder="${esc(ornek)}"></textarea>
    <label style="display:flex;align-items:center;gap:var(--sp-2);margin-top:var(--sp-2);font-size:var(--fs-sm);color:var(--ink-2)">
      <input type="checkbox" id="tkTopluPuan" checked>
      <span>Ağırlıkları dönem içi puan hesaplayıcıya da aktar</span>
    </label>
    <div id="tkTopluOniz" class="tktopluoniz" hidden></div>
    <div style="margin-top:var(--sp-4);display:flex;gap:var(--sp-2);align-items:center">
      <button type="button" class="ghost primary" id="tkTopluAktar" disabled>İçe aktar (0)</button>
      <span class="meta" id="tkTopluDurum"></span>
    </div>`);
  const alan = $("#tkTopluMetin"), oniz = $("#tkTopluOniz"), aktarBtn = $("#tkTopluAktar"), durum = $("#tkTopluDurum");
  let sonCoz = {gecerli: [], hatali: []};
  const guncelle = () => {
    sonCoz = topluTakvimCoz(alan.value);
    const n = sonCoz.gecerli.length, h = sonCoz.hatali.length;
    aktarBtn.disabled = n === 0;
    aktarBtn.textContent = `İçe aktar (${n})`;
    durum.textContent = (n || h) ? `${n} geçerli kayıt${h ? ` · ${h} hatalı satır` : ""}` : "";
    if(!n && !h){ oniz.hidden = true; oniz.innerHTML = ""; return; }
    oniz.hidden = false;
    oniz.innerHTML = [
      ...sonCoz.gecerli.map(k => `<div class="tktoplusatir">
        <span><span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
          ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}${esc(k.title)}${
            k.weight !== "" ? ` <span class="meta">(%${esc(k.weight)})</span>` : ""}${
            k.place ? ` <span class="meta">· ${esc(k.place)}</span>` : ""}</span>
        <span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
      </div>`),
      ...sonCoz.hatali.map(x => `<div class="tktoplusatir hata">
        <span>Satır ${x.satir}: ${esc(x.neden)}</span>
        <span class="mono">${esc(x.metin.slice(0, 36))}</span>
      </div>`),
    ].join("");
  };
  alan.addEventListener("input", guncelle);
  $("#tkTopluOrnek").addEventListener("click", () => { alan.value = ornek; guncelle(); alan.focus(); });
  $("#tkTopluDosya").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if(!f) return;
    const r = new FileReader();
    r.onload = () => { alan.value = String(r.result || ""); guncelle(); };
    r.readAsText(f, "utf-8");
  });
  aktarBtn.addEventListener("click", () => {
    if(!sonCoz.gecerli.length) return;
    const mevcut = kisiselTarihler();
    const parmak = k => `${k.course || ""}|${(k.title || "").toLocaleLowerCase("tr")}|${k.date}`;
    const varSet = new Set(mevcut.map(parmak));
    let eklenen = 0;
    const yeniler = [];
    sonCoz.gecerli.forEach((k, i) => {
      if(varSet.has(parmak(k))) return;
      varSet.add(parmak(k));
      eklenen++;
      yeniler.push({
        id: "kt_" + Date.now().toString(36) + "_" + i + "_" + Math.random().toString(36).slice(2, 5),
        course: k.course,
        kind: k.kind,
        title: k.title,
        date: k.date,
        time: k.time,
        place: k.place,
        weight: k.weight,
        note: "",
        done: false,
      });
    });
    if(yeniler.length) kisiselTarihKaydet([...mevcut, ...yeniler]);
    if($("#tkTopluPuan").checked){
      const gruplar = new Map();
      sonCoz.gecerli.forEach(k => {
        if(!k.course || k.weight === "" || Number(k.weight) <= 0) return;
        if(!gruplar.has(k.course)) gruplar.set(k.course, []);
        gruplar.get(k.course).push(k);
      });
      if(gruplar.size){
        const tum = donemPuanVerisi();
        gruplar.forEach((ogeler, ders) => {
          const yeniDers = !tum[ders];
          if(yeniDers){
            const bilesenler = ogeler.map(o => ({
              ad: o.title,
              agirlik: Number(o.weight),
              puan: "",
              final: /final/i.test(o.title),
            }));
            const top = bilesenler.reduce((s, b) => s + b.agirlik, 0);
            if(top < 100 && !bilesenler.some(b => b.final)){
              bilesenler.push({ad: "Final", agirlik: Math.round((100 - top) * 10) / 10, puan: "", final: true});
            }
            tum[ders] = {baraj: 40, hedef: 70, bilesenler};
          }else{
            const k = donemPuanDersKaydi(ders, true);
            const adSet = new Set(k.bilesenler.map(b => String(b.ad || "").toLocaleLowerCase("tr")));
            ogeler.forEach(o => {
              const key = o.title.toLocaleLowerCase("tr");
              if(adSet.has(key)) return;
              adSet.add(key);
              k.bilesenler.push({ad: o.title, agirlik: Number(o.weight), puan: "", final: /final/i.test(o.title)});
            });
          }
        });
        donemPuanKaydet();
      }
    }
    if(yeniler.length){
      const ilk = tarihG(yeniler[0].date);
      TK_DURUM.yil = ilk.getFullYear(); TK_DURUM.ay = ilk.getMonth();
      TK_DURUM.seciliGun = yeniler[0].date;
    }
    $("#detail").close();
    renderTakvim(); renderYaklasanTarihler(); renderDonemPuan(); raySayilari();
    say2(eklenen ? `${eklenen} kayıt takvime eklendi` : "Tüm kayıtlar zaten takvimde");
  });
}

function renderTakvim(){
  const kutu = $("#takvimBody");
  if(!kutu) return;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const bugunIso = gunKodu(bugun);
  const liste = kisiselTarihler();
  const yaklasanSay = liste.filter(k => !k.done && k.date >= bugunIso).length;
  const tamamSay = liste.filter(k => k.done).length;
  const finalSay = finalSatirlari().length;
  const harita = tkTakvimOlayHaritasi();
  const dersSec = tkDersSecenekleri();

  /* Aylık ızgara: Pazartesi başlangıçlı 6 hafta (42 hücre) veya 5 hafta. */
  const y = TK_DURUM.yil, a = TK_DURUM.ay;
  const ayIlk = new Date(y, a, 1);
  const ilkGunHafta = (ayIlk.getDay() + 6) % 7;     // 0=Pzt .. 6=Paz
  const baslangic = new Date(y, a, 1 - ilkGunHafta);
  const aySon = new Date(y, a + 1, 0).getDate();
  const hucreSay = (ilkGunHafta + aySon) > 35 ? 42 : 35;
  const hucreler = [];
  for(let i = 0; i < hucreSay; i++){
    const d = new Date(baslangic); d.setDate(baslangic.getDate() + i);
    const iso = gunKodu(d);
    const dis = d.getMonth() !== a;
    const olaylar = harita.get(iso) || [];
    const tatilMi = olaylar.some(o => o.kaynak === "tatil");
    const sinif = ["tkgun", dis ? "dis" : "", tatilMi ? "tatil" : "",
      iso === bugunIso ? "bugun" : "", iso === TK_DURUM.seciliGun ? "sec" : ""].filter(Boolean).join(" ");
    const gorunen = olaylar.slice(0, 3).map(o => `<span class="tkolay${o.done ? " tamam" : ""}"
      data-tur="${esc(o.tur)}" title="${esc(o.baslik)}">${esc(o.etiket)}</span>`).join("");
    const fazla = olaylar.length > 3 ? `<span class="meta">+${olaylar.length - 3}</span>` : "";
    hucreler.push(`<button type="button" class="${sinif}" data-tkgun="${iso}"
      aria-label="${esc(isoToDmy(iso))}${olaylar.length ? `, ${olaylar.length} etkinlik` : ""}">
      <span class="tkgunno"><span>${d.getDate()}</span>${fazla}</span>
      <span class="tkolaylar">${gorunen}</span>
    </button>`);
  }

  const secOlaylar = harita.get(TK_DURUM.seciliGun) || [];
  const gunDetay = `<div class="tkgundetay">
    <h4><span>Seçili gün: <span class="mono">${esc(isoToDmy(TK_DURUM.seciliGun))}</span></span>
      <span class="meta">${secOlaylar.length ? `${secOlaylar.length} kayıt` : "Kayıt yok"}</span></h4>
    ${secOlaylar.length ? `<div class="takvimlist">${secOlaylar.map(o => `<div class="takvimsatir">
      <div><span class="chip">${esc(o.tur === "final" ? "Final" : o.tur === "akademik" ? "Akademik" : (KISISEL_TUR[o.tur] || "Etkinlik"))}</span>
        ${o.course ? `<b class="mono">${esc(o.course)}</b> · ` : ""}<span>${esc(o.baslik)}</span>${
          o.place ? ` <span class="meta">· ${esc(o.place)}</span>` : ""}${
          o.weight ? ` <span class="meta">· %${esc(o.weight)}</span>` : ""}</div>
      <div class="mono">${esc(o.time || "tüm gün")}</div>
    </div>`).join("")}</div>` : `<div class="meta">Bu güne vize, ödev veya teslim eklemek için sağdaki formu kullanınız.</div>`}
  </div>`;

  const duzenlenen = TK_DURUM.duzenleId ? liste.find(x => x.id === TK_DURUM.duzenleId) : null;
  const varsayilanTarih = isoToDmy(duzenlenen ? duzenlenen.date : (TK_DURUM.seciliGun || bugunIso));

  /* Ajanda süzgeci */
  const suzulen = liste.filter(k => {
    if(TK_DURUM.durumSuz === "yaklasan" && (k.done || k.date < bugunIso)) return false;
    if(TK_DURUM.durumSuz === "tamam" && !k.done) return false;
    if(TK_DURUM.turSuz && k.kind !== TK_DURUM.turSuz) return false;
    if(TK_DURUM.dersSuz && k.course !== TK_DURUM.dersSuz) return false;
    return true;
  });

  const tumDersSuz = [...new Set([...dersSec, ...liste.map(x => x.course).filter(Boolean)])]
    .sort((x, y) => x.localeCompare(y, "tr"));

  const yogun = takvimYogunlukAnalizi([
    ...liste.filter(k => !k.done && k.date >= bugunIso),
    ...finalSatirlari().map(({p, f}) => ({date: f.date, title: `Final: ${p.cand.course}`, course: p.cand.course, kind: "final", done: false})),
  ]);
  const yogunHTML = (yogun.ayniGun.length || yogun.yogunHaftalar.length) ? `<div class="tkyogun" id="tkYogunluk">
    <b>Sınav / teslim yoğunluk uyarısı</b>
    ${yogun.ayniGun.slice(0, 3).map(g => `<div class="tkyogunsatir">
      <span><b class="mono">${esc(isoToDmy(g.date))}</b> — aynı günde <b>${g.ogeler.length}</b> sınav/teslim:
        ${g.ogeler.map(o => esc(o.course || o.title)).join(", ")}</span>
      <button type="button" class="ghost mini" data-tkgun="${esc(g.date)}">Güne git</button>
    </div>`).join("")}
    ${yogun.yogunHaftalar.slice(0, 2).map(w => `<div class="tkyogunsatir">
      <span>Yoğun hafta (<b class="mono">${esc(isoToDmy(w.bas))} – ${esc(isoToDmy(w.son))}</b>):
        <b>${w.sayi}</b> sınav/teslim (${w.dersler.slice(0, 4).map(esc).join(", ")}${w.dersler.length > 4 ? ` +${w.dersler.length - 4}` : ""})</span>
      <button type="button" class="ghost mini" data-tkgun="${esc(w.bas)}">Haftaya git</button>
    </div>`).join("")}
  </div>` : "";

  const ekAcik = !!(duzenlenen && (duzenlenen.place || duzenlenen.weight || duzenlenen.note));
  kutu.innerHTML = `
    <div class="tkust">
      <div class="basliksatir" style="margin-bottom:0">
        <h2>Vize ve teslim takvimi</h2>
        ${bilgiDugmeHTML("tkBilgi", "Takvim açıklaması")}
      </div>
      <div class="tkozet">
        <span class="chip">${yaklasanSay} yaklaşan</span>
        ${tamamSay ? `<span class="chip">${tamamSay} tamamlandı</span>` : ""}
        ${finalSay ? `<span class="chip">${finalSay} final</span>` : ""}
        <button type="button" class="ghost" id="tkTopluBtn">Toplu içe aktar</button>
        <button type="button" class="ghost primary" id="tkIcsBtn">Takvime aktar (.ics)</button>
      </div>
    </div>
    ${bilgiKutuHTML("tkBilgi", `<p class="aciklama">Vize, ödev, proje, lab ve quiz tarihlerinizi <b>GG/AA/YYYY</b> biçiminde ekleyin;
      OBS final sınavları ve İTÜ akademik takvimi aynı takvimde birleşir. Veriler yalnız bu cihazda saklanır.</p>`)}
    ${yogunHTML}
    <div class="tkduzen">
      <div>
        <div class="tkaybas">
          <h3>${esc(TK_AYLAR[a])} ${y}</h3>
          <div class="tkaygezin">
            <button type="button" class="ghost mini" id="tkOnceki" aria-label="Önceki ay">‹ Önceki</button>
            <button type="button" class="ghost mini" id="tkBugun">Bugün</button>
            <button type="button" class="ghost mini" id="tkSonraki" aria-label="Sonraki ay">Sonraki ›</button>
          </div>
        </div>
        <div class="tkizgara" role="grid" aria-label="Aylık vize ve teslim takvimi">
          ${TK_HAFTA.map(g => `<div class="tkhafta">${g}</div>`).join("")}
          ${hucreler.join("")}
        </div>
        ${gunDetay}
      </div>
      <div class="tkformkart">
        <h3>${duzenlenen ? "Kaydı düzenle" : "Yeni vize / teslim ekle"}</h3>
        <form id="tkForm">
          <div class="tkformgrid">
            <label>Ders
              <select id="tkDers">
                <option value="">Genel</option>
                ${dersSec.map(c => `<option value="${esc(c)}"${duzenlenen && duzenlenen.course === c ? " selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </label>
            <label>Tür
              <select id="tkTur">
                ${Object.entries(KISISEL_TUR).map(([k, v]) => `<option value="${k}"${(duzenlenen ? duzenlenen.kind : "vize") === k ? " selected" : ""}>${v}</option>`).join("")}
              </select>
            </label>
            <label class="tam">Başlık
              <input type="text" id="tkBaslik" required placeholder="Örn. 1. Vize, Ödev 2, Lab Raporu"
                value="${esc(duzenlenen ? duzenlenen.title : "")}">
            </label>
            <label>Tarih (GG/AA/YYYY)
              <input type="text" id="tkTarih" class="mono" inputmode="numeric" maxlength="10" required
                placeholder="GG/AA/YYYY" value="${esc(varsayilanTarih)}">
              <span class="tkhizlitarih">
                <button type="button" class="ghost mini" data-tkhizli="0">Bugün</button>
                <button type="button" class="ghost mini" data-tkhizli="1">Yarın</button>
                <button type="button" class="ghost mini" data-tkhizli="7">+7 gün</button>
              </span>
            </label>
            <label>Saat (SS:DD)
              <input type="text" id="tkSaat" class="mono" inputmode="numeric" maxlength="5"
                placeholder="Örn. 14:30" value="${esc(duzenlenen ? (duzenlenen.time || "") : "")}">
            </label>
          </div>
          <details class="tkekalan"${ekAcik ? " open" : ""}>
            <summary>Ayrıntılar (yer, ağırlık %, not)</summary>
            <div class="tkformgrid">
              <label>Yer / Derslik
                <input type="text" id="tkYer" placeholder="Örn. MED A11"
                  value="${esc(duzenlenen ? (duzenlenen.place || "") : "")}">
              </label>
              <label>Ağırlık %
                <input type="number" id="tkAgirlik" min="0" max="100" step="1" placeholder="Örn. 20"
                  value="${esc(duzenlenen && duzenlenen.weight ? duzenlenen.weight : "")}">
              </label>
              <label class="tam">Not
                <input type="text" id="tkNot" placeholder="Konu kapsamı, teslim bağlantısı vb."
                  value="${esc(duzenlenen ? (duzenlenen.note || "") : "")}">
              </label>
            </div>
          </details>
          <div id="tkHata" class="tkhata" role="alert" hidden></div>
          <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-3)">
            <button type="submit" class="ghost primary">${duzenlenen ? "Güncelle" : "Ekle"}</button>
            ${duzenlenen ? `<button type="button" class="ghost" id="tkVazgec">Vazgeç</button>` : ""}
          </div>
        </form>
      </div>
    </div>
    <div class="tksuz">
      ${[["yaklasan", "Yaklaşan"], ["hepsi", "Tümü"], ["tamam", "Tamamlanan"]].map(([k, ad]) =>
        `<button type="button" class="ghost mini" data-tkdurum="${k}" aria-pressed="${TK_DURUM.durumSuz === k}">${ad}</button>`).join("")}
      <span class="meta">·</span>
      <button type="button" class="ghost mini" data-tktur="" aria-pressed="${TK_DURUM.turSuz === ""}">Tüm türler</button>
      ${Object.entries(KISISEL_TUR).map(([k, v]) =>
        `<button type="button" class="ghost mini" data-tktur="${k}" aria-pressed="${TK_DURUM.turSuz === k}">${v}</button>`).join("")}
      ${tumDersSuz.length ? `<select id="tkDersSuz" aria-label="Derse göre süz">
        <option value="">Tüm dersler</option>
        ${tumDersSuz.map(c => `<option value="${esc(c)}"${TK_DURUM.dersSuz === c ? " selected" : ""}>${esc(c)}</option>`).join("")}
      </select>` : ""}
    </div>
    <div class="tkajanda" id="tkListe">
      ${suzulen.length ? suzulen.map(k => `<div class="tkkart${k.done ? " tamam" : ""}">
        <div class="tkkartsol">
          <input type="checkbox" data-tktamam="${esc(k.id)}"${k.done ? " checked" : ""}
            aria-label="${esc(k.title)} tamamlandı olarak işaretle">
          <div>
            <div>
              <span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
              ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}
              <span class="tkbaslik">${esc(k.title)}</span>
              ${k.weight ? `<span class="chip">%${esc(k.weight)}</span>` : ""}
            </div>
            ${k.place || k.note ? `<div class="tknot">${[k.place, k.note].filter(Boolean).map(esc).join(" · ")}</div>` : ""}
          </div>
        </div>
        <div class="tkkartsag">
          <span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
          <span class="meta">(${esc(tkKalanGun(k.date, bugun))})</span>
          <button type="button" class="ghost mini" data-tkduzenle="${esc(k.id)}">Düzenle</button>
          <button type="button" class="ghost mini" data-tksil="${esc(k.id)}" aria-label="${esc(k.title)} kaydını sil">×</button>
        </div>
      </div>`).join("")
      : `<div class="empty">Bu süzgece uyan vize, ödev veya teslim kaydı bulunmamaktadır.</div>`}
    </div>`;

  const topluBtn = $("#tkTopluBtn");
  if(topluBtn) topluBtn.addEventListener("click", topluTakvimDialog);
  const icsBtn = $("#tkIcsBtn");
  if(icsBtn) icsBtn.addEventListener("click", takvimDialog);
  const onceki = $("#tkOnceki"), sonraki = $("#tkSonraki"), bugBtn = $("#tkBugun");
  if(onceki) onceki.addEventListener("click", () => {
    if(TK_DURUM.ay === 0){ TK_DURUM.ay = 11; TK_DURUM.yil--; } else TK_DURUM.ay--;
    renderTakvim();
  });
  if(sonraki) sonraki.addEventListener("click", () => {
    if(TK_DURUM.ay === 11){ TK_DURUM.ay = 0; TK_DURUM.yil++; } else TK_DURUM.ay++;
    renderTakvim();
  });
  if(bugBtn) bugBtn.addEventListener("click", () => {
    const n = new Date();
    TK_DURUM.yil = n.getFullYear(); TK_DURUM.ay = n.getMonth(); TK_DURUM.seciliGun = gunKodu(n);
    renderTakvim();
  });
  kutu.querySelectorAll("[data-tkgun]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.seciliGun = b.dataset.tkgun;
    const d = tarihG(b.dataset.tkgun);
    TK_DURUM.yil = d.getFullYear(); TK_DURUM.ay = d.getMonth();
    renderTakvim();
  }));
  const tkT = $("#tkTarih"), tkS = $("#tkSaat");
  if(tkT) tkT.addEventListener("input", () => { tkT.value = dmyOtomatikBicim(tkT.value); });
  if(tkS) tkS.addEventListener("input", () => { tkS.value = saatOtomatikBicim(tkS.value); });
  kutu.querySelectorAll("[data-tkhizli]").forEach(b => b.addEventListener("click", () => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + Number(b.dataset.tkhizli || 0));
    if(tkT) tkT.value = isoToDmy(gunKodu(d));
  }));
  const vazgec = $("#tkVazgec");
  if(vazgec) vazgec.addEventListener("click", () => { TK_DURUM.duzenleId = null; renderTakvim(); });
  const form = $("#tkForm");
  if(form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const baslik = ($("#tkBaslik").value || "").trim();
    const iso = dmyToIso($("#tkTarih").value);
    const saatHam = ($("#tkSaat").value || "").trim();
    const saat = gecerliSaat(saatHam);
    const hata = $("#tkHata");
    if(!baslik){
      if(hata){ hata.hidden = false; hata.textContent = "Lütfen bir başlık giriniz."; }
      return;
    }
    if(!iso){
      if(hata){ hata.hidden = false; hata.textContent = "Geçerli bir tarih giriniz (GG/AA/YYYY, örn. 15/11/2026)."; }
      return;
    }
    if(saatHam && !saat){
      if(hata){ hata.hidden = false; hata.textContent = "Saat SS:DD biçiminde olmalıdır (örn. 14:30)."; }
      return;
    }
    const agirlikRaw = ($("#tkAgirlik").value || "").trim();
    const agirlik = agirlikRaw ? Math.max(0, Math.min(100, Number(agirlikRaw))) : "";
    const kayit = {
      id: duzenlenen ? duzenlenen.id : ("kt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6)),
      course: $("#tkDers").value || "",
      kind: $("#tkTur").value || "vize",
      title: baslik,
      date: iso,
      time: saat,
      place: ($("#tkYer").value || "").trim(),
      weight: agirlik,
      note: ($("#tkNot").value || "").trim(),
      done: duzenlenen ? !!duzenlenen.done : false,
    };
    const yeniListe = duzenlenen
      ? liste.map(x => x.id === duzenlenen.id ? kayit : x)
      : [...liste, kayit];
    kisiselTarihKaydet(yeniListe);
    const hd = tarihG(iso);
    TK_DURUM.yil = hd.getFullYear(); TK_DURUM.ay = hd.getMonth();
    TK_DURUM.seciliGun = iso; TK_DURUM.duzenleId = null;
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  });
  kutu.querySelectorAll("[data-tkdurum]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.durumSuz = b.dataset.tkdurum; renderTakvim();
  }));
  kutu.querySelectorAll("[data-tktur]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.turSuz = b.dataset.tktur; renderTakvim();
  }));
  const dersSuz = $("#tkDersSuz");
  if(dersSuz) dersSuz.addEventListener("change", () => {
    TK_DURUM.dersSuz = dersSuz.value; renderTakvim();
  });
  kutu.querySelectorAll("[data-tktamam]").forEach(cb => cb.addEventListener("change", () => {
    const id = cb.dataset.tktamam;
    kisiselTarihKaydet(kisiselTarihler().map(x => x.id === id ? Object.assign({}, x, {done: cb.checked}) : x));
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  }));
  kutu.querySelectorAll("[data-tkduzenle]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.duzenleId = b.dataset.tkduzenle;
    const h = kisiselTarihler().find(x => x.id === TK_DURUM.duzenleId);
    if(h){ const d = tarihG(h.date); TK_DURUM.yil = d.getFullYear(); TK_DURUM.ay = d.getMonth(); TK_DURUM.seciliGun = h.date; }
    renderTakvim();
  }));
  kutu.querySelectorAll("[data-tksil]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.tksil;
    if(TK_DURUM.duzenleId === id) TK_DURUM.duzenleId = null;
    kisiselTarihKaydet(kisiselTarihler().filter(x => x.id !== id));
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  }));
}

/* ---------- ★★ FAZ 61 — DANIŞMAN ÖZETİ ----------
   İTÜ'de ders kaydı danışman onayıyla bitiyor. Öğrenci görüşmeye ne
   götüreceğini beş ayrı görünümden (program, kredi, yol haritası, darboğaz,
   başvuru) kendisi topluyordu. Burada tek sayfa: durum, bu dönemin programı
   CRN'leriyle, mevzuat kontrolleri, tahmini bitiş ve — asıl işe yarayan —
   KENDİLİĞİNDEN ÇIKAN SORULAR: yalnız ölçülen sorunlardan (taban eksiği,
   yük aşımı, dolu şube, gecikme, yerleşmeyen ders, tutmayan eşik…).
   ⚠️ GNO içeriyor — resimden (Faz 58) farkı bu: danışman zaten transkripti
   görüyor. Sayfa bunu yazıyor. Hesaplar görünümlerle AYNI yardımcılardan
   (`tabanDurumu`, `totals`, `picks`); özet kendi hesabını yapmıyor. */
const buyukBas = (m) => m ? m.charAt(0).toLocaleUpperCase("tr") + m.slice(1) : m;
/* ★★ Faz 112 — YALNIZ DİLEKÇE GEREKTİRENLER (kullanıcı 28.09.2026: "danışman
   özeti kısmında da dilekçe dışında danışmana sorulacak diye yazdığın
   şeyleri çıkarabilirsin"). Eskiden ~20 kaynaktan soru üretiliyordu (bitiş
   gecikmesi, GNO eşikleri, zor dersler, kalma riski, saat…); bunlar
   görünümlerde zaten var. Burada yalnız danışman görüşmesinde DİLEKÇEYLE
   yapılacak işler kalıyor: yük sınırı, ÇAP tabanı indirimi, dolu şubeye
   kontenjan, denklikle saydırma. */
function danismanSorulari(){
  const q = [], F = DATA.secondFloor, t = totals();
  if(DATA.maxLoad && t.load > DATA.maxLoad)
    q.push(`Programım <b>${t.load}</b> ${esc(DATA.unitLabel)} olup ${DATA.maxLoad} sınırını
      aşmaktadır; sınırın üzerinde ders alabilmek için dilekçe gerekir.`);
  if(F && !F.undeclared && F.relief){
    const d = tabanDurumu(F);
    const arz = tabanArzi();                                    // Faz 129
    if(!d.ok) q.push(`İkinci anadaldan bu dönem <b>${d.kredi}</b> kredi alıyorum; yarıyıl
      tabanı ${F.min} kredidir (<b>${d.eksik}</b> kredi eksik).${arz.kredi + 1e-9 < F.min
        ? ` Bu dönem ikinci anadaldan alınabilecek derslerin tamamı ${arz.kredi} krediden
          ibarettir (${arz.dersler.map(x => esc(x.course)).join(", ")}).` : ""} Tabanın ${F.relief.min}
      krediye indirilmesi için dilekçe verilebilir.`);
  }
  /* ★★ Faz 90 — dolu şubeler TEK maddede; programla çakışmayan BOŞ şubesi
     olan ders dilekçe değil, tek dokunuşla çözülüyor (bosSube). */
  const doluSube = picks().filter(p => p.sec.capacity && yerSayisi(p.sec) === 0 && !bosSube(p.cand.course));
  if(doluSube.length) q.push(`${doluSube.map(p => `<b class="mono">${esc(p.cand.course)}</b>
      (CRN ${esc(p.sec.crn)})`).join(", ")} ${doluSube.length > 1 ? "şubelerimin" : "şubemin"}
    kontenjanı doludur ve programımla çakışmayan boş şube bulunmamaktadır; kontenjan
    açılması için dilekçe verilebilir.`);
  /* ★ Faz 111/112 — programdaki ders, gereken bir dersin resmî denkliğiyse ve
     şubesi bölümüne açık DEĞİLSE saydırmak için dilekçe gerekiyor. */
  const secili = new Set(picks().map(p => p.cand.course));
  (DATA.openEquivalents || []).filter(e => !e.declared && e.needed).forEach(e =>
    e.sources.filter(k => secili.has(k.code) && k.open && !k.passed && !k.dilekcesiz)
      .forEach(k => q.push(`<b class="mono">${esc(k.code)}</b> dersini
        <b class="mono">${esc(e.target)}</b> yerine saydırmak için denklik dilekçesi
        verilmelidir${e.confidence === "requires_approval"
          ? " (bölüm/yönetim kurulu onayı gerekebilir)" : ""}.`)));
  return q;
}

function danismanOzeti(){
  const t = totals(), R = DATA.roadmap, g = DATA.gpa, F = DATA.secondFloor;
  const ikinci = SECONDS().map(x => `${esc(x.label)} ${esc(x.program)}`).join(" · ");
  const saat = p => p.sec.meetings.length ? p.sec.meetings.map(m =>
    `${DAYS[m.day - 1]} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ") : "saat yok";
  const satirlar = picks().map(p => `<tr><td class="mono"><b>${esc(p.cand.course)}</b></td>
    <td>${esc(p.cand.name)}</td><td>${esc(p.cand.role === "PLAN_DISI" ? "plan dışı" : p.cand.role)}</td>
    <td class="mono">${p.cand.credits}</td><td class="mono">${esc(p.sec.crn)}${
      p.sec.capacity && yerSayisi(p.sec) === 0 ? ` <span class="uyari">dolu</span>${
        (b => b ? `<div class="meta">boş şube: ${esc(b.crn)}</div>` : "")(bosSube(p.cand.course))}` : ""}</td>
    <td>${saat(p)}</td><td>${(z => z ? `${esc(z.label)} <span class="mono">${zp(z.score)}</span>`
      : "—")(zorlukOf(p.cand))}</td></tr>`).join("");
  const kontrol = [];
  if(DATA.maxLoad) kontrol.push(`Dönem yükü <b class="mono">${t.load} / ${DATA.maxLoad}</b>
    ${esc(DATA.unitLabel)} ${t.load > DATA.maxLoad ? "— <b>sınır aşıldı</b>" : "✓"}`);
  if(F && !F.undeclared){
    const d = tabanDurumu(F);
    kontrol.push(`ÇAP yarıyıl tabanı <b class="mono">${d.kredi} / ${F.min}</b> ${d.ok ? "✓" : "— <b>eksik</b>"}`);
  }
  if(g && g.counted) kontrol.push(`GNO (tahmini) <b class="mono">${g.value.toFixed(2)}</b> ·
    <span class="mono">${g.credits}</span> kredi`);
  const pz = programZorlugu(picks().map(p => p.cand));                // Faz 89
  /* Faz 100 — dönem zorluğu ders sayısı ve krediyle artıyor. */
  if(pz.ort !== null) kontrol.push(`Tahmini dönem zorluğu <b class="mono">${zp(pz.donem)}</b> / 10
    (${ZORLUK_AD[pz.donemKademe]}; ${pz.ders} ders, ${pz.akts} AKTS; geçmiş not dağılımından) ·
    ders ortalaması <span class="mono">${zp(pz.ort)}</span> · ${pz.zor ? `<b>${pz.zor}</b> zor ders` : "zor ders yok"}${
    pz.yok ? ` · ${pz.yok} ders için veri yok` : ""}`);
  const bitis = R && !R.error && !R.noTranscript ? (R.programs || []).map(p => `<li><b>${esc(buyukBas(p.label))}</b>:
    ${p.finish ? `${esc(p.finish.label)}${p.finishSemester ? ` (${p.finishSemester}. yarıyıl)` : ""}`
      : p.jointDegree ? `tahmin edilmedi — ortak program (${esc(p.jointDegree)})` : "hesaplanamadı"}${p.nominal && p.finish ? (p.finish.index > p.nominal.index
      ? ` — plandakinden ${p.finish.index - p.nominal.index} dönem geç` : " — plandakiyle aynı") : ""}</li>`)
    .join("") : "";
  const sorular = danismanSorulari();
  return `<div class="dozet">
    <div class="eyebrow">Danışman görüşmesi · ${esc(DATA.termLabel || "")}</div>
    <h2>Danışman özeti</h2>
    <div class="meta">Anadal <b>${esc(DATA.anadal || "")}</b>${ikinci ? " · " + ikinci : ""}${
      DATA.donem ? ` · <b>${DATA.donem}.</b> yarıyıl` : ""} · hazırlandı
      ${esc(tarihYaz(new Date().toISOString()))}</div>
    <h3>Bu dönemin programı</h3>
    ${satirlar ? `<table><thead><tr><th>Ders</th><th>Ad</th><th>Program</th><th>Kr</th>
      <th>CRN</th><th>Saat</th><th>Tahmini zorluk</th></tr></thead><tbody>${satirlar}</tbody></table>`
      : `<div class="empty">Programda ders bulunmamaktadır.</div>`}
    <h3>Kontroller</h3><ul>${kontrol.map(k => `<li>${k}</li>`).join("")}</ul>
    ${bitis ? `<h3>Tahmini bitiş</h3><ul>${bitis}</ul>` : ""}
    <h3>Dilekçe gerektirenler</h3>
    ${sorular.length ? `<ul class="dsoru">${sorular.map(x => `<li>${x}</li>`).join("")}</ul>`
      : `<div class="meta">Dilekçe gerektiren bir durum bulunmamaktadır.</div>`}
    <div class="dnot">GNO ve bitiş bilgileri tahminidir (transkript ve yol haritası
      varsayımlarına dayanır). Kesin bilgi için OBS esas alınmalıdır. ⚠️ Bu sayfa GNO
      bilgisini içerir; yalnızca danışmanınızla paylaşınız. __AD_TAM__ ile hazırlanmıştır;
      ${esc(veriYasiMetni())}.</div>
  </div>`;
}

function dilekceMetniUret(tur, meta){
  const tarih = new Date().toLocaleDateString("tr-TR");
  const ad = (meta && meta.ad ? meta.ad : "").trim() || "[AD SOYAD]";
  const no = (meta && meta.no ? meta.no : "").trim() || "[ÖĞRENCİ NO]";
  const fak = (meta && meta.fak ? meta.fak : "").trim() || "İlgili Fakülte Dekanlığına / Fakülte Yönetim Kuruluna";
  const gerekce = (meta && meta.gerekce ? meta.gerekce : "").trim();
  const anadal = DATA.anadal || SETUP.anadalProgram || "[ANADAL]";
  const gno = (DATA.gpa && DATA.gpa.value != null) ? Number(DATA.gpa.value).toFixed(2) : "—";
  const donem = DATA.donem ? `${DATA.donem}. yarıyıl` : "mevcut yarıyıl";
  const ps = picks();
  const topKredi = totals().credits;
  const maxKredi = DATA.maxLoad || "—";

  let konu = "", govde = "", ek = "";
  if(tur === "denklik"){
    const eqListe = (DATA.openEquivalents || []).slice(0, 4).map(e => `${e.course} (${(e.replaces || []).join(", ")})`);
    konu = "Ders Denklik / İntibak Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim. Aşağıda belirtilen ders(ler)in önceki başarım veya resmi denklik tabloları kapsamında mezuniyet planıma sayılmasını / intibakının yapılmasını talep ediyorum.${
      eqListe.length ? `\n\nİlgili açık eşdeğerlikler: ${eqListe.join("; ")}.` : "\n\nSayılacak ders(ler): [SAYILACAK DERS KODU ↔ HEDEF DERS KODU]."
    }\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği Ders Saydırma / İntibak Esasları.`;
    ek = "Transkript belgesi, ders içerikleri";
  }else if(tur === "taban_indirim"){
    const minTaban = (DATA.secondFloor && DATA.secondFloor.min) || "ilgili alt sınır";
    konu = "ÇAP Yarıyıl Kredi Alt Sınırı Muafiyet Talebi Hk.";
    govde = `${anadal} anadal ve ${SECONDS().map(s => s.program).join(", ") || "[İKİNCİ ANADAL]"} ÇAP öğrencisiyim. ${donem} kapsamında ÇAP tarafından önerilebilecek veya açılabilecek ders arzı/önşart durumu nedeniyle, ÇAP yarıyıl asgari kredi sınırının (${minTaban} kredi) bu dönem için düşürülmesi veya muafiyet tanınması hususunda gereğini arz ederim.\n\nDayanak: İTÜ Çift Anadal Programı (ÇAP) Yönergesi Madde 11 ve Madde 12.`;
    ek = "Güncel dönem ders programı, ÇAP durum dökümü";
  }else if(tur === "kredi_asim"){
    konu = "Azami Dönem Kredi Yükü Artırım Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim (GNO: ${gno}). ${donem} ders planlamamda mezuniyet takvimimi aksatmamak amacıyla azami dönem kredi sınırımın (${maxKredi} kredi) üzerinde ${topKredi || "[TALEP EDİLEN KREDİ]"} kredi ders alabilmem için kredi artırımına izin verilmesini arz ederim.\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği Madde 17 (Dönemlik Kredi Yükü).`;
    ek = "Güncel transkript, taslak ders kayıt listesi";
  }else{
    const cakisan = ps.filter(p => (p.sec && !p.sec.free)).map(p => `${p.cand.course} (CRN ${p.sec.crn})`);
    const kapali = (DATA.blockers || []).slice(0, 4).map(b => b.course);
    konu = "Ders Çakışması / Kontenjan İstisna Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim. ${donem} ders kaydında zorunlu veya mezuniyet kritik dersler arasındaki saat çakışması / kontenjan yetersizliği nedeniyle mağduriyet yaşamamak adına ekteki dersler için kontenjan veya çakışma kolaylığı sağlanmasını arz ederim.${
      cakisan.length || kapali.length ? `\n\nEtkilenen dersler: ${[...cakisan, ...kapali].slice(0, 6).join(", ")}.` : "\n\nEtkilenen ders/CRN: [DERS KODU / CRN]."
    }\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği ve Akademik Danışmanlık İlkeleri.`;
    ek = "Ders programı çıktısı";
  }
  if(gerekce) govde += `\n\nÖğrenci ek açıklaması: ${gerekce}`;
  return `${fak.toUpperCase()}\nTarih: ${tarih}\n\nKonu: ${konu}\n\nSayın Yetkili,\n\n${govde}\n\nBilgilerinizi ve gereğini saygılarımla arz ederim.\n\nAdı Soyadı : ${ad}\nÖğrenci No : ${no}\nBölüm      : ${anadal}\nİmza       : __________________\n\nEk: ${ek}`;
}

function dilekceBolumuHTML(){
  return `<section class="dilekcekutu" id="dilekceKutu">
    <div class="dilekcebas">
      <h3>Danışman / FYK Dilekçe Taslağı Üretici</h3>
      <span class="meta">Ad ve öğrenci numarası hiçbir yere kaydedilmez; yalnızca bellek içi önizleme ve yazdırma içindir.</span>
    </div>
    <div class="dilekcealanlar">
      <label class="field"><span>Dilekçe türü</span>
        <select id="dilTur">
          <option value="denklik">Ders denklik / intibak dilekçesi</option>
          <option value="taban_indirim">ÇAP yarıyıl kredi alt sınırı muafiyeti</option>
          <option value="kredi_asim">Azami dönem kredi artırımı</option>
          <option value="cakisma">Kontenjan / saat çakışması istisnası</option>
        </select>
      </label>
      <label class="field"><span>Makam / Fakülte</span>
        <input type="text" id="dilFakulte" autocomplete="off" placeholder="İlgili Fakülte Dekanlığına">
      </label>
      <label class="field"><span>Adı Soyadı (yalnız bellek içi)</span>
        <input type="text" id="dilAdSoyad" autocomplete="off" placeholder="Ad Soyad">
      </label>
      <label class="field"><span>Öğrenci Numarası (yalnız bellek içi)</span>
        <input type="text" id="dilOgrNo" autocomplete="off" placeholder="1502XXXXX">
      </label>
      <label class="field dilekcetam"><span>Ek gerekçe (isteğe bağlı)</span>
        <input type="text" id="dilGerekce" autocomplete="off" placeholder="Ör. Mezuniyet dönemim olduğundan bu ders gereklidir…">
      </label>
    </div>
    <label class="field"><span>Düzenlenebilir taslak</span>
      <textarea id="dilMetin" rows="10" class="mono dilekceonizleme"></textarea>
    </label>
    <div class="dilekcedugmeler">
      <button type="button" class="ghost mini" id="dilKopyala">Taslağı kopyala</button>
      <button type="button" class="ghost primary mini" id="dilYazdir">Dilekçeyi yazdır (A4)</button>
    </div>
  </section>`;
}

function wireDilekce(){
  const guncelle = () => {
    const out = $("#dilMetin");
    if(!out) return;
    out.value = dilekceMetniUret($("#dilTur").value, {
      ad: $("#dilAdSoyad").value,
      no: $("#dilOgrNo").value,
      fak: $("#dilFakulte").value,
      gerekce: $("#dilGerekce").value,
    });
  };
  ["#dilTur", "#dilAdSoyad", "#dilOgrNo", "#dilFakulte", "#dilGerekce"].forEach(s => {
    const el = $(s);
    if(el) el.addEventListener("input", guncelle);
    if(el && s === "#dilTur") el.addEventListener("change", guncelle);
  });
  guncelle();
  const k = $("#dilKopyala");
  if(k) k.addEventListener("click", () => {
    const metin = $("#dilMetin").value || "";
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).catch(() => {});
    say2("Dilekçe taslağı kopyalandı");
  });
  const y = $("#dilYazdir");
  if(y) y.addEventListener("click", () => {
    const kab = $("#ozetBaski");
    if(kab.parentElement !== document.body) document.body.appendChild(kab);
    kab.innerHTML = `<div class="dozet"><pre class="dilekcebaski">${esc($("#dilMetin").value || "")}</pre></div>`;
    document.body.classList.add("ozetbaski");
    $("#detail").close();
    const bitti = () => { document.body.classList.remove("ozetbaski"); kab.innerHTML = "";
                          removeEventListener("afterprint", bitti); };
    addEventListener("afterprint", bitti);
    window.print();
  });
}

function danismanDialog(){
  const html = danismanOzeti();
  openDialog(html + `<div style="margin-top:12px">
    <button class="ghost primary" id="ozetYazdir">Yazdır</button></div>` + dilekceBolumuHTML());
  $("#ozetYazdir").addEventListener("click", () => {
    /* Baskı kuralı body'nin DOĞRUDAN çocuklarını gizliyor; kap bir
       sarmalayıcının içinde kalırsa sayfa BOŞ basılıyordu (ölçüldü). */
    const kab = $("#ozetBaski");
    if(kab.parentElement !== document.body) document.body.appendChild(kab);
    kab.innerHTML = html;
    document.body.classList.add("ozetbaski");
    $("#detail").close();
    const bitti = () => { document.body.classList.remove("ozetbaski"); kab.innerHTML = "";
                          removeEventListener("afterprint", bitti); };
    addEventListener("afterprint", bitti);
    window.print();
  });
  wireDilekce();
}

/* ---------- ★★ FAZ 58 — PROGRAMIN RESMİ (PNG) ----------
   Ders programı kurucularının (Coursicle, Schedule Builder) en çok
   paylaşılan çıktısı haftanın resmi; bizde bağlantı ve `.ics` vardı, resim
   yoktu — öğrenci ekran görüntüsü alıp kırpıyordu (telefonda ızgara zaten
   gün listesine dönüyor, resim hiç çıkmıyordu).
   `<canvas>`a tarayıcıda çiziliyor; dış kütüphane yok (gizlilik denetimi
   dış kaynağı reddediyor), hiçbir yere gönderilmiyor.
   Renkler SAYFANIN: jetonlar `:root`tan, blok zemini ve yazısı ızgaradaki
   bloğun HESAPLANMIŞ renginden (ton merdiveni dahil) — resim ekrandaki
   temayla aynı. ⚠️ İçinde yalnız ders, şube, saat ve bina var; not,
   transkript, GNO YOK. */
async function resimIndir(opt = {}){
  const ps = picks();
  if(!ps.length){ alertLine("Programda ders bulunmadığından resim oluşturulmadı."); return; }
  if(document.fonts && document.fonts.ready) await document.fonts.ready;
  /* ★★ Faz 135 — TEMA SEÇİLEBİLİR. Renkler hâlâ SAYFANIN jetonları; istenen
     tema bir anlığına `data-theme` ile kuruluyor, bütün renkler EŞZAMANLI
     okunuyor, tema geri alınıyor. Arada boyama yok, ekran kırpışmıyor. */
  const kokEl = document.documentElement;
  const eskiTema = kokEl.getAttribute("data-theme");
  /* ⚠️ Blokların renk geçişi (Faz 133) varken hesaplanmış renk geçişin
     BAŞINDAKİ değer: koyu resimde bloklar açık temanın renginde çıkıyordu
     (ölçüldü). Ölçüm boyunca geçiş kapalı. */
  kokEl.classList.add("gecissiz");
  if(opt.tema) kokEl.setAttribute("data-theme", opt.tema);
  const kok = getComputedStyle(kokEl);
  const JET = {};
  ["ground", "surface", "surface-2", "border", "border-strong", "ink", "ink-2", "ink-3",
   "font-sans", "font-mono", "anadal", "cap", "yandal", "anadal-soft", "cap-soft",
   "yandal-soft", "anadal-ink", "cap-ink", "yandal-ink"]
    .forEach(ad => { JET[ad] = kok.getPropertyValue("--" + ad).trim(); });
  const j = (ad) => JET[ad];
  const BLOK = {};
  ps.forEach(p => {
    const blk = document.querySelector(`#grid .blk[data-course="${CSS.escape(p.cand.course)}"]`);
    if(!blk) return;
    const hs = getComputedStyle(blk);
    BLOK[p.cand.course] = {zemin: hs.backgroundColor, yazi: hs.color,
                           serit: hs.borderLeftColor, cevrimici: blk.classList.contains("online")};
  });
  if(opt.tema){
    if(eskiTema) kokEl.setAttribute("data-theme", eskiTema);
    else kokEl.removeAttribute("data-theme");
  }
  /* Geri dönüşü de geçişsiz hesaplat; yoksa ekrandaki bloklar ölçülen
     temadan ekranınkine doğru bir kez renk değiştirirdi. */
  document.querySelectorAll("#grid .blk").forEach(b => getComputedStyle(b).backgroundColor);
  kokEl.classList.remove("gecissiz");
  const SANS = j("font-sans") || "sans-serif", MONO = j("font-mono") || "monospace";
  const mesgul = (DATA.busy || []).filter(b => b.ok);
  const saatli = ps.filter(p => p.sec.meetings.length);
  const saatsiz = ps.filter(p => !p.sec.meetings.length);
  const dk = [...saatli.flatMap(p => p.sec.meetings), ...mesgul];
  const bas = Math.floor(Math.min(...dk.map(m => m.start), 8 * 60 + 30) / 60) * 60;
  const son = Math.ceil(Math.max(...dk.map(m => m.end), 12 * 60) / 60) * 60;
  /* ★ Faz 135 / 162 — üç biçim: "yatay" geniş, "dikey" telefonda paylaşım (9:16),
     "duvar" kilit ekranı duvar kâğıdı (9:19.5 — üstte saat boşluğu, altta düğme payı). */
  const duvar = opt.bicim === "duvar";
  const dikey = opt.bicim === "dikey";
  const dar = dikey || duvar;
  const O = 2, G = dar ? 540 : 1100, SOL = dar ? 44 : 56, PAY = dar ? 14 : 16;
  const SAAT_PAY = duvar ? 250 : 0;
  const UST = duvar ? SAAT_PAY + 76 : 104, GUN_UST = 30, KOSE = 6;
  const altSatir = (saatsiz.length ? 22 : 0) + 64;
  const DK = duvar
    ? Math.min(1.45, Math.max(0.72, (1170 - UST - GUN_UST - altSatir - 84) / Math.max(240, son - bas)))
    : (dikey ? 1.45 : 1.1);
  const Y = duvar ? 1170 : UST + GUN_UST + (son - bas) * DK + altSatir;
  const tuval = document.createElement("canvas");
  tuval.width = G * O; tuval.height = Math.ceil(Y) * O;
  const c = tuval.getContext("2d");
  c.scale(O, O);
  c.fillStyle = j("ground"); c.fillRect(0, 0, G, Y);
  const yaz = (metin, x, y, font, renk, genislik) => {
    c.font = font; c.fillStyle = renk;
    /* ★ Faz 162 — resim de seçili dilde (sözlük aynı: `cevir`). */
    let m = dilde(String(metin));
    if(genislik) while(m.length > 1 && c.measureText(m).width > genislik) m = m.slice(0, -2) + "…";
    c.fillText(m, x, y);
  };
  const yuvarlak = (x, y, w, h, r) => {
    c.beginPath();
    if(c.roundRect) c.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); else c.rect(x, y, w, h);
  };
  const t = totals();
  /* Üst bant: duvar kâğıdında kilit ekranı saati için üst 250px boş bırakılır. */
  const basY = duvar ? SAAT_PAY + 24 : 36;
  yaz("Haftalık ders programı", PAY, basY, `700 ${dar ? 18 : 22}px ${SANS}`, j("ink"));
  yaz(`${DATA.termLabel || ""} · ${t.n} ders · ${t.load}${DATA.maxLoad ? " / " + DATA.maxLoad : ""} ${
      DATA.unitLabel || ""}`, PAY, basY + 24, `500 13px ${SANS}`, j("ink-2"));
  /* Ad yer tutucudan (bkz. test_ad.py — ad değişince sayfada eski ad kalmasın). */
  if(!duvar) yaz(`${dikey ? "__AD_TAM__ — " : ""}CRN'leri kayıttan önce OBS'de doğrulayınız`, PAY, 80,
      `400 11px ${SANS}`, j("ink-3"), G - 2 * PAY);
  if(!dar){
    /* Uygulama simgesi, küçük: geometri itucap/simge_sekli.py'de (üreteçle
       aynı liste). Zemin her temada simgenin kendi lacivert mürekkebi. */
    const ix = G - PAY - 32, iy = 16, k = 32 / 512;
    const P = ([x, y]) => [ix + x * k, iy + y * k];
    c.fillStyle = "__SIMGE_ZEMIN__"; yuvarlak(ix, iy, 32, 32, 7); c.fill();
    SIMGE_BLOK.forEach((s) => {
      const renk = SIMGE_RENK[s[s.length - 1]];
      c.fillStyle = renk; c.strokeStyle = renk;
      if(s[0] === "rect"){ yuvarlak(...P([s[1], s[2]]), s[3] * k, s[4] * k, s[5] * k); c.fill(); }
      else if(s[0] === "daire"){ c.beginPath(); c.arc(...P([s[1], s[2]]), s[3] * k, 0, 7); c.fill(); }
      else {
        c.beginPath(); s[1].forEach((n, i) => c[i ? "lineTo" : "moveTo"](...P(n)));
        if(s[0] === "poly"){ c.closePath(); c.fill(); }
        else { c.save(); c.lineWidth = s[2] * k; c.lineCap = c.lineJoin = "round"; c.stroke(); c.restore(); }
      }
    });
    c.textAlign = "right";
    yaz("__AD_TAM__", ix - 10, iy + 21, `600 13px ${SANS}`, j("ink-2"));
    c.textAlign = "left";
  }
  const sw = (G - SOL - PAY) / 5;
  const x0 = (gun) => SOL + (gun - 1) * sw;
  const y0 = (dak) => UST + GUN_UST + (dak - bas) * DK;
  c.lineWidth = 1;
  DAYS.forEach((d, i) => yaz(d, x0(i + 1) + 4, UST + 18, `600 12px ${SANS}`, j("ink-2")));
  /* Izgara sönük: saat başı ince hat, gün ayracı yok — bloklar okunuyor. */
  c.strokeStyle = j("border");
  c.beginPath(); c.moveTo(SOL, UST + GUN_UST - .5); c.lineTo(G - PAY, UST + GUN_UST - .5);
  c.strokeStyle = j("border-strong"); c.stroke(); c.strokeStyle = j("border");
  for(let m = bas + 60; m <= son; m += 60){
    c.beginPath(); c.moveTo(SOL, y0(m) + .5); c.lineTo(G - PAY, y0(m) + .5); c.stroke();
  }
  for(let m = bas; m < son; m += 60)
    yaz(hhmm(m), PAY, y0(m) + 12, `400 ${dar ? 10 : 11}px ${MONO}`, j("ink-3"));
  const BOS = 2;                                 // blok arası: arka arkaya iki ders ayrışsın
  mesgul.forEach(b => {
    const x = x0(b.day) + BOS, y = y0(b.start) + BOS, w = sw - 2 * BOS, h = (b.end - b.start) * DK - 2 * BOS;
    c.fillStyle = j("surface-2"); yuvarlak(x, y, w, h, KOSE); c.fill();
    c.save(); yuvarlak(x, y, w, h, KOSE); c.clip();
    c.strokeStyle = j("border");
    for(let k = -h; k < w; k += 10){ c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); }
    yaz(b.label || "meşgul", x + 8, y + 16, `600 12px ${SANS}`, j("ink-2"), w - 12);
    if(h > 24) yaz(`${hhmm(b.start)}–${hhmm(b.end)}`, x + 8, y + 30,
                   `400 11px ${MONO}`, j("ink-2"), w - 12);                 // Faz 127
    c.restore();
  });
  const rolRenk = {ANADAL: "anadal", CAP: "cap", YANDAL: "yandal"};
  saatli.forEach(p => {
    const B = BLOK[p.cand.course];
    const rol = rolRenk[p.cand.role];
    p.sec.meetings.forEach(m => {
      const x = x0(m.day) + BOS, y = y0(m.start) + BOS, w = sw - 2 * BOS, h = (m.end - m.start) * DK - 2 * BOS;
      /* Önce jeton (her tarayıcı okur), sonra bloğun hesaplanmış rengi:
         `color-mix()` sonucunu okuyamayan tarayıcıda atama sessizce
         düşer ve jeton kalır. ★ Faz 135: çevrimiçi bloğun ızgaradaki
         zemini BİLEREK saydam; resimde ızgara çizgileri bloğun içinden
         geçiyordu. Resimde kart zemini + kesikli çerçeve. */
      c.fillStyle = rol ? j(rol + "-soft") : j("surface-2");
      if(B && !(B.cevrimici || /rgba\(.*,\s*0\)$|transparent/.test(B.zemin))) c.fillStyle = B.zemin;
      else if(B) c.fillStyle = j("surface");
      const zemin = c.fillStyle;
      c.fillStyle = rol ? j(rol + "-ink") : j("ink");
      if(B) c.fillStyle = B.yazi;
      const yazi = c.fillStyle;
      c.fillStyle = rol ? j(rol) : j("ink-3");
      if(B && B.serit) c.fillStyle = B.serit;
      const serit = c.fillStyle;
      c.fillStyle = zemin; yuvarlak(x, y, w, h, KOSE); c.fill();
      c.save(); yuvarlak(x, y, w, h, KOSE); c.clip();
      if(B && B.cevrimici){
        c.setLineDash([4, 3]); c.strokeStyle = serit; c.lineWidth = 1.5;
        yuvarlak(x + .75, y + .75, w - 1.5, h - 1.5, KOSE); c.stroke(); c.setLineDash([]); c.lineWidth = 1;
      }
      c.fillStyle = serit; c.fillRect(x, y, 4, h);
      const ic = w - 16;
      yaz(p.cand.course, x + 10, y + 17, `700 ${dar ? 11 : 12}px ${MONO}`, yazi, ic);
      /* ★ Faz 127 (kullanıcı isteği 29.09.2026: "ders bloklarının içine saat
         aralığını yazar mısın") — ızgaradaki blokta vardı, resimde yoktu.
         Ders adından ÖNCE: en kısa (1 saatlik) blokta da görünsün. */
      if(h > 24) yaz(`${hhmm(m.start)}–${hhmm(m.end)}`, x + 10, y + 31,
                     `600 ${dar ? 10 : 11}px ${MONO}`, yazi, ic);
      if(h > 42) yaz(p.cand.name || "", x + 10, y + 46, `400 11px ${SANS}`, yazi, ic);
      if(h > 58) yaz(`CRN ${p.sec.crn} · ${p.sec.online ? "çevrimiçi" : yerYazi(m)}`,
                     x + 10, y + 61, `400 10px ${MONO}`, yazi, ic);
      c.restore();
    });
  });
  let ay = y0(son) + 24;
  if(saatsiz.length){
    yaz(`Saati olmayan: ${saatsiz.map(p => p.cand.course + " (CRN " + p.sec.crn
          + (p.sec.sinav ? ", " + p.sec.sinav.toLowerCase() : "") + ")").join(", ")}`,
        PAY, ay, `400 12px ${SANS}`, j("ink-2"), G - 2 * PAY);
    ay += 22;
  }
  /* Renk açıklaması: resmi gören kişi (danışman, arkadaş) yeşilin ne
     olduğunu bilmiyor. Yalnız programda bulunan roller. */
  let lx = PAY;
  const roller = ["ANADAL", "CAP", "YANDAL"].filter(r => saatli.some(p => p.cand.role === r));
  roller.forEach(r => {
    c.fillStyle = j(rolRenk[r]); yuvarlak(lx, ay - 9, 10, 10, 3); c.fill();
    const ad = dilde(r === "ANADAL" ? "anadal" : r === "CAP" ? "ÇAP" : "yandal");
    yaz(ad, lx + 15, ay, `500 12px ${SANS}`, j("ink-2"));
    c.font = `500 12px ${SANS}`; lx += 15 + c.measureText(ad).width + 18;
  });
  if(mesgul.length){
    c.fillStyle = j("surface-2"); yuvarlak(lx, ay - 9, 10, 10, 3); c.fill();
    c.strokeStyle = j("border-strong"); c.stroke();
    yaz("meşgul saat", lx + 15, ay, `500 12px ${SANS}`, j("ink-2"));
  }
  ay += 22;
  yaz(`Oluşturuldu: ${tarihYaz(new Date().toISOString())} · kontenjan ve saatler değişebilir`,
      PAY, ay, `400 11px ${SANS}`, j("ink-3"), G - 2 * PAY);
  if(opt.onizleme) return tuval;
  const blob = await new Promise(r => tuval.toBlob(r, "image/png"));
  if(!blob) throw new Error("tarayıcı resmi oluşturamadı");
  const dosyaAdi = duvar ? "ders-programi-duvar-kagidi.png"
    : (dikey ? "ders-programi-telefon.png" : "ders-programi.png");
  /* ★ Faz 135 — telefonda "Paylaş": dosya doğrudan paylaşım sayfasına
     (WhatsApp, galeriye kaydet). Yalnız kullanıcı Paylaş'a bastığında. */
  if(opt.paylas && navigator.canShare){
    const dosya = new File([blob], dosyaAdi, {type: "image/png"});
    if(navigator.canShare({files: [dosya]})){
      await navigator.share({files: [dosya], title: "Haftalık ders programı"});
      return {genislik: tuval.width, yukseklik: tuval.height, paylasildi: true};
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = dosyaAdi;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return {genislik: tuval.width, yukseklik: tuval.height};
}

/* ★★ Faz 135 — RESİM PENCERESİ. Eskiden düğme resmi doğrudan indiriyordu:
   ne göründüğü indirmeden önce bilinmiyordu, tema her zaman ekranınki,
   biçim her zaman yatay (telefonda paylaşınca okunmayacak kadar küçük).
   Pencere önizlemeyi gösteriyor; tema ve biçim seçilip indiriliyor. */
let RESIM_SECIM = null;
const SIMGE_BLOK = __SIMGE_BLOK__;
const SIMGE_RENK = __SIMGE_RENK__;
function resimDialog(){
  if(!picks().length){ alertLine("Programda ders bulunmadığından resim oluşturulmadı."); return; }
  const kok = document.documentElement.getAttribute("data-theme");
  const koyu = kok ? kok === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  RESIM_SECIM = RESIM_SECIM || {tema: koyu ? "dark" : "light",
                                bicim: matchMedia("(max-width:700px)").matches ? "dikey" : "yatay"};
  const grup = (ad, etiket, secenek) => `<div class="resimsecim" role="group" aria-label="${etiket}">
    <span class="eyebrow">${etiket}</span>
    <div class="radios">${secenek.map(([k, y]) => `<button type="button" data-resim-${ad}="${k}"
      aria-pressed="${RESIM_SECIM[ad] === k}">${y}</button>`).join("")}</div></div>`;
  const paylasVar = !!(navigator.canShare && window.File);
  openDialog(`<div class="eyebrow">Program resmi</div>
    <h2 style="margin-bottom:4px">Resim olarak kaydet</h2>
    <p class="modenote" style="margin:2px 0 10px">Resimde yalnızca dersler, şubeler, saatler
      ve derslikler bulunur; notlarınız ve transkriptiniz <b>eklenmez</b>. Duvar kâğıdı
      biçimi (9:19.5) kilit ekranı saati için üstte boşluk bırakır.</p>
    <div class="resimayar">${grup("tema", "Tema", [["light", "Açık"], ["dark", "Koyu"]])}
      ${grup("bicim", "Biçim", [["yatay", "Geniş"], ["dikey", "Telefon"], ["duvar", "Duvar kâğıdı"]])}</div>
    <div class="resimonizleme" id="resimOnizleme" aria-live="polite"></div>
    <div class="resimeylem">
      <button class="ghost primary" id="resimKaydet">PNG indir</button>
      <button class="ghost" id="resimYazdir" type="button">Yazdır (A4)</button>
      <button class="ghost" id="resimDonemOzeti" type="button">Dönem özeti (PDF)</button>
      ${paylasVar ? `<button class="ghost" id="resimPaylas">Paylaş</button>` : ""}
    </div>`);
  const ciz = async () => {
    const kutu = $("#resimOnizleme");
    if(!kutu) return;
    const tuval = await resimIndir({...RESIM_SECIM, onizleme: true});
    if(!tuval) return;
    const img = new Image();
    img.src = tuval.toDataURL("image/png");
    const bicimAd = RESIM_SECIM.bicim === "duvar" ? "kilit ekranı duvar kâğıdı"
      : RESIM_SECIM.bicim === "dikey" ? "telefon için dikey" : "geniş";
    img.alt = `Program resminin önizlemesi (${RESIM_SECIM.tema === "dark" ? "koyu" : "açık"} tema, ${bicimAd})`;
    kutu.dataset.bicim = RESIM_SECIM.bicim;
    kutu.replaceChildren(img);
  };
  $("#detailBody").querySelectorAll("[data-resim-tema],[data-resim-bicim]").forEach(b =>
    b.addEventListener("click", () => {
      const ad = b.dataset.resimTema ? "tema" : "bicim";
      RESIM_SECIM[ad] = b.dataset.resimTema || b.dataset.resimBicim;
      b.parentElement.querySelectorAll("button").forEach(x =>
        x.setAttribute("aria-pressed", String(x === b)));
      ciz();
    }));
  const kaydet = $("#resimKaydet");
  kaydet.addEventListener("click", () =>
    resimIndir({...RESIM_SECIM}).catch(err => hataBildir(kaydet, err)));
  const yazdir = $("#resimYazdir");
  if(yazdir) yazdir.addEventListener("click", () => {
    const dlg = $("#detail");
    if(dlg && dlg.open) dlg.close();
    setTimeout(() => window.print(), 60);
  });
  const ozetYazdir = $("#resimDonemOzeti");
  if(ozetYazdir) ozetYazdir.addEventListener("click", donemOzetiYazdir);
  const pay = $("#resimPaylas");
  if(pay) pay.addEventListener("click", () =>
    resimIndir({...RESIM_SECIM, paylas: true}).catch(err => {
      if(err && err.name === "AbortError") return;             // kullanıcı vazgeçti
      hataBildir(pay, err);
    }));
  ciz();
}

/* ---------- paylaşılabilir bağlantı (Faz 25/B4) ----------
   Program yalnız CRN'lerden ibaret. Adres çubuğuna yazınca arkadaşın da
   aynı ızgarayı görüyor.
   ✔ Gizlilik: CRN kişisel veri değil. Not, transkript, bölüm — hiçbiri
   bağlantıya GİRMİYOR. Bunu kullanıcıya da yazıyoruz, çünkü "programımı
   paylaşınca notlarım da gider mi" haklı bir soru. */
function paylasBaglantisi(){
  const crns = picks().map(p => p.sec.crn).filter(Boolean);
  const kok = location.href.split("#")[0];
  return crns.length ? `${kok}#crn=${crns.join(",")}` : "";
}

/* ★★ Faz 177 (#8) — SIFIR-BİLGİ ŞİFRELİ QR VE BAĞLANTI AKTARIMI.
   Üçüncü taraf sunucuya veya harici kütüphaneye sıfır istek: tamamen tarayıcı içi
   WebCrypto (PBKDF2 SHA-256 + AES-GCM 256-bit + CompressionStream gzip) ve
   saf JavaScript ISO/IEC 18004 Bayt-kipi QR kod üreteci. */
const _QR_EC_L = [
  null,
  [19, 7, 1, 19, 0, 0],
  [34, 10, 1, 34, 0, 0],
  [55, 15, 1, 55, 0, 0],
  [80, 20, 1, 80, 0, 0],
  [108, 26, 1, 108, 0, 0],
  [136, 18, 2, 68, 0, 0],
  [156, 20, 2, 78, 0, 0],
  [194, 24, 2, 97, 0, 0],
  [232, 30, 2, 116, 0, 0],
  [274, 18, 2, 68, 2, 69],
  [324, 20, 4, 81, 0, 0],
  [370, 24, 2, 92, 2, 93],
  [428, 26, 4, 107, 0, 0],
  [461, 30, 3, 115, 1, 116],
  [523, 22, 5, 87, 1, 88],
  [589, 24, 5, 98, 1, 99],
  [647, 28, 1, 107, 5, 108],
  [721, 30, 5, 120, 1, 121],
  [795, 28, 3, 113, 4, 114],
  [861, 28, 3, 107, 5, 108],
];
const _QR_HIZALA = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78],
  [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
];
const _QR_GF_EXP = new Uint8Array(512);
const _QR_GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for(let i = 0; i < 255; i++){
    _QR_GF_EXP[i] = x;
    _QR_GF_LOG[x] = i;
    x <<= 1;
    if(x & 256) x ^= 0x11d;
  }
  for(let i = 255; i < 512; i++) _QR_GF_EXP[i] = _QR_GF_EXP[i - 255];
})();
function _qrGfMul(a, b){
  return (a === 0 || b === 0) ? 0 : _QR_GF_EXP[_QR_GF_LOG[a] + _QR_GF_LOG[b]];
}
function _qrRsGen(ecSay){
  let poly = [1];
  for(let i = 0; i < ecSay; i++){
    const next = new Array(poly.length + 1).fill(0);
    const alfa = _QR_GF_EXP[i];
    for(let j = 0; j < poly.length; j++){
      next[j] ^= poly[j];
      next[j + 1] ^= _qrGfMul(poly[j], alfa);
    }
    poly = next;
  }
  return poly;
}
function _qrRsKalan(veri, ecSay){
  const gen = _qrRsGen(ecSay);
  const res = veri.concat(new Array(ecSay).fill(0));
  for(let i = 0; i < veri.length; i++){
    const k = res[i];
    if(!k) continue;
    for(let j = 1; j < gen.length; j++) res[i + j] ^= _qrGfMul(gen[j], k);
  }
  return res.slice(veri.length);
}
function _qrBchFormat(mask){
  const d = (1 << 3) | mask;
  let v = d << 10;
  for(let b = 14; b >= 10; b--) if((v >> b) & 1) v ^= 0x537 << (b - 10);
  return ((d << 10) | v) ^ 0x5412;
}
function _qrBchSurum(ver){
  let v = ver << 12;
  for(let b = 17; b >= 12; b--) if((v >> b) & 1) v ^= 0x1f25 << (b - 12);
  return (ver << 12) | v;
}
function _qrMaskKural(m, r, c){
  if(m === 0) return (r + c) % 2 === 0;
  if(m === 1) return r % 2 === 0;
  if(m === 2) return c % 3 === 0;
  if(m === 3) return (r + c) % 3 === 0;
  if(m === 4) return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
  if(m === 5) return ((r * c) % 2) + ((r * c) % 3) === 0;
  if(m === 6) return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
  return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
}
function _qrCezaPuan(g){
  const n = g.length;
  let puan = 0;
  for(let r = 0; r < n; r++){
    let runR = 1, runC = 1;
    for(let i = 1; i < n; i++){
      if(g[r][i] === g[r][i - 1]) runR++;
      else{ if(runR >= 5) puan += 3 + (runR - 5); runR = 1; }
      if(g[i][r] === g[i - 1][r]) runC++;
      else{ if(runC >= 5) puan += 3 + (runC - 5); runC = 1; }
    }
    if(runR >= 5) puan += 3 + (runR - 5);
    if(runC >= 5) puan += 3 + (runC - 5);
  }
  for(let r = 0; r < n - 1; r++) for(let c = 0; c < n - 1; c++){
    const k = g[r][c];
    if(k === g[r][c + 1] && k === g[r + 1][c] && k === g[r + 1][c + 1]) puan += 3;
  }
  return puan;
}
function qrMatrisUret(metin){
  const bayt = new TextEncoder().encode(String(metin || ""));
  let ver = 0;
  for(let v = 1; v < _QR_EC_L.length; v++){
    const bas = v < 10 ? 2 : 3;
    if(bayt.length <= _QR_EC_L[v][0] - bas){ ver = v; break; }
  }
  if(!ver) return null;
  const [topVeri, ecSay, b1, d1, b2, d2] = _QR_EC_L[ver];
  const bitler = [];
  const ekleBit = (v, n) => { for(let i = n - 1; i >= 0; i--) bitler.push((v >> i) & 1); };
  ekleBit(0b0100, 4);
  ekleBit(bayt.length, ver < 10 ? 8 : 16);
  for(let i = 0; i < bayt.length; i++) ekleBit(bayt[i], 8);
  const topBit = topVeri * 8;
  ekleBit(0, Math.min(4, Math.max(0, topBit - bitler.length)));
  while(bitler.length % 8 !== 0) bitler.push(0);
  let dolgu = 0;
  while(bitler.length < topBit){ ekleBit(dolgu % 2 ? 0x11 : 0xec, 8); dolgu++; }
  const kodlar = [];
  for(let i = 0; i < bitler.length; i += 8){
    let b = 0;
    for(let j = 0; j < 8; j++) b = (b << 1) | bitler[i + j];
    kodlar.push(b);
  }
  const blokVeri = [], blokEc = [];
  let idx = 0;
  for(let i = 0; i < b1 + b2; i++){
    const len = i < b1 ? d1 : d2;
    const parca = kodlar.slice(idx, idx + len);
    idx += len;
    blokVeri.push(parca);
    blokEc.push(_qrRsKalan(parca, ecSay));
  }
  const sonAkis = [];
  const maxLen = Math.max(d1, d2);
  for(let c = 0; c < maxLen; c++) for(let r = 0; r < blokVeri.length; r++) if(c < blokVeri[r].length) sonAkis.push(blokVeri[r][c]);
  for(let c = 0; c < ecSay; c++) for(let r = 0; r < blokEc.length; r++) sonAkis.push(blokEc[r][c]);

  const N = 17 + 4 * ver;
  const g = Array.from({length: N}, () => new Int8Array(N).fill(-1));
  const f = Array.from({length: N}, () => new Uint8Array(N));
  const koy = (r, c, v) => { if(r >= 0 && r < N && c >= 0 && c < N){ g[r][c] = v ? 1 : 0; f[r][c] = 1; } };
  const bulucu = (r0, c0) => {
    for(let dr = -1; dr <= 7; dr++) for(let dc = -1; dc <= 7; dc++){
      const r = r0 + dr, c = c0 + dc;
      if(r < 0 || r >= N || c < 0 || c >= N) continue;
      const koyu = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      koy(r, c, koyu ? 1 : 0);
    }
  };
  bulucu(0, 0); bulucu(0, N - 7); bulucu(N - 7, 0);
  const hz = _QR_HIZALA[ver];
  for(let i = 0; i < hz.length; i++) for(let j = 0; j < hz.length; j++){
    const r0 = hz[i], c0 = hz[j];
    if(f[r0][c0]) continue;
    for(let dr = -2; dr <= 2; dr++) for(let dc = -2; dc <= 2; dc++){
      koy(r0 + dr, c0 + dc, (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) ? 1 : 0);
    }
  }
  for(let i = 8; i < N - 8; i++){
    if(!f[6][i]) koy(6, i, (i % 2 === 0) ? 1 : 0);
    if(!f[i][6]) koy(i, 6, (i % 2 === 0) ? 1 : 0);
  }
  koy(4 * ver + 9, 8, 1);
  for(let i = 0; i < 9; i++){ if(!f[8][i]) koy(8, i, 0); if(!f[i][8]) koy(i, 8, 0); }
  for(let i = 0; i < 8; i++){ if(!f[8][N - 1 - i]) koy(8, N - 1 - i, 0); }
  for(let i = 0; i < 7; i++){ if(!f[N - 1 - i][8]) koy(N - 1 - i, 8, 0); }
  if(ver >= 7){
    const vs = _qrBchSurum(ver);
    for(let i = 0; i < 18; i++){
      const bit = (vs >> i) & 1;
      const a = Math.floor(i / 3), b = N - 11 + (i % 3);
      koy(a, b, bit); koy(b, a, bit);
    }
  }
  const akisBit = [];
  for(const by of sonAkis) for(let b = 7; b >= 0; b--) akisBit.push((by >> b) & 1);
  let bitI = 0, yukari = -1;
  for(let sag = N - 1; sag >= 1; sag -= 2){
    if(sag === 6) sag--;
    for(let adim = 0; adim < N; adim++){
      const r = yukari < 0 ? N - 1 - adim : adim;
      for(let s = 0; s < 2; s++){
        const c = sag - s;
        if(!f[r][c]){
          g[r][c] = bitI < akisBit.length ? akisBit[bitI++] : 0;
        }
      }
    }
    yukari = -yukari;
  }
  let enIyiMask = 0, enAzCeza = Infinity, enIyiGrid = null;
  for(let mask = 0; mask < 8; mask++){
    const cand = g.map((row, r) => row.map((val, c) =>
      f[r][c] ? val : (val ^ (_qrMaskKural(mask, r, c) ? 1 : 0))));
    const fmt = _qrBchFormat(mask);
    for(let i = 0; i < 6; i++){ cand[8][i] = (fmt >> (14 - i)) & 1; cand[N - 1 - i][8] = (fmt >> i) & 1; }
    cand[8][7] = (fmt >> 8) & 1; cand[8][8] = (fmt >> 7) & 1; cand[7][8] = (fmt >> 6) & 1;
    for(let i = 9; i < 15; i++) cand[14 - i][8] = (fmt >> (14 - i)) & 1;
    for(let i = 0; i < 8; i++) cand[8][N - 8 + i] = (fmt >> (7 - i)) & 1;
    const p = _qrCezaPuan(cand);
    if(p < enAzCeza){ enAzCeza = p; enIyiMask = mask; enIyiGrid = cand; }
  }
  return enIyiGrid;
}
function qrSvgUret(metin){
  const m = qrMatrisUret(metin);
  if(!m) return "";
  const n = m.length, pad = 4, t = n + pad * 2;
  const parcalar = [];
  for(let r = 0; r < n; r++) for(let c = 0; c < n; c++){
    if(m[r][c]) parcalar.push(`M${c + pad},${r + pad}h1v1h-1z`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" class="qrsvg" role="img" aria-label="Şifreli aktarım QR kodu"><rect width="${t}" height="${t}" fill="white"/><path d="${parcalar.join("")}" fill="black"/></svg>`;
}
function b64UrlKodla(u8){
  let s = "";
  for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64UrlCoz(metin){
  const b64 = String(metin || "").trim().replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64 + "===".slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function _akiTuket(stream){
  const r = stream.getReader();
  const parcalar = [];
  let top = 0;
  for(;;){
    const {done, value} = await r.read();
    if(done) break;
    parcalar.push(value);
    top += value.length;
  }
  const out = new Uint8Array(top);
  let off = 0;
  for(const p of parcalar){ out.set(p, off); off += p.length; }
  return out;
}
async function _hamSikistir(u8){
  if(typeof CompressionStream !== "function") return {flag: 0, data: u8};
  const cs = new CompressionStream("gzip");
  const w = cs.writable.getWriter();
  w.write(u8); w.close();
  return {flag: 1, data: await _akiTuket(cs.readable)};
}
async function _hamAc(u8, flag){
  if(!flag || typeof DecompressionStream !== "function") return u8;
  const ds = new DecompressionStream("gzip");
  const w = ds.writable.getWriter();
  w.write(u8); w.close();
  return await _akiTuket(ds.readable);
}
async function sifreliPaketUret(nesne, parola){
  if(!globalThis.crypto || !globalThis.crypto.subtle) throw new Error("Tarayıcı WebCrypto API desteklemiyor");
  const pass = String(parola || "");
  if(pass.length < 4) throw new Error("Parola en az 4 karakter olmalıdır");
  const salt = crypto.getRandomValues(new Uint8Array(12));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ham = new TextEncoder().encode(JSON.stringify(nesne));
  const {flag, data} = await _hamSikistir(ham);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    {name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256"},
    keyMat, {name: "AES-GCM", length: 256}, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, data));
  const out = new Uint8Array(25 + ct.length);
  out.set(salt, 0); out.set(iv, 12); out[24] = flag; out.set(ct, 25);
  return "v1." + b64UrlKodla(out);
}
async function sifreliPaketCoz(kod, parola){
  if(!globalThis.crypto || !globalThis.crypto.subtle) throw new Error("Tarayıcı WebCrypto API desteklemiyor");
  let temiz = String(kod || "").trim();
  const hm = /[#&]sync=([A-Za-z0-9_.-]+)/.exec(temiz);
  if(hm) temiz = hm[1];
  if(!temiz.startsWith("v1.")) throw new Error("Geçersiz aktarım paketi biçimi");
  const ham = b64UrlCoz(temiz.slice(3));
  if(ham.length < 28) throw new Error("Paket bozuk veya eksik");
  const salt = ham.subarray(0, 12);
  const iv = ham.subarray(12, 24);
  const flag = ham[24];
  const ct = ham.subarray(25);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(parola || "")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    {name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256"},
    keyMat, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
  let dec;
  try{
    dec = new Uint8Array(await crypto.subtle.decrypt({name: "AES-GCM", iv}, key, ct));
  }catch(e){
    throw new Error("Parola hatalı veya paket bozulmuş");
  }
  const plain = await _hamAc(dec, flag);
  return JSON.parse(new TextDecoder().decode(plain));
}
function aktifDurumPaketiTopla(){
  const yerel = {};
  YEDEK_YEREL_ANAHTARLAR.forEach(k => {
    const v = localStorage_get(k);
    if(v !== null) yerel[k] = v;
  });
  const s = SETUP || {};
  return {
    tur: "itucap-sync",
    surum: 1,
    tarih: new Date().toISOString().slice(0, 10),
    setup: {
      anadalProgram: s.anadalProgram || "",
      secondKind: s.secondKind || "",
      secondPrograms: s.secondPrograms || [],
      programCodes: s.programCodes || s.derivedPrograms || [],
      donem: Number(s.donem || DATA.donem || 0),
      capBaslangic: Number(s.capBaslangic || 0),
      maxLoad: Number(DATA.maxLoad || 0),
      maxLoadAuto: Boolean(s.maxLoadAuto),
    },
    transcript: (s.transcript || []).map(t => ({
      course: t.course, grade: t.grade || "", inProgress: t.status === "IN_PROGRESS",
    })),
    picks: picks().map(p => ({course: p.cand.course, crn: p.sec.crn})),
    local: yerel,
  };
}
async function aktifDurumPaketiUygula(paket){
  if(!paket || paket.tur !== "itucap-sync") throw new Error("Beklenen aktarım nesnesi değil");
  if(paket.local && typeof paket.local === "object"){
    YEDEK_YEREL_ANAHTARLAR.forEach(k => {
      if(typeof paket.local[k] === "string"){
        try{ localStorage.setItem("itucap." + k, paket.local[k]); }catch(e){}
      }
    });
  }
  let son = null;
  const s = paket.setup || {};
  if(s.anadalProgram){
    son = await api("/api/programs", {
      anadalProgram: s.anadalProgram,
      secondKind: s.secondKind || "",
      secondPrograms: s.secondPrograms || [],
      programCodes: s.programCodes || [],
    });
  }
  if(Array.isArray(paket.transcript)){
    son = await api("/api/transcript", {items: paket.transcript, replace: true});
  }
  if(s.donem){
    son = await api("/api/donem", {donem: s.donem, capBaslangic: s.capBaslangic || 0});
  }
  if(s.maxLoad && !s.maxLoadAuto){
    son = await api("/api/maxload", {maxLoad: s.maxLoad});
  }
  if(Array.isArray(paket.picks) && paket.picks.length){
    son = await api("/api/picks", {picks: paket.picks});
  }
  if(LIVE && paket.local) _kvGonder(paket.local);
  STAJ_KAYIT = null;
  if(/^#sync=/.test(location.hash || "")) history.replaceState(null, "", location.href.split("#")[0]);
  if(son) applyState(son);
  else location.reload();
}
function sifreliAktarimDialog(gelenKod){
  const kisaKod = String(gelenKod || "").trim();
  const s = aktifDurumPaketiTopla();
  openDialog(`
    <div class="eyebrow">Cihazlar arası aktarım</div>
    <h2>Şifreli QR kod ve bağlantı</h2>
    <div class="aciklama">Transkriptiniz, programlarınız ve tarayıcı kayıtlarınız <b>yalnızca bu tarayıcıda</b> parolanızla (AES-256-GCM) şifrelenir; sunucuya gönderilmez.</div>
    <div class="sifreliiki">
      <section class="sifrelikutu">
        <h3>1. Bu cihazdan dışa aktar</h3>
        <div class="meta">Mevcut: <b class="mono">${esc(s.setup.anadalProgram || "bölüm yok")}</b> · <b class="mono">${s.transcript.length}</b> ders · <b class="mono">${s.picks.length}</b> seçili CRN</div>
        <label class="field"><span>Aktarım parolası (en az 4 karakter)</span>
          <input type="password" id="syncSifreUret" autocomplete="new-password" placeholder="Güçlü bir aktarım parolası belirleyin">
        </label>
        <div class="sifrelidugmeler">
          <button type="button" class="ghost primary" id="syncUretBtn">Şifreli QR ve bağlantı üret</button>
        </div>
        <div id="syncCikti" hidden>
          <label class="field"><span>Şifreli aktarım bağlantısı (#sync=…)</span>
            <input type="text" id="syncBaglantiMetin" class="mono" readonly>
          </label>
          <div class="sifrelidugmeler">
            <button type="button" class="ghost mini" id="syncKopyalaBtn">Bağlantıyı kopyala</button>
          </div>
          <div class="qrkutu" id="syncQrKutu"></div>
        </div>
        <div class="msg" id="syncUretHata" role="status"></div>
      </section>
      <section class="sifrelikutu">
        <h3>2. Başka cihazdan yükle</h3>
        <label class="field"><span>Şifreli bağlantı veya #sync kodu</span>
          <textarea id="syncGelenKod" rows="3" class="mono" placeholder="https://…#sync=v1.… veya v1.…">${esc(kisaKod)}</textarea>
        </label>
        <label class="field"><span>Çözme parolası</span>
          <input type="password" id="syncSifreCoz" autocomplete="off" placeholder="Gönderen cihazda belirlediğiniz parola">
        </label>
        <div class="sifrelidugmeler">
          <button type="button" class="ghost" id="syncCozBtn">Paketi çöz ve önizle</button>
        </div>
        <div id="syncOnizleme" class="syncozet" hidden></div>
        <div class="msg" id="syncCozHata" role="status"></div>
      </section>
    </div>`);
  let cozulenPaket = null;
  $("#syncUretBtn").addEventListener("click", async () => {
    const err = $("#syncUretHata"); err.textContent = "";
    const par = $("#syncSifreUret").value;
    try{
      const kod = await sifreliPaketUret(aktifDurumPaketiTopla(), par);
      const url = `${location.href.split("#")[0]}#sync=${kod}`;
      $("#syncBaglantiMetin").value = url;
      const svg = qrSvgUret(url);
      $("#syncQrKutu").innerHTML = svg || `<div class="meta">Paket boyutu (${url.length} bayt) tek QR kod sınırını aşıyor; bağlantıyı kopyalayıp güvenle paylaşabilirsiniz.</div>`;
      $("#syncCikti").hidden = false;
      say2("Şifreli aktarım paketi oluşturuldu");
    }catch(e){
      err.textContent = e.message;
    }
  });
  $("#syncKopyalaBtn").addEventListener("click", () => {
    const metin = $("#syncBaglantiMetin").value || "";
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).catch(() => {});
    say2("Şifreli aktarım bağlantısı kopyalandı");
  });
  $("#syncCozBtn").addEventListener("click", async () => {
    const err = $("#syncCozHata"); const box = $("#syncOnizleme");
    err.textContent = ""; box.hidden = true; cozulenPaket = null;
    try{
      const p = await sifreliPaketCoz($("#syncGelenKod").value, $("#syncSifreCoz").value);
      cozulenPaket = p;
      const nDers = (p.transcript || []).length;
      const nSecim = (p.picks || []).length;
      const anadal = (p.setup && p.setup.anadalProgram) || "bölüm yok";
      box.innerHTML = `<div><b>Paket çözüldü</b> (${esc(p.tarih || "")}): <b class="mono">${esc(anadal)}</b> · <b class="mono">${nDers}</b> ders · <b class="mono">${nSecim}</b> seçili şube.</div>
        <div class="sifrelidugmeler" style="margin-top:var(--sp-2)">
          <button type="button" class="ghost primary" id="syncUygulaBtn">Bu cihaza uygula</button>
        </div>`;
      box.hidden = false;
      $("#syncUygulaBtn").addEventListener("click", async () => {
        const b = $("#syncUygulaBtn"); b.disabled = true; b.textContent = "Uygulanıyor…";
        try{
          await aktifDurumPaketiUygula(cozulenPaket);
          $("#detail").close();
          say2("Şifreli aktarım tamamlandı");
        }catch(e){
          b.disabled = false; b.textContent = "Bu cihaza uygula";
          err.textContent = e.message;
        }
      });
    }catch(e){
      err.textContent = e.message;
    }
  });
}

function baglantidanYukle(){
  const sm = /[#&]sync=([A-Za-z0-9_.-]+)/.exec(location.hash || "");
  if(sm && sm[1]){
    sifreliAktarimDialog(sm[1]);
    return true;
  }
  const m = /[#&]crn=([\d,]+)/.exec(location.hash || "");
  if(!m || !LIVE) return false;
  const liste = m[1].split(",").filter(Boolean);
  if(!liste.length) return false;
  api("/api/crn", {crns: liste}).then(cevap => {
    const bulunan = (cevap.crn && cevap.crn.found) || [];
    const eksik = (cevap.crn && cevap.crn.missing) || [];
    if(bulunan.length) loadFromCrn(bulunan);
    /* ⚠️ Bulunamayan CRN sessizce atılmıyor: bağlantıdaki 6 dersin 4'ü
       gelirse hangi ikisinin düştüğü yazmalı. */
    if(eksik.length) alertLine(
      `Bağlantıdaki ${eksik.length} CRN katalogda bulunamadı: ${eksik.join(", ")}`);
  }).catch(err => alertLine("Bağlantı yüklenemedi: " + err.message));
  return true;
}

/* ---------- kayıt öncesi kontrol (Faz 25/C1) ----------
   ★ Araç bu bilgilerin HEPSİNİ zaten biliyordu ama beş ayrı bölüme
   dağılmıştı: tavan üstte, taban ortada, çakışma ızgarada, kontenjan
   tabloda. Kayıt tuşuna basmadan önce tek ekranda görülmesi gereken şey.

   ⚠️ Üç durumlu: ✓ tamam · ✗ sorun var · — BURADAN BAKILAMAZ. Üçüncüsü
   şart; ör. transkript girilmemişse tavan bilinmiyor demektir, "tamam"
   demek olmaz. */
function kayitKontrol(){
  const ps = picks();
  const L = DATA.load || {};
  const t = totals();
  const satirlar = [];
  const ekle = (ok, ad, not) => satirlar.push({ok, ad, not});

  // 1) Kredi tavanı
  if(L.noTranscript || L.noGrades)
    ekle(null, "Kredi sınırı", L.noGrades
      ? "harf notu girilmediğinden sınır bilinmemektedir"
      : "transkript girilmediğinden sınır bilinmemektedir");
  else
    ekle(t.credits <= DATA.maxLoad + 1e-9, "Kredi sınırı",
         `${t.credits} / ${DATA.maxLoad} ${DATA.unitLabel}`);

  // 2) Çakışma — ızgaradaki kuralın AYNISI
  const carpisan = [];
  ps.forEach((a, i) => ps.slice(i + 1).forEach(b => {
    if(clash(a.sec, b.sec)) carpisan.push(`${a.cand.course} ↔ ${b.cand.course}`);
  }));
  ekle(!carpisan.length, "Saat çakışması", carpisan.join(", ") || "bulunmuyor");

  // 3) Kontenjan
  const doluOlan = ps.filter(p => !p.sec.free).map(p => p.cand.course);
  ekle(!doluOlan.length, "Kontenjan",
       doluOlan.length ? "dolu: " + doluOlan.join(", ")
                       : `${ps.length} şubede kontenjan mevcut (${esc(veriTarihi())} verisi;
                          kayıt sırasında OBS'deki güncel sayıyı kontrol ediniz)`);

  // 4) Yarıyıl tabanı — YALNIZ ÇAP varsa ve başlangıç yarıyılı beyan edilmişse.
  // ⚠️ Beyan yoksa "tamam" değil, "bakılamıyor": yönerge tabanı başlangıç
  // yarıyılına bağlıyor ve biz onu bilmiyoruz.
  const F = DATA.secondFloor;
  if(F && !F.undeclared){
    const ikinci = +ps.filter(p => p.cand.role !== "ANADAL" && p.cand.role !== "PLAN_DISI")
                      .reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
    ekle(ikinci + 1e-9 >= F.min, "İkinci anadal tabanı",
         `${ikinci} / ${F.min} kredi`);
  }else if(F){
    ekle(null, "İkinci anadal tabanı",
         "ÇAP'a başlanan yarıyıl belirtilmediğinden taban değerlendirilmedi");
  }

  // 5) CRN'ler elinde mi
  const crnYok = ps.filter(p => !p.sec.crn).map(p => p.cand.course);
  ekle(!crnYok.length, "Her dersin CRN'i var", crnYok.join(", ") || `${ps.length} CRN`);

  const isaret = (ok) => ok === null ? "—" : (ok ? "✓" : "✗");
  const sinif = (ok) => ok === null ? "unknown" : (ok ? "ok" : "bad");
  return `<div class="field"><span>Kayıt öncesi kontrol</span>
    <div class="checks">${satirlar.map(r => `
      <div class="check ${sinif(r.ok)}"><span class="mark">${isaret(r.ok)}</span>
        <span><b>${esc(r.ad)}</b> <span class="meta">${r.not}</span></span></div>`).join("")}
    </div>
    <span class="hint">&#8220;—&#8221; işareti, koşulun bu araçla denetlenemediğini
      gösterir; koşulun sağlandığı anlamına gelmez. Kontenjan sayıları son veri
      tazelemesine aittir.</span></div>`;
}

function subeHizEtiketi(sec){
  const v = sec && sec.velocity;
  if(!v || !v.band) return null;
  const ad = {
    kritik: "kritik doluş",
    hizli: "hızlı doluyor",
    tukendi: "tükendi",
    rahat: "sakin",
    dengeli: "dengeli",
  }[v.band] || "";
  if(!ad) return null;
  const detay = v.snapshots >= 2 && v.delta > 0
    ? `${v.snapshots} taramada +${v.delta} kayıt`
    : (v.band === "kritik" ? "doluluk %85 üzeri veya son 3 yer"
      : v.band === "rahat" ? "geniş kontenjan" : "mevcut taramaya göre");
  return {band: v.band, label: ad, title: `${ad} (${detay})`};
}
function subeHizRozet(sec){
  const h = subeHizEtiketi(sec);
  if(!h || h.band === "tukendi" || h.band === "dengeli") return "";
  if(h.band === "rahat" && (!(sec.velocity && sec.velocity.snapshots >= 2))) return "";
  return ` <span class="yerdurum hiz${esc(h.band)}" title="${esc(h.title)}">${esc(h.label)}</span>`;
}
function watchYapilandirmaHTML(dersler){
  const liste = [...new Set((dersler || []).filter(Boolean).map(String))].slice(0, 12);
  if(!liste.length) return "";
  const toml = `izleme = [${liste.map(c => `"${c}"`).join(", ")}]`;
  const komut = `make watch ARGS="--kayit"`;
  return `<details class="field kgwatchkutu">
    <summary class="kgwatchozet">Otomatik kontenjan takibi (make watch)</summary>
    <div class="why">Kayıt sabahında bu derslerde kontenjan açıldığında bildirim almak için <span class="mono">settings.toml</span> dosyanıza aşağıdaki satırı ekleyip komutu çalıştırabilirsiniz:</div>
    <pre class="mono kgwatchkod">${esc(toml)}
${esc(komut)}</pre>
    <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;margin-top:var(--sp-2)">
      <button type="button" class="ghost mini" data-watch-kopyala="${esc(toml + "\n" + komut)}">Komut ve ayarı kopyala</button>
    </div>
  </details>`;
}
function keplerYedekZinciri(list, altHarita){
  const kitlikPuan = p => {
    const s = p.sec || {};
    const bos = Math.max(0, Number(s.free || 0));
    const band = (s.velocity && s.velocity.band) || "";
    const risk = band === "kritik" || band === "hizli" ? 200 : 0;
    const yedekSay = ((altHarita && altHarita.get(p.cand.course)) || []).filter(o => !o.carpisan.length && o.s.free > 0).length;
    const rolBonus = p.cand.role === "ANADAL" ? 10 : 0;
    return (bos === 0 ? 1000 : Math.max(0, 100 - bos)) + risk + Math.max(0, 30 - yedekSay * 5) + rolBonus;
  };
  const oncelikSirasi = list.slice().sort((a, b) => kitlikPuan(b) - kitlikPuan(a) || a.cand.course.localeCompare(b.cand.course));
  const sekmeSatiri = oncelikSirasi.map(p => p.sec.crn).filter(Boolean).join("\t");
  const oncelikSatiri = oncelikSirasi.map(p => p.sec.crn).filter(Boolean).join(" ");
  const adaylar = (M().candidates || []);
  const seciliKodlar = new Set(list.map(p => p.cand.course));
  const havuzYedek = new Map();
  list.forEach(p => {
    const havuzlar = (p.cand.slots || []).filter(Boolean);
    if(!havuzlar.length) return;
    const disindaki = list.filter(q => q.cand.course !== p.cand.course);
    const bulunan = [];
    adaylar.forEach(c => {
      if(c.course === p.cand.course || seciliKodlar.has(c.course)) return;
      const ayniHavuz = (c.slots || []).find(sl => havuzlar.includes(sl));
      if(!ayniHavuz) return;
      const acikSube = (c.sections || []).slice()
        .filter(s => s.free > 0 && !disindaki.some(q => clash(s, q.sec)))
        .sort((x, y) => Number(y.free || 0) - Number(x.free || 0))[0];
      if(acikSube) bulunan.push({course: c.course, sec: acikSube, pool: ayniHavuz});
    });
    if(bulunan.length) havuzYedek.set(p.cand.course, bulunan.slice(0, 3));
  });
  const planB = [];
  const degisiklik = [];
  oncelikSirasi.forEach(p => {
    const band = (p.sec.velocity && p.sec.velocity.band) || "";
    if(p.sec.free > 0 && band !== "kritik"){
      planB.push(p.sec.crn);
      return;
    }
    const ayniYedek = ((altHarita && altHarita.get(p.cand.course)) || []).find(o => !o.carpisan.length && o.s.free > 0);
    if(ayniYedek){
      planB.push(ayniYedek.s.crn);
      degisiklik.push({fromCourse: p.cand.course, toCourse: p.cand.course, crn: ayniYedek.s.crn, kind: "sube"});
      return;
    }
    const hv = (havuzYedek.get(p.cand.course) || [])[0];
    if(hv){
      planB.push(hv.sec.crn);
      degisiklik.push({fromCourse: p.cand.course, toCourse: hv.course, crn: hv.sec.crn, kind: "havuz"});
      return;
    }
    planB.push(p.sec.crn);
  });
  return {oncelikSirasi, sekmeSatiri, oncelikSatiri, havuzYedek, planB: planB.join(" "), degisiklik};
}

function crnDialog(){
  const ps = picks();
  if(!ps.length){ openDialog(`<div class="empty">Programda ders bulunmamaktadır.</div>`); return; }
  const list = ps.slice().sort((a, b) => a.cand.course.localeCompare(b.cand.course));
  const line = list.map(p => p.sec.crn).join(" ");
  /* ★ Faz 25/B2 — YEDEK PLAN. Eskiden yalnız "öbür CRN'ler" listeleniyordu;
     hangisinin çakıştığı, hangisinde yer kaldığı yazmıyordu. Kayıt gününde
     lazım olan cümle şu: "10493 dolarsa 10495'e geç, çakışma yok". */
  const alts = list.map(p => {
    const others = p.cand.sections.filter(s => s.crn !== p.sec.crn)
      .map(s => {
        const carpisan = conflictsWith(s, p.cand.course);
        return {s, carpisan, sira: (carpisan.length ? 1 : 0) * 1000 - s.free};
      })
      .sort((a, b) => a.sira - b.sira);
    return {course: p.cand.course, sec: p.sec, others};
  }).filter(x => x.others.length);
  const altHarita = new Map(alts.map(a => [a.course, a.others]));
  const savas = keplerYedekZinciri(list, altHarita);
  const tamamSay = list.filter(p => kayitKontrolAl(p.sec.crn)).length;
  openDialog(`
    <div class="eyebrow">Kayıt günü</div>
    <div class="basliksatir">
      <h2>CRN listesi ve kayıt takibi</h2>
      ${bilgiDugmeHTML("crnBilgi", "Kayıt günü açıklaması")}
      <span class="chip" id="kgIlerleme">${tamamSay} / ${list.length} kayıtlı</span>
    </div>
    ${bilgiKutuHTML("crnBilgi", `Ders kaydı ${disLink("kepler")} üzerinden, “Ders Kayıt İşlemleri” ekranına CRN girilerek yapılır. Araç, ders kaydını sizin adınıza yapmaz; bu liste kayıt ekranına elle girilmek üzere hazırlanmıştır. Kayıttan hemen önce güncel kontenjan ${disLink("obsProgram")} sayfasından kontrol edilebilir.`)}
    ${kayitTakvimiHTML()}
    ${kayitKontrol()}
    <div class="kgsavas" id="kgSavasKutu">
      <div class="kgsavasust">
        <b>Kepler kayıt sabahı hızlı sıra</b>
        <span class="meta">Az boş yeri olan ve hızlı dolan CRN'ler öne alınmıştır.</span>
      </div>
      <div class="kgonceliksatir mono">${savas.oncelikSirasi.map(p =>
        `<span class="chip">${esc(p.sec.crn)} · ${esc(p.cand.course)}</span>`).join("")}</div>
      <div class="kgsavasdugmeler">
        <button type="button" class="ghost mini" id="kgOncelikKopyala">Öncelik sırasını kopyala</button>
        <button type="button" class="ghost mini" id="kgSekmeliKopyala">Sekmeli kopyala (Kepler kutuları)</button>
        ${savas.degisiklik.length ? `<button type="button" class="ghost mini primary" id="kgPlanBUygula">Plan B CRN zincirini uygula (${savas.degisiklik.length})</button>` : `<button type="button" class="ghost mini" id="kgPlanBKopyala">Plan B CRN kopyala</button>`}
      </div>
    </div>
    <label class="field"><span>Tümü (kopyala)</span>
      <input type="text" id="crnLine" class="mono" readonly value="${esc(line)}">
      <span class="hint" id="crnCopied"></span></label>
    <div class="kgliste" id="kgListe">${list.map(p => {
      const ok = kayitKontrolAl(p.sec.crn);
      const yedekler = (altHarita.get(p.cand.course) || []).filter(o => !o.carpisan.length);
      const havuzlar = savas.havuzYedek.get(p.cand.course) || [];
      const toplamYedek = yedekler.length + havuzlar.length;
      const saat = p.sec.meetings.length
        ? p.sec.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ")
        : saatsizYazi(p.sec, "kisa");
      return `<div class="kgsatir${ok ? " tamam" : ""}" data-kg-crn="${esc(p.sec.crn)}">
        <div class="kgust">
          <label class="kgsol">
            <input type="checkbox" data-kg-onay="${esc(p.sec.crn)}"${ok ? " checked" : ""} aria-label="${esc(p.cand.course)} kayıt oldu">
            <b class="mono">${esc(p.sec.crn)}</b>
            <b class="mono">${esc(p.cand.course)}</b>
            <span class="tag ${p.cand.role === "ANADAL" ? "ANADAL" : "CAP"}">${esc(p.cand.role)}</span>
            <span class="meta mono">${esc(saat)} · <span class="${p.sec.free ? "" : "over"}">${p.sec.free ? p.sec.free + " boş" : "dolu"}</span></span>${subeHizRozet(p.sec)}
          </label>
          <span style="display:flex;gap:var(--sp-1);flex-wrap:wrap">
            <button type="button" class="ghost mini" data-kg-kopyala="${esc(p.sec.crn)}">Kopyala</button>
            ${toplamYedek ? `<button type="button" class="ghost mini" data-kg-yedekac="${esc(p.cand.course)}">Doldu — yedek (${toplamYedek})</button>` : ""}
          </span>
        </div>
        ${toplamYedek ? `<div class="kgyedek" data-kg-yedekkutu="${esc(p.cand.course)}" hidden>${yedekler.slice(0, 4).map(o => `<div class="kgyedeksatir">
          <span><b class="mono">${esc(o.s.crn)}</b> · <span class="mono">${o.s.free ? o.s.free + " boş" : "dolu"}</span> ·
            <span class="meta mono">${o.s.meetings.length ? o.s.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ") : "saati yok"}</span>${
              o.s.instructor ? ` · ${esc(o.s.instructor)}` : ""}</span>
          <button type="button" class="ghost mini" data-kg-gec="${esc(p.cand.course)}" data-crn="${esc(o.s.crn)}">Buna geç ve kopyala</button>
        </div>`).join("")}${havuzlar.map(h => `<div class="kgyedeksatir">
          <span><span class="chip">${esc(h.pool)} yedeği</span> <b class="mono">${esc(h.course)}</b> · <b class="mono">${esc(h.sec.crn)}</b> · <span class="mono">${h.sec.free} boş</span></span>
          <button type="button" class="ghost mini" data-kg-havuzgec="${esc(p.cand.course)}" data-yeni="${esc(h.course)}" data-crn="${esc(h.sec.crn)}">Dersi değiştir ve kopyala</button>
        </div>`).join("")}</div>` : ""}
      </div>`;
    }).join("")}</div>
    ${alts.length ? `<details class="field"${
      list.some(p => !p.sec.free) ? " open" : ""}>
      <summary style="cursor:pointer;font-size:var(--fs-md);color:var(--seal)"
        >Yedek plan — seçilen şubenin dolması durumunda</summary>
      <div class="scroll" style="max-height:240px">
        <table class="trtable"><tbody>${alts.map(a => `<tr>
          <td style="vertical-align:top"><b class="mono">${esc(a.course)}</b>
            <div class="meta mono">mevcut: ${esc(a.sec.crn)}</div></td>
          <td>${a.others.map(o => `<div class="yedek ${
              o.carpisan.length ? "carpisir" : (o.s.free ? "uyar" : "dolu")}">
            <b class="mono">${esc(o.s.crn)}</b>
            <span class="mono">${o.s.free ? o.s.free + " boş" : "dolu"}</span>
            <span class="meta mono">${o.s.meetings.length
              ? o.s.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ")
              : "saati yok"}</span>
            <span class="meta">${o.carpisan.length
              ? "çıkarılır: " + o.carpisan.map(x => esc(x.cand.course)).join(", ")
              : "çakışmıyor"}</span>
          </div>`).join("")}</td></tr>`).join("")}</tbody></table>
      </div></details>` : ""}
    ${(DATA.alternatives || []).length ? `<details class="field"${
      list.some(p => !p.sec.free) ? " open" : ""}>
      <summary style="cursor:pointer;font-size:var(--fs-md);color:var(--seal)"
        >Alternatif programlar (${DATA.alternatives.length})</summary>
      ${DATA.alternatives.map((a, idx) => {
        const o = altOzet(a.picks);
        return `<div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:var(--sp-2)">
            <span><b>${esc(a.name)}</b> · ${o.n} ders · ${o.kredi} kredi${o.dolu.length ? ` · dolu: ${o.dolu.map(esc).join(", ")}` : ""}</span>
            <button type="button" class="ghost mini" data-kg-altyukle="${idx}">Bu plana geç</button>
          </div>
          <input type="text" class="mono" readonly value="${esc(a.picks.map(p => p.crn).join(" "))}"></div>`;
      }).join("")}</details>` : ""}
    ${watchYapilandirmaHTML(list.map(p => p.cand.course))}`);
  const kopyalaMetin = (txt, btn) => {
    const done = () => { if(btn){ const e = btn.textContent; btn.textContent = "✓"; setTimeout(() => { btn.textContent = e; }, 1200); } };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(done).catch(done);
    }else{
      const t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select();
      try{ document.execCommand("copy"); }catch(e){} t.remove(); done();
    }
  };
  const oncBtn = $("#kgOncelikKopyala");
  if(oncBtn) oncBtn.addEventListener("click", () => {
    kopyalaMetin(savas.oncelikSatiri, oncBtn);
    say2("Öncelik sırası CRN listesi kopyalandı");
  });
  const sekBtn = $("#kgSekmeliKopyala");
  if(sekBtn) sekBtn.addEventListener("click", () => {
    kopyalaMetin(savas.sekmeSatiri, sekBtn);
    say2("Sekme ayrımlı CRN listesi kopyalandı");
  });
  const pbKBtn = $("#kgPlanBKopyala");
  if(pbKBtn) pbKBtn.addEventListener("click", () => {
    kopyalaMetin(savas.planB, pbKBtn);
    say2("Plan B CRN listesi kopyalandı");
  });
  const pbUBtn = $("#kgPlanBUygula");
  if(pbUBtn) pbUBtn.addEventListener("click", () => {
    savas.degisiklik.forEach(d => {
      if(d.kind === "sube") choose(d.toCourse, d.crn);
      else{
        sel = sel.filter(x => x.course !== d.fromCourse);
        sel.push({course: d.toCourse, crn: d.crn});
      }
    });
    render();
    kopyalaMetin(savas.planB, pbUBtn);
    say2(`Plan B uygulandı (${savas.degisiklik.length} ders) ve CRN'ler kopyalandı`);
    crnDialog();
  });
  const input = $("#crnLine");
  if(input){
    input.addEventListener("click", () => {
      input.select();
      try{ document.execCommand("copy"); $("#crnCopied").textContent = "kopyalandı ✓"; }
      catch(e){ $("#crnCopied").textContent = "seçildi; Cmd+C (Ctrl+C) ile kopyalayınız"; }
    });
    $("#crnCopied").textContent = "tıklandığında kopyalanır";
  }
  $("#detailBody").querySelectorAll("[data-kg-onay]").forEach(cb => cb.addEventListener("change", () => {
    kayitKontrolAyarla(cb.dataset.kgOnay, cb.checked);
    const sat = cb.closest(".kgsatir");
    if(sat) sat.classList.toggle("tamam", cb.checked);
    const n = list.filter(p => kayitKontrolAl(p.sec.crn)).length;
    const il = $("#kgIlerleme");
    if(il) il.textContent = `${n} / ${list.length} kayıtlı`;
  }));
  $("#detailBody").querySelectorAll("[data-kg-kopyala]").forEach(b => b.addEventListener("click", () => {
    kopyalaMetin(b.dataset.kgKopyala, b);
    say2(`CRN ${b.dataset.kgKopyala} kopyalandı`);
  }));
  $("#detailBody").querySelectorAll("[data-watch-kopyala]").forEach(b => b.addEventListener("click", () => {
    kopyalaMetin(b.dataset.watchKopyala || "", b);
    say2("İzleme yapılandırması kopyalandı");
  }));
  $("#detailBody").querySelectorAll("[data-kg-yedekac]").forEach(b => b.addEventListener("click", () => {
    const kutu = $("#detailBody").querySelector(`[data-kg-yedekkutu="${CSS.escape(b.dataset.kgYedekac)}"]`);
    if(kutu) kutu.hidden = !kutu.hidden;
  }));
  $("#detailBody").querySelectorAll("[data-kg-gec]").forEach(b => b.addEventListener("click", () => {
    choose(b.dataset.kgGec, b.dataset.crn);
    kopyalaMetin(b.dataset.crn);
    say2(`${b.dataset.kgGec} → CRN ${b.dataset.crn} (kopyalandı)`);
    crnDialog();
  }));
  $("#detailBody").querySelectorAll("[data-kg-havuzgec]").forEach(b => b.addEventListener("click", () => {
    sel = sel.filter(x => x.course !== b.dataset.kgHavuzgec);
    sel.push({course: b.dataset.yeni, crn: b.dataset.crn});
    render();
    kopyalaMetin(b.dataset.crn);
    say2(`${b.dataset.kgHavuzgec} → ${b.dataset.yeni} CRN ${b.dataset.crn} (kopyalandı)`);
    crnDialog();
  }));
  $("#detailBody").querySelectorAll("[data-kg-altyukle]").forEach(b => b.addEventListener("click", () => {
    const a = (DATA.alternatives || [])[+b.dataset.kgAltyukle];
    if(!a) return;
    altYukle(a);
    crnDialog();
  }));
}

/* ---------- veriyi tazele ---------- */
function wireRefresh(){
  const btn = $("#refreshBtn");
  if(!btn) return;
  /* ★ Tarayıcıda (statik site) tarama yapılamaz: `httpx`/`selectolax` yok,
     üstelik OBS'ye tarayıcıdan istek atmak CORS'a takılır. Çalışmayacak bir
     düğme göstermek, kullanıcıya var olmayan bir yol önermek olurdu. */
  if(LIVE && DATA.canRefresh === false){
    btn.hidden = true;
    const not = $("#changeWhen");
    if(not) not.textContent = "Katalog siteyle birlikte yayımlanır ve "
      + "dönem başında güncellenir.";
    return;
  }
  if(!LIVE) return;
  btn.onclick = () => tazele(btn);
}

/* ★ Tazeleme İKİ yerden başlatılabiliyor: "Ne değişti" bölümündeki düğme ve
   veri-yaşı satırındaki küçük düğme. İlerlemeyi TIKLANAN düğme gösteriyor —
   eskiden metin hep gizli bölümdeki düğmeye yazılıyordu ve oradan
   başlatılmayan tazeleme 1–2 dakika boyunca hiçbir iz bırakmıyordu. */
async function tazele(btn){
  if(!btn || btn.disabled) return;
  const geri = dugmeMesgul(btn, "Tazeleniyor… (1–2 dk)");    /* dönen halka */
  await bekleBoyansin();          // ★ halka boyansın, sonra bloklayan tarama
  try{
    const next = await api("/api/refresh", {});
    applyState(next);
    const n = (next.changes && next.changes.count) || 0;
    /* Sonuç, "Ne değişti" bölümü artık görünür olduğu için oraya yazılıyor;
       görünmüyorsa (karşılaştırma çıkmadıysa) düğmenin yanında duruyor. */
    const not = $("#changeWhen");
    const ek = next.obsError
      ? `⚠ OBS'ye ulaşılamadı, eski plan verisi korundu (${next.obsError})`
      : (n ? `${n} değişiklik bulundu` : "değişiklik bulunmadı");
    if(not && !$("#changeSection").hidden) not.textContent += "  ·  " + ek;
    else say2(ek);
  }catch(err){
    const g = $("#changeBody");
    if(g && !$("#changeSection").hidden)
      g.innerHTML = `<div class="note">Tazeleme başarısız: ${esc(err.message)}</div>`;
    else say2("Tazeleme başarısız: " + err.message);
    geri();
  }
}

/* ★ Katalogda ilan edilmiş kredi tabanı (Faz 37).
   Kaynak sütuna "Sınıf Kısıtı" diyor ama değerleri kredi (95,00 / 60,00 /
   30,00 / Yok). Yorum bizim olduğu için hem KAYNAĞI hem doğrulanma durumunu
   yazıyoruz ve kapatılabilir olduğunu söylüyoruz — kesinmiş gibi sunmuyoruz. */
function catalogCreditHtml(info){
  const c = info && info.catalog;
  if(!c || !c.enabled) return "";
  /* ⚠️ Transkript yokken "engel yok" DEMİYORUZ — bakamadığımızı yazıyoruz. */
  if(c.noTranscript)
    return `<div class="modenote" style="margin-top:6px">Katalogda bazı dersler
      için ayrıca <b>kredi koşulu</b> ilan edilmiştir (95 / 60 / 30 kredi).
      Hangi koşulların sağlandığı, transkript girildikten sonra görüntülenir.</div>`;
  if(!c.blocked || !c.blocked.length) return "";
  const GOSTER = 12;
  const rows = c.blocked.slice(0, GOSTER).map(b =>
    `<li><span class="mono">${esc(b.course)}</span> ${esc(b.name)} —
       en az <b class="mono">${b.min}</b> kredi,
       <b class="mono">${b.missing}</b> kredi eksik</li>`).join("");
  const fazla = c.blocked.length - GOSTER;
  return `<div class="note" style="margin-top:6px">
    Katalogda bu <b>${c.blocked.length}</b> ders için ayrıca kredi koşulu ilan edilmiştir;
    koşul şu anda <b>sağlanmadığından</b> bu dersler önerilere dahil edilmemiştir:
    <ul style="margin:6px 0 0 20px;padding:0">${rows}${
      fazla > 0 ? `<li>… ve ${fazla} ders daha</li>` : ""}</ul>
    <div style="margin-top:6px;color:var(--ink-3)">
      Kaynak: ${esc(c.source)}${c.verified ? ""
        : " · ⚠ bu alanın kaynaktaki adı “Sınıf Kısıtı”dır; kredi tabanı olarak"
          + " yorumlanmaktadır. Devre dışı bırakmak için"
          + " <span class=\"mono\">kurallar.toml → [katalog_kredi_kosulu] kullan = false</span>."}
    </div></div>`;
}

/* ---------- kredi eşiği ---------- */
let STAJ_KAYIT = null;
function stajKayitOku(){
  if(STAJ_KAYIT) return STAJ_KAYIT;
  const varsHedef = (DATA.credits && DATA.credits.milestones && DATA.credits.milestones.defaultDays) || 45;
  let o = {hedef: varsHedef, tamam: 0};
  try{
    const raw = localStorage_get("stajKayit");
    if(raw){
      const p = JSON.parse(raw);
      if(p && typeof p === "object"){
        const h = Number(p.hedef); const t = Number(p.tamam);
        o = {
          hedef: isFinite(h) && h >= 0 ? Math.min(180, Math.round(h)) : varsHedef,
          tamam: isFinite(t) && t >= 0 ? Math.min(180, Math.round(t)) : 0,
        };
      }
    }
  }catch(e){}
  STAJ_KAYIT = o;
  return o;
}
function stajKayitYaz(hedef, tamam){
  const h = Math.max(0, Math.min(180, Math.round(Number(hedef) || 0)));
  const t = Math.max(0, Math.min(180, Math.round(Number(tamam) || 0)));
  STAJ_KAYIT = {hedef: h, tamam: t};
  localStorage_set("stajKayit", JSON.stringify(STAJ_KAYIT));
}
function stajKalanGun(){
  if(!(DATA.credits && DATA.credits.milestones)) return 0;
  const s = stajKayitOku();
  return Math.max(0, s.hedef - s.tamam);
}
function ingilizceDersMiJS(code){
  return /\b\d{3,4}E[A-Z]*$/.test(String(code || "").trim().toUpperCase());
}
function ingilizceSeciliKredi(){
  return Math.round(picks()
    .filter(p => p.cand.role === "ANADAL" && ingilizceDersMiJS(p.cand.course))
    .reduce((a, p) => a + Number(p.cand.credits || 0), 0) * 10) / 10;
}
function ingilizceKrediEsikHTML(info){
  const er = info && info.englishRatio;
  if(!er || !er.totalCredits) return "";
  const planEn = ingilizceSeciliKredi();
  const yeniEn = Math.round((Number(er.englishDone || 0) + planEn) * 10) / 10;
  const yeniOran = Math.round(1000 * yeniEn / er.totalCredits) / 10;
  const hedef = Number(er.targetCredits || er.totalCredits);
  const eksikSimdi = Math.max(0, Math.round((hedef - yeniEn) * 10) / 10);
  const barYuzde = er.mode === "yuzde30"
    ? Math.min(100, Math.round(1000 * yeniEn / hedef) / 10)
    : Math.min(100, Math.round(10 * yeniOran) / 10);
  const ok = er.mode === "yuzde30" ? yeniEn + 1e-9 >= hedef : er.ok;
  return `<div class="gauge ingkutu" id="ingKrediKutu">
    <div class="gaugebar" style="max-width:230px">
      <div class="track"><i class="${ok ? "ok" : ""}" style="width:${Math.max(2, barYuzde)}%"></i></div>
      <div class="gaugelabel"><b class="mono">%${yeniOran}</b>${er.mode === "yuzde30" ? " / %30" : " / %100"}
        ${ok ? "· <b>şart sağlandı</b>"
             : `· <b class="mono">${eksikSimdi}</b> kredi gerekir`}</div>
    </div>
    <div class="ingdetay">
      <b>${er.mode === "yuzde30" ? "%30 İngilizce kredi denetimi" : "%100 İngilizce program takibi"}</b> —
      Geçilen İngilizce dersler <span class="mono">${er.englishDone}</span> kr${
        planEn ? ` (+ bu dönem <span class="mono">${planEn}</span> kr = <b class="mono">${yeniEn}</b> kr)` : ""} /
      toplam plan <span class="mono">${er.totalCredits}</span> kredi.
      ${er.mode === "yuzde30" && er.electiveEnglishNeeded > 0
        ? `<div class="meta" style="margin-top:var(--sp-1)">Zorunlu İngilizce dersler dışında seçmeli havuzlardan en az <b class="mono">${er.electiveEnglishNeeded}</b> kredi İngilizce ders seçilmelidir.</div>`
        : ""}
      ${er.source ? `<div class="meta" style="margin-top:var(--sp-1)">${esc(er.source)}</div>` : ""}
    </div>
  </div>`;
}
function stajBitirmeHTML(info){
  const ms = info && info.milestones;
  if(!ms) return "";
  const st = stajKayitOku();
  const kalan = Math.max(0, st.hedef - st.tamam);
  const bitPct = ms.bitirmeMinCredits ? Math.min(100, Math.round(1000 * (info.earned || 0) / ms.bitirmeMinCredits) / 10) : 100;
  const stajPct = st.hedef > 0 ? Math.min(100, Math.round(1000 * st.tamam / st.hedef) / 10) : 100;
  return `<div class="stajkutu" id="stajBitirmeKutu">
    <div class="gauge stajalt">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${ms.bitirmeReady ? "ok" : ""}" style="width:${Math.max(2, bitPct)}%"></i></div>
        <div class="gaugelabel"><b class="mono">${info.earned || 0}</b> / ${ms.bitirmeMinCredits} kredi
          ${ms.bitirmeReady ? "· <b>Bitirme açık</b>"
                            : `· <b class="mono">${ms.bitirmeMissing}</b> kredi eksik`}</div>
      </div>
      <div class="ingdetay">
        <b>Bitirme çalışması (4901 / 4902) kapısı</b> —
        ${ms.bitirmeCourses && ms.bitirmeCourses.length
          ? `Plan dersleri: <span class="mono">${ms.bitirmeCourses.map(esc).join(", ")}</span>.`
          : "Anadal planında bitirme çalışması kredi eşiği takip edilmektedir."}
      </div>
    </div>
    <div class="gauge stajalt">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${kalan === 0 ? "ok" : ""}" style="width:${Math.max(2, stajPct)}%"></i></div>
        <div class="gaugelabel" id="stajOzetLbl"><b class="mono">${st.tamam}</b> / ${st.hedef} iş günü
          ${kalan === 0 ? "· <b>tamamlandı</b>"
                        : `· <b class="mono">${kalan}</b> gün kaldı`}</div>
      </div>
      <div class="ingdetay">
        <b>Zorunlu staj takibi</b>
        <span class="chip">${ms.internshipEligibleNow ? "staj kredisi (≥" + ms.internshipMinCredits + " kr) sağlanıyor" : ms.internshipMinCredits + " kredi önerilir"}</span>
        <div class="stajgirdiler">
          <label>Hedef iş günü <input type="number" id="stajHedefGun" class="mono" min="0" max="180" value="${st.hedef}"></label>
          <label>Tamamlanan iş günü <input type="number" id="stajTamamGun" class="mono" min="0" max="180" value="${st.tamam}"></label>
        </div>
        <div class="meta">${esc(ms.note)}</div>
      </div>
    </div>
  </div>`;
}
function ingilizcePanelSatirHTML(p){
  const er = p && p.englishRatio;
  if(!er || !er.totalCredits) return "";
  const planEn = p.role === "ANADAL" ? ingilizceSeciliKredi() : 0;
  const yeni = Math.round((Number(er.englishDone || 0) + planEn) * 10) / 10;
  const yeniOran = Math.round(1000 * yeni / er.totalCredits) / 10;
  const durum = er.mode === "yuzde30"
    ? (yeni + 1e-9 >= (er.targetCredits || 0) ? "≥%30 sağlandı"
      : `%30 için +${Math.round(((er.targetCredits || 0) - yeni) * 10) / 10} kr`)
    : `${er.englishDone} / ${er.totalCredits} kr`;
  return `<div class="ingpanelnot"><span>İngilizce kredi</span> <b class="mono">%${er.currentRatio}</b>${
    planEn ? ` <span class="arrow">→</span> <b class="mono gain">%${yeniOran}</b>` : ""} <span class="meta">· ${esc(durum)}</span></div>`;
}

function renderCredits(){
  const info = DATA.credits;
  const hasGpa = (DATA.gpa && DATA.gpa.counted) || (DATA.load && DATA.load.max);
  const extra = info && (info.englishRatio || info.milestones);
  if((!info || !info.rules || !info.rules.length) && !extra){
    $("#creditBody").innerHTML = "";
    $("#creditSection").hidden = !hasGpa; return;
  }
  $("#creditSection").hidden = false;
  $("#creditBody").innerHTML = (info.rules || []).map(r => {
    const pct = Math.min(100, Math.round(1000 * info.earned / r.min) / 10);
    return `<div class="gauge" style="margin-bottom:12px">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${r.ok ? "ok" : ""}" style="width:${Math.max(2,pct)}%"></i></div>
        <div class="gaugelabel"><b class="mono">${info.earned}</b> / ${r.min} kredi
          ${r.ok ? "· <b>şart sağlandı</b>"
                 : `· <b class="mono">${r.missing}</b> kredi eksik`}</div>
      </div>
      <div style="flex:2;min-width:240px;font-size:var(--fs-md);color:var(--ink-2)">
        <b>${esc(r.name)}</b> — ${esc(r.note)}
        ${r.holding && r.holding.length ? `<div style="margin-top:6px;color:var(--ink-3)">
          Bu koşula bağlı dersler: <span class="mono">${r.holding.map(esc).join(", ")}</span>
          (önerilere dahil edilmemiştir).</div>` : ""}
      </div>
    </div>`;
  }).join("") + (info.unknown && info.unknown.length
    ? `<div class="note" style="margin-top:6px">Kredisi katalogda bulunamayan
       <b>${info.unknown.length}</b> başarılı ders bulunmaktadır
       (<span class="mono">${info.unknown.slice(0,6).map(esc).join(", ")}</span>).
       Bu dersler <b>0 kredi</b> olarak sayıldığından eşiğe uzaklık olduğundan fazla görünebilir.</div>` : "")
    /* ★ Faz 37 — katalogda ders ders ilan edilmiş taban. Beyan edilmiş
       kuralın dışında kalan dersleri buraya yazmasak, motor onları eler ve
       kullanıcı sebebini hiçbir yerde göremezdi. */
    + catalogCreditHtml(info)
    + ingilizceKrediEsikHTML(info)
    + stajBitirmeHTML(info)
    + `<div class="modenote" style="margin-top:8px">Kural
       <span class="mono">config/kurallar.toml</span> dosyasında tanımlanır; mevzuat
       değiştiğinde yalnızca bu dosyanın güncellenmesi yeterlidir.</div>`;
  const hInp = $("#stajHedefGun");
  const tInp = $("#stajTamamGun");
  if(hInp && tInp){
    const guncelle = () => {
      stajKayitYaz(hInp.value, tInp.value);
      renderCredits();
      if(typeof renderRoadmap === "function") renderRoadmap();
    };
    hInp.addEventListener("change", guncelle);
    tInp.addEventListener("change", guncelle);
  }
}

/* ---------- ilerleme panelleri ---------- */
/* ★ Panel iki kez çiziliyor: bir kez sayfa açılırken (yalnız geçilmişler),
   bir kez de her seçim değişiminde (geçilmiş + bu dönem seçili). İkinci
   katman 'bu dönemi bitirirsen ne olur' sorusunun cevabı — barın taralı
   kısmı, yüzdenin sağındaki ok ve kalan zorunlu sayısındaki düşüş. */
function panelHTML(p, plan){
  /* ★ Faz 123 — yüzde AKTS ağırlıklı; plan AKTS taşımıyorsa yuva sayısı. */
  const aktsli = p.percentBasis === "akts" && p.ectsTotal;
  const pctAfter = aktsli
    ? Math.min(100, Math.round(1000 * (p.ectsDone + (plan.ects || 0)) / p.ectsTotal) / 10)
    : p.slotsTotal
    ? Math.round(1000 * (p.slotsDone + plan.slots) / p.slotsTotal) / 10 : p.percent;
  const kind = {ANADAL:"Anadal", CAP:"Çift anadal", YANDAL:"Yandal",
              PLAN_DISI:"Plan dışı"}[p.role] || p.role;
  const gain = (a) => a ? ` <span class="gain">+${a}</span>` : "";
  /* ★★ Faz 26 — TRANSKRİPT YOKKEN "%0" BİR ÖLÇÜM DEĞİL.
     Siteye ilk giren, bölümünü seçer seçmez "%0 tamamlandı · kalan zorunlu
     44" görüyordu. Bu, hakkında hiçbir şey bilmediğimiz kişiye "hiçbir şey
     yapmamışsın" demek. Kredi tavanında (Faz 24) ve başvuru şartlarında
     zaten düzeltilen hatanın aynısı, en görünür yerde duruyordu. */
  const bilinmiyor = DATA.load && DATA.load.noTranscript;
  return `<article class="card pad panel" data-role="${p.role}">
    <div class="top">
      <div>
        <div class="eyebrow">${kind}</div>
        <h2>${esc(p.program)}</h2>
      </div>
      <div class="pctbox">
        <div class="pct mono${bilinmiyor ? " unknown" : ""}"
          title="${bilinmiyor ? "Başarılan dersler girilmedi" : ""}"
          >${bilinmiyor ? "—" : "%" + p.percent}</div>
        ${bilinmiyor ? "" : `<div class="pctlbl">tamamlandı${aktsli ? " (AKTS)" : ""}</div>`}
      </div>
    </div>
    <div class="name">${esc(p.title)}${p.url
      ? ` <span class="planlink">${disLink("obsPlan", "planı OBS'de görüntüle", p.url)}</span>`
      : p.source === "itu-helper"
        ? ` <span class="planlink">${disLink("ituHelperVeri", "plan kaynağı: İTÜ Helper")}</span>` : ""}</div>
    ${bilinmiyor ? `<div class="proj bilinmiyor">
      <b>İlerleme bilinmemektedir</b>; başarılan dersler girilmemiştir.
      Aşağıdaki sayılar kalan dersleri değil, <b>planın tamamını</b> göstermektedir.
      ${LIVE ? `<button class="ghost" data-setup="plan"
        style="margin-left:8px">Dersleri girin</button>` : ""}</div>` : `
    <div class="meter">
      <i style="width:${Math.max(1, p.percent)}%"></i>
      <i class="plan" style="width:${Math.max(0, pctAfter - p.percent)}%"></i>
    </div>`}
    ${bilinmiyor ? "" : `<div class="proj">${plan.slots
      ? `bu dönem <b class="mono">${plan.slots}</b> slot${aktsli
          ? ` (<span class="mono">${plan.ects}</span> AKTS)` : ""} dolarsa
         <span class="mono">%${p.percent}</span> <span class="arrow">→</span>
         <b class="mono">%${pctAfter}</b>`
      : `<span class="flat">bu dönemki seçimde bu plandan ders bulunmamaktadır</span>`}</div>`}
    <div class="stats">
      <span>${bilinmiyor ? "planda slot" : "slot"}
        <b class="mono">${bilinmiyor ? p.slotsTotal
          : p.slotsDone + "/" + p.slotsTotal}</b>${gain(plan.slots)}</span>
      <span>kredi <b class="mono">${bilinmiyor ? p.creditsTotal
        : p.creditsDone + "/" + p.creditsTotal}</b>${gain(plan.credits)}</span>
      <span>akts <b class="mono">${bilinmiyor ? p.ectsTotal
        : p.ectsDone + "/" + p.ectsTotal}</b>${gain(plan.ects)}</span>
      <span>${bilinmiyor ? "zorunlu ders" : "kalan zorunlu"}
        <b class="mono">${p.openRequired}</b>${
        plan.required ? ` <span class="arrow">→</span>
          <b class="mono gain">${p.openRequired - plan.required}</b>` : ""}</span>
    </div>
    ${bilinmiyor ? "" : ingilizcePanelSatirHTML(p)}
    <div class="cats">${p.byCategory.map(c =>
      `<span class="cat${(bilinmiyor || c.done) ? "" : " zero"}"${
        c.key === "OTHER" ? ` title="Kaynakta bu havuzun kategorisi yazmıyor` +
        ` (bkz. Faz 23) — kategori uydurmuyoruz."` : ""}>${
        /* ★ Faz 37 — 'OTHER' motorun iç etiketi; kullanıcıya bir şey
           anlatmıyordu. Yandal kartında tek görünen chip oydu. */
        esc(c.key === "OTHER" ? "KATEGORİSİZ" : c.key)} ${
        bilinmiyor ? c.total : c.done + "/" + c.total}</span>`
    ).join("")}</div>
    ${bilinmiyor ? "" : donemHTML(p)}
  </article>`;
}

/* ★★ Faz 99 — "İLERLEME DURUMU BİRAZ BOŞ KALDI" (kullanıcı 25.09.2026).
   Kart yüzde ve sayı veriyordu; HANGİ derslerin kaldığını, planın neresinde
   olunduğunu söylemiyordu. Şimdi: dönem şeridi (yalnız dönemleri belli
   planlarda — ÇAP/yandal planında `term_no` yok, uydurmuyoruz) ve kalan
   yuvaların listesi. Ders adına tıklanınca ders penceresi açılıyor; bu
   dönem seçili olan ders işaretli (seçim değişince kart yeniden çiziliyor).

   ⚠️ "Geride kalan" yalnız ANADAL kartında ve dönem biliniyorsa: `DATA.donem`
   anadal dönemi, ÇAP planının dönemleriyle karşılaştırılamaz. */
function donemHTML(p){
  const acik = p.open || [];
  const terms = p.terms || [];
  const donem = p.role === "ANADAL" ? (+DATA.donem || 0) : 0;
  const secili = new Set(picks().map(x => x.cand.course));
  const cip = (o) => {
    const ad = o.name ? `${o.label} — ${o.name}` : o.label;
    if(!o.required)
      return `<span class="kders havuz" title="Seçmeli yuva${o.term ? ` · ${o.term}. dönem` : ""}">${esc(o.label)}</span>`;
    const s = secili.has(o.code);
    const ic = `${s ? "✓ " : ""}${esc(o.label)}`;
    const baslik = esc(ad) + (o.term ? ` · ${o.term}. dönem` : "")
      + (s ? " · bu dönemki programda seçili" : "");
    return candOf(o.code)
      ? `<button type="button" class="kders${s ? " secili" : ""}" data-ders="${esc(o.code)}"
           title="${baslik}">${ic}</button>`
      : `<span class="kders" title="${baslik} · bu dönem açılmamış ya da alınamıyor">${ic}</span>`;
  };
  const GOSTER = 10;
  const grup = (baslik, liste, sinif) => liste.length ? `<div class="kalan">
      <div class="kbas${sinif ? " " + sinif : ""}">${baslik}</div>
      <div class="kliste">${liste.slice(0, GOSTER).map(cip).join("")}${
        liste.length > GOSTER ? `<span class="kders havuz">+${liste.length - GOSTER}</span>` : ""}</div>
    </div>` : "";
  const serit = terms.length ? `<div class="dnmbas">Plan dönemleri · çubuk, dönemdeki
      yuvaların tamamlanan kısmını gösterir</div>
    <div class="dnmler" aria-label="Plan dönemleri">${terms.map(t => {
      const pct = t.total ? Math.round(100 * t.done / t.total) : 0;
      const tamam = t.done === t.total;
      const geride = donem && t.term < donem && !tamam;
      const sinif = [tamam ? "tamam" : "", geride ? "geride" : "",
                     t.term === donem ? "simdi" : ""].filter(Boolean).join(" ");
      return `<div class="dnm${sinif ? " " + sinif : ""}" data-term="${t.term}"
        title="${t.term}. dönem · ${t.done}/${t.total} yuva tamamlandı${
          geride ? " · geride kalan yuva var" : ""}${t.term === donem ? " · bulunduğunuz dönem" : ""}">
        <span class="dbar"><i style="height:${pct}%"></i></span>
        <span class="dno">${t.term}</span>
      </div>`;
    }).join("")}</div>` : "";
  if(!acik.length)
    return serit + `<div class="kalan"><div class="kbas">Plandaki bütün yuvalar tamamlanmıştır.</div></div>`;
  if(donem && terms.length){
    const geride = acik.filter(o => o.term < donem);
    const simdi = acik.filter(o => o.term === donem);
    const sonra = acik.filter(o => o.term > donem);
    return serit
      + grup(`Önceki dönemlerden kalan <b class="mono">${geride.length}</b> yuva`, geride, "geride")
      + grup(`${donem}. dönemin (bulunduğunuz dönem) yuvaları`, simdi)
      + (geride.length || simdi.length ? ""
         : grup(`Sıradaki yuvalar`, sonra.filter(o => o.term === sonra[0].term)));
  }
  const zorunlu = acik.filter(o => o.required);
  const havuz = acik.length - zorunlu.length;
  return serit + grup(`Kalan zorunlu dersler (<b class="mono">${zorunlu.length}</b>)${
      havuz ? ` · ayrıca <b class="mono">${havuz}</b> seçmeli yuva` : ""}`,
    zorunlu.length ? zorunlu : acik);
}

/** Bu dönemki seçimin bir plana katkısı. Slot bazlı sayıyoruz: aynı havuza
    iki ders koyulamadığı için slot sayısı = ilerleyen slot sayısı. */
function planned(planId){
  const seen = new Set();
  let slots = 0, credits = 0, ects = 0, required = 0;
  const ps = picks();
  // Faz 81 — iki seçmeli iki AYRI yuvayı doldurabiliyor (eşleştirme).
  const atama = yuvaAta(ps.map(p => p.cand)) || ps.map(p => p.cand.slotId);
  for(const [i, p] of ps.entries()){
    const yuva = atama[i] || p.cand.slotId;
    if(p.cand.planId !== planId || seen.has(yuva)) continue;
    seen.add(yuva);
    slots++; credits += p.cand.credits; ects += p.cand.ects;
    if(p.cand.required) required++;
  }
  return {slots, credits: +credits.toFixed(1), ects: +ects.toFixed(1), required};
}

function renderPanels(){
  $("#panels").innerHTML =
    DATA.panels.map(p => panelHTML(p, planned(p.planId))).join("");
  /* "İlerleme bilinmiyor" uyarısındaki düğme kurulum çubuğuyla AYNI işi
     yapıyor — tek yerden bağlanıyor ki iki davranış ayrışmasın. */
  $("#panels").querySelectorAll("[data-setup]").forEach(b =>
    b.addEventListener("click", () => ({program: programDialog, donem: termDialog,
                                        plan: checklistDialog,
                                        dersler: courseDialogSetup})[b.dataset.setup]()));
  $("#panels").querySelectorAll("[data-ders]").forEach(b =>
    b.addEventListener("click", () => addDialog(b.dataset.ders)));   /* seçiliyse şube, değilse ekleme */
}

/* ================= DÜZENLENEBİLİR PROGRAM =================
   Izgara salt okunur değil: seçim burada tutuluyor, kullanıcı ders ve şube
   değiştirebiliyor. Kurallar motorla AYNI — çakışma yok, bir havuz slotu tek
   ders. Kredi tavanı aşılırsa engellenmiyor, uyarılıyor (istisnalar olabiliyor). */
/* ★ Kip: 'tüm adaylar' ya da 'N. dönem + alttan'. Her kipin KENDİ aday havuzu
   ve kendi programları var — kip değişince aday listesi de değişiyor, yoksa
   ızgarada olmayan bir dersi tabloda görürdün. */
const MODES = (DATA.modes && DATA.modes.length) ? DATA.modes
  : [{key:"all", label:"__AD_KISA__", note:"",
      candidates: DATA.candidates, schedules: DATA.schedules}];
let mode = 0;
let CAND = {};
const T0 = 8*60, T1 = 21*60, STEP = 30, ROWS = (T1-T0)/STEP;
/* Izgara tüm günü mü gösteriyor (Faz 39). Oturumluk, kalıcı tercih değil. */
let GRID_TUM = false;
/* ★ Faz 172 — Izgara yoğunluğu: "rahat" (varsayılan) veya "siki" (kompakt). */
let GRID_YOGUNLUK = localStorage_get("izgaraYogunluk") === "siki" ? "siki" : "rahat";
let active = 0;
let sel = [];                                   // [{course, crn}]

const M = () => MODES[mode];

/* ★ TÜM aday havuzu — hangi kipte olursak olalım DEĞİŞMEYEN tam liste.
   `DATA.candidates` sunucuda her zaman tam `cands`'tan üretiliyor ('all'
   kipiyle aynı). "x.dönem + alttan" kipi bunun bir ALT KÜMESİ.

   Neden ayrı: boş saate tıklayınca o saatte alınabilecek HER dersi
   göstermek istiyoruz (kullanıcı isteği 27.08.2026) — kip süzgeci yalnız
   ÖNERİYİ daraltıyor, elle ekleme hakkını değil. */
const TUM_CAND = () => Object.fromEntries((DATA.candidates || []).map(c => [c.course, c]));
/* Aktif kipte yoksa tam havuza düş: elle eklenen üst-dönem dersi de
   `choose`/`picks`'te çözülebilsin, yoksa tıklama SESSİZCE hiçbir şey
   yapmazdı. */
const candOf = (course) => CAND[course] || TUM_CAND()[course];

function useMode(i, secenek){
  mode = i;
  /* ⚠️ Kip değişince geri yığını TEMİZLENİYOR: her kipin KENDİ aday havuzu
     var, öbür kipin seçimini geri yüklemek ızgarada olmayan bir dersi
     göstermeye çalışırdı. */
  GERI.length = 0;
  CAND = Object.fromEntries(M().candidates.map(c => [c.course, c]));
  active = 0;
  renderModes();
  resetTo(0);
  // Kaydedilmiş program varsa onu göster — kullanıcı kipe TIKLAYINCA ya da
  // ilk açılışta; bir ayar değişikliğinden sonra değil (Faz 53).
  if(i === 0 && !(secenek && secenek.kayitli === false)) startFromSaved();
}
function renderModes(){
  $("#modes").innerHTML = MODES.length < 2 ? "" : MODES.map((m,i) =>
    `<button class="modebtn" aria-pressed="${i===mode}" data-i="${i}">${esc(m.label)}</button>`
  ).join("");
  $("#modes").querySelectorAll(".modebtn").forEach(b =>
    b.addEventListener("click", () => useMode(+b.dataset.i)));
  $("#modeNote").textContent = M().note || "";
}

const sectionOf = (course, crn) => (candOf(course)?.sections || []).find(s => s.crn === crn);
const loadOf = (c) => DATA.unit === "kredi" ? c.credits : c.ects;
const overlap = (a,b) => a.day === b.day && a.start < b.end && b.start < a.end;
const clash = (x,y) => x.meetings.some(m => y.meetings.some(n => overlap(m,n)));

function picks(){
  return sel.map(x => ({cand: candOf(x.course), sec: sectionOf(x.course, x.crn)}))
            .filter(p => p.cand && p.sec);
}
/* ---------- açılmamış ders uyarısı (Faz 25/C3) ----------
   ★ "Bu dönem açılmamış" bilgisi darboğaz bölümünde vardı ama sayfanın
   AŞAĞISINDA. Oysa planındaki bir ders bu dönem hiç açılmadıysa bu, kayıt
   gününden ÖNCE bilinmesi gereken bir şey: mezuniyet planını değiştirir,
   yaz okulu ya da bir sonraki döneme kaydırma gerektirir.

   ⚠️ Dönem başında ilanlar KADEMELİ yayınlanıyor. "Hiç açılmayacak" demek
   yok; "şu ana kadar ilan edilmemiş" diyoruz ve tazeleme tarihini yazıyoruz. */
function renderArzUyarisi(){
  const kutu = $("#arzUyari");
  if(!kutu) return;
  const arz = (DATA.blockers || []).filter(
    b => b.reason === "ACILMAMIS" || b.reason === "PROGRAMA_KAPALI" || b.reason === "EK_SINAV");
  if(!arz.length){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  kutu.hidden = false;
  const acilmamis = arz.filter(b => b.reason === "ACILMAMIS");
  const kapali = arz.filter(b => b.reason === "PROGRAMA_KAPALI");
  const sinav = arz.filter(b => b.reason === "EK_SINAV");
  const satir = (liste, ad) => liste.length
    ? `<div style="margin-top:4px"><b>${liste.length}</b> ders ${ad}:
       <span class="mono">${liste.slice(0, 6).map(b => esc(b.course)).join(", ")}${
         liste.length > 6 ? ` +${liste.length - 6}` : ""}</span></div>` : "";
  /* ★★ FAZ 46 — KATLANDI, GİZLENMEDİ.
     Ölçüm (17.09.2026): bu kutu 115px ve 47 kelimeydi ve haftalık ızgaranın
     ÖNÜNDE duruyordu; sayfada aynı anda açık 60 ikincil metin parçasının
     en büyüğüydü. Artık özeti tek satır — ama SAYIYLA, çünkü bu repoda
     "genel uyarı" yasak: kaç ders olduğu kapalıyken de yazıyor. Ayrıntı
     tek tıkla, aynı yerde.
     ⚠️ `open` YOK: kutu kapalı açılıyor. İlk açılışta açık olsaydı
     katlamanın bir anlamı kalmazdı.
     ⚠️ Başlık TEK `<span>` içinde: `<summary>` esnek kutu ve iki ayrı metin
     düğümü arasındaki boşluk yutuluyor ("11 dersbu dönem" çıkıyordu).
     ⚠️⚠️ Şablon dizgesinin İÇİNDE ters tırnak kullanma — JS dizgeyi orada
     kapatıyor ve sayfa komple ölüyor (bu satır o hatadan kaldı). */
  kutu.innerHTML = `
    <details class="arzdetay">
      <summary><span><b>${arz.length} ders</b> bu dönem alınamıyor</span></summary>
      <div class="arzgovde">
        ${satir(acilmamis, "henüz ilan edilmemiştir")}
        ${satir(kapali, "şubeleri başka programlara ayrılmıştır")}
        ${satir(sinav, "için yalnızca ek sınav açılmıştır (ders saati yoktur)")}
        <div style="margin-top:6px" class="meta">Veri
          <span class="mono">${esc(veriTarihi())}</span> itibarıyladır;
          dönem başında ilanlar kademeli olarak yayımlanır.
          <a href="#blockSection" id="arzDetay">Ayrıntılar için Darboğaz bölümü</a>.</div>
      </div>
    </details>`;
}

/* ★★ FAZ 41 — "KAÇINCI DÖNEMDESİN" BİLİNMİYORSA, PROGRAM BUNU SÖYLER.

   Ölçüm (16.09.2026, yeni kullanıcı yürüyüşü): yalnız bölümünü seçen bir
   öğrenciye kurulan 14 derslik programda plan dönemleri şöyleydi —
   1. dönemden 4, 2.'den 1, 3.'ten 1, 4.'ten 1, 5.'ten 2, 7.'den 3, 8.'den 2.
   Yani birinci sınıf öğrencisi FIZ 101E ile GEO 401E'yi (Physical Geodesy)
   yan yana görüyordu ve ekranda bunu açıklayan tek satır yoktu.

   ⚠️ Motor UYDURMUYOR: dönem bilinmediği için plandaki her açık ders aday.
   Yanlış olan hesap değil, SUNUM — "senin haftalık programın" diye
   gösterilen şey aslında "hiçbir şey bilmezsem en çok bunları alabilirsin".

   ⚠️ Dönemi TAHMİN ETMİYORUZ. Transkript varsa `infer_term` zaten tahmin
   ediyor; hiçbir şey yokken bir sayı uydurmak, projenin kaçındığı şeyin ta
   kendisi olurdu. Bunun yerine: ölçülen dağılımı YAZ, düzeltmeyi bir tık
   uzağa koy. */
function renderDonemUyarisi(){
  const kutu = $("#donemUyari");
  if(!kutu) return;
  const ps = picks();
  /* Dönem biliniyorsa (ayardan ya da transkriptten tahminle) susuyoruz. */
  if(DATA.donem || !ps.length){ kutu.hidden = true; kutu.innerHTML = ""; return; }

  const say = {};
  let dönemsiz = 0;
  ps.forEach(p => {
    const t = p.cand.termNo;
    if(t === null || t === undefined) dönemsiz++;
    else say[t] = (say[t] || 0) + 1;
  });
  const dönemler = Object.keys(say).map(Number).sort((a, b) => a - b);
  if(!dönemler.length && !dönemsiz){ kutu.hidden = true; return; }

  kutu.hidden = false;
  const dökum = dönemler.map(t => `<b>${t}.</b> dönemden ${say[t]}`).join(" · ")
    + (dönemsiz ? ` · dönem bilgisi olmayan ${dönemsiz}` : "");
  kutu.innerHTML = `
    <b>Yarıyıl bilgisi girilmemiştir.</b>
    <div style="margin-top:4px">Bu nedenle aşağıdaki program, planın
      <b>${dönemler.length}</b> farklı döneminden ders içermektedir:
      ${dökum}. Liste alınabilecek derslerin tamamını gösterir;
      <b>bu dönem için önerilen ders listesi değildir</b>.</div>
    <div class="dlgactions" style="border:0;padding:0;margin-top:8px;
      justify-content:flex-start">
      <button class="ghost primary" id="donemUyariAc">Yarıyılınızı seçin</button>
      <span class="meta">Seçimden sonra “N. dönem + alttan” kipi açılır ve
        öneri bu yarıyıla göre oluşturulur.</span>
    </div>`;
  const d = $("#donemUyariAc");
  if(d) d.addEventListener("click", () => termDialog());
}

/* ---------- yazdırma için CRN listesi (Faz 27) ----------
   Ekranda gizli, kâğıtta ızgaranın altında. Kayıt masasında bakılan şey bu:
   hangi CRN, hangi ders, hangi saat. */
function renderPrintCrn(){
  const el = $("#printCrn");
  if(!el) return;
  const ps = picks().slice().sort((a, b) =>
    a.cand.course.localeCompare(b.cand.course));
  if(!ps.length){ el.innerHTML = ""; return; }
  el.innerHTML = `
    <h3 style="margin:8mm 0 3mm;font-size:12pt">Kayıt listesi — ${
      ps.length} ders · ${totals().credits} kredi</h3>
    <table><thead><tr><th>CRN</th><th>Ders</th><th>Ad</th>
      <th>Gün / saat · yer</th><th>Kredi</th></tr></thead>
      <tbody>${ps.map(p => `<tr>
        <td class="mono">${esc(p.sec.crn)}</td>
        <td class="mono">${esc(p.cand.course)}</td>
        <td>${esc((p.cand.name || "").slice(0, 40))}</td>
        <td>${p.sec.meetings.length
          ? p.sec.meetings.map(m =>
              `${DAYS[m.day-1]} ${hhmm(m.start)}–${hhmm(m.end)} · ${
                p.sec.online ? "çevrimiçi" : esc(yerYazi(m))}`).join("<br>")
          : saatsizYazi(p.sec)}</td>
        <td class="mono">${p.cand.credits}</td>
      </tr>`).join("")}</tbody></table>
    <div style="margin-top:3mm;font-size:9pt">
      ${esc(veriYasiMetni())} · Bu liste bilgilendirme amaçlıdır;
      ders kaydı Kepler (kepler-beta.itu.edu.tr) üzerinden yapılır.</div>`;
}

/* ---------- tercihin bu programa etkisi (Faz 27) ----------
   ⚠️ Tercih tanımlıysa AMA bu program ona uymuyorsa da yazıyor. Sessiz
   kalmak, "istemiyorum dedim, yine koydu" hissini açıklamasız bırakırdı;
   sebebini söylemek, aracı hatalı sanmayı önlüyor. */
function tercihNotu(){
  const s = M().schedules[active];
  if(!s || !tercihSayisi()) return "";
  const d = s.prefDelta || 0;
  const sebep = (s.prefReasons || []).join(" · ");
  if(!d && !sebep)
    return `<span class="tercihnot ok">tercihlere uygun</span>`;
  return `<span class="tercihnot ${d < 0 ? "uymaz" : "ok"}"
    title="Tercihler eleme için değil sıralama için kullanılır; uymayan program da gösterilir.">
    tercih ${d > 0 ? "+" : ""}${d}${sebep ? " · " + esc(sebep) : ""}</span>`
    + tercihCaresi(s);
}

/* ★ Faz 37 (fikirler §3.5) — "karşılayamadım" demek yetmiyor: NE BIRAKMALI.
   Tek adımlık, geri alınabilir öneri. Kredi kaybını da yazıyoruz: boş gün
   uğruna sessizce bir zorunlu ders düşmesin. */
function tercihCaresi(s){
  const r = (s && s.prefRelief) || [];
  if(!r.length) return "";
  /* ⚠️ Ek almadan yazıyoruz: "BHB 201E'yi" ile "MAT 103'ü" farklı ekler
     istiyor ve ek doğru seçilemiyor (kod okunuşuna bağlı). Edilgen biçim
     her kodda doğru: "… çıkarılırsa". */
  const ilk = r.slice(0, 2).map(x =>
    `<b class="mono">${esc(x.course)}</b> çıkarılırsa ${esc(x.gains[0])}` +
    ` <span style="color:var(--ink-3)">(−${x.credits} kredi${
      x.required ? ", ZORUNLU ders" : ""})</span>`).join(" · ");
  return `<span class="tercihnot" style="background:transparent;
    color:var(--ink-2)">↳ ${ilk}</span>`;
}

function totals(){
  const ps = picks();
  const sum = (f) => +ps.reduce((a,p) => a + f(p.cand), 0).toFixed(1);
  return {n: ps.length, credits: sum(c=>c.credits), ects: sum(c=>c.ects),
          score: sum(c=>c.score), load: sum(loadOf)};
}
function conflictsWith(section, exceptCourse){
  return picks().filter(p => p.cand.course !== exceptCourse && clash(section, p.sec));
}
/* ★★ FAZ 57 — HAFTANIN ŞEKLİ ÖZETTE. Karşılaştırma ekranı (Faz 27) iki
   önerinin şeklini yan yana koyuyordu ama ELLE düzenlenen programın şekli
   hiçbir yerde yazmıyordu: bir şube değiştirince "kampüse kaç gün
   gidiyorum, en uzun boşluğum ne" sorusu ızgarayı saymakla cevaplanıyordu.
   Kampüs günü = YÜZ YÜZE buluşması olan gün; çevrimiçi şube gün eklemiyor.
   Ara: aynı gün iki ders arasındaki boşluk (en uzunu, günüyle). */
function haftaSekli(){
  const gun = {};
  picks().forEach(p => {
    if(p.sec.online) return;
    p.sec.meetings.forEach(m => (gun[m.day] = gun[m.day] || []).push([m.start, m.end]));
  });
  const gunler = Object.keys(gun).map(Number).sort((a, b) => a - b);
  if(!gunler.length) return "";
  let ilk = Infinity, son = -Infinity, ara = 0, araGun = 0;
  gunler.forEach(d => {
    const s = gun[d].sort((a, b) => a[0] - b[0]);
    ilk = Math.min(ilk, s[0][0]);
    let bitis = s[0][1];
    for(let i = 1; i < s.length; i++){
      if(s[i][0] - bitis > ara){ ara = s[i][0] - bitis; araGun = d; }
      bitis = Math.max(bitis, s[i][1]);
    }
    son = Math.max(son, bitis);
  });
  /* İTÜ saatleri :29'da bitip :30'da başlıyor; ham fark "2 sa 1 dk" yazıyordu.
     5 dakikaya yuvarlanıyor. */
  const saat = dk => { dk = Math.round(dk / 5) * 5;
    return dk % 60 ? (dk >= 60 ? `${Math.floor(dk / 60)} sa ` : "") + `${dk % 60} dk`
                   : `${dk / 60} sa`; };
  const binaGecis = binaGecisAnalizi(picks());
  const binaHTML = binaGecis.length ? `<div class="ozetsekil" style="margin-top:var(--sp-1);display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap">
    <span class="yerdurum az">${binaGecis.length} sıkışık bina geçişi</span>
    ${bilgiDugmeHTML("binaGecisBilgi", "Bina geçiş süreleri")}
  </div>${bilgiKutuHTML("binaGecisBilgi", binaGecis.map(g =>
    `<p><b class="mono">${DAYS[g.day - 1]} ${hhmm(g.bitis)}→${hhmm(g.baslangic)}</b> · ${esc(g.nereden)} → ${esc(g.nereye)} (ara ${g.ara} dk, tahmini yürüme ~${g.yurumeDk} dk · ${esc(g.onceDers)} → ${esc(g.sonraDers)})</p>`).join(""))}` : "";
  const kampusGecis = typeof kampusGecisAnalizi === "function" ? kampusGecisAnalizi(picks()) : [];
  const kampusHTML = kampusGecis.length ? `<div class="ozetsekil" style="margin-top:var(--sp-1);display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap">
    <span class="yerdurum az">${kampusGecis.length} sıkışık kampüs geçişi</span>
    ${bilgiDugmeHTML("kampusGecisBilgi", "Yerleşke ulaşım süreleri")}
  </div>${bilgiKutuHTML("kampusGecisBilgi", kampusGecis.map(g =>
    `<p><b class="mono">${DAYS[g.day - 1]} ${hhmm(g.bitis)}→${hhmm(g.baslangic)}</b> · ${esc(g.nereden)} → ${esc(g.nereye)} (ara ${g.ara} dk · ${esc(g.yol)} · ${esc(g.onceDers)} → ${esc(g.sonraDers)})</p>`).join(""))}` : "";
  return `<div class="ozetsekil"><span class="aciklamali" title="Yüz yüze dersin
    olduğu günler (çevrimiçi şube sayılmıyor)"><b class="mono">${gunler.length}</b>
    gün kampüste</span> · ${gunler.map(d => DAYS[d - 1]).join(" ")} ·
    <span class="mono">${hhmm(ilk)}–${hhmm(son)}</span>${ara >= 60
      ? ` · en uzun ara <span class="mono">${saat(ara)}</span> (${DAYS[araGun - 1]})` : ""}</div>${binaHTML}${kampusHTML}`;
}

/* ★★ FAZ 57 — DOLU ŞUBEDEN BOŞ ŞUBEYE TEK DOKUNUŞ.
   Özet "dolu" diyordu, sonra kullanıcı dersin penceresini açıp şubeleri tek
   tek okuyup doluluğuna ve saatine bakmak zorundaydı. Vitrinde açılış
   önerisi GEO 331E'yi dolu şubesine (70/70) koyuyor; öbür şubesinde 15 yer
   var ama GEO 385E ile çakışıyor → "uyan boş şube yok". GEO 385E çıkınca
   aynı satır tek dokunuşla geçiriyor.
   Seçilen şube: başka şube, kontenjanı İLAN EDİLMİŞ ve boş yeri olan
   (bilinmeyen kontenjan "boş" sayılmıyor), programındaki derslerle ve meşgul
   saatlerinle çakışmayan; birden çoksa en çok boş yeri olan.
   Geçiş `choose()` ile — geri alınabilir, ızgaradaki değişiklikle aynı yol. */
function yerSayisi(s){
  return s && s.capacity
    ? Math.max(0, typeof s.free === "number" ? s.free : s.capacity - (s.enrolled || 0)) : 0;
}
function mesgulCakisir(s){
  return (DATA.busy || []).filter(b => b.ok).some(b => (s.meetings || []).some(m =>
    m.day === b.day && m.start < b.end && b.start < m.end));
}
function bosSube(course){
  const cand = candOf(course), cur = sel.find(x => x.course === course);
  if(!cand || !cur) return null;
  return cand.sections.filter(s => s.crn !== cur.crn && yerSayisi(s) > 0
      && !conflictsWith(s, course).length && !mesgulCakisir(s))
    .sort((a, b) => yerSayisi(b) - yerSayisi(a))[0] || null;
}
/* ★★ FAZ 73 — BAŞARISIZ OLUNAN DERS PROGRAMDA YOKSA, NEDENİ.
   Gerçek sitede (Faz 72 gezintisi) MAT 104E'den FF alan öğrencinin önerilen
   programında MAT 104E yoktu ve hiçbir yer nedenini söylemiyordu: 11 şubenin
   hepsi yandalın tek şubeli iki dersiyle çakışıyordu. Motorun tercihi
   bilinçli olabilir; ama öğrenci bunu ızgaraya bakıp bulmak zorundaydı.
   Transkriptte FAILED olan (ve sonradan geçilmemiş — `earned_course` dersin
   SON durumunu tutuyor) her ders için, programda değilse:
     · aday değil → darboğazdaki gerekçe (açılmamış, programa kapalı, önşart);
       gerekçe de yoksa planlarda kalan bir ders değildir → yazılmıyor;
     · bütün şubeler dolu (kontenjanı İLAN EDİLMİŞ ve 0 boş) → "dolu";
     · uyan şube var → "programa eklenebilir" + tek dokunuş;
     · yalnız meşgul saatlerinizle çakışıyor → öyle yazıyor;
     · programdaki derslerle çakışıyor → EN AZ krediyi düşüren şube ve
       çıkacak dersler adıyla; ekleme `choose()` ile, geri alınabilir.
   Kontenjanı ilan edilmemiş şube "açık olabilir" sayılıyor (dolu demek
   uydurma olurdu); ekleme düğmesi yine de boş yeri bilinen şubeyi seçiyor. */
function tekrarDurumu(){
  const secili = new Set(sel.map(x => x.course));
  const acikOlabilir = (s) => !s.capacity || yerSayisi(s) > 0;
  return ((SETUP && SETUP.transcript) || [])
    .filter(t => t.status === "FAILED" && !secili.has(t.course))
    .map(t => {
      const r = {course: t.course, grade: t.grade || "", tur: "", crn: "", cikar: []};
      const cand = candOf(t.course);
      if(!cand){
        const b = (DATA.blockers || []).find(x => x.course === t.course);
        if(!b) return null;
        return {...r, tur: "ENGEL", detay: b.detail || ""};
      }
      const acik = cand.sections.filter(acikOlabilir);
      if(!acik.length) return {...r, tur: "DOLU"};
      const serbest = acik.filter(s => !mesgulCakisir(s));
      if(!serbest.length) return {...r, tur: "MESGUL"};
      const yerli = (l) => l.filter(s => yerSayisi(s) > 0).length ? l.filter(s => yerSayisi(s) > 0) : l;
      const uyan = yerli(serbest.filter(s => !conflictsWith(s, t.course).length));
      if(uyan.length){
        const s = uyan.slice().sort((a, b) => yerSayisi(b) - yerSayisi(a))[0];
        return {...r, tur: "UYAR", crn: s.crn};
      }
      const kredi = (s) => conflictsWith(s, t.course).reduce((a, p) => a + (p.cand.credits || 0), 0);
      const s = yerli(serbest).slice().sort((a, b) => kredi(a) - kredi(b)
        || yerSayisi(b) - yerSayisi(a))[0];
      return {...r, tur: "CAKISIYOR", crn: s.crn,
              cikar: conflictsWith(s, t.course).map(p => p.cand.course)};
    }).filter(Boolean).map(r => r.crn ? {...r, ...eklemeEtkisi(r)} : r);
}
/* Tek dokunuşun iki yan etkisi ÖNCEDEN söyleniyor (sonradan kırmızıya dönen
   bir sayaçla öğrenmek yerine): dönem sınırı aşılıyor mu, ikinci programın
   yarıyıl tabanı (Faz 58 Y.4'teki gibi) bozuluyor mu. */
function eklemeEtkisi(r){
  const cand = candOf(r.course), cikan = new Set(r.cikar);
  const kalan = picks().filter(p => !cikan.has(p.cand.course));
  const yuk = kalan.reduce((a, p) => a + loadOf(p.cand), 0) + loadOf(cand);
  const F = DATA.secondFloor;
  let tabanBozar = false;
  if(F && F.min && !F.undeclared && tabanDurumu(F).ok){
    const ik = kalan.filter(p => p.cand.role !== "ANADAL")
      .reduce((a, p) => a + (p.cand.credits || 0), 0)
      + (cand.role !== "ANADAL" ? cand.credits || 0 : 0);
    tabanBozar = ik + 1e-9 < F.min;
  }
  return {asar: !!(DATA.maxLoad && yuk > DATA.maxLoad + 1e-9), yuk: +yuk.toFixed(1), tabanBozar};
}
function tekrarOzeti(){
  const L = tekrarDurumu();
  if(!L.length) return "";
  const ne = (x) => x.tur === "ENGEL" ? esc(x.detay || "bu dönem alınamamaktadır")
    : x.tur === "DOLU" ? "bütün şubeleri doludur; kontenjanın izlenmesi önerilir"
    : x.tur === "MESGUL" ? "açık şubeleri meşgul olarak işaretlediğiniz saatlerle çakışmaktadır"
    : x.tur === "UYAR" ? `CRN <span class="mono">${esc(x.crn)}</span> programla çakışmamaktadır`
    : `şubeleri programdaki <span class="mono">${x.cikar.map(esc).join(", ")}</span>
       ile çakışmaktadır`;
  const dugme = (x) => x.tur === "UYAR"
    ? ` <button class="ghost mini" data-tekrar="${esc(x.course)}" data-crn="${esc(x.crn)}"
        >programa ekle</button>`
    : x.tur === "CAKISIYOR"
    ? ` <button class="ghost mini" data-tekrar="${esc(x.course)}" data-crn="${esc(x.crn)}"
        >ekle, ${x.cikar.map(esc).join(" ve ")} çıkar</button>` : "";
  return `<div class="ozetdolu ozettekrar"><div class="ozetbaslik">Tekrar alınması gereken
      ders${L.length > 1 ? "ler" : ""} programda değil</div>${L.map(x => `
    <div class="ozetdolusatir"><span class="yerdurum dolu">${esc(x.grade || "kaldı")}</span>
      <b class="mono">${esc(x.course)}</b>${dugme(x)}
      <span class="ozetnot">${ne(x)}${x.asar ? `; eklenirse dönem yükü
        <b class="mono">${x.yuk}</b> / ${DATA.maxLoad} ile sınırı aşar` : ""}${x.tabanBozar
        ? `; ${esc(LBL)} yarıyıl tabanı (${DATA.secondFloor.min} kredi) sağlanamaz` : ""}</span></div>`).join("")}</div>`;
}
/* ★★ FAZ 81 — HAVUZ YUVALARI EŞLEŞTİRMEYLE (motorun `yuva_ata`sıyla aynı).
   Seçmeli, uyduğu HERHANGİ bir boş yuvaya girebiliyor; yalnız birincil yuvası
   doluysa "yerine geçer" demek, ENDE'de dört Functional-MT yuvası boşken
   ikinci dersi engelliyordu. Dönen dizi: her adaya bir slot; olmuyorsa null. */
const yuvalariOf = (c) => (c.slotIds && c.slotIds.length) ? c.slotIds
  : (c.slotId ? [c.slotId] : []);
function yuvaAta(adaylar){
  const sahip = new Map();
  const dene = (i, gorulen) => {
    for(const s of yuvalariOf(adaylar[i])){
      if(gorulen.has(s)) continue;
      gorulen.add(s);
      if(!sahip.has(s) || dene(sahip.get(s), gorulen)){ sahip.set(s, i); return true; }
    }
    return false;
  };
  for(let i = 0; i < adaylar.length; i++)
    if(yuvalariOf(adaylar[i]).length && !dene(i, new Set())) return null;
  const out = new Array(adaylar.length).fill(0);
  sahip.forEach((i, s) => { out[i] = s; });
  return out;
}
function poolBlocker(cand, exceptCourse){
  if(!cand.pool) return null;
  const digerleri = picks().filter(p => p.cand.course !== exceptCourse);
  if(yuvaAta([...digerleri.map(p => p.cand), cand])) return null;   // boş yuva var
  /* Yerine geçeceği ders: çıkarılınca eşleşmenin kurulduğu, yuvası ortak ilk
     seçmeli. */
  const ortak = digerleri.filter(p => p.cand.pool &&
    yuvalariOf(p.cand).some(s => yuvalariOf(cand).includes(s)));
  return ortak.find(p => yuvaAta([...digerleri.filter(q => q !== p).map(q => q.cand), cand]))
    || ortak[0] || null;
}
function resetTo(i){
  const sc = M().schedules[i];
  sel = sc ? sc.picks.map(p => ({course: p.course, crn: p.section.crn})) : [];
  render();
}

/** ★ Açılışta: kaydedilmiş programın varsa ONU yükle, öneriyi değil.
    Motorun önerisi her tazelemede yeniden hesaplanıyor; senin seçimin ise
    senin kararın. 'Öneriye dön' düğmesi ikisi arasında geçiş sağlıyor. */
function startFromSaved(){
  const saved = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  const usable = saved.filter(p => sectionOf(p.course, p.crn));
  if(!usable.length) return false;
  sel = usable.map(p => ({course: p.course, crn: p.crn}));
  render();
  return true;
}
function edited(){
  const sc = M().schedules[active];
  const key = (arr) => arr.slice().sort().join("|");
  const now = key(sel.map(x => x.course + "@" + x.crn));
  const base = key((sc ? sc.picks : []).map(p => p.course + "@" + p.section.crn));
  return now !== base;
}
/* ★★ Faz 101 — IZGARA HANGİ PROGRAMI GÖSTERİYOR (kullanıcı 25.09.2026:
   "kaydedilen program gözüktüğünde üstte önerilen program seçilmiş
   gözüktüğü için karıştırılabilir; programın kredisi ve kaç çevrimiçi ders
   olduğu"). Açılışta kaydedilen program yükleniyordu ama sekme şeridinde
   "Öneri 1 · 24 kredi" seçili duruyor, yanında "değiştirildi" yazıyordu:
   ızgaradaki 21 kredilik program Öneri 1'in düzenlenmişi gibi okunuyordu.
   Kaynak İÇERİKTEN çıkarılıyor — kaydedilen, alternatif, CRN'den yükleme,
   geri alma hangi yoldan gelinirse gelinsin doğru kalsın diye:
     · bir öneriyle aynıysa o öneri (sekmesi seçili),
     · kaydedilen programla aynıysa "Kaydedilen",
     · bir alternatifle aynıysa onun adı,
     · hiçbiri değilse null (düzenlenmiş). `SON_KAYNAK` en son tanınan
       öneri-dışı kaynağı tutuyor: kaydedilen program düzenlenince şerit
       "Kaydedilen · değiştirildi" diyor, Öneri 1 demiyor. */
let SON_KAYNAK = null;
function izgaraKaynagi(){
  if(!sel.length) return {tur: "bos"};
  const k = currentKey();
  const anahtar = (liste) => liste.map(p => p.course + "@" + p.crn).sort().join("|");
  const i = M().schedules.findIndex(sc =>
    anahtar(sc.picks.map(p => ({course: p.course, crn: p.section.crn}))) === k);
  if(i >= 0) return {tur: "oneri", i};
  const kay = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  if(kay.length && anahtar(kay) === k) return {tur: "kayitli", ad: "Kaydedilen"};
  const a = (DATA.alternatives || []).find(x => anahtar(x.picks || []) === k);
  if(a) return {tur: "alt", ad: a.name};
  return null;
}

/* ---------- sekmeler + ızgara ---------- */
function renderTabs(){
  /* ★ Taban eksiği sekmede GÖRÜNÜYOR (yapılacaklar 1.4). Motor artık tabanı
     karşılayan programı öne alıyor; karşılamayan da listede kalıyor çünkü
     taban indirilebilir ve o dönem açılan ders yetmiyor olabilir. Ama
     hangisinin eksik olduğu yazmadan sunmak, kabul edilemez bir programı
     "en iyi" diye göstermek olurdu. */
  const kaynak = izgaraKaynagi();
  if(kaynak && kaynak.tur === "oneri"){ active = kaynak.i; SON_KAYNAK = null; }
  else if(kaynak && kaynak.ad) SON_KAYNAK = kaynak;
  else if(kaynak && kaynak.tur === "bos") SON_KAYNAK = null;
  /* Öneri sekmesi yalnız ızgara O öneriyse ya da ondan düzenlendiyse seçili. */
  const disKaynak = kaynak && kaynak.ad ? kaynak : (!kaynak && SON_KAYNAK) || null;
  /* Kaydedilen program varsa sekmesi HEP duruyor (tıklayınca yüklenir):
     "Öneriye dön"den sonra kaydedilene geri dönmenin yolu şeritte kalıyor. */
  const kayitliVar = ((DATA.savedPicks && DATA.savedPicks.picks) || [])
    .some(p => sectionOf(p.course, p.crn));
  $("#tabs").innerHTML = (disKaynak ? kaynakSekmesi(disKaynak, !kaynak)
      : kayitliVar ? kaynakSekmesi({tur: "kayitli", ad: "Kaydedilen"}, false, false) : "")
    + M().schedules.map((s,i) => {
    const eksik = (s.floorGaps || []);
    /* ⚠️ `title` HER sekmede tam metni taşıyor: telefonda ayırt edici
       kısım seçili olmayan sekmede gizleniyor (Faz 46) ve bilgi yalnız
       görsel olarak katlanıyor, yok olmuyor. */
    const tam = `Öneri ${i + 1} · ${s.credits} kredi`
      + oneriFarki(s, i).replace(/<[^>]+>/g, "")
      + (eksik.length ? " · taban ✗: " + eksik.map(g =>
          `${g.role} ${g.missing} kredi`).join(", ") : "");
    /* ⚠️⚠️ Etiketin TAMAMI TEK `<span>` içinde ve bu şart: `.tab` esnek
       kutu (telefonda 44px hedef için), esnek kutu da ÖĞE SINIRINDAKİ
       boşluğu yutuyor. Ölçüldü (390px): "ÖNERİ 1 · 20KREDİ" — `kredi`nin
       önündeki boşluk `.tabfark` esnek öğe olduğu için siliniyordu. Aynı
       sınıf arz başlığında (Faz 46) ve `summary` tabanında (Faz 48) da
       çıktı; burası üçüncüsü.
       ⚠️ KREDİ SAYISI da `.tabfark` içinde: telefonda seçili olmayan sekme
       yalnız "Öneri 2" yazıyor ve üç sekme + Karşılaştır TEK SATIRA sığıyor
       (ölçüldü: 3 satır → 1). Tam metin her sekmenin `title`ında. */
    return `<button class="tab" role="tab" aria-selected="${!disKaynak && i===active}" data-i="${i}"
       title="${esc(tam)}"><span class="tabmetin"
       >Öneri ${i+1}<span class="tabfark"> · ${s.credits} kredi${
         oneriFarki(s, i)}</span>${eksik.length
         ? ` <span class="tabtaban">· taban ✗</span>` : ""}</span></button>`;
  }).join("") || oneriYok();
  /* ★ Faz 27 — yan yana karşılaştırma. Sekmeler arasında geçiş vardı ama
     farkı görmek için ızgarayı iki kez ezberlemek gerekiyordu. */
  if(karsilastirmaSutunlari().length > 1)         // Faz 78 — alternatifler de sayılıyor
    $("#tabs").innerHTML += `<button class="tab" id="karsilastir">Karşılaştır</button>`;
  $("#tabs").querySelectorAll(".tab[data-i]").forEach(b =>
    b.addEventListener("click", () => {
      /* Faz 145 — sekme değişince ne değiştiğini bir satırda söyle. */
      const once = sel.map(p => ({course: p.course, crn: p.crn}));
      active = +b.dataset.i; resetTo(active);
      if(once.length) sekmeFarkiSoyle(`Öneri ${active + 1}`, once, sel);
    }));
  $("#tabs").querySelectorAll(".tab[data-kayitli]").forEach(b =>       // Faz 101
    b.addEventListener("click", () => { geriKaydet("kaydedilen program yüklendi"); startFromSaved(); }));
  const k = $("#karsilastir");
  if(k) k.addEventListener("click", karsilastirDialog);
}

/* Faz 101 — ızgaradaki öneri-dışı programın sekmesi: KENDİ kredisi ve
   çevrimiçi ders sayısı (öneri sekmesinin sayıları o öneriye ait). */
function kaynakSekmesi(k, degisti, secili = true){
  /* Seçili değilse (ızgarada öneri var) sayılar KAYDEDİLEN programınki. */
  const ps = secili ? picks() : (DATA.savedPicks.picks || [])
    .map(p => ({cand: candOf(p.course), sec: sectionOf(p.course, p.crn)})).filter(p => p.cand && p.sec);
  const kredi = +ps.reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
  const cev = ps.filter(p => p.sec.online).length;
  const fark = ` · ${kredi} kredi${cev ? ` · ${cev} çevrimiçi` : ""}`;
  const tam = `${k.ad} program${fark}${degisti ? " · değiştirildi" : ""}`
    + (secili ? " — ızgarada gösterilen program" : " — ızgaraya yüklemek için tıklayınız");
  return `<button type="button" class="tab kaynaktab" role="tab" aria-selected="${secili}"
    ${secili ? "" : `data-kayitli="1"`} title="${esc(tam)}"
    ><span class="tabmetin">${esc(k.ad)}<span class="tabfark">${esc(fark)}</span></span></button>`;
}

/* ★★ FAZ 45 — "öneri üretilemedi" TEK BAŞINA YALAN SAYILIR bir cümle.
   Kilit SERT kısıt: iki kilit birbiriyle çakışırsa ya da kilitli şube
   meşgul saatle çakışırsa motor hiçbir program kuramaz. Kullanıcı o an
   "bu dönem çakışmasız program yok" sanır — oysa sebep kendi koyduğu
   kısıt ve bir tıkla geri alınabilir. Sebebi söylemeyen bir boş ekran,
   bu repoda tekrarlayan hatanın (Faz 25, Faz 44) aynısı olurdu. */
function oneriYok(){
  const kl = kilitliBuKipte();
  if(!kl.length) return `<span class="empty">öneri üretilemedi</span>`;
  /* ⚠️ Uzun cümle BURAYA sığmıyor (ölçüldü: sekme şeridi dar, metin
     kenara değiyor). Kısa sebep burada, ayrıntı + "aç" düğmeleri
     kilit şeridinde — ikisi aynı ekranda. */
  return `<span class="empty" style="color:var(--danger)"
    >öneri üretilemedi — <b>${kl.length} kilit nedeniyle</b></span>`;
}

/** Bu kipte GERÇEKTEN bağlayan kilitler (aday havuzunda olanlar). ⚠️ Okunamayan
    ve gölgede kalan satırlar motora girmiyor — bağlayan sayılmaz (Faz 53). */
function kilitliBuKipte(){
  const havuz = new Set((M().candidates || []).map(c => c.course));
  return Object.values(kilitler()).filter(l => havuz.has(l.course));
}

const GUNAD = ["Pzt", "Sal", "Çar", "Per", "Cum"];

/* ---------- sekme etiketinde AYIRT EDİCİ olan (inceleme C4) ----------
   ★ Üç sekme de "ÖNERİ n · 20 KREDİ" yazıyordu; farkı görmek için
   "Karşılaştır"a girmek gerekiyordu — oysa fark zaten hesaplanmış.
   Etiket, o öneriyi ÖBÜRLERİNDEN ayıran tek şeyi taşıyor.

   ⚠️ Ayırt edici bir şey YOKSA hiçbir şey yazmıyoruz: uydurma bir etiket
   ("dengeli", "yoğun") kullanıcıya olmayan bir fark anlatırdı. */
function oneriFarki(s, i){
  const hepsi = M().schedules || [];
  if(hepsi.length < 2 || !s.shape) return "";
  /* ⚠️ KENDİ `shape`'ini kolluyorduk ama ÖBÜRLERİNİNKİNİ okurken
     kollamıyorduk: `shape`siz tek bir öneri (eski önbellek, kısmi durum)
     burada istisna atıyor ve SEKME ÇUBUĞU KOMPLE ÇİZİLMİYORDU. Testte
     ölçüldü. Erişimin tamamı tek yerden ve korumalı. */
  const SEKIL = (x) => (x && x.shape) || {};
  const erken = (x) => SEKIL(x).earliest;
  /* 1) Yalnız BU önerinin boş bıraktığı gün var mı? */
  const benimBos = new Set(s.shape.freeDays || []);
  for(const g of benimBos){
    if(hepsi.every((o, j) => j === i || !(SEKIL(o).freeDays || []).includes(g)))
      return ` · <b>${GUNAD[g-1]} boş</b>`;
  }
  /* 2) En geç başlayan bu mu? */
  const enGec = Math.max(...hepsi.map(x => erken(x) ?? -1));
  if(erken(s) === enGec && hepsi.some(x => (erken(x) ?? -1) < enGec))
    return ` · <b>${hhmm(erken(s))} başlıyor</b>`;
  /* 3) En az kampüs değişimi bu mu? */
  const kampus = (x) => x.campusChanges ?? 0;
  const enAz = Math.min(...hepsi.map(kampus));
  if(kampus(s) === enAz && hepsi.some(x => kampus(x) > enAz))
    return ` · <b>tek kampüs</b>`;
  /* 4) En çok çevrimiçi bu mu? */
  const cevrim = (x) => SEKIL(x).online || 0;
  const enCok = Math.max(...hepsi.map(cevrim));
  if(enCok && cevrim(s) === enCok && hepsi.some(x => cevrim(x) < enCok))
    return ` · <b>${enCok} çevrimiçi</b>`;
  /* 5) En az BEKLEME bu mu? (ölçüldü: üç öneri 218 / 668 / 339 dakika
     boşlukla çıkabiliyor — öğrenci için en somut fark bu, ve `gaps`
     zaten hesaplanıyordu ama hiçbir yerde ayırt edici sayılmıyordu.)
     Eşik 30 dk: birkaç dakikalık farkı "az bekleme" diye satmak,
     olmayan bir üstünlük iddia etmek olurdu. */
  const bosluk = (x) => SEKIL(x).gaps ?? null;
  const benim = bosluk(s);
  if(benim !== null){
    const enAzB = Math.min(...hepsi.map(x => bosluk(x) ?? Infinity));
    if(benim === enAzB && hepsi.some(x => (bosluk(x) ?? Infinity) >= benim + 30))
      return ` · <b>en az bekleme</b>`;
  }
  /* 6) En erken BİTEN bu mu? Aynı eşikle. */
  const gec = (x) => SEKIL(x).latest ?? null;
  if(gec(s) !== null){
    const enErkenBitis = Math.min(...hepsi.map(x => gec(x) ?? Infinity));
    if(gec(s) === enErkenBitis
        && hepsi.some(x => (gec(x) ?? Infinity) >= enErkenBitis + 30))
      return ` · <b>${hhmm(gec(s))}'de bitiyor</b>`;
  }
  return "";
}

/* ---------- önerileri yan yana (Faz 27, yapılacaklar §3.4) ----------
   ★ Karşılaştırmanın ihtiyacı olan şey ders listesi değil, ŞEKİL: hangi
   günler dolu, ne zaman başlıyor, kaç boş gün, arada ne kadar bekleme.
   Ders kodlarını üç kolonda dökmek, farkı bulmayı yine kullanıcıya
   bırakırdı — o zaten sekmelerde yapabiliyordu. */
/* ★★ FAZ 78 — KARŞILAŞTIRMA HER PROGRAMI KAPSIYOR.
   Karşılaştırma yalnız motorun önerilerini yan yana koyuyordu; öğrencinin
   elle düzenlediği ızgara, kaydettiği program ve alternatifleri (Faz 77)
   dışarıdaydı — "Plan B mi Plan C mi" sorusu iki sekmeyi ezberlemek
   demekti. Artık her sütun AYNI işlevle ölçülüyor (`programOlcu`): şekil
   tanımı sunucunun `_program_sekli` ve `campus_changes`iyle aynı (test
   öneriler için ikisini karşılaştırıyor). Aynı programın iki adı varsa
   (ör. kaydedilen = Öneri 1) tek sütun, iki ad. */
function programOlcu(liste){
  const hits = liste.map(p => ({p, hit: findSection(p.course, p.crn)})).filter(x => x.hit);
  const gunler = {};
  let online = 0, saatsiz = 0;
  hits.forEach(({hit}) => {
    if(hit.sec.online) online++;
    if(!(hit.sec.meetings || []).length) saatsiz++;
    (hit.sec.meetings || []).forEach(m => (gunler[m.day] = gunler[m.day] || []).push([m.start, m.end]));
  });
  const gun = Object.keys(gunler).map(Number).sort((a, b) => a - b);
  const hepsi = gun.flatMap(d => gunler[d]);
  let bekleme = 0;
  gun.forEach(d => {
    const s = gunler[d].slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for(let i = 1; i < s.length; i++) bekleme += Math.max(0, s[i][0] - s[i - 1][1]);
  });
  let kampus = 0;
  const kgun = {};
  hits.forEach(({hit}) => { if(hit.sec.online) return;
    (hit.sec.meetings || []).forEach(m => (kgun[m.day] = kgun[m.day] || []).push([m.start, m.campus])); });
  Object.values(kgun).forEach(s => { s.sort((a, b) => a[0] - b[0]);
    for(let i = 1; i < s.length; i++) if(s[i - 1][1] && s[i][1] && s[i - 1][1] !== s[i][1]) kampus++; });
  const carpisan = [];
  hits.forEach((a, i) => hits.slice(i + 1).forEach(b => {
    if(clash(a.hit.sec, b.hit.sec)) carpisan.push(`${a.p.course} ↔ ${b.p.course}`); }));
  const finMap = (DATA.finals && DATA.finals.byCrn) || {};
  const finGun = {};
  let finTop = 0, ayniGunFinal = 0;
  hits.forEach(x => {
    const f = finMap[x.p.crn];
    if(f && f.date){
      finTop++;
      finGun[f.date] = (finGun[f.date] || 0) + 1;
      if(finGun[f.date] === 2) ayniGunFinal++;
    }
  });
  return {
    courses: liste.map(p => p.course), eksik: liste.length - hits.length,
    credits: +hits.reduce((a, x) => a + (x.hit.cand.credits || 0), 0).toFixed(1),
    ects: +hits.reduce((a, x) => a + (x.hit.cand.ects || 0), 0).toFixed(1),
    score: +hits.reduce((a, x) => a + (x.hit.cand.score || 0), 0).toFixed(1),
    shape: {days: gun, freeDays: [1, 2, 3, 4, 5].filter(g => !gun.includes(g)),
            earliest: hepsi.length ? Math.min(...hepsi.map(x => x[0])) : null,
            latest: hepsi.length ? Math.max(...hepsi.map(x => x[1])) : null,
            online, timeless: saatsiz, gaps: bekleme},
    campusChanges: kampus, carpisan,
    dolu: hits.filter(x => x.hit.sec.capacity && yerSayisi(x.hit.sec) === 0).map(x => x.p.course),
    azYer: hits.filter(x => x.hit.sec.capacity && yerSayisi(x.hit.sec) > 0 && yerSayisi(x.hit.sec) <= 3)
      .map(x => `${x.p.course} (${yerSayisi(x.hit.sec)})`),
    finaller: {toplam: finTop, ayniGun: ayniGunFinal},
    zorluk: programZorlugu(hits.map(x => x.hit.cand)),
  };
}
/* ★★ Faz 88 — programın tahmini zorluğu: derslerin genel puanlarının (10
   üzerinden, Faz 87) KREDİ AĞIRLIKLI ortalaması. 4 kredilik çok zor ders,
   1 kredilik laboratuvardan fazla yük getirir. Verisi olmayan ders ortalamaya
   GİRMİYOR ve sayısı ayrıca yazılıyor — ortalamayı "bilinen derslerin"
   ortalaması olarak okumak gerekiyor. Hiçbir dersin verisi yoksa `ort` null. */
/* ★★★ Faz 100 — DÖNEM ZORLUĞU YÜKLE ARTIYOR (kullanıcı 25.09.2026: "alınan
   ders sayısı arttıkça zorluk artmalı; 1 ders alındığında o ders çok zor
   olsa bile kolay geçer ama 15 tane orta ders alınırsa dönem zor geçer").
   Ortalama (`ort`) bunu göremiyordu: tek bir çok zor ders 9/10, on beş orta
   ders 5/10 çıkıyordu. `donem` derslerin YÜKÜNÜ topluyor, her birimi dersin
   zorluğuyla ağırlıklandırarak (kolay ders de emek istiyor, 0'a inmiyor).

   ★★ Faz 102 — YÜK = AKTS (kullanıcı 25.09.2026: "akts ne kadar emek
   gerektirdiğinin de bir göstergesi"). Faz 100'de yük krediydi; kredi ders
   saatini, AKTS toplam emeği ölçüyor (1 AKTS ≈ 25–30 saat):
       ağırlık = 0.5 + not tabanlı puan / 10   (çok kolay 0.5 … orta 1.0 … çok zor 1.5)
       dönem   = 10 × Σ(ağırlık × AKTS) / 60, en çok 10
   Ölçek: normal dönem 30 AKTS; orta zorlukta ≈ 5 (orta). Tek çok zor ders
   (4.5 AKTS) ≈ 1.1; on beş orta ders (75 AKTS) → 10.
   ⚠️ Ağırlık NOT TABANLI puandan (`gradeOverall`): ders puanındaki AKTS
   düzeltmesini (Faz 102, `notlar.akts_etkisi`) burada kullanmak AKTS'yi iki
   kez saymak olurdu — miktar olarak zaten toplanıyor.
   ⚠️ AKTS'si bilinmeyen ders (katalogda ~%20): kredisinin 1.75 katı
   (katalogdaki AKTS/kredi oranı, ölçüldü) ve sayısı yazılıyor. Zorluk verisi
   olmayan ders ORTA sayılıyor (yükten düşürmek dönemi hafif gösterirdi).
   Hiçbir dersin zorluk verisi yoksa `donem` null: yalnız yükten zorluk
   iddia etmiyoruz. */
const DONEM_ZORLUK_TAVAN = 60;
const AKTS_KREDI_ORANI = 1.75;
const zorlukKademesi = s => s < 2 ? 1 : s < 4 ? 2 : s < 6 ? 3 : s < 8.5 ? 4 : 5;
/** Çekirdek: kalemler = [{akts, kredi, z}] (z: zorluk nesnesi ya da null). */
function donemZorlugu(kalemler){
  let top = 0, agirlik = 0, zor = 0, yok = 0, yuk = 0, akts = 0, aktsTahmin = 0;
  kalemler.forEach(k => {
    const z = k.z && k.z.level ? k.z : null;
    let a = k.akts > 0 ? +k.akts : 0;
    if(!a){ a = (k.kredi > 0 ? k.kredi : 3) * AKTS_KREDI_ORANI; aktsTahmin++; }
    akts += a;
    const notPuani = z ? (typeof z.gradeOverall === "number" ? z.gradeOverall : z.score) : null;
    yuk += (z ? 0.5 + notPuani / 10 : 1.0) * a;
    if(!z){ yok++; return; }
    top += z.score * a; agirlik += a;          // ortalama da AKTS ağırlıklı (Faz 102)
    if(z.level >= 4) zor++;
  });
  const bilinen = kalemler.length - yok;
  const donem = bilinen
    ? Math.round(Math.min(10, 10 * yuk / DONEM_ZORLUK_TAVAN) * 10) / 10 : null;
  return {ort: agirlik ? Math.round(top / agirlik * 10) / 10 : null, zor, yok, bilinen,
          donem, donemKademe: donem === null ? null : zorlukKademesi(donem),
          ders: kalemler.length, akts: Math.round(akts * 10) / 10, aktsTahmin};
}
function programZorlugu(adaylar){
  return donemZorlugu(adaylar.map(c => ({akts: c.ects, kredi: c.credits,
                                         z: zorlukOf(c)})));
}
function karsilastirmaSutunlari(){
  const sutun = [];
  const ekle = (ad, liste, tur, veri) => {
    const k = programAnahtari(liste);
    const var_ = sutun.find(s => s.anahtar === k);
    if(var_){ var_.adlar.push(ad); return; }
    sutun.push({adlar: [ad], anahtar: k, liste, tur, veri, olcu: programOlcu(liste)});
  };
  M().schedules.forEach((s, i) => ekle(`Öneri ${i + 1}`,
    s.picks.map(p => ({course: p.course, crn: p.section.crn})), "oneri", {i, s}));
  if(sel.length) ekle("Izgaradaki", sel.slice(), "izgara", null);
  const kay = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  if(kay.length) ekle("Kaydedilen", kay, "program", {name: "Kaydedilen", picks: kay});
  (DATA.alternatives || []).forEach(a => ekle(a.name, a.picks, "program", a));
  return sutun;
}
/* ★★ Faz 145 — denetim I2: karşılaştırma yalnız ÖLÇÜ veriyordu (kredi,
   boş gün, bekleme). "Öneri 2 neyi değiştiriyor" sorusunun cevabı yoktu:
   ortak derslerin ŞUBESİ değiştiyse "Değişen dersler" satırı boş kalıyordu.
   İki ek: (1) her sütunda küçük bir hafta ızgarası, görüntülenen programdan
   farklı dersler vurgulu; (2) görüntülenene göre satır satır fark:
   eklenen, çıkan ve başka saate geçen ders. */
const _MINI_BAS = 8 * 60, _MINI_SON = 21 * 60;

/** Bir şubenin toplantılarının kısa yazımı: "Pzt 11:30, Çar 11:30". */
function saatOzeti(sec){
  const mt = (sec && sec.meetings) || [];
  if(!mt.length) return sec && sec.online ? "çevrimiçi" : "saat yok";
  return mt.map(m => `${GUNAD[m.day - 1] || "?"} ${hhmm(m.start)}`).join(", ");
}

/** Taban programdan hedefe: [{tur: "ekle"|"cikar"|"tasi"|"sube", course, metin}]. */
function programFarki(taban, hedef){
  const tMap = new Map(taban.map(p => [p.course, p.crn]));
  const hMap = new Map(hedef.map(p => [p.course, p.crn]));
  const sec = (course, crn) => { const h = findSection(course, crn); return h ? h.sec : null; };
  const out = [];
  hedef.forEach(p => {
    if(!tMap.has(p.course)){
      out.push({tur: "ekle", course: p.course, metin: saatOzeti(sec(p.course, p.crn))});
      return;
    }
    const eski = tMap.get(p.course);
    if(eski === p.crn) return;
    const a = saatOzeti(sec(p.course, eski)), b = saatOzeti(sec(p.course, p.crn));
    out.push(a === b ? {tur: "sube", course: p.course, metin: `şube ${eski} → ${p.crn}, saat aynı`}
                     : {tur: "tasi", course: p.course, metin: `${a} → ${b}`});
  });
  taban.forEach(p => { if(!hMap.has(p.course)) out.push({tur: "cikar", course: p.course, metin: ""}); });
  const sira = {tasi: 0, ekle: 1, cikar: 2, sube: 3};
  return out.sort((x, y) => sira[x.tur] - sira[y.tur] || x.course.localeCompare(y.course));
}

/** Sekme değişiminde canlı bölgeye kısa özet: en çok iki değişiklik. */
function sekmeFarkiSoyle(ad, once, sonra){
  const f = programFarki(once, sonra.map(p => ({course: p.course, crn: p.crn})));
  if(!f.length) return;
  const kisa = x => x.tur === "ekle" ? `${x.course} eklendi`
    : x.tur === "cikar" ? `${x.course} çıktı`
    : x.tur === "tasi" ? `${x.course} ${x.metin.split(" → ")[1]}`
    : `${x.course} başka şube`;
  say2(`${ad}: ${f.slice(0, 2).map(kisa).join(" · ")}${f.length > 2 ? ` · +${f.length - 2} değişiklik` : ""}`);
}

function farkHTML(fark){
  if(!fark.length) return `<span class="meta">fark yok</span>`;
  const isaret = {ekle: "+", cikar: "−", tasi: "↔", sube: "·"};
  return `<ul class="farkliste">${fark.map(f => `<li class="fark-${f.tur}"><span class="farkisaret"
    aria-hidden="true">${isaret[f.tur]}</span> <b class="mono">${esc(f.course)}</b>${
    f.tur === "cikar" ? ` <span class="meta">çıkıyor</span>` : ` <span class="meta">${esc(f.metin)}</span>`
    }</li>`).join("")}</ul>`;
}

/** Küçük hafta: beş gün sütunu, her ders bir şerit. Tabandan farklı olan vurgulu. */
function miniHafta(liste, taban){
  const tabanCift = new Set((taban || []).map(p => `${p.course}|${p.crn}`));
  const gun = {1: [], 2: [], 3: [], 4: [], 5: []};
  liste.forEach(p => {
    const h = findSection(p.course, p.crn);
    if(!h) return;
    const yeni = taban && !tabanCift.has(`${p.course}|${p.crn}`);
    (h.sec.meetings || []).forEach(m => {
      if(!(m.day >= 1 && m.day <= 5) || m.start == null) return;
      const ust = Math.max(0, (m.start - _MINI_BAS) / (_MINI_SON - _MINI_BAS) * 100);
      const boy = Math.max(2, (Math.min(m.end, _MINI_SON) - Math.max(m.start, _MINI_BAS)) / (_MINI_SON - _MINI_BAS) * 100);
      gun[m.day].push(`<i class="miniblok${yeni ? " yeni" : ""}" style="top:${ust.toFixed(1)}%;height:${
        boy.toFixed(1)}%" title="${esc(p.course)} ${GUNAD[m.day - 1]} ${hhmm(m.start)}–${hhmm(m.end)}"></i>`);
    });
  });
  return `<div class="minihafta" role="img" aria-label="Haftalık program küçük görünümü">${
    ["Pt", "Sa", "Ça", "Pe", "Cu"].map(g => `<span class="minigun">${g}</span>`).join("")
  }<div class="minialan">${[1, 2, 3, 4, 5].map(g =>
    `<div class="minisutun">${gun[g].join("")}</div>`).join("")}</div></div>`;
}

function karsilastirDialog(){
  const filtre = arguments[0], tabanAnahtar = arguments[1] || null;
  const kip = typeof filtre === "string" ? filtre : "hepsi";
  const hepsi = karsilastirmaSutunlari();
  if(hepsi.length < 2){ openDialog(`<div class="empty">Karşılaştırılacak ikinci bir program
    bulunmamaktadır.</div>`); return; }
  const kayitliVar = hepsi.filter(s => s.tur !== "oneri");
  const oneriVar = hepsi.filter(s => s.tur === "oneri");
  const etkinKip = (kip === "kayitli" && kayitliVar.length >= 2) ? "kayitli"
    : (kip === "oneri" && oneriVar.length >= 2) ? "oneri" : "hepsi";
  const list = etkinKip === "kayitli" ? kayitliVar : etkinKip === "oneri" ? oneriVar : hepsi;
  const simdi = currentKey();
  const dersKumeleri = list.map(s => new Set(s.olcu.courses));
  /* Hepsinde ortak olan dersler farkı GÖSTERMİYOR; ayıklanınca tabloda
     yalnız gerçekten değişen dersler kalıyor. */
  const ortak = [...dersKumeleri[0]].filter(c => dersKumeleri.every(k => k.has(c)));
  const secili = (s) => s.anahtar === simdi;
  /* Fark tabanı: seçilen taban, yoksa görüntülenen program, yoksa ilk sütun. */
  const taban = (tabanAnahtar && list.find(s => s.anahtar === tabanAnahtar))
    || list.find(secili) || list[0];
  const satir = (baslik, hucre, ipucu) => `<tr>
    <th${ipucu ? ` title="${esc(ipucu)}"` : ""}>${baslik}</th>
    ${list.map((s, i) => `<td class="${secili(s) ? "secili" : ""}">${hucre(s.olcu, s, i)}</td>`).join("")}
  </tr>`;
  const dk = (m) => m === null || m === undefined ? "—"
    : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const suzgec = (kayitliVar.length >= 2 || oneriVar.length >= 2) && kayitliVar.length && oneriVar.length
    ? `<div class="cmpsuz" role="group" aria-label="Karşılaştırılacak program grubu">
        <button type="button" class="ghost mini" data-cmpfiltre="hepsi" aria-pressed="${etkinKip === "hepsi"}">Tümü (${hepsi.length})</button>
        ${kayitliVar.length >= 2 ? `<button type="button" class="ghost mini" data-cmpfiltre="kayitli" aria-pressed="${etkinKip === "kayitli"}">Kayıtlı ve alternatifler (${kayitliVar.length})</button>` : ""}
        ${oneriVar.length >= 2 ? `<button type="button" class="ghost mini" data-cmpfiltre="oneri" aria-pressed="${etkinKip === "oneri"}">Öneriler (${oneriVar.length})</button>` : ""}
      </div>` : "";
  const planNotuSutun = (s) => {
    const k = [];
    if(s.adlar.includes("Kaydedilen")) k.push("__ANA__");
    (DATA.alternatives || []).forEach(a => { if(s.adlar.includes(a.name)) k.push(a.name); });
    return k.map(x => planNotuHTML(x)).filter(Boolean).join("");
  };
  const notSatiriVar = list.some(s => planNotuSutun(s));
  openDialog(`
    <div class="eyebrow">Karşılaştırma</div>
    <h2 style="margin-bottom:4px">Programlar yan yana</h2>
    <p class="modenote" style="margin:2px 0 10px">Öneriler, ızgaradaki program,
      kaydedilen program ve alternatifler aynı ölçüyle karşılaştırılır. ${ortak.length
      ? `<b class="mono">${ortak.length}</b> ders tüm programlarda ortaktır; aşağıda
         yalnızca <b>farklılıklar</b> gösterilmektedir.`
      : "Programların ortak dersi bulunmamaktadır."}</p>
    ${suzgec}
    <div class="scroll"><table class="cmp">
      <thead><tr><th></th>${list.map((s, i) =>
        `<th class="${secili(s) ? "secili" : ""}">${s.adlar.map(esc).join(" = ")}${
          s === taban ? ` <div class="meta">taban</div>`
            : ` <div><button type="button" class="ghost mini" data-cmptaban="${i}">taban yap</button></div>`
        }</th>`).join("")}</tr></thead>
      <tbody>
        ${notSatiriVar ? satir("Etiket ve not", (o, s) => planNotuSutun(s) || `<span class="meta">—</span>`) : ""}
        ${satir("Hafta", (o, s) => miniHafta(s.liste, s === taban ? null : taban.liste),
          "Vurgulu şeritler, taban programdan farklı derslerdir")}
        ${satir(`${esc(taban.adlar[0])} programına göre`, (o, s) => s === taban
          ? `<span class="meta">karşılaştırma tabanı</span>`
          : farkHTML(programFarki(taban.liste, s.liste)))}
        ${satir("Kredi", o => `<b class="mono">${o.credits}</b>`)}
        ${list.some(s => s.olcu.ects > 0) ? satir("AKTS", o => `<b class="mono">${o.ects || "—"}</b>`) : ""}
        ${satir("Ders", o => `<b class="mono">${o.courses.length}</b>${o.eksik
          ? `<div class="meta uyari">${o.eksik} şube bulunamadı</div>` : ""}`)}
        ${satir("Puan", (o, s) => `<b class="mono">${o.score}</b>${
          s.tur === "oneri" && s.veri.s.prefDelta ? `<div class="meta ${s.veri.s.prefDelta < 0 ? "eksi" : "arti"}">
            tercih ${s.veri.s.prefDelta > 0 ? "+" : ""}${s.veri.s.prefDelta}</div>` : ""}`,
          "Yüksek puan, dersin bu dönem alınmamasının maliyetinin yüksek olduğunu gösterir")}
        ${list.some(s => s.olcu.zorluk.ort !== null) ? satir("Tahmini zorluk", o => {
          const z = o.zorluk;
          if(z.ort === null) return `<span class="meta">veri yok</span>`;
          const enHafif = Math.min(...list.map(s => s.olcu.zorluk.donem ?? Infinity));
          const fark = list.some(s => Math.round(((s.olcu.zorluk.donem ?? -Infinity) - enHafif) * 10) >= 3);
          const yeterli = list.every(s => s.olcu.zorluk.bilinen >= s.olcu.zorluk.yok);
          return `<b class="mono">${zp(z.donem)}</b> / 10${z.donem === enHafif && fark && yeterli
              ? ` <span class="chip" style="color:var(--ok)">en hafif</span>` : ""}
            <div class="meta">ders ortalaması <span class="mono">${zp(z.ort)}</span> ·
              ${z.zor ? `<b class="mono">${z.zor}</b> zor ders` : "zor ders yok"}${
              z.yok ? ` · ${z.yok} ders için veri yok` : ""}</div>`;
        }, DONEM_ZORLUK_IPUCU) : ""}
        ${satir("Dolu günler", o => (o.shape.days || []).map(d => GUNAD[d - 1]).join(" ") || "—")}
        ${satir("Boş gün", o => (o.shape.freeDays || []).map(d => `<b>${GUNAD[d - 1]}</b>`).join(" ") || "—")}
        ${satir("En erken", o => `<span class="mono">${dk(o.shape.earliest)}</span>`)}
        ${satir("En geç", o => `<span class="mono">${dk(o.shape.latest)}</span>`)}
        ${satir("Ders arası bekleme", o => `<span class="mono">${
          Math.round((o.shape.gaps || 0) / 60 * 10) / 10} sa</span>`,
          "Aynı gün içindeki toplam boşluk")}
        ${satir("Kampüs değişimi", o => `<span class="mono">${o.campusChanges}</span>${
          o.tightTransfers ? ` <span class="yerdurum az">${o.tightTransfers} sıkışık (arada &lt; 60 dk)</span>` : ""}`)}
        ${(() => {
          const bMap = new Map(list.map(s => [s, binaGecisAnalizi(s.liste.map(p => findSection(p.course, p.crn)).filter(Boolean))]));
          return [...bMap.values()].some(v => v.length)
            ? satir("Sıkışık bina geçişi", (o, s) => {
                const v = bMap.get(s) || [];
                return v.length ? v.map(g => `<div class="mono">${DAYS[g.day - 1]} ${esc(g.nereden)}→${esc(g.nereye)} (~${g.yurumeDk} dk)</div>`).join("") : `<span class="meta">—</span>`;
              }) : "";
        })()}
        ${satir("Çevrimiçi", o => `<span class="mono">${o.shape.online || 0}</span>`)}
        ${list.some(s => s.olcu.finaller && s.olcu.finaller.toplam > 0)
          ? satir("Finaller", o => `<b class="mono">${o.finaller.toplam}</b> sınav${
              o.finaller.ayniGun ? ` <div class="meta uyari">⚠ ${o.finaller.ayniGun} günde birden fazla final</div>` : ""}`)
          : ""}
        ${list.some(s => s.olcu.shape.timeless)
          ? satir("Saati ilan edilmemiş", o => `<span class="mono">${o.shape.timeless || 0}</span>`,
              "Bu dersler ızgarada gösterilmez ve çakışma denetimine dahil edilmez")
          : ""}
        ${list.some(s => s.olcu.dolu.length)
          ? satir("Dolu şube", o => o.dolu.length
              ? o.dolu.map(c => `<div class="mono uyari">${esc(c)}</div>`).join("")
              : `<span class="meta">—</span>`) : ""}
        ${list.some(s => s.olcu.azYer && s.olcu.azYer.length)
          ? satir("Az kontenjan (≤3 yer)", o => o.azYer.length
              ? o.azYer.map(c => `<div class="mono">${esc(c)}</div>`).join("")
              : `<span class="meta">—</span>`) : ""}
        ${list.some(s => s.olcu.carpisan.length)
          ? satir("Çakışma", o => o.carpisan.length
              ? o.carpisan.map(c => `<div class="mono uyari">${esc(c)}</div>`).join("")
              : `<span class="meta">—</span>`) : ""}
        ${satir("Değişen dersler", o => {
          const farkli = o.courses.filter(c => !ortak.includes(c));
          return farkli.length
            ? farkli.map(c => `<div class="mono">${esc(c)}</div>`).join("")
            : `<span class="meta">—</span>`;
        })}
        ${satir("", (o, s, i) => secili(s)
          ? `<span class="chip">görüntüleniyor</span>`
          : `<button class="ghost" data-kyas="${i}">${s.tur === "oneri" ? "Bunu seç" : "Programa yükle"}</button>`)}
      </tbody>
    </table></div>`);
  $("#detailBody").querySelectorAll("[data-cmpfiltre]").forEach(b =>
    b.addEventListener("click", () => karsilastirDialog(b.dataset.cmpfiltre)));
  $("#detailBody").querySelectorAll("[data-cmptaban]").forEach(b =>
    b.addEventListener("click", () => karsilastirDialog(etkinKip, list[+b.dataset.cmptaban].anahtar)));
  $("#detailBody").querySelectorAll("[data-kyas]").forEach(b =>
    b.addEventListener("click", () => {
      const s = list[+b.dataset.kyas];
      $("#detail").close();
      if(s.tur === "oneri"){ active = s.veri.i; resetTo(active); }
      else altYukle({name: s.adlar[0], picks: s.liste});
    }));
}

/* Dar ekran görünümü: gün gün dikey liste (yapılacaklar 4.1).
   Izgaranın min-width'i 660px; telefonda yana kaydırmadan okunmuyordu.

   ★ Listenin ızgaraya göre zayıf yanı çakışmayı göstermemesi. Onu kabul edip
   geçmek yerine burada çakışma AÇIKÇA hesaplanıyor: aynı gün içinde saatleri
   kesişen iki ders kırmızıyla ve "ÇAKIŞIYOR" etiketiyle işaretleniyor. */
/* ★★ Faz 95 — SIRADAKİ DERS. Telefonda gün listesi Pazartesi'den başlıyordu;
   okulda sorulan soru "şimdi ne var, sıradaki ders nerede". Listenin başında
   bir satır: şu an süren ders ya da bugünün sıradaki dersi, yoksa bir
   sonraki ders günü — saat, bina ve derslikle.
   ⚠️ Araçta akademik takvim YOK (bkz. takvim dosyası notu): tatilde de
   "şimdi" diyebilirdi. Bu yüzden söz "programınıza göre"; bir dersin
   gerçekten yapıldığını iddia etmiyor. Meşgul saatler ders değil, sayılmıyor. */
const GUN_TAM = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

/* ★★ FAZ 189 — BOŞ DERSLİK BULUCU (liste 09.12.2026, madde 1).
   Bir bina ve saat seçiliyor (varsayılan: şimdi); o saatte PROGRAMLI DERSİ
   OLMAYAN derslikler, ne zamana kadar boş oldukları ile listeleniyor.
   Kaynak dönem kataloğu (`/api/bosderslik`, `bos_derslik.py`). ⚠️ Sınav,
   etkinlik, telafi ve kilitli kapı bilinmiyor: "boş" değil "programlı ders
   yok" diyoruz. Seçim bu tarayıcıda (`itucap.bosDerslik`). */
const BOS_DERSLIK_ANAHTAR = "bosDerslik";
function bosDerslikAyar(){
  try{ return JSON.parse(localStorage_get(BOS_DERSLIK_ANAHTAR) || "{}") || {}; }
  catch(_){ return {}; }
}
function bosDerslikSureYazi(dk){
  if(dk >= 60) return `${Math.floor(dk / 60)} sa${dk % 60 ? " " + (dk % 60) + " dk" : ""}`;
  return `${dk} dk`;
}
function bosDerslikSonucHTML(r){
  if(!r || !r.binalar || !r.binalar.length)
    return `<div class="empty">Bu binada derslik bilgisi olan ders bulunmamaktadır.</div>`;
  const ozet = `<p class="meta bdozet">${r.odaToplam} derslikten ${r.bosToplam} tanesinde bu saatte programlı ders yok.</p>`;
  const parca = (t) => `<span>${esc(t)}</span>`;
  return ozet + r.binalar.map(b => {
    const ilansiz = (b.ilansiz || []).length
      ? `<p class="hint bdilansiz">${esc(`Bu binada şu an dersliği ilan edilmemiş ${b.ilansiz.length} ders sürüyor (${
          b.ilansiz.slice(0, 3).join(", ")}${b.ilansiz.length > 3 ? "…" : ""}); boş görünen bir derslik bunlardan biri olabilir.`)}</p>` : "";
    const satirlar = b.bos.length ? `<ul class="bdliste">${b.bos.map(o => {
        const p = o.kadar == null ? [parca("gün sonuna kadar")]
          : [parca(`${hhmm(o.kadar)}'a kadar`), parca(bosDerslikSureYazi(o.sure))];
        if(o.sonraki) p.push(parca(`sonra ${o.sonraki}`));
        if(o.hafta <= 2) p.push(parca("haftada az kullanılıyor, kilitli olabilir"));
        return `<li><b class="mono">${esc(b.kod)} ${esc(o.oda)}</b> <span class="meta">${p.join(" · ")}</span></li>`;
      }).join("")}</ul>`
      : `<p class="meta">${esc(`Bu saatte boş derslik görünmüyor (${b.dolu} derslikte ders var).`)}</p>`;
    return `<section class="bdbina"><h3>${esc(b.kod)}${b.ad ? ` <span class="meta">${esc(b.ad)}</span>` : ""}</h3>
      ${ilansiz}${satirlar}</section>`;
  }).join("");
}
async function bosDerslikDialog(){
  const an = SIMDI();
  const kayit = bosDerslikAyar();
  let binalar = [];
  try{ binalar = (await api("/api/bosderslik", {binalar: true})).binalar || []; }
  catch(err){ openDialog(`<div class="empty">${esc(`Derslik bilgisi okunamadı: ${err.message || err}`)}</div>`); return; }
  /* Hafta sonu ya da gece açılırsa "şimdi" anlamsız: ilk iş günü 10:30. */
  const gun = an.gun <= 5 ? an.gun : 1;
  const dk = an.gun <= 5 && an.dk >= 8 * 60 + 30 && an.dk < 19 * 60 ? an.dk : 10 * 60 + 30;
  const secBina = binalar.some(b => b.kod === kayit.bina) ? kayit.bina : "";
  openDialog(`
    <div class="eyebrow">Kampüs</div>
    <div class="basliksatir">
      <h2>Boş derslik bul</h2>
      ${bilgiDugmeHTML("bdBilgi", "Boş derslik açıklaması")}
    </div>
    ${bilgiKutuHTML("bdBilgi", "Liste dönemin ders programından çıkarılır: seçtiğiniz saatte programlı dersi olmayan derslikler. Sınavlar, etkinlikler, telafi dersleri ve kapısı kilitli derslikler bilinmez; liste bir tahmindir.")}
    <div class="bdform">
      <label class="field"><span>Bina</span>
        <select id="bdBina"><option value="">Tüm binalar</option>${binalar.map(b =>
          `<option value="${esc(b.kod)}"${b.kod === secBina ? " selected" : ""}>${esc(b.kod)}${
            b.ad ? " — " + esc(b.ad) : ""} (${b.oda})</option>`).join("")}</select></label>
      <label class="field"><span>Gün</span>
        <select id="bdGun">${DAYS.map((g, i) => `<option value="${i + 1}"${i + 1 === gun ? " selected" : ""}>${
          esc(GUN_TAM[i])}</option>`).join("")}</select></label>
      <label class="field"><span>Saat</span>
        <input id="bdSaat" type="time" step="300" value="${hhmm(dk)}"></label>
      <label class="field"><span>En az</span>
        <select id="bdEnAz">${[0, 30, 60, 120].map(v => `<option value="${v}"${
          v === (kayit.enAz || 0) ? " selected" : ""}>${v ? bosDerslikSureYazi(v) : "fark etmez"}</option>`).join("")}</select></label>
    </div>
    <div id="bdSonuc" aria-live="polite"><div class="meta">Hesaplanıyor…</div></div>`);
  const ciz = async () => {
    const bina = $("#bdBina").value, enAz = Number($("#bdEnAz").value) || 0;
    const [s, d] = ($("#bdSaat").value || "10:30").split(":").map(Number);
    localStorage_set(BOS_DERSLIK_ANAHTAR, JSON.stringify({bina, enAz}));
    const kutu = $("#bdSonuc");
    try{
      const r = (await api("/api/bosderslik", {gun: Number($("#bdGun").value), dakika: s * 60 + (d || 0),
                                                bina, enAz})).bosDerslik;
      if(kutu && kutu.isConnected) kutu.innerHTML = bosDerslikSonucHTML(r);
    }catch(err){
      if(kutu) kutu.innerHTML = `<div class="empty">${esc(err.message || err)}</div>`;
    }
  };
  ["#bdBina", "#bdGun", "#bdSaat", "#bdEnAz"].forEach(s => $(s).addEventListener("change", ciz));
  ciz();
}

const SIMDI = () => { const t = new Date();
  return {gun: ((t.getDay() + 6) % 7) + 1, dk: t.getHours() * 60 + t.getMinutes(), tarih: t}; };
function siradaki(an){
  const hepsi = picks().flatMap(p => p.sec.meetings.map(m => ({p, m})));
  if(!hepsi.length) return null;
  const bugun = hepsi.filter(x => x.m.day === an.gun).sort((a, b) => a.m.start - b.m.start);
  const suren = bugun.find(x => x.m.start <= an.dk && an.dk < x.m.end);
  if(suren) return {tur: "simdi", ...suren};
  const sonra = bugun.find(x => x.m.start > an.dk);
  if(sonra) return {tur: "sonra", ...sonra, fark: sonra.m.start - an.dk};
  for(let i = 1; i <= 7; i++){
    const g = ((an.gun - 1 + i) % 7) + 1;
    const o = hepsi.filter(x => x.m.day === g).sort((a, b) => a.m.start - b.m.start)[0];
    if(o) return {tur: "ileri", ...o, gun: g};
  }
  return null;
}
function siradakiHTML(an){
  const s = siradaki(an);
  if(!s) return "";
  /* ★ Faz 143 — tatilde, final döneminde ya da dönem dışında "sıradaki
     ders" demek yanlış olurdu: takvim cümlesi yazılıyor. */
  const durum = takvimDurumu(an.tarih);
  if(durum && durum.tur !== "ders")
    return `<div class="siradaki takvimde" title="İTÜ akademik takvimine göre">${esc(durum.metin)}</div>`;
  const yer = s.p.sec.online ? "çevrimiçi" : yerYazi(s.m);
  const ders = `<b class="mono">${esc(s.p.cand.course)}</b> · <span class="yer">${esc(yer)}</span>`;
  const sure = (dk) => dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa ${dk % 60 ? (dk % 60) + " dk" : ""}`.trim();
  const metin = s.tur === "simdi"
      ? `Şimdi: ${ders} · bitiş ${hhmm(s.m.end)}`
      : s.tur === "sonra"
      ? `Sıradaki: ${hhmm(s.m.start)} ${ders} (${sure(s.fark)} sonra)`
      : `Bugün başka ders yok. ${GUN_TAM[s.gun - 1] || ""} ilk ders: ${hhmm(s.m.start)} ${ders}`;
  return `<div class="siradaki" title="${takvimDurumu(an.tarih) ? "Programınıza ve İTÜ akademik takvimine göre; telafi dersleri bilinmiyor" : "Programınıza göre; bu dönemin akademik takvimi araçta bulunmadığından tatil ve sınav haftaları bilinmiyor"}">${metin}</div>`;
}

/* Sayfa açık kaldıkça yalnız bu satır tazeleniyor (dakikada bir); liste
   baştan çizilmiyor — dokunuş ve odak bozulmasın. */
setInterval(() => {
  const el = document.querySelector("#daylist .siradaki");
  if(el) el.outerHTML = siradakiHTML(SIMDI());
}, 60000);

/* ★★ FAZ 157 — TELEFONDA GÜNE ATLA. Gün listesi telefonda alt alta beş
   gün; dolu bir haftada sayfa ~4000px ve perşembeye inmek için uzun bir
   kaydırma gerekiyordu, nerede olduğunu gösteren bir şey de yoktu. Listenin
   üstünde yapışkan bir gün şeridi: her gün ders sayısıyla, bugün işaretli,
   kaydırdıkça bulunduğun gün seçili. Masaüstünde ızgara var, şerit yok. */
function gunAtlaHTML(byDay){
  const bugun = SIMDI().gun;
  return `<nav class="gunatla" aria-label="Güne git">${DAYS.map((g, i) => {
    const n = (byDay[i + 1] || []).filter(x => !x.busy).length;
    return `<button type="button" data-gun="${i + 1}"${i + 1 === bugun ? " data-bugun" : ""}
      aria-label="${GUN_TAM[i]}: ${n ? n + " ders" : "boş"}${i + 1 === bugun ? ", bugün" : ""}">
      <span>${g}</span><small>${n || "–"}</small></button>`;
  }).join("")}</nav>`;
}
let gunGozcu = null;
function gunAtlaBagla(box){
  const serit = box.querySelector(".gunatla");
  if(!serit) return;
  const sec = gun => serit.querySelectorAll("[data-gun]").forEach(b =>
    b.toggleAttribute("aria-current", +b.dataset.gun === gun));
  serit.querySelectorAll("[data-gun]").forEach(b => b.addEventListener("click", () => {
    const hedef = box.querySelector("#gun" + b.dataset.gun);
    if(!hedef) return;
    sec(+b.dataset.gun);
    /* ⚠️ `scrollIntoView` değil (Faz 48 sınıf testi): hedef bu açık
       görünümün içinde, konumu şeridin yüksekliği kadar yukarıdan. */
    scrollTo({top: hedef.getBoundingClientRect().top + scrollY - serit.offsetHeight,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  }));
  /* Kaydırdıkça: şeridin hemen altındaki gün seçili. */
  if(gunGozcu) gunGozcu.disconnect();
  if(!("IntersectionObserver" in window)) return;
  /* ⚠️ Gözcü yalnız DURUMU DEĞİŞEN bölümleri bildiriyor; seçim, şu an
     bantta olanların en üsttekinden (yoksa son girenden değil). */
  const bantta = new Set();
  gunGozcu = new IntersectionObserver(girdiler => {
    girdiler.forEach(g => g.isIntersecting ? bantta.add(g.target) : bantta.delete(g.target));
    const ust = [...bantta].sort((a, b) =>
      a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
    if(ust) sec(+ust.id.slice(3));
  }, {rootMargin: "-80px 0px -60% 0px"});
  box.querySelectorAll("section[id^='gun']").forEach(s => gunGozcu.observe(s));
}

function renderDayList(){
  const box = $("#daylist");
  if(!box) return;
  const byDay = {};
  picks().forEach(p => p.sec.meetings.forEach(m => {
    (byDay[m.day] = byDay[m.day] || []).push({p, m});
  }));
  /* ★★ FAZ 56 — MEŞGUL SAATLER TELEFONDA DA. Izgara onları çiziyordu, bu
     liste çizmiyordu: vitrin verisinde cuma 13:30–17:30 "staj" masaüstünde
     taralı bir bloktu, telefonda cuma "boş" yazıyordu. Aynı veri iki
     biçimde iki farklı şey söylüyordu — bu repoda ölçülmüş bir hata sınıfı.
     Meşgul saatle kesişen ders ÇAKIŞMA sayılıyor (elle eklenen ders oraya
     düşebilir; ızgarada o hücreyi ders örtüyor, burada ikisi de görünüyor). */
  (DATA.busy || []).filter(b => b.ok).forEach(b => {
    (byDay[b.day] = byDay[b.day] || []).push({busy: b, m: {start: b.start, end: b.end}});
  });
  let out = "";
  for(let d=1; d<=5; d++){
    const items = (byDay[d] || []).sort((a,b) => a.m.start - b.m.start);
    // Çakışma: aynı gündeki her çift için aralık kesişimi. İki meşgul
    // saatin kesişmesi bir ders çakışması değil — en az biri ders olmalı.
    const clash = new Set();
    for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++){
      if(items[i].busy && items[j].busy) continue;
      if(items[i].m.start < items[j].m.end && items[j].m.start < items[i].m.end){
        clash.add(i); clash.add(j);
      }
    }
    out += `<section id="gun${d}"><h3>${DAYS[d-1]}${d === SIMDI().gun ? ` <span class="bugun">bugün</span>` : ""}</h3>`;
    out += items.length ? items.map((it,i) => it.busy
      ? `<button class="row mesgul${clash.has(i) ? " clash" : ""}"
           data-busy="${esc(it.busy.raw)}" title="Kaldırmak için dokununuz">
           <span><b>${esc(it.busy.label || "meşgul")}</b>
             <small class="mono">${hhmm(it.m.start)}–${hhmm(it.m.end)} · ders yerleştirilmez</small></span>
           ${clash.has(i) ? '<span class="warn">çakışıyor</span>' : ""}
         </button>`
      : `<button class="row${clash.has(i) ? " clash" : ""}${
         it.p.sec.online ? " online" : ""}${
         kilitliMi(it.p.cand.course, it.p.sec.crn) ? " kilit" : ""}"
         data-role="${it.p.cand.role}"
         data-course="${esc(it.p.cand.course)}"
         style="${tonStil(it.p.cand.course, it.p.cand.role)}" ${drOz(it.p.cand.course, it.p.cand.role)}>
         <span><b class="mono">${esc(it.p.cand.course)}</b>
           ${kilitliMi(it.p.cand.course, it.p.sec.crn)
             ? `<span class="kilitim" role="img"
                  aria-label="${esc(kilitBaslik(it.p.cand.course))}"
                  style="position:static;display:inline-block;
                  vertical-align:-1px;margin-left:4px">${KILIT_SVG}</span>` : ""}
           ${it.p.cand.name ? `<span class="blkad">${esc(it.p.cand.name)}</span>` : ""}
           <small class="mono">${hhmm(it.m.start)}–${hhmm(it.m.end)}
             ${it.p.sec.online ? "çevrimiçi ⌂"
               : `<span class="yer" title="${esc(yerBaslik(it.m))}">${
                    esc(yerYazi(it.m))}</span>`}
             · ${esc(it.p.sec.crn)}${yerDurumu(it.p.sec)}${gecisNotu(it.p, it.m)}</small></span>
         ${clash.has(i) ? '<span class="warn">çakışıyor</span>' : ""}
       </button>`).join("")
      : `<div class="none">boş</div>`;
    out += `</section>`;
  }
  box.innerHTML = siradakiHTML(SIMDI()) + gunAtlaHTML(byDay) + out;
  gunAtlaBagla(box);
  box.querySelectorAll(".row[data-course]").forEach(el =>
    bind(el, () => courseDialog(el.dataset.course)));
  box.querySelectorAll(".row[data-busy]").forEach(el =>
    bind(el, () => busyDialog(null, null, el.dataset.busy)));
}

/* ---------- ★★ FAZ 150 — FİNAL SINAVLARI ----------
   Kaynak: OBS /public/FinalTakvimi (herkese açık, CRN bazında). Sınav ŞUBEYE
   bağlı: aynı dersin iki şubesinin finali farklı gün olabiliyor, o yüzden
   liste seçili CRN'den okunuyor ve şube değişince kendiliğinden değişiyor.
   ⚠️ Yer çoğu derste "İlgili Bölümce Açıklanacak" — yer adı gibi
   basılmıyor; "yer bölümce duyurulacak" yazıyor. Sınavı listede olmayan ders
   ayrıca adıyla söyleniyor: "finali yok" demiyoruz (proje, staj, henüz
   ilan edilmemiş olabilir); "takvimde bulunmuyor" diyoruz. */
const FINAL_TARIH = (iso) => new Date(iso + "T12:00:00");
function finalGunu(iso){
  const d = FINAL_TARIH(iso);
  return {gun: d.getDate(),
          ay: d.toLocaleDateString("tr-TR", {month: "short"}).replace(".", ""),
          hafta: GUN_TAM[(d.getDay() + 6) % 7]};
}
function finalSatirlari(){
  return picks().flatMap(p => (p.sec.finals || []).map(f => ({p, f})))
    .sort((a, b) => a.f.date.localeCompare(b.f.date) || a.f.start - b.f.start);
}
function renderFinaller(){
  const el = $("#finalBody");
  if(!el) return;
  const oz = DATA.finalOzet;
  const ps = picks();
  if(!oz || !ps.length){ el.hidden = true; el.innerHTML = ""; return; }
  const satir = finalSatirlari();
  const eksik = ps.filter(p => !(p.sec.finals || []).length);
  const gunSay = {};
  satir.forEach(x => gunSay[x.f.date] = (gunSay[x.f.date] || 0) + 1);
  const bugun = new Date(); bugun.setHours(12, 0, 0, 0);
  const ilk = satir.find(x => FINAL_TARIH(x.f.date) >= bugun);
  const kalan = ilk ? Math.round((FINAL_TARIH(ilk.f.date) - bugun) / 864e5) : null;
  const aralik = satir.length
    ? (() => { const a = finalGunu(satir[0].f.date), b = finalGunu(satir[satir.length - 1].f.date);
        return a.gun === b.gun && a.ay === b.ay ? `${a.gun} ${a.ay}` : `${a.gun} ${a.ay} – ${b.gun} ${b.ay}`; })()
    : "";
  let onceki = "";
  el.hidden = false;
  el.innerHTML = `
    <div class="finalust">
      <h3 id="finalBaslik">Final sınavları</h3>
      <span class="finalmeta">${satir.length
        ? `<span class="mono">${satir.length}</span> sınav · ${esc(aralik)}${
            kalan !== null ? ` · ilki <b>${kalan === 0 ? "bugün" : kalan === 1 ? "yarın"
              : `<span class="mono">${kalan}</span> gün sonra`}</b>` : ""}`
        : "programdaki şubelerin sınavı takvimde bulunmamaktadır"}</span>
    </div>
    ${satir.length ? `<ol class="finalliste">${satir.map(({p, f}) => {
      const g = finalGunu(f.date), yeniGun = f.date !== onceki;
      onceki = f.date;
      return `<li class="finalsatir${yeniGun ? "" : " aynigun"}">
        <span class="finaltarih" aria-hidden="${yeniGun ? "false" : "true"}">${yeniGun
          ? `<b class="mono">${g.gun}</b><span>${esc(g.ay)}</span>` : ""}</span>
        <span class="finalne">
          <span class="finalkod"><b class="mono">${esc(p.cand.course)}</b>${
            p.cand.name ? `<span class="finalad">${esc(p.cand.name)}</span>` : ""}${
            f.kind === "ek" ? ` <span class="chip">ek sınav</span>` : ""}</span>
          <span class="finalyer"><span class="sr-only">${g.gun} ${esc(g.ay)}, </span>${
            esc(g.hafta)} · <span class="mono">${hhmm(f.start)}–${hhmm(f.end)}</span> · ${
            f.place ? esc(f.place) : `<span class="finaltba">yer bölümce duyurulacak</span>`}${
            gunSay[f.date] > 1 && yeniGun ? ` · <span class="finalayni">aynı gün
              <span class="mono">${gunSay[f.date]}</span> sınav</span>` : ""}</span>
        </span>
      </li>`;
    }).join("")}</ol>` : ""}
    ${eksik.length ? `<div class="finaleksik">Final takviminde bulunmayan: ${eksik.map(p =>
      `<b class="mono">${esc(p.cand.course)}</b>`).join(", ")} (sınav ilan edilmemiş ya da
      dersin finali olmayabilir).</div>` : ""}
    <div class="finalkaynak">Kaynak: İTÜ OBS final sınav takvimi${oz.fetched
      ? ` · <span class="mono">${esc(oz.fetched.slice(0, 10).split("-").reverse().join("."))}</span>
        tarihinde alındı` : ""}. Yer ve saat değişebilir; sınav öncesinde OBS'den doğrulayınız.
      “Takvime aktar” sınavları da ekler.</div>`;
}

/* ★ FAZ 162 — Haftalık efor ve ders dışı zaman bütçesi (ders + AKTS tahmini bireysel çalışma + meşgul). */
function eforButcesi(){
  const ps = picks();
  if(!ps.length) return "";
  const dersDk = ps.reduce((a, p) => a + (p.sec.meetings || []).reduce(
    (b, m) => b + Math.max(0, (m.end || 0) - (m.start || 0)), 0), 0);
  const dersSa = +(dersDk / 60).toFixed(1);
  const akts = ps.reduce((a, p) => a + (p.cand.ects || (p.cand.credits || 0) * 1.75), 0);
  /* Bologna 1 AKTS ≈ 25–30 sa / 14 hafta ≈ 1.8 sa/hafta toplam emek; ders saati düşülür. */
  const bireyselSa = Math.max(0, +(akts * 1.8 - dersSa).toFixed(1));
  const mesgulDk = (DATA.busy || []).filter(b => b.ok)
    .reduce((a, b) => a + Math.max(0, (b.end || 0) - (b.start || 0)), 0);
  const mesgulSa = +(mesgulDk / 60).toFixed(1);
  const toplamSa = +(dersSa + bireyselSa + mesgulSa).toFixed(1);
  const tavan = Math.max(56, toplamSa);
  const yuzde = (x) => ((x / tavan) * 100).toFixed(1);
  return `<details class="eforbutce">
    <summary><span>Haftalık efor bütçesi</span><b class="mono">≈ ${toplamSa} sa/hf</b></summary>
    <div class="eforbar" role="img" aria-label="Haftalık efor: ${dersSa} saat ders, yaklaşık ${bireyselSa} saat bireysel çalışma, ${mesgulSa} saat meşgul">
      <i class="ef-ders" style="width:${yuzde(dersSa)}%"></i>
      <i class="ef-bireysel" style="width:${yuzde(bireyselSa)}%"></i>
      <i class="ef-mesgul" style="width:${yuzde(mesgulSa)}%"></i>
    </div>
    <div class="eforlej">
      <span><span>Ders saati (programdan)</span><b class="mono">${dersSa} sa</b></span>
      <span><span title="Bologna 1 AKTS ≈ 25 saat / 14 hafta hesabından tahmindir">Bireysel çalışma (≈ AKTS)</span><b class="mono">≈ ${bireyselSa} sa</b></span>
      ${mesgulSa ? `<span><span>Meşgul saatler (iş / staj)</span><b class="mono">${mesgulSa} sa</b></span>` : ""}
    </div>
    ${toplamSa > 55 ? `<div class="eforuyari">Haftalık toplam yük 55 saati aşmaktadır; dönem yoğun geçebilir.</div>` : ""}
  </details>`;
}

/* ★★ FAZ 170 — DEVAM TAKİBİ.
   Kullanıcı 03.12.2026: "can you also add a section for manually keeping
   course attendance and what their percentages are".

   * Dersler: KAYDEDİLEN program (öğrencinin gerçekten kaydolduğu şey);
     kaydedilmemişse haftalık programdaki dersler, bunu söyleyerek.
   * Oturumlar AKADEMİK TAKVİMDEN (Faz 143): dönem başı → sonu, tatiller
     düşülüyor, şubenin her haftalık toplantısı bir oturum. Takvimi
     bilinmeyen dönemde sayaç kipi: 14 hafta × haftalık toplantı.
   * Her oturum: işaretsiz → geldim → gelmedim → yapılmadı → işaretsiz.
     İşaretsiz geçmiş oturum oranı ETKİLEMEZ (tahmin yok) ama sayılıp
     söyleniyor. "Yapılmadı" toplamdan düşüyor.
   * Sınır: İTÜ lisans yönetmeliği — derslere %70, laboratuvar/atölye gibi
     uygulamalı derslere %80 (kodu …L ile bitenler varsayılan %80). Öğretim
     üyesi farklı koşul ilan edebildiği için ders başına değiştirilebilir.
   * Hak = ⌊toplam × (1 − sınır)⌋; gelmedim > hak ise devam koşulu artık
     sağlanamaz → VF riski. Renk tek işaret değil; sözcük de yazıyor.
   * Kayıt yalnız tarayıcıda: `itucap.devam` = {dönem: {ders: {esik, d:
     {"YYYY-AA-GG#i": "g"|"y"|"i"}, g, y}}}. Ders anahtarı KOD (şube
     değişse de kayıt kalsın). */
const DEVAM_HAFTA = 14;                 // takvim yoksa İTÜ yarıyılı
const DEVAM_SIRA = ["", "g", "y", "i"];
const DEVAM_AD = {"": "işaretlenmedi", g: "geldim", y: "gelmedim", i: "yapılmadı"};
let DEVAM_KAYIT = (() => {
  try{ const o = JSON.parse(localStorage_get("devam") || "{}"); return o && typeof o === "object" ? o : {}; }
  catch(e){ return {}; }
})();
function devamKaydet(){ localStorage_set("devam", JSON.stringify(DEVAM_KAYIT)); }
function devamDersKaydi(ders, yaz){
  const t = DATA.term || "donemsiz";
  const donem = DEVAM_KAYIT[t] || (yaz ? (DEVAM_KAYIT[t] = {}) : {});
  const k = donem[ders] || (yaz ? (donem[ders] = {d: {}}) : {d: {}});
  if(!k.d) k.d = {};
  return k;
}
const devamLab = kod => /\d{3}[A-Z]?L$/.test(String(kod).replace(/\s+/g, ""));
const devamIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${
  String(d.getDate()).padStart(2, "0")}`;
function devamBugunIso(){ return devamIso(new Date()); }
/** Dersin dönemdeki oturumları (takvim yoksa null). */
function devamOturumlari(sec){
  const tk = AKADEMIK_TAKVIM[DATA.term];
  if(!tk || !(sec.meetings || []).length) return null;
  const out = [], son = tarihG(tk.son);
  for(let d = tarihG(tk.bas); d <= son; d.setDate(d.getDate() + 1)){
    const iso = devamIso(d);
    if((tk.tatil || []).some(([a, b]) => iso >= a && iso <= b)) continue;
    const gun = (d.getDay() + 6) % 7 + 1;          // 1 = Pazartesi
    sec.meetings.forEach((m, i) => { if(m.day === gun) out.push({k: `${iso}#${i}`, iso, m}); });
  }
  return out;
}
function devamDersleri(){
  const kayitli = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  if(kayitli.length){
    const liste = kayitli.map(p => findSection(p.course, p.crn)).filter(Boolean)
      .map(h => ({cand: h.cand, sec: h.sec}));
    if(liste.length) return {kaynak: "kayitli", liste};
  }
  return {kaynak: "program", liste: picks().filter(p => !p.sec.busy)};
}
function devamHesap(p){
  const ders = p.cand.course, kayit = devamDersKaydi(ders, false);
  const esik = kayit.esik || (devamLab(ders) ? 80 : 70);
  const ot = devamOturumlari(p.sec);
  const bugun = devamBugunIso();
  let g = 0, y = 0, iptal = 0, bos = 0, toplam, gecmis = 0;
  if(ot){
    ot.forEach(o => {
      const s = kayit.d[o.k] || "";
      if(s === "i"){ iptal++; return; }
      if(o.iso > bugun) return;
      gecmis++;
      if(s === "g") g++; else if(s === "y") y++; else bos++;
    });
    toplam = ot.length - iptal;
  }else{
    g = kayit.g || 0; y = kayit.y || 0;
    toplam = DEVAM_HAFTA * Math.max(1, (p.sec.meetings || []).length);
  }
  const hak = Math.floor(toplam * (100 - esik) / 100 + 1e-9);
  const kalan = hak - y;
  const oran = g + y ? Math.round(100 * g / (g + y)) : null;
  const durum = kalan < 0 ? "asti" : kalan <= 1 && hak > 0 ? "sinir" : "iyi";
  return {ders, esik, ot, g, y, iptal, bos, toplam, gecmis, hak, kalan, oran, durum};
}
const DEVAM_DURUM = {iyi: "yolunda", sinir: "sınırda", asti: "sınır aşıldı"};
function devamOturumEtiket(o){
  const d = tarihG(o.iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`;
}
function devamOturumAria(o, s){
  const d = tarihG(o.iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_TAM[(d.getDay() + 6) % 7]} ${
    hhmm(o.m.start)}: ${DEVAM_AD[s]}`;
}
function devamKart(p){
  const h = devamHesap(p), kayit = devamDersKaydi(h.ders, false);
  const bugun = devamBugunIso();
  const esikSec = [50, 60, 70, 75, 80, 85, 90, 100].map(v =>
    `<option value="${v}"${v === h.esik ? " selected" : ""}>%${v}${
      v === 70 ? " · teorik" : v === 80 ? " · uygulama" : ""}</option>`).join("");
  const kullanilan = Math.min(h.y, h.hak);
  const olcek = h.hak ? Math.min(100, Math.round(100 * h.y / h.hak)) : (h.y ? 100 : 0);
  const coklu = (p.sec.meetings || []).length > 1 &&
    new Set(p.sec.meetings.map(m => m.day)).size < p.sec.meetings.length;
  return `<article class="devamkart ${h.durum}" data-ders="${esc(h.ders)}">
    <div class="devamust"><b class="mono">${esc(h.ders)}</b>
      <span class="devamad">${esc(p.cand.name || "")}</span>
      <label class="devamesik"><span>Sınır</span>
        <select data-devam-esik="${esc(h.ders)}" aria-label="${esc(h.ders)} devam sınırı">${esikSec}</select></label>
    </div>
    <div class="devamorta">
      <b class="mono devamoran">${h.oran === null ? "—" : DIL === "en" ? h.oran + "%" : "%" + h.oran}</b>
      <span class="devamdurum${h.g + h.y ? "" : " bos"}">${h.g + h.y ? DEVAM_DURUM[h.durum] : "henüz işaret yok"}</span>
    </div>
    <div class="devamsay"><span><b class="mono">${h.g}</b> <span>geldi</span></span>
      <span aria-hidden="true">·</span><span><b class="mono">${h.y}</b> <span>gelmedi</span></span>${
      h.bos ? `<span aria-hidden="true">·</span><span><b class="mono">${h.bos}</b> <span>işaretlenmedi</span></span>` : ""}${
      h.iptal ? `<span aria-hidden="true">·</span><span><b class="mono">${h.iptal}</b> <span>yapılmadı</span></span>` : ""}
    </div>
    <div class="devamolcek" role="img" aria-label="devamsızlık hakkı ${kullanilan} / ${h.hak}"><i style="width:${olcek}%"></i></div>
    <div class="devamhak"><span>Kullanılan devamsızlık hakkı</span>
      <span><b class="mono">${kullanilan}</b> / <b class="mono">${h.hak}</b></span>
      <span aria-hidden="true">·</span>${h.kalan < 0
        ? `<span class="fazla"><b class="mono">${-h.kalan}</b> <span>fazla — VF riski</span></span>`
        : `<span><b class="mono">${h.kalan}</b> <span>hak kaldı</span></span>`}
      <span aria-hidden="true">·</span><span><b class="mono">${h.toplam}</b> <span>ders</span></span>
    </div>
    ${h.ot ? `<ol class="devamot" aria-label="${esc(h.ders)} oturumları">${h.ot.map(o => {
      const s = kayit.d[o.k] || "", gelecek = o.iso > bugun && s !== "i";
      return `<li><button type="button" class="${s}" data-devam-ot="${o.k}"
        ${gelecek ? "disabled" : ""} aria-label="${esc(devamOturumAria(o, s))}"
        title="${esc(devamOturumAria(o, s))}">${esc(devamOturumEtiket(o))}${
          coklu ? `<br>${hhmm(o.m.start)}` : ""}</button></li>`;
    }).join("")}</ol>
    ${h.bos ? `<div class="devamaltrac"><button type="button" class="ghost mini"
      data-devam-hepsi="${esc(h.ders)}">İşaretsizleri “geldim” say</button></div>` : ""}`
    : `<div class="devamsayac">
        <span class="adim"><span>Geldi</span>
          <button type="button" class="ghost mini" data-devam-say="g-" aria-label="geldi bir azalt">−</button>
          <b class="mono">${h.g}</b>
          <button type="button" class="ghost mini" data-devam-say="g+" aria-label="geldi bir artır">+</button></span>
        <span class="adim"><span>Gelmedi</span>
          <button type="button" class="ghost mini" data-devam-say="y-" aria-label="gelmedi bir azalt">−</button>
          <b class="mono">${h.y}</b>
          <button type="button" class="ghost mini" data-devam-say="y+" aria-label="gelmedi bir artır">+</button></span>
      </div>`}
  </article>`;
}
function devamBugunHTML(liste){
  const tk = AKADEMIK_TAKVIM[DATA.term];
  if(!tk) return "";
  const bugun = devamBugunIso();
  if(bugun < tk.bas || bugun > tk.son) return "";
  const satir = [];
  liste.forEach(p => (devamOturumlari(p.sec) || []).filter(o => o.iso === bugun)
    .forEach(o => satir.push({p, o})));
  satir.sort((a, b) => a.o.m.start - b.o.m.start);
  const d = tarihG(bugun);
  const baslik = `<h3>Bugün · ${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_TAM[(d.getDay() + 6) % 7]}</h3>`;
  if(!satir.length) return `<div class="devambugun">${baslik}<span class="bos">Bugün dersiniz yok.</span></div>`;
  return `<div class="devambugun">${baslik}${satir.map(({p, o}) => {
    const s = devamDersKaydi(p.cand.course, false).d[o.k] || "";
    const dugme = (v, ad) => `<button type="button" class="ghost mini" aria-pressed="${s === v}"
      data-devam-bugun="${v}" data-ders="${esc(p.cand.course)}" data-ot="${o.k}">${ad}</button>`;
    return `<div class="devamsatir"><span class="ne"><b class="mono">${esc(p.cand.course)}</b>
        <span class="saat mono">${hhmm(o.m.start)}–${hhmm(o.m.end)}</span></span>
      <span class="devamsec" role="group" aria-label="${esc(p.cand.course)} bugün">${
        dugme("g", "Geldim")}${dugme("y", "Gelmedim")}${dugme("i", "Yapılmadı")}</span></div>`;
  }).join("")}</div>`;
}
function renderDevam(){
  const sec = $("#devamSection");
  if(!sec) return;
  const {kaynak, liste} = devamDersleri();
  const gizli = !liste.length;
  if(sec.hidden !== gizli){
    sec.hidden = gizli;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(gizli){ $("#devamBody").innerHTML = ""; $("#devamBugun").innerHTML = ""; return; }
  const takvim = !!AKADEMIK_TAKVIM[DATA.term];
  $("#devamKaynak").innerHTML = (kaynak === "kayitli"
      ? `<span>Kaydedilen programdaki dersler.</span>`
      : `<span>Kaydedilmiş program yok; haftalık programdaki dersler gösteriliyor.</span>`)
    + (takvim ? "" : ` <span>Bu dönemin akademik takvimi bilinmediği için sayaç kullanılıyor.</span>`
       + takvimEksikNotu());
  $("#devamBugun").innerHTML = devamBugunHTML(liste) + (takvim ? `
    <div class="devamlejant"><span>Tarihe dokununca sırayla:</span>
      <span><i class="ornek g" aria-hidden="true"></i><span>geldim</span></span>
      <span><i class="ornek y" aria-hidden="true"></i><span>gelmedim</span></span>
      <span><i class="ornek i" aria-hidden="true"></i><span>yapılmadı</span></span>
      <span><i class="ornek" aria-hidden="true"></i><span>işaretlenmedi</span></span></div>` : "");
  $("#devamBody").innerHTML = liste.map(devamKart).join("");
}
/* Tek dinleyici: kart her çizimde yeniden kuruluyor. Odak, çizimden sonra
   aynı düğmeye geri konuyor (klavyeyle art arda işaretlenebilsin). */
function devamOdakGeri(sec){
  if(!sec) return;
  const el = document.querySelector(sec);
  if(el) el.focus();
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("#devamSection button");
  if(!b) return;
  const kart = b.closest("[data-ders]");
  const ders = b.dataset.ders || (kart && kart.dataset.ders);
  if(!ders) return;
  const k = devamDersKaydi(ders, true);
  let odak = null;
  if(b.dataset.devamOt){
    const s = k.d[b.dataset.devamOt] || "";
    const yeni = DEVAM_SIRA[(DEVAM_SIRA.indexOf(s) + 1) % DEVAM_SIRA.length];
    if(yeni) k.d[b.dataset.devamOt] = yeni; else delete k.d[b.dataset.devamOt];
    odak = `#devamBody [data-ders="${CSS.escape(ders)}"] [data-devam-ot="${b.dataset.devamOt}"]`;
  }else if(b.dataset.devamBugun){
    const v = b.dataset.devamBugun;
    if(k.d[b.dataset.ot] === v) delete k.d[b.dataset.ot]; else k.d[b.dataset.ot] = v;
    odak = `#devamBugun [data-ders="${CSS.escape(ders)}"][data-devam-bugun="${v}"]`;
  }else if(b.dataset.devamHepsi){
    const p = devamDersleri().liste.find(x => x.cand.course === ders);
    const bugun = devamBugunIso();
    ((p && devamOturumlari(p.sec)) || []).forEach(o => {
      if(o.iso <= bugun && !k.d[o.k]) k.d[o.k] = "g";
    });
  }else if(b.dataset.devamSay){
    const [alan, yon] = [b.dataset.devamSay[0], b.dataset.devamSay[1]];
    k[alan] = Math.max(0, (k[alan] || 0) + (yon === "+" ? 1 : -1));
    odak = `#devamBody [data-ders="${CSS.escape(ders)}"] [data-devam-say="${b.dataset.devamSay}"]`;
  }else return;
  devamKaydet();
  renderDevam();
  devamOdakGeri(odak);
});
document.addEventListener("change", ev => {
  const s = ev.target.closest && ev.target.closest("#devamSection [data-devam-esik]");
  if(!s) return;
  const ders = s.dataset.devamEsik;
  devamDersKaydi(ders, true).esik = Number(s.value);
  devamKaydet();
  renderDevam();
  devamOdakGeri(`#devamBody [data-devam-esik="${CSS.escape(ders)}"]`);
});

/* ★★ FAZ 178 — HAFTALIK ÇALIŞMA VE MATERYALLER.
   Kaydedilen programdaki (yoksa haftalık programdaki) dersler için hafta hafta
   görsel, dosya, konu ve çalışma notu düzenleme alanı.
   * Metin/meta: `itucap.haftalikCalisma` (localStorage + user_kv).
   * İkili görsel/dosya içeriği: `IndexedDB("itucap_materyal")` (+ `make app` yerelde
     SQLite `course_material` tablosu; `localStorage` 5 MB sınırını şişirmez).
   * Güvenlik: SVG görseller HTML/IMG olarak gömülmez (`belge` indirilir), tüm
     dosya adları ve metinler `esc()` ile kaçar. */
const CALISMA_TEK_SINIR = 10 * 1024 * 1024;
const CALISMA_BOLUMLERI = [
  {no: 0, kod: "genel", ad: "Genel / İzlence"},
  ...Array.from({length: 14}, (_, i) => ({no: i + 1, kod: "h" + (i + 1), ad: `${i + 1}. Hafta`})),
  {no: 15, kod: "vize", ad: "Vize hazırlık"},
  {no: 16, kod: "final", ad: "Final hazırlık"},
];
const CALISMA_ETIKETLER = {
  not: "Ders notu",
  tahta: "Tahta / Slayt",
  odev: "Ödev / Lab",
  cikmis: "Çıkmış soru",
  ozet: "Özet",
};
const CALISMA_DURUMLAR = {
  yok: "başlanmadı",
  calisildi: "çalışıldı ✓",
  tekrar: "tekrar et",
};
const CALISMA_TUR_AD = {
  gorsel: "görsel",
  pdf: "pdf",
  metin: "metin",
  slayt: "slayt",
  arsiv: "arşiv",
  belge: "belge",
};
const CALISMA_GORSEL_UZ = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"]);
const CALISMA_METIN_UZ = new Set([
  "txt", "md", "markdown", "py", "c", "cpp", "cc", "h", "hpp", "java", "js", "ts",
  "tsx", "jsx", "json", "csv", "sql", "toml", "yaml", "yml", "sh", "m", "r", "tex",
  "ini", "cfg", "log",
]);
const CALISMA_SLAYT_UZ = new Set(["ppt", "pptx", "key", "odp", "doc", "docx", "odt", "xls", "xlsx", "ods"]);
const CALISMA_ARSIV_UZ = new Set(["zip", "rar", "7z", "tar", "gz", "tgz"]);
let CALISMA_META = null;
function calismaDonemAnahtari(){
  return (typeof DATA !== "undefined" && DATA && DATA.term) ? String(DATA.term) : "aktif";
}
function boyutFormatla(bayt){
  const n = Math.max(0, Number(bayt) || 0);
  if(n < 1024) return `${n} B`;
  if(n < 1048576) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
function dosyaTuruBelirle(ad, mime){
  const kucukAd = String(ad || "").trim().toLowerCase();
  const nokta = kucukAd.lastIndexOf(".");
  const uz = nokta >= 0 ? kucukAd.slice(nokta + 1) : "";
  const m = String(mime || "").trim().toLowerCase();
  if(uz === "svg" || m.includes("svg")) return "belge";
  if(CALISMA_GORSEL_UZ.has(uz) || (m.startsWith("image/") && !m.includes("svg"))) return "gorsel";
  if(uz === "pdf" || m === "application/pdf") return "pdf";
  if(CALISMA_METIN_UZ.has(uz) || m.startsWith("text/")) return "metin";
  if(CALISMA_SLAYT_UZ.has(uz)) return "slayt";
  if(CALISMA_ARSIV_UZ.has(uz)) return "arsiv";
  return "belge";
}
function calismaHaftaAraliklari(term){
  if(typeof AKADEMIK_TAKVIM === "undefined") return {};
  const tk = AKADEMIK_TAKVIM[term || calismaDonemAnahtari()];
  if(!tk || !tk.bas || !tk.son || typeof tarihG !== "function") return {};
  const out = {};
  const sonSinir = tarihG(tk.son);
  const bugun = gunKodu(new Date());
  const tatilMi = iso => (tk.tatil || []).some(([a, b]) => iso >= a && iso <= b);
  let no = 1;
  for(let pzt = tarihG(tk.bas); pzt <= sonSinir && no <= 14; pzt.setDate(pzt.getDate() + 7)){
    let acikGun = 0;
    let ilkAcik = null, sonAcik = null;
    for(let i = 0; i < 5; i++){
      const g = new Date(pzt); g.setDate(pzt.getDate() + i);
      if(g > sonSinir) break;
      const iso = gunKodu(g);
      if(!tatilMi(iso)){
        acikGun++;
        if(!ilkAcik) ilkAcik = iso;
        sonAcik = iso;
      }
    }
    if(!acikGun) continue;
    const cum = new Date(pzt); cum.setDate(pzt.getDate() + 4);
    const basIso = gunKodu(pzt);
    const sonIso = cum <= sonSinir ? gunKodu(cum) : sonAcik;
    out[no] = {
      bas: basIso,
      son: sonIso,
      yazi: typeof aralikYazi === "function" ? aralikYazi(basIso, sonIso) : `${basIso}–${sonIso}`,
      buHafta: bugun >= basIso && bugun <= sonIso,
    };
    no++;
  }
  return out;
}
function calismaMetaOku(){
  if(CALISMA_META) return CALISMA_META;
  try{
    const o = JSON.parse(localStorage_get("haftalikCalisma") || "{}");
    CALISMA_META = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }catch(e){ CALISMA_META = {}; }
  return CALISMA_META;
}
function calismaMetaKaydet(){
  localStorage_set("haftalikCalisma", JSON.stringify(calismaMetaOku()));
}
function calismaHaftaKaydi(ders, haftaNo, yaz){
  const tum = calismaMetaOku();
  const d = calismaDonemAnahtari();
  const hk = String(Number(haftaNo) || 0);
  const donem = tum[d] || (yaz ? (tum[d] = {}) : null);
  if(!donem) return {durum: "yok", konu: "", not: "", dosyalar: []};
  const dk = donem[ders] || (yaz ? (donem[ders] = {weeks: {}}) : null);
  if(!dk) return {durum: "yok", konu: "", not: "", dosyalar: []};
  if(!dk.weeks) dk.weeks = {};
  const w = dk.weeks[hk] || (yaz ? (dk.weeks[hk] = {durum: "yok", konu: "", not: "", dosyalar: []}) : null);
  if(!w) return {durum: "yok", konu: "", not: "", dosyalar: []};
  if(!Array.isArray(w.dosyalar)) w.dosyalar = [];
  if(!w.durum) w.durum = "yok";
  return w;
}
function calismaHaftaTemizle(ders, haftaNo){
  const tum = calismaMetaOku();
  const d = calismaDonemAnahtari();
  const hk = String(Number(haftaNo) || 0);
  const dk = tum[d] && tum[d][ders];
  if(!dk || !dk.weeks || !dk.weeks[hk]) return;
  const w = dk.weeks[hk];
  if((w.durum === "yok" || !w.durum) && !(w.konu || "").trim()
     && !(w.not || "").trim() && !(w.dosyalar || []).length){
    delete dk.weeks[hk];
    if(!Object.keys(dk.weeks).length) delete tum[d][ders];
    if(!Object.keys(tum[d]).length) delete tum[d];
  }
}
function calismaHaftaGuncelle(ders, haftaNo, alanlar){
  const w = calismaHaftaKaydi(ders, haftaNo, true);
  if(alanlar.durum != null){
    w.durum = CALISMA_DURUMLAR[alanlar.durum] ? alanlar.durum : "yok";
  }
  if(alanlar.konu != null) w.konu = String(alanlar.konu).trim().slice(0, 120);
  if(alanlar.not != null) w.not = String(alanlar.not).trim().slice(0, 2000);
  calismaHaftaTemizle(ders, haftaNo);
  calismaMetaKaydet();
  return calismaHaftaKaydi(ders, haftaNo, false);
}
function calismaDosyaMetaEkle(ders, haftaNo, meta){
  const w = calismaHaftaKaydi(ders, haftaNo, true);
  const kayit = {
    id: String(meta.id || ""),
    name: String(meta.name || "dosya").slice(0, 160),
    mime: String(meta.mime || "application/octet-stream").slice(0, 120),
    kind: String(meta.kind || dosyaTuruBelirle(meta.name, meta.mime)),
    size: Math.max(0, Number(meta.size) || 0),
    tag: CALISMA_ETIKETLER[meta.tag] ? meta.tag : "not",
    aciklama: String(meta.aciklama || "").trim().slice(0, 120),
    ts: String(meta.ts || new Date().toISOString().slice(0, 16)),
  };
  w.dosyalar.push(kayit);
  calismaMetaKaydet();
  return kayit;
}
function calismaDosyaMetaSil(ders, haftaNo, id){
  const w = calismaHaftaKaydi(ders, haftaNo, false);
  const once = w.dosyalar.length;
  w.dosyalar = w.dosyalar.filter(x => x.id !== id);
  if(w.dosyalar.length === once) return false;
  calismaHaftaTemizle(ders, haftaNo);
  calismaMetaKaydet();
  return true;
}
function calismaDersOzet(ders){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const weeks = (donem[ders] && donem[ders].weeks) || {};
  let dosyaSayisi = 0, gorselSayisi = 0, belgeSayisi = 0, toplamBayt = 0;
  let calisilanHafta = 0, tekrarHafta = 0, doluHafta = 0;
  Object.values(weeks).forEach(w => {
    const ds = Array.isArray(w.dosyalar) ? w.dosyalar : [];
    const g = ds.filter(x => x.kind === "gorsel").length;
    dosyaSayisi += ds.length;
    gorselSayisi += g;
    belgeSayisi += ds.length - g;
    ds.forEach(x => { toplamBayt += Number(x.size) || 0; });
    if(w.durum === "calisildi") calisilanHafta++;
    if(w.durum === "tekrar") tekrarHafta++;
    if(ds.length || (w.konu || "").trim() || (w.not || "").trim() || (w.durum && w.durum !== "yok"))
      doluHafta++;
  });
  return {dosyaSayisi, gorselSayisi, belgeSayisi, toplamBayt, calisilanHafta, tekrarHafta, doluHafta};
}
function calismaToplamDosyaSayisi(dersListesi){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const hedef = dersListesi ? dersListesi.map(String) : Object.keys(donem);
  return hedef.reduce((t, d) => t + calismaDersOzet(d).dosyaSayisi, 0);
}
function calismaHaftaEslesirMi(haftaKayit, haftaAd, filtre, aranan){
  const f = filtre || "hepsi";
  const ds = (haftaKayit && haftaKayit.dosyalar) || [];
  if(f === "dosyali" && !ds.length) return false;
  if(f === "gorselli" && !ds.some(x => x.kind === "gorsel")) return false;
  if(f === "calisildi" && (!haftaKayit || haftaKayit.durum !== "calisildi")) return false;
  if(f === "tekrar" && (!haftaKayit || haftaKayit.durum !== "tekrar")) return false;
  const q = String(aranan || "").trim().toLocaleLowerCase("tr");
  if(!q) return true;
  const metin = [
    haftaAd,
    haftaKayit && haftaKayit.konu,
    haftaKayit && haftaKayit.not,
    ...ds.flatMap(d => [d.name, d.aciklama, CALISMA_ETIKETLER[d.tag] || d.tag]),
  ].filter(Boolean).join(" ").toLocaleLowerCase("tr");
  return metin.includes(q);
}

const CALISMA_IDB_ADI = "itucap_materyal";
const CALISMA_IDB_DEPO = "dosyalar";
const _CALISMA_BELLEK = new Map();
const _CALISMA_URL_HARITA = new Map();
let CALISMA_AKTIF_DERS = "";
let CALISMA_FILTRE = "hepsi";
let CALISMA_ARAMA = "";
let CALISMA_SIKISTIR = true;
const CALISMA_ACIK_HAFTA = new Map();
let CALISMA_SURUKLE_HAFTA = null;
let _calismaNotZaman = null;

function _calismaSunucuMu(){
  return !!(typeof LIVE !== "undefined" && LIVE && !window.__ITUCAP_API__);
}
function _calismaIdUret(){
  if(globalThis.crypto && crypto.randomUUID) return "m_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return "m_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
function _u8ToB64(u8){
  let s = "";
  for(let i = 0; i < u8.length; i += 0x8000)
    s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function _b64ToU8(b64){
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
function calismaIdbAc(){
  if(typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise(ok => {
    try{
      const r = indexedDB.open(CALISMA_IDB_ADI, 1);
      r.onupgradeneeded = () => {
        if(!r.result.objectStoreNames.contains(CALISMA_IDB_DEPO))
          r.result.createObjectStore(CALISMA_IDB_DEPO, {keyPath: "id"});
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    }catch(e){ ok(null); }
  });
}
async function calismaBlobKaydet(kayit){
  const buf = kayit.bytes instanceof Uint8Array ? kayit.bytes : new Uint8Array(kayit.bytes);
  if(buf.byteLength > CALISMA_TEK_SINIR)
    throw new Error(`Dosya 10 MB sınırını aşıyor (${boyutFormatla(buf.byteLength)}).`);
  const depo = {
    id: kayit.id, term: kayit.term, course: kayit.course, week: kayit.week,
    name: kayit.name, mime: kayit.mime, size: buf.byteLength,
    bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  };
  _CALISMA_BELLEK.set(kayit.id, depo);
  const db = await calismaIdbAc();
  if(db){
    await new Promise((ok, hata) => {
      try{
        const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
        tx.objectStore(CALISMA_IDB_DEPO).put(depo);
        tx.oncomplete = () => ok();
        tx.onerror = () => hata(tx.error);
      }catch(e){ ok(); }
    }).catch(() => {});
  }
  if(_calismaSunucuMu()){
    await api("/api/materyal/kaydet", {
      mat_id: kayit.id,
      term: kayit.term,
      course_code: kayit.course,
      week_no: kayit.week,
      file_name: kayit.name,
      mime_type: kayit.mime,
      data_b64: _u8ToB64(buf),
    });
  }
}
async function calismaBlobOku(id, mime){
  if(_CALISMA_BELLEK.has(id)){
    const o = _CALISMA_BELLEK.get(id);
    return new Blob([o.bytes], {type: o.mime || mime || "application/octet-stream"});
  }
  const db = await calismaIdbAc();
  if(db){
    const hit = await new Promise(ok => {
      try{
        const req = db.transaction(CALISMA_IDB_DEPO, "readonly").objectStore(CALISMA_IDB_DEPO).get(id);
        req.onsuccess = () => ok(req.result || null);
        req.onerror = () => ok(null);
      }catch(e){ ok(null); }
    });
    if(hit && hit.bytes){
      _CALISMA_BELLEK.set(id, hit);
      return new Blob([hit.bytes], {type: hit.mime || mime || "application/octet-stream"});
    }
  }
  if(_calismaSunucuMu()){
    const res = await api("/api/materyal/oku", {mat_id: id});
    const m = res && res.materyal;
    if(m && m.dataB64){
      const u8 = _b64ToU8(m.dataB64);
      const depo = {
        id: m.id, term: m.term, course: m.course, week: m.week,
        name: m.name, mime: m.mime, size: m.size,
        bytes: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength),
      };
      _CALISMA_BELLEK.set(id, depo);
      if(db){
        try{
          const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
          tx.objectStore(CALISMA_IDB_DEPO).put(depo);
        }catch(e){}
      }
      return new Blob([u8], {type: m.mime || mime || "application/octet-stream"});
    }
  }
  return null;
}
async function calismaBlobSil(id){
  if(_CALISMA_URL_HARITA.has(id)){
    try{ URL.revokeObjectURL(_CALISMA_URL_HARITA.get(id)); }catch(e){}
    _CALISMA_URL_HARITA.delete(id);
  }
  _CALISMA_BELLEK.delete(id);
  const db = await calismaIdbAc();
  if(db){
    await new Promise(ok => {
      try{
        const tx = db.transaction(CALISMA_IDB_DEPO, "readwrite");
        tx.objectStore(CALISMA_IDB_DEPO).delete(id);
        tx.oncomplete = () => ok();
        tx.onerror = () => ok();
      }catch(e){ ok(); }
    });
  }
  if(_calismaSunucuMu()){
    try{ await api("/api/materyal/sil", {mat_id: id}); }catch(e){}
  }
}
async function calismaBlobUrlAl(id, mime){
  if(_CALISMA_URL_HARITA.has(id)) return _CALISMA_URL_HARITA.get(id);
  const blob = await calismaBlobOku(id, mime);
  if(!blob) return "";
  const url = URL.createObjectURL(blob);
  _CALISMA_URL_HARITA.set(id, url);
  return url;
}
async function gorselOptimizeEt(dosya, etkin){
  const ham = new Uint8Array(await dosya.arrayBuffer());
  const tur = String(dosya.type || "").toLowerCase();
  if(!etkin || !/^image\/(jpeg|png|webp)$/.test(tur) || ham.byteLength <= 1500000
     || typeof createImageBitmap !== "function")
    return {bytes: ham, mime: dosya.type || "application/octet-stream", name: dosya.name};
  try{
    const bmp = await createImageBitmap(dosya);
    const maxKenar = 2000;
    const olcek = Math.min(1, maxKenar / Math.max(bmp.width || 1, bmp.height || 1));
    const w = Math.max(1, Math.round((bmp.width || 1) * olcek));
    const h = Math.max(1, Math.round((bmp.height || 1) * olcek));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if(!ctx){ bmp.close(); return {bytes: ham, mime: dosya.type, name: dosya.name}; }
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const outBlob = await new Promise(ok => canvas.toBlob(ok, "image/jpeg", 0.84));
    if(outBlob && outBlob.size > 0 && outBlob.size < ham.byteLength){
      const outU8 = new Uint8Array(await outBlob.arrayBuffer());
      const yeniAd = dosya.name.replace(/\.[^.]+$/, "") + ".jpg";
      return {bytes: outU8, mime: "image/jpeg", name: yeniAd};
    }
  }catch(e){}
  return {bytes: ham, mime: dosya.type || "application/octet-stream", name: dosya.name};
}

function calismaDersleri(){
  const kayitli = (DATA.savedPicks && DATA.savedPicks.picks) || [];
  let kaynak = "program";
  let liste;
  if(kayitli.length){
    kaynak = "kayitli";
    liste = kayitli.map(p => {
      const hit = findSection(p.course, p.crn);
      if(hit) return {cand: hit.cand, sec: hit.sec};
      const c = typeof candOf === "function" ? candOf(p.course) : null;
      return {
        cand: c || {course: p.course, name: "", role: "ANADAL"},
        sec: {crn: p.crn, meetings: []},
      };
    });
  }else{
    liste = picks().filter(p => !p.sec.busy);
  }
  const mevcut = new Set(liste.map(x => x.cand.course));
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  Object.keys(donem).forEach(k => {
    if(!mevcut.has(k) && calismaDersOzet(k).doluHafta > 0){
      const c = typeof candOf === "function" ? candOf(k) : null;
      liste.push({
        cand: c || {course: k, name: "", role: "ANADAL"},
        sec: {crn: "", meetings: []},
      });
      mevcut.add(k);
    }
  });
  return {kaynak, liste};
}
function calismaAcikSet(ders, araliklar){
  if(!CALISMA_ACIK_HAFTA.has(ders)){
    const s = new Set([0]);
    const aktif = Object.entries(araliklar || {}).find(([, v]) => v.buHafta);
    s.add(aktif ? Number(aktif[0]) : 1);
    const weeks = ((calismaMetaOku()[calismaDonemAnahtari()] || {})[ders] || {}).weeks || {};
    Object.entries(weeks).forEach(([k, w]) => {
      if((w.dosyalar || []).length || (w.konu || "").trim() || (w.not || "").trim())
        s.add(Number(k));
    });
    CALISMA_ACIK_HAFTA.set(ders, s);
  }
  return CALISMA_ACIK_HAFTA.get(ders);
}
function calismaDerseGit(ders){
  CALISMA_AKTIF_DERS = String(ders || "");
  renderCalisma();
  gorunumAc("calismaSection", true);
}
function calismaHaftaDurumMetni(w){
  const ds = (w && w.dosyalar) || [];
  const g = ds.filter(x => x.kind === "gorsel").length;
  const b = ds.length - g;
  const parcalar = [];
  if(g) parcalar.push(`${g} görsel`);
  if(b) parcalar.push(`${b} dosya`);
  if(!parcalar.length && ((w && w.konu) || (w && w.not))) parcalar.push("not var");
  return parcalar.join(" · ");
}
function calismaKartOzetTazele(ders, haftaNo){
  const kart = document.querySelector(`#calismaBody [data-calisma-hafta="${haftaNo}"]`);
  if(!kart) return;
  const w = calismaHaftaKaydi(ders, haftaNo, false);
  const dChip = kart.querySelector(".calismadurum");
  if(dChip){
    dChip.className = `calismadurum ${esc(w.durum || "yok")}`;
    dChip.textContent = CALISMA_DURUMLAR[w.durum || "yok"] || CALISMA_DURUMLAR.yok;
  }
  const sayEl = kart.querySelector(".calismasay");
  if(sayEl) sayEl.textContent = calismaHaftaDurumMetni(w);
  const basSol = kart.querySelector(".calismahaftabasl");
  if(basSol){
    let kip = basSol.querySelector(".calismakonucip");
    if((w.konu || "").trim()){
      if(!kip){
        kip = document.createElement("span");
        kip.className = "calismakonucip";
        basSol.appendChild(kip);
      }
      kip.textContent = w.konu;
    }else if(kip){
      kip.remove();
    }
  }
  const dersOz = calismaDersOzet(ders);
  const bar = document.querySelector("#calismaArac .calismailerleme i");
  if(bar) bar.style.width = `${Math.round(100 * dersOz.calisilanHafta / 14)}%`;
  kart.querySelectorAll("[data-calisma-durum]").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.calismaDurum === (w.durum || "yok")));
  });
}
function calismaGorselleriYukle(){
  document.querySelectorAll("#calismaBody img[data-calisma-img]").forEach(img => {
    const id = img.dataset.calismaImg;
    const mime = img.dataset.calismaMime || "image/png";
    calismaBlobUrlAl(id, mime).then(url => {
      if(!url || !img.isConnected) return;
      img.src = url;
      img.classList.remove("yukleniyor");
    });
  });
}
async function calismaDosyaYukle(ders, haftaNo, files, kaynakTur){
  const liste = [...(files || [])].filter(Boolean);
  if(!ders || !liste.length) return;
  const turSec = $(`#calismaBody [data-calisma-hafta="${haftaNo}"] [data-calisma-tur]`);
  const ackIn = $(`#calismaBody [data-calisma-hafta="${haftaNo}"] [data-calisma-aciklama]`);
  const tag = kaynakTur || (turSec && turSec.value) || "not";
  const aciklama = (ackIn && ackIn.value ? ackIn.value : "").trim();
  const durumEl = $("#calismaIslemDurum");
  let eklenen = 0;
  for(const dosya of liste){
    if(dosya.size > CALISMA_TEK_SINIR * 3){
      if(durumEl) durumEl.textContent = `“${dosya.name}” çok büyük (en çok 10 MB eklenebilir).`;
      continue;
    }
    const hazir = await gorselOptimizeEt(dosya, CALISMA_SIKISTIR);
    if(hazir.bytes.byteLength > CALISMA_TEK_SINIR){
      if(durumEl) durumEl.textContent = `“${dosya.name}” 10 MB sınırını aşıyor (${boyutFormatla(hazir.bytes.byteLength)}).`;
      continue;
    }
    const id = _calismaIdUret();
    try{
      await calismaBlobKaydet({
        id,
        term: calismaDonemAnahtari(),
        course: ders,
        week: haftaNo,
        name: hazir.name || dosya.name,
        mime: hazir.mime || dosya.type || "application/octet-stream",
        bytes: hazir.bytes,
      });
      calismaDosyaMetaEkle(ders, haftaNo, {
        id,
        name: hazir.name || dosya.name,
        mime: hazir.mime || dosya.type || "application/octet-stream",
        kind: dosyaTuruBelirle(hazir.name || dosya.name, hazir.mime || dosya.type),
        size: hazir.bytes.byteLength,
        tag,
        aciklama,
      });
      eklenen++;
    }catch(err){
      if(durumEl) durumEl.textContent = err.message || String(err);
    }
  }
  if(eklenen){
    if(ackIn) ackIn.value = "";
    const aralik = calismaHaftaAraliklari(calismaDonemAnahtari());
    calismaAcikSet(ders, aralik).add(Number(haftaNo));
    renderCalisma();
    renderSaved();
    raySayilari();
    const sEl = $("#calismaIslemDurum");
    if(sEl) sEl.textContent = `${eklenen} dosya eklendi.`;
    say2(`${eklenen} dosya eklendi`);
  }
}
async function calismaDosyaIndir(dosya){
  const url = await calismaBlobUrlAl(dosya.id, dosya.mime);
  if(!url){ say2("Dosya içeriği bu cihazda bulunamadı"); return; }
  const a = document.createElement("a");
  a.href = url;
  a.download = dosya.name || "dosya";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
async function calismaGorselOnizle(ders, haftaNo, dosyaId){
  const donem = calismaMetaOku()[calismaDonemAnahtari()] || {};
  const weeks = (donem[ders] && donem[ders].weeks) || {};
  const tum = [];
  CALISMA_BOLUMLERI.forEach(h => {
    const w = weeks[String(h.no)];
    (w && w.dosyalar || []).filter(x => x.kind === "gorsel").forEach(d => tum.push({h, d}));
  });
  const i = tum.findIndex(x => x.d.id === dosyaId);
  if(i < 0) return;
  const {h, d} = tum[i];
  const url = await calismaBlobUrlAl(d.id, d.mime);
  if(!url){ say2("Görsel bu cihazda bulunamadı"); return; }
  openDialog(`
    <div class="eyebrow">${esc(ders)} · ${esc(h.ad)}</div>
    <h2>${esc(d.name)}</h2>
    <div class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span>${
      d.aciklama ? ` · ${esc(d.aciklama)}` : ""}</div>
    <div class="calismaonizlekab"><img class="calismaonizleimg" src="${esc(url)}" alt="${esc(d.aciklama || d.name)}"></div>
    <div class="calismaonizlebar">
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap">
        ${i > 0 ? `<button type="button" class="ghost mini" id="onizleOnceki">← Önceki</button>` : ""}
        ${i + 1 < tum.length ? `<button type="button" class="ghost mini" id="onizleSonraki">Sonraki →</button>` : ""}
      </div>
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap">
        <button type="button" class="ghost mini" id="onizleIndir">İndir</button>
        <button type="button" class="ghost danger mini" id="onizleSil">Sil</button>
      </div>
    </div>`);
  const oBtn = $("#onizleOnceki");
  if(oBtn) oBtn.addEventListener("click", () => calismaGorselOnizle(ders, tum[i - 1].h.no, tum[i - 1].d.id));
  const sBtn = $("#onizleSonraki");
  if(sBtn) sBtn.addEventListener("click", () => calismaGorselOnizle(ders, tum[i + 1].h.no, tum[i + 1].d.id));
  const iBtn = $("#onizleIndir");
  if(iBtn) iBtn.addEventListener("click", () => calismaDosyaIndir(d));
  const silBtn = $("#onizleSil");
  if(silBtn) silBtn.addEventListener("click", async () => {
    if(silBtn.dataset.onay !== "1"){
      silBtn.dataset.onay = "1"; silBtn.textContent = "Silinsin mi? Onaylayınız"; return;
    }
    await calismaBlobSil(d.id);
    calismaDosyaMetaSil(ders, h.no, d.id);
    $("#detail").close();
    renderCalisma(); renderSaved(); raySayilari();
    say2("Dosya silindi");
  });
}
async function calismaBelgeOnizle(ders, haftaNo, dosya){
  const blob = await calismaBlobOku(dosya.id, dosya.mime);
  if(!blob){ say2("Dosya içeriği bu cihazda bulunamadı"); return; }
  if(dosya.kind === "pdf"){
    const url = await calismaBlobUrlAl(dosya.id, dosya.mime);
    if(url){
      const w = window.open(url, "_blank", "noopener,noreferrer");
      if(!w) await calismaDosyaIndir(dosya);
    }
    return;
  }
  const kesildi = blob.size > 262144;
  const metin = await blob.slice(0, 262144).text();
  const h = CALISMA_BOLUMLERI.find(x => x.no === Number(haftaNo));
  openDialog(`
    <div class="eyebrow">${esc(ders)} · ${esc((h && h.ad) || "")}</div>
    <h2>${esc(dosya.name)}</h2>
    <div class="meta">${esc(CALISMA_ETIKETLER[dosya.tag] || dosya.tag)} · <span class="mono">${esc(boyutFormatla(dosya.size))}</span>${
      kesildi ? " · ilk 256 KB gösteriliyor" : ""}</div>
    <pre class="mono calismakodkutu">${esc(metin)}</pre>
    <div class="calismaonizlebar">
      <button type="button" class="ghost mini" id="belgeIndir">İndir</button>
      <button type="button" class="ghost" data-close>Kapat</button>
    </div>`);
  const bi = $("#belgeIndir");
  if(bi) bi.addEventListener("click", () => calismaDosyaIndir(dosya));
}
async function calismaArsivIndir(){
  const term = calismaDonemAnahtari();
  const donem = calismaMetaOku()[term] || {};
  const dosyalar = [];
  const dersKodlari = Object.keys(donem);
  for(const ders of dersKodlari){
    const weeks = (donem[ders] && donem[ders].weeks) || {};
    for(const [hk, w] of Object.entries(weeks)){
      for(const d of (w.dosyalar || [])){
        const blob = await calismaBlobOku(d.id, d.mime);
        if(!blob) continue;
        const u8 = new Uint8Array(await blob.arrayBuffer());
        dosyalar.push({
          id: d.id, term, course: ders, week: Number(hk),
          name: d.name, mime: d.mime, size: u8.byteLength, dataB64: _u8ToB64(u8),
        });
      }
    }
  }
  const arsiv = {
    tur: "itucap-calisma-arsiv",
    surum: 1,
    term,
    tarih: new Date().toISOString(),
    meta: donem,
    dosyalar,
  };
  const blob = new Blob([JSON.stringify(arsiv)], {type: "application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `itucap-calisma-${term}-${arsiv.tarih.slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  const el = $("#calismaIslemDurum");
  if(el) el.textContent = `Çalışma arşivi indirildi (${dosyalar.length} dosya).`;
}
async function calismaArsivYukle(dosya){
  const el = $("#calismaIslemDurum");
  let arsiv;
  try{ arsiv = JSON.parse(await dosya.text()); }
  catch(e){ if(el) el.textContent = "Arşiv okunamadı (geçersiz JSON)."; return; }
  if(!arsiv || arsiv.tur !== "itucap-calisma-arsiv" || arsiv.surum !== 1
     || typeof arsiv.meta !== "object"){
    if(el) el.textContent = "Bu dosya geçerli bir çalışma arşivi değildir."; return;
  }
  const term = calismaDonemAnahtari();
  const tum = calismaMetaOku();
  const hedefDonem = tum[term] || (tum[term] = {});
  for(const [ders, dk] of Object.entries(arsiv.meta || {})){
    if(!dk || typeof dk !== "object" || typeof dk.weeks !== "object") continue;
    const hDers = hedefDonem[ders] || (hedefDonem[ders] = {weeks: {}});
    if(!hDers.weeks) hDers.weeks = {};
    for(const [hk, w] of Object.entries(dk.weeks || {})){
      const hw = hDers.weeks[hk] || (hDers.weeks[hk] = {durum: "yok", konu: "", not: "", dosyalar: []});
      if(w.durum && hw.durum === "yok") hw.durum = CALISMA_DURUMLAR[w.durum] ? w.durum : "yok";
      if(w.konu && !hw.konu) hw.konu = String(w.konu).slice(0, 120);
      if(w.not && !hw.not) hw.not = String(w.not).slice(0, 2000);
      const mevcut = new Set((hw.dosyalar || []).map(x => x.id));
      (w.dosyalar || []).forEach(d => {
        if(d && d.id && !mevcut.has(d.id)){
          hw.dosyalar.push({
            id: String(d.id),
            name: String(d.name || "dosya").slice(0, 160),
            mime: String(d.mime || "application/octet-stream").slice(0, 120),
            kind: String(d.kind || dosyaTuruBelirle(d.name, d.mime)),
            size: Number(d.size) || 0,
            tag: CALISMA_ETIKETLER[d.tag] ? d.tag : "not",
            aciklama: String(d.aciklama || "").slice(0, 120),
            ts: String(d.ts || ""),
          });
        }
      });
    }
  }
  calismaMetaKaydet();
  let yuklenen = 0;
  for(const f of (arsiv.dosyalar || [])){
    if(!f || !f.id || !f.dataB64) continue;
    try{
      const bytes = _b64ToU8(f.dataB64);
      if(bytes.byteLength <= CALISMA_TEK_SINIR){
        await calismaBlobKaydet({
          id: String(f.id), term, course: String(f.course || ""),
          week: Number(f.week) || 0, name: String(f.name || "dosya"),
          mime: String(f.mime || "application/octet-stream"), bytes,
        });
        yuklenen++;
      }
    }catch(e){}
  }
  renderCalisma(); renderSaved(); raySayilari();
  if(el) el.textContent = `Arşiv içe aktarıldı (${yuklenen} dosya).`;
}

function renderCalisma(){
  const sec = $("#calismaSection");
  if(!sec) return;
  const {kaynak, liste} = calismaDersleri();
  const gizli = !liste.length;
  if(sec.hidden !== gizli){
    sec.hidden = gizli;
    if(typeof GORUNUM !== "undefined" && GORUNUM) renderSecNav();
  }
  if(gizli){
    $("#calismaDersSec").innerHTML = "";
    $("#calismaArac").innerHTML = "";
    $("#calismaBody").innerHTML = "";
    return;
  }
  if(!CALISMA_AKTIF_DERS || !liste.some(x => x.cand.course === CALISMA_AKTIF_DERS))
    CALISMA_AKTIF_DERS = liste[0].cand.course;
  const aktifDers = CALISMA_AKTIF_DERS;
  const araliklar = calismaHaftaAraliklari(calismaDonemAnahtari());
  const acikHaftalar = calismaAcikSet(aktifDers, araliklar);
  /* Faz 196 — OBS katalog formundaki haftalık konular (yoksa bir kez sorulur). */
  const katalogVeri = dersIcerikHafiza(aktifDers);
  if(katalogVeri === undefined)
    dersIcerigiAl(aktifDers).then(v => { if(v && v.dolu && CALISMA_AKTIF_DERS === aktifDers) renderCalisma(); });
  const katalogKonu = dersIcerikKonulari(katalogVeri);
  const bosKonu = CALISMA_BOLUMLERI.filter(h => katalogKonu[h.no] &&
    !(calismaHaftaKaydi(aktifDers, h.no, false).konu || "").trim()).length;

  $("#calismaKaynak").innerHTML = (kaynak === "kayitli"
    ? `<span>Kaydedilen programdaki dersler.</span>`
    : `<span>Kaydedilmiş program yok; haftalık programdaki dersler gösteriliyor.</span>`)
    + takvimEksikNotu(calismaDonemAnahtari());

  $("#calismaDersSec").innerHTML = liste.map(p => {
    const k = p.cand.course;
    const oz = calismaDersOzet(k);
    const secili = k === aktifDers;
    const ton = typeof tonStil === "function" ? tonStil(k, p.cand.role || "ANADAL") : "";
    return `<button type="button" class="calismadersbtn${p.cand.role === "ANADAL" ? "" : " ikinci"}"
      data-calisma-sec-ders="${esc(k)}" aria-pressed="${secili}" style="${ton}">
      <span class="calismadersrenk" aria-hidden="true"></span>
      <span class="calismadersmetin"><b class="mono">${esc(k)}</b>${
        p.cand.name ? `<span class="calismadersad">${esc(p.cand.name)}</span>` : ""}</span>
      ${oz.dosyaSayisi ? `<span class="chip mono">${oz.dosyaSayisi}</span>` : ""}
    </button>`;
  }).join("");

  const dersOz = calismaDersOzet(aktifDers);
  const yuzde = Math.round(100 * dersOz.calisilanHafta / 14);
  const filtreBtn = (k, ad) => `<button type="button" data-calisma-filtre="${k}"
    aria-pressed="${CALISMA_FILTRE === k}">${ad}</button>`;
  $("#calismaArac").innerHTML = `
    <div class="calismaozetbar">
      <div class="calismaozetmetin">
        <b class="mono">${esc(aktifDers)}</b>
        <span><b class="mono">${dersOz.gorselSayisi}</b> görsel</span>
        <span aria-hidden="true">·</span>
        <span><b class="mono">${dersOz.belgeSayisi}</b> dosya</span>
        <span aria-hidden="true">·</span>
        <span class="mono">${esc(boyutFormatla(dersOz.toplamBayt))}</span>
        <span aria-hidden="true">·</span>
        <span><b class="mono">${dersOz.calisilanHafta}</b> / 14 hafta çalışıldı</span>
      </div>
      <div class="calismailerleme" role="img" aria-label="Haftalık çalışma ilerlemesi %${yuzde}"><i style="width:${yuzde}%"></i></div>
    </div>
    <div class="calismasuzbar">
      <div class="radios" role="group" aria-label="Haftaları süz">
        ${filtreBtn("hepsi", "Tümü")}
        ${filtreBtn("dosyali", "Dosyası olanlar")}
        ${filtreBtn("gorselli", "Görselli")}
        ${filtreBtn("calisildi", "Çalışıldı")}
        ${filtreBtn("tekrar", "Tekrar edilecek")}
      </div>
      <input type="search" id="calismaAra" value="${esc(CALISMA_ARAMA)}"
        aria-label="Haftalık not ve dosyalarda ara"
        placeholder="Konu, not veya dosya adı ara">
      <label class="tickbox"><input type="checkbox" id="calismaSikistir"${
        CALISMA_SIKISTIR ? " checked" : ""}> Büyük görselleri küçült (&gt;1.5 MB)</label>
      <div class="calismaarsivdugmeler">
        <button type="button" class="ghost mini" id="calismaTumAc">Tümünü aç</button>
        <button type="button" class="ghost mini" id="calismaTumKapat">Tümünü daralt</button>
        ${bosKonu ? `<button type="button" class="ghost mini" id="calismaKonuDoldur"
          title="Boş konu alanlarına OBS ders katalog formundaki haftalık konular yazılır">Konuları OBS'den doldur</button>` : ""}
        <button type="button" class="ghost mini" id="calismaArsivIndir">Arşiv indir</button>
        <button type="button" class="ghost mini" id="calismaArsivYukle">Arşiv yükle…</button>
      </div>
    </div>
    <div class="meta" id="calismaIslemDurum" role="status" aria-live="polite"></div>`;

  const haftalar = CALISMA_BOLUMLERI.filter(h =>
    calismaHaftaEslesirMi(calismaHaftaKaydi(aktifDers, h.no, false), h.ad, CALISMA_FILTRE, CALISMA_ARAMA));

  if(!haftalar.length){
    $("#calismaBody").innerHTML = `<div class="empty">Süzgece uyan hafta bulunmamaktadır.</div>`;
    return;
  }

  $("#calismaBody").innerHTML = `<div class="calismaliste">${haftalar.map(h => {
    const w = calismaHaftaKaydi(aktifDers, h.no, false);
    const aralik = araliklar[h.no];
    const durum = w.durum || "yok";
    const acik = acikHaftalar.has(h.no) || !!(CALISMA_ARAMA || CALISMA_FILTRE !== "hepsi");
    const ozMetin = calismaHaftaDurumMetni(w);
    const gorseller = (w.dosyalar || []).filter(d => d.kind === "gorsel");
    const belgeler = (w.dosyalar || []).filter(d => d.kind !== "gorsel");
    const durumBtn = (k, ad) => `<button type="button" class="ghost mini" data-calisma-durum="${k}"
      aria-pressed="${durum === k}">${ad}</button>`;
    return `<details class="calismahafta"${acik ? " open" : ""} data-calisma-hafta="${h.no}"${
      CALISMA_SURUKLE_HAFTA === h.no ? ' data-surukle="1"' : ""}>
      <summary class="calismahaftabas">
        <span class="calismahaftabasl">
          <b>${esc(h.ad)}</b>
          ${aralik ? `<span class="calismatarih mono">${esc(aralik.yazi)}</span>` : ""}
          ${aralik && aralik.buHafta ? `<span class="chip seal">bu hafta</span>` : ""}
          ${w.konu ? `<span class="calismakonucip">${esc(w.konu)}</span>`
            : katalogKonu[h.no] ? `<span class="calismakonucip katalog" data-cevirme title="OBS ders planındaki konu">${esc(katalogKonu[h.no])}</span>` : ""}
        </span>
        <span class="calismahaftasag">
          <span class="calismasay meta">${esc(ozMetin)}</span>
          <span class="calismadurum ${esc(durum)}">${esc(CALISMA_DURUMLAR[durum] || CALISMA_DURUMLAR.yok)}</span>
        </span>
      </summary>
      <div class="calismahaftaic">
        <div class="calismahaftaust">
          <div class="calismadurumgrup" role="group" aria-label="${esc(h.ad)} çalışma durumu">
            ${durumBtn("yok", "Başlanmadı")}
            ${durumBtn("calisildi", "Çalışıldı ✓")}
            ${durumBtn("tekrar", "Tekrar edilecek")}
          </div>
          <label class="calismakonu"><span>Konu</span>
            <input type="text" data-calisma-konu="${h.no}" maxlength="120"
              value="${esc(w.konu || "")}" placeholder="Örn. Ağaç yapıları, Laplace dönüşümü"></label>
        </div>
        <label class="calismanot"><span>Çalışma notu</span>
          <textarea rows="2" data-calisma-not="${h.no}" maxlength="2000"
            placeholder="Önemli formüller, vurgulanan noktalar, kaynak sayfaları…">${esc(w.not || "")}</textarea></label>
        <div class="calismaeklebar">
          <select data-calisma-tur="${h.no}" aria-label="${esc(h.ad)} materyal türü">
            ${Object.entries(CALISMA_ETIKETLER).map(([k, ad]) =>
              `<option value="${k}">${esc(ad)}</option>`).join("")}
          </select>
          <input type="text" data-calisma-aciklama="${h.no}" maxlength="120"
            aria-label="${esc(h.ad)} dosya açıklaması"
            placeholder="Kısa açıklama (isteğe bağlı, ör. Salı tahtası)">
          <input type="file" multiple hidden data-calisma-girdi="${h.no}">
          <button type="button" class="ghost mini" data-calisma-sec="${h.no}">Görsel / dosya ekle</button>
          <span class="meta calismabiraknot">Dosyaları buraya sürükleyebilir veya ekran görüntüsünü yapıştırabilirsiniz (Ctrl+V).</span>
        </div>
        ${gorseller.length ? `<div class="calismagaleri">${gorseller.map(d => `
          <figure class="calismagorsel" data-calisma-kart="${esc(d.id)}">
            <button type="button" class="calismatumbbtn" data-calisma-onizle="${esc(d.id)}"
              aria-label="${esc(d.name)} görselini büyüt">
              <img class="calismatumb yukleniyor" data-calisma-img="${esc(d.id)}"
                data-calisma-mime="${esc(d.mime)}" alt="${esc(d.aciklama || d.name)}">
            </button>
            <figcaption class="calismagorselalt">
              <div class="calismagorselad" title="${esc(d.name)}">${esc(d.name)}</div>
              <div class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span></div>
              ${d.aciklama ? `<div class="calismaack">${esc(d.aciklama)}</div>` : ""}
              <div class="calismagorseldugme">
                <button type="button" class="ghost mini" data-calisma-indir="${esc(d.id)}">İndir</button>
                <button type="button" class="ghost mini" data-calisma-sil="${esc(d.id)}">Sil</button>
              </div>
            </figcaption>
          </figure>`).join("")}</div>` : ""}
        ${belgeler.length ? `<ul class="calismadosyaliste">${belgeler.map(d => `
          <li class="calismadosya" data-calisma-kart="${esc(d.id)}">
            <span class="calismaturrozet mono">${esc(CALISMA_TUR_AD[d.kind] || CALISMA_TUR_AD.belge)}</span>
            <span class="calismadosyabilgi">
              <b class="calismadosyaad">${esc(d.name)}</b>
              <span class="meta">${esc(CALISMA_ETIKETLER[d.tag] || d.tag)} · <span class="mono">${esc(boyutFormatla(d.size))}</span>${
                d.aciklama ? ` · ${esc(d.aciklama)}` : ""}</span>
            </span>
            <span class="calismadosyadugmeler">
              ${d.kind === "pdf" || d.kind === "metin"
                ? `<button type="button" class="ghost mini" data-calisma-belge="${esc(d.id)}">Önizle</button>` : ""}
              <button type="button" class="ghost mini" data-calisma-indir="${esc(d.id)}">İndir</button>
              <button type="button" class="ghost mini" data-calisma-sil="${esc(d.id)}">Sil</button>
            </span>
          </li>`).join("")}</ul>` : ""}
      </div>
    </details>`;
  }).join("")}</div>`;
  calismaGorselleriYukle();
}

document.addEventListener("click", async ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  const secDers = ev.target.closest("[data-calisma-sec-ders]");
  if(secDers){
    CALISMA_AKTIF_DERS = secDers.dataset.calismaSecDers;
    renderCalisma();
    return;
  }
  const fBtn = ev.target.closest("[data-calisma-filtre]");
  if(fBtn){
    CALISMA_FILTRE = fBtn.dataset.calismaFiltre || "hepsi";
    renderCalisma();
    return;
  }
  if(ev.target.closest("#calismaKonuDoldur")){        // Faz 196
    const n = calismaKonulariDoldur(CALISMA_AKTIF_DERS);
    renderCalisma();
    say2(`${n} haftanın konusu OBS ders planından yazıldı.`);
    return;
  }
  const tumAc = ev.target.closest("#calismaTumAc");
  if(tumAc){
    const s = calismaAcikSet(CALISMA_AKTIF_DERS, {});
    CALISMA_BOLUMLERI.forEach(h => s.add(h.no));
    renderCalisma();
    return;
  }
  const tumKapat = ev.target.closest("#calismaTumKapat");
  if(tumKapat){
    calismaAcikSet(CALISMA_AKTIF_DERS, {}).clear();
    renderCalisma();
    return;
  }
  const arsivIndir = ev.target.closest("#calismaArsivIndir");
  if(arsivIndir){
    await calismaArsivIndir();
    return;
  }
  const arsivYukle = ev.target.closest("#calismaArsivYukle");
  if(arsivYukle){
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json,.json"; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if(f) await calismaArsivYukle(f);
    });
    inp.click();
    return;
  }
  const kart = ev.target.closest("[data-calisma-hafta]");
  if(!kart) return;
  const haftaNo = Number(kart.dataset.calismaHafta);
  const dBtn = ev.target.closest("[data-calisma-durum]");
  if(dBtn){
    calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {durum: dBtn.dataset.calismaDurum});
    calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
    return;
  }
  const secBtn = ev.target.closest("[data-calisma-sec]");
  if(secBtn){
    const inp = kart.querySelector(`[data-calisma-girdi="${haftaNo}"]`);
    if(inp) inp.click();
    return;
  }
  const w = calismaHaftaKaydi(CALISMA_AKTIF_DERS, haftaNo, false);
  const onizleBtn = ev.target.closest("[data-calisma-onizle]");
  if(onizleBtn){
    await calismaGorselOnizle(CALISMA_AKTIF_DERS, haftaNo, onizleBtn.dataset.calismaOnizle);
    return;
  }
  const belgeBtn = ev.target.closest("[data-calisma-belge]");
  if(belgeBtn){
    const d = (w.dosyalar || []).find(x => x.id === belgeBtn.dataset.calismaBelge);
    if(d) await calismaBelgeOnizle(CALISMA_AKTIF_DERS, haftaNo, d);
    return;
  }
  const indirBtn = ev.target.closest("[data-calisma-indir]");
  if(indirBtn){
    const d = (w.dosyalar || []).find(x => x.id === indirBtn.dataset.calismaIndir);
    if(d) await calismaDosyaIndir(d);
    return;
  }
  const silBtn = ev.target.closest("[data-calisma-sil]");
  if(silBtn){
    if(silBtn.dataset.onay !== "1"){
      silBtn.dataset.onay = "1";
      silBtn.textContent = "Silinsin mi?";
      return;
    }
    const id = silBtn.dataset.calismaSil;
    await calismaBlobSil(id);
    calismaDosyaMetaSil(CALISMA_AKTIF_DERS, haftaNo, id);
    renderCalisma(); renderSaved(); raySayilari();
    say2("Dosya silindi");
  }
});

document.addEventListener("change", async ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.id === "calismaSikistir"){
    CALISMA_SIKISTIR = !!ev.target.checked;
    return;
  }
  if(ev.target.matches && ev.target.matches("[data-calisma-girdi]")){
    const haftaNo = Number(ev.target.dataset.calismaGirdi);
    const dosyalar = [...(ev.target.files || [])];
    ev.target.value = "";
    await calismaDosyaYukle(CALISMA_AKTIF_DERS, haftaNo, dosyalar);
  }
});

document.addEventListener("input", ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.id === "calismaAra"){
    CALISMA_ARAMA = ev.target.value || "";
    renderCalisma();
    const el = $("#calismaAra");
    if(el){
      el.focus();
      try{ el.setSelectionRange(CALISMA_ARAMA.length, CALISMA_ARAMA.length); }catch(e){}
    }
    return;
  }
  if(ev.target.matches && (ev.target.matches("[data-calisma-konu]") || ev.target.matches("[data-calisma-not]"))){
    const kart = ev.target.closest("[data-calisma-hafta]");
    if(!kart) return;
    const haftaNo = Number(kart.dataset.calismaHafta);
    const kayit = () => {
      const konuEl = kart.querySelector(`[data-calisma-konu="${haftaNo}"]`);
      const notEl = kart.querySelector(`[data-calisma-not="${haftaNo}"]`);
      calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {
        konu: konuEl ? konuEl.value : "",
        not: notEl ? notEl.value : "",
      });
      calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
    };
    clearTimeout(_calismaNotZaman);
    _calismaNotZaman = setTimeout(kayit, 250);
  }
});
document.addEventListener("focusout", ev => {
  const inCalisma = ev.target.closest && ev.target.closest("#calismaSection");
  if(!inCalisma) return;
  if(ev.target.matches && (ev.target.matches("[data-calisma-konu]") || ev.target.matches("[data-calisma-not]"))){
    const kart = ev.target.closest("[data-calisma-hafta]");
    if(!kart) return;
    const haftaNo = Number(kart.dataset.calismaHafta);
    clearTimeout(_calismaNotZaman);
    const konuEl = kart.querySelector(`[data-calisma-konu="${haftaNo}"]`);
    const notEl = kart.querySelector(`[data-calisma-not="${haftaNo}"]`);
    calismaHaftaGuncelle(CALISMA_AKTIF_DERS, haftaNo, {
      konu: konuEl ? konuEl.value : "",
      not: notEl ? notEl.value : "",
    });
    calismaKartOzetTazele(CALISMA_AKTIF_DERS, haftaNo);
  }
});

document.addEventListener("toggle", ev => {
  const k = ev.target;
  if(!k || !k.matches || !k.matches("#calismaBody [data-calisma-hafta]")) return;
  if(!CALISMA_AKTIF_DERS) return;
  const s = calismaAcikSet(CALISMA_AKTIF_DERS, {});
  const no = Number(k.dataset.calismaHafta);
  if(k.open) s.add(no); else s.delete(no);
}, true);

document.addEventListener("dragover", ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k) return;
  ev.preventDefault();
  k.dataset.surukle = "1";
  CALISMA_SURUKLE_HAFTA = Number(k.dataset.calismaHafta);
});
document.addEventListener("dragleave", ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k || (ev.relatedTarget && k.contains(ev.relatedTarget))) return;
  k.removeAttribute("data-surukle");
  CALISMA_SURUKLE_HAFTA = null;
});
document.addEventListener("drop", async ev => {
  const k = ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]");
  if(!k) return;
  ev.preventDefault();
  k.removeAttribute("data-surukle");
  CALISMA_SURUKLE_HAFTA = null;
  const files = ev.dataTransfer && ev.dataTransfer.files;
  if(files && files.length)
    await calismaDosyaYukle(CALISMA_AKTIF_DERS, Number(k.dataset.calismaHafta), files);
});
document.addEventListener("paste", async ev => {
  if(typeof GORUNUM === "undefined" || GORUNUM !== "calismaSection") return;
  const items = [...((ev.clipboardData && ev.clipboardData.items) || [])];
  const gorseller = items.filter(x => x.kind === "file").map(x => x.getAsFile()).filter(Boolean);
  if(!gorseller.length) return;
  const kart = (ev.target && ev.target.closest && ev.target.closest("#calismaBody [data-calisma-hafta]"))
    || $("#calismaBody [data-calisma-hafta][open]")
    || $("#calismaBody [data-calisma-hafta]");
  if(!kart) return;
  ev.preventDefault();
  await calismaDosyaYukle(CALISMA_AKTIF_DERS, Number(kart.dataset.calismaHafta), gorseller, "tahta");
});

function render(){
  /* ★ FAZ 40 — ton dağıtımı HER ŞEYDEN ÖNCE. Haftalık program ve kaydedilen
     program aynı haritayı kullanmalı, yoksa aynı ders iki yerde iki tonda
     görünürdü. */
  tonHaritaKur([
    ...picks().map(p => [p.cand.course, p.cand.role]),
    ...((DATA.savedPicks && DATA.savedPicks.picks) || []).map(p => {
      const hit = findSection(p.course, p.crn);
      return [p.course, hit ? hit.cand.role : "ANADAL"];
    }),
  ]);
  renderTabs();
  renderKilitNot();          // Faz 45 — saate kilitli dersler şeridi
  renderFinaller();          // Faz 150 — programdaki derslerin final sınavları
  renderYaklasanTarihler();  // Faz 171 — yaklaşan vize ve teslim şeridi
  renderTakvim();            // Faz 171 — aylık vize/ödev/sınav takvimi (GG/AA/YYYY)
  renderDevam();             // Faz 170 — devam takibi (kayıtlı yoksa bu program)
  renderCalisma();           // Faz 178 — haftalık çalışma (kayıtlı ders dosyaları/görselleri)
  renderDevamRiskSerit();    // Faz 175 (#5) — devamsızlık riski & bugünkü hızlı işaret
  renderKontenjanFark();     // Faz 175 (#7) — kontenjan açılma farkı
  raySayilari();             // Faz 46 — raydaki sayılar kip değişince de doğru
  renderPanels();
  if(typeof renderCredits === "function") renderCredits();
  const t = totals();
  const over = DATA.maxLoad && t.load > DATA.maxLoad;
  /* ★ Plan dışı ders SAYILIYOR ama SAYILMIYOR: kredisi dönem yüküne girer
     (kayıtta da öyle), hiçbir plan şartını doldurmaz. İkisi aynı satırda
     yazmazsa kullanıcı 13 krediyi görüp "%43 → %50 olmalıydı" diye
     düşünüyor. Sessiz kalmak, farkı hataya çeviriyordu. */
  const disKredi = picks().filter(p => p.cand.role === "PLAN_DISI")
    .reduce((a, p) => a + (p.cand.credits || 0), 0);
  /* ★★ FAZ 56 — ÖZET BİR SATIR YIĞINI DEĞİL.
     Eski hâli 240px'lik sütunda yedi parçalı bir esnek satırdı ve sarınca
     "sınır 22 kredi puan 792.5" gibi birbirine yapışık okunuyordu; asıl
     soru ("sınıra ne kadar yakınım") bir hesap istiyordu. Şimdi:
       · yük ve sınır TEK bakışta — büyük sayı + ölçek (aşınca kırmızı VE
         "aşıldı" yazıyor; renk tek işaret değil),
       · DOLU şube varsa adıyla (ızgaradaki rozetin özeti),
       · lejant her ikinci programın KENDİ renginde. ⚠️ Eskiden nokta
         `var(--cap)`e sabitti: yandal öğrencisi amber bir "yandal" noktası
         görüyordu, blokları ise mavi.
       · "puan" ne olduğunu söylüyor (dokununca açıklama — Faz 51). */
  const oran = DATA.maxLoad ? Math.min(1, t.load / DATA.maxLoad) : 0;
  const cevrimici = picks().filter(p => p.sec.online).length;      // Faz 101
  const ikincil = DATA.unitLabel === "kredi"
    ? `${t.ects} AKTS` : `${t.credits} kredi`;
  const doluSube = picks().filter(p => p.sec.capacity &&
    Math.max(0, typeof p.sec.free === "number" ? p.sec.free
      : p.sec.capacity - (p.sec.enrolled || 0)) === 0);
  $("#schedSummary").innerHTML = `
    <div class="yukust"><b class="mono yuksayi${over ? " over" : ""}">${t.load}</b>
      <span>${DATA.maxLoad ? `/ <span class="mono">${DATA.maxLoad}</span> ` : ""}${
        esc(DATA.unitLabel)}</span>${over ? ' <span class="over">aşıldı</span>' : ""}</div>
    ${DATA.maxLoad ? `<div class="yuk${over ? " asti" : ""}" role="img"
      aria-label="dönem yükü ${t.load} / ${DATA.maxLoad} ${esc(DATA.unitLabel)}${
        over ? " — sınır aşıldı" : ""}"><i style="width:${(oran * 100).toFixed(0)}%"></i></div>` : ""}
    <div class="ozetsatir">${t.n} ders · <span class="mono">${ikincil}</span>${
      cevrimici ? ` · <span class="mono">${cevrimici}</span> çevrimiçi` : ""}</div>
    ${haftaSekli()}
    ${zorlukOzeti()}
    ${eforButcesi()}
    ${disKredi ? `<div class="planout">bunun <b class="mono">${disKredi}</b>
      kredisi <b>plan dışıdır</b>; yüke sayılır, şart karşılamaz</div>` : ""}
    ${doluSube.length ? `<div class="ozetdolu">${doluSube.map(p => {
      const b = bosSube(p.cand.course);
      return `<div class="ozetdolusatir"><span class="yerdurum dolu">dolu</span>
        <b class="mono">${esc(p.cand.course)}</b>${b
          ? ` <button class="ghost mini" data-bosa="${esc(p.cand.course)}"
              data-crn="${esc(b.crn)}">boş şubeye geç</button>
            <span class="ozetnot">CRN <span class="mono">${esc(b.crn)}</span> ·
              <span class="mono">${yerSayisi(b)}</span> boş yer · çakışmıyor</span>`
          : ` <span class="ozetnot">uygun boş şube bulunmamaktadır; kontenjanın izlenmesi önerilir</span>`}</div>`;
    }).join("")}</div>` : ""}
    ${tekrarOzeti()}
    <div class="ozetlejant">${lejantOgeleri()}
      <button type="button" class="ghost mini" id="renkAyarBtn" data-renkler>Renkler</button>
    </div>
    <div class="ozetpuan"><span>öneri puanı</span> <b class="mono">${t.score}</b>
      ${bilgiDugmeHTML("ozetPuanBilgi", "Öneri puanı açıklaması")}</div>
    ${bilgiKutuHTML("ozetPuanBilgi", "Programdaki derslerin puanlarının toplamıdır (kritik yol, açtığı dersler, zorunluluk ve kontenjan). Öneriler bu sayıya göre sıralanır; tek başına bir değerlendirme notu değildir.")}
    ${tercihNotu()}`;
  $("#schedSummary").querySelectorAll("[data-bosa]").forEach(b =>
    b.addEventListener("click", () => choose(b.dataset.bosa, b.dataset.crn)));
  $("#schedSummary").querySelectorAll("[data-hafiflet]").forEach(b =>  // Faz 103
    b.addEventListener("click", () => removeCourse(b.dataset.hafiflet)));
  $("#schedSummary").querySelectorAll("[data-tekrar]").forEach(b =>   // Faz 73
    b.addEventListener("click", () => choose(b.dataset.tekrar, b.dataset.crn)));
  /* Faz 101 — "değiştirildi" yalnız ızgara TANINAN hiçbir programa (öneri,
     kaydedilen, alternatif) eşit değilse; "Öneriye dön" seçili öneriden
     farklıysa (kaydedilen programdan öneriye geçmenin yolu). */
  $("#editState").hidden = !!izgaraKaynagi();
  $("#reset").hidden = !edited();
  $("#reset").title = `Öneri ${active + 1} ızgaraya yüklenir (geri alınabilir)`;
  renderSaveState();
  renderFloor();
  renderGnoHedef();          // Faz 57 — seçim değişince gereken ortalama da
  renderNotSenaryo();        // Faz 71 — dönem sonu not senaryosu
  renderDonemPuan();         // Faz 172 — dönem içi puan & final hedefi
  kalmaCiz();                // Faz 75 — program değişince "yeniden hesapla"
  renderArzUyarisi();
  renderDonemUyarisi();
  renderGeri();
  renderPrintCrn();

  const cells = {}, spans = {}, timeless = [];
  /* ★ Meşgul saatler ders bloklarıyla AYNI hücre haritasına giriyor.
     Ayrı bir katman çizseydik üst üste binerlerdi; motor zaten bu saatlere
     ders koymuyor (bkz. REC.busy_sections), ızgara da öyle davranmalı. */
  (DATA.busy || []).filter(b => b.ok).forEach((b, i) => {
    const a = Math.max(0, Math.floor((b.start - T0) / STEP));
    const z = Math.min(ROWS, Math.ceil((b.end - T0) / STEP));
    if(z <= a) return;
    cells[`${b.day}-${a}`] = {busy: b, span: Math.max(1, z - a)};
    for(let r = a + 1; r < z; r++) spans[`${b.day}-${r}`] = true;
  });
  picks().forEach(p => {
    if(!p.sec.meetings.length){ timeless.push(p); return; }
    p.sec.meetings.forEach(m => {
      const a = Math.max(0, Math.floor((m.start-T0)/STEP));
      const b = Math.min(ROWS, Math.ceil((m.end-T0)/STEP));
      cells[`${m.day}-${a}`] = {p, m, span: Math.max(1, b-a)};
      for(let r=a+1; r<b; r++) spans[`${m.day}-${r}`] = true;
    });
  });

  /* ★★ FAZ 39 — IZGARA KULLANILAN ARALIĞA KIRPILIYOR.
     Ölçüm: 540px'lik ızgaranın **177px'i** (%33) alttaki boş saatlerdi —
     dersler 16:29'da bitiyor, ızgara 21:00'a kadar sürüyordu. Boş satırlar
     günü olduğundan boş gösteriyor ve mobilde ekranı yiyordu.
     ⚠️ Boş hücre BİR ÖZELLİK ("tıkla → o saate uyan dersler"), o yüzden
     saatler SİLİNMİYOR: dolu aralığın bir saat öncesi/sonrası duruyor ve
     gizlenen aralık düğmede AÇIKÇA yazıyor. */
  let ilk = ROWS, son = -1;
  for(let r = 0; r < ROWS; r++)
    for(let d = 1; d <= 5; d++)
      if(cells[`${d}-${r}`] || spans[`${d}-${r}`]){
        if(r < ilk) ilk = r;
        if(r > son) son = r;
      }
  const PAY = 60 / STEP;                    // bir saatlik pay
  let rBas = 0, rSon = ROWS;
  if(son >= 0 && !GRID_TUM){
    rBas = Math.max(0, Math.floor((ilk - PAY) / PAY) * PAY);
    rSon = Math.min(ROWS, Math.ceil((son + 1 + PAY) / PAY) * PAY);
    if(rSon - rBas < 6 * PAY) rSon = Math.min(ROWS, rBas + 6 * PAY);
  }
  const gizli = (rBas > 0 ? 1 : 0) + (rSon < ROWS ? 1 : 0);
  const aralikDugme = son < 0 ? "" : (GRID_TUM
    ? `<button class="ghost mini" id="gridKisalt">saatleri kısalt</button>`
    : (gizli ? `<button class="ghost mini" id="gridTum">tüm günü göster
         (${hhmm(T0)}–${hhmm(T1)})</button>` : ""));
  const yogunlukHtml = `<span class="gridyogun"><span>Izgara:</span>
    <span class="radios" id="gridYogunluk" role="group" aria-label="Izgara görünümü">
      <button type="button" data-yogunluk="rahat" aria-pressed="${GRID_YOGUNLUK !== "siki"}">Rahat</button>
      <button type="button" data-yogunluk="siki" aria-pressed="${GRID_YOGUNLUK === "siki"}">Sıkı</button>
    </span></span>`;
  $("#gridAralik").innerHTML = `<span class="gridaralik-sol">${aralikDugme}</span>${yogunlukHtml}`;

  let html = `<thead><tr><th></th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody>`;
  for(let r=rBas; r<rSon; r++){
    const min = T0 + r*STEP, onHour = min % 60 === 0;
    html += `<tr class="${onHour ? "hr" : "half"}"><td class="hour mono">${
      onHour ? hhmm(min) : ""}</td>`;
    for(let d=1; d<=5; d++){
      const key = `${d}-${r}`;
      if(spans[key]) continue;
      const c = cells[key];
      if(!c){
        html += `<td class="free" data-day="${d}" data-min="${min}" tabindex="0"
          role="button" aria-label="${DAYS[d-1]} ${hhmm(min)} boş — ders ekle"></td>`;
        continue;
      }
      if(c.busy){
        const btur = mesgulTurGetir(c.busy);
        const bEtiket = c.busy.label || (MESGUL_TURLERI[btur] || "meşgul");
        html += `<td rowspan="${c.span}" class="busycell"><div class="blk mesgul"
          data-busy="${esc(c.busy.raw)}" data-btur="${esc(btur)}" tabindex="0" role="button"
          title="Kaldırmak için tıklayınız">
          <b>${esc(bEtiket)}</b>
          <small class="mono">${hhmm(c.busy.start)}–${hhmm(c.busy.end)}</small>
        </div></td>`;
        continue;
      }
      /* ⚠️ Hoca adı hücreye YAZILMIYOR, `title` olarak veriliyor: ızgara
         hücresi zaten dar ve ders kodu okunmaz hale gelirdi. Şube seçme
         penceresinde tam adıyla duruyor. */
      /* ★ Izgara hücresinde artık DERS ADI ve CRN de var (ilk kullanıcı
         incelemesi C1/C2): birinci sınıf öğrencisi "EHB 222E"nin hangi ders
         olduğunu bilmiyor, ve kayıt gününün asıl sayısı CRN.
         ⚠️ Ad hücreye SIĞMAYABİLİR; kesiliyor ama `title` tam adı taşıyor —
         bilgi kaybolmuyor, yalnız yer darsa görünmüyor. */
      const kld = kilitliMi(c.p.cand.course, c.p.sec.crn);
      html += `<td rowspan="${c.span}"><div class="blk ${
          c.p.sec.online ? "online" : ""} ${kld ? "kilit" : ""}"
          data-role="${c.p.cand.role}"
          data-course="${esc(c.p.cand.course)}" tabindex="0" role="button"
          style="${tonStil(c.p.cand.course, c.p.cand.role)}" ${drOz(c.p.cand.course, c.p.cand.role)}
          title="${esc([c.p.cand.course, c.p.cand.name, c.p.sec.instructor,
                        "CRN " + c.p.sec.crn,
                        c.p.sec.online ? "çevrimiçi" : yerBaslik(c.m),
                        kld ? kilitBaslik(c.p.cand.course) : ""]
                       .filter(Boolean).join(" · "))}">
          ${kld ? `<span class="kilitim">${KILIT_SVG}</span>` : ""}
          <b class="mono">${esc(c.p.cand.course)}</b>
          ${c.p.cand.name ? `<span class="blkad">${esc(c.p.cand.name)}</span>` : ""}
          <small class="mono">${hhmm(c.m.start)}–${hhmm(c.m.end)}
            ${c.p.sec.online ? "çevrimiçi" : `<span class="yer">${esc(yerYazi(c.m))}</span>`}
            · ${esc(c.p.sec.crn)}${yerDurumu(c.p.sec)}${gecisNotu(c.p, c.m)}</small></div></td>`;
    }
    html += `</tr>`;
  }
  $("#grid").dataset.yogunluk = GRID_YOGUNLUK;
  $("#grid").innerHTML = html + `</tbody>`;
  $("#grid").querySelectorAll(".blk").forEach(el =>
    bind(el, () => courseDialog(el.dataset.course)));
  $("#grid").querySelectorAll("td.free").forEach(el =>
    bind(el, () => slotDialog(+el.dataset.day, +el.dataset.min)));
  const gt = $("#gridTum"), gk = $("#gridKisalt");
  if(gt) gt.addEventListener("click", () => { GRID_TUM = true;  render(); });
  if(gk) gk.addEventListener("click", () => { GRID_TUM = false; render(); });
  $("#gridAralik").querySelectorAll("[data-yogunluk]").forEach(btn =>
    btn.addEventListener("click", () => {
      GRID_YOGUNLUK = btn.dataset.yogunluk === "siki" ? "siki" : "rahat";
      localStorage_set("izgaraYogunluk", GRID_YOGUNLUK);
      $("#grid").dataset.yogunluk = GRID_YOGUNLUK;
      $("#gridAralik").querySelectorAll("[data-yogunluk]").forEach(x =>
        x.setAttribute("aria-pressed", String(x.dataset.yogunluk === GRID_YOGUNLUK)));
    }));
  $("#grid").querySelectorAll(".blk.mesgul").forEach(el =>
    bind(el, () => busyDialog(null, null, el.dataset.busy)));

  renderDayList();
  esDersBagla();

  /* ★ Faz 111 — ek sınav şubesi, saati ilan edilmemişler grubunda DEĞİL: saati
     hiç yok, bir ders değil, bir sınav hakkı. Ayrı başlık, kısa açıklama. */
  const notimeGrup = (liste, baslik, aciklama) => liste.length ? `
    <div class="eyebrow" style="margin-bottom:6px">${baslik}</div>
    ${aciklama ? `<div class="meta" style="margin-bottom:6px">${aciklama}</div>` : ""}
    <div class="blocklist">${liste.map(p =>
      `<div class="blockitem" data-course="${esc(p.cand.course)}" tabindex="0"
         role="button" style="cursor:pointer"><b class="mono">${esc(p.cand.course)}</b>
        <span class="tag ${p.cand.role}" style="margin-left:4px">${p.cand.role}</span>
        CRN ${esc(p.sec.crn)} · ${p.sec.sinav ? esc(p.sec.sinav.toLowerCase()) + " · " : ""}${
        p.cand.credits} kredi</div>`).join("")}</div>` : "";
  const sinavli = timeless.filter(p => p.sec.sinav);
  $("#notime").innerHTML =
    notimeGrup(timeless.filter(p => !p.sec.sinav), "Saati ilan edilmemiş", "")
    + notimeGrup(sinavli, "Ek sınav",
        `Ders saati yoktur; ek sınav hakkı azami öğrenim süresini dolduran
         öğrencilere tanınır (2547 sayılı Kanun m. 44/c).`);
  $("#notime").querySelectorAll("[data-course]").forEach(el =>
    bind(el, () => courseDialog(el.dataset.course)));

  renderCandFilters();
  renderCandidates();
}

function bind(el, fn){
  el.addEventListener("click", fn);
  el.addEventListener("keydown", e => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); fn(); }
  });
}

/* ---------- seçim işlemleri ---------- */
/* ★ Faz 25/D2 — GERİ AL. Yanlışlıkla ders çıkarınca geri getirmenin yolu
   yoktu; "Öneriye dön" tüm programı sıfırlıyordu, yani bir hatayı düzeltmek
   için bütün emeği silmek gerekiyordu.

   ⚠️ Yığın SEÇİMİN TAMAMINI saklıyor, "şu dersi geri koy" değil: bir ders
   eklemek çakışan başkalarını da çıkarabiliyor (havuz kuralı, saat çakışması).
   Tek dersi geri koymak, onunla birlikte düşenleri geride bırakırdı. */
const GERI = [];
const GERI_DERINLIK = 20;

function geriKaydet(etiket){
  GERI.push({sel: sel.map(x => ({...x})), etiket});
  if(GERI.length > GERI_DERINLIK) GERI.shift();
}

function geriAl(){
  const onceki = GERI.pop();
  if(!onceki) return false;
  sel = onceki.sel;
  render();
  return true;
}

function renderGeri(){
  const b = $("#undo");
  if(!b) return;
  b.hidden = !GERI.length;
  const son = GERI[GERI.length - 1];
  b.textContent = son && son.etiket ? `Geri al: ${son.etiket}` : "Geri al";
}

/* ---------- SAATE KİLİT (Faz 45) ----------
   Kullanıcı isteği 17.09.2026: *"dersleri saate kitleme ve önerilerin onun
   etrafında şekillenmesi"*.

   ★ Kilit `sel` (senin seçimin) DEĞİL, bir AYAR: motora giriyor ve bütün
   öneriler onun etrafında kuruluyor. O yüzden sunucuya yazılıyor ve
   sayfa yenilenince duruyor — "geri al" ile kaybolan bir şey değil.

   ⚠️ Kilit ile "programımda dursun" AYNI ŞEY DEĞİL. Motor bir dersi
   programda tutup ŞUBESİNİ kaydırabiliyor (daha ucuz şube bulunca). Kilit
   şubeyi — dolayısıyla saati — sabitliyor. */
const KILIT_SVG = `<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"
  ><path d="M3.4 5.2V3.6a2.6 2.6 0 0 1 5.2 0v1.6" stroke="currentColor"
    stroke-width="1.3" stroke-linecap="round"/><rect x="2.1" y="5.2" width="7.8"
    height="5.6" rx="1.1" fill="currentColor"/></svg>`;

/** Motorun UYGULADIĞI kilitler (ders → kilit). Okunamayan ya da aynı derse
    ikinci kez yazılmış satırlar burada yok — onlar yalnız şeritte, "uygulanmıyor"
    diye görünüyor. */
function kilitler(){
  const m = {};
  (DATA.locked || []).forEach(l => {
    if(l.tur === "sube" || l.tur === "aralik") m[l.course] = l;
  });
  return m;
}
/* ★★ FAZ 53 — SAAT ARALIĞINA KİLİT. 12:30 veriden seçildi (motor:
   `KILIT_ONAYAR`): hiçbir ders 12:00'de başlamıyor, sabah dersleri en geç
   12:29'da bitiyor, öğleden sonrakiler 12:30'da başlıyor. */
const OGLE = 12 * 60 + 30;
const KILIT_ARALIKLARI = [
  {aralik: "00:00-12:30", lo: 0, hi: OGLE, ad: "sabah", yonelme: "sabaha",
   dugme: "Sabah olsun", aciklama: "12:30'dan önce biten şube"},
  {aralik: "12:30-24:00", lo: OGLE, hi: 1440, ad: "öğleden sonra",
   yonelme: "öğleden sonraya", dugme: "Öğleden sonra olsun",
   aciklama: "12:30'da ya da sonra başlayan şube"},
];
/** Şubenin BÜTÜN saatleri aralıkta mı? Saati ilan edilmemiş şube UYMAZ
    (motordaki `araliga_uyar` ile aynı tanım). */
function araligaUyar(sec, lo, hi){
  const ms = (sec && sec.meetings) || [];
  return ms.length > 0 && ms.every(m => lo <= m.start && m.end <= hi);
}
/** Kilidin kısa adı — rozet, ızgara başlığı ve not aynı sözü kullansın. */
function kilitEtiketi(l){
  if(l.tur !== "aralik") return "CRN " + l.crn;
  const on = KILIT_ARALIKLARI.find(k => k.lo === l.lo && k.hi === l.hi);
  return on ? on.ad : `${hhmm(l.lo)}–${hhmm(l.hi)} arası`;
}
/** "…'e kilitli" için yönelme hâli: sabaha · öğleden sonraya · 10:30–15:30 arasına. */
function kilitYonelme(l){
  if(l.tur !== "aralik") return "CRN " + l.crn + " şubesine";
  const on = KILIT_ARALIKLARI.find(k => k.lo === l.lo && k.hi === l.hi);
  return on ? on.yonelme : `${hhmm(l.lo)}–${hhmm(l.hi)} arasına`;
}
/** Bu ders (istenirse: bu şube) kilidi KARŞILIYOR mu? Aralık kilidinde şube
    serbest; ekrandaki şube aralığa uyuyorsa kilitli sayılır. */
function kilitliMi(course, crn){
  const l = kilitler()[course];
  if(!l) return false;
  if(crn === undefined) return true;
  if(l.tur === "aralik") return araligaUyar(sectionOf(course, crn), l.lo, l.hi);
  return l.crn === crn;
}
/** Kilidi aç/kapat. `crn` ve `aralik` boşsa AÇMA demek (sunucu uçu öyle
    okuyor); aynı kilit yeniden gönderilirse de açılıyor. */
async function kilitYaz(course, crn, btn, aralik){
  const eski = btn ? btn.innerHTML : "";
  if(btn){ btn.disabled = true; btn.textContent = "…"; }
  try{
    applyState(await api("/api/kilit", {course, crn: crn || "", aralik: aralik || ""}));
    const d = $("#detail");
    if(d && d.open) d.close();
  }catch(err){
    /* ⚠️ Burada etiket KORUNUYOR (düğmede kilit simgesi var, yazıya
       çevirmek simgeyi yok ederdi) — hata `title`da ve canlı bölgede. */
    if(btn){ btn.disabled = false; btn.innerHTML = eski;
             btn.title = "hata: " + err.message; }
    say2("hata: " + err.message);
  }
}

function kilitButonu(course, crn){
  /* Statik tek dosyada (`make ui`) yazacak bir yer yok; sahte bir düğme
     göstermek kaydetmediğini gizlemek olurdu (bkz. `watchButton`). */
  if(!DATA.live) return "";
  /* ⚠️ Yalnız ŞUBE kilidi "açık" sayılıyor: ders öğleden sonraya kilitliyken
     bu düğme "Kilidi aç" deseydi, basan kişi hangi kilidi açtığını bilmezdi. */
  const l = kilitler()[course];
  const on = !!l && l.tur !== "aralik" && l.crn === crn;
  return `<button class="ghost" id="kilitBtn" data-course="${esc(course)}"
    data-crn="${esc(crn)}" aria-pressed="${on}"
    style="${on ? "color:var(--ink);border-color:var(--ink)" : ""}"
    >${on ? "Kilidi aç" : "Bu saate kilitle"}</button>`;
}

/* ★★ FAZ 53 — "Bu ders SABAH olsun, şubesi fark etmez" (yapılacaklar 2.4).
   Faz 45'te tek yol bir şube seçip ona kilitlemekti; ölçüldü, o yol
   aralıktaki öbür şubeleri motordan saklıyordu ve 139 denemenin 22'sinde
   hiç program çıkmıyordu. Her düğme o aralığa BÜTÜNÜYLE uyan şube sayısını
   yazıyor — sıfırsa düğme kapalı ve nedeni yazılı (bilinmeyen saatli şube
   sayılmıyor, "sabah" diye iddia edilemez). */
function kilitAralikSatiri(cand){
  if(!DATA.live) return "";
  const l = kilitler()[cand.course];
  const dugmeler = KILIT_ARALIKLARI.map(k => {
    const n = cand.sections.filter(s => araligaUyar(s, k.lo, k.hi)).length;
    const on = !!l && l.tur === "aralik" && l.lo === k.lo && l.hi === k.hi;
    return `<button class="ghost kilitaralik" data-aralik="${k.aralik}"
      data-course="${esc(cand.course)}" aria-pressed="${on}"
      ${n || on ? "" : `disabled title="${esc(k.aciklama)} yok"`}
      >${on ? `${k.ad[0].toLocaleUpperCase("tr") + k.ad.slice(1)} kilidini aç`
             : k.dugme}<span class="kilitsay"> · ${n ? `${n} şube` : "şubesi yok"}</span></button>`;
  }).join("");
  return `<div class="kilitgrup" role="group" aria-label="Saat aralığına kilitle">
    <span class="kilitgrupad">Şube fark etmez, saat önemliyse:</span>${dugmeler}</div>`;
}

/* `disKip`: ders AKTİF kipin havuzunda değil. `oneren`: onu havuzunda tutan
   kipin sırası, yoksa -1.

   ⚠️ Motor kilidi YALNIZ o kipin havuzundaki derse bağlıyor
   (`recommend.build_schedules`: `locked = {… if k in havuzda}`) — yani bu
   kipte kilit SESSİZCE bağlamaz. Düğmeyi gizlemiyoruz (öbür kipte gerçekten
   işe yarıyor); ne yapıp ne yapmayacağını yazıyoruz. */
function kilitNotu(course, crn, disKip, oneren){
  if(!DATA.live) return "";
  if(disKip)
    return `<div class="why" style="margin-top:8px">⚠️ Kilit <b>bu kipte
      uygulanmaz</b>; ders bu kipin aday havuzunda bulunmamaktadır.${
      oneren >= 0 ? ` Kilitlendiğinde <b>${esc(MODES[oneren].label)}</b> kipinin
      önerilerinde bu şube sabit tutulur.` : ""}</div>`;
  const l = kilitler()[course];
  if(l && l.tur === "aralik")
    return `<div class="why" style="margin-top:8px"><b>${esc(ilkBuyuk(kilitYonelme(l)))}
      kilitli</b>: öneriler bu dersi o saatlere uyan ${l.uyan.length} şubeden
      birinde tutar; <b>şube araç tarafından seçilir</b>.${
      kilitliMi(course, crn) ? "" : ` ⚠️ Ekrandaki
      <span class="mono">CRN ${esc(crn)}</span> bu aralığın <b>dışındadır</b>;
      elle yapılan değişiklikten sonra öneriye dönüldüğünde kilit yeniden uygulanır.`}
      "Bu saate kilitle" seçildiğinde aralık kilidi <b>bu şubeye</b> dönüştürülür.</div>`;
  if(l && l.crn !== crn)
    return `<div class="why" style="margin-top:8px">Bu ders
      <span class="mono">CRN ${esc(l.crn)}</span> şubesine kilitlidir; ekrandaki
      şube <span class="mono">CRN ${esc(crn)}</span>. Kilitlendiğinde kilit
      <b>bu şubeye taşınır</b>; bir derste yalnızca bir kilit bulunabilir.</div>`;
  if(l)
    return `<div class="why" style="margin-top:8px">Saate kilitli: öneriler
      bu dersi <b>bu şubede</b> tutarak kalan programı <b>buna göre</b> oluşturur.</div>`;
  return `<div class="why" style="margin-top:8px">Kilitlendiğinde araç bu dersi
    <b>bu şubede</b> tutar ve kalan programı buna göre oluşturur. Kilitlenmezse
    ders programda kalabilir; ancak <b>şubesi (dolayısıyla saati) değişebilir</b>.
    Yalnızca saat önemliyse <b>sabah</b> veya <b>öğleden sonra</b> kilidi
    kullanılabilir; bu durumda o saatlerdeki bütün şubeler denenir.</div>`;
}

/** Izgara/gün listesi için: "sabaha kilitli" · "CRN 13601 şubesine kilitli".
    ⚠️ Telefon satırında simge `aria-hidden`dı; ekran okuyucu kilidi hiç
    duymuyordu (Faz 53'te fark edildi) — artık bu metin simgenin adı. */
function kilitBaslik(course){
  const l = kilitler()[course];
  return l ? kilitYonelme(l) + " kilitli" : "";
}

function ilkBuyuk(s){
  return s ? s[0].toLocaleUpperCase("tr") + s.slice(1) : s;
}

function wireKilit(){
  const b = $("#kilitBtn");
  /* ⚠️ Şube düğmesi yalnız ŞUBE kilidini açar; ders bir aralığa kilitliyken
     basmak, aralık kilidini BU ŞUBEYE çevirir (sunucu: bir derste tek kilit). */
  if(b) b.addEventListener("click", () => {
    const l = kilitler()[b.dataset.course];
    const acik = !!l && l.tur !== "aralik" && l.crn === b.dataset.crn;
    kilitYaz(b.dataset.course, acik ? "" : b.dataset.crn, b);
  });
  document.querySelectorAll("#detail .kilitaralik").forEach(d =>
    d.addEventListener("click", () =>
      /* Aynı aralık yeniden gönderilince sunucu kilidi AÇIYOR. */
      kilitYaz(d.dataset.course, "", d, d.dataset.aralik)));
}

/** Izgaranın üstündeki şerit: hangi dersler kilitli, biri tutmuyorsa neden. */
function renderKilitNot(){
  const el = $("#kilitNot");
  if(!el) return;
  const list = DATA.locked || [];
  if(!list.length){ el.hidden = true; return; }
  el.hidden = false;
  /* ★ Faz 53: motorun UYGULADIĞI kilitler ile uygulamadığı satırlar ayrı.
     Elle yazılıp okunamayan (`"BLG 351E@8.30-12.30"`) ya da aynı derse
     ikinci kez yazılmış satır motora GİRMİYOR — ve bu söyleniyor. Faz 45'te
     `_kilit_ayikla` onları atlıyordu, docstring "arayüz söylüyor" diyordu
     ama hiçbir yerde görünmüyorlardı. */
  const uygulanan = list.filter(l => l.tur === "sube" || l.tur === "aralik");
  const okunmayan = list.filter(l => l.tur === "bozuk" || l.tur === "golge");
  const ad = (l) => `<span class="mono">${esc(l.course)}</span>`;
  const satirAd = (l) => `<span class="mono">${esc(l.satir)}</span>`;
  /* ★ Sunucusuz tek dosyada (`make ui`) kilit YİNE UYGULANIYOR — ayardan
     okunuyor — ama açılamıyor. Düğmeleri göstermek yerine bunu yazıyoruz;
     tıklanınca hiçbir şey yapmayan bir düğme, kaydetmediğini gizlerdi. */
  if(!DATA.live){
    el.innerHTML = `<b>${uygulanan.length} ders saate kilitli</b>
      (${uygulanan.map(l => `${ad(l)} · ${esc(kilitEtiketi(l))}`).join(", ")}).
      Öneriler bu derslere göre oluşturulmuştur.${okunmayan.length ? ` ⚠️
      ${okunmayan.length} kilit satırı <b>uygulanmamaktadır</b>
      (${okunmayan.map(satirAd).join(", ")}).` : ""} Kilidi kaldırmak için
      uygulamayı <span class="mono">make app</span> ile başlatınız veya
      <span class="mono">settings.toml</span> dosyasındaki
      <span class="mono">kilitli</span> satırını düzenleyiniz.`;
    return;
  }
  const kirik = uygulanan.filter(l => !l.ok);
  el.classList.toggle("tutmuyor", kirik.length > 0 || okunmayan.length > 0 ||
    (!(M().schedules || []).length && !!kilitliBuKipte().length));
  const rozet = uygulanan.map(l => `<button class="ghost mini" data-ac="${esc(l.course)}"
      title="kilidi aç">${esc(l.course)} · ${esc(kilitEtiketi(l))}${
      l.ok ? "" : " ✗"} ✕</button>`).join("") +
    okunmayan.map(l => `<button class="ghost mini" data-satir="${esc(l.satir)}"
      title="bu satırı sil">${esc(l.satir)} ✗ ✕</button>`).join("");
  /* ⚠️ TUTMAYAN kilit gizlenmiyor. Dönem/şube değişince CRN kaybolabiliyor;
     satırı sessizce düşürseydik kullanıcı "kilitlemiştim, saati neden
     kaydı?" diye sorardı — ya da daha kötüsü, hiç sormazdı. */
  /* ★ EKRANDAKİ ŞUBE İLE KİLİT AYRIŞMIŞ olabilir: kilitli bir dersin
     şubesini elle değiştirmek kilidi TAŞIMIYOR (ayara sessizce yazmak
     istemiyoruz). O zaman ızgarada kilit rozeti de çıkmıyor ve kullanıcı
     kilidin düştüğünü sanabilir. Ayrışmayı burada söyleyip taşımayı tek
     düğmeye indiriyoruz. Aralık kilidinde ayrışma = ekrandaki şube
     aralığın DIŞINDA (Faz 53). */
  const kayan = uygulanan.map(l => {
    const s = sel.find(x => x.course === l.course);
    return (s && !kilitliMi(l.course, s.crn)) ? {l, crn: s.crn} : null;
  }).filter(Boolean);
  /* ★★ SONUÇ BOŞSA SEBEBİ BURADA YAZILI. Kilit sert kısıt: iki kilit
     çakışırsa ya da kilitli şube meşgul saate denk gelirse motor hiçbir
     program kuramıyor. Sekme şeridinde yalnız kısa sebep var; hangi
     kilitlerin bağladığı ve nasıl açılacağı burada.
     ⚠️ Faz 53'e kadar bu cümle BAZEN YANLIŞTI: düşük puanlı tek bir derse
     kilit (ör. ALM 102) motoru bütçe tükenene kadar ölü dallarda
     dolaştırıyor ve hiç program çıkmıyordu — tek kilit, hiç meşgul saat
     yokken "birbiriyle çakışıyor" deniyordu. Motor artık kilitli dersi
     önce yerleştiriyor; boş sonuç gerçekten bir çakışma demek. */
  const bagli = kilitliBuKipte();
  /* Kilit duruyor ve şubesi açık (`ok`), ama ders BU kipin havuzunda yok. */
  const kapsamDisi = uygulanan.filter(l => l.ok && !bagli.includes(l));
  const kipAdi = (course) => {
    const i = MODES.findIndex(m => (m.candidates || []).some(c => c.course === course));
    return i >= 0 ? MODES[i].label : "";
  };
  const bosSonuc = !(M().schedules || []).length;
  const neden = (l) => l.neden === "sube" ? `CRN ${esc(l.crn)} bu kipte açık değildir`
    : l.neden === "aralik" ? `bu dersin <b>${esc(kilitEtiketi(l))}</b> saatlerine
        tamamen uyan şubesi bulunmamaktadır`
    : "bu ders artık aday listesinde bulunmamaktadır";
  el.innerHTML = `${uygulanan.length ? `<b>${uygulanan.length} ders saate kilitli.</b>` : ""}
    ${/* ⚠️ Giriş cümlesi KOŞULLU: kilitlerin hepsi bu kipin havuzu dışındaysa
          "etrafında kuruluyor" demek düpedüz yanlış olurdu — motor onları bu
          kipte hiç görmüyor (Faz 49). */ ""}
    ${!uygulanan.length ? "" : bagli.length ? `Öneriler ${bagli.length < uygulanan.length
        ? `bu kipte bağlayan <b>${bagli.length}</b> dersin`
        : "bu derslerin"} saatini sabit tutarak <b>buna göre</b> oluşturulmaktadır.`
      : `<b>Bu kipte hiçbir kilit uygulanmamaktadır.</b>`}
    ${bosSonuc && bagli.length ? `<div style="margin-top:6px;color:var(--danger)">
      <b>Bu kipte program oluşturulamadı.</b> Bu kipte uygulanan
      ${bagli.length} kilit (${bagli.map(ad).join(", ")}) birbiriyle veya
      meşgul saatlerle çakışmaktadır. Aşağıdan bir kilidi kaldırınız.
      </div>` : ""}
    ${kirik.length ? `<div style="margin-top:6px;color:var(--danger)">
      ${kirik.map(l => `${ad(l)} kilidi <b>uygulanamıyor</b>: ${neden(l)}.`).join("<br>")}
      </div>` : ""}
    ${okunmayan.length ? `<div style="margin-top:6px;color:var(--danger)">
      ${okunmayan.map(l => `${satirAd(l)} <b>uygulanmamaktadır</b>: ${l.tur === "golge"
        ? `aynı ders için sonradan yazılan kilit geçerlidir`
        : `satır okunamadı; geçerli biçim <span class="mono">DERS@CRN</span> veya
           <span class="mono">DERS@SS:DD-SS:DD</span>`}.`).join("<br>")}
      </div>` : ""}
    ${/* ★★ FAZ 49 — KAPSAM DIŞI KİLİT. Motor kilidi yalnız o kipin
          havuzundaki derse bağlıyor; kilitli üst dönem dersi "5. dönem +
          alttan" kipinde sessizce yok sayılıyordu ve şerit yine
          "etrafında kuruluyor" diyordu. Tutmayan kilitle aynı sınıf:
          söylenmeden bırakılamaz, ama HATA da değil — öbür kipte
          çalışıyor, o yüzden kırmızı değil. */ ""}
    ${kapsamDisi.length ? `<div style="margin-top:6px">
      ${kapsamDisi.map(l => `${ad(l)} kilidi <b>bu kipte uygulanmamaktadır</b>;
        ders bu kipin aday havuzunda bulunmamaktadır${
        kipAdi(l.course) ? `. Kilit <b>${esc(kipAdi(l.course))}</b> kipinde uygulanır`
                         : ""}.`).join("<br>")}
      </div>` : ""}
    ${kayan.length ? `<div style="margin-top:6px">
      ${kayan.map(k => `${ad(k.l)} ekranda <span class="mono">CRN ${esc(k.crn)}</span>,
        kilit <span class="mono">${esc(kilitEtiketi(k.l))}</span>${k.l.tur === "aralik"
          ? " (ekrandaki şube bu saatlerin dışındadır)" : ""} —
        <button class="ghost mini" data-tasi="${esc(k.l.course)}"
          data-crn="${esc(k.crn)}">${k.l.tur === "aralik"
            ? "kilidi bu şubeye çevir" : "kilidi buraya taşı"}</button>`).join("<br>")}
      </div>` : ""}
    <div class="kilitsatir">${rozet}
      ${list.length > 1 ? `<button class="ghost mini" id="kilitHepsi"
        >tüm kilitleri kaldır</button>` : ""}</div>`;
  el.querySelectorAll("[data-ac]").forEach(b =>
    b.addEventListener("click", () => kilitYaz(b.dataset.ac, "", b)));
  el.querySelectorAll("[data-satir]").forEach(b =>
    b.addEventListener("click", async () => {
      b.disabled = true;
      try{ applyState(await api("/api/kilit", {satir: b.dataset.satir})); }
      catch(e){ hataBildir(b, e); }
    }));
  el.querySelectorAll("[data-tasi]").forEach(b =>
    b.addEventListener("click", () => kilitYaz(b.dataset.tasi, b.dataset.crn, b)));
  const h = $("#kilitHepsi");
  if(h) h.addEventListener("click", async () => {
    h.disabled = true; h.textContent = "…";
    /* ★ Her çağrı TAM DURUMU döndürüyor (`dispatch` snapshot ekliyor);
       sonuncusunu uygulamak yeter. Ayrı bir "durumu tazele" uçu POST
       kabul etmiyor — oraya gitmek sessiz bir hata olurdu.
       ⚠️ Faz 53: her satır KENDİSİYLE siliniyor — okunamayan satırın ders
       kodu bile olmayabilir (`"@123"`), ders koduyla silmek onu bırakırdı. */
    let son = null;
    for(const l of list){
      try{ son = await api("/api/kilit", {satir: l.satir}); }
      catch(e){ hataBildir(h, e); return; }
    }
    if(son) applyState(son);
  });
}

function choose(course, crn){
  const cand = candOf(course), sec = sectionOf(course, crn);
  if(!cand || !sec) return;
  const vardi = sel.some(x => x.course === course);
  geriKaydet(vardi ? `${course} şube değişikliği` : `${course} eklendi`);
  sel = sel.filter(x => x.course !== course);
  const drop = new Set(conflictsWith(sec, course).map(p => p.cand.course));
  const pool = poolBlocker(cand, course);
  if(pool) drop.add(pool.cand.course);
  sel = sel.filter(x => !drop.has(x.course));
  sel.push({course, crn});
  render();
}
function removeCourse(course){
  geriKaydet(`${course} çıkarıldı`);
  sel = sel.filter(x => x.course !== course);
  render();
}

/* ---------- diyaloglar ---------- */
function openDialog(html){
  $("#detailBody").innerHTML = html +
    `<div style="margin-top:16px;text-align:right">
       <button class="ghost" data-close>Kapat</button></div>`;
  $("#detailBody").querySelectorAll("[data-close]").forEach(b =>
    b.addEventListener("click", () => $("#detail").close()));
  $("#detailBody").querySelectorAll(".opt").forEach(b =>
    b.addEventListener("click", () => {
      choose(b.dataset.course, b.dataset.crn);
      $("#detail").close();
    }));
  /* ★★ FAZ 51 — PENCERENİN ADI. Ölçüldü: altı pencerenin HİÇBİRİNDE
     `aria-label`/`aria-labelledby` yoktu; ekran okuyucu açılışta yalnız
     "iletişim kutusu" diyordu — hangi ders, hangi saat, ne penceresi
     olduğu söylenmiyordu. Hepsinin ilk başlığı zaten bir `<h2>`; adı
     ondan TÜRETİYORUZ, tek yerde, yeni pencereler dahil.
     ⚠️ Elle yazılmış bir ada gerek yok: ikisi ayrışırsa ekranda bir şey,
     kulakta başka bir şey olurdu. */
  pencereAdiVer($("#detail"), $("#detailBody"));
  $("#detail").showModal();
}

function optionRow(cand, section, note){
  const times = section.meetings.length
    ? section.meetings.map(m =>
        `${DAYS[m.day-1]} ${hhmm(m.start)}–${hhmm(m.end)} <span class="yer" title="${
           esc(yerBaslik(m))}">${esc(yerYazi(m))}</span>`).join("<br>")
    : saatsizYazi(section, "kisa");
  return `<button class="opt" data-course="${esc(cand.course)}" data-crn="${esc(section.crn)}">
      <span><b class="mono">${esc(cand.course)}</b>
        <span class="tag ${cand.role}" style="margin-left:6px">${cand.role}</span>
        ${section.online ? `<span class="chip online"
          style="margin-left:6px">çevrimiçi</span>` : ""}
        <div class="meta">${esc(cand.name)} · ${cand.credits} kredi / ${cand.ects} AKTS
          · puan ${cand.score}${note ? " · " + esc(note) : ""}</div>
        <div style="margin-top:4px">${doluluk([section])}${typeof subeHizRozet === "function" ? subeHizRozet(section) : ""}</div></span>
      <span class="meta mono" style="text-align:right;white-space:nowrap">
        CRN ${esc(section.crn)}<br>${times}
        ${section.instructor
          ? `<br><span class="hoca">${esc(section.instructor)}</span>${hocaRozet(section.instructor)}` : ""}</span>
    </button>`;
}

/* ---------- "neden bu puan" (Faz 27, yapılacaklar §3.1) ----------
   ★ Gerekçe METNİ vardı ("119 dersin önşartı") ama bunun puana 30 mu 3 mü
   kattığı görünmüyordu. Sıralamaya güvenmek için ağırlığın büyüklüğünü
   görmek gerekiyor.

   ⚠️ Çubuk MUTLAK değere göre ölçekleniyor: eksi katkılar (ertelenebilir
   ders −20) da aynı görsel dilde okunmalı, yoksa "puanı düşüren şey" hiç
   görünmüyor. */
function puanKirilimi(cand){
  const parts = cand.parts || [];
  if(!parts.length) return "";
  const enBuyuk = Math.max(...parts.map(p => Math.abs(p.points)), 1);
  const toplam = parts.reduce((a, p) => a + p.points, 0);
  return `<details class="puan"${parts.length <= 3 ? " open" : ""}>
    <summary>Puan <b class="mono">${cand.score}</b> — neden?</summary>
    <div class="puanliste">${parts.map(p => `
      <div class="puansatir ${p.points < 0 ? "eksi" : ""}">
        <span class="ad">${esc(p.label)}</span>
        <span class="bar"><i style="width:${
          (Math.abs(p.points) / enBuyuk * 100).toFixed(0)}%"></i></span>
        <span class="mono deger">${p.points > 0 ? "+" : ""}${p.points}</span>
      </div>`).join("")}</div>
    <div class="puantoplam">toplam <b class="mono">${Math.round(toplam * 10) / 10}</b>
      · yüksek puan, dersin <b>bu dönem alınmamasının maliyetinin yüksek</b> olduğunu gösterir; dersin niteliğine ilişkin bir değerlendirme değildir</div>
  </details>`;
}

/* ---------- ★★ FAZ 85 — TAHMİNİ ZORLUK ----------
   Kullanıcı 24.09.2026: *"derslerin önceki dönemlerdeki not ortalaması ve
   dağılımına göre tahmini zorluk derecelendirilmesi yapabilir misin"*.
   Hesap sunucuda (`notlar.zorluk`): olağan dönemlerin VF'siz harf
   ortalaması, katalogdaki öbür derslere göre beşte birlik dilime oturtuluyor.
   ⚠️ Faz 38 kuralı aynen: ÖNERİ PUANINA GİRMİYOR; her yerde "tahmini" ve
   neden tahmin olduğu yazıyor (ortalama hocanın not verme eğilimini de
   yansıtır). Derecelenemeyen ders için kademe UYDURULMUYOR. */
const zorlukOf = c => {
  const z = c && c.grades && c.grades.difficulty;
  return z && z.level ? z : null;
};
/* ★★★ Faz 87 — İKİ ALT PUAN, 10 ÜZERİNDEN (kullanıcı 24.09.2026): geçme
   zorluğu (geçme oranından, VF başarısız sayılır) ve yüksek not alma zorluğu
   (harf notu ortalamasından); genel = %70 geçme + %30 yüksek not. Hesap
   sunucuda (`notlar.zorluk`); burada yalnız gösterim. */
const zp = x => Number(x).toFixed(1);
const zorlukDonemleri = z => (z.termLabels || []).map(kisaDonem).join(", ");
function zorlukIpucu(z){
  const d = zorlukDonemleri(z);
  return `Tahmini zorluk: 10 üzerinden ${zp(z.score)} (${z.label}). `
    + `Geçme zorluğu ${zp(z.passScore)}/10 (geçme oranı %${z.passRate}, VF dahil); `
    + `yüksek not alma zorluğu ${zp(z.gradeScore)}/10 (ortalama ${z.mean.toFixed(2)}). `
    + aktsCumlesi(z)
    + `Olağan dönemler${d ? `: ${d}` : ""}; ${z.n} öğrenci.`
    + (z.lowData ? " Az veriye dayanmaktadır." : "");
}
/* ★ Faz 102 — AKTS (iş yükü) düzeltmesi: 0.1 × (AKTS − 5), en çok ±1
   (hesap sunucuda, `notlar.akts_etkisi`). */
const isaretli = x => (x > 0 ? "+" : x < 0 ? "−" : "±") + Math.abs(x).toFixed(1);
function aktsCumlesi(z){
  return typeof z.ectsEffect === "number"
    ? `İş yükü ${z.ects} AKTS (tipik ders 5): ${z.ectsEffect
        ? isaretli(z.ectsEffect) : "genel puanı değiştirmez"}. `
    : z.gradeOverall !== undefined ? "AKTS bilinmediğinden iş yükü hesaba katılmadı. " : "";
}
function zorlukRozet(z, puansiz){
  if(!z || !z.level) return "";
  const cub = [1, 2, 3, 4, 5].map(i => `<i class="${i <= z.level ? "on" : ""}"></i>`).join("");
  return `<span class="zorluk z${z.level}" title="${esc(zorlukIpucu(z))}"
    ><span class="zcubuk" aria-hidden="true">${cub}</span><span class="sr-only">tahmini zorluk: </span>${
      esc(z.label)}${puansiz ? "" : ` <span class="mono zskor">${zp(z.score)}</span><span class="sr-only"> / 10</span>`}${
      z.lowData ? ` <span class="azveri">· az veri</span>` : ""}</span>`;
}
/* Alt puan satırı: ad · 0–10 çubuğu · puan · dayanak. Çubuğun rengi alt
   puanın kendi kademesinden (aynı bantlar). */
const ZORLUK_BANT = [2, 4, 6, 8.5];
const zorlukKademe = x => 1 + ZORLUK_BANT.filter(b => x >= b).length;
function zorlukAlt(ad, puan, agirlik, dayanak){
  return `<div class="zalt z${zorlukKademe(puan)}">
    <span class="zad">${ad} <span class="zagirlik">ağırlık ${agirlik}</span></span>
    <span class="zbar" aria-hidden="true"><i style="width:${(puan * 10).toFixed(0)}%"></i></span>
    <span class="mono zdeger"><b>${zp(puan)}</b> / 10</span>
    <span class="zdayanak">${dayanak}</span></div>`;
}
/* Ders penceresindeki açıklamalı kutu. */
function zorlukKutusu(cand){
  const z = cand && cand.grades && cand.grades.difficulty;
  if(!z) return "";
  if(!z.level) return `<div class="zorlukkutu"><div class="zorlukust"><b>Tahmini zorluk</b>
      <span class="zorluk">derecelendirilemedi</span></div>
      <div class="why">${esc(z.reason || "")}</div></div>`;
  const d = zorlukDonemleri(z);
  return `<div class="zorlukkutu">
    <div class="zorlukust"><b>Tahmini zorluk</b> ${zorlukRozet(z, true)}
      <span class="zgenel"><b class="mono">${zp(z.score)}</b> / 10</span></div>
    <div class="zaltlar">
      ${zorlukAlt("Geçme zorluğu", z.passScore, "%70",
         `geçme oranı <b class="mono">%${z.passRate}</b> (VF dahil)`)}
      ${zorlukAlt("Yüksek not alma zorluğu", z.gradeScore, "%30",
         `harf notu ortalaması <b class="mono">${z.mean.toFixed(2)}</b>`)}
    </div>
    <div class="zakts">${typeof z.ectsEffect === "number"
      ? `İş yükü: <b class="mono">${z.ects}</b> AKTS (tipik ders 5) → ${z.ectsEffect
         ? `genel puana <b class="mono">${isaretli(z.ectsEffect)}</b> (not tabanlı puan
            <span class="mono">${zp(z.gradeOverall)}</span>)`
         : "genel puanı değiştirmez"}`
      : `İş yükü: AKTS bilinmediğinden hesaba katılmadı.`}</div>
    <div class="why">Olağan dönemler${d ? `: ${esc(d)}` : ""}; <span class="mono">${z.n}</span> öğrenci.${
      z.lowData ? " <b>Az veriye dayanmaktadır.</b>" : ""}</div>
    <div class="zorluknot">Tahmindir; bu bilgi öneri puanına <b>dahil edilmez</b>.</div>
    <details class="zorluknot zyontem"><summary>Nasıl hesaplanır?</summary>
      Genel puan = geçme zorluğu × 0.7 + yüksek not alma zorluğu × 0.3,
      artı iş yükü düzeltmesi 0.1 × (AKTS − 5), en çok ±1: AKTS dersin gerektirdiği
      emeğin ölçüsüdür. Ölçek: geçme oranı %100 → 0, %85 → 5, %70 ve altı → 10; ortalama 4.00 → 0,
      2.50 → 5, 1.00 ve altı → 10. <b>VF geçemeyenlere sayılır</b> (vizeden kalan
      öğrenci finale giremediği için VF görünür). Kademe: 0–2 çok kolay · 2–4 kolay ·
      4–6 orta · 6–8.5 zor · 8.5–10 çok zor.
      Tahmindir: notlar dersin zorluğunun yanında öğretim üyesinin not verme eğilimini
      ve dersi alan öğrencilerin yapısını da yansıtır. Tekrar/bütünleme niteliğindeki
      küçük sınıflar hesaba katılmaz. Bu bilgi öneri puanına <b>dahil edilmez</b>.</details>
  </div>`;
}
/* Programın zorluk karışımı — özet ve karşılaştırma için. */
function zorlukKarisimi(ps){
  const say = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0};
  let yok = 0;
  ps.forEach(p => { const z = zorlukOf(p.cand); if(z) say[z.level]++; else yok++; });
  return {say, yok, zor: say[4] + say[5]};
}
function zorlukOzeti(){
  const ps = picks();
  if(!ps.length) return "";
  const k = zorlukKarisimi(ps);
  const parca = [5, 4, 3, 2, 1].filter(l => k.say[l])
    .map(l => `<b class="mono">${k.say[l]}</b> ${ZORLUK_AD[l]}`);
  if(!parca.length) return "";
  /* Faz 88/100 — karşılaştırmadaki sayılarla AYNI (dönem zorluğu + ortalama). */
  const pz = programZorlugu(ps.map(p => p.cand));
  /* Faz 100 — önce DÖNEM zorluğu (yükle artan), sonra derslerin ortalaması. */
  /* ★ Faz 141 — yan sütun bir metin duvarıydı (denetim I1): kırılım dört
     satır sürüyordu. Görünen: tek satır başlık ve (varsa) uyarı; kırılım
     katlı. ⚠️ Metin ve sırası AYNI — testler ve ekran okuyucu `textContent`i
     okuyor; yalnız görünüm değişti. */
  return `<div class="ozetzorluk"><details class="zorlukay"><summary
    title="Ayrıntı için dokununuz">tahmini dönem zorluğu <b class="mono">${
    zp(pz.donem)}</b>/10 (${ZORLUK_AD[pz.donemKademe]})</summary><span class="zorlukkirilim"> · <span class="mono">${pz.ders}</span> ders,
    <span class="mono">${pz.akts}</span> AKTS${pz.aktsTahmin
      ? ` (${pz.aktsTahmin} dersin AKTS'si kredisinden tahmin edildi)` : ""} · ders ortalaması <b class="mono">${
    zp(pz.ort)}</b>/10: ${parca.join(" · ")}${k.yok ? ` · ${k.yok} ders için veri yok (orta sayıldı)` : ""}</span><span
    class="zorlukipucu"> ${esc(DONEM_ZORLUK_IPUCU)}</span></details>${
    pz.donem >= 8.5
      ? `<span class="yogun"> — dönem yükü çok ağır; ders sayısının azaltılması değerlendirilebilir</span>`
      : k.zor >= 3
      ? `<span class="yogun"> — zor ders sayısı yüksek; yükün dengelenmesi değerlendirilebilir</span>` : ""}</div>${
    pz.donemKademe >= 4 ? hafifletmeOnerisi(ps, pz) : ""}`;
}
/* ★★ Faz 103 — "DÖNEMİ HAFİFLET" SOMUT. Özet "dönem yükü çok ağır; ders
   sayısının azaltılması değerlendirilebilir" diyordu ama HANGİ dersin
   çıkarılacağını söylemiyordu (bu repoda genel uyarı yasak — Faz 46).
   Dönem "zor" ya da "çok zor"ken: her dersi tek tek çıkarıp dönem zorluğunu
   yeniden hesaplıyoruz; en çok hafifleten, eşitlikte öneri puanı (bu dönem
   alınmamasının maliyeti) en düşük olan önce. En çok iki satır.
   Hiç önerilmeyenler:
     · kritik yoldaki ders (`critical`: ertelenirse mezuniyet uzar),
     · saate kilitlenmiş ders (öğrencinin kendi kararı),
     · çıkarılınca ÇAP/yandal yarıyıl tabanını bozan ders (şu an sağlanıyorsa),
     · daha önce KALINAN ders (transkriptte FAILED): tekrarı ertelenirse FF/VF
       ortalamada kalmaya devam eder ve açtığı dersler de gecikir. Gerçek
       katalogda (BLGE, 5. yarıyıl) ikinci öneri FF'li FIZ 102E çıkıyordu.
   Çıkar düğmesi `removeCourse` — geri alınabilir. Öneri puanına ve motorun
   önerisine dokunmuyor: karar öğrencinin. */
function hafifletmeOnerisi(ps, pz){
  const F = DATA.secondFloor;
  const tabanVar = F && F.min && !F.undeclared && tabanDurumu(F).ok;
  const kalinan = new Set(((SETUP && SETUP.transcript) || [])
    .filter(t => t.status === "FAILED").map(t => t.course));
  const adaylar = ps.filter(p => !p.cand.critical && !kilitliMi(p.cand.course, p.sec.crn)
                               && !kalinan.has(p.cand.course))
    .filter(p => {
      if(!tabanVar || p.cand.role === "ANADAL") return true;
      return tabanDurumu(F).kredi - (p.cand.credits || 0) + 1e-9 >= F.min;
    })
    .map(p => {
      const kalan = programZorlugu(ps.filter(x => x !== p).map(x => x.cand));
      return {p, yeni: kalan.donem, kademe: kalan.donemKademe,
              dusus: Math.round((pz.donem - (kalan.donem ?? pz.donem)) * 10) / 10};
    })
    .filter(x => x.dusus > 0)
    .sort((a, b) => b.dusus - a.dusus || (a.p.cand.score || 0) - (b.p.cand.score || 0))
    .slice(0, 2);
  if(!adaylar.length) return `<div class="hafiflet"><span class="ozetnot">Kritik yol, kilit
    ve tekrar alınan dersler dışında çıkarılabilecek ders bulunmamaktadır.</span></div>`;
  /* ★ Faz 141 (denetim I1) — her satır üç satırlık açıklamaydı ve aynı
     cümle ("ders sonraki dönemlere kalır") her satırda tekrar ediyordu.
     Ortak cümle başlığın altına bir kez; satır: ders, düşüş, puan, düğme. */
  return `<details class="hafiflet"><summary class="ozetbaslik"><span>Dönemi hafifletmek için</span><span class="meta">${adaylar.length} öneri</span></summary>
    <div class="ozetnot hafifnot">Çıkarılırsa dönem zorluğu <span class="mono">${zp(pz.donem)}</span>
      değerinden düşer; çıkarılan ders sonraki dönemlere kalır.</div>${
    adaylar.map(x => `<div class="hafifsatir"><b class="mono">${esc(x.p.cand.course)}</b>
      <span class="ozetnot">→ <b class="mono">${zp(x.yeni)}</b> (${ZORLUK_AD[x.kademe]})</span>
      <button class="ghost mini" data-hafiflet="${esc(x.p.cand.course)}">çıkar</button>
      <span class="ozetnot hafifpuan">öneri puanı <span class="mono">−${
        Math.round(x.p.cand.score || 0)}</span></span></div>`
    ).join("")}</details>`;
}
const DONEM_ZORLUK_IPUCU = "Dönem zorluğu ders sayısı ve AKTS ile artar: AKTS dersin gerektirdiği "
  + "emeğin ölçüsüdür. Her dersin AKTS'si not dağılımından gelen zorluğuna göre ağırlıklandırılıp "
  + "toplanır (çok kolay 0.5 … orta 1.0 … çok zor 1.5); 60 ağırlıklı AKTS 10/10 sayılır, 30 "
  + "AKTS'lik orta yük yaklaşık 5/10'dur. AKTS'si bilinmeyen dersin AKTS'si kredisinin 1.75 katı, "
  + "zorluk verisi olmayan ders orta sayılır. Ders ortalaması AKTS ağırlıklıdır. Geçmiş not "
  + "dağılımından tahmindir; öneri puanına dahil değildir.";
const ZORLUK_AD = {1: "çok kolay", 2: "kolay", 3: "orta", 4: "zor", 5: "çok zor"};

/* ---------- geçmiş dönem not dağılımı (Faz 38) ----------
   İTÜ her dönem ders bazında harf notu dağılımı yayınlıyor
   (obs.itu.edu.tr/public/DersNotDagilimi). Bu bölüm o veriyi GÖSTERİR;
   öneri puanına GİRMEZ.

   ⚠️ Dört şeyi açıkça yazmak zorundayız, yoksa sayı olduğundan fazlasını
   iddia eder:
     1. Dağılım TR+EN kodun İKİSİNİ birden kapsıyor (kaynak öyle yayınlıyor).
     2. GEÇMİŞ bir döneme ait; hocası, sınavı, kontenjanı değişmiş olabilir.
     3. VF FF'ten AYRI yazılıyor. ★ Faz 88: VF yalnız devamsızlık değil —
        final sınavına girme koşulunu (devam, vize/ödev barajı) sağlayamayan
        öğrenci (kullanıcı, Faz 87). Tahmini zorlukta geçemeyenlere sayılıyor;
        "zorluğu göstermez" demek o hesapla çelişiyordu.
     4. Ortalama yalnız harf notu alanlardan; VF ölçeğe girmiyor. */
function notDagilimi(cand){
  const g = cand && cand.grades;
  if(!g || !g.terms || !g.terms.length) return "";
  const secim = ND_SECIM[cand.course] || {};
  const donem = g.terms.find(t => t.term === (secim.term || g.selected))
             || g.terms[0];
  if(!donem || !donem.n) return "";
  const artili = !!secim.artili;

  /* ★ Faz 38b — VARSAYILAN 9 KOVA, 15 harf DEĞİL.
     Geri bildirim: "+ lar yüzünden dağılım kötü gözüküyor". 15 ince sütun
     dağılımın ŞEKLİNİ kaybettiriyordu. Artı temel harfle aynı kovada;
     ⚠️ bu bir kayıp (BA+ ≠ BA), o yüzden yazıyor ve bir tıkla geri geliyor.
     Ortalama HER ZAMAN 15 harften — kova yalnız çizim için. */
  const kutu = artili
    ? ND_HARF.concat(["BL", "BZ"].filter(k => donem.counts[k]))   /* Faz 85 */
        .map(k => ({key: k, total: donem.counts[k] || 0,
                         parts: [{grade: k, n: donem.counts[k] || 0}]}))
    : donem.buckets;
  const enBuyuk = Math.max(...kutu.map(b => b.total), 1);
  const bar = kutu.map(b => {
    const kotu = (b.key === "FF" || b.key === "VF" || b.key === "BZ");
    const kirilim = b.parts.length > 1
      ? b.parts.map(p => `${p.grade}: ${p.n}`).join(" · ")
      : `${b.key}: ${b.total} kişi`;
    return `<div class="ndsut" title="${esc(kirilim)}">
      <b>${b.total}</b>
      <i class="${kotu ? "kotu" : ""}" style="height:${
        b.total ? Math.max(3, b.total / enBuyuk * 100).toFixed(0) : 0}%"></i>
      <span>${b.key}</span></div>`;
  }).join("");

  /* Dönem seçici — OBS'nin kendi sayfasında da var. Elimizdeki her dönem. */
  const sekme = g.terms.length > 1 ? `<div class="ndsekme">${
    g.terms.map(t => `<button class="ndtab${t.term === donem.term ? " sec" : ""}"
      data-ndterm="${esc(t.term)}" data-ndcourse="${esc(cand.course)}"
      >${esc(t.yearName)} ${esc(t.season)} <span>n=${t.n}</span></button>`)
      .join("")}</div>` : "";

  /* ⚠️ Yarıyıl uyuşmuyorsa SESSİZ kalmıyoruz. Bir güz dersinin bahar
     dağılımı çoğunlukla birkaç bütünlemeci demek — sayı var ama dersi
     anlatmıyor. Ölçüm: 176 dersin 36'sında güz verisi yok. */
  const yanlisMevsim = !!g.wantedSeason && donem.season !== g.wantedSeason;
  const uyari = yanlisMevsim ? `<div class="ndmevsim">⚠ Bu ders için
    <b>${esc(g.wantedSeason)}</b> dönemine ait dağılım bulunmamaktadır;
    <b>${esc(donem.season)}</b> dönemi gösterilmektedir. Dersin olağan yarıyılı
    dışında dersi çoğunlukla <b>tekrar alan öğrenciler</b> aldığından bu dağılım
    dersin olağan dönemini yansıtmayabilir.</div>` : "";

  /* ★ Faz 161 — Çok dönemli eğilim (eskiden yeniye): geçme oranı, AA oranı ve ortalama. */
  const trendD = g.terms.filter(t => t && t.n > 0).slice().reverse();
  let egilim = "";
  if(trendD.length >= 2){
    const aaOran = (t) => t.n ? Math.round(((t.counts && t.counts.AA) || 0) / t.n * 100) : 0;
    const minG = Math.min(...trendD.map(t => t.passRate));
    const maxG = Math.max(...trendD.map(t => t.passRate));
    const W = 260, H = 44, P = 6;
    const xOf = (i) => P + (W - 2 * P) * (trendD.length === 1 ? 0.5 : i / (trendD.length - 1));
    const yOf = (v) => H - P - (H - 2 * P) * Math.max(0, Math.min(100, v)) / 100;
    const pts = trendD.map((t, i) => `${xOf(i).toFixed(1)},${yOf(t.passRate).toFixed(1)}`).join(" ");
    const dots = trendD.map((t, i) => `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(t.passRate).toFixed(1)}" r="${
      t.term === donem.term ? 3.5 : 2.5}" fill="var(${t.term === donem.term ? "--seal" : "--ok"})"/>`).join("");
    const satirlar = trendD.slice().reverse().map(t => `<button type="button" class="ndtsatir${
      t.term === donem.term ? " sec" : ""}" data-ndterm="${esc(t.term)}" data-ndcourse="${esc(cand.course)}">
      <span>${esc(t.yearName)} ${esc(t.season)} <span class="meta">n=${t.n}</span></span>
      <span><span class="ndtbar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, t.passRate))}%"></i></span><b class="mono">%${t.passRate}</b> geçti</span>
      <span class="mono">AA %${aaOran(t)}</span>
      <span class="mono">ort. ${t.meanPoints ?? "—"}</span>
    </button>`).join("");
    egilim = `<div class="ndtrend">
      <div class="ndtrendbas"><b>Dönemler arası eğilim (${trendD.length} dönem)</b>
        <span>geçme aralığı <b class="mono">%${minG}–%${maxG}</b></span></div>
      <svg class="ndtrendsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <polyline fill="none" stroke="var(--ok)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
        ${dots}
      </svg>
      <div class="ndtrendlist">${satirlar}</div>
    </div>`;
  }

  return `<details class="puan" data-ndbox="${esc(cand.course)}">
    <summary>Not dağılımı — <b class="mono">${donem.n}</b> kişi,
      geçen <b class="mono">%${donem.passRate}</b></summary>
    ${sekme}${uyari}
    <div class="ndgrafik${artili ? " genis" : ""}">${bar}</div>
    <div class="ndozet">
      <span>ortalama <b class="mono">${donem.meanPoints ?? "—"}</b></span>
      <span>FF <b class="mono">%${donem.failRate}</b></span>
      <span title="Final sınavına girme koşulunu sağlayamayan öğrenciler (devamsızlık ya da vize/ödev barajı); tahmini zorlukta geçemeyenlere sayılır">
        VF <b class="mono">%${donem.absentRate}</b></span>
      <span>${esc(donem.yearName)} ${esc(donem.season)}</span>
      <button class="ghost mini" data-ndplus="${esc(cand.course)}"
        >${artili ? "artıları birleştir" : "artıları ayır"}</button>
    </div>
    ${egilim}
    <div class="puantoplam">
      ${artili ? "15 harf notu ayrı ayrı gösterilmektedir."
        : "Okunabilirlik için <b>artılı notlar temel harfle birlikte</b> "
          + "sayılmıştır (BA+ → BA). Ayrıntı üstteki düğmeyle görüntülenebilir; "
          + "<b>ortalama her zaman 15 harf notundan</b> hesaplanır."}
      <br>Kaynak: ${disLink("obsNot", "İTÜ OBS Ders Not Dağılımı", donem.url)} · <b>${g.codes.map(esc).join(" + ")}</b>
      birlikte (OBS, Türkçe ve İngilizce kodları ayırmamaktadır)${
      g.terms.length > 1 ? ` · ${g.terms.length} döneme ait veri mevcut` : ""}.${
      /* ⚠️ Kaynağın kendi toplamı harflerin toplamına her zaman eşit değil
         (ölçüm: MAT 103 güz 2988/2987). Farkı yazmamak, sayıyı olduğundan
         kesin gösterirdi. */
      donem.gap ? `<br>OBS toplamı <b class="mono">${donem.announced}</b>;
        harf notlarının toplamı <b class="mono">${donem.n}</b>; ${donem.gap} öğrenci
        listelenen 15 harf notunun dışındadır (BL/BZ/muafiyet olabilir).` : ""}
      <br>⚠️ Veriler <b>geçmiş</b> bir döneme aittir; öğretim üyesi, sınav ve
      kontenjan değişmiş olabilir. Bu bilgi öneri puanına <b>dahil edilmez</b>.
      Ortalama, aracın GNO ölçeğiyle hesaplanır: <b>FF</b> ve <b>VF</b> sıfır
      puandır. <b>VF</b>, final sınavına girme koşulunu sağlayamayan öğrencileri
      gösterir (devamsızlık ya da vize/ödev barajı); tahmini zorlukta geçemeyenlere sayılır.
    </div>
  </details>`;
}

/* Ders penceresinde seçili dönem / artı kırılımı — pencere kapanınca
   unutuluyor, kalıcı bir tercih DEĞİL. */
const ND_SECIM = {};
const ND_HARF = ["AA","BA+","BA","BB+","BB","CB+","CB","CC+","CC",
                 "DC+","DC","DD+","DD","FF","VF"];

function ndBagla(course){
  const kutu = $(`[data-ndbox="${CSS.escape(course)}"]`);
  if(!kutu) return;
  const yenile = () => {
    const acik = kutu.open;
    /* ⚠️ `candOf` — `CAND` DEĞİL: pencere artık kipin havuzunda olmayan
       ders için de açılıyor (Faz 49); burada `CAND` kalsaydı dönem sekmesine
       basınca not dağılımı kutusu boşalırdı. */
    kutu.outerHTML = notDagilimi(candOf(course));
    const yeni = $(`[data-ndbox="${CSS.escape(course)}"]`);
    if(yeni){ yeni.open = acik; ndBagla(course); }
  };
  kutu.querySelectorAll("[data-ndterm]").forEach(b =>
    b.addEventListener("click", e => {
      e.preventDefault();
      ND_SECIM[course] = {...(ND_SECIM[course] || {}), term: b.dataset.ndterm};
      yenile();
    }));
  const p = kutu.querySelector("[data-ndplus]");
  if(p) p.addEventListener("click", e => {
    e.preventDefault();
    const s = ND_SECIM[course] || {};
    ND_SECIM[course] = {...s, artili: !s.artili};
    yenile();
  });
}

/* ★★ FAZ 49 — IZGARADAKİ DERSE TIKLANAMIYORDU (kullanıcı 18.09.2026:
   *"x.dönem + alttan kısmında kaydettiğim program yüklenince üstten olan
   derslere tıklayamıyorum"*).

   Ölçüldü (gerçek veri, "5. dönem + alttan"): açılışta kaydedilen program
   yükleniyor, ızgarada 14 ders var, bunların **5'i** (GEO 401E, ATA 121,
   TUR 121, GEO 464E, SNT 103E) kipin 11 kişilik havuzunda YOK. O beşine
   tıklayınca hiçbir şey olmuyordu: ne pencere, ne hata, ne açıklama.

   Sebep tek kelimeydi: pencere dersi `CAND` (AKTİF KİPİN havuzu) üzerinden
   çözüyordu. Oysa ızgara `candOf` ile çiziliyor — o, kipte yoksa tam havuza
   düşüyor. Yani ekranda çizilen ama açılamayan ders çıkıyordu.

   ⚠️ Bu repoda kip politikası zaten yazılıydı (27.08.2026, boş saat
   penceresi): *"kip yalnız ÖNERİYİ daraltıyor, elle ekleme hakkını değil."*
   Pencere o politikadan habersizdi. Artık `choose`, `sectionOf`, `picks` ve
   ızgarayla aynı yerden okuyor.

   ⚠️ Açmak yetmez: ders bu kipin havuzunda olmadığını SÖYLEMELİ, yoksa
   "çıkardım, geri gelmedi" sessiz bir şaşkınlık olurdu. */
/* ★★ FAZ 196 — OBS DERS KATALOG FORMU: haftalık konular, tanım, kaynaklar.
   Veri `pipeline ders-icerik` ile katalogda (`ders_icerik` tablosu).
   * `make app`: `/api/dersicerik`.
   * Yayınlanan site: katalog her açılışta indiği için içerik oraya girmiyor;
     `ders-icerik/BRANŞ.json` yalnız o branştan bir ders açılınca iniyor.
   TR ve E şube aynı formu paylaşıyor: anahtar E'siz kod ("BLG 223"). */
const DERS_ICERIK = new Map();          // anahtar → veri | null
const DERS_ICERIK_BRANS = new Map();    // branş → Promise
function dersIcerikAnahtar(kod){
  const m = String(kod || "").toUpperCase().match(/^\s*([A-ZÇĞİÖŞÜ]{2,4})\s*(\d{3})[A-Z]?\s*$/);
  return m ? `${m[1]} ${m[2]}` : "";
}
/** Önbellekteki form: veri, null (yok) ya da undefined (henüz sorulmadı). */
function dersIcerikHafiza(kod){
  const a = dersIcerikAnahtar(kod);
  return a ? DERS_ICERIK.get(a) : null;
}
async function dersIcerigiAl(kod){
  const a = dersIcerikAnahtar(kod);
  if(!a) return null;
  if(DERS_ICERIK.has(a)) return DERS_ICERIK.get(a);
  let v = null;
  try{
    if(window.__ITUCAP_API__){            // yayınlanan site (Pyodide)
      const brans = a.split(" ")[0];
      if(!DERS_ICERIK_BRANS.has(brans)){
        const kes = new AbortController();
        const sure = setTimeout(() => kes.abort(), 15000);
        DERS_ICERIK_BRANS.set(brans, fetch(`ders-icerik/${encodeURIComponent(brans)}.json`,
            {signal: kes.signal})
          .then(r => r.ok ? r.json() : {}).catch(() => ({}))
          .finally(() => clearTimeout(sure)));
      }
      v = (await DERS_ICERIK_BRANS.get(brans))[a] || null;
    }else if(LIVE){
      v = (await api("/api/dersicerik", {course: kod})).icerik || null;
    }
  }catch(_){ v = null; }
  DERS_ICERIK.set(a, v);
  return v;
}
function dersIcerikDil(v, alan){
  const x = v && v[alan];
  if(!x) return Array.isArray(x) ? [] : "";
  const en = DIL === "en";
  const sec = en ? (x.en && x.en.length ? x.en : x.tr) : (x.tr && x.tr.length ? x.tr : x.en);
  return sec || "";
}
/** Hafta no → konu (seçili dilde, yoksa öbüründe). */
function dersIcerikKonulari(v){
  const out = {};
  if(!v || !v.haftalar) return out;
  const [bir, iki] = DIL === "en" ? ["en", "tr"] : ["tr", "en"];
  for(const dil of [iki, bir])
    for(const h of v.haftalar[dil] || []) if(h.konu) out[h.hafta] = h.konu;
  return out;
}
function dersIcerikAdres(kod){
  const a = dersIcerikAnahtar(kod), L = (DATA.links || {}).obsKatalog;
  if(!a || !L || !L.url) return "";
  const [b, n] = a.split(" ");
  return `${L.url}?bransKodu=${encodeURIComponent(b)}&dersNo=${encodeURIComponent(n)}`;
}
function dersIcerikHTML(kod, v){
  const adres = dersIcerikAdres(kod);
  const link = adres ? disLink("obsKatalog", "OBS'deki formu aç", adres) : "";
  if(!v || !v.dolu)
    return `<div class="meta dersicerikyok">${v ? "Bu dersin OBS katalog formu boş." : "Bu dersin içeriği henüz alınmamıştır."} ${link}</div>`;
  const konu = dersIcerikKonulari(v);
  const haftalar = Object.keys(konu).map(Number).sort((a, b) => a - b);
  const tanim = dersIcerikDil(v, "tanim");
  const alan = (ad, k) => {
    const t = dersIcerikDil(v, k);
    return t ? `<div class="dialan"><b>${ad}</b><div data-cevirme>${esc(t).replace(/\n/g, "<br>")}</div></div>` : "";
  };
  return `<details class="dersicerik">
    <summary>Ders içeriği <span class="meta">${haftalar.length ? `${haftalar.length} haftalık konu` : "tanım ve kaynaklar"}</span></summary>
    ${tanim ? `<p class="ditanim" data-cevirme>${esc(tanim)}</p>` : ""}
    ${haftalar.length ? `<ol class="dihafta" data-cevirme>${haftalar.map(h =>
      `<li value="${h}">${esc(konu[h])}</li>`).join("")}</ol>` : ""}
    ${alan("Ders kitabı", "kitap")}
    ${alan("Diğer kaynaklar", "kaynaklar")}
    ${alan("Ödevler ve projeler", "odevler")}
    <div class="dikaynak">Kaynak: OBS Ders Katalog Formu. Değerlendirme ağırlıkları bu formda yer almamaktadır. ${link}</div>
  </details>`;
}
async function dersIcerikYukle(kod, kutu){
  if(!kutu) return;
  const v = await dersIcerigiAl(kod);
  if(kutu.isConnected) kutu.innerHTML = dersIcerikHTML(kod, v);
}
/** Haftalık çalışma: boş "Konu" alanlarını formdaki haftalık konularla doldurur. */
function calismaKonulariDoldur(ders){
  const konu = dersIcerikKonulari(dersIcerikHafiza(ders));
  let n = 0;
  for(const [h, k] of Object.entries(konu)){
    const no = Number(h);
    if(no < 1 || no > 14) continue;
    const w = calismaHaftaKaydi(ders, no, false);
    if((w.konu || "").trim()) continue;
    calismaHaftaGuncelle(ders, no, {konu: k.slice(0, 120)});
    n++;
  }
  return n;
}

function courseDialog(course){
  const cand = candOf(course), cur = sel.find(x => x.course === course);
  if(!cand || !cur) return;
  const disKip = !CAND[course];
  const onerenKip = disKip
    ? MODES.findIndex(m => (m.candidates || []).some(c => c.course === course))
    : -1;
  const others = cand.sections.filter(s => s.crn !== cur.crn);
  const fits = others.filter(s => conflictsWith(s, course).length === 0);
  const busy = others.length - fits.length;
  const swaps = swapOptions(cand);

  openDialog(`
    <div class="eyebrow">${cand.role === "ANADAL" ? "Anadal dersi" : LBL + " dersi"}${
      cand.pool ? " · havuz: " + esc(cand.pool) : ""}${
      cand.denkOf ? " · " + esc(cand.denkOf) + " yerine (resmî denklik)" : ""}</div>
    <h2 class="mono" tabindex="-1" autofocus>${esc(cand.course)}</h2>
    <div style="color:var(--ink-2);font-size:var(--fs-md);margin:2px 0 6px">${esc(cand.name)}</div>
    <div class="meta" style="color:var(--ink-3);font-size:var(--fs-sm)">
      ${cand.credits} kredi · ${cand.ects} AKTS
      ${cand.reasons.length ? "<br>" + cand.reasons.map(esc).join("; ") : ""}</div>
    ${disKip ? `<div class="why" style="margin-top:8px">Bu ders
      <b>${esc(M().label || "bu kip")}</b> kipinin aday havuzunda bulunmamaktadır.
      Ders programda yer almakta olup şubesi buradan değiştirilebilir; ancak bu kip
      dersi <b>kendiliğinden önermez</b> ve ders çıkarıldığında geri eklenmez.
      ${onerenKip >= 0 ? `Öneren kip: <b>${esc(MODES[onerenKip].label)}</b>.`
        : ""}</div>` : ""}
    ${mevcutSube(cand, cur.crn)}
    <div class="dlgeylem">
      <button class="ghost danger" id="removeCourse">Programdan çıkar</button>
      ${kilitButonu(cand.course, cur.crn)}
      ${watchButton(cand.course)}
      <button type="button" class="ghost" id="dpAcBtn">Dönem içi puan</button>
      <button type="button" class="ghost" id="calismaAcBtn">Haftalık çalışma${
        typeof calismaDersOzet === "function" && calismaDersOzet(cand.course).dosyaSayisi
          ? ` (${calismaDersOzet(cand.course).dosyaSayisi})` : ""}</button>
      <button type="button" class="ghost" id="cekilmeBtn">Çekilme (W) simüle et</button>
    </div>
    ${kilitAralikSatiri(cand)}
    ${fits.length ? `<div class="chipline"><span class="chip">başka şube</span>
      <span style="color:var(--ink-3);font-size:var(--fs-sm)">${fits.length} seçenek</span></div>
      <div class="optlist">${fits.map(s => optionRow(cand, s, "")).join("")}</div>` : ""}
    ${busy ? `<div style="color:var(--ink-3);font-size:var(--fs-sm);margin-top:10px">
      ${busy} şube daha bulunmaktadır; ancak bu şubeler programla çakışmaktadır.</div>` : ""}
    <div class="chipline"><span class="chip unknown">yerine başka ders</span></div>
    <div class="optlist">${swaps.join("") ||
      `<div class="empty">bu saatlere uyan başka aday ders bulunmamaktadır</div>`}</div>
    <div class="dlgbolum">Ders hakkında</div>
    ${puanKirilimi(cand)}
    ${zorlukKutusu(cand)}
    ${notDagilimi(cand)}
    <div id="dersIcerikKutu" class="dersicerikkutu"></div>
    ${dersNotuBolumuHTML(cand.course)}
    <div class="dislinkler">Resmî kaynaklarda: ${disLink("obsProgram", "şube ve kontenjan (OBS Ders Programı)")}
      · ${disLink("obsPlan", "önşart ve ders planı (OBS Ders Planları)")}</div>
    ${kilitNotu(cand.course, cur.crn, disKip, onerenKip)}
    ${watchNote(cand.course)}`);
  const rm = $("#removeCourse");
  if(rm) rm.addEventListener("click", () => { $("#detail").close(); removeCourse(course); });
  const dpBtn = $("#dpAcBtn");
  if(dpBtn) dpBtn.addEventListener("click", () => {
    $("#detail").close();
    renderDonemPuan(course, true);
    gorunumAc("creditSection", true);
    const selEl = $("#dpDers");
    if(selEl) selEl.focus();
  });
  const caBtn = $("#calismaAcBtn");
  if(caBtn) caBtn.addEventListener("click", () => {
    $("#detail").close();
    if(typeof calismaDerseGit === "function") calismaDerseGit(course);
  });
  const cekBtn = $("#cekilmeBtn");
  if(cekBtn) cekBtn.addEventListener("click", () => cekilmeDialog(course));
  dersNotuBagla(course);
  $("#detailBody").querySelectorAll("[data-hoca-tercih]").forEach(btn =>
    btn.addEventListener("click", async () => {
      const ad = btn.dataset.hocaAd, hedef = btn.dataset.hocaTercih;
      const bitti = dugmeMesgul(btn, "…");
      try{
        await hocaTercihHizli(ad, hedef);
        if(sel.some(x => x.course === course)) courseDialog(course);
        else $("#detail").close();
      }catch(err){ hataBildir(btn, err); }
      finally{ bitti(); }
    }));
  wireKilit();
  wireWatch();
  ndBagla(course);            // dönem sekmeleri + artı kırılımı (Faz 38b)
  dersIcerikYukle(course, $("#dersIcerikKutu"));   // Faz 196
}

/* ★★ Faz 136 — PENCERENİN ÜSTÜNDE DERSİN KENDİ ŞUBESİ. Eskiden pencere
   seçili şubenin CRN'ini, saatini, dersliğini hiç göstermiyordu; "Programdan
   çıkar" ve "Bu saate kilitle" ise zorluk kutusunun, not dağılımının ve
   alternatiflerin ALTINDAYDI (masaüstünde ~900px aşağıda). Sıra artık:
   bu şube → eylemler → başka şube / başka ders → ders hakkında.
   ⚠️ Eylemler üste çıkınca pencerenin ilk odaklanabilir öğesi "Programdan
   çıkar" oluyordu: açılır açılmaz Enter dersi silerdi. Odak başlıkta. */
function mevcutSube(cand, crn){
  const s = cand.sections.find(x => x.crn === crn);
  if(!s) return "";
  const saat = s.meetings.length
    ? s.meetings.map(m => `<span>${DAYS[m.day-1]} <span class="mono">${hhmm(m.start)}–${hhmm(m.end)}</span>
        <span class="yer" title="${esc(yerBaslik(m))}">${esc(yerYazi(m))}</span></span>`).join("")
    : `<span>${saatsizYazi(s, "kisa")}</span>`;
  const hDur = s.instructor ? hocaTercihDurumu(s.instructor) : "";
  const hocaHtml = s.instructor ? `<span class="mshoca"><span class="hoca">${esc(s.instructor)}</span>${hocaRozet(s.instructor)}${
    LIVE ? `<button type="button" class="ghost mini" data-hoca-tercih="iste" data-hoca-ad="${esc(s.instructor)}" aria-pressed="${hDur === "iste"}">Tercih et</button><button type="button" class="ghost mini" data-hoca-tercih="kacin" data-hoca-ad="${esc(s.instructor)}" aria-pressed="${hDur === "kacin"}">Kaçın</button>` : ""
  }</span>` : "";
  return `<div class="mevcutsube" aria-label="Programdaki şube">
    <div class="msust"><span class="eyebrow">Programdaki şube</span>
      <span class="mono">CRN ${esc(s.crn)}</span>${s.online
        ? `<span class="chip online">çevrimiçi</span>` : ""}</div>
    <div class="mssaat">${saat}</div>
    <div class="msalt">${hocaHtml}
      ${doluluk([s])}${typeof subeHizRozet === "function" ? subeHizRozet(s) : ""}</div>
  </div>`;
}

/* ---------- Kontenjan nöbeti listesi (yapılacaklar 4.3) ----------
   `make watch` izleme listesi settings.toml'daydı; ders başına düğme yoktu.

   ★ Boş liste "planındaki bütün açık dersleri izle" demek (191 ders) — her
   turda bir şey değişir, bildirim gürültüye döner. Yani ilk ders eklemek
   listeyi genişletmiyor, DARALTIYOR. Bu ters sezgi, düğmenin yanında
   açıkça yazılmadan bırakılamaz. */
function watching(){
  return new Set((SETUP && SETUP.watchCourses) || []);
}

function watchButton(course){
  if(!DATA.live) return "";
  const on = watching().has(course);
  return `<button class="ghost" id="watchBtn" data-course="${esc(course)}"
    style="${on ? "color:var(--cap);border-color:var(--cap)" : ""}"
    >${on ? "İzlemeyi bırak" : "Kontenjanı izle"}</button>`;
}

function watchNote(course){
  if(!DATA.live) return "";
  const list = watching();
  if(list.has(course))
    return `<div class="why" style="margin-top:8px">İzlenenler:
      <span class="mono">${[...list].map(esc).join(", ")}</span>.
      <span class="mono">make watch</span> çalıştırıldığında bu dersler taranır
      (arka planda: <span class="mono">make watch-kur</span>).</div>`;
  if(list.size === 0)
    return `<div class="why" style="margin-top:8px">İzleme listesi şu anda <b>boştur</b>;
      bu nedenle nöbet <b>plandaki tüm açık dersleri</b> taramaktadır. Her turda
      değişiklik olacağından bildirimler ayırt edilemez hâle gelebilir. Bu ders
      eklendiğinde nöbet <b>yalnızca bu dersi</b> izler.</div>`;
  return `<div class="why" style="margin-top:8px">İzlenenler:
    <span class="mono">${[...list].map(esc).join(", ")}</span>.</div>`;
}

function wireWatch(){
  const b = $("#watchBtn");
  if(!b) return;
  b.addEventListener("click", async () => {
    b.disabled = true; b.textContent = "…";
    try{
      const r = await api("/api/watch", {course: b.dataset.course});
      applyState(r, {koru: true});
      $("#detail").close();
    }catch(err){ hataBildir(b, err); }
  });
}

function swapOptions(cand){
  const rows = [];
  for(const other of M().candidates){
    if(other.course === cand.course) continue;
    if(sel.some(x => x.course === other.course)) continue;
    const ok = other.sections.find(s => conflictsWith(s, cand.course).length === 0);
    if(!ok) continue;
    const pool = poolBlocker(other, cand.course);
    rows.push([other.score - (pool ? 10000 : 0),
      optionRow(other, ok, pool ? `çıkarılır: ${pool.cand.course} (aynı havuz)` : "")]);
  }
  rows.sort((a,b) => b[0]-a[0]);
  return rows.slice(0, 12).map(r => r[1]);
}

/** Bir şubenin, tıklanan saate ne kadar yakın olduğu. null = o gün dersi yok. */
function proximity(section, day, min){
  const WINDOW = 120;                       // ±2 saat "bu civar" sayılır
  let best = null;
  for(const m of section.meetings){
    if(m.day !== day) continue;
    const d = (m.start <= min && min < m.end) ? 0 : Math.abs(m.start - min);
    if(best === null || d < best) best = d;
  }
  return best === null || best > WINDOW ? null : best;
}

function slotDialog(day, min){
  // Hücreyi TAM kapsayan ders olmayabilir (dersler :30'da başlıyor, hücre :00).
  // O yüzden "bu saat civarı" penceresi kullanıyoruz; boşsa o günün tamamı.
  /* ★★ TAM HAVUZDAN (kullanıcı isteği 27.08.2026): "x.dönem + alttan"
     kipinde bile boş saate tıklayınca o saatte alınabilecek HER ders
     görünsün. Kip yalnız öneriyi daraltıyor; elle ekleme hakkını değil.
     Aktif kipte olmayan ders "üst dönem" diye işaretleniyor — gizlemiyoruz,
     sebebini yazıyoruz. */
  const aktif = new Set(M().candidates.map(c => c.course));
  const disinda = (kod) => !aktif.has(kod);
  const collect = (near) => {
    const rows = [];
    for(const cand of (DATA.candidates || [])){
      if(sel.some(x => x.course === cand.course)) continue;
      // ★ Havuz engelini GİZLEME. Seçilince zaten takas ediliyor; saklamak
      //   Çarşamba'da 19 adaydan 18'ini görünmez yapıyordu (20.08.2026).
      const pool = poolBlocker(cand, null);
      let pick = null, dist = Infinity;
      for(const s of cand.sections){
        const d = near ? proximity(s, day, min)
                       : (s.meetings.some(m => m.day === day) ? 0 : null);
        if(d === null) continue;
        const blocked = conflictsWith(s, null).length;
        const cost = blocked * 10000 + d;
        if(cost < dist){ dist = cost; pick = s; }
      }
      if(!pick) continue;
      const drop = conflictsWith(pick, null).map(p => p.cand.course);
      if(pool) drop.push(pool.cand.course + " (aynı havuz)");
      /* ⚠️ Aktif kipin dışındaki ders "üst dönem" diye SÖYLENİYOR: gizlemek
         "bu saatte ders yok" sanılmasına, susup eklemek de kipin sözünü
         bozmasına yol açardı. Kullanıcı bilerek ekliyor. */
      const notlar = [];
      if(drop.length) notlar.push("çıkarılır: " + drop.join(", "));
      if(disinda(cand.course)) notlar.push("üst dönem; bu kipte önerilmez");
      rows.push([-(drop.length * 10000) - dist % 10000 + cand.score / 1000
                 - (disinda(cand.course) ? 5 : 0),   // kip içi önce sıralanır
        optionRow(cand, pick, notlar.join(" · ")),
        cand.course, drop.length]);   // [3] = kaç ders düşer (Faz 44)
    }
    rows.sort((a,b) => b[0]-a[0]);
    return rows;
  };
  const near = collect(true);
  const nearCodes = new Set(near.map(r => r[2]));
  const rest = collect(false).filter(r => !nearCodes.has(r[2]));
  /* ★★ FAZ 44 — "EKLENEBİLİR" İLE "TAKAS" AYRILDI.
     Kullanıcı 17.09.2026: *"x.dönem + alttan kısmında takvime tıklayıp
     ekstra ders eklenemiyor"*. Ölçüldü, haklıydı:

       "N. dönem + alttan" kipi — 38 boş hücrenin **27'sinde (%71)** sunulan
       seçeneklerin HEPSİ mevcut bir dersi çıkarıyordu; yalnız 10 hücrede
       hiçbir şey düşürmeyen bir seçenek vardı.
       `all` kipi — 56 hücrenin 24'ünde yalnız takas, **hiçbirinde** temiz
       ekleme yoktu.

     Motor yanlış değil: hafta 14 dersle dolu, boş hücreler derslerin
     ARASINDAKİ boşluklar ve aday şubelerin çoğu 2–3 saatlik, komşu derse
     taşıyor. Yanlış olan SUNUM — "çıkarılır: GEO 321E" notu her satırın
     içine gömülüydü, liste "ekleyebileceğin dersler" gibi duruyordu.
     Kullanıcı tek tek okuyup "hiçbirini ekleyemiyorum" sonucuna varıyordu.

     ⚠️ Takas seçenekleri GİZLENMİYOR: bazen gerçekten istenen şey odur
     ("şunun yerine bunu koy"). Yalnız ayrı başlık altına alınıyor ve ne
     kaybedileceği başlıkta yazıyor. */
  const temiz = (r) => r[3] === 0;
  const nearT = near.filter(temiz), nearX = near.filter(r => !temiz(r));
  const restT = rest.filter(temiz), restX = rest.filter(r => !temiz(r));
  const hicTemiz = !nearT.length && !restT.length;
  const varTakas = nearX.length + restX.length;
  const grup = (baslik, cls, liste) => liste.length
    ? `<div class="chipline"><span class="chip ${cls}">${baslik}</span>
         <span style="color:var(--ink-3);font-size:var(--fs-sm)">${liste.length} ders</span></div>
       <div class="optlist">${liste.slice(0, 12).map(r => r[1]).join("")}</div>` : "";
  openDialog(`
    <div class="eyebrow">Boş saat</div>
    <h2>${DAYS[day-1]} ${hhmm(min)}</h2>
    ${hicTemiz && varTakas ? `<div class="note" style="margin-bottom:12px">
        <b>Bu saate çakışmadan yerleştirilebilecek ders bulunmamaktadır.</b>
        <div style="margin-top:4px">Aşağıdaki <b>${varTakas}</b> dersten biri
        için programda <b>yer açılması</b> gerekmektedir; her birinin altında
        çıkarılacak ders belirtilmiştir.</div></div>` : ""}
    ${grup("bu saate uygun", "", nearT)}
    ${grup(DAYS[day-1] + " günü, başka saatte uygun", "", restT)}
    ${grup("yer açılması gerekir — bu saat civarı", "unknown", nearX)}
    ${grup("yer açılması gerekir — " + DAYS[day-1] + " günü", "unknown", restX)}
    ${(!near.length && !rest.length)
      ? `<div class="empty">bu güne uyan aday ders bulunmamaktadır</div>` : ""}
    ${LIVE ? `<div style="margin-top:14px;padding-top:12px;
         border-top:1px solid var(--border)">
      <button class="ghost" id="busyAdd">Bu saati derse kapat</button>
      <div class="why" style="margin-top:6px">Okul dışı bir yükümlülük (staj,
        antrenman, servis vb.) bulunuyorsa bu saat kapatılabilir; araç bu saate
        ders yerleştirmez.</div></div>` : ""}`);
  const ba = $("#busyAdd");
  if(ba) ba.addEventListener("click", () => {
    $("#detail").close();
    busyDialog(day, min);
  });
}

/* ---------- Ders konulamayacak saatler ----------
   Kullanıcı isteği 22.08.2026: "planda ders seçilemeyecek yerler
   belirlenebilmeli okul dışı aktiviteler için".

   ★ Bu SERT bir kısıt: çakışan şube hiç önerilmiyor. Motor tarafında yeni
   bir çakışma mantığı yazılmadı — aralık, zaten kayıtlı bir ders gibi
   `build_schedules(fixed=…)` ile veriliyor (bkz. REC.busy_sections). İki
   ayrı çakışma tanımı olsaydı biri düzelirken öbürü unutulurdu. */
function busyDialog(day, min, remove){
  if(remove){
    const b = (DATA.busy || []).find(x => x.raw === remove) || {};
    openDialog(`
      <div class="eyebrow">Kapalı saat</div>
      <h2>${esc(b.label || "meşgul")}</h2>
      <div class="meta" style="color:var(--ink-2);font-size:var(--fs-md);margin:4px 0 14px">
        ${b.ok ? `${DAYS[b.day-1]} ${hhmm(b.start)}–${hhmm(b.end)}`
               : `<span class="mono">${esc(remove)}</span> — satır okunamadı`}
      </div>
      <button class="ghost danger" id="busyDel">Bu saati aç</button>`);
    $("#busyDel").addEventListener("click", async () => {
      const btn = $("#busyDel");
      btn.disabled = true; btn.textContent = "…";
      try{
        applyState(await api("/api/mesgul", {remove}));
        $("#detail").close();
      }catch(err){ hataBildir(btn, err); }
    });
    return;
  }
  // Varsayılan aralık: tıklanan hücreden 2 saat. Kullanıcı daraltabilir.
  const bas = min, bit = Math.min(24*60, min + 120);
  openSetup(`
    <div class="eyebrow">Kurulum</div>
    <h2 style="margin-bottom:4px">Bu saati derse kapat</h2>
    <p class="modenote" style="margin:2px 0 10px">Araç bu aralığa ders
      yerleştirmez. Kaldırmak için ızgaradaki taralı bloğa tıklayınız.</p>
    <label class="field"><span>Gün</span>
      <div class="terms" id="fGun">
        ${DAYS.map((d, i) => `<button data-d="${i+1}"
          aria-pressed="${i+1 === day}" style="width:auto;padding:8px 12px"
          >${d}</button>`).join("")}
      </div></label>
    <label class="field" style="margin-top:12px"><span>Saat</span>
      <div style="display:flex;gap:8px;align-items:center">
        <input type="time" id="fBas" value="${hhmm(bas)}" step="900">
        <span style="color:var(--ink-3)">–</span>
        <input type="time" id="fBit" value="${hhmm(bit)}" step="900">
      </div></label>
    <label class="field" style="margin-top:12px"><span>Tür</span>
      <select id="fTur">${Object.entries(MESGUL_TURLERI).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
    </label>
    <label class="field" style="margin-top:12px"><span>Açıklama</span>
      <input type="text" id="fAd" maxlength="40" placeholder="staj, kulüp toplantısı, çalışma, spor…">
      <span class="hint">İsteğe bağlıdır; ızgarada ve .ics takviminde bu metin gösterilir.</span></label>`, () => {
    let gun = day;
    $("#fGun").querySelectorAll("button").forEach(b =>
      b.addEventListener("click", () => {
        gun = +b.dataset.d;
        $("#fGun").querySelectorAll("button").forEach(x =>
          x.setAttribute("aria-pressed", +x.dataset.d === gun));
      }));
    $("#setupSave").addEventListener("click", () => {
      const toMin = (v) => {
        const [h, m] = String(v || "").split(":").map(Number);
        return (h || 0) * 60 + (m || 0);
      };
      const st = toMin($("#fBas").value), en = toMin($("#fBit").value);
      const tur = ($("#fTur") && $("#fTur").value) || "mesgul";
      mesgulTurKaydet(gun, st, en, tur);
      save(() => api("/api/mesgul", {
        day: gun, start: st, end: en,
        label: $("#fAd").value}), {});   // kip korunur (Faz 54)
    });
  });
}

$("#reset").addEventListener("click", () => {
  /* "Öneriye dön" de geri alınabilir olmalı: yanlışlıkla basan kişi
     bütün emeğini kaybediyordu. */
  geriKaydet("öneriye dönüldü");
  resetTo(active);
});
$("#undo").addEventListener("click", () => geriAl());
/* Ctrl/Cmd+Z — yazı alanında değilken. */
document.addEventListener("keydown", (e) => {
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey){
    const t = e.target;
    if(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if(geriAl()) e.preventDefault();
  }
});

/* ---------- aday listesi ----------
   ★ Süzgeç (24.08.2026). Üç ayrı sorunu birden kapatıyor:
     * liste 30'da kesiliyordu — 31. sıradaki ders arayana YOK görünüyordu,
     * "şu dersi almak istiyorum" diyen kişi listeyi gözle tarıyordu,
     * anadal/ÇAP karışık geldiği için "yalnız kendi bölümüm" bakılamıyordu.
   ⚠️ Arama SIRALAMAYI değiştirmiyor; puan sırası korunuyor. Eşleşmeye göre
   yeniden sıralamak, motorun gerekçeli sırasını sessizce ezerdi. */
const FILT = {q: "", role: "", free: false, fit: false, online: false, istek: false, pool: "", hoca: "", sort: ""};
const LIMIT = 30;

/* ★★ FAZ 74 — "PROGRAMIMA DAHA NE SIĞAR?"
   Kayıt haftasının en sık sorusu. Aday listesi yalnız "kontenjanı olanlar"
   diye süzülebiliyordu; hangisinin programdaki derslerle çakışmadan ve dönem
   sınırını aşmadan eklenebileceğini bulmak için her dersin penceresini açıp
   şubelere tek tek bakmak gerekiyordu. Bir ders SIĞAR, eğer:
     · programda değilse ve aynı havuzdan seçili bir dersi çıkarmıyorsa,
     · yükü dönem sınırına sığıyorsa (sınır biliniyorsa),
     · en az bir şubesi: saati İLAN EDİLMİŞ (saatsiz şube çakışmıyor
       görünür ama bilinmiyor — bilinmeyen bilinen gibi gösterilmez),
       kontenjanı dolu değil (ilan edilmemiş kontenjan dolu sayılmaz),
       programla ve meşgul saatlerle çakışmıyor.
   Uyan şube satırda CRN'iyle yazıyor. */
function sigdigiSube(c, kalan){
  if(sel.some(x => x.course === c.course) || poolBlocker(c, null)) return null;
  if(loadOf(c) > kalan + 1e-9) return null;
  return c.sections.filter(s => (s.meetings || []).length
      && (!s.capacity || yerSayisi(s) > 0)
      && !conflictsWith(s, c.course).length && !mesgulCakisir(s))
    .sort((a, b) => yerSayisi(b) - yerSayisi(a))[0] || null;
}
const kalanYuk = () => DATA.maxLoad ? DATA.maxLoad - totals().load : Infinity;
/* ★★ FAZ 76 — SEÇMELİ SEÇERKEN GEÇMİŞ NOT DAĞILIMI LİSTEDE.
   Öğrenci seçmeli ararken OBS'nin not dağılımı sayfasını ders ders açıyor;
   veri (Faz 38) sayfada zaten vardı ama yalnız dersin penceresinde. Satırda
   kısa özet (seçmeli havuz dersleri için her zaman, sıralama "geçmiş not
   ortalaması" iken hepsi için) ve isteğe bağlı sıralama. Faz 38'in kuralı
   aynen: bu bilgi öneri PUANINA girmiyor; sıralama yalnız görüntü. Dönem,
   dersin penceresindeki varsayılanla aynı (`grades.selected`); dersin olağan
   yarıyılı dışındaysa (çoğunlukla tekrar alanlar) bunu yazıyor. */
function gecmisOzet(c){
  const g = c.grades;
  if(!g || !(g.terms || []).length) return null;
  const d = g.terms.find(t => t.term === g.selected) || g.terms[0];
  if(!d || !d.n || typeof d.meanPoints !== "number") return null;
  const aa = d.counts && d.counts.AA ? Math.round(d.counts.AA / d.n * 100) : 0;
  return {ort: d.meanPoints, gecen: d.passRate, aa, n: d.n,
          etiket: `${d.yearName} ${d.season}`,
          mevsimDisi: !!g.wantedSeason && d.season !== g.wantedSeason};
}
const bosYer = (c) => c.sections.reduce((a, s) => a + yerSayisi(s), 0);
function siralanmis(l){
  if(FILT.sort === "ort") return l.map((c, i) => [c, i]).sort(([a, i], [b, j]) => {
    const x = gecmisOzet(a), y = gecmisOzet(b);
    return (y ? y.ort : -1) - (x ? x.ort : -1) || i - j;
  }).map(([c]) => c);
  /* Faz 85/87 — kolaydan zora, genel puana (10 üzerinden) göre; verisi
     olmayan sonda (sırası korunarak). */
  if(FILT.sort === "zor") return l.map((c, i) => [c, i]).sort(([a, i], [b, j]) => {
    const x = zorlukOf(a), y = zorlukOf(b);
    return (x ? x.score : 99) - (y ? y.score : 99) || i - j;
  }).map(([c]) => c);
  if(FILT.sort === "bos") return l.map((c, i) => [c, i])
    .sort(([a, i], [b, j]) => bosYer(b) - bosYer(a) || i - j).map(([c]) => c);
  return l;
}
function filteredCandidates(){
  const q = FILT.q.trim().toLocaleLowerCase("tr");
  const kalan = kalanYuk();
  return M().candidates.filter(c => {
    if(FILT.role && c.role !== FILT.role) return false;
    if(FILT.pool === "__SECMELI__" && !c.pool) return false;
    if(FILT.pool && FILT.pool !== "__SECMELI__" && c.pool !== FILT.pool) return false;
    if(FILT.hoca === "__ISTENEN__" && !c.sections.some(s => hocaTercihDurumu(s.instructor) === "iste")) return false;
    if(FILT.hoca === "__KACINILMAYAN__" && !c.sections.some(s => hocaTercihDurumu(s.instructor) !== "kacin")) return false;
    if(FILT.hoca && FILT.hoca !== "__ISTENEN__" && FILT.hoca !== "__KACINILMAYAN__"
       && !c.sections.some(s => (s.instructor || "").trim() === FILT.hoca)) return false;
    if(FILT.online && !c.sections.some(s => s.online)) return false;
    if(FILT.istek && !secmeliIstekMi(c.course)) return false;
    if(FILT.free && !c.sections.some(s => s.free > 0)) return false;
    if(FILT.fit && !sigdigiSube(c, kalan)) return false;
    if(!q) return true;
    /* ★ `altName` = aynı dersin ÖBÜR DİLDEKİ adı (MAT 271E ↔ MAT 271).
       İngilizce programın öğrencisi listede "Probability" görüyor ama
       "olasılık" arıyor.
       ★ Hoca adı da aranıyor (Faz 25/B5): öğrencinin gerçekte kullandığı
       ölçütlerden biri "şu hocayı istiyorum". 2530 şubede gerçek ad var. */
    const metin = c.course + " " + c.name + " " + (c.altName || "") + " " +
      (c.pool || "") + " " + c.sections.map(s => s.instructor || "").join(" ");
    return metin.toLocaleLowerCase("tr").includes(q);
  });
}

function renderCandFilters(){
  const iWrap = $("#candIstekWrap");
  if(iWrap){
    const varIstek = secmeliIstekOku().size > 0;
    iWrap.hidden = !varIstek;
    if(!varIstek && FILT.istek){
      FILT.istek = false;
      if($("#candIstek")) $("#candIstek").checked = false;
    }
  }
  const roles = [...new Set(M().candidates.map(c => c.role))];
  const box = $("#candRole");
  if(box){
    /* Tek rol varsa (ÇAP/yandal yok) düğmeler gereksiz gürültü. */
    box.hidden = roles.length < 2;
    if(box.hidden){ FILT.role = ""; }
    else {
      box.innerHTML = [["", "Hepsi"], ...roles.map(r => [r, r])].map(([v, l]) =>
        `<button data-r="${esc(v)}" aria-pressed="${v === FILT.role}">${esc(l)}</button>`).join("");
      box.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
        FILT.role = b.dataset.r; renderCandFilters(); renderCandidates();
      }));
    }
  }
  /* ★ Faz 161 — Seçmeli havuz süzgeci (ITB, SNT, MT, TB …). */
  const pWrap = $("#candPoolWrap"), pBox = $("#candPool");
  if(pWrap && pBox){
    const havuzlar = [...new Set(M().candidates.map(c => c.pool).filter(Boolean))].sort();
    pWrap.hidden = !havuzlar.length;
    if(!havuzlar.length){ FILT.pool = ""; }
    else {
      if(FILT.pool && FILT.pool !== "__SECMELI__" && !havuzlar.includes(FILT.pool)) FILT.pool = "";
      const secenekler = [["", "Tümü"], ["__SECMELI__", "Yalnız seçmeliler"],
                          ...havuzlar.map(h => [h, h])];
      pBox.innerHTML = secenekler.map(([v, l]) =>
        `<button type="button" data-p="${esc(v)}" aria-pressed="${v === FILT.pool}">${esc(l)}</button>`).join("");
      pBox.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
        FILT.pool = b.dataset.p; renderCandFilters(); renderCandidates();
      }));
    }
  }
  /* ★ Faz 172 — Öğretim üyesi süzgeci. */
  const hWrap = $("#candHocaWrap"), hSel = $("#candHoca");
  if(hWrap && hSel){
    const hocalar = tumAdayHocalari();
    const P = (SETUP && SETUP.prefs) || {};
    const varIstenen = (P.istenenHocalar || []).length > 0;
    const varKacinilan = (P.istenmeyenHocalar || []).length > 0;
    hWrap.hidden = !hocalar.length;
    if(!hocalar.length){ FILT.hoca = ""; }
    else {
      const gecerli = new Set(["", ...(varIstenen ? ["__ISTENEN__"] : []),
        ...(varKacinilan ? ["__KACINILMAYAN__"] : []), ...hocalar.map(h => h.ad)]);
      if(!gecerli.has(FILT.hoca)) FILT.hoca = "";
      const opts = [
        `<option value="">Tüm hocalar</option>`,
        ...(varIstenen ? [`<option value="__ISTENEN__"${FILT.hoca === "__ISTENEN__" ? " selected" : ""}>Tercih edilen hocalar</option>`] : []),
        ...(varKacinilan ? [`<option value="__KACINILMAYAN__"${FILT.hoca === "__KACINILMAYAN__" ? " selected" : ""}>Kaçınılanları gizle</option>`] : []),
        ...hocalar.map(h => `<option value="${esc(h.ad)}"${FILT.hoca === h.ad ? " selected" : ""}>${esc(h.ad)} (${h.dersSayisi})</option>`),
      ];
      hSel.innerHTML = opts.join("");
      hSel.value = FILT.hoca;
    }
  }
}

/* ★ Doluluk ÇUBUĞU (24.08.2026). "0/240" ile "18/18" arasındaki farkı
   görmek için hesap yapmak gerekiyordu; kayıt gününde bakılan tek şey bu.
   ⚠️ Kontenjan TAZELEME ANINA ait — "şu an boş" değil, "şu tarihte boştu".
   Onu `title`'a yazıyoruz ki sayı yaşsız bir gerçek gibi durmasın. */
function doluluk(sections){
  const cap = sections.reduce((a, s) => a + (s.capacity || 0), 0);
  const dolu = sections.reduce((a, s) => a + (s.enrolled || 0), 0);
  const bos = Math.max(0, cap - dolu);
  if(!cap) return `<span class="mono" style="color:var(--ink-3)"
    title="Kontenjan ilan edilmemiş">${sections.length} şube · kontenjan yok</span>`;
  const oran = Math.min(1, dolu / cap);
  const sinif = bos === 0 ? "full" : (bos <= 3 ? "tight" : "");
  return `<span class="cap ${sinif}" title="${esc(veriTarihi())} itibarıyla; güncel doluluk bilgisi OBS'dedir">
      <span class="capbar"><i style="width:${(oran * 100).toFixed(0)}%"></i></span>
      <span class="mono">${bos === 0 ? "dolu" : bos + " boş"}</span>
      <span class="mono capsub">${sections.length} şube</span></span>`;
}

/* ★★ FAZ 56 — SEÇİLİ ŞUBENİN YERİ IZGARADA.
   Aday listesi doluluğu gösteriyordu (`doluluk`), ama programın kendisi —
   kayıt gününe götürülen ızgara — göstermiyordu: vitrin verisinde önerilen
   programın bir şubesi 70/70 DOLUYDU ve blokta hiçbir işaret yoktu. Kayıt
   gününde ilk düşülen yer burası.
   ⚠️ Eşik `doluluk` ile AYNI (0 → dolu, ≤3 → son N): aynı şube iki yerde
   iki farklı durumda görünmesin. Boş olan şubede işaret YOK — ızgara
   gürültüsü ancak dikkat gerektiren şeyi söylemeli. İşaret yalnız renk
   değil: sözcük + çerçeve (zorlanmış renk kipinde de okunuyor). */
/* ★★ Faz 94 — YERLEŞKE GEÇİŞİ. İTÜ'de ders :29'da bitiyor, sonraki :30'da
   başlıyor. Arka arkaya iki ders farklı yerleşkedeyse (Ayazağa → Maçka)
   araya bir dakika kalıyor ve öğrenci bunu programa bakarak göremiyordu —
   "kampüs değişimi" sayısı üç saatlik arayı da bir dakikalık arayı da aynı
   sayıyordu. Artık ikinci derste işaret var.
   ⚠️ Katalogda yol süresi YOK; eşik (60 dk) bir kabul, bir ölçüm değil.
   Bu yüzden söz "yetişemezsiniz" değil, "arada N dakika var". Yerleşkesi
   bilinmeyen ders (çevrimiçi ya da bina ilan edilmemiş) uyarı üretmiyor. */
const YERLESKE_ESIK_DK = 60;
const kisaYerleske = (k) => (k || "").split(" ")[0];
function yerleskeGecisi(p, m){
  if(!p || p.sec.online || !m || !m.campus) return null;
  let onceki = null;
  picks().forEach(q => {
    if(q.sec.online) return;
    q.sec.meetings.forEach(n => {
      if(n.day !== m.day || n.end > m.start) return;
      if(!onceki || n.end > onceki.m.end) onceki = {p: q, m: n};
    });
  });
  if(!onceki || !onceki.m.campus || onceki.m.campus === m.campus) return null;
  const ara = m.start - onceki.m.end;
  const ulasim = typeof kampusUlasimBilgisi === "function"
    ? kampusUlasimBilgisi(onceki.m.campus, m.campus) : null;
  const esik = ulasim ? ulasim.min : YERLESKE_ESIK_DK;
  return ara < esik
    ? {ders: onceki.p.cand.course, nereden: kisaYerleske(onceki.m.campus),
       nereye: kisaYerleske(m.campus), ara, esik, yol: ulasim ? ulasim.route : ""} : null;
}
function gecisNotu(p, m){
  const g = yerleskeGecisi(p, m);
  if(!g) return "";
  const t = `Önceki ders (${g.ders}) ${g.nereden} yerleşkesinde, bu ders ${g.nereye} ` +
    `yerleşkesinde; arada ${g.ara} dakika var. Yerleşkeler arası yol bu sürede ` +
    `yetişmeyebilir.${g.yol ? ` Tahmini ulaşım: ${g.yol}.` : ""}`;
  return ` <span class="yerdurum az gecis" title="${esc(t)}">⚠ ${esc(g.nereden)} → ${
    esc(g.nereye)} · ${g.ara} dk</span>`;
}
function yerDurumu(sec){
  const cap = (sec && sec.capacity) || 0;
  if(!cap) return "";
  const bos = Math.max(0, typeof sec.free === "number"
    ? sec.free : cap - (sec.enrolled || 0));
  const not = `${veriTarihi()} itibarıyla; güncel doluluk bilgisi OBS'dedir`;
  if(bos === 0) return ` <span class="yerdurum dolu" title="Kontenjan dolu · ${esc(not)}">dolu</span>`;
  if(bos <= 3) return ` <span class="yerdurum az" title="${bos} yer kaldı · ${esc(not)}">son ${bos}</span>`;
  return "";
}

/* ★ "119 dersin önşartı" sayısı ikna edici değil; hangi dersler olduğu
   ikna edici. `opens` = SENİN planındaki, HENÜZ GEÇMEDİĞİN dersler. */
function acilanNot(c){
  const a = c.opens || [];
  if(!a.length) return "";
  const bas = a.slice(0, 4).map(esc).join(", ");
  return ` <span class="opens" title="${esc(a.join(", "))}">↳ açtıkları: ${bas}${
    a.length > 4 ? ` +${a.length - 4}` : ""}</span>`;
}

/* Aday tablosunun yatay kaydırma ipucu (Faz 46). Aynı desen eski bölüm
   çubuğundaydı; çubuk kalktı, ipucu gereken yere taşındı. */
function listeKenarSolmasi(){
  const w = $("#candWrap");
  if(!w) return;
  const guncelle = () => {
    const sonda = w.scrollLeft + w.clientWidth >= w.scrollWidth - 2;
    const basta = w.scrollLeft <= 2;
    w.dataset.more = w.scrollWidth <= w.clientWidth + 2 ? "none"
      : basta ? "right" : sonda ? "left" : "both";
  };
  guncelle();
  w.onscroll = () => requestAnimationFrame(guncelle);
}

function renderCandidates(){
  const chosen = new Set(sel.map(x => x.course));
  const hepsi = siralanmis(filteredCandidates());
  /* ★ Arama yapılmışken kesme YOK: aradığın ders 40. sıradaysa da gelmeli. */
  const list = FILT.hoca ? hepsi : (FILT.q.trim() ? hepsi : hepsi.slice(0, LIMIT));
  const cnt = $("#candCount");
  const kalan = kalanYuk();
  /* Seçmeli havuz yuvası programda doluysa ders "sığmıyor": eklemek o yuvadaki
     dersi çıkarır (`choose` ile aynı kural). Gerçek sitede 6 kredi boş kalıp
     "0 ders" yazınca nedeni görünmüyordu — sayıyla birlikte söylüyoruz. */
  const havuzDolu = FILT.fit ? M().candidates.filter(c =>
    !chosen.has(c.course) && poolBlocker(c, null)).length : 0;
  if(cnt && FILT.fit) cnt.textContent = `${hepsi.length} ders programa sığıyor${
    kalan !== Infinity ? ` · sınıra ${+kalan.toFixed(1)} ${DATA.unitLabel} kaldı` : ""}${
    havuzDolu ? ` · ${havuzDolu} seçmeli dersin havuz yuvası programda dolu`
      + " (eklenirse o yuvadaki dersin yerine geçer)" : ""}`;
  else if(cnt) cnt.textContent = hepsi.length === M().candidates.length
    ? (hepsi.length > list.length
        ? `${M().candidates.length} aday · ilk ${list.length} listeleniyor`
        : `${hepsi.length} aday`)
    : `${M().candidates.length} adaydan ${hepsi.length} tanesi`;
  if(cnt && FILT.sort === "ort") cnt.textContent += " · geçmiş not ortalamasına göre"
    + " sıralı (öneri puanına dahil değildir; verisi olmayanlar sonda)";
  if(cnt && FILT.sort === "zor") cnt.textContent += " · tahmini zorluğa göre sıralı, kolaydan"
    + " zora (öneri puanına dahil değildir; verisi olmayanlar sonda)";
  $("#cands tbody").innerHTML = list.map(c => {
    const free = Math.max(0, ...c.sections.map(s => s.free));
    const inPlan = chosen.has(c.course);
    const uyan = FILT.fit ? sigdigiSube(c, kalan) : null;
    const gecmis = (c.pool || FILT.sort === "ort") ? gecmisOzet(c) : null;
    const hocaAdli = c.sections.filter(s => (s.instructor || "").trim());
    const hocaIste = hocaAdli.some(s => hocaTercihDurumu(s.instructor) === "iste");
    const hocaKacin = !hocaIste && hocaAdli.length > 0 && hocaAdli.every(s => hocaTercihDurumu(s.instructor) === "kacin");
    /* ★★ Faz 139 — dersin ADI kodun yanında. Önceden ad, gerekçe satırının
       başında gri metindi ("Data Structures — kritik yolda — …"): öğrencinin
       tanıdığı şey en sönük yerdeydi. Artık ilk satır: kod, ad, rozetler;
       ikinci satır yalnız gerekçe. Rol etiketi telefonda da hücrede (Plan
       sütunu orada gizli; önceki yorum "rol zaten ders hücresinde" diyordu
       ama değildi). Masaüstünde Plan sütunu duruyor, bu kopya gizli. */
    const why = [c.reasons.map(esc).join("; "), acilanNot(c).trim()].filter(Boolean).join(" ");
    return `<tr data-course="${esc(c.course)}" style="cursor:pointer"${inPlan ? ' class="inplan"' : ""}
        title="${inPlan ? "programda" : "programa ekle"}">
      <td class="mono score">${c.score}</td>
      <td><div class="adaybas">${c.pool ? `<button type="button" class="istekbtn" data-istek="${esc(c.course)}"
          aria-pressed="${secmeliIstekMi(c.course)}" aria-label="${esc(c.course)} istek listesine ekle"
          title="Seçmeli istek listesi">${secmeliIstekMi(c.course) ? "★" : "☆"}</button>` : ""}<b class="mono">${esc(c.course)}</b><span class="adayad">${esc(c.name)}</span><span class="tag ${c.role} adayrol">${c.role}</span>${
        inPlan ? `<span class="chip programda" style="color:var(--ok)">programda</span>` : ""}${
        c.critical ? `<span class="chip supply">kritik yol</span>` : ""}${
        hocaIste ? `<span class="chip hocaiste">tercih edilen hoca</span>` : (hocaKacin ? `<span class="chip hocakacin">kaçınılan hoca</span>` : "")}${
        c.denkOf ? `<span class="chip prereq"
          title="Plandaki ${esc(c.denkOf)} dersinin resmî denkliği; şubesi programınıza açık olduğundan dilekçe gerekmez. Bu ders geçilince ${esc(c.denkOf)} yuvası dolar.">${esc(c.denkOf)} yerine</span>` : ""}${
        c.prereqUnknown ? `<span class="chip unknown"
          title="Önşart metni bulunmakla birlikte okunamamıştır; danışmanınıza danışınız">önşart okunamadı</span>`
          : (c.prereqMissing ? `<span class="chip unknown"
              title="Katalogda önşart metni bulunmamaktadır; bu, dersin önşartı olmadığı anlamına gelmez. OBS'den doğrulayınız.">önşart bilgisi yok</span>` : "")}${
        zorlukRozet(zorlukOf(c))}${
        c.sections.every(s => s.online)
          ? `<span class="chip online">çevrimiçi</span>`
          : (c.sections.some(s => s.online)
             ? `<span class="chip online">çevrimiçi şube var</span>` : "")}</div>${
        why ? `<div class="why">${why}</div>` : ""}${uyan
          ? `<div class="why uyansube">uyan şube: CRN <span class="mono">${esc(uyan.crn)}</span>
             · ${uyan.meetings.map(m => `${DAYS[m.day - 1]} ${hhmm(m.start)}`).join(", ")}${
             uyan.capacity ? ` · ${yerSayisi(uyan)} boş yer` : " · kontenjan ilan edilmemiş"}</div>` : ""}${gecmis
          ? `<div class="why ndkisa">geçmiş dönem: ortalama <b class="mono">${gecmis.ort}</b>
             · %${gecmis.gecen} geçti${gecmis.aa ? ` · AA %${gecmis.aa}` : ""} · n=${gecmis.n} (${esc(gecmis.etiket)})${gecmis.mevsimDisi
             ? ` · <span class="uyari">olağan yarıyılı dışı</span>` : ""}</div>` : ""}</td>
      <td><span class="tag ${c.role}">${c.role}</span></td>
      <!-- data-e: telefonda kart düzeninde sütun başlığı olmuyor; sayının
           ne olduğu hücrenin yanına yazılıyor (Faz 50).
           Ters tırnak YOK: bu metin bir JS şablon dizgesinin içinde. -->
      <td class="mono" data-e="kredi">${c.credits}</td>
      <td class="mono" style="color:var(--ink-3)">${c.ects}</td>
      <td>${doluluk(c.sections)}</td>
    </tr>`;
  }).join("") || `<tr><td colspan="6" class="empty">${
    /* ★ İki BOŞ birbirinden ayrı: süzgeç boşalttıysa çıkış yolunu söyle,
       havuz baştan boşsa NEDEN boş olduğunu söyle. Tek bir "aday ders yok"
       ikisini de aynı çıkmaza sokuyordu. */
    (FILT.q || FILT.role || FILT.free || FILT.fit || FILT.online || FILT.istek || FILT.pool || FILT.hoca)
      ? `süzgece uyan ders bulunmamaktadır — <a href="#" id="candClear">süzgeci temizle</a>`
      : (M().candidates.length
          ? "aday ders bulunmamaktadır"
          : (DATA.emptyReason
             || "aday ders bulunmamaktadır; bölüm ve başarılan ders bilgilerini kontrol ediniz"))
  }</td></tr>`;
  $("#cands tbody").querySelectorAll("[data-istek]").forEach(btn => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const on = secmeliIstekDegistir(btn.dataset.istek);
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "★" : "☆";
    say2(on ? `${btn.dataset.istek} istek listesine eklendi` : `${btn.dataset.istek} istek listesinden çıkarıldı`);
    if(FILT.istek) renderCandidates();
  }));
  $("#cands tbody").querySelectorAll("tr[data-course]").forEach(tr =>
    tr.addEventListener("click", () => addDialog(tr.dataset.course)));
  const clr = $("#candClear");
  if(clr) clr.addEventListener("click", (e) => {
    e.preventDefault();
    FILT.q = ""; FILT.role = ""; FILT.free = false; FILT.fit = false;
    FILT.online = false; FILT.istek = false; FILT.pool = ""; FILT.hoca = "";
    $("#candQ").value = ""; $("#candFree").checked = false; $("#candFit").checked = false;
    if($("#candOnline")) $("#candOnline").checked = false;
    if($("#candIstek")) $("#candIstek").checked = false;
    if($("#candHoca")) $("#candHoca").value = "";
    renderCandFilters(); renderCandidates();
  });
  listeKenarSolmasi();
}

$("#candQ").addEventListener("input", (e) => {
  FILT.q = e.target.value; renderCandidates();
});
$("#candFree").addEventListener("change", (e) => {
  FILT.free = e.target.checked; renderCandidates();
});
$("#candFit").addEventListener("change", (e) => {
  FILT.fit = e.target.checked; renderCandidates();
});
if($("#candOnline")) $("#candOnline").addEventListener("change", (e) => {
  FILT.online = e.target.checked; renderCandidates();
});
if($("#candIstek")) $("#candIstek").addEventListener("change", (e) => {
  FILT.istek = e.target.checked; renderCandidates();
});
if($("#candHoca")) $("#candHoca").addEventListener("change", (e) => {
  FILT.hoca = e.target.value; renderCandidates();
});
if($("#secmeliBul")) $("#secmeliBul").addEventListener("click", () => {
  /* ★ Faz 161 — Tek tıkla seçmeli bulucu: açık kontenjanlı, programa sığan
     seçmelileri geçmiş not ortalamasına göre sıralar. */
  const havuzVar = M().candidates.some(c => c.pool);
  FILT.fit = true; FILT.free = true; FILT.sort = "ort";
  if(havuzVar) FILT.pool = "__SECMELI__";
  $("#candFit").checked = true; $("#candFree").checked = true;
  $("#candSort").value = "ort";
  renderCandFilters(); renderCandidates();
  say2("Programa sığan açık seçmeli dersler geçmiş not ortalamasına göre listelendi");
});
$("#candSort").addEventListener("change", (e) => {
  FILT.sort = e.target.value; renderCandidates();
});
$("#katalogBtn").addEventListener("click", () => katalogDialog());

/* ---------- klavye (Faz 27, yapılacaklar §3.3) ----------
   Aday tablosunda her şey fareyle yapılıyordu. Kayıt haftasında liste
   uzun ve tek tek tıklamak yoruyor.

   ⚠️ Kısayollar YAZI ALANINDA çalışmıyor: arama kutusuna "j" yazan kişi
   satır atlamamalı. Tek istisna arama kutusunda ok tuşları — oradan
   listeye geçmek doğal.  */
let CAND_ODAK = -1;

function candSatirlar(){
  return [...document.querySelectorAll("#cands tbody tr[data-course]")];
}

function candOdakla(i){
  const satirlar = candSatirlar();
  if(!satirlar.length) return;
  CAND_ODAK = Math.max(0, Math.min(satirlar.length - 1, i));
  satirlar.forEach((tr, n) => tr.classList.toggle("odak", n === CAND_ODAK));
  satirlar[CAND_ODAK].scrollIntoView({block: "nearest"});
}

document.addEventListener("keydown", (e) => {
  const t = e.target;
  const yaziAlani = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  const aramaKutusu = t && t.id === "candQ";
  if(document.querySelector("dialog[open]")) return;   /* pencere açıkken karışmasın */

  /* "/" aramaya odaklanır — listelerde yerleşik alışkanlık. */
  if(e.key === "/" && !yaziAlani){
    const q = $("#candQ");
    if(q){ e.preventDefault(); q.focus(); q.select(); }
    return;
  }
  if(yaziAlani && !aramaKutusu) return;

  if(e.key === "ArrowDown" || (e.key === "j" && !yaziAlani)){
    e.preventDefault(); candOdakla(CAND_ODAK + 1);
  }else if(e.key === "ArrowUp" || (e.key === "k" && !yaziAlani)){
    e.preventDefault(); candOdakla(CAND_ODAK - 1);
  }else if(e.key === "Enter" && CAND_ODAK >= 0){
    const tr = candSatirlar()[CAND_ODAK];
    if(tr){ e.preventDefault(); addDialog(tr.dataset.course); }
  }else if(e.key === "Escape" && aramaKutusu){
    t.value = ""; FILT.q = ""; renderCandidates(); t.blur();
  }
});

/* ★★ FAZ 83 — GEÇMİŞTE AÇILDIĞI DÖNEMLER (not dağılımından).
   Kullanıcı: "geçmişteki not dağılımlarından derslerin hangi dönemlerde
   açıldığı ile ilgili küçük bir bilgi geç, doğruluğunun belirsiz olduğunu
   belirterek". Ham veri: not açıklanmış her dönem, öğrenci sayısıyla. Az
   öğrencili dönem çoğunlukla tekrar/bütünleme sınıfı — sayı bunu görünür
   kılıyor; açıklama doğruluğun belirsiz olduğunu söylüyor. */
const kisaDonem = (l) => String(l || "").replace(/^(\d{4})-\d{2}(\d{2})/, "$1-$2");
function gecmisDonemNotu(cand){
  const T = ((cand && cand.grades && cand.grades.terms) || []).filter(t => t.n > 0);
  if(!T.length) return "";
  return `<div class="gecmisnot"><b>Geçmişte açıldığı dönemler</b>
    (not dağılımına göre): ${T.slice(0, 6).map(t => `${esc(kisaDonem(`${t.yearName} ${t.season}`))}
      <span class="mono">(${t.n} öğrenci)</span>`).join(" · ")}
    <div class="meta">Yalnızca not açıklanmış dönemleri gösterir; az öğrencili dönem
      çoğunlukla tekrar veya bütünleme sınıfıdır. Doğruluğu belirsizdir; dersin ileride
      aynı dönemlerde açılacağı kesin değildir.</div></div>`;
}
function addDialog(course){
  /* Aynı sınıf (Faz 49): ekleme penceresi de kipin havuzuna kilitliydi.
     Çağıranların hepsi bugün kip havuzundan geliyor, ama denklik kartı ve
     katalogdan ekleme yolları tam havuzdan ders getirebiliyor. */
  const cand = candOf(course);
  if(!cand) return;
  if(sel.some(x => x.course === course)) return courseDialog(course);
  const rows = cand.sections.map(s => {
    const blocked = conflictsWith(s, null);
    return [ -blocked.length, optionRow(cand, s,
      blocked.length ? "çıkarılır: " + blocked.map(p => p.cand.course).join(", ") : "") ];
  });
  rows.sort((a,b) => b[0]-a[0]);
  const pool = poolBlocker(cand, null);
  openDialog(`
    <div class="eyebrow">Programa ekle</div>
    <h2 class="mono" tabindex="-1" autofocus>${esc(cand.course)}</h2>
    <div style="color:var(--ink-2);font-size:var(--fs-md);margin:2px 0 6px">${esc(cand.name)}</div>
    ${pool ? `<div class="note" style="margin-top:8px">Aynı havuzdan
      <b class="mono">${esc(pool.cand.course)}</b> seçilidir; bu ders eklendiğinde o ders çıkarılır.</div>` : ""}
    <div class="optlist">${rows.map(r => r[1]).join("")}</div>
    ${zorlukKutusu(cand)}
    ${gecmisDonemNotu(cand)}
    ${dersNotuBolumuHTML(cand.course)}`);
  dersNotuBagla(cand.course);
}

/* ---------- darboğaz ---------- */
const LABELS = {
  KREDI_ESIGI:["kredi eşiği dolmamış","credit"],
  PROGRAMA_KAPALI:["şubeleri programa kapalı","supply"],
  ACILMAMIS:["bu dönem açılmamış","supply"],
  /* ★ Faz 111 — yalnız ek/sınırsız sınav şubesi açılmış ders. Arz sorunu
     değil (izleme düğmesi yok): ders bu dönem okutulmuyor, açılan şube
     azami süreyi dolduranın sınav hakkı. */
  EK_SINAV:["yalnız ek sınav açılmış","unknown"],
  ONSART:["önşart eksik","prereq"],
  /* ★★ FAZ 42 — önşartı katalogda OLMAYAN bir dersi isteyen ders.
     "eksik: ELH 332" demek öğrenciyi var olmayan bir dersi aramaya
     göndermek olur; ayrı kategori, ayrı tavsiye. */
  ONSART_KATALOGDA_YOK:["önşartı katalogda yok","unknown"],
  BILINMIYOR:["önşart okunamadı","unknown"],
};
/* ---------- Başvurabilir miyim (yapılacaklar 1.3) ----------
   ★ Üç durumlu işaret: ✓ sağlanıyor · ✗ sağlanmıyor · — BURADAN BAKILAMAZ.
   Üçüncüsü şart: yönergedeki "üst %20 sıralama" şartını hesaplayamıyoruz.
   Onu sessizce atlamak, karşılanmamış olabilecek bir şartı karşılanmış
   göstermek olurdu — bu araçtaki en pahalı hata türü. */
let basvuruKind = "cap";

/* ---------- karşılama ----------
   ★ Üç adım ve sırası önemli: bölüm seçilmeden transkript anlamsız,
   transkript girilmeden öneri "her şeyi alabilirsin" der. */
function renderHero(){
  const O = DATA.onboarding, box = $("#hero");
  if(!box) return;
  if(!O){ box.hidden = true; document.body.classList.remove("kurulum"); return; }
  box.hidden = false;
  /* `blocking` = bölüm bile seçilmemiş. O zaman rapor bölümleri gizleniyor:
     gösterilecek doğru bir şey yok. Sonraki adımlar eksikse rapor duruyor
     ama üstte ne yapılacağı yazıyor — o durumda veri var, sadece eksik. */
  document.body.classList.toggle("kurulum", !!O.blocking);
  /* ★ Bölüm seçilmişse araç çalışıyor demektir; transkript girmek
     istemeyen kişi bu şeridi sonsuza kadar görmemeli. Kapatma tercihi
     tarayıcıda kalıyor, kurulum çubuğundan her zaman geri dönülebilir.
     ⚠️ ZORUNLU adım eksikken kapatılamıyor — o zaman gösterilecek doğru
     bir rapor yok, şeridi gizlemek kullanıcıyı boş ekranda bırakırdı. */
  if(!O.blocking && localStorage_get("heroKapali")){
    box.hidden = true;
    return;
  }
  const ACT = {program: () => programDialog(), plan: () => checklistDialog(),
               donem: () => termDialog(), tercih: () => tercihDialog()};

  const zorunlu = O.steps.filter(s => s.required);
  const istege  = O.steps.filter(s => !s.required);
  const acik    = zorunlu.every(s => s.done);      /* araç çalışıyor mu */
  /* ★ TEK birincil eylem: sıradaki ilk yapılmamış adım. Yedi düğme arasından
     hangisine basılacağını kullanıcıya seçtirmek, "nasıl yapacağımı
     anlayamıyorum" hissinin ana kaynağıydı. */
  const sonraki = O.steps.find(s => !s.done);
  /* Motor gerçekten çıktı üretiyor mu — ayar dolu olması yetmiyor. */
  const calisiyorMu = () => (M().schedules || []).length > 0
    || (M().candidates || []).length > 0;

  /* ⚠️ Sıradaki adımın düğmesi satırda TEKRARLANMIYOR: yukarıdaki büyük
     düğme zaten o. Aynı eylemi iki kez sunmak, "hangisine basacağım"
     sorusunu geri getiriyordu. */
  const stepHTML = (s, kilitli) => `
    <div class="step ${s.done ? "done" : ""} ${kilitli ? "kilit" : ""} ${
      s === sonraki ? "simdi" : ""}">
      <span class="no">${s.done ? "✓" : (kilitli ? "🔒" : "→")}</span>
      <span class="body"><b>${esc(s.label)}</b>
        <span>${s.detail}</span>
        <span class="why">${s.why}</span></span>
      ${s.done
        ? `<span class="chip" style="color:var(--ok)">tamam</span>`
        : (LIVE && s !== sonraki
            ? `<button class="ghost" data-act="${s.action}"
                 ${kilitli ? "disabled title='Önce bölüm seçiniz'" : ""}
                 >${esc(s.cta)}</button>`
            : (s === sonraki
               ? `<span class="chip" style="color:var(--seal)">şimdi ↑</span>` : ""))}
      <span class="sure">${esc(s.sure)}</span>
    </div>`;

  box.innerHTML = `
    <div class="sechead"><div class="eyebrow">Başlangıç</div><div class="rule"></div></div>
    <h2>${!acik ? "Hoş geldiniz"
      : (calisiyorMu() ? "Program oluşturuldu"
                       : "Program oluşturulamadı")}</h2>
    <p class="lead">${acik
      ? (calisiyorMu()
        ? `Haftalık program oluşturulmuştur. Aşağıdaki adımlar <b>isteğe
           bağlıdır</b>; tamamlandığında öneriler durumunuza göre yeniden oluşturulur.`
        /* ★★ İnceleme B1: bu cümle ızgara BOŞ ve "öneri üretilemedi" yazarken
           de duruyordu. Başlık motorun ÇIKTISINA bakmalı, ayarın varlığına
           değil. */
        : `<b>Öneri üretilemedi.</b> ${esc(DATA.emptyReason
            || "Aday ders bulunamadı. Başarılan dersleri ve yarıyıl bilgisini giriniz.")}`)
      : `Bu araç, İTÜ'de bu dönem açılan derslerden <b>çakışmasız bir haftalık
         program</b> oluşturur; önşart, kontenjan ve kredi koşullarını denetler.
         Başlamak için <b>yalnızca bölüm seçimi gereklidir</b>. Çift anadal veya
         yandal programına kayıtlı olmayan öğrenciler de aracı kullanabilir.`}</p>

    ${sonraki && LIVE ? `
      <div class="heroCta">
        <button class="ghost primary big" data-act="${sonraki.action}"
          >${esc(sonraki.cta)}</button>
        <span class="meta">${esc(sonraki.sure)}${
          sonraki.required ? "" : " · isteğe bağlı"}</span>
        ${acik ? `<a href="#schedSection" class="heroSkip">Programa git ↓</a>
          <button class="ghost heroDismiss" data-kapat="1"
            >Bu adımları atla</button>` : ""}
      </div>` : ""}

    <div class="steps">${zorunlu.map(s => stepHTML(s, false)).join("")}</div>
    ${istege.length ? `
      <div class="stepsplit">Öneriyi iyileştirmek için ${
        acik ? "" : "(bölüm seçiminden sonra)"}</div>
      <div class="steps">${istege.map(s => stepHTML(s, !acik)).join("")}</div>` : ""}

    <div class="herofoot">
      Seçilebilecek <b class="mono">${O.planCount}</b> bölüm ve
      <b class="mono">${O.lessonCount}</b> açık şube bulunmaktadır.
      ${LIVE ? "" : `Bu kopya <b>salt okunurdur</b>; düzenleme için uygulamayı
        <span class="mono">make app</span> ile başlatınız.`}
      <div style="margin-top:6px">${siteMi()
        ? "Girilen bilgiler hiçbir sunucuya gönderilmez; veriler tarayıcıda saklanır."
        : "Girilen bilgiler bu bilgisayarda saklanır (<span class=\"mono\">data/</span>)."}
        Ders ve şube verileri ${disLink("ituHelper", "İTÜ Helper")} açık veri projesinden,
        ders planları ${disLink("obsPlan", "İTÜ OBS")}'den alınmaktadır.</div>
      ${/* ★ Faz 54: YENİ CİHAZDA yedekten devam — Ayar görünümü kurulum
            bitmeden gizli, yedeği yüklemenin tek yolu burası. */ ""}
      ${siteMi() && window.__ITUCAP_YEDEK__ ? `<div class="heroyedek">Başka bir
        tarayıcıda çalışılmışsa:
        <button class="ghost mini" id="heroYedek">yedekten devam et…</button>
        <div class="veriyedek" id="heroYedekDurum" role="status" aria-live="polite"></div>
      </div>` : ""}
    </div>`;
  const hy = box.querySelector("#heroYedek");
  if(hy) hy.addEventListener("click", () => yedekDosyaSec(box.querySelector("#heroYedekDurum")));
  box.querySelectorAll("[data-act]").forEach(b =>
    b.addEventListener("click", () => (ACT[b.dataset.act] || (() => {}))()));
  const kapat = box.querySelector("[data-kapat]");
  if(kapat) kapat.addEventListener("click", () => {
    localStorage_set("heroKapali", "1");
    box.hidden = true;
    renderSonraki();
  });
}

/* ---------- yeni dönem (Faz 140) ----------
   ★★ Dönem değişince iki şey sessizce eskiyordu: geçen dönemin dersleri
   (notu girilmeyen ders yeniden öneriliyor, "devam ediyor" işaretli ders
   hiç sayılmıyor) ve bulunulan dönem (bir kez beyan ediliyor, kendiliğinden
   ilerlemiyor). Kart ikisini de TEK yerde soruyor; hiçbir şeyi kendiliğinden
   değiştirmiyor. Kaynak, kullanıcının geçen dönem KAYDETTİĞİ program ve
   dönem beyanının yapıldığı dönem — sunucu `yeni_donem_ozeti`. */
/* ---------- ★ Faz 164 — notlar gelince ----------
   Dönem sonunda notlar girilince sayfa sessizce yeniden kuruluyordu: hangi
   ders geçildi, hangisinde kalındı, GNO ve kredi sınırı nasıl değişti,
   mezuniyet kaydı mı — öğrenci bunları ayrı panellerde kendisi arıyordu.
   Fark sunucudan (`not_sonrasi.fark`), mezuniyet değişimi eski ve yeni yol
   haritasından. Kapatılınca bir sonraki not girişine kadar görünmez. */
let NOT_FARKI = null;

function bitisOzeti(r){
  if(!r || r.error || r.noTranscript) return null;
  const out = {};
  (r.programs || []).forEach(p => { out[p.role] = {label: p.label,
    finish: p.finish ? p.finish.label : null, index: p.finish ? p.finish.index : null}; });
  return out;
}

function renderNotSonrasi(){
  const el = $("#notSonrasi");
  if(!el) return;
  const f = NOT_FARKI;
  if(!f || !LIVE){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const ders = x => `<span class="nsders"><b class="mono">${esc(x.course)}</b>${x.grade
    ? ` <span class="mono">${esc(x.grade)}</span>` : ""}</span>`;
  const oklu = x => `<span class="nsders"><b class="mono">${esc(x.course)}</b>
    <span class="mono">${esc(x.old || "—")}</span> → <span class="mono">${esc(x.grade || "—")}</span></span>`;
  const sayi = (v, b) => v === null || v === undefined ? "—" : Number(v).toFixed(b);
  const satirlar = [];
  if(f.passed.length) satirlar.push(`<li><span class="nsetiket">Yeni geçilen (${f.passed.length})</span>
    ${f.passed.map(ders).join(" · ")}</li>`);
  if(f.failed.length) satirlar.push(`<li><span class="nsetiket">Kalınan (${f.failed.length})</span>
    ${f.failed.map(ders).join(" · ")}<br><span>Kalınan dersler önerilere yeniden eklendi.</span></li>`);
  if(f.changed.length) satirlar.push(`<li><span class="nsetiket">Notu değişen</span>
    ${f.changed.map(oklu).join(" · ")}</li>`);
  if(f.removed.length) satirlar.push(`<li><span class="nsetiket">Transkriptten çıkan</span>
    ${f.removed.map(x => `<b class="mono">${esc(x.course)}</b>`).join(" · ")}</li>`);
  if(f.gpa) satirlar.push(`<li><span class="nsetiket">GNO (tahmini)</span>
    <span class="mono">${sayi(f.gpa.old, 2)}</span> → <b class="mono">${sayi(f.gpa.new, 2)}</b></li>`);
  if(f.credits) satirlar.push(`<li><span class="nsetiket">Tamamlanan kredi</span>
    <span class="mono">${sayi(f.credits.old, 1)}</span> → <b class="mono">${sayi(f.credits.new, 1)}</b></li>`);
  if(f.maxLoad) satirlar.push(`<li><span class="nsetiket">Dönem kredi sınırı</span>
    <span class="mono">${sayi(f.maxLoad.old, 0)}</span> → <b class="mono">${sayi(f.maxLoad.new, 0)}</b></li>`);
  if(f.gozetim && f.gozetim.new !== null && f.gozetim.old !== null) satirlar.push(`<li><span class="nsetiket">${
    f.gozetim.new ? "Gözetim listesine girildi" : "Gözetim listesinden çıkıldı"}</span></li>`);
  const yeni = bitisOzeti(DATA.roadmap), eski = f.eskiBitis;
  if(yeni && eski) Object.keys(yeni).forEach(rol => {
    const a = eski[rol], b = yeni[rol];
    if(!a || !b || !b.finish) return;
    satirlar.push(`<li><span class="nsetiket">Tahmini bitiş (${esc(b.label)})</span> ${a.finish && a.index !== b.index
      ? `<span>${esc(a.finish)}</span> → <b>${esc(b.finish)}</b>`
      : `<span>${esc(b.finish)}</span> <span class="meta">değişmedi</span>`}</li>`);
  });
  if(f.stillTaking.length) satirlar.push(`<li><span class="nsetiket">Sonucu girilmeyen (${f.stillTaking.length})</span>
    ${f.stillTaking.map(k => `<b class="mono">${esc(k)}</b>`).join(" · ")}</li>`);
  const d = DATA.yeniDonem && DATA.yeniDonem.donem;
  el.innerHTML = `<h2 class="nsbaslik" id="nsBaslik">Notlar işlendi</h2>
    <ul class="nsliste">${satirlar.join("")}</ul>
    <div class="nseylem">
      ${d ? `<button class="ghost primary" id="nsDonem">${d.oneri}. döneme geç</button>` : ""}
      ${acikGorunumler().some(([x]) => x === "roadmapSection") ? `<button class="ghost" id="nsHarita">Yol haritasını aç</button>` : ""}
      <button class="ghost" id="nsKapat">Kapat</button>
    </div>`;
  const db = el.querySelector("#nsDonem");
  if(db) db.addEventListener("click", async () => {
    const geri = dugmeMesgul(db, "Kaydediliyor…");
    await bekleBoyansin();
    try{
      applyState(await api("/api/donem", {donem: d.oneri}), {varsayilanKip: true});
      say2(`bulunulan dönem ${d.oneri} olarak kaydedildi`);
    }catch(err){ geri(); hataBildir(db, err); }
  });
  const hb = el.querySelector("#nsHarita");
  if(hb) hb.addEventListener("click", () => gorunumAc("roadmapSection", true));
  el.querySelector("#nsKapat").addEventListener("click", () => {
    NOT_FARKI = null; renderNotSonrasi();
  });
}

function renderYeniDonem(){
  const el = $("#yeniDonem");
  if(!el) return;
  const yd = DATA.yeniDonem;
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  if(!yd || !LIVE || heroDuruyor){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const notlar = (SETUP.grades || []).filter(g => g !== "FD");
  const eksik = yd.eksik || [];
  const onceki = yd.onceki;
  const d = yd.donem;
  /* ★★ FAZ 181 — "DÖNEM BİTTİ" AKIŞI. Parçaların hepsi vardı (bu kart, PDF
     transkript, "Notlar işlendi", dönem ilerletme, yol haritası, kayıt günü)
     ama ayrı ayrı duruyordu; kart neyin bittiğini ve sırada ne olduğunu
     söylemiyordu. Artık üç adımlı bir yol: 1) geçen dönemin notları,
     2) bulunulan dönem, 3) yeni dönemin programı. Notlar henüz açıklanmadıysa
     (takvimdeki final bitişinden önce ya da hemen sonra) bu söyleniyor. */
  const adimlar = [
    {ad: `${onceki ? esc(onceki.label) : "Geçen dönemin"} notları`, tamam: !eksik.length},
    {ad: "Bulunulan dönem", tamam: !d},
    {ad: `${esc(yd.termLabel)} programı`, tamam: false},
  ];
  const siradaki = adimlar.findIndex(a => !a.tamam);
  const tk = onceki && AKADEMIK_TAKVIM[onceki.term];
  const finalSonu = tk && tk.final && tk.final[1];
  const notBekleniyor = eksik.length && finalSonu && gunKodu(SIMDI().tarih) <= finalSonu;
  el.innerHTML = `
    <h2 class="ydbaslik" id="ydBaslik">Yeni dönem: ${esc(yd.termLabel)}</h2>
    <ol class="ydadimlar" aria-label="Yeni döneme geçiş adımları">${adimlar.map((a, i) => `
      <li class="${a.tamam ? "tamam" : i === siradaki ? "simdi" : ""}"${i === siradaki ? ' aria-current="step"' : ""}>
        <span class="ydno" aria-hidden="true">${a.tamam ? "✓" : i + 1}</span>
        <span>${a.ad}${a.tamam ? '<span class="sr-only"> (tamamlandı)</span>' : ""}</span></li>`).join("")}</ol>
    ${notBekleniyor ? `<p class="ydmetin ydbekle">Finallerin son günü ${esc(gunYazi(finalSonu))};
      notlar açıklanınca transkriptinizi yükleyiniz (PDF ya da metin). Notlar
      girilene kadar bu dersler &#8220;alınmamış&#8221; sayılır.</p>` : ""}
    ${eksik.length && onceki ? `<div class="ydblok">
      <p class="ydmetin">${esc(onceki.label)} için kaydedilen programdaki
        <b>${eksik.length}</b> dersin sonucu girilmemiştir. Sonucu girilmeyen ders
        alınmamış sayılır ve yeniden önerilir${eksik.some(e => e.inProgress)
          ? "; &#8220;devam ediyor&#8221; işaretli ders ise hiç önerilmez ve sayılmaz" : ""}.</p>
      <div class="ydliste">${eksik.map(e => `
        <label class="ydsatir"><span class="ydders"><b class="mono">${esc(e.course)}</b>${
          e.title ? ` <span class="ydad">${esc(e.title)}</span>` : ""}</span>
          <select data-yd="${esc(e.course)}" aria-label="${esc(e.course)} notu">
            <option value="">sonuç seçiniz</option>
            ${notlar.map(g => `<option>${esc(g)}</option>`).join("")}
          </select></label>`).join("")}</div>
      <div class="ydeylem">
        <button class="ghost primary" id="ydNotKaydet">Notları kaydet</button>
        <button class="ghost" id="ydTranskript">Transkripti yükle (PDF ya da metin)</button>
      </div></div>` : ""}
    ${d ? `<div class="ydblok ydsatirdonem">
      <p class="ydmetin">${esc(d.beyanDonemiAdi)} döneminde <b>${d.simdi}. dönem</b>
        olarak kaydedilmiştir. ${esc(yd.termLabel)} için bu değer
        <b>${d.oneri}. dönem</b> olmalıdır; &#8220;dönemlik + alttan&#8221; önerileri
        ve ÇAP yarıyıl tabanı buna bağlıdır.</p>
      <div class="ydeylem"><button class="ghost${eksik.length ? "" : " primary"}" id="ydDonem"
        >${d.oneri}. döneme geç</button></div></div>` : ""}
    <div class="ydblok ydsonra">
      <p class="ydmetin">${siradaki === 2 ? "Notlar ve dönem tamam. " : "Sonra: "}${esc(yd.termLabel)}
        için programı kurunuz; kayıt tarihleri Kayıt günü bölümündedir.</p>
      <div class="ydeylem">
        <button class="ghost" id="ydProgram">Programı aç</button>
        ${acikGorunumler().some(([x]) => x === "roadmapSection") ? `<button class="ghost" id="ydHarita">Yol haritası</button>` : ""}
      </div></div>
    <div class="ydalt"><button class="ghost mini" id="ydKapat"
      title="Bu kart ${esc(yd.termLabel)} için bir daha gösterilmez."
      >Bu dönem için gösterme</button></div>`;
  const secimler = [...el.querySelectorAll("select[data-yd]")];
  const kaydet = el.querySelector("#ydNotKaydet");
  /* Kurulum penceresi açık değil: `save` (pencereyi kapatan) yerine
     doğrudan uç + meşgul halkası; hata düğmede ve canlı bölgede. */
  const gonder = async (btn, yol, govde, mesaj) => {
    const geri = dugmeMesgul(btn, "Kaydediliyor…");
    await bekleBoyansin();
    try{
      applyState(await api(yol, govde), {varsayilanKip: true});
      if(mesaj) say2(mesaj);
    }catch(err){ geri(); hataBildir(btn, err); }
  };
  if(kaydet) kaydet.addEventListener("click", () => {
    const items = secimler.filter(x => x.value)
      .map(x => ({course: x.dataset.yd, grade: x.value}));
    /* Düğme hep etkin: soluk birincil düğme metin gibi okunuyordu. */
    if(!items.length){ say2("önce en az bir dersin sonucunu seçiniz"); secimler[0].focus(); return; }
    gonder(kaydet, "/api/transcript", {items, replace: false},
           `${items.length} dersin sonucu kaydedildi`);
  });
  const tr = el.querySelector("#ydTranskript");
  if(tr) tr.addEventListener("click", () => {
    courseDialogSetup();
    /* Faz 181 — doğrudan transkript alanına: PDF düğmesi görünür ve odakta. */
    const pdf = $("#trPdfBtn");
    if(pdf) pdf.focus();               // odak düğmeyi kendisi görünür kılar (Faz 48)
  });
  const yp = el.querySelector("#ydProgram");
  if(yp) yp.addEventListener("click", () => gorunumAc("schedSection", true));
  const yh = el.querySelector("#ydHarita");
  if(yh) yh.addEventListener("click", () => gorunumAc("roadmapSection", true));
  const db = el.querySelector("#ydDonem");
  if(db) db.addEventListener("click", () => gonder(db, "/api/donem", {donem: d.oneri},
    `bulunulan dönem ${d.oneri} olarak kaydedildi`));
  const kp = el.querySelector("#ydKapat");
  kp.addEventListener("click", () => gonder(kp, "/api/yenidonem/kapat", {}, ""));
}

/* ---------- kurulumdan sonra: şimdi ne yapabilirsin (Faz 26) ----------
   ★ Kurulum bitince ekranda dokuz bölüm birden açılıyordu ve hiçbiri
   "şimdi şunu yap" demiyordu. Bir kerelik, kapatılabilir bir şerit:
   üç somut eylem, hepsi tıklanabilir. */
/* ★★ FAZ 194 — "YENİLİKLER" (liste 09.12.2026, madde 6).
   Bir haftada ~40 özellik eklendi; geri dönen öğrenci yeni araçları ancak
   rastlarsa buluyordu. Son ziyaretten bu yana eklenenler kısa bir şeritte,
   tamamı bir pencerede; her satırın yanında aracı açan düğme.
   · Kayıt: `itucap.yenilikGoruldu` = görülen en yeni girişin tarihi.
   · Yeni kullanıcıya gösterilmiyor (kurulum kartıyla yarışmasın): ilk
     açılışta en yeni tarih "görüldü" sayılıyor.
   · Anahtarı olmayan eski kullanıcıya yalnız son 30 günün girişleri.
   ⚠️ YENİ ÖZELLİK EKLEYEN, LİSTENİN BAŞINA BİR GİRİŞ EKLESİN (en yeni üstte).
   `ac`: bir görünüm kimliği ya da bu dosyadaki bir pencere işlevinin adı. */
const YENILIKLER = [
  {tarih: "2026-12-09", faz: 186, baslik: "Kayıt haftasında güncel kontenjan",
   metin: "Programınızdaki şubelerin kontenjanı birkaç dakikada bir güncellenen kaynaktan yenilenebilir.",
   ac: "schedSection"},
  {tarih: "2026-12-09", faz: 181, baslik: "Dönem bitti: adım adım yeni döneme geçiş",
   metin: "Notlar açıklanınca transkripti yükleme, dönemi ilerletme ve yeni programı kurma tek kartta sırayla.",
   ac: "schedSection"},
  {tarih: "2026-12-09", faz: 182, baslik: "Sade görünüm",
   metin: "Yan menü yalnız sık kullanılan bölümleri gösterir; dönem dışında devam takibi gibi araçlar gizlenir. Menünün sonundaki düğme hepsini geri getirir.",
   ac: ""},
  {tarih: "2026-12-06", faz: 178, baslik: "Haftalık çalışma ve ders dosyaları",
   metin: "Her ders için hafta hafta konu, not, görsel ve PDF saklayabilirsiniz.",
   ac: "calismaSection"},
  {tarih: "2026-12-06", faz: 177, baslik: "Şifreli QR ile başka cihaza aktarma",
   metin: "Planınızı ve notlarınızı parolayla şifreleyip telefonunuza taşıyabilirsiniz.",
   ac: "sifreliAktarimDialog"},
  {tarih: "2026-12-04", faz: 175, baslik: "Dersten çekilme (W) simülatörü",
   metin: "Bir dersi bırakmanın kredi yüküne, ÇAP tabanına ve önşart zincirine etkisi.",
   ac: "cekilmeDialog"},
  {tarih: "2026-12-04", faz: 171, baslik: "Vize ve teslim takvimi",
   metin: "Vize, ödev, proje ve sınav tarihlerinizi girip takviminize aktarabilirsiniz.",
   ac: "takvimSection"},
  {tarih: "2026-12-03", faz: 170, baslik: "Devam takibi",
   metin: "Derse girip girmediğinizi işaretleyin; kalan devamsızlık hakkınızı araç hesaplar.",
   ac: "devamSection"},
];
const YENILIK_PENCERE_GUN = 30;
function yenilikGorulen(){
  let v = localStorage_get("yenilikGoruldu");
  if(!v && DATA && DATA.onboarding){
    v = YENILIKLER.length ? YENILIKLER[0].tarih : "";
    if(v) localStorage_set("yenilikGoruldu", v);
  }
  if(!v){
    const t = SIMDI().tarih;
    t.setDate(t.getDate() - YENILIK_PENCERE_GUN);
    v = t.toISOString().slice(0, 10);
  }
  return v;
}
function yeniGirisler(){
  const gorulen = yenilikGorulen();
  return YENILIKLER.filter(g => g.tarih > gorulen);
}
function yenilikAc(g){
  const d = $("#detail"); if(d && d.open) d.close();
  if(!g.ac) return;
  const fn = window[g.ac];
  if(typeof fn === "function"){ fn(); return; }
  if(acikGorunumler().some(([x]) => x === g.ac)) gorunumAc(g.ac, true);
  else say2("Bu bölüm şu an kullanılamıyor (ör. henüz programınız yok).");
}
function yenilikleriGorulduYap(){
  if(YENILIKLER.length) localStorage_set("yenilikGoruldu", YENILIKLER[0].tarih);
  renderYenilikler();
}
function renderYenilikler(){
  const el = $("#yenilikler");
  if(!el) return;
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  const yeni = yeniGirisler();
  if(heroDuruyor || !yeni.length || DATA.yeniDonem){ el.hidden = true; return; }
  el.hidden = false;
  /* Tek satır: araç sayfasını aşağı itmesin (Faz 137 "plan yukarıda"). */
  el.innerHTML = `<b id="ynBaslik">${esc(`Yenilikler (${yeni.length})`)}</b>
    <span class="ynilk">${esc(yeni[0].baslik)}${yeni.length > 1 ? ` · <span>${esc(`ve ${yeni.length - 1} yenilik daha`)}</span>` : ""}</span>
    <span class="ynbtn">
      <button type="button" class="ghost mini" data-yn="hepsi">Göz at</button>
      <button type="button" class="ghost mini kapat" data-yn="tamam">Tamam, gördüm</button>
    </span>`;
  el.querySelector('[data-yn="hepsi"]').addEventListener("click", yeniliklerDialog);
  el.querySelector('[data-yn="tamam"]').addEventListener("click", yenilikleriGorulduYap);
}
function yeniliklerDialog(){
  const gorulen = yenilikGorulen();
  openDialog(`
    <div class="eyebrow">Araçtaki değişiklikler</div>
    <h2>Yenilikler</h2>
    <ul class="ynpencere">${YENILIKLER.map((g, i) => `<li${g.tarih > gorulen ? ' class="yeni"' : ""}>
      <div><b>${esc(g.baslik)}</b>${g.tarih > gorulen ? ` <span class="chip">yeni</span>` : ""}
        <div class="meta">${esc(g.metin)}</div>
        <div class="meta mono">${esc(g.tarih.split("-").reverse().join("."))}</div></div>
      ${g.ac ? `<button type="button" class="ghost mini" data-yn-ac="${i}">Aç</button>` : ""}</li>`).join("")}</ul>`);
  $("#detailBody").querySelectorAll("[data-yn-ac]").forEach(b =>
    b.addEventListener("click", () => yenilikAc(YENILIKLER[Number(b.dataset.ynAc)])));
  /* Pencereyi açan "gördüm" demiş sayılır. */
  if(YENILIKLER.length) localStorage_set("yenilikGoruldu", YENILIKLER[0].tarih);
  renderYenilikler();
}

function renderSonraki(){
  const el = $("#sonraki");
  if(!el) return;
  /* Kurulum sürerken gösterme: karşılama kartıyla yarışır. Karşılama
     kapatılmışsa (kullanıcı "şimdilik böyle kalsın" dedi) rapor görünür
     durumda demektir — o zaman gösterilebilir. */
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  /* Faz 140 — yeni dönem kartı varken "program hazır" demek yanlış olur. */
  if(heroDuruyor || !LIVE || localStorage_get("sonrakiKapali") || DATA.yeniDonem){
    el.hidden = true; return;
  }
  el.hidden = false;
  /* ★ E — TERCİHLER KEŞFEDİLMİYORDU. Motor Faz 27'den beri "erken
     başlamak istemem", "Cuma boş olsun", "kampüs değiştirmeyeyim" gibi
     yumuşak tercihleri sıralamaya katıyor; ama ilk giren kişi böyle bir
     kutu olduğunu bilmiyordu — yalnız kurulum çubuğunda küçük bir düğme
     olarak duruyordu. Yeri BURASI: kurulum değil, ince ayar.

     ⚠️ Zaten tercih girmiş kişiye "tercihlerini söyle" demiyoruz. */
  const tercihGoster = !tercihSayisi();
  el.innerHTML = `
    <b>Program hazırdır. Sonraki adımlar:</b>
    <div class="sonrakiliste">
      <button class="ghost" data-go="schedSection">Haftalık program</button>
      <button class="ghost" data-go="candSection">Ders ekle / değiştir</button>
      ${tercihGoster ? `<button class="ghost" data-go="tercih"
        title="Başlangıç saati, boş gün gibi tercihler.
Hiçbir dersi elemez; yalnızca sıralamayı değiştirir."
        >Program tercihleri</button>` : ""}
      <button class="ghost" data-go="crn">Kayıt günü listesi</button>
      <button class="ghost kapat" data-kapat="1">Kapat</button>
    </div>`;
  el.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => {
    if(b.dataset.go === "crn"){ crnDialog(); return; }
    if(b.dataset.go === "tercih"){ tercihDialog(); return; }
    /* ★★ FAZ 48 — `scrollIntoView` BURADA DA ÖLÜYDÜ (taramada bulundu).
       Faz 46'da görünüm kipine geçtik; kapalı bir bölüme kaydırmak hiçbir
       şey yapmıyor. "Haftalık programa bak" ve "Ders ekle / değiştir"
       düğmeleri tıklanıyor, hiçbir şey olmuyordu. Aynı sınıftan üçüncü
       hata — `test_faz48` artık sınıfın tamamını tutuyor. */
    gorunumAc(b.dataset.go, true);
  }));
  el.querySelector("[data-kapat]").addEventListener("click", () => {
    localStorage_set("sonrakiKapali", "1");
    el.hidden = true;
  });
}

/* ⚠️ `localStorage` bazı bağlamlarda (gizli sekme, site verisi engelli)
   ERİŞİLDİĞİNDE bile hata fırlatıyor. Kapatma tercihi kaybolabilir ama
   sayfa çalışmayı sürdürmeli. */
let _kvKuyruk = {};
let _kvZaman = null;
let _kvSessiz = false;
function _kvGonder(items){
  if(!LIVE || !items || !Object.keys(items).length) return;
  api("/api/kv", {items}).catch(() => {});
}
function _kvSirala(k, v){
  if(_kvSessiz || !LIVE || !YEDEK_YEREL_ANAHTARLAR.includes(k)) return;
  _kvKuyruk[k] = typeof v === "string" ? v : null;
  clearTimeout(_kvZaman);
  _kvZaman = setTimeout(() => {
    const g = _kvKuyruk;
    _kvKuyruk = {};
    _kvGonder(g);
  }, 150);
}
function localStorage_get(k){
  try{ return localStorage.getItem("itucap." + k); }catch(e){ return null; }
}
function localStorage_set(k, v){
  try{ localStorage.setItem("itucap." + k, v); }catch(e){ /* önemli değil */ }
  _kvSirala(k, String(v));
}
function istemciKvEsle(){
  if(!LIVE || !DATA.clientKv || typeof DATA.clientKv !== "object") return;
  const sunucu = DATA.clientKv;
  const eksik = {};
  let degistiTema = false, degistiDil = false, degistiDevam = false, degistiYogun = false, degistiRenk = false, degistiStaj = false, degistiCalisma = false;
  _kvSessiz = true;
  try{
    for(const k of YEDEK_YEREL_ANAHTARLAR){
      const yerel = localStorage_get(k);
      if(yerel === null && typeof sunucu[k] === "string"){
        try{ localStorage.setItem("itucap." + k, sunucu[k]); }catch(e){}
        if(k === "tema") degistiTema = true;
        else if(k === "dil") degistiDil = true;
        else if(k === "devam") degistiDevam = true;
        else if(k === "izgaraYogunluk") degistiYogun = true;
        else if(k === "dersRenk") degistiRenk = true;
        else if(k === "stajKayit") degistiStaj = true;
        else if(k === "haftalikCalisma") degistiCalisma = true;
      }else if(yerel !== null && !(k in sunucu)){
        eksik[k] = yerel;
      }
    }
  }finally{
    _kvSessiz = false;
  }
  if(degistiStaj){
    STAJ_KAYIT = null;
    if(typeof renderCredits === "function") renderCredits();
  }
  if(degistiCalisma){
    if(typeof CALISMA_META !== "undefined") CALISMA_META = null;
    if(typeof renderCalisma === "function") renderCalisma();
    if(typeof renderSaved === "function") renderSaved();
  }
  if(degistiTema){
    const t = localStorage_get("tema");
    if(t === "dark" || t === "light"){
      document.documentElement.setAttribute("data-theme", t);
      temaRenginiUygula();
    }
  }
  if(degistiDevam){
    try{
      const o = JSON.parse(localStorage_get("devam") || "{}");
      DEVAM_KAYIT = o && typeof o === "object" ? o : {};
    }catch(e){}
  }
  if(degistiYogun){
    GRID_YOGUNLUK = localStorage_get("izgaraYogunluk") === "siki" ? "siki" : "rahat";
  }
  if(degistiRenk && typeof renkAyariUygula === "function"){
    RENK = renkAyariUygula();
  }
  if(degistiDil && typeof dilUygula === "function"){
    const yeniDil = localStorage_get("dil") === "en" ? "en" : "tr";
    if(yeniDil !== DIL){
      DIL = yeniDil;
      dilUygula();
    }
  }
  if(Object.keys(eksik).length) _kvGonder(eksik);
}

/* ---------- bölüm çubuğu ----------
   Gizli bölüm çubukta da yok: veri gelince (transkript yüklenince, denklik
   önerisi çıkınca) bölüm açılıyor ve bağlantısı kendiliğinden beliriyor. */
/* ★ C5 — sekme adları öğrencinin sözlüğünde olmalı. "EŞİKLER · DENKLİK ·
   DEĞİŞİM · ADAYLAR" araç geliştiricisinin dili; öğrenci ne olduklarını
   bilmiyor. */
/* ★★ FAZ 46 — GÖRÜNÜMLER (eski "bölüm çapaları").
   `grup`: rayda hangi başlığın altında. `kisa`: telefon sekmesinde yazan ad
   (uzun ad 390px'te üç sekmeyi ekrandan taşırıyordu). `alt: true` =
   telefonda "Daha" altında; başparmak menzilindeki dört yer, dönemde en çok
   dönülen dört işe ayrıldı.
   ⚠️ SIRA ÖNEMLİ: ilk uygun görünüm açılış görünümüdür. Haftalık program
   başta duruyor çünkü aracın ÜRETTİĞİ şey o. */
const SECTIONS = [
  ["schedSection", "Haftalık program", "PLANLA", "Program", false],
  ["candSection", "Alınabilecek dersler", "PLANLA", "Dersler", false],
  ["blockSection", "Alınamayan dersler", "PLANLA", "Engeller", false],
  ["savedSection", "Kaydedilen program", "PLANLA", "Kayıtlı", true],
  /* Faz 170 — devam takibi; dönem boyunca her hafta dönülen yer. */
  ["devamSection", "Devam takibi", "PLANLA", "Yoklama", true],
  /* Faz 178 — kaydedilen dersler için hafta bazlı görsel, dosya ve çalışma notları. */
  ["calismaSection", "Haftalık çalışma", "PLANLA", "Çalışma", true],
  /* Faz 171 — vize, ödev, proje, lab ve sınav takvimi (GG/AA/YYYY). */
  ["takvimSection", "Vize ve teslim takvimi", "PLANLA", "Takvim", true],
  ["panels", "İlerleme durumu", "DURUM", "İlerleme", false],
  /* Faz 57 — mezuniyet yol haritası. Telefonda "Daha" altında: dönemde
     birkaç kez bakılan bir şey, kayıt haftasının dört işinden biri değil. */
  ["roadmapSection", "Yol haritası", "DURUM", "Harita", true],
  ["creditSection", "Kredi ve not eşikleri", "DURUM", "Kredi", true],
  ["suggestSection", "Sayılabilecek dersler", "DURUM", "Sayılan", true],
  ["denklikSection", "Denk dersler", "DURUM", "Denklik", true],
  ["changeSection", "Son değişiklikler", "DURUM", "Değişen", true],
  ["basvuruSection", "Başvuru", "DURUM", "Başvuru", true],
  ["tierSection", "Kademeler", "DURUM", "Kademe", true],
  /* ★ Kurulum çubuğu da bir görünüm (Faz 46): her ziyarette bakılan bir
     şey değil, ama kaybolmamalı — bölüm/dönem/not düzeltmenin tek yeri. */
  ["setupbar", "Bölüm, yarıyıl, notlar", "AYAR", "Ayar", true],
  /* Faz 96 — kullanım kılavuzu; her zaman açık, telefonda "Daha" altında. */
  ["yardimSection", "Kullanım kılavuzu", "YARDIM", "Kılavuz", true],
];

/* Kılavuzdaki "git" düğmeleri ilgili görünümü açıyor. ⚠️ Görünüm o an
   kapalıysa (ör. henüz kaydedilmiş program yok) `gorunumAc` sessizce ilk
   görünüme düşerdi — "Kaydedilen program"a basan haftalık programa
   gidiyordu. Onun yerine kılavuzda kalıp nedenini söylüyoruz. */
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("#yardimSection [data-git]");
  if(!b) return;
  const eski = b.nextElementSibling;
  if(eski && eski.classList.contains("yardimnot")) eski.remove();
  if(acikGorunumler().some(([x]) => x === b.dataset.git)){
    gorunumAc(b.dataset.git, true);
    return;
  }
  b.insertAdjacentHTML("afterend", `<span class="yardimnot" role="status">Bu bölüm şu an
    gösterilecek veri olmadığı için kapalı (ör. henüz kaydedilmiş program ya da
    değişiklik yok).</span>`);
});
document.addEventListener("click", ev => {
  if(ev.target.closest && ev.target.closest("#kilavuzBtn")) gorunumAc("yardimSection", true);
});
/* Kılavuzdaki eylem düğmeleri (ör. "Plandan işaretle") kurulumdaki pencereyi
   AYNI işlevle açıyor — ikinci bir yol yazılmıyor. */
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("#yardimSection [data-ac]");
  if(b && b.dataset.ac === "plan") checklistDialog();
});

/* Görünümü olan bölümler: DOM'da var ve veri yokluğundan gizli DEĞİL.
   ⚠️ `offsetParent` KULLANILMIYOR: artık etkin olmayan görünüm de
   `display:none` ve o kontrol her bölümü "kapalı" sayardı — ray kendi
   kendini boşaltırdı. */
function acikGorunumler(){
  return SECTIONS.filter(([id]) => {
    const el = document.getElementById(id);
    return el && !el.hidden;
  });
}

let GORUNUM = "";

/** Tek görünüm açık kalsın. Bilinmeyen/kapalı id verilirse ilk uyguna düşer. */
function gorunumAc(id, odakla){
  const acik = acikGorunumler();
  if(!acik.length){ GORUNUM = ""; return ""; }
  if(!acik.some(([x]) => x === id)) id = acik[0][0];
  /* Faz 182 — rayda gizli bir bölüm (palet, bağlantı) açılıyorsa ray
     yeniden çiziliyor: açık bölüm rayda her zaman görünür. */
  const rayNav = $("#secnav");
  if(rayNav && rayNav.querySelector("a[data-gorunum]")
     && !rayNav.querySelector(`a[data-gorunum="${id}"]`) && GORUNUM !== id){
    GORUNUM = id;
    renderSecNav();                    // içinde gorunumAc(id) → artık rayda
    return odakla ? gorunumAc(id, true) : id;
  }
  GORUNUM = id;
  /* ★ Faz 47 — etkin görünüm KÖK ÖĞEDE de duruyor: haftalık program
     görünümü sayfayı GENİŞLETİYOR (aşağıdaki `.wrap` kuralı), metin ağırlıklı
     görünümler 1340px okuma ölçüsünde kalıyor. CSS'in JS değişkenini
     görmesinin tek yolu bu. */
  document.documentElement.dataset.gorunum = id;
  for(const [x] of SECTIONS){
    const el = document.getElementById(x);
    if(!el) continue;
    if(x === id) el.removeAttribute("data-disgorunum");
    else el.setAttribute("data-disgorunum", "");
  }
  const nav = $("#secnav");
  if(nav) nav.querySelectorAll("a[data-gorunum]").forEach(a =>
    a.setAttribute("aria-current", a.dataset.gorunum === id ? "page" : "false"));
  /* Faz 153 — bulunduğun bölüm "Daha" altındaysa alt çubukta "Daha" seçili. */
  const dahaBtn = $("#rayDaha");
  if(dahaBtn) dahaBtn.toggleAttribute("data-icinde",
    SECTIONS.some(([x, , , , alt]) => x === id && alt));
  /* ⚠️⚠️ ÖLÇÜLERİNİ ÇİZİM ANINDA ALAN ŞEYLER YENİDEN ÇİZİLMELİ.
     Testte yakalandı: kademe diyagramının bağ çizgileri `getBoundingClientRect`
     ile kuruluyor; bölüm kapalıyken hepsi 0 çıkıyor ve görünüm açılınca
     çizgisiz bir diyagram kalıyordu. Gizli bir bölümün ölçüsü yoktur —
     görünür olunca bir kez daha ölçmek zorundayız. */
  if(id === "tierSection" && typeof drawTierLinks === "function")
    requestAnimationFrame(drawTierLinks);
  if(typeof kalmaOto === "function") kalmaOto();     // Faz 75
  if(typeof yolEtkiOto === "function") yolEtkiOto(); // Faz 185
  if(odakla){
    /* ⚠️ Görünüm değişince sayfa kaydırılmıyor — KAYDIRMAMAK bu değişikliğin
       amacı. Ama ekran okuyucu ve klavye kullanıcısı için odağın nereye
       gittiği söylenmeli, yoksa "hiçbir şey olmadı" sanılır. */
    const el = document.getElementById(id);
    if(el){ el.setAttribute("tabindex", "-1"); el.focus({preventScroll: true}); }
    if(scrollY > 0) scrollTo({top: 0, behavior: "smooth"});
  }
  return id;
}

/* ★ Faz 153 — ray ve alt çubuk simgeleri. Phosphor Icons "regular"
   (phosphoricons), yalnız yol verisi; satır içi, ağ isteği yok.
   MIT License — Copyright (c) 2023 Phosphor Icons.
   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions: The above copyright
   notice and this permission notice shall be included in all copies or
   substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
   WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
   TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE
   FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
   TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
   THE USE OR OTHER DEALINGS IN THE SOFTWARE. */
const RAY_SIMGE = {
  schedSection: "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z", /* calendar-blank */
  candSection: "M224,128a8,8,0,0,1-8,8H128a8,8,0,0,1,0-16h88A8,8,0,0,1,224,128ZM128,72h88a8,8,0,0,0,0-16H128a8,8,0,0,0,0,16Zm88,112H128a8,8,0,0,0,0,16h88a8,8,0,0,0,0-16ZM82.34,42.34,56,68.69,45.66,58.34A8,8,0,0,0,34.34,69.66l16,16a8,8,0,0,0,11.32,0l32-32A8,8,0,0,0,82.34,42.34Zm0,64L56,132.69,45.66,122.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Zm0,64L56,196.69,45.66,186.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Z", /* list-checks */
  blockSection: "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.56,87.56,0,0,1-20.41,56.28L71.72,60.4A88,88,0,0,1,216,128ZM40,128A87.56,87.56,0,0,1,60.41,71.72L184.28,195.6A88,88,0,0,1,40,128Z", /* prohibit */
  savedSection: "M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Zm0,177.57-51.77-32.35a8,8,0,0,0-8.48,0L72,209.57V48H184Z", /* bookmark-simple */
  devamSection: "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Zm-38.34-85.66a8,8,0,0,1,0,11.32l-48,48a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L116,164.69l42.34-42.35A8,8,0,0,1,169.66,122.34Z", /* calendar-check */
  calismaSection: "M245,110.64A16,16,0,0,0,232,104H216V88a16,16,0,0,0-16-16H130.67L102.94,51.2a16.14,16.14,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V208h0a8,8,0,0,0,8,8H211.1a8,8,0,0,0,7.59-5.47l28.49-85.47A16.05,16.05,0,0,0,245,110.64ZM93.34,64l27.73,20.8a16.12,16.12,0,0,0,9.6,3.2H200v16H69.77a16,16,0,0,0-15.18,10.94L40,158.7V64Zm112,136H43.1l26.67-80H232Z", /* folder-open */
  takvimSection: "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208ZM140,132a12,12,0,1,1-12-12A12,12,0,0,1,140,132Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,184,132ZM96,172a12,12,0,1,1-12-12A12,12,0,0,1,96,172Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,140,172Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,184,172Z", /* calendar-dots */
  panels: "M251.76,88.94l-120-64a8,8,0,0,0-7.52,0l-120,64a8,8,0,0,0,0,14.12L32,117.87v48.42a15.91,15.91,0,0,0,4.06,10.65C49.16,191.53,78.51,216,128,216a130,130,0,0,0,48-8.76V240a8,8,0,0,0,16,0V199.51a115.63,115.63,0,0,0,27.94-22.57A15.91,15.91,0,0,0,224,166.29V117.87l27.76-14.81a8,8,0,0,0,0-14.12ZM128,200c-43.27,0-68.72-21.14-80-33.71V126.4l76.24,40.66a8,8,0,0,0,7.52,0L176,143.47v46.34C163.4,195.69,147.52,200,128,200Zm80-33.75a97.83,97.83,0,0,1-16,14.25V134.93l16-8.53ZM188,118.94l-.22-.13-56-29.87a8,8,0,0,0-7.52,14.12L171,128l-43,22.93L25,96,128,41.07,231,96Z", /* graduation-cap */
  roadmapSection: "M228.92,49.69a8,8,0,0,0-6.86-1.45L160.93,63.52,99.58,32.84a8,8,0,0,0-5.52-.6l-64,16A8,8,0,0,0,24,56V200a8,8,0,0,0,9.94,7.76l61.13-15.28,61.35,30.68A8.15,8.15,0,0,0,160,224a8,8,0,0,0,1.94-.24l64-16A8,8,0,0,0,232,200V56A8,8,0,0,0,228.92,49.69ZM104,52.94l48,24V203.06l-48-24ZM40,62.25l48-12v127.5l-48,12Zm176,131.5-48,12V78.25l48-12Z", /* map-trifold */
  creditSection: "M207.06,72.67A111.24,111.24,0,0,0,128,40h-.4C66.07,40.21,16,91,16,153.13V176a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V152A111.25,111.25,0,0,0,207.06,72.67ZM224,176H119.71l54.76-75.3a8,8,0,0,0-12.94-9.42L99.92,176H32V153.13c0-3.08.15-6.12.43-9.13H56a8,8,0,0,0,0-16H35.27c10.32-38.86,44-68.24,84.73-71.66V80a8,8,0,0,0,16,0V56.33A96.14,96.14,0,0,1,221,128H200a8,8,0,0,0,0,16h23.67c.21,2.65.33,5.31.33,8Z", /* gauge */
  suggestSection: "M230.91,172A8,8,0,0,1,228,182.91l-96,56a8,8,0,0,1-8.06,0l-96-56A8,8,0,0,1,36,169.09l92,53.65,92-53.65A8,8,0,0,1,230.91,172ZM220,121.09l-92,53.65L36,121.09A8,8,0,0,0,28,134.91l96,56a8,8,0,0,0,8.06,0l96-56A8,8,0,1,0,220,121.09ZM24,80a8,8,0,0,1,4-6.91l96-56a8,8,0,0,1,8.06,0l96,56a8,8,0,0,1,0,13.82l-96,56a8,8,0,0,1-8.06,0l-96-56A8,8,0,0,1,24,80Zm23.88,0L128,126.74,208.12,80,128,33.26Z", /* stack */
  denklikSection: "M213.66,181.66l-32,32a8,8,0,0,1-11.32-11.32L188.69,184H48a8,8,0,0,1,0-16H188.69l-18.35-18.34a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,213.66,181.66Zm-139.32-64a8,8,0,0,0,11.32-11.32L67.31,88H208a8,8,0,0,0,0-16H67.31L85.66,53.66A8,8,0,0,0,74.34,42.34l-32,32a8,8,0,0,0,0,11.32Z", /* arrows-left-right */
  changeSection: "M136,80v43.47l36.12,21.67a8,8,0,0,1-8.24,13.72l-40-24A8,8,0,0,1,120,128V80a8,8,0,0,1,16,0Zm-8-48A95.44,95.44,0,0,0,60.08,60.15C52.81,67.51,46.35,74.59,40,82V64a8,8,0,0,0-16,0v40a8,8,0,0,0,8,8H72a8,8,0,0,0,0-16H49c7.15-8.42,14.27-16.35,22.39-24.57a80,80,0,1,1,1.66,114.75,8,8,0,1,0-11,11.64A96,96,0,1,0,128,32Z", /* clock-counter-clockwise */
  basvuruSection: "M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z", /* file-text */
  tierSection: "M248,56a8,8,0,0,1-8,8H192v40a8,8,0,0,1-8,8H136v40a8,8,0,0,1-8,8H80v40a8,8,0,0,1-8,8H16a8,8,0,0,1,0-16H64V152a8,8,0,0,1,8-8h48V104a8,8,0,0,1,8-8h48V56a8,8,0,0,1,8-8h56A8,8,0,0,1,248,56Z", /* steps */
  setupbar: "M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm109.94-52.79a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A112.1,112.1,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.62a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21Zm-15,34.91-28.57,16.25a8,8,0,0,0-3,3c-.58,1-1.19,2.06-1.81,3.06a7.94,7.94,0,0,0-1.22,4.21l-.15,32.25a95.89,95.89,0,0,1-25.37,14.3L134,199.13a8,8,0,0,0-3.91-1h-.19c-1.21,0-2.43,0-3.64,0a8.08,8.08,0,0,0-4.1,1l-28.84,16.1A96,96,0,0,1,67.88,201l-.11-32.2a8,8,0,0,0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09,8.09,0,0,0-3-3.06l-28.6-16.29a90.49,90.49,0,0,1,0-28.26L61.67,97.63a8,8,0,0,0,3-3c.58-1,1.19-2.06,1.81-3.06a7.94,7.94,0,0,0,1.22-4.21l.15-32.25a95.89,95.89,0,0,1,25.37-14.3L122,56.87a8,8,0,0,0,4.1,1c1.21,0,2.43,0,3.64,0a8.08,8.08,0,0,0,4.1-1l28.84-16.1A96,96,0,0,1,188.12,55l.11,32.2a8,8,0,0,0,1.22,4.22c.62,1,1.23,2,1.8,3.06a8.09,8.09,0,0,0,3,3.06l28.6,16.29A90.49,90.49,0,0,1,222.9,142.12Z", /* gear-six */
  yardimSection: "M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z", /* question */
  daha: "M104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48Z", /* squares-four */
};
/* Süs: ekran okuyucu adı okuyor, simgeyi değil. */
const raySimge = id => RAY_SIMGE[id] ? `<svg class="raysimge" viewBox="0 0 256 256"
  aria-hidden="true" focusable="false"><path d="${RAY_SIMGE[id]}"/></svg>` : "";

/* Faz 153 — "Daha" yaprağını kapat; odak düğmeye dönsün (Esc, perde). */
function dahaKapat(odakla){
  const nav = $("#secnav"), d = $("#rayDaha"), perde = $("#rayPerde");
  if(!nav || !nav.hasAttribute("data-acik")) return false;
  nav.removeAttribute("data-acik");
  if(d) d.setAttribute("aria-expanded", "false");
  if(perde) perde.hidden = true;
  if(odakla && d) d.focus();
  return true;
}
document.addEventListener("keydown", ev => {
  if(ev.key === "Escape" && dahaKapat(true)) ev.preventDefault();
});

/* ★★ FAZ 182 — SADE GÖRÜNÜM VE MEVSİMLİK ARAÇLAR. Faz 161–178'in altı günde
   eklediği ~40 özellikten sonra rayda 16 bölüm vardı; yeni bir öğrenci
   "nereden başlamalıyım" sorusuna ray'dan cevap alamıyordu. İki kural:
     · Mevsimlik: devam takibi yalnız ders haftalarında (tatil dahil),
       haftalık çalışma ve vize/teslim takvimi yalnız dönem boyunca (finaller
       dahil) rayda; içinde kaydı olan kullanıcıda HER ZAMAN.
     · Sade görünüm: yeni kullanıcıda (ilk açılışta kurulum kartı varsa)
       varsayılan AÇIK; ileri bölümler (sayılabilecek, denk dersler, son
       değişiklikler, başvuru, kademeler) "Tüm araçlar" altında. Mevcut
       kullanıcının rayı DEĞİŞMİYOR (varsayılan kapalı).
   Hiçbir bölüm silinmiyor: Ctrl+K paleti ve bağlantılar hepsini açar, açık
   olan bölüm rayda her zaman görünür, tek tık hepsini geri getirir. */
const SADE_GIZLI = ["suggestSection", "denklikSection", "changeSection", "basvuruSection", "tierSection"];
const MEVSIM_ANAHTAR = {devamSection: "devam", calismaSection: "haftalikCalisma", takvimSection: "kisiselTarihler"};
function sadeMi(){
  let v = localStorage_get("sade");
  if(v !== "1" && v !== "0"){
    v = DATA && DATA.onboarding ? "1" : "0";
    localStorage_set("sade", v);
  }
  return v === "1";
}
function mevsimdeMi(id){
  const d = typeof takvimDurumu === "function" ? takvimDurumu(SIMDI().tarih) : null;
  if(!d) return true;                         // takvim bilinmiyorsa gizleme
  if(id === "devamSection") return d.tur === "ders" || d.tur === "tatil";
  return d.tur !== "once" && d.tur !== "sonra";
}
function kaydiVar(id){
  const v = localStorage_get(MEVSIM_ANAHTAR[id]) || "";
  return !!v && !/^\s*(\{\s*\}|\[\s*\])\s*$/.test(v);
}
function rayGizli(id){
  if(id === GORUNUM) return false;
  if(MEVSIM_ANAHTAR[id] && !mevsimdeMi(id) && !kaydiVar(id)) return true;
  return sadeMi() && SADE_GIZLI.includes(id);
}

function renderSecNav(){
  const nav = $("#secnav");
  if(!nav) return;
  const hepsi = acikGorunumler();
  const acik = hepsi.filter(([id]) => !rayGizli(id));
  const sakli = hepsi.length - acik.length;
  /* Tek bölüm varsa ray gereksiz — ama o zaman o bölüm de açık kalmalı. */
  if(acik.length < 2){
    nav.innerHTML = "";
    for(const [x] of SECTIONS){
      const el = document.getElementById(x);
      if(el) el.removeAttribute("data-disgorunum");
    }
    GORUNUM = acik.length ? acik[0][0] : "";
    return;
  }
  let grup = "";
  dahaKapat(false);
  nav.innerHTML = acik.map(([id, lbl, g, kisa, alt]) => {
    const bas = g !== grup ? `<div class="raybaslik">${g}</div>` : "";
    grup = g;
    return bas + `<a href="#${id}" data-gorunum="${id}"${alt ? ' data-alt="1"' : ""}
      >${raySimge(id)}<span class="rayad uzun">${lbl}</span><span class="rayad kisa">${kisa}</span
      ><span class="raysayi" data-sayi="${id}"></span></a>`;
  }).join("");
  /* Faz 182 — sade görünüm anahtarı: masaüstünde rayın sonunda, telefonda
     "Daha" yaprağında (bir alt öğe gibi). */
  nav.insertAdjacentHTML("beforeend", `<a href="#" class="raysade" data-sade data-alt="1"
      aria-pressed="${sadeMi() ? "true" : "false"}">${raySimge("daha")}<span class="rayad uzun">${
        sadeMi() ? `Tüm araçları göster (${sakli})` : "Sade görünüm"}</span><span class="rayad kisa">${
        sadeMi() ? "Tümü" : "Sade"}</span></a>`);
  /* ★ Telefonda dört sekme yazılı, gerisi "Daha"da. Kaydırmaya bırakmak
     ölçülmüş bir hataydı: 390px'te 10 çapanın 3'ü görünüyordu. */
  if(acik.some(([, , , , alt]) => alt))
    /* ⚠️ `raykesme` bir SATIR KIRICI, süs değil. Ölçüldü: birincil
       sekmelerin `flex-basis`i 0 olduğu için esnek satır dolmuş sayılmıyor
       ve "Daha" açılınca ilk iki alt sekme aynı satıra sızıp dört birincil
       sekmeyi 26px'e eziyordu. Boyu 0, ekran okuyucuda yok. */
    nav.insertAdjacentHTML("beforeend",
      `<button type="button" class="raydaha" id="rayDaha" aria-expanded="false"
        >${raySimge("daha")}<span class="rayad kisa">Daha</span></button>
       <span class="raykesme" aria-hidden="true"></span>`);
  /* ★ Faz 153 — "Daha" ızgarası en çok 5 sütun ve satırlar YUKARIDAN
     AŞAĞI doğal sırada. `wrap-reverse` (Faz 46: birincil satır en altta
     kalsın diye) satırları da ters diziyordu; her satıra ters `order`
     vererek görünen sıra kaynaktaki sıraya dönüyor. */
  const altlar = [...nav.querySelectorAll("a[data-alt]")];
  if(altlar.length){
    const sutun = Math.min(5, Math.ceil(altlar.length / Math.ceil(altlar.length / 5)));
    const satir = Math.ceil(altlar.length / sutun);
    nav.style.setProperty("--sutun", sutun);
    altlar.forEach((a, i) => { a.style.setProperty("--sira", 2 + satir - 1 - Math.floor(i / sutun)); });
    /* ⚠️ Her satırın SONUNA bir kırıcı: aynı `order` içinde DOM sırası
       geçerli, kırıcı en sonda olduğu için o satırı kapatıyor. Ölçüldü:
       7 öğede (4+3) alt satır kısa kalınca üst satırın ilk öğesi oraya
       sızıyordu. */
    for(let r = 0; r < satir; r++)
      nav.insertAdjacentHTML("beforeend",
        `<span class="raysatirkes" aria-hidden="true" style="--sira:${2 + r}"></span>`);
  }
  nav.querySelectorAll("a[data-gorunum]").forEach(a =>
    a.addEventListener("click", ev => {
      ev.preventDefault();
      dahaKapat(false);
      gorunumAc(a.dataset.gorunum, true);
    }));
  const sadeA = nav.querySelector("a[data-sade]");
  if(sadeA) sadeA.addEventListener("click", ev => {
    ev.preventDefault();
    localStorage_set("sade", sadeMi() ? "0" : "1");
    renderSecNav();
    say2(sadeMi() ? "sade görünüm açık" : "bütün araçlar rayda");
    const yeni = $("#secnav a[data-sade]");
    if(yeni) yeni.focus();
  });
  const daha = $("#rayDaha");
  let perde = $("#rayPerde");
  if(daha && !perde){
    perde = document.createElement("div");
    perde.id = "rayPerde"; perde.className = "rayperde"; perde.hidden = true;
    perde.setAttribute("aria-hidden", "true");
    perde.addEventListener("click", () => dahaKapat(true));
    document.body.appendChild(perde);
  }
  if(daha) daha.addEventListener("click", () => {
    if(dahaKapat(false)) return;
    nav.setAttribute("data-acik", "");
    daha.setAttribute("aria-expanded", "true");
    if(perde) perde.hidden = false;
  });
  raySayilari();
  gorunumAc(GORUNUM || acik[0][0]);
}

/* ★ Faz 56 — "İçeriğe atla" odağı `<main>`e TAŞIYOR; adres çubuğuna `#icerik`
   yazmıyor (paylaşılan bağlantı `#crn=` taşıyor, onu kirletmesin). */
(() => {
  const atla = document.querySelector(".atla");
  if(atla) atla.addEventListener("click", ev => {
    ev.preventDefault();
    const m = $("#icerik");
    if(!m) return;
    m.tabIndex = -1;
    m.focus();
  });
})();

/* ★★ FAZ 57 — MEZUNİYET YOL HARİTASI (`yolharitasi.kur`).
   Kademeler görünümü "ÇAP en az kaç dönem" diyordu; bu görünüm kalan
   dersleri dönem dönem yerleştirip her programın tahmini bitişini yazıyor.
   Asıl işe yarayan satır "bu dönem şunu alırsan": vitrin verisinde öneri 1
   GEO 341E'yi (Güz dersi, arkasında 2 derslik zincir) çakışma yüzünden
   dışarıda bırakıyordu ve bu anadalı BİR YIL geciktiriyordu — ekranda
   hiçbir yerde yazmıyordu.
   ⚠️ Varsayımlar planın ÜSTÜNDE ve görünür: gelecek dönemlerin arzı
   bilinmiyor; bilinmeyeni bilinen gibi göstermemenin tek yolu söylemek. */
/* ★ FAZ 59 — BİTİŞ KAÇINCI YARIYIL, AZAMİ SÜREYİ AŞIYOR MU.
   Öğrenci süreyi dönem adıyla değil yarıyıl sayısıyla düşünüyor ("10.
   yarıyılda biter"). Azami süre (`kurallar.toml` [azami_sure]) yalnız
   ANADAL için karşılaştırılıyor: ÇAP'ın kendi süre kuralını doğrulamadık,
   uydurmuyoruz. Doğrulanmamış sayı ⚠ ile ve kaynağıyla. */
/* Senaryodaki bitiş, bugünkü plandakine göre (aynı rol). */
function senaryoFarki(p, T){
  const b = (T.programs || []).find(x => x.role === p.role);
  const a = b && b.finish, y = p.finish;
  if(!a || !y) return y || !a ? "" : `<div class="yhgec">bu senaryoda bitiş hesaplanamadı</div>`;
  const d = y.index - a.index;
  return d > 0 ? `<div class="yhgec">mevcut plana göre <span class="mono">${d}</span> dönem geç</div>`
    : d < 0 ? `<div class="yhzamaninda">mevcut plana göre ${-d} dönem erken</div>`
    : `<div class="yhzamaninda">mevcut planla aynı</div>`;
}

function yariyilSatiri(p, md){
  if(!p.finishSemester) return "";
  const anadal = p.role === "ANADAL";
  const isaret = md && !md.verified ? " ⚠" : "";
  const baslik = md ? esc([md.source, md.verified ? "" : "doğrulanmadı", md.note]
    .filter(Boolean).join(" · ")) : "";
  const asti = anadal && md && p.finishSemester > md.semesters;
  return `<div class="yhalt"><span class="mono">${p.finishSemester}</span>. yarıyıl${
    anadal && md ? ` · <span class="aciklamali" title="${baslik}">azami ${
      md.semesters}${isaret}</span>` : ""}</div>${asti ? `<div class="yhgec">azami öğrenim
      süresini <span class="mono">${p.finishSemester - md.semesters}</span> yarıyıl
      aşmaktadır; danışmanınızla görüşmeniz önerilir</div>` : ""}`;
}

/* ★★ FAZ 61 — SENARYO: daha hafif dönem yükü, boş dönem (Erasmus/staj).
   "Çalışıyorum, en çok 18 kredi", "3. dönem Erasmus" — ikisi de bitişi
   değiştiriyor ve ikisi de ancak haritayı YENİDEN kurarak ölçülüyor
   (`/api/yolharitasi`, salt okunur). KAYDEDİLMİYOR: senaryo açıkken şerit
   bunu söylüyor, kartlar bugünkü plana göre farkı yazıyor. Durum yeniden
   kurulunca (boot) senaryo kapanıyor — eski bir tabana göre fark yazmasın. */
let YH_SENARYO = null, YH_AYAR = null;
function yhAyar(){
  const T = DATA.roadmap;
  /* Faz 146 / 161 — senaryo, kaydedilen boş dönemlerle başlıyor; planlı yaz okulları isteğe bağlı. */
  if(!YH_AYAR) YH_AYAR = {maxLoad: T.maxLoad, bos: new Set(yhKayitliBos(T)), zor: 0, yaz: new Set()};
  return YH_AYAR;
}
async function yhSenaryoKur(){
  const T = DATA.roadmap, A = yhAyar();
  const kutu = $("#yhSenaryoDurum");
  if(A.maxLoad === T.maxLoad && ayniKume(A.bos, yhKayitliBos(T)) && !A.zor && !A.yaz.size){
    YH_SENARYO = null; renderRoadmap(); return; }
  if(kutu) kutu.textContent = "hesaplanıyor…";
  try{
    const r = await api("/api/yolharitasi", {
      bu: capBitisGirdi().bu, maxLoad: A.maxLoad, yazDonemleri: [...A.yaz],
      bos: [...A.bos], zor: A.zor || null});
    YH_SENARYO = r.senaryo;
  }catch(err){
    YH_SENARYO = null;
    if(kutu) kutu.textContent = "senaryo oluşturulamadı: " + (err.message || err);
    return;
  }
  renderRoadmap();
}
function yhSenaryoPaneli(T){
  if(!(LIVE || window.__ITUCAP_API__)) return "";
  const A = yhAyar();
  /* ★ Faz 119 (kullanıcı isteği 28.09.2026: "dönem başına en çok kredi
     kısmında istenilen değerin girilmesine izin verebilir misin") — sabit
     liste yerine SERBEST değer (1–60, yarım kredi adımı; sunucu aynı aralığı
     doğruluyor). Liste yalnız öneri. Mevcut sınırın üstündeki değer kabul
     ediliyor; yönetmeliğin istediği GNO şeritte yazıyor. */
  const sinir = T.loadLimit || T.maxLoad;                     // Faz 121
  const oneriler = [T.maxLoad, sinir, 25, 22, 21, 18, 15, 12].filter((v, i, a) =>
    v && a.indexOf(v) === i);
  const donemler = (T.terms || []).filter(t => !t.current && !t.summer && t.index <= 8);
  const yazSecenek = (T.terms || [])
    .filter(t => !t.summer && t.code && String(t.code).endsWith("20") && t.index <= 6)
    .map(t => {
      const y = +String(t.code).slice(0, 4);
      return {code: `${y}30`, label: `${y - 1}-${y} Yaz`};
    })
    .filter((x, i, a) => a.findIndex(z => z.code === x.code) === i)
    .slice(0, 3);
  return `<div class="yhsenaryo" role="group" aria-label="Senaryo">
    <span class="eyebrow">Senaryo</span>
    <label>Dönem başına en çok <input id="yhYuk" type="number" inputmode="decimal"
      min="1" max="60" step="0.5" value="${A.maxLoad}" list="yhYukOneri"
      aria-describedby="yhSenaryoDurum" title="Mevcut sınır: ${sinir} kredi"> kredi</label>
    <datalist id="yhYukOneri">${oneriler.map(v => `<option value="${v}">${
      v === sinir ? "mevcut sınır" : ""}</option>`).join("")}</datalist>
    ${yhYukKaydi(T, A)}
    ${yhZorVar(T) ? `<label title="Tahmini zorluğu 10 üzerinden 6 ve üstü olan dersler; fazlası sonraki uygun döneme bırakılır"
      >Dönem başına en çok <select id="yhZor">${[0, 1, 2, 3].map(v =>
      `<option value="${v}"${v === (A.zor || 0) ? " selected" : ""}>${v ? v : "sınırsız"}</option>`).join("")}</select>
      zor ders</label>` : ""}
    <span class="yhbosetiket">Boş bırakılacak dönemler (Erasmus, staj):</span>
    ${donemler.map(t => `<button class="ghost mini" data-bos="${t.index}"
      aria-pressed="${A.bos.has(t.index)}">${A.bos.has(t.index) ? "✓ " : ""}${
        esc(t.label)}</button>`).join("")}
    ${yhBosKaydi(T, A, donemler)}
    ${yazSecenek.length ? `<span class="yhbosetiket" title="Seçilen yaz okullarına en çok 9 kredi yerleştirilir; geçmişte yazın açıldığı bilinen dersler önceliklidir">Planlı yaz okulu (≤9 kr):</span>
      ${yazSecenek.map(y => `<button type="button" class="ghost mini" data-yaz="${esc(y.code)}"
        aria-pressed="${A.yaz.has(y.code)}">${A.yaz.has(y.code) ? "✓ " : ""}${esc(y.label)}</button>`).join("")}` : ""}
    <button type="button" class="ghost mini" id="yazPlanBtn" title="Yaz okulunda alacağınız dersleri yönetmeliğe göre denetleyin">Yaz okulu planlayıcı</button>
    <span class="meta" id="yhSenaryoDurum" aria-live="polite"></span>
  </div>`;
}

/* ★★ FAZ 146 — BOŞ DÖNEMİ KAYDET (denetim I6). Senaryodaki boş dönem
   yalnız "ya olsaydı"ydı: harita, "bu dönem alırsanız", ÇAP seçenekleri onu
   bilmiyordu. Kaydedince hepsi o dönemi boş sayıyor. Kod olarak saklanıyor
   (sıra her dönem kayar). */
function yhKayitliBos(T){
  const E = T.emptyTerms;
  return E ? (E.applied || []) : [];
}
const ayniKume = (a, b) => { const B = new Set(b); return a.size === B.size && [...a].every(x => B.has(x)); };
function yhBosKaydi(T, A, donemler){
  const E = T.emptyTerms;
  if(!E) return "";
  const kayitli = yhKayitliBos(T);
  const ad = i => { const t = (T.terms || []).find(x => x.index === i); return t ? t.label : `${i}. dönem`; };
  const parca = [];
  if(!ayniKume(A.bos, kayitli))
    parca.push(`<button type="button" class="ghost mini" id="yhBosKaydet">${A.bos.size
      ? `Boş dönemleri kaydet (${[...A.bos].sort((a, b) => a - b).map(ad).map(esc).join(", ")})`
      : "Kaydedilen boş dönemleri kaldır"}</button>`);
  if(kayitli.length)
    parca.push(`<span class="meta">Kaydedilen boş dönem: <b>${kayitli.map(ad).map(esc).join(", ")}</b>;
      yol haritası, “bu dönem alırsanız” hesabı ve ÇAP seçenekleri bu dönemlere İTÜ dersi koymaz.</span>`);
  return parca.join(" ");
}
/* ★★ FAZ 149 — DERSİ DÖNEME SABİTLE (denetim I3). Harita yalnız hesaplanıyordu;
   öğrenci "GEO 401E'yi Bahar'da alacağım" deyip neyin bozulduğunu göremiyordu.
   Her dersin yanında küçük bir dönem seçimi; seçilen dönem kaydediliyor ve
   motor dersi oraya koşulsuz koyup tutmayanları (önşart, mevsim, kredi,
   çakışma) yazıyor. "otomatik" sabiti kaldırıyor. */
function yhSabitler(T){
  const out = {};
  ((T.pins || {}).saved || []).forEach(g => {
    const i = g.lastIndexOf("@");
    if(i > 0) out[g.slice(0, i)] = g.slice(i + 1);
  });
  return out;
}
function yhSabitSecimi(T, ders){
  const secili = yhSabitler(T)[ders] || "";
  const donemler = (T.terms || []).filter(t => !t.current && !t.summer && !t.skipped && t.code);
  return `<label class="yhsabitsec"><span class="sr-only">${esc(ders)} dersinin dönemi</span>
    <select class="yhsabit" data-sabit="${esc(ders)}">
      <option value=""${secili ? "" : " selected"}>${secili ? "otomatik yerleştir" : "başka döneme taşı…"}</option>
      ${donemler.map(t => `<option value="${esc(t.code)}"${t.code === secili ? " selected" : ""}>${
        t.code === secili ? "📌 " : ""}${esc(t.label)}</option>`).join("")}
    </select></label>`;
}
async function yhSabitKaydet(ders, kod, el){
  const s = yhSabitler(DATA.roadmap);
  if(kod) s[ders] = kod; else delete s[ders];
  const sabit = Object.entries(s).map(([d, k]) => `${d}@${k}`);
  const geri = el && el.tagName === "BUTTON" ? dugmeMesgul(el, "kaldırılıyor…") : () => {};
  try{
    YH_AYAR = null; YH_SENARYO = null;
    applyState(await api("/api/yolsabit", {sabit}));
    say2(kod ? `${ders} seçilen döneme sabitlendi; harita yeniden kuruldu`
             : `${ders} için sabit kaldırıldı`);
  }catch(err){ geri(); hataBildir(el, err); }
}
/** Sıra → dönem kodu (haritanın kendi dönem listesinden). */
function yhBosKodlari(T, siralar){
  return [...siralar].map(i => ((T.terms || []).find(t => t.index === i) || {}).code).filter(Boolean);
}

/* ★ Faz 119 — mevcut sınırın üstündeki senaryo yükü: yönetmeliğin istediği
   GNO (MADDE 17/2, `kurallar.toml`). Basamak bilinmiyorsa hiçbir şart
   uydurulmuyor, yalnız "mevcut sınırın üzerindedir" deniyor. */
function yukSarti(sc, sinir){
  if(!(sc.maxLoad > sinir)) return "";
  const b = sc.loadBand;
  const ust = ` <span class="uyari">(mevcut sınırınızın, ${sinir} kredinin, üzerindedir`;
  if(!b) return ust + ")</span>";
  if(b.aboveMax) return ust + `; yönetmelikteki en yüksek sınır ${b.max} kredidir,
    bu yük alınamaz)</span>`;
  return ust + (b.minGpa ? `; yönetmeliğe göre en az ${b.minGpa.toFixed(2)} GNO gerekir)`
    : ")") + "</span>";
}

/* ★★ Faz 126 — SAAT TAKASI. Aday programdaki bir dersle kesin çakışıyorsa
   (bütün şubeleri) kazanç tek başına yarım cevap: takasın HER programa net
   etkisi yazılıyor — "BLG 223E yerine alınırsa anadal 1 dönem erken, ÇAP 4
   dönem geç biter". */
function yhTakas(x){
  const t = x.swap;
  if(!t) return "";
  const etki = t.effects.map(e => e.terms === null ? `${esc(e.label)} hesaplanamaz`
    : e.terms > 0 ? `${esc(e.label)} <b>${e.terms} dönem erken</b>`
    : e.terms < 0 ? `${esc(e.label)} <b class="uyari">${-e.terms} dönem geç</b>`
    : `${esc(e.label)} aynı`).join(", ");
  /* Takasta "ekleyince kazanç" gerçekleşemez (iki ders birlikte alınamaz);
     satır yalnız takasın sonucunu söylüyor. */
  return ` — <span class="uyari">programdaki <b class="mono">${
    t.replaces.map(esc).join(", ")}</b> ile aynı saattedir</span> — ${
    t.replaces.length > 1 ? "onların" : "onun"} yerine alınırsa ${etki} biter${
    t.floorBreak ? ` <span class="uyari">· bu takas ÇAP yarıyıl kredi tabanının altına
      düşürmektedir</span>` : ""}${
    t.overLoad ? ` <span class="uyari">· takas sonrası yük sınırı aşılmaktadır</span>` : ""}`;
}

/* ★★ FAZ 121 — PLANLAMA YÜKÜ. Senaryoda denenen kredi değeri KAYDEDİLEBİLİYOR:
   sayfadaki harita, "bu dönem alırsanız", kalma riski ve ÇAP seçenekleri o
   yükle kuruluyor (yönetmelik sınırını aşmadan). Kaydedilmemişken sınır
   25'in üstündeyse (GNO ≥ 3.00 → 40) harita bunu SÖYLÜYOR: kullanıcının
   verisinde 14 derslik, 39,5 kredilik dönemler kuruluyordu. */
function yhYukKaydi(T, A){
  const P = T.planLoad;
  if(!P) return "";
  const sinir = T.loadLimit || T.maxLoad;
  const parca = [];
  if(A.maxLoad !== T.maxLoad && A.maxLoad <= sinir)
    parca.push(`<button type="button" class="ghost mini" id="yhYukKaydet">${
      A.maxLoad} krediyi planlama yükü olarak kaydet</button>`);
  if(P.saved){
    parca.push(`<span class="meta">Kaydedilen planlama yükü: <b class="mono">${P.saved}</b> kredi${
      P.clamped ? ` (mevcut sınır ${sinir} kredi uygulanmaktadır)` : ""}</span>
      <button type="button" class="ghost mini" id="yhYukSifirla">Yönetmelik sınırına dön</button>`);
  }else if(sinir > 25){
    parca.push(`<span class="meta uyari">Harita, yönetmeliğin izin verdiği en yüksek yükle
      (<span class="mono">${sinir}</span> kredi) kurulmuştur; bu yoğunlukta dönemler gerçekçi
      olmayabilir. Daha düşük bir değer girip planlama yükü olarak kaydedebilirsiniz.</span>`);
  }
  return parca.join(" ");
}

/* ★★ FAZ 118 — YOL HARİTASI ÖNCELİĞİ (kullanıcı isteği 28.09.2026).
   İkinci program varken iki ayar: programların BİRLİKTE en kısa sürede
   bitmesi ya da anadalın önce bitmesi. KAYDEDİLİYOR (`/api/yolonceligi`):
   senaryo değil, öğrencinin tercihi — sayfadaki harita, "bu dönem alırsan",
   kalma riski ve ÇAP seçenekleri aynı ayarla kuruluyor. Motor her iki
   ayarın sonucunu da döndürdüğü için öbür seçeneğin bitişi seçmeden önce
   yazıyor: öğrenci neyi neye değiştiğini görerek karar veriyor. */
const YH_ONCELIK_AD = {birlikte: "Programları birlikte en kısa sürede bitir",
                       anadal: "Anadala öncelik ver"};
function yhOncelikPaneli(T, R){
  const P = R.priority || T.priority;
  if(!P || !P.options) return "";
  const secili = (T.priority && T.priority.setting) || P.setting || "birlikte";
  const prog = (rol) => (R.programs || []).find(x => x.role === rol) || {label: rol};
  /* Ortak programın (UOLP) bitişi zaten tahmin edilmiyor — satırda da yok. */
  const bitis = (f) => Object.keys(f).filter(rol => !prog(rol).jointDegree)
    .map(rol => `${esc(prog(rol).label)} <b>${
      f[rol].label ? esc(f[rol].label) : "hesaplanamadı"}</b>`).join(" · ");
  const oburu = secili === "birlikte" ? "anadal" : "birlikte";
  const a = P.options[secili], b = P.options[oburu];
  const ayni = a && b && Object.keys(a.finish).every(r =>
    (a.finish[r] || {}).index === ((b.finish || {})[r] || {}).index);
  const yazilabilir = LIVE || window.__ITUCAP_API__;
  return `<div class="yhoncelik" role="group" aria-label="Yol haritası önceliği">
    <span class="eyebrow">Öncelik</span>
    <div class="radios">${["birlikte", "anadal"].map(k => `<button type="button"
      data-oncelik="${k}" aria-pressed="${k === secili}"${yazilabilir ? "" : " disabled"}
      >${YH_ONCELIK_AD[k]}</button>`).join("")}</div>
    <span class="meta">${!b ? "" : ayni
      ? "İki ayar bu plan için aynı bitişi vermektedir."
      : `${YH_ONCELIK_AD[oburu]} seçilirse: ${bitis(b.finish)}`}</span>
  </div>`;
}

/* ★★ Faz 89 — "zor dersleri dağıt" senaryosu yalnız haritada zor ders
   VARSA sunuluyor (verisiz katalogda anlamsız bir seçenek olurdu). */
const yhZorVar = (T) => (T.terms || []).some(t => !t.current
  && (t.items || []).some(i => i.difficulty && i.difficulty.level >= 4));

/* ★★ Faz 85 — dönem kartında "kaç zor ders". Yerleşimi değiştirmiyor; zor
   dersleri aynı döneme yığan bir planı öğrenci kendisi görebilsin diye.
   ★ Faz 102 — kartta da DÖNEM zorluğu: haftalık programın özetiyle aynı
   hesap (`donemZorlugu`: AKTS × not tabanlı ağırlık). Hiçbir dersin zorluk
   verisi yoksa satır çıkmıyor. */
/* ★ Faz 156 — dönemin AKTS toplamı (kullanıcı isteği 03.12.2026: "yol
   haritası kısmında aktsleri de gösterir misin"). AKTS'si bilinmeyen ders
   (çoğu seçmeli havuz yuvası) tahmin edilmiyor: toplam "en az" diye
   yazılıyor ve kaç dersin sayılmadığı ipucunda. Hiç bilinen yoksa yazılmıyor. */
function yhAkts(t){
  if(!(t.ects > 0)) return "";
  const eksik = t.ectsUnknown || 0;
  return eksik
    ? ` · <span class="aciklamali" title="${eksik} dersin AKTS'si planda ve katalogda yazmadığı için sayılmadı"
        >en az <span class="mono">${t.ects}</span> AKTS</span>`
    : ` · <span class="mono">${t.ects}</span> AKTS`;
}
function yhZorluk(t){
  const items = t.items || [];
  if(!items.some(i => i.difficulty && i.difficulty.level)) return "";
  const d = donemZorlugu(items.map(i => ({akts: i.ects, kredi: i.credits, z: i.difficulty})));
  return `<div class="yhzorluk aciklamali" title="${esc(DONEM_ZORLUK_IPUCU)} Yerleşimi etkilemez."
    >tahmini dönem zorluğu <b class="mono">${zp(d.donem)}</b>/10 (${ZORLUK_AD[d.donemKademe]})${
      d.zor ? ` · <b class="mono">${d.zor}</b> zor ders` : ""}${
      d.donem >= 8.5 || d.zor >= 3 ? " — yük yoğun olabilir" : ""}</div>`;
}

/* ★★ FAZ 158 — YOL HARİTASINDAKİ DÖNEMİN OLASI HAFTALIK PROGRAMI (kullanıcı
   03.12.2026: "can you also add the ability to click in roadmap for a
   possible weekly schedule for next semesters"). Harita bir dönemin
   derslerine çakışmasız şube bulunabildiğini zaten söylüyordu; düğme o
   kombinasyonu bir hafta ızgarasında gösteriyor. Kaynak haritanınkiyle aynı
   (aynı mevsim: bu dönemin şubeleri; öbür mevsim: geçen yılın arşivi). Bu
   bir TAHMİN; pencere bunu ilk satırda söylüyor. Saat bilinmeyen dönemde
   (arşiv yok) düğme çıkmıyor. */
function yhOlasiDugme(t){
  if(t.current || t.summer || !(LIVE || window.__ITUCAP_API__)) return "";
  if(!(t.timeCheck === "var" || t.timeCheck === "onceki")) return "";
  if(!(t.items || []).some(i => i.course)) return "";
  return `<button class="ghost mini yholasi" type="button" data-olasi="${esc(t.code)}"
    aria-haspopup="dialog">olası haftalık program</button>`;
}
async function olasiProgramDialog(t, dugme){
  const geri = dugmeMesgul(dugme, "hesaplanıyor…");
  let o;
  try{
    o = (await api("/api/olasiprogram", {term: t.code,
      courses: t.items.filter(i => i.course).map(i => i.course)})).olasi;
  /* Faz 190 — `say2` tek bağımsız değişken alıyor; ikinci `true` yok
     sayılıyordu ve bildirim "hata:" demiyordu (tsc buldu). Düğme `finally`de
     eski hâline dönüyor; hata yalnız bildirimde. */
  }catch(err){ hataBildir(null, err); return; }
  finally{ geri(); }
  const ad = {};
  (t.items || []).forEach(i => { if(i.course) ad[i.course] = i.name || ""; });
  const kaynak = o.source === "bu"
    ? "bu dönemin şube saatleriyle"
    : `${esc(o.refLabel || "geçen yılın")} şube saatleriyle (bu yarıyılın şubeleri henüz ilan edilmedi)`;
  const bloklar = [];
  (o.sections || []).forEach((s, k) => s.meetings.forEach(m => {
    if(m.day >= 1 && m.day <= 5) bloklar.push({...m, course: s.course, crn: s.crn, yerine: s.for || "",
                                               online: /online|virtual/i.test(s.method || ""), k});
  }));
  const bas = Math.min(510, ...bloklar.map(b => b.start)), son = Math.max(1050, ...bloklar.map(b => b.end));
  const bas30 = Math.floor(bas / 60) * 60, son30 = Math.ceil(son / 60) * 60;
  const yuzde = (dk) => ((dk - bas30) / (son30 - bas30) * 100).toFixed(2);
  const saatler = [];
  for(let h = bas30; h < son30; h += 60) saatler.push(h);
  const gunler = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
  const izgara = bloklar.length ? `<div class="olasihafta" style="--olasi-saat:${saatler.length}">
      <div class="olasisaatler" aria-hidden="true">${saatler.map(h =>
        `<span style="top:${yuzde(h)}%">${hhmm(h)}</span>`).join("")}</div>
      ${gunler.map((g, i) => `<div class="olasigun">
        <div class="olasigunad">${GUNAD[i]}<span class="sr-only"> (${g})</span></div>
        <div class="olasialan">${bloklar.filter(b => b.day === i + 1).map(b => `
          <div class="olasiblok olasi-r${b.k % 6}${b.yerine ? " olasidenk" : ""}" style="top:${yuzde(b.start)}%;height:${
            (yuzde(b.end) - yuzde(b.start)).toFixed(2)}%"
            title="${esc(b.course)}${b.yerine ? ` · ${esc(b.yerine)} yerine (resmî denk)` : ""}${
              ad[b.yerine || b.course] ? " · " + esc(ad[b.yerine || b.course]) : ""} · ${GUNAD[i]} ${
              hhmm(b.start)}–${hhmm(b.end)}">
            <b class="mono">${esc(b.course)}</b>
            ${b.yerine ? `<span class="mono">${esc(b.yerine)} yerine</span>` : ""}
            <span class="mono">${hhmm(b.start)}–${hhmm(b.end)}</span>
            ${b.online ? `<span>çevrimiçi</span>`
              : b.building || b.room ? `<span class="mono">${esc([b.building, b.room].filter(Boolean).join(" "))}</span>` : ""}
          </div>`).join("")}</div>
      </div>`).join("")}
    </div>` : `<div class="empty">Bu dönemin derslerinin şube saatleri bilinmemektedir.</div>`;
  const liste = (o.sections || []).map(s => `<tr><td class="mono">${esc(s.crn)}</td>
    <td><b class="mono">${esc(s.course)}</b>${s.for ? ` <span class="meta"><span class="mono">${
      esc(s.for)}</span> yerine (resmî denk)</span>` : ""} ${ad[s.for || s.course]
      ? `<span class="meta">${esc(ad[s.for || s.course])}</span>` : ""}</td>
    <td class="mono">${s.meetings.map(m => `${GUNAD[m.day - 1] || "?"} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ")}</td></tr>`).join("");
  openDialog(`
    <div class="eyebrow">Yol haritası · olası program</div>
    <h2 style="margin-bottom:4px">${esc(o.label || t.label)}</h2>
    <p class="modenote" style="margin:2px 0 10px">Bu bir tahmindir: ${kaynak} kurulmuştur.
      Ders saatlerinin yıldan yıla çoğunlukla korunduğu varsayılmıştır; kesin program
      dönemin şubeleri ilan edildiğinde kurulabilir.${o.complete ? "" : " Aşağıda listelenen dersler programa yerleştirilememiştir."}</p>
    ${izgara}
    ${(o.substitutes || []).length ? `<div class="meta olasidenknot" style="margin-top:8px">Şube
      saati bilinmeyen ${o.substitutes.length > 1 ? "derslerin" : "dersin"} yerine resmî
      ${o.substitutes.length > 1 ? "denkleri" : "denki"} yerleştirildi:
      ${o.substitutes.map(x => `<span class="mono">${esc(x.course)} → ${esc(x.with)}</span>`).join(", ")}.
      Denk dersin önşartları ayrıca kontrol edilmelidir.</div>` : ""}
    ${(o.clash || []).length ? `<div class="yhuyari" style="margin-top:10px">Diğer derslerle
      ya da meşgul saatlerinizle çakışmayan şubesi bulunamadı:
      <span class="mono">${o.clash.map(c => esc(c) + ((o.triedEquivalents || {})[c]
        ? ` (denk: ${o.triedEquivalents[c].map(esc).join(", ")})` : "")).join(", ")}</span></div>` : ""}
    ${(o.noTime || []).length ? `<div class="meta" style="margin-top:6px">Şube saati
      bilinmeyen: <span class="mono">${o.noTime.map(esc).join(", ")}</span></div>` : ""}
    ${liste ? `<details class="ipucu" style="margin-top:10px"><summary>Şube listesi
      (${(o.sections || []).length} ders)</summary>
      <table class="olasiliste"><thead><tr><th>CRN</th><th>Ders</th><th>Gün / saat</th></tr></thead>
      <tbody>${liste}</tbody></table>
      <div class="meta">CRN'ler ${o.source === "bu" ? "bu dönemindir" : "geçen yılındır"};
        kayıtta kullanılamaz.</div></details>` : ""}`);
}

/* ★★ FAZ 169 — DEĞİŞİM (ERASMUS) DÖNEMİ. Boş bırakılan dönem yalnız
   "İTÜ dersi yok" diyordu; öğrencinin karşı üniversitede alacağı derslerin
   planda neyin yerine sayılacağı hiçbir yerde yoktu. Öğrenim anlaşması
   satırları (karşı ders, AKTS, İTÜ karşılığı) kaydediliyor; harita eşlenen
   dersi o dönemde tanınmış sayıyor ve önşart zinciri ondan sonra açılıyor. */
const DEGISIM_TAM_AKTS = 30;
function yhDegisimDonemleri(T){
  const kayitli = ((T.emptyTerms || {}).saved || []).slice().sort();
  const ad = k => { const t = (T.terms || []).find(x => x.code === k); return t ? t.label : k; };
  return kayitli.map(k => ({code: k, label: ad(k)}));
}
function yhDegisimHedefleri(T){
  const out = new Map();
  const ekle = (k, ad) => { if(k && !out.has(k)) out.set(k, ad || ""); };
  (T.terms || []).filter(t => !t.current).forEach(t => (t.items || []).forEach(i =>
    i.course ? ekle(i.course, i.name) : ekle(i.pool, "seçmeli havuz")));
  (T.unplaced || []).forEach(u => u.course ? ekle(u.course, u.name) : ekle(u.pool, "seçmeli havuz"));
  return [...out.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
function yhDegisimGirdileri(T){
  return (T.exchange || []).map(e => ({donem: e.donem, akts: e.akts, hedef: e.hedef, ad: e.ad}));
}
function yhDegisimPaneli(T){
  if(!T || T.error) return "";
  const donemler = yhDegisimDonemleri(T), girdi = T.exchange || [];
  if(!donemler.length && !girdi.length) return "";
  const satir = (e, i) => `<tr>
      <td>${esc(e.ad)}</td><td class="mono">${e.akts}</td>
      <td><b class="mono">${esc(e.hedef)}</b></td>
      <td>${e.placed ? `<span class="ok">plana işlendi</span>`
        : e.t == null ? `<span class="yhad uyari">dönem boş olarak kaydedilmedi</span>`
        : `<span class="yhad uyari">karşılığı kalan derslerde yok (geçilmiş ya da planda değil)</span>`}</td>
      <td><button type="button" class="ghost mini" data-degisim-sil="${i}"
        aria-label="${esc(e.ad)} satırını sil">sil</button></td></tr>`;
  const bolum = d => {
    const sat = girdi.map((e, i) => [e, i]).filter(([e]) => e.donem === d.code);
    const akts = sat.reduce((s, [e]) => s + (+e.akts || 0), 0);
    return `<h4>${esc(d.label)}</h4>${sat.length ? `<table><thead><tr><th>Karşı üniversitedeki ders</th>
        <th>AKTS</th><th>İTÜ karşılığı</th><th>Durum</th><th><span class="sr-only">İşlem</span></th></tr></thead>
        <tbody>${sat.map(([e, i]) => satir(e, i)).join("")}</tbody></table>
        <div class="meta">Toplam <span class="mono">${Math.round(akts * 10) / 10}</span> AKTS${
          akts < DEGISIM_TAM_AKTS ? `; tam bir dönemin iş yükü ${DEGISIM_TAM_AKTS} AKTS'dir` : ""}.</div>`
      : `<div class="meta">Bu dönem için ders eklenmemiştir.</div>`}`;
  };
  const disarida = girdi.map((e, i) => [e, i]).filter(([e]) => !donemler.some(d => d.code === e.donem));
  const hedefler = yhDegisimHedefleri(T);
  const form = donemler.length && girdi.length < 24 ? `<div class="yhdegisimform">
      <label>Dönem<select id="yhDgDonem">${donemler.map(d =>
        `<option value="${esc(d.code)}">${esc(d.label)}</option>`).join("")}</select></label>
      <label>Karşı üniversitedeki ders<input type="text" id="yhDgAd" maxlength="80"
        placeholder="Physics I (TU Delft)"></label>
      <label>AKTS<input type="number" id="yhDgAkts" min="0" max="30" step="0.5" value="6"></label>
      <label>İTÜ karşılığı<select id="yhDgHedef">${hedefler.map(([k, ad]) =>
        `<option value="${esc(k)}">${esc(k)}${ad ? ` · ${esc(ad)}` : ""}</option>`).join("")}</select></label>
      <button type="button" class="ghost mini" id="yhDgEkle">Ekle</button>
      <span class="meta" id="yhDgDurum" role="status"></span></div>` : "";
  return `<section class="yhdegisim"><h3 class="yhbolum">Değişim dönemi (Erasmus) öğrenim anlaşması</h3>
    <div class="meta">Karşı üniversitede alacağınız dersleri ve İTÜ planında neyin yerine sayılacağını
      girin; yol haritası eşlenen dersi o dönemde tanınmış sayar. Tanıma kararını bölümünüzün
      değişim/intibak komisyonu verir.</div>
    ${donemler.length ? donemler.map(bolum).join("") : `<div class="meta">Önce senaryodan bir dönemi
      boş bırakıp kaydedin.</div>`}
    ${disarida.length ? `<h4>Kayıtlı boş dönem dışında kalanlar</h4><table><tbody>${
      disarida.map(([e, i]) => satir(e, i)).join("")}</tbody></table>` : ""}
    ${form}</section>`;
}
async function yhDegisimKaydet(dersler, btn){
  const geri = dugmeMesgul(btn, "kaydediliyor…");
  try{
    YH_SENARYO = null;
    applyState(await api("/api/degisim", {dersler}));
    say2("Öğrenim anlaşması kaydedildi; harita yeniden kuruldu");
  }catch(err){ geri(); hataBildir(btn, err); }
}
function yhDegisimBagla(body){
  const T = DATA.roadmap;
  if(!T) return;
  body.querySelectorAll("[data-degisim-sil]").forEach(b => b.addEventListener("click", () => {
    const g = yhDegisimGirdileri(T);
    g.splice(+b.dataset.degisimSil, 1);
    yhDegisimKaydet(g, b);
  }));
  const ekle = $("#yhDgEkle");
  if(ekle) ekle.addEventListener("click", () => {
    const ad = $("#yhDgAd"), akts = $("#yhDgAkts"), hedef = $("#yhDgHedef"), durum = $("#yhDgDurum");
    const v = Number(String(akts.value).replace(",", "."));
    if(!ad.value.trim() || !hedef.value || !isFinite(v) || v < 0 || v > 30){
      durum.textContent = "Ders adı, 0 ile 30 arasında AKTS ve İTÜ karşılığı gerekir.";
      return;
    }
    yhDegisimKaydet(yhDegisimGirdileri(T).concat([{donem: $("#yhDgDonem").value,
      akts: v, hedef: hedef.value, ad: ad.value.trim()}]), ekle);
  });
}
/* ★★ FAZ 185 — ERTELENEN YOL HARİTASI HESAPLARI. Statik sitede anlık
   görüntü "bu dönem alırsan" ve yaz okulu sorularını (18 harita kurulumu)
   atlıyor: telefonda her açılışın ve her değişikliğin saniyelerini
   yiyordu, sonucu ise yalnız bu görünüm okuyor. Harita görünümü açıkken
   ve harita bekleyen işaretliyken bir kez `/api/yoletki` çağrılıyor;
   sonuç haritanın kendisine yazılıyor (yeni anlık görüntü gelince
   yenisi bekleniyor). Hata alınan harita için yeniden denenmiyor. */
let YOL_ETKI = {harita: null, yukleniyor: false, hata: ""};
function yolEtkiOto(){
  const T = typeof DATA !== "undefined" && DATA ? DATA.roadmap : null;
  if(!T || !T.whatIfPending || YOL_ETKI.harita === T) return;
  if(document.documentElement.dataset.gorunum !== "roadmapSection") return;
  yolEtkiYukle(T);
}
async function yolEtkiYukle(T){
  YOL_ETKI = {harita: T, yukleniyor: true, hata: ""};
  await bekleBoyansin();          // "hesaplanıyor…" boyansın, sonra bloklayan hesap
  try{
    const r = await api("/api/yoletki", {});
    if(DATA.roadmap !== T) return;
    const e = r.yolEtki || {};
    T.takeNow = e.takeNow || [];
    T.summerGains = e.summerGains || [];
    if(e.error) YOL_ETKI.hata = e.error;
  }catch(err){
    if(DATA.roadmap !== T) return;
    YOL_ETKI.hata = err.message || String(err);
  }
  T.whatIfPending = false;
  YOL_ETKI.yukleniyor = false;
  renderRoadmap();
}

/* ★★ FAZ 199 — GEÇİŞ İNTİBAKI. Yatay geçiş ya da DGS ile gelen öğrenci eski
   kurumunun derslerini yapıştırır; araç anadal planındaki derslerle aday
   eşleşme önerir ve İTÜ Muafiyet ve İntibak İşlemleri Yönergesi'ne göre
   denetler (not dönüşüm tablosu, CC sınırı, kredi, 5 yıl, ön lisans → MAT/FIZ/
   KIM/ING yasağı, %50 sınırı). Hesap `intibak.degerlendir`de (Python,
   `/api/intibak`). Girdi yalnız bu cihazda (`itucap.intibak`). */
function intibakOku(){
  try{ return JSON.parse(localStorage_get("intibak") || "null") || {}; }catch(_){ return {}; }
}
function intibakYaz(v){ localStorage_set("intibak", JSON.stringify(v)); }
const INTIBAK_DURUM = {hata: "sayılmaz", uyari: "kontrol edin", bilgi: "bilgi"};
function intibakBulgu(b){
  return `<li class="ibb ${esc(b.durum)}"><span class="chip">${esc(INTIBAK_DURUM[b.durum] || b.durum)}</span>${
    b.madde ? ` <span class="mono ibmadde">md. ${esc(b.madde)}</span>` : ""} ${esc(b.metin)}</li>`;
}
async function intibakHesapla(){
  const v = intibakOku(), kutu = $("#ibSonuc");
  if(!kutu) return;
  if(!(v.metin || "").trim()){ kutu.innerHTML = ""; return; }
  kutu.innerHTML = `<div class="meta">Hesaplanıyor…</div>`;
  let r;
  try{
    r = (await api("/api/intibak", {metin: v.metin, olcek: v.olcek || "harf", tur: v.tur || "yatay",
      secim: v.secim || {}})).intibak;
  }catch(err){ kutu.innerHTML = ""; hataBildir(null, err); return; }
  if(!r || r.hata){ kutu.innerHTML = `<div class="empty">${esc((r && r.hata) || "Hesaplanamadı.")}</div>`; return; }
  const secenek = (s) => {
    const kodlar = new Set(s.adaylar.map(a => a.code));
    const diger = r.planSecenek.filter(p => !kodlar.has(p.code));
    const opt = (p, etiket) => `<option value="${esc(p.code)}"${p.code === s.hedef ? " selected" : ""}>${esc(etiket)}</option>`;
    return `<select data-ib-sec="${s.sira}" aria-label="${esc(s.ad)} karşılığı">
      <option value=""${s.hedef ? "" : " selected"}>Eşleşme yok</option>
      ${s.adaylar.length ? `<optgroup label="Önerilen">${s.adaylar.map(a =>
        opt(a, `${a.code} · ${a.name} (${a.credits ?? "?"} kr)`)).join("")}</optgroup>` : ""}
      <optgroup label="Plandaki diğer dersler">${diger.map(p =>
        opt(p, `${p.code} · ${p.name} (${p.term}. yy)`)).join("")}</optgroup></select>`;
  };
  const oran = r.planKredi ? Math.round(100 * r.muafKredi / r.planKredi) : 0;
  kutu.innerHTML = `
    <div class="ibozet">
      <div class="ibcubuk${oran > 50 ? " asim" : ""}"><span>Muaf kredi (md. 6/11, en çok %50)</span>
        <b class="mono">${r.muafKredi} / ${r.planKredi} kr · %${oran}</b><i style="width:${Math.min(100, oran * 2)}%"></i></div>
      <div class="ibkapsam" aria-label="Yarıyıl başına karşılanan kredi">${r.kapsam.map(k =>
        `<span class="chip${k.muaf ? " ok" : ""}" title="${k.donem}. yarıyıl">${k.donem}. yy <b class="mono">${k.muaf}/${k.toplam}</b></span>`).join("")}</div>
    </div>
    <table class="ibtablo"><thead><tr><th>Önceki ders</th><th>Not</th><th>İTÜ karşılığı</th><th>Durum</th></tr></thead>
    <tbody>${r.dersler.map(s => `<tr class="${s.gecerli ? "gecerli" : ""}">
      <td><b>${esc(s.ad || s.ham)}</b>${s.kod ? ` <span class="mono meta">${esc(s.kod)}</span>` : ""}
        <div class="meta">${s.kredi ?? "?"} kr${s.yil ? ` · ${s.yil}` : ""}</div></td>
      <td class="mono">${esc(s.not || "")}${s.ituNot && s.ituNot !== s.not ? ` → ${esc(s.ituNot)}` : ""}</td>
      <td>${s.hata ? "" : secenek(s)}</td>
      <td>${s.gecerli ? `<span class="chip ok">sayılabilir</span>` : ""}
        ${s.bulgular.length ? `<ul class="ibbulgu">${s.bulgular.map(intibakBulgu).join("")}</ul>` : ""}</td>
    </tr>`).join("")}</tbody></table>
    <ul class="ibbulgu">${r.genel.map(intibakBulgu).join("")}</ul>
    <div class="ibkaynak">Kaynak: ${esc(r.kaynak)} ve ekindeki Not Dönüşüm Tablosu.
      Karar, fakültenin muafiyet ve intibak komisyonu ile yönetim kurulunundur.</div>`;
  kutu.querySelectorAll("[data-ib-sec]").forEach(sel => sel.addEventListener("change", () => {
    const o = intibakOku();
    o.secim = {...(o.secim || {}), [sel.dataset.ibSec]: sel.value};
    intibakYaz(o); intibakHesapla();
  }));
}
function intibakDialog(){
  const v = intibakOku();
  const ac = (k, d, ad) => `<option value="${k}"${(v.olcek || "harf") === k ? " selected" : ""}>${ad}</option>`;
  openDialog(`
    <div class="eyebrow">Yatay geçiş · DGS</div>
    <h2>Geçiş intibakı</h2>
    <p class="meta">Önceki üniversitede aldığınız dersleri her satıra bir ders olacak şekilde yapıştırın:
      <span class="mono">kod; ad; kredi; not; yıl</span> (kod ve yıl isteğe bağlı; sekme, ; ya da | ile ayrılabilir).
      Dersler anadal planınızdaki derslerle eşleştirilir. Girdiğiniz bilgiler yalnız bu cihazda saklanır.</p>
    <textarea id="ibMetin" rows="7" spellcheck="false" placeholder="MAT 101; Matematik I; 4; BA; 2024">${esc(v.metin || "")}</textarea>
    <div class="ibayar">
      <label>Not ölçeği <select id="ibOlcek">${ac("harf", "", "Harf ya da 4'lük")}${ac("4", "", "4'lük sayı")}${ac("5", "", "5'lik sayı")}</select></label>
      <div class="radios" role="group" aria-label="Geçiş türü">
        <button type="button" data-ib-tur="yatay" aria-pressed="${(v.tur || "yatay") === "yatay"}">Yatay geçiş</button>
        <button type="button" data-ib-tur="dgs" aria-pressed="${v.tur === "dgs"}">DGS (ön lisanstan)</button>
      </div>
      <button type="button" class="ghost primary" id="ibHesapla">Eşleştir</button>
    </div>
    <div id="ibSonuc" aria-live="polite"></div>`);
  $("#ibHesapla").addEventListener("click", () => {
    const o = intibakOku();
    if(o.metin !== $("#ibMetin").value) o.secim = {};
    o.metin = $("#ibMetin").value; o.olcek = $("#ibOlcek").value;
    intibakYaz(o); intibakHesapla();
  });
  $("#detailBody").querySelectorAll("[data-ib-tur]").forEach(b => b.addEventListener("click", () => {
    const o = intibakOku(); o.tur = b.dataset.ibTur; o.metin = $("#ibMetin").value;
    intibakYaz(o); intibakDialog();
  }));
  intibakHesapla();
}

/* ★★ FAZ 197 — YAZ OKULU PLANLAYICI. Yol haritasındaki kalan derslerden bir
   yaz planı kurulur ve İTÜ Yaz Öğretimi Yönetmeliği'ne (RG 14.06.2025/32926)
   göre denetlenir: 12 kredi (7/3), başka üniversiteden öğrenim boyunca 9
   kredi (7/4), bitirme/tasarım projesi yasağı (7/2), önşart (7/1), başka
   üniversite koşulları (8/1–8/5). Denetim `yaz_okulu.denetle`de (Python,
   `/api/yazdenetle`); plan yalnız bu cihazda (`itucap.yazPlan`). */
function yazPlanOku(){
  try{ return JSON.parse(localStorage_get("yazPlan") || "null") || {}; }catch(_){ return {}; }
}
function yazPlanYaz(p){ localStorage_set("yazPlan", JSON.stringify(p)); }
/** Hedef yaz ve aday dersler, yol haritasından. */
function yazAdaylari(){
  const T = DATA.roadmap;
  if(!T || T.error || !T.terms) return null;
  const R = (typeof YH_SENARYO !== "undefined" && YH_SENARYO && !YH_SENARYO.error) ? YH_SENARYO : T;
  const terms = R.terms || [];
  const simdi = terms.find(t => t.current);
  const kod = simdi ? String(simdi.code || "") : "";
  if(!/^\d{6}$/.test(kod)) return null;
  const yil = kod.slice(0, 4), yaz = yil + "30";
  const yazGecmis = new Map((R.summerCandidates || []).map(c => [c.course, c.history || []]));
  const sonraki = terms.filter(t => !t.current && !t.summer);
  const ilk = sonraki[0];
  const guzIdx = sonraki.findIndex(t => String(t.code || "").endsWith("10"));
  const kapsam = guzIdx >= 0 ? sonraki.slice(0, guzIdx + 1) : sonraki.slice(0, 1);
  const gorulen = new Set(), dersler = [];
  for(const t of kapsam) for(const i of t.items || []){
    if(!i.course || gorulen.has(i.course) || i.exchange) continue;
    gorulen.add(i.course);
    const gecmis = yazGecmis.get(i.course);
    const pastYaz = (i.past || []).filter(p => String(p.term).endsWith("30"));
    dersler.push({course: i.course, name: i.name || "", credits: i.credits || 0,
      roles: i.roles || [], donem: t.label,
      onsart: t === ilk ? "tamam" : "belirsiz",
      yazGecmisi: gecmis && gecmis.length ? true : pastYaz.length ? true : (i.past || []).length ? false : null,
      yazNe: (gecmis && gecmis.length ? gecmis : pastYaz).map(p => p.label).slice(0, 2)});
  }
  const etiket = `${Number(yil) - 1}-${yil} Yaz`;
  return {yaz, etiket, dersler, sinif: T.donem ? Math.ceil(Number(T.donem) / 2) : null};
}
function yazPlanDurumu(){
  const A = yazAdaylari(), p = yazPlanOku();
  if(A && p.yaz !== A.yaz){ p.yaz = A.yaz; p.dersler = []; }
  p.dersler = p.dersler || [];
  return {A, p};
}
function yazSeciliDersler(A, p){
  const ad = new Map(A.dersler.map(d => [d.course, d]));
  return p.dersler.filter(x => ad.has(x.course)).map(x => ({...ad.get(x.course), ...x,
    name: ad.get(x.course).name, credits: ad.get(x.course).credits}));
}
const YAZ_DURUM_AD = {hata: "uygun değil", uyari: "kontrol edin", bilgi: "bilgi"};
function yazBulguHTML(b){
  return `<li class="yzb ${esc(b.durum)}"><span class="chip">${esc(YAZ_DURUM_AD[b.durum] || b.durum)}</span>${
    b.madde ? ` <span class="mono yzmadde">md. ${esc(b.madde)}</span>` : ""} ${esc(b.metin)}</li>`;
}
async function yazPlanDenetle(){
  const kutu = $("#yzSonuc");
  if(!kutu) return;
  const {A, p} = yazPlanDurumu();
  const secili = yazSeciliDersler(A, p);
  if(!secili.length){ kutu.innerHTML = `<div class="meta">Ders seçilmemiştir.</div>`; return; }
  try{
    const r = await api("/api/yazdenetle", {dersler: secili, oncekiDis: Number(p.oncekiDis) || 0,
      sinif: A.sinif, tarih: new Date().toLocaleDateString("tr-TR"),
      bolum: ""});
    const D = r.denetim;
    const cubuk = (deger, azami, ad) => `<div class="yzcubuk${deger > azami ? " asim" : ""}">
      <span>${ad}</span><b class="mono">${deger} / ${azami} kr</b>
      <i style="width:${Math.min(100, Math.round(100 * deger / azami))}%"></i></div>`;
    kutu.innerHTML = `<div class="yzozet ${esc(D.durum)}">
        ${cubuk(D.toplam, D.azami, "Bu yaz (md. 7/3)")}
        ${D.disBuYaz ? cubuk(D.disToplam, D.disAzami, "Başka üniversiteden, öğrenim boyunca (md. 7/4)") : ""}
      </div>
      ${D.genel.length ? `<ul class="yzbulgu">${D.genel.map(yazBulguHTML).join("")}</ul>` : ""}
      ${D.dersler.filter(d => d.bulgular.length).map(d => `<div class="yzders"><b class="mono">${esc(d.course)}</b>
        <ul class="yzbulgu">${d.bulgular.map(yazBulguHTML).join("")}</ul></div>`).join("")}
      ${D.durum === "tamam" ? `<div class="meta">Seçilen dersler yönetmeliğin denetlenen maddelerine uymaktadır.</div>` : ""}
      ${r.dilekce ? `<details class="yzdilekce"><summary>Başka üniversite için dilekçe taslağı</summary>
        <textarea rows="12" readonly id="yzDilekce" data-cevirme>${esc(r.dilekce)}</textarea>
        <button type="button" class="ghost mini" id="yzDilekceKopyala">Metni kopyala</button></details>` : ""}
      <div class="yzkaynak">Kaynak: ${esc(D.kaynak)}. Dersin yaz okulunda açılıp açılmayacağını,
        ücretini ve kontenjanını Öğrenci İşleri ilan eder.</div>`;
    const kop = $("#yzDilekceKopyala");
    if(kop) kop.addEventListener("click", async () => {
      try{ await navigator.clipboard.writeText($("#yzDilekce").value); say2("Dilekçe kopyalandı."); }
      catch(_){ $("#yzDilekce").select(); }
    });
  }catch(err){ hataBildir(null, err); }
}
function yazDisFormHTML(x){
  const d = x.dis || {};
  const ac = (k, v, ad) => `<option value="${k}"${v === k ? " selected" : ""}>${ad}</option>`;
  return `<div class="yzdis" data-yz-dis="${esc(x.course)}">
    <label>Üniversite <input type="text" data-yz-alan="uni" maxlength="80" value="${esc(d.uni || "")}"></label>
    <label>Ders kodu <input type="text" data-yz-alan="kod" maxlength="20" value="${esc(d.kod || "")}"></label>
    <label>Kredi <input type="number" data-yz-alan="kredi" min="0" max="20" step="0.5" value="${esc(d.kredi ?? "")}"></label>
    <label>Dil <select data-yz-alan="dil">${ac("tr", d.dil || "tr", "Türkçe")}${ac("en", d.dil, "İngilizce")}</select></label>
    <label>Tür <select data-yz-alan="tur">${ac("yurtici", d.tur || "yurtici", "Yurt içi")}${
      ac("arastirma", d.tur, "YÖK araştırma üniversitesi (4. sınıf)")}${ac("yurtdisi", d.tur, "Yurt dışı")}</select></label>
    <label class="tickbox"><input type="checkbox" data-yz-alan="taban"${d.tabanTamam ? " checked" : ""}>
      Programın taban puanı benimkine eşit ya da yüksek</label>
  </div>`;
}
function yazPlanDialog(){
  const {A, p} = yazPlanDurumu();
  if(!A){
    openDialog(`<h2>Yaz okulu planlayıcı</h2><div class="empty">Yol haritası olmadan aday ders
      çıkarılamamaktadır. Önce başarılan dersleri girin.</div>`);
    return;
  }
  yazPlanYaz(p);
  const secim = new Map(p.dersler.map(x => [x.course, x]));
  const satir = d => {
    const x = secim.get(d.course);
    const proje = /bitirme|tasar[ıi]m projesi|graduation|design project/i.test(d.name);
    return `<li class="yzaday${x ? " secili" : ""}">
      <label class="yzsec"><input type="checkbox" data-yz-sec="${esc(d.course)}"${x ? " checked" : ""}${proje ? " disabled" : ""}>
        <b class="mono">${esc(d.course)}</b> <span class="yzad">${esc(d.name)}</span>
        <span class="mono meta">${d.credits} kr</span></label>
      <span class="yzetiket">
        ${proje ? `<span class="chip">yazın alınamaz (md. 7/2)</span>` : ""}
        ${d.yazGecmisi ? `<span class="chip ok" title="Geçmiş OBS not dağılımı">yazın açılmış: ${esc(d.yazNe.join(", "))}</span>`
          : d.yazGecmisi === false ? `<span class="chip unknown">yaz kaydı yok</span>` : ""}
        ${d.onsart === "belirsiz" ? `<span class="chip unknown" title="Önşartı bahar notlarına bağlı">önşart bahara bağlı</span>` : ""}
      </span>
      ${x ? `<div class="radios yzyer" role="group" aria-label="${esc(d.course)} nerede">
          <button type="button" data-yz-yer="itu" data-ders="${esc(d.course)}" aria-pressed="${x.yer !== "dis"}">İTÜ</button>
          <button type="button" data-yz-yer="dis" data-ders="${esc(d.course)}" aria-pressed="${x.yer === "dis"}">Başka üniversite</button>
        </div>${x.yer === "dis" ? yazDisFormHTML(x) : ""}` : ""}
    </li>`;
  };
  openDialog(`
    <div class="eyebrow">${esc(A.etiket)}</div>
    <h2>Yaz okulu planlayıcı</h2>
    <p class="meta"><span>${esc(`Yol haritanızda sıradaki dönemlere yerleşen ${A.dersler.length} ders listelenmiştir.`)}</span>
      <span>Seçtikleriniz İTÜ Yaz Öğretimi Yönetmeliği'ne göre denetlenir. Plan yalnız bu cihazda saklanır.</span></p>
    <ul class="yzliste">${A.dersler.map(satir).join("") || `<li class="empty">Aday ders bulunmamaktadır.</li>`}</ul>
    <label class="yzonceki">Daha önce başka üniversiteden aldığım kredi
      <input type="number" id="yzOncekiDis" min="0" max="30" step="0.5" value="${esc(p.oncekiDis ?? 0)}"></label>
    <h3 class="dlgbolum">Denetim</h3>
    <div id="yzSonuc" aria-live="polite"></div>`);
  const govde = $("#detailBody");
  const kaydet = () => yazPlanYaz(p);
  govde.querySelectorAll("[data-yz-sec]").forEach(c => c.addEventListener("change", () => {
    const k = c.dataset.yzSec;
    if(c.checked){ if(!p.dersler.some(x => x.course === k)) p.dersler.push({course: k, yer: "itu"}); }
    else p.dersler = p.dersler.filter(x => x.course !== k);
    kaydet(); yazPlanDialog();
  }));
  govde.querySelectorAll("[data-yz-yer]").forEach(b => b.addEventListener("click", () => {
    const x = p.dersler.find(y => y.course === b.dataset.ders);
    if(!x) return;
    x.yer = b.dataset.yzYer;
    if(x.yer === "dis" && !x.dis) x.dis = {dil: b.dataset.ders.endsWith("E") ? "en" : "tr", tur: "yurtici"};
    kaydet(); yazPlanDialog();
  }));
  govde.querySelectorAll("[data-yz-dis]").forEach(f => {
    const x = p.dersler.find(y => y.course === f.dataset.yzDis);
    f.querySelectorAll("[data-yz-alan]").forEach(g => g.addEventListener("change", () => {
      const d = x.dis = x.dis || {};
      const a = g.dataset.yzAlan;
      /* İşaretsiz kutu "kontrol edilmedi" (null) demek, "düşük" değil. */
      if(a === "taban") d.tabanTamam = g.checked ? true : null;
      else if(a === "kredi") d.kredi = g.value === "" ? null : Number(g.value);
      else d[a] = g.value.trim();
      d.yurtdisi = d.tur === "yurtdisi";
      d.arastirma = d.tur === "arastirma";
      if(d.tabanTamam === undefined) d.tabanTamam = null;
      kaydet(); yazPlanDenetle();
    }));
  });
  const onceki = $("#yzOncekiDis");
  if(onceki) onceki.addEventListener("change", () => {
    p.oncekiDis = Math.max(0, Number(onceki.value) || 0); kaydet(); yazPlanDenetle();
  });
  yazPlanDenetle();
}

function renderRoadmap(){
  const sec = $("#roadmapSection"), T = DATA.roadmap;
  if(!sec) return;
  sec.hidden = !T;
  if(!T) return;
  if(T.noTranscript){
    $("#roadmapBody").innerHTML = `<div class="proj bilinmiyor"><b>Bitiş tahmini
      yapılamamaktadır.</b> <b class="mono">${T.donem}.</b> yarıyılda olduğunuz
      belirtilmiş, ancak başarılan dersler girilmemiştir. Bu durumda planın
      <b>tamamı</b> kalan ders olarak sayılacağından hatalı bir bitiş tarihi
      hesaplanır.${LIVE || window.__ITUCAP_API__ ? ` <button class="ghost"
      data-setup="plan" style="margin-left:8px">Dersleri girin</button>` : ""}</div>`;
    $("#roadmapBody").querySelectorAll("[data-setup]").forEach(b =>
      b.addEventListener("click", () => checklistDialog()));
    return;
  }
  const R = (YH_SENARYO && !T.error) ? YH_SENARYO : T;
  const body = $("#roadmapBody");
  if(R.error){
    body.innerHTML = `<div class="note ayarhata">Yol haritası oluşturulamadı:
      <span class="mono">${esc(R.error)}</span>. Aracın diğer bölümleri bu durumdan etkilenmez.</div>`;
    return;
  }
  const rolTag = (r) => r ? `<span class="tag ${r === "ANADAL" || r === "CAP"
    || r === "YANDAL" ? r : "PLAN_DISI"}">${esc(r === "PLAN_DISI" ? "plan dışı" : r)}</span>` : "";
  const programlar = (R.programs || []).map(p => {
    const gec = p.finish && p.nominal ? p.finish.index - p.nominal.index : null;
    return `<article class="yhprogram" data-role="${esc(p.role)}">
      <div class="eyebrow">${esc(p.label)}${p.program ? " · " + esc(p.program) : ""}</div>
      <div class="yhbitis">${p.remaining === 0 ? "tamamlanmış"
        : (p.finish ? esc(p.finish.label) : p.jointDegree ? "tahmin edilmedi" : "hesaplanamadı")}</div>
      ${p.jointDegree ? `<div class="yhalt"><span class="uyari">ortak program (UOLP ·
        ${esc(p.jointDegree)})</span> — ortak üniversitedeki dönemler veride bulunmamaktadır;
        sıralama yalnızca İTÜ dersleri içindir</div>` : ""}
      <div class="yhalt">${p.remaining ? `tahmini bitiş · ${p.remaining} ders,
        <span class="mono">${p.remainingCredits}</span> kredi${p.remainingEcts > 0
          ? `, ${p.remainingEctsUnknown ? "en az " : ""}<span class="mono">${p.remainingEcts}</span> AKTS`
          : ""} kaldı` : "kalan ders bulunmamaktadır"}${
        p.unplaced ? ` · <span class="uyari">${p.unplaced} ders yerleşmedi</span>` : ""}${
        p.externalAssumed ? ` · <span class="uyari">${p.externalAssumed} dersin dış önşartı
          varsayıldı</span>` : ""}</div>
      ${gec === null ? "" : (gec > 0
        ? `<div class="yhgec">plandaki bitişten ${gec} dönem geç
             (${esc(p.nominal.label)})</div>`
        : `<div class="yhzamaninda">plandaki bitişle aynı ✓</div>`)}
      ${yariyilSatiri(p, R.maxDuration)}
      ${R === T ? "" : senaryoFarki(p, T)}
    </article>`;
  }).join("");
  /* ★★ Faz 185 — statik sitede bu iki hesap görünüm açılınca yapılıyor
     (`yolEtkiOto`); o sürede yerinde "hesaplanıyor" yazıyor. */
  const etkiBekliyor = R === T && T.whatIfPending;
  const etkiNotu = etkiBekliyor
    ? `<div class="note yhsimdi yhetkibekle" role="status">Bu dönem alınırsa bitişi
        değiştirecek dersler ve yaz okulu seçenekleri hesaplanıyor…</div>`
    : (R === T && YOL_ETKI.harita === T && YOL_ETKI.hata
      ? `<div class="meta yhetkihata">Bu dönem alınacak ders ve yaz okulu önerileri
          hesaplanamadı: ${esc(YOL_ETKI.hata)}</div>` : "");
  const simdi = (R.takeNow || []).length ? `<div class="note yhsimdi">
      <b>Bu dönem alınması bitişi değiştirecek ${R.takeNow.length > 1 ? "dersler" : "ders"}</b>
      ${R.takeNow.map(x => `<div class="yhsatir"><b class="mono">${esc(x.course)}</b>
        <span>${esc(x.name)}</span>${x.swap ? "" : ` — bu dönem alınırsa ${x.gains.map(g =>
          `<span>${esc(g.label)} <b>${g.terms} dönem erken</b> biter
           (${esc(g.finish.label)})</span>`).join(", ")}`}${x.overLoad && !x.swap ? (x.drop
          ? ` <span class="uyari">· yük sınırı aşılmaktadır</span> — <b class="mono">${
              esc(x.drop.course)}</b> çıkarılırsa ${x.drop.lossTerms
              ? `kazancın <b>${x.drop.lossTerms} dönemi</b> kaybedilir`
              : "kazanç <b>korunur</b>"} (çıkarılan ders sonraki dönemlere yerleştirilir)`
          : ` <span class="uyari">· yük sınırı aşılmaktadır; tek bir dersin çıkarılması
              yeterli değildir veya ÇAP tabanını bozmaktadır</span>`) : ""}${yhTakas(x)}
        <span class="yhdugmeler">${x.swap && x.swap.replaces.length === 1
          ? `<button class="ghost mini" data-dene="${esc(x.course)}"
            data-cikar="${esc(x.swap.replaces[0])}">${esc(x.swap.replaces[0])} yerine dene</button>` : ""}${
          x.drop && !x.swap ? `<button class="ghost mini" data-dene="${esc(x.course)}"
            data-cikar="${esc(x.drop.course)}">${esc(x.drop.course)} çıkarılarak dene</button>` : ""}
        <button class="ghost mini" data-dene="${esc(x.course)}">Programda dene</button></span></div>`).join("")}
      <div class="meta" style="margin-top:6px">Yalnızca bütün şubeleri çakışan dersler
        (kesin çakışma) hesaplanmıştır; "Programda dene" seçeneği şubeleri ve çıkarılacak dersi gösterir.</div></div>` : "";
  /* ★★ FAZ 58 — YAZ OKULU. Geçmişte yazın GERÇEKTEN açılmış ders (not
     dağılımı) ilk yazda alınırsa bitiş değişiyor mu. Düğme yok: yaz okulu
     bu dönemin programına eklenemez; kararın ne kazandırdığını söylüyoruz. */
  const yaz = (R.summerGains || []).length ? `<div class="note yhyaz">
      <b>Yaz okulu seçeneği</b>
      ${R.summerGains.map(x => `<div class="yhsatir"><b class="mono">${esc(x.course)}</b>
        <span>${esc(x.name)}</span> — ${x.history.map(h => `${esc(h.label)}'da açıldı
          (<span class="mono">${h.n}</span> öğrenci)`).join(", ")}; <b>${esc(x.term)}</b>
        döneminde alınırsa ${x.gains.map(g => `${esc(g.label)} <b>${g.terms} dönem erken</b> biter
          (${esc(g.finish.label)})`).join(", ")}</div>`).join("")}
      <div class="meta" style="margin-top:6px">Dersin geçen yaz açılmış olması bu yaz da
        açılacağı anlamına gelmez; yaz okulunun ücreti, kontenjanı ve kredi sınırı bu
        hesaba dahil değildir.</div>
    </div>` : "";
  /* ★ Faz 137 — varsayımlar hâlâ planın ÜSTÜNDE (Faz 57: okunmadan
     geçilmesin), ama 10 maddelik bir duvar olarak değil. Açıkta: planın
     tahmin olduğu, üç temel varsayım ve ⚠ uyarılar (bu öğrenciye özel veri
     eksikleri). Maddelerin tamamı katlı. Üç temel varsayım motorun HER
     zaman döndürdüğü maddeler (test tutuyor). */
  const tumV = R.assumptions || [], uyariV = tumV.filter(a => a.startsWith("⚠"));
  const varsayim = `<div class="note yhvarsayim"><b>Bu plan bir tahmindir.</b> Her dersin
      ilk denemede geçileceği ve her dönem en çok <b class="mono">${R.maxLoad}</b> kredi
      alınacağı varsayılmıştır; kontenjan ve yaz okulu hesaba katılmamıştır.
      ${uyariV.length ? `<ul class="yhvuyari">${uyariV.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
      <details class="yhvtum"><summary>Hesaplama varsayımları (${tumV.length})</summary>
      <ul>${tumV.map(a => `<li>${esc(a)}</li>`).join("")}</ul></details></div>`;
  const zincir = (R.longest || []).length > 1 ? `<div class="yhzincir">En uzun önşart
      zinciri: ${R.longest.map(c => `<b class="mono">${esc(c)}</b>`).join(" → ")} —
      bu zincir en az <b>${R.longest.length} dönem</b> sürer.</div>` : "";
  /* Faz 83 — "geçmişte" etiketinin ne olduğu, kartların hemen üstünde. */
  const gecmisAciklama = (R.terms || []).some(t => !t.current && t.items.some(i => (i.past || []).length))
    ? `<div class="meta yhgecmisnot">“geçmişte”: dersin OBS not dağılımında göründüğü dönemler
        (parantezde not alan öğrenci sayısı). Doğruluğu belirsizdir; dersin ileride aynı
        dönemlerde açılacağı kesin değildir.</div>` : "";
  /* Faz 137 — sütun sayısı dengeli: 6 dönem 4+2 değil 3+3 (`--yhkol4` en
     çok dört sütun sığan genişlik, `--yhkol3` üç). */
  const nD = (R.terms || []).length, kol = m => nD ? Math.ceil(nD / Math.ceil(nD / m)) : m;
  const donemler = `<h3 class="yhbolum">Dönem planı</h3>` + gecmisAciklama
    + `<div class="yhdonemler" style="--yhkol4:${kol(4)};--yhkol3:${kol(3)}">${(R.terms || []).map(t => `
    <section class="yhdonem${t.current ? " simdi" : ""}${t.summer ? " yaz" : ""}${
      t.items.length ? "" : " bos"}${t.skipped ? " atlandi" : ""}">
      <h3><span>${esc(t.label)}</span>${t.current
        ? '<span class="chip credit">bu dönem</span>'
        : t.summer ? `<span class="chip">${t.plannedSummer ? "planlı yaz okulu" : "yaz okulu"}</span>` : ""}</h3>
      <div class="yhkredi"><span class="mono">${t.credits}</span> kredi${yhAkts(t)}${
        t.current ? ` · ${esc(R.source || "")}` : ""}</div>
      ${!t.current && t.timeCheck ? `<div class="yhsaat">≈ <span class="mono">${
        Math.round((t.weeklyMinutes || 0) / 60)}</span> sa/hafta ders${t.items.length
        ? (t.timeCheck === "var"
            ? ` · <span class="ok">bu dönemin şube saatleriyle çakışmasız program kurulabiliyor</span>`
            : t.timeCheck === "onceki"
            /* ★ Faz 147 — öbür mevsim: geçen yılın arşivlenmiş şube saatleri. */
            ? ` · <span class="ok" title="Bu yarıyılın şubeleri henüz ilan edilmedi; ders saatlerinin yıldan yıla korunduğu varsayıldı">${
                esc(t.timeSource || "geçen yılın")} şube saatleriyle çakışmasız program kurulabiliyor</span>`
            : ` · <span title="Bu yarıyılın ders saatleri henüz bilinmemektedir">saatler bilinmiyor; yalnız haftalık saat denetlendi</span>`)
        : ""}</div>` : ""}
      ${yhOlasiDugme(t)}
      ${yhZorluk(t)}
      ${(t.timeDeferred || []).length ? `<div class="yhuyari">Saat çakışması nedeniyle bu döneme
        konamadı: ${t.timeDeferred.map(k => {
          /* Faz 121 — neyle çakıştığı (bütün şubeleri çakışan ders). */
          const r = (t.timeDeferredWith || {})[k];
          return `<span class="mono">${esc(k)}</span>${r && r.length
            ? ` (${r.map(esc).join(", ")} ile aynı saatte)` : ""}`;
        }).join(", ")}</div>` : ""}
      ${(t.hardDeferred || []).length ? `<div class="yhuyari">Dönem başına zor ders
        sınırı nedeniyle sonraki döneme bırakıldı:
        <span class="mono">${t.hardDeferred.map(esc).join(", ")}</span></div>` : ""}
      ${(t.hourDeferred || []).length ? `<div class="yhuyari">Haftalık boş saat
        (meşgul saatler dışında) yetmediğinden bu döneme konamadı:
        <span class="mono">${t.hourDeferred.map(esc).join(", ")}</span></div>` : ""}
      ${(t.pinIssues || []).map(m => `<div class="yhuyari">${esc(m)}</div>`).join("")}
      ${t.floorGap ? `<div class="yhuyari">ÇAP yarıyıl tabanına
        <span class="mono">${t.floorGap}</span> kredi eksik; bu dönemde alınabilecek
        yeterli ÇAP dersi bulunmamaktadır</div>` : ""}
      ${t.skipped && t.items.length ? `<div class="meta">Değişim dönemi: aşağıdaki dersler
        öğrenim anlaşmasından tanınacak sayılmıştır.</div>` : ""}
      ${t.items.length ? `<ul>${t.items.map(i => `<li>
          <b class="mono">${esc(i.course || i.pool)}</b>${(i.roles || []).map(rolTag).join("")}
          <span class="mono" style="color:var(--ink-3)"> · ${i.credits} kr${
            i.ects ? ` · ${i.ects} AKTS` : ""}</span>
          ${i.difficulty ? zorlukRozet(i.difficulty) : ""}
          ${i.course && i.name ? `<span class="yhad">${esc(i.name)}</span>` : ""}
          ${i.pool ? `<span class="yhad">seçmeli havuz — ders seçimi öğrenciye aittir</span>` : ""}
          ${t.plannedSummer && i.summerVerified === false ? `<span class="yhad uyari"
            title="Geçmiş OBS not dağılımında bu dersin yaz okulu kaydı bulunmamaktadır; açılacağı kesin değildir"
            >yaz okulu kaydı yok</span>` : ""}
          ${!t.current && !i.exchange && i.course && !i.season && !i.seasonSource ? `<span class="yhad uyari"
            title="Hiçbir planda ve geçmiş dağılımda bulunamadı; her dönem açıldığı varsayıldı"
            >mevsimi bilinmiyor</span>` : ""}
          ${i.seasonSource === "gecmis" ? `<span class="yhad"
            title="Planlarda bulunmamaktadır; geçmiş not dağılımında sınıf açılan yarıyıl esas alındı"
            >mevsimi geçmiş dönemlerden</span>` : ""}
          ${i.seasonSource === "onceki" ? `<span class="yhad"
            title="Planlarda bulunmamaktadır; bu dönemin ve geçen yılın öbür yarıyılının şubelerine bakıldı"
            >${i.season ? `yalnız ${i.season === "10" ? "Güz'de" : "Bahar'da"} açılıyor` : "iki yarıyılda da açılıyor"} (şubelerden)</span>` : ""}
          ${i.alsoSeasonSource === "onceki" ? `<span class="yhad"
            title="Plan farklı bir yarıyıl belirtmektedir; geçen yıl bu yarıyılda da şubesi vardı"
            >geçen yıl ${i.alsoSeason === "10" ? "Güz'de" : "Bahar'da"} da açıldı</span>` : ""}
          ${i.alsoSeasonSource === "gecmis" ? `<span class="yhad"
            title="Plan farklı bir yarıyıl belirtmektedir; ders geçmişte bu yarıyılda da açılmıştır"
            >geçmişte ${i.alsoSeason === "10" ? "Güz'de" : "Bahar'da"} da verildi</span>` : ""}
          ${i.unparsed ? `<span class="yhad uyari">önşartı okunamadı; danışmanınıza danışınız</span>` : ""}
          ${(i.externalPrereq || []).length ? `<span class="yhad uyari"
            title="Bu dersin önşartı planlarda bulunmamaktadır; önşartın sağlandığı veya muafiyet olduğu varsayıldı"
            >önşart varsayıldı: ${i.externalPrereq.slice(0, 2).map(esc).join(", ")}</span>` : ""}
          ${i.pinned ? `<span class="yhad yhsabitnot">elle bu döneme sabitlendi${
            (i.pinIssues || []).length ? "" : "; koşulları sağlanmaktadır"}</span>` : ""}
          ${(i.pinIssues || []).map(m => `<span class="yhad uyari">${esc(m)}</span>`).join("")}
          ${i.exchange ? `<span class="yhad yhdegisimnot">değişimde: ${esc(i.exchange.name)}${
            i.exchange.ects ? ` · <span class="mono">${i.exchange.ects}</span> AKTS` : ""}</span>` : ""}
          ${!t.current && !t.summer && !t.skipped && i.course ? yhSabitSecimi(T, i.course) : ""}
          ${!t.current && (i.past || []).length ? `<span class="yhad gecmis"
            title="OBS not dağılımına göre; kesin değildir">geçmişte: ${i.past.slice(0, 4).map(g =>
              `${esc(kisaDonem(g.label))} <span class="mono">(${g.n})</span>`).join(" · ")}</span>` : ""}
        </li>`).join("")}</ul>`
        : t.skipped ? `<div class="empty">Boş bırakılan dönem (Erasmus, staj veya izin);
            bu dönemde İTÜ dersi planlanmamıştır.</div>`
        : `<div class="empty">Bu döneme yerleştirilen ders bulunmamaktadır; kalan dersler
            bu yarıyılda açılmamakta veya önşartları henüz tamamlanmamaktadır.</div>`}
    </section>`).join("")}</div>`;
  const kalan = (R.unplaced || []).length ? `<div class="note" style="margin-top:14px">
      <b>${R.unplaced.length} ders yerleştirilemedi</b>; bu nedenle bitiş hesaplanamamıştır:
      ${R.unplaced.map(u => `<div><b class="mono">${esc(u.course || u.pool)}</b>
        <span class="meta">${esc(u.reason)}</span>${u.course && yhSabitler(T)[u.course]
          ? ` <button class="ghost mini" data-sabit-kaldir="${esc(u.course)}">sabiti kaldır</button>`
          : ""}</div>`).join("")}</div>` : "";
  const serit = R === T ? "" : `<div class="note yhseritsenaryo" role="status">
      <b>Senaryo görüntülenmektedir (kaydedilmedi).</b> ${[
        R.scenario.maxLoad !== T.maxLoad ? `dönem başına en çok <b class="mono">${
          R.scenario.maxLoad}</b> kredi${yukSarti(R.scenario, T.loadLimit || T.maxLoad)}` : "",
        R.scenario.empty.length ? `boş: ${(R.terms || []).filter(t => t.skipped)
          .map(t => esc(t.label)).join(", ")}` : "",
        R.scenario.hardMax ? `dönem başına en çok <b class="mono">${
          R.scenario.hardMax}</b> zor ders` : "",
        (R.scenario.plannedSummers || []).length ? `planlı yaz: ${(R.terms || []).filter(t => t.plannedSummer)
          .map(t => esc(t.label)).join(", ") || R.scenario.plannedSummers.map(esc).join(", ")}` : ""].filter(Boolean).join(" · ")}
      <button class="ghost mini" id="yhSenaryoKapat">Mevcut plana dön</button></div>`;
  /* ★ Faz 137 — PLAN ÖNE. Eskiden dönem kartları yaz okulu, kalma riski ve
     varsayım kutularının altındaydı: masaüstünde ~1500px, telefonda ~3400px
     aşağıda. Şimdi: bitiş kartları → bu dönem alınacak ders (kayıt
     kararı) → varsayımlar (Faz 57: planın üstünde) → PLAN → "ya şöyle
     olursa" kutuları (yaz okulu, kalma riski). */
  const stajKalan = typeof stajKalanGun === "function" ? stajKalanGun() : 0;
  const stajUyari = ((R.summerInternshipNote || (R.scenario && (R.scenario.plannedSummers || []).length)) && stajKalan > 0)
    ? `<div class="note yhstajnot"><b>Yaz okulu ve staj çakışma uyarısı:</b>
         Planınızda yaz okulu dönemi yer alıyor ve henüz <span class="mono">${stajKalan}</span> iş günü
         zorunlu stajınız bulunuyor. İTÜ yaz okulu (~7 hafta) ile 20+ iş günlük kesintisiz
         staj dönemi yaz takviminde çakışabilir.</div>` : "";
  const er = DATA.credits && DATA.credits.englishRatio;
  const ingProjUyarilar = (er && er.mode === "yuzde30" && er.totalCredits)
    ? (R.programs || []).map(p => p.englishProjected)
      .filter(Boolean)
      .map(e => {
        const toplamIng = er.englishDone + Number(e.plannedFuture || 0);
        const oran = Math.round(1000 * toplamIng / er.totalCredits) / 10;
        const eksik = er.targetCredits ? Math.max(0, Math.round((er.targetCredits - toplamIng) * 10) / 10) : 0;
        if(eksik <= 0) return "";
        return `<div class="note yhstajnot"><b>%30 İngilizce kredi öngörüsü:</b>
          Planlanan İngilizce derslerle toplam oran <b class="mono">%${oran}</b> seviyesine ulaşmaktadır
          (%30 sınırı için en az <span class="mono">${eksik}</span> kredi daha İngilizce ders seçmeniz gerekir).</div>`;
      }).join("")
    : "";
  body.innerHTML = `${yhOncelikPaneli(T, R)}${yhSenaryoPaneli(T)}${serit}<div class="yhprogramlar">${programlar}</div>${
    etkiNotu}${simdi}${varsayim}${stajUyari}${ingProjUyarilar}${zincir}${donemler}${kalan}${yhDegisimPaneli(T)}${yaz || kalmaHesaplanabilir()
      ? `<h3 class="yhbolum">Bitişi değiştirebilecek durumlar</h3>` : ""}${yaz}<div data-kalma="yh">${kalmaPanelIcerik()}</div>`;
  kalmaBagla(); kalmaOto();        // Faz 75
  yolEtkiOto();                    // Faz 185
  yhDegisimBagla(body);            // Faz 169
  const yuk = $("#yhYuk");
  if(yuk) yuk.addEventListener("change", () => {
    const v = Number(String(yuk.value).replace(",", "."));
    if(!yuk.value || !isFinite(v) || v < 1 || v > 60 || Math.round(v * 2) !== v * 2){
      const d = $("#yhSenaryoDurum");
      if(d) d.textContent = "1 ile 60 arasında, tam ya da buçuklu bir kredi değeri giriniz.";
      yuk.setAttribute("aria-invalid", "true");
      return;
    }
    yuk.removeAttribute("aria-invalid");
    yhAyar().maxLoad = v; yhSenaryoKur();
  });
  const zorSec = $("#yhZor");
  if(zorSec) zorSec.addEventListener("change", () => { yhAyar().zor = +zorSec.value; yhSenaryoKur(); });
  /* ★ Faz 158 — dönemin olası haftalık programı. */
  body.querySelectorAll("[data-olasi]").forEach(b => b.addEventListener("click", () => {
    const t = (R.terms || []).find(x => x.code === b.dataset.olasi);
    if(t) olasiProgramDialog(t, b);
  }));
  /* ★ Faz 149 — dersi bir döneme sabitle / sabiti kaldır. */
  body.querySelectorAll("select.yhsabit").forEach(sec => sec.addEventListener("change",
    () => yhSabitKaydet(sec.dataset.sabit, sec.value, sec)));
  body.querySelectorAll("[data-sabit-kaldir]").forEach(b => b.addEventListener("click",
    () => yhSabitKaydet(b.dataset.sabitKaldir, "", b)));
  const bosKaydet = $("#yhBosKaydet");
  if(bosKaydet) bosKaydet.addEventListener("click", async () => {
    const geri = dugmeMesgul(bosKaydet, "kaydediliyor…");
    try{
      const kodlar = yhBosKodlari(DATA.roadmap, yhAyar().bos);
      YH_AYAR = null; YH_SENARYO = null;                 // yeni tabanla yeniden başla
      applyState(await api("/api/bosdonem", {kodlar}));
      say2(kodlar.length ? "Boş dönemler kaydedildi; harita yeniden kuruldu"
                         : "Boş dönemler kaldırıldı");
    }catch(err){ geri(); hataBildir(bosKaydet, err); }
  });
  [["#yhYukKaydet", () => yhAyar().maxLoad], ["#yhYukSifirla", () => 0]].forEach(([id, deger]) => {
    const b = $(id);
    if(b) b.addEventListener("click", async () => {
      const geri = dugmeMesgul(b, "kaydediliyor…");
      try{ applyState(await api("/api/yolyuk", {kredi: deger()})); }
      catch(err){ geri(); hataBildir(b, err); }
    });
  });
  body.querySelectorAll("[data-oncelik]").forEach(b => b.addEventListener("click", async () => {
    if(b.getAttribute("aria-pressed") === "true") return;
    const geri = dugmeMesgul(b, "hesaplanıyor…");
    try{ applyState(await api("/api/yolonceligi", {oncelik: b.dataset.oncelik})); }
    catch(err){ geri(); hataBildir(b, err); }
  }));
  body.querySelectorAll("[data-bos]").forEach(b => b.addEventListener("click", () => {
    const A = yhAyar(), i = +b.dataset.bos;
    if(A.bos.has(i)) A.bos.delete(i); else A.bos.add(i);
    yhSenaryoKur();
  }));
  const yzBtn = body.querySelector("#yazPlanBtn");      // Faz 197
  if(yzBtn) yzBtn.addEventListener("click", yazPlanDialog);
  body.querySelectorAll("[data-yaz]").forEach(b => b.addEventListener("click", () => {
    const A = yhAyar(), kod = b.dataset.yaz;
    if(A.yaz.has(kod)) A.yaz.delete(kod); else A.yaz.add(kod);
    yhSenaryoKur();
  }));
  const kapat = $("#yhSenaryoKapat");
  if(kapat) kapat.addEventListener("click", () => { YH_AYAR = null; YH_SENARYO = null; renderRoadmap(); });
  body.querySelectorAll("[data-dene]").forEach(b => b.addEventListener("click", () => {
    gorunumAc("schedSection", true);
    /* Çıkarma önerisi: önce çıkar (geri alınabilir), sonra şube seçimi. */
    if(b.dataset.cikar && sel.some(x => x.course === b.dataset.cikar))
      removeCourse(b.dataset.cikar);
    addDialog(b.dataset.dene);
  }));
}

/* ★★ Sayfa içi bölüm bağlantıları da GÖRÜNÜM AÇAR (Faz 46).
   Metin içinde "Darboğaz bölümünde ayrıntı" gibi bağlantılar var; eskiden
   o bölüme kaydırıyorlardı. Görünüm kipinde kaydırmak hiçbir şey yapmaz —
   hedef bölüm kapalı. Bağlantıyı çalışmaz bırakmak, Faz 25'te ve 44'te
   ölçtüğümüz "gizlenen şey yok sayılır" hatasının aynısı olurdu. */
addEventListener("click", ev => {
  const a = ev.target.closest && ev.target.closest('a[href^="#"]:not([data-gorunum])');
  if(!a) return;
  const id = a.getAttribute("href").slice(1);
  if(!SECTIONS.some(([x]) => x === id)) return;
  ev.preventDefault();
  gorunumAc(id, true);
});

/* ★★ FAZ 51 — AÇIKLAMAYA DOKUNMA. `title` dokunmatik ekranda hiç
   görünmüyor; ölçüldü, 24 gerçek açıklama telefonda ulaşılmazdı.
   ⚠️ YAKALAMA evresinde (`true`) ve `stopPropagation` ile: bu rozetlerin
   çoğu tıklanabilir bir SATIRIN içinde duruyor; yakalamasaydık dokunuş
   satırın penceresini açar, açıklama yine okunmazdı.
   ⚠️ Öğelere `tabindex`/`role` EKLENMİYOR: ekran okuyucu `title`ı zaten
   açıklama olarak okuyor, 24 yeni durak eklemek onun için gürültü olurdu.
   Eklenen tek şey, dokunmatikteki okuma yolu. */
addEventListener("click", ev => {
  const e = ev.target.closest &&
    ev.target.closest(".chip[title], .cat[title], .stale[title], .aciklamali[title]");
  if(!e) return;
  const t = (e.getAttribute("title") || "").replace(/\s+/g, " ").trim();
  if(!t) return;
  ev.preventDefault();
  ev.stopPropagation();
  say2(t);
}, true);

/* Rayda sayı: "kaç aday", "kaç engel". Bölüme girmeden büyüklüğü görünsün —
   eskiden bunu öğrenmenin tek yolu oraya kaydırmaktı.
   ⚠️ Uydurma sayı yok: sayamadığımız bölümde hiçbir şey yazmıyor. */
function raySayilari(){
  const yaz = (id, n) => {
    const el = document.querySelector(`.raysayi[data-sayi="${id}"]`);
    if(el) el.textContent = n == null ? "" : String(n);
  };
  yaz("candSection", (M().candidates || []).length || null);
  yaz("blockSection", (DATA.blockers || []).length || null);
  yaz("changeSection", (DATA.changes || []).length || null);
  yaz("savedSection", ((DATA.savedPicks && DATA.savedPicks.picks) || []).length || null);
  if(typeof calismaToplamDosyaSayisi === "function")
    yaz("calismaSection", calismaToplamDosyaSayisi() || null);
  const bugunIso = gunKodu(new Date());
  yaz("takvimSection", kisiselTarihler().filter(k => !k.done && k.date >= bugunIso).length || null);
}

const BASVURU_KINDS = [["cap", "Çift anadal", "ÇAP planları"],
                       ["yandal", "Yandal", "Yandal planları"]];
const YATAY_KINDS = [...BASVURU_KINDS, ["yatay", "Yatay geçiş", "Kurum içi yatay geçiş simülatörü"]];
let yatayArama = "";

/* ★ Faz 84 — Kredi penceresi değerlendirilemediğinde (transkript yok) beyan
   edilen dönem yine bir şey söylüyor: pencere 30 krediden (2. sınıf, 3.
   yarıyıl) açılıyor. Yalnız BİLGİ — transfer/intibak öğrencisinin kredisi
   dönemden fazla olabilir, o yüzden ✗ değil. */
function basvuruDonemNotu(s){
  const k = (s.checks || []).find(c => c.key === "kredi_penceresi");
  if(!k || k.ok !== null || !DATA.donem || DATA.donem >= 3) return "";
  return `başvuru penceresi genellikle 3. yarıyıldan (30 kredi) itibaren açılır; şu an ${DATA.donem}. dönemdesiniz`;
}

/* Sayfada duran KISA hâl: iki satır, her birinde pencereyi açan düğme.
   Ayrıntı (şartlar + program tablosu) pencerede — dönemde birkaç kez
   bakılan bir şey sayfanın en uzun bölümü olmamalı. */
function renderBasvuru(){
  const all = DATA.basvuru;
  const yg = DATA.yatayGecis;
  const sec = $("#basvuruSection");
  if((!all && !yg) || !sec) return;
  const satirlar = all ? BASVURU_KINDS.filter(([k]) => all[k]).map(([k, lbl, btn]) => {
    const s = all[k];
    const iyi = s.eligible;
    /* ★ Faz 84 — HİÇBİR şart değerlendirilemiyorsa (transkript yok) "✓
       denetlenebilen şartlar sağlanmaktadır" boş bir doğruydu: gerçek sitede
       1. dönemdeki, dersi girilmemiş öğrenci ÇAP için yeşil onay görüyordu.
       Bilinmeyen, bilinen gibi gösterilmez — işaret nötr, metin nedenini söylüyor. */
    const bilinen = (s.checks || []).filter(c => c.ok !== null).length;
    const belirsiz = iyi && !bilinen;
    const durum = !iyi ? "bir şart sağlanmamaktadır"
      : belirsiz ? `şartlar değerlendirilememektedir${DATA.load && DATA.load.noTranscript
          ? " (başarılan dersler girilmemiştir)" : ""}${basvuruDonemNotu(s) ? " · " + basvuruDonemNotu(s) : ""}`
      : s.unknownCount ? `denetlenebilen şartlar sağlanmaktadır · ${s.unknownCount} şart bu araçla denetlenemez`
      : "denetlenebilen tüm şartlar sağlanmaktadır";
    const sayi = s.planTypeAvailable === false ? "OBS'de plan yayımlanmamıştır"
      : s.optionCount ? `${s.optionCount} program açık` : "uygun plan bulunmamaktadır";
    return `<div class="basvuruitem">
      <span class="mark" style="color:${belirsiz ? "var(--ink-3)" : iyi ? "var(--ok)" : "var(--danger)"}"
        >${belirsiz ? "—" : iyi ? "✓" : "✗"}</span>
      <span class="what"><b>${lbl}</b><span class="why">${esc(durum)} · ${esc(sayi)}</span></span>
      <button class="ghost" data-k="${k}">${btn}</button></div>`;
  }).join("") : "";
  const yataySum = $("#yataySummary");
  let yatayHTML = "";
  if(yg){
    const iyi = yg.eligible;
    const bilinen = (yg.checks || []).filter(c => c.ok !== null).length;
    const belirsiz = iyi && !bilinen;
    const durum = !iyi ? "bir şart sağlanmamaktadır"
      : belirsiz ? `şartlar değerlendirilememektedir${DATA.load && DATA.load.noTranscript
          ? " (başarılan dersler girilmemiştir)" : ""}`
      : yg.unknownCount ? `denetlenebilen şartlar sağlanmaktadır · ${yg.unknownCount} şart bu araçla denetlenemez`
      : "denetlenebilen tüm şartlar sağlanmaktadır";
    const sayi = yg.optionCount ? `${yg.optionCount} lisans programı tarandı` : "uygun program bulunmamaktadır";
    yatayHTML = `<div class="basvuruitem yatayozet">
      <span class="yataymark" style="color:${belirsiz ? "var(--ink-3)" : iyi ? "var(--ok)" : "var(--danger)"}"
        >${belirsiz ? "—" : iyi ? "✓" : "✗"}</span>
      <span class="what"><b>Kurum içi yatay geçiş</b><span class="why">${esc(durum)} · ${esc(sayi)}</span></span>
      <button class="ghost" type="button" id="yatayAcBtn">Simülatörü aç</button></div>`;
  }
  if(!satirlar && !yatayHTML){
    sec.hidden = true;
    if(yataySum) yataySum.innerHTML = "";
    return;
  }
  sec.hidden = false;
  $("#basvuruSummary").innerHTML = satirlar;
  $("#basvuruSummary").querySelectorAll("button[data-k]").forEach(b =>
    b.addEventListener("click", () => openBasvuru(b.dataset.k)));
  if(yataySum){
    yataySum.innerHTML = yatayHTML;
    const yBtn = $("#yatayAcBtn");
    if(yBtn) yBtn.addEventListener("click", () => openBasvuru("yatay"));
  }
}

function openBasvuru(kind){
  basvuruKind = kind || basvuruKind;
  renderBasvuruBody();
  pencereAdiVer($("#basvuruDlg"));                  /* Faz 51 */
  $("#basvuruDlg").showModal();
}

function yatayGerekenDonemGno(hedef, donemKredi, yg){
  const gno = Number(yg && yg.gpa);
  const gKredi = Number(yg && yg.gpaCredits);
  const gPuan = isFinite(Number(yg && yg.gpaPoints)) ? Number(yg.gpaPoints) : (gno * gKredi);
  const dKredi = Number(donemKredi);
  if(!isFinite(gno) || !isFinite(gKredi) || gKredi <= 0 || !isFinite(dKredi) || dKredi <= 0) return null;
  const req = ((hedef * (gKredi + dKredi)) - gPuan) / dKredi;
  return {
    target: hedef,
    requiredTermGpa: Math.round(req * 100) / 100,
    alreadyMet: gno >= hedef - 1e-9,
    achievable: req <= 4.0 + 1e-9,
  };
}

function renderYatayBody(y){
  if(!y){ $("#basvuruBody").innerHTML = `<div class="empty">veri yok</div>`; return; }
  const mark = c => c.ok === null ? "—" : (c.ok ? "✓" : "✗");
  const color = c => c.ok === null ? "var(--ink-3)"
    : (c.ok ? "var(--ok)" : "var(--danger)");
  const checks = (y.checks || []).map(c => `
    <div class="blockitem" style="border-left:5px solid ${color(c)}">
      <b style="color:${color(c)}">${mark(c)}</b> ${esc(c.label)}
      <div class="why">${esc(c.detail)}${c.source
        ? ` <span style="opacity:.7">· ${esc(c.source)}</span>` : ""}</div>
    </div>`).join("");
  const verdict = !y.eligible
    ? `<b style="color:var(--danger)">Bilinen yatay geçiş şartlarından en az biri şu anda sağlanmamaktadır.</b>`
    : !(y.checks || []).some(c => c.ok !== null)
      ? `<b>Şartların hiçbiri değerlendirilememektedir.</b> Başarılan dersler girildiğinde GNO şartı hesaplanır.`
      : y.unknownCount
        ? `<b style="color:var(--ok)">Denetlenebilen şartlar sağlanmaktadır.</b> ÖSYM yerleştirme puanı, kontenjan sıralaması ve İngilizce yeterlik belgesi kurum tarafından ayrıca doğrulanır (yukarıda “—”).`
        : `<b style="color:var(--ok)">Denetlenebilen tüm şartlar sağlanmaktadır.</b>`;
  const kokKod = c => String(c || "").toUpperCase().replace(/E$/, "");
  const anadalKok = kokKod(y.anadal);

  const tabloCiz = (filtre) => {
    const q = String(filtre || "").trim().toLocaleLowerCase("tr");
    const liste = (y.options || []).filter(o => !q
      || String(o.code || "").toLocaleLowerCase("tr").includes(q)
      || String(o.name || "").toLocaleLowerCase("tr").includes(q)
      || (o.already || []).some(c => c.toLocaleLowerCase("tr").includes(q)));
    if(!liste.length) return `<div class="empty">Aramaya uyan lisans programı bulunamadı.</div>`;
    return `<div style="overflow-x:auto"><table class="list">
      <thead><tr><th>Kod</th><th>Program</th><th>Dil</th><th>Sayılan ders</th><th>Transfer kredi</th><th>Plan yuvası</th></tr></thead>
      <tbody>${liste.slice(0, 80).map(o => {
        const kod = String(o.code || "").toUpperCase();
        const dilEsi = anadalKok && kokKod(kod) === anadalKok && kod !== String(y.anadal || "").toUpperCase();
        return `<tr>
          <td class="mono"><b>${esc(o.code)}</b>${dilEsi ? ` <span class="chip">dil eşi</span>` : ""}</td>
          <td>${o.name ? esc(o.name) : `<span style="color:var(--ink-3)">(adı katalogda yok)</span>`}${
            o.estimatedTermsLeft ? `<div class="why">tahmini kalan: ${o.estimatedTermsLeft} dönem</div>` : ""}</td>
          <td><span class="chip">${kod.endsWith("E") ? "%100 EN" : "%30 EN"}</span></td>
          <td class="mono">${o.alreadyCount ? `<b style="color:var(--ok)">${o.alreadyCount}</b>` : "0"}${
            o.alreadyCount ? `<div class="why mono">${o.already.slice(0, 4).map(esc).join(", ")}${o.alreadyCount > 4 ? " …" : ""}</div>` : ""}</td>
          <td class="mono">${o.transferredCredits || 0}</td>
          <td class="mono">${o.slotsTotal}</td>
        </tr>`;
      }).join("")}</tbody></table></div>${
        liste.length > 80 ? `<div class="why" style="margin-top:var(--sp-2)">İlk 80 program gösteriliyor; aramayı daraltarak tüm ${liste.length} sonucu süzebilirsiniz.</div>` : ""}`;
  };

  const hedefGnoCiz = (dk) => {
    const kutu = $("#yatayHedefListe");
    if(!kutu) return;
    if(y.gpa == null || !y.gpaCredits){
      kutu.innerHTML = `<div class="meta">Gerekli dönem sonu GNO tahmini için transkript notlarınızın girilmiş olması gerekir.</div>`;
      return;
    }
    const hedefler = (y.targetTermGpa && y.targetTermGpa.length)
      ? y.targetTermGpa.map(x => Number(x.targetGpa)).filter(n => isFinite(n) && n > 0)
      : [2.5, 3.0, 3.25];
    kutu.innerHTML = hedefler.map(t => {
      const h = yatayGerekenDonemGno(t, dk, y);
      if(!h) return "";
      const metin = h.alreadyMet ? "mevcut GNO bu hedefi zaten karşılıyor"
        : h.achievable ? `bu dönem en az ${h.requiredTermGpa.toFixed(2)} dönem ortalaması gerekir`
        : `${h.requiredTermGpa.toFixed(2)} gerekir (tek dönemde 4.00 üstü — çoklu dönem gerekir)`;
      return `<div class="yatayhedefsatir"><span class="chip mono">Hedef ${t.toFixed(2)}</span> <span>${esc(metin)}</span></div>`;
    }).join("");
  };

  const varsDk = Number(y.currentTermCredits || (DATA.load && DATA.load.max) || 18);
  $("#basvuruBody").innerHTML = `
    <div class="note" style="margin:12px 0">${verdict}</div>
    <div class="blocklist" style="margin-bottom:8px">${checks}</div>
    <div class="yatayhedefkutu">
      <div class="yatayhedefust">
        <b>Hedef GNO hesaplayıcı</b>
        <label class="yataykredilabel">Bu dönem alacağınız kredi
          <input type="number" id="yatayKrediGirdi" class="mono" min="1" max="45" step="0.5" value="${esc(String(varsDk))}">
        </label>
      </div>
      <div id="yatayHedefListe" class="yatayhedefliste"></div>
    </div>
    <div class="chipline" style="margin-top:var(--sp-4)">
      <span class="eyebrow">Hedef lisans programları</span>
      <span class="chip credit">${y.optionCount}</span>
    </div>
    <label class="field" style="margin-top:var(--sp-2)"><span>Program veya ders kodu ile süz</span>
      <input type="search" id="yatayAra" value="${esc(yatayArama)}" placeholder="Ör. BLGE, Makina, MAT 103E…">
    </label>
    <div id="yatayTablo">${tabloCiz(yatayArama)}</div>`;

  hedefGnoCiz(varsDk);
  const kg = $("#yatayKrediGirdi");
  if(kg) kg.addEventListener("input", () => hedefGnoCiz(kg.value));
  const ara = $("#yatayAra");
  if(ara) ara.addEventListener("input", () => {
    yatayArama = ara.value;
    const tb = $("#yatayTablo");
    if(tb) tb.innerHTML = tabloCiz(yatayArama);
  });
}

function renderBasvuruBody(){
  const all = DATA.basvuru || {};
  const yg = DATA.yatayGecis;
  const gecerliTurler = YATAY_KINDS.filter(([k]) => k === "yatay" ? Boolean(yg) : Boolean(all[k]));
  $("#basvuruDlgTitle").textContent =
    (YATAY_KINDS.find(([k]) => k === basvuruKind) || [,, "Planlar"])[2];
  $("#basvuruTabs").innerHTML = gecerliTurler
    .map(([k, lbl]) => `<button class="tab" role="tab" data-k="${k}"
       aria-selected="${k === basvuruKind}">${lbl}</button>`).join("");
  $("#basvuruTabs").querySelectorAll(".tab").forEach(b =>
    b.addEventListener("click", () => { basvuruKind = b.dataset.k; renderBasvuruBody(); }));
  $("#basvuruDlg").querySelectorAll("[data-close]").forEach(b =>
    b.addEventListener("click", () => $("#basvuruDlg").close()));

  if(basvuruKind === "yatay"){
    renderYatayBody(yg);
    return;
  }
  const s = all[basvuruKind];
  if(!s){ $("#basvuruBody").innerHTML = `<div class="empty">veri yok</div>`; return; }

  const mark = c => c.ok === null ? "—" : (c.ok ? "✓" : "✗");
  const color = c => c.ok === null ? "var(--ink-3)"
    : (c.ok ? "var(--ok)" : "var(--danger)");
  const checks = s.checks.map(c => `
    <div class="blockitem" style="border-left:5px solid ${color(c)}">
      <b style="color:${color(c)}">${mark(c)}</b> ${esc(c.label)}
      <div class="why">${esc(c.detail)}${c.source
        ? ` <span style="opacity:.7">· ${esc(c.source)}</span>` : ""}</div>
    </div>`).join("");

  const verdict = !s.eligible
    ? `<b style="color:var(--danger)">Bilinen şartlardan en az biri
       şu anda sağlanmamaktadır.</b>`
    : !s.checks.some(c => c.ok !== null)            /* Faz 84 — boş onay yok */
      ? `<b>Şartların hiçbiri değerlendirilememektedir.</b>
         Başarılan dersler girildiğinde GNO ve kredi şartları denetlenir.${basvuruDonemNotu(s) ? " Not: " + esc(basvuruDonemNotu(s)) + "." : ""}`
    : s.unknownCount
      ? `<b style="color:var(--ok)">Denetlenebilen şartlar sağlanmaktadır.</b>
         ${s.unknownCount} şart bu araçla doğrulanamamaktadır (yukarıda “—” ile işaretlidir).`
      : `<b style="color:var(--ok)">Denetlenebilen tüm şartlar sağlanmaktadır.</b>`;

  /* ⚠️ Kalan KREDİ sütunu YOK ve bu bilinçli (22.08.2026).
     Kullanıcı sayının yanlış çıktığını bildirdi; iki sebebi vardı — kendi
     ÇAP'ı için beyan ettiği denklikler her programın planına uygulanıyordu,
     ve havuz slotlarının kredisi programdan programa farklı sayılıyor.
     Denklik kapsamı düzeltildi ama kredi hâlâ duramayacağımız bir tahmin.
     Yerine SAĞLAM olan duruyor: birebir kodu tutan, geçilmiş ders sayısı. */
  /* ★ Faz 59 — "tahmini bitiş" sütunu yalnız ÇAP'ta ve hesaplanabiliyorsa
     (yol haritası var, uç çağrılabiliyor). Sonuç gelene kadar "hesaplanıyor". */
  const bitisVar = basvuruKind === "cap" && capBitisHesaplanabilir();
  const cb = bitisVar && CAP_BITIS && CAP_BITIS.veri;
  const sirali = s.options.slice();
  /* ★ Faz 191 — bu dönem haftaya uyan ders sayısı (`/api/basvuruuyum`). */
  const uy = BASVURU_UYUM && BASVURU_UYUM.anahtar === basvuruUyumAnahtari(s) && BASVURU_UYUM.veri;
  if(uy && BASVURU_SIRA === "uyum"){
    const n = o => { const r = uy[String(o.planId)]; return r ? r.uyan : -1; };
    sirali.sort((a, b) => n(b) - n(a) || b.alreadyCount - a.alreadyCount);
  }
  if(cb && BASVURU_SIRA === "bitis"){
    const ix = o => { const r = cb.results[String(o.planId)];
      return r && r.finish ? r.finish.index : 99; };
    sirali.sort((a, b) => ix(a) - ix(b));
  }
  const rows = sirali.map(o => `
    <tr><td class="mono"><b>${esc(o.code)}</b></td>
      <td>${o.name ? esc(o.name) : `<span style="color:var(--ink-3)">(adı katalogda yok)</span>`}<div class="why">${esc(o.iteration || o.planTitle)}</div></td>
      <td class="mono">${o.slotsTotal}</td>
      <td class="mono">${o.alreadyCount
        ? `<b style="color:var(--ok)">${o.alreadyCount}</b>` : "0"}
        ${o.alreadyCount ? `<div class="why mono">${o.already.slice(0,4).map(esc).join(", ")}${
          o.alreadyCount > 4 ? " …" : ""}</div>` : ""}</td>
      <td data-uyum="${esc(String(o.planId))}">${basvuruUyumHucre(s, o.planId)}</td>
      ${bitisVar ? `<td data-bitis="${esc(String(o.planId))}">${capBitisHucre(o.planId)}</td>` : ""}</tr>`).join("");

  $("#basvuruBody").innerHTML = `
    <div class="note" style="margin:12px 0">${verdict}</div>
    <div class="blocklist" style="margin-bottom:8px">${checks}</div>
    <div class="dislinkler" style="margin-bottom:16px">Şartların tam metni:
      ${disLink("yonerge")} · Planlar: ${disLink("obsPlan")}</div>
    ${s.optionCount ? `
      <div class="chipline"><span class="eyebrow">Başvurulabilecek programlar</span>
        <span class="chip credit">${s.optionCount}</span>
        ${s.options.length > 1 ? [["ders", "Sayılan derse göre sırala", true],
                                  ["uyum", "Bu dönem uyana göre sırala", !!uy],
                                  ["bitis", "Bitişe göre sırala", !!cb]]
            .filter(([k, , var_]) => var_ && k !== BASVURU_SIRA)
            .map(([k, ad]) => `<button class="ghost mini" data-basvuru-sira="${k}">${ad}</button>`).join("") : ""}</div>
      <div style="overflow-x:auto"><table class="list">
        <thead><tr><th>Kod</th><th>Program</th><th>Ders sayısı</th>
          <th>Sayılan ders</th><th>Bu dönem uyan</th>${bitisVar ? "<th>Tahmini ÇAP bitişi</th>" : ""}</tr></thead>
        <tbody>${rows}</tbody></table></div>
      ${bitisVar ? `<div class="why" id="capBitisNot" style="margin-top:8px">${capBitisNotu()}</div>` : ""}
      <div class="why" style="margin-top:8px">“Bu dönem uyan”: planın henüz başarılmamış
        derslerinden bu dönem açılan, önşartı sağlanan ve şubelerinden en az biri
        şimdiki haftalık programınızla (meşgul saatler dahil) çakışmayanların sayısı.
        Havuz (seçmeli) dersleri ve kontenjan hesaba katılmamıştır.</div>
      <div class="why" style="margin-top:8px">“Sayılan ders”: bu planda
        <b>ders kodu birebir eşleşen</b> başarılı dersler. Kalan kredi
        gösterilmemektedir; havuz slotlarının sayılma biçimi programdan programa
        değiştiğinden güvenilir bir değer hesaplanamaz.</div>` : `
      <div class="empty">Anadalınıza açık ${basvuruKind === "cap" ? "ÇAP" : "yandal"}
        planı bulunamadı.</div>`}
    ${s.otherHost ? `
      <div class="why" style="margin-top:8px">${s.otherHost} plan
        <b>başka anadalların</b> ${basvuruKind === "cap" ? "ÇAP" : "yandal"}'ı
        olduğundan listelenmemiştir. ÇAP planları (anadal, hedef) çiftine göre
        tanımlanır; başka bir anadala ait plana başvuru yapılamaz.</div>` : ""}
    ${s.planTypeAvailable === false ? `
      <div class="note" style="margin-top:14px;border-left-color:var(--warn)">
        <b>İTÜ ${basvuruKind === "cap" ? "ÇAP" : "yandal"} ders planlarını
        OBS'de yayımlanmamaktadır.</b>
        Sorgu doğru biçimde yapılmakta; ancak OBS
        <i>“Akademik programa bağlı ders planı bulunmamaktadır”</i> yanıtını
        vermektedir. 128 programın hiçbirinde plan bulunmamaktadır (doğrulama: 22.08.2026).
        <div style="margin-top:6px">Yukarıdaki <b>şartlar</b> yönergeye dayanır
        ve geçerlidir; ancak plan bulunmadan kalan ders sayısı <b>hesaplanamaz</b>.
        Yandal planı için ilgili bölüme başvurunuz.</div>
      </div>` : (s.missingCount ? `
      <div class="note" style="margin-top:14px">
        <b>${s.missingCount}</b> programın ${basvuruKind === "cap" ? "ÇAP" : "yandal"}
        planı henüz alınmadığından bu programlar listede yer almamaktadır.
        <b>Lisans planından tahmin yapılmamaktadır</b>; ${basvuruKind === "cap" ? "ÇAP" : "yandal"}
        planı lisans planının küçük bir alt kümesi olduğundan bu yöntem kalan
        iş yükünü olduğundan fazla gösterir. Planları almak için:
        <span class="mono">make all-plans</span>.
      </div>` : "")}`;
  $("#basvuruBody").querySelectorAll("[data-basvuru-sira]").forEach(b =>
    b.addEventListener("click", () => { BASVURU_SIRA = b.dataset.basvuruSira; renderBasvuruBody(); }));
  if(bitisVar && !(CAP_BITIS && CAP_BITIS.anahtar === capBitisAnahtari())) capBitisYukle();
  if(s.options.length && !(BASVURU_UYUM && BASVURU_UYUM.anahtar === basvuruUyumAnahtari(s))) basvuruUyumYukle(s);
}

/* ★★ FAZ 191 — "BU DÖNEM PROGRAMINA UYAN" (liste 09.12.2026, madde 3).
   Sayılan ders (Faz 12) ve tahmini bitiş (Faz 59) programı uzun vadede
   ölçüyordu; bu sütun bugünü ölçüyor: planın bu dönem açılan, önşartı
   sağlanan ve şimdiki haftayla çakışmayan dersleri. Sunucu tarafı
   `basvuru.bu_donem_uyumu`; salt okunur, ~0,1 sn. */
let BASVURU_UYUM = null;
function basvuruUyumGirdi(s){
  const ps = typeof picks === "function" ? picks() : [];
  const dolu = ps.flatMap(p => p.sec.online ? [] : (p.sec.meetings || [])
                 .map(m => ({day: m.day, start: m.start, end: m.end})))
    .concat((DATA.busy || []).filter(b => b && b.ok).map(b => ({day: b.day, start: b.start, end: b.end})));
  return {plans: s.options.map(o => o.planId), dolu, bu: ps.map(p => p.cand.course)};
}
function basvuruUyumAnahtari(s){
  const g = basvuruUyumGirdi(s);
  return JSON.stringify([basvuruKind, g.plans, g.bu.slice().sort(),
                         g.dolu.map(d => `${d.day}.${d.start}.${d.end}`).sort()]);
}
async function basvuruUyumYukle(s){
  if(!(LIVE || window.__ITUCAP_API__)) return;
  const anahtar = basvuruUyumAnahtari(s), kind = basvuruKind;
  BASVURU_UYUM = {anahtar, veri: null, hata: ""};
  try{
    const r = await api("/api/basvuruuyum", basvuruUyumGirdi(s));
    if(!BASVURU_UYUM || BASVURU_UYUM.anahtar !== anahtar) return;
    BASVURU_UYUM.veri = r.uyum || {};
  }catch(err){
    if(BASVURU_UYUM && BASVURU_UYUM.anahtar === anahtar) BASVURU_UYUM.hata = err.message || "hata";
  }
  if($("#basvuruDlg").open && basvuruKind === kind) renderBasvuruBody();
}
function basvuruUyumHucre(s, planId){
  if(!(LIVE || window.__ITUCAP_API__)) return `<span class="why">—</span>`;
  const B = BASVURU_UYUM;
  if(!B || B.anahtar !== basvuruUyumAnahtari(s) || (!B.veri && !B.hata)) return `<span class="why">hesaplanıyor…</span>`;
  if(B.hata) return `<span class="why" title="${esc(B.hata)}">hesaplanamadı</span>`;
  const r = B.veri[String(planId)];
  if(!r) return `<span class="why">—</span>`;
  if(!r.acik) return `<span class="why">bu dönem açılan ders yok</span>`;
  const notlar = [];
  if(r.onsartEngelli) notlar.push(`${r.onsartEngelli} dersin önşartı eksik`);
  if(r.onsartBilinmiyor) notlar.push(`${r.onsartBilinmiyor} dersin önşartı bilinmiyor`);
  if(r.saatsiz) notlar.push(`${r.saatsiz} dersin saati belli değil`);
  return `<b class="mono"${r.uyan ? ` style="color:var(--ok)"` : ""}>${r.uyan}</b>
    <span class="why">${esc(`/ ${r.acik} açık`)}</span>${r.ornek && r.ornek.length ? `<div class="why mono">${
      esc(r.ornek.slice(0, 3).join(", ") + (r.uyan > 3 ? " …" : ""))}</div>` : ""}${
      notlar.map(n => `<div class="why">${esc(n)}</div>`).join("")}`;
}

/* ★★ FAZ 59 — "YA ÇAP'I ŞU BÖLÜMDE YAPSAYDIM?" (fikirler Y.1).
   Derece planlayıcılarının en çok kullanılan özelliği: programa girmeden
   önce bitiş tarihini görmek. Pencere "sende sayılan ders" sayısını
   veriyordu; asıl soru ne zaman biteceğiydi. Yol haritası motoru anadal +
   aday ÇAP planıyla yeniden kuruluyor (`/api/capbitis`, salt okunur).
   İstek üzerine: 60 programı sayfa açılırken kurmak statik sitede
   saniyeler sürerdi. Sonuç bu dönemin dersleri ve kredi sınırı değişmedikçe
   önbellekte. */
let CAP_BITIS = null, BASVURU_SIRA = "ders";
function capBitisHesaplanabilir(){
  const R = DATA.roadmap;
  return !!(R && !R.error && !R.noTranscript && (R.terms || []).length
            && (LIVE || window.__ITUCAP_API__));
}
function capBitisGirdi(){
  const R = DATA.roadmap;
  return {bu: R.terms[0].items.map(i => ({course: i.course, credits: i.credits,
                                          role: (i.roles || [])[0] || "",
                                          slotId: i.slotId || 0})),      // Faz 79
          maxLoad: R.maxLoad};
}
function capBitisAnahtari(){
  const g = capBitisGirdi();
  return JSON.stringify([g.bu.map(x => x.course).sort(), g.maxLoad,
                         ((DATA.basvuru || {}).cap || {options: []}).options.map(o => o.planId)]);
}
async function capBitisYukle(){
  const s = DATA.basvuru && DATA.basvuru.cap;
  if(!s || !s.options.length || !capBitisHesaplanabilir()) return;
  const anahtar = capBitisAnahtari();
  CAP_BITIS = {anahtar, veri: null, hata: ""};
  try{
    const r = await api("/api/capbitis", {plans: s.options.map(o => o.planId),
                                          ...capBitisGirdi()});
    if(!CAP_BITIS || CAP_BITIS.anahtar !== anahtar) return;
    CAP_BITIS.veri = r.capBitis;
  }catch(err){
    if(CAP_BITIS && CAP_BITIS.anahtar === anahtar) CAP_BITIS.hata = err.message || "hata";
  }
  if($("#basvuruDlg").open && basvuruKind === "cap") renderBasvuruBody();
}
function capBitisHucre(planId){
  if(!CAP_BITIS) return `<span class="why">hesaplanıyor…</span>`;
  if(CAP_BITIS.hata) return `<span class="why" title="${esc(CAP_BITIS.hata)}">hesaplanamadı</span>`;
  if(!CAP_BITIS.veri) return `<span class="why">hesaplanıyor…</span>`;
  const r = CAP_BITIS.veri.results[String(planId)];
  if(!r) return `<span class="why">—</span>`;
  if(!r.finish) return `<span class="uyari">hesaplanamadı</span><div class="why">${
    r.unplaced} ders yerleştirilemedi (önşartı planlarda bulunmuyor veya planlama süresinin dışında)</div>`;
  /* ⚠️ Kalan KREDİ yok — bu pencerenin 22.08.2026 kararı (havuz slotlarının
     kredisi programdan programa farklı sayılıyor). Ders sayısı sağlam. */
  const notlar = [`${r.remaining} ders kaldı`];
  if(r.anadalDelay > 0) notlar.push(`<span class="uyari">anadalı ${r.anadalDelay} dönem geciktirir</span>`);
  if(r.floorShort) notlar.push(`<span class="uyari">${r.floorShort} dönemde yarıyıl tabanı sağlanamıyor</span>`);
  if(r.unknownSeason) notlar.push(`${r.unknownSeason} dersin mevsimi bilinmiyor`);
  return `<b>${esc(r.finish.label)}</b>${r.finishSemester ? ` <span class="why">(${
    r.finishSemester}. yarıyıl)</span>` : ""}<div class="why">${notlar.join(" · ")}</div>`;
}
function capBitisNotu(){
  const v = CAP_BITIS && CAP_BITIS.veri;
  return `<b>Tahmini ÇAP bitişi</b>: ÇAP'a <b>${v && v.startTerm ? v.startTerm + ". yarıyılda" :
    "bir sonraki yarıyılda"}</b> başlanacağı${v && v.floor ? ` (yarıyıl tabanı
    <span class="mono">${v.floor}</span> kredi)` : ""} ve bu dönem yol haritasındaki
    derslerin alınacağı varsayılmıştır. Yol haritasının varsayımları geçerlidir;
    <b>başvurunun kabulü, kontenjan ve sıralama şartı bu hesaba dahil değildir</b>.
    Mevcut ÇAP/yandal programı hesaba katılmamıştır; her satır, mevcut programın
    yerine ilgili programın seçilmesi durumunu gösterir.`;
}

function renderBlockers(){
const groups = {};
DATA.blockers.forEach(b => (groups[b.reason] = groups[b.reason] || []).push(b));
let bhtml = "";
["PROGRAMA_KAPALI","ACILMAMIS","ONSART","ONSART_KATALOGDA_YOK",
 "KREDI_ESIGI","BILINMIYOR","EK_SINAV"].forEach(k => {
  const items = groups[k]; if(!items) return;
  const [label, cls] = LABELS[k];
  bhtml += `<div class="chipline"><span class="chip ${cls}">${label}</span>
    <span style="color:var(--ink-3);font-size:var(--fs-md)">${items.length} ders</span></div>
    <div class="blocklist">${items.map(b => {
      /* ★ Yalnız ARZ sorunlu derste izleme düğmesi var: "açılmamış" ya da
         "programa kapalı" ders sonradan açılabilir, kontenjan değişebilir.
         Önşart ya da kredi eşiği takılması nöbetle çözülmez — oraya düğme
         koymak, işe yaramayacak bir eylem önermek olurdu. */
      const watchable = DATA.live && (k === "ACILMAMIS" || k === "PROGRAMA_KAPALI");
      const on = watchable && watching().has(b.course);
      /* İki ikinci program varsa hangisine ait olduğu YAZIYOR — ayrımsız
         liste "hangi program yüzünden takıldım" sorusunu cevapsız bırakırdı. */
      const etiket = SECONDS().length > 1 && b.label
        ? `<span class="tag ${b.role === "YANDAL" ? "YANDAL" : "CAP"}"
             style="margin-left:6px">${esc(b.label)}</span>` : "";
      /* ★ Faz 138 — kartta dersin ADI (veride vardı, gösterilmiyordu:
         öğrenci "BLG 336E"yi değil "Analysis of Algorithms II"yi tanır).
         Açıklama grubun etiketini tekrarlıyorsa yazılmıyor: "bu dönem
         açılmamış" grubunda her kart "bu dönem şube açılmamıştır" diyordu.
         İzleme düğmesi kodun hizasında, sağda. */
      const tekrar = k === "ACILMAMIS" && b.detail === "bu dönem şube açılmamıştır";
      return `<div class="blockitem engel"><div class="enust"><b class="mono">${esc(b.course)}</b>${etiket}
        ${watchable ? `<button class="watchmini" data-course="${esc(b.course)}"
          aria-pressed="${on ? "true" : "false"}"
          >${on ? "izleniyor" : "izle"}</button>` : ""}</div>
        ${b.name ? `<div class="enad">${esc(b.name)}</div>` : ""}
        ${tekrar || !b.detail ? "" : `<div class="endetay">${esc(b.detail)}</div>`}</div>`;
    }).join("")}</div>`;
});
const supply = (groups.ACILMAMIS||[]).length + (groups.PROGRAMA_KAPALI||[]).length;
if(supply > (groups.ONSART||[]).length){
  bhtml += `<div class="note" style="margin-top:20px">Engellerin çoğu önşarttan değil,
    <b>ders arzından</b> kaynaklanmaktadır: ders açılmamakta veya şubeler başka
    programlara ayrılmaktadır. Bu konuda bölüm veya danışman ile görüşülmesi önerilir.</div>`;
}
if(DATA.lessonCount < 5000){
  bhtml += `<div class="note" style="margin-top:10px">Ders programında şu anda
    <span class="mono">${DATA.lessonCount}</span> şube bulunmaktadır. Dönem başlarında
    ilanlar kademeli olarak yayımlanır; "açılmamış" görünen dersler sonradan açılabilir.</div>`;
}
const watchKodlar = [
  ...(groups.ACILMAMIS || []).map(b => b.course),
  ...(groups.PROGRAMA_KAPALI || []).map(b => b.course),
  ...(M().candidates || []).filter(c => (c.sections || []).some(s =>
    s.velocity && (s.velocity.band === "kritik" || s.velocity.band === "hizli")))
    .map(c => c.course),
].filter(Boolean);
if(bhtml && watchKodlar.length && typeof watchYapilandirmaHTML === "function"){
  bhtml += watchYapilandirmaHTML(watchKodlar);
}
$("#blockers").innerHTML = bhtml || `<div class="empty">Engel yok.</div>`;
$("#blockers").querySelectorAll(".watchmini").forEach(b =>
  b.addEventListener("click", async () => {
    b.disabled = true; b.textContent = "…";
    try{ applyState(await api("/api/watch", {course: b.dataset.course}), {koru: true}); }
    catch(err){ b.disabled = false; b.textContent = "hata"; }
  }));
$("#blockers").querySelectorAll("[data-watch-kopyala]").forEach(b =>
  b.addEventListener("click", () => {
    const metin = b.dataset.watchKopyala || "";
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(metin).catch(() => {});
    }else{
      const t = document.createElement("textarea"); t.value = metin;
      document.body.appendChild(t); t.select();
      try{ document.execCommand("copy"); }catch(e){}
      t.remove();
    }
    say2("İzleme yapılandırması kopyalandı");
  }));
$("#blockSection").hidden = !DATA.blockers.length;
}

/* ---------- kademeler ---------- */
/* ★ Kullanıcı isteği 22.08.2026: "çap kademelerini birbirine önşartla bağlı
   olanları belli edecek şekilde olsun".

   İki katman:
   1. Her ders kutusu KENDİ önşartlarını yazıyor (metin — kopyalanabilir,
      yazdırılabilir, çizgiler çizilmese bile bilgi kaybolmaz).
   2. Kutular arası SVG çizgiler bağı gösteriyor; bir derse tıklayınca yalnız
      o dersin zinciri (öncesi + sonrası) kalıyor.

   Plan İÇİ önşart ile plan DIŞI önşart bilinçli olarak AYRI gösteriliyor:
   dışarıdakiler kademeyi belirlemiyor (anadalda alınmış olabilirler) ve aynı
   çizgiyle göstermek "bu ÇAP dersi şu ÇAP dersine bağlı" izlenimi verirdi. */
let tierFocus = null;   /* tıkla-kilit */
let tierHover = null;   /* üstüne-gel önizleme; kilit yoksa geçerli */

function tierGraph(tiers){
  const needs = {}, opens = {};
  tiers.forEach(t => t.courses.forEach(c => {
    needs[c.course] = c.needs || [];
    opens[c.course] = c.opens || [];
  }));
  return {needs, opens};
}

/* Zincir = seçilen dersin bütün ataları + bütün torunları. */
function tierChain(tiers, code){
  const g = tierGraph(tiers), out = new Set([code]);
  const walk = (node, map) => (map[node] || []).forEach(n => {
    if (!out.has(n)) { out.add(n); walk(n, map); }
  });
  walk(code, g.needs); walk(code, g.opens);
  return out;
}

/* ★ FAZ 161 — Önşart kaşifi: seçilen dersin yönlü atalarını (önce gerekenler),
   torunlarını (bu dersin açtıkları) ve en uzun sonraki zincir derinliğini çıkarır. */
function tierYonluZincir(tiers, code){
  const g = tierGraph(tiers), bilgi = {};
  (tiers || []).forEach(t => (t.courses || []).forEach(c => {
    bilgi[c.course] = Object.assign({tier: t.tier}, c);
  }));
  const topla = (map) => {
    const goruldu = new Set(), sirali = [];
    const q = [...(map[code] || [])];
    while (q.length){
      const n = q.shift();
      if (n === code || goruldu.has(n)) continue;
      goruldu.add(n); sirali.push(n);
      (map[n] || []).forEach(m => { if (!goruldu.has(m)) q.push(m); });
    }
    return sirali;
  };
  const derinlikHesap = (n, gezilen = new Set()) => {
    const alt = (g.opens[n] || []).filter(x => !gezilen.has(x));
    if (!alt.length) return 0;
    const yeni = new Set(gezilen); yeni.add(n);
    return 1 + Math.max(...alt.map(x => derinlikHesap(x, yeni)));
  };
  const once = topla(g.needs), sonra = topla(g.opens);
  return {
    ders: bilgi[code] || null,
    bilgi,
    once,
    sonra,
    dogrudanOnce: new Set(g.needs[code] || []),
    dogrudanSonra: new Set(g.opens[code] || []),
    derinlik: derinlikHesap(code),
  };
}

function tierFocusSec(code, kaydir = false){
  tierFocus = code || null;
  tierHover = null;
  paintTierFocus();
  onsartEtkiGoster(tierFocus);
  if (kaydir && code){
    const hedef = document.querySelector(`#tierGroups .tier li[data-c="${CSS.escape(code)}"]`);
    const kap = hedef && hedef.closest(".tiers");
    if (hedef && kap){
      const kr = kap.getBoundingClientRect(), hr = hedef.getBoundingClientRect();
      kap.scrollTo({left: Math.max(0, kap.scrollLeft + hr.left - kr.left - 32), behavior: "smooth"});
    }
  }
}

function renderTiers(){
  const wrap = $("#tierGroups");
  if (!wrap) return;
  tierFocus = null;                     /* veri değiştiyse eski seçim geçersiz */
  const gruplar = (DATA.tierGroups || []).filter(g => (g.tiers || []).length);
  /* ★ İkinci program yoksa bu bölümün gösterecek bir şeyi yok. Boş kart
     bırakmak, aracı "ÇAP aracı" gibi gösteriyordu — oysa normal ders
     seçimi için de kullanılabilir olması gerekiyor. */
  const sec = $("#tierSection");
  if (sec) sec.hidden = !gruplar.length;
  if (!gruplar.length){ wrap.innerHTML = ""; return; }
  /* ★ Faz 161 — Tüm kademe derslerini arama kutusu için tek listede topla. */
  const tumDersler = [];
  const gorulduKod = new Set();
  gruplar.forEach(g => (g.tiers || []).forEach(t => (t.courses || []).forEach(c => {
    if (gorulduKod.has(c.course)) return;
    gorulduKod.add(c.course);
    tumDersler.push({course: c.course, name: c.name || ""});
  })));
  tumDersler.sort((a, b) => a.course.localeCompare(b.course, "tr"));
  const araBar = `
    <div class="tierara">
      <input type="search" id="tierAra" list="tierListe" autocomplete="off"
        placeholder="Ders kodu veya adı ile zincir bul (örn. MAT 103E)…"
        aria-label="Önşart grafında ders ara">
      <datalist id="tierListe">${tumDersler.map(d =>
        `<option value="${esc(d.course)}">${esc(d.name)}</option>`).join("")}</datalist>
      <button type="button" class="ghost mini" id="tierTemizle" hidden>Seçimi temizle</button>
    </div>
    <div id="tierDetay" class="tierdetay" hidden aria-live="polite"></div>`;
  /* ★ Her programın KENDİ sahnesi. Tek sahnede birleştirseydik iki ayrı
     programın zincirleri birbirine bağlıymış gibi görünürdü. */
  wrap.innerHTML = araBar + gruplar.map((g, i) => `
    <section class="tiergroup" data-g="${i}">
      ${gruplar.length > 1 ? `<h3><span class="tag ${g.role === "ANADAL" ? "ANADAL" : "CAP"}"
        >${esc(g.label || g.role)}</span> ${esc(g.program || "")}</h3>` : ""}
      <div class="tiers"><div class="tierstage" id="tierStage${i}">
        <svg class="tierlinks" id="tierLinks${i}" aria-hidden="true"></svg>
      </div></div>
      <div class="tierfoot" id="tierFoot${i}"></div>
    </section>`).join("");
  const araInp = $("#tierAra"), temBtn = $("#tierTemizle");
  const araUygula = (kaydir) => {
    const q = (araInp.value || "").trim().toLocaleLowerCase("tr");
    if (!q){ tierFocusSec(null); return; }
    const tam = tumDersler.find(d => d.course.toLocaleLowerCase("tr") === q);
    const eslesen = tam || tumDersler.find(d =>
      d.course.toLocaleLowerCase("tr").startsWith(q)
      || d.name.toLocaleLowerCase("tr").includes(q));
    if (eslesen) tierFocusSec(eslesen.course, kaydir);
  };
  if (araInp){
    araInp.addEventListener("change", () => araUygula(true));
    araInp.addEventListener("input", () => {
      const q = (araInp.value || "").trim().toLocaleLowerCase("tr");
      if (!q) { tierFocusSec(null); return; }
      const tam = tumDersler.find(d => d.course.toLocaleLowerCase("tr") === q);
      if (tam) tierFocusSec(tam.course, false);
    });
    araInp.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); araUygula(true); }
      if (e.key === "Escape") { araInp.value = ""; tierFocusSec(null); }
    });
  }
  if (temBtn) temBtn.addEventListener("click", () => {
    if (araInp) araInp.value = "";
    tierFocusSec(null);
  });
  gruplar.forEach((g, i) => renderTierGroup(g, i));
  requestAnimationFrame(drawTierLinks);
}

/* ★★ FAZ 80 — KADEMELERİN TASARIMI (kullanıcı 24.09.2026: "kademeler
   kısmının tasarımını iyileştirir misin").
   · Kutu yalnız ders KODU gösteriyordu; artık adı da (tek satır).
   · Kademe başlığı ZAMANI söylüyor: tamamlanmamış ilk kademe bu dönem, her
     sonraki kademe en az bir dönem sonra ("en erken 2027-2028 Bahar").
     "En erken": dersin açıldığı yarıyıl daha da geciktirebilir.
   · TAMAMLANMIŞ kademe tek satıra katlanıyor — üstü çizili kutular ekranın
     yarısını kaplıyordu; bağları "önce …" metninde zaten yazıyor.
   · Dar ekranda (tek sütun) çizgiler dinlenmede GİZLİ, bir derse dokununca
     yalnız o zincirin çizgileri çıkıyor: 390px'te bütün bağlar sağdaki
     oluğa üst üste biniyor, okunmayan bir yumak oluşuyordu. */
function donemIleri(kod, n){
  let y = +String(kod).slice(0, 4), s = String(kod).slice(4);
  if(!y || !["10", "20"].includes(s)) return "";
  for(let k = 0; k < n; k++){ if(s === "10") s = "20"; else { s = "10"; y++; } }
  return `${y - 1}-${y} ${s === "10" ? "Güz" : "Bahar"}`;
}
const kademeBitti = (t) => t.courses.length && t.courses.every(c => c.status === "DONE");
/* ★★ Faz 131 — kademede "bu dönem alınabilir" (READY) yalnız ÖNŞART'a
   bakıyordu (`sequence.plan_sequence`). Kullanıcının verisinde BLG 102E ve
   BLG 202E kehribar "alınabilir" boyanıyordu; "Alınamayan dersler" aynı
   dersleri "bu dönem açılmamış" diye sayıyordu — iki ekran çelişiyordu.
   Önşartı tamam ama arz engeli olan ders artık ayrı durumda: engelin
   kendi etiketiyle. */
const KADEME_ARZ_ENGELI = ["ACILMAMIS", "PROGRAMA_KAPALI", "EK_SINAV", "KREDI_ESIGI"];
function kademeDurumu(c){
  if(c.status !== "READY") return {s: c.status, not: ""};
  const b = (DATA.blockers || []).find(x => x.course === c.course
                                        && KADEME_ARZ_ENGELI.includes(x.reason));
  return b ? {s: "READY_KAPALI", not: LABELS[b.reason][0]} : {s: "READY", not: ""};
}
function renderTierGroup(grup, i){
  const stage = $("#tierStage" + i);
  const ilkAcik = grup.tiers.findIndex(t => !kademeBitti(t));
  const cols = grup.tiers.map((t, j) => kademeBitti(t) ? `
    <div class="tier bitti">
      <h3>Kademe ${t.tier} · tamamlandı</h3>
      <div class="tierbitti">${t.courses.map(c => `<span class="mono"
        title="${esc(c.name || c.course)}">${esc(c.course)}</span>`).join(" · ")}</div>
    </div>` : `
    <div class="tier">
      <h3>Kademe ${t.tier} · ${t.courses.reduce((a,c)=>a+c.credits,0)} kredi${
        ilkAcik >= 0 && DATA.term ? `<span class="tierdonem"
          title="Her kademe en az bir dönem sürer; dersin açıldığı yarıyıl bu tarihi geciktirebilir">
          ${j === ilkAcik ? "bu dönem" : "en erken " + esc(donemIleri(DATA.term, j - ilkAcik))}</span>` : ""}</h3>
      <ul>${t.courses.map(c => { const kd = kademeDurumu(c); return `<li data-s="${kd.s}" data-c="${esc(c.course)}"
            title="${esc(c.name || c.course)}${kd.not ? " — önşartı tamam; " + esc(kd.not) : ""}">
        <span class="top"><span class="mono">${esc(c.course)}</span>
        <span class="mono" style="color:var(--ink-3)">${c.credits}</span></span>
        ${c.name ? `<span class="tad">${esc(c.name)}</span>` : ""}
        ${(c.needs && c.needs.length)
            ? `<span class="dep">önce <b>${c.needs.map(esc).join("</b> · <b>")}</b></span>` : ""}
        ${(c.outside && c.outside.length)
            ? `<span class="dispre" role="button" tabindex="0" aria-expanded="false"
                 title="Plan dışından önşart (anadalda alınmış olabilir)">+${c.outside.length} dış önşart</span>
               <span class="disout" hidden>plan dışı: <span class="mono">${c.outside.map(esc).join(" · ")}</span></span>` : ""}
        ${kd.not ? `<span class="tkapali">önşartı tamam · ${esc(kd.not)}</span>` : ""}
      </li>`; }).join("")}</ul>
    </div>`).join("");
  stage.innerHTML = `<svg class="tierlinks" id="tierLinks${i}" aria-hidden="true"></svg>` + cols;

  stage.querySelectorAll(".tier li").forEach(li => {
    li.addEventListener("click", () => {
      const code = li.dataset.c;
      tierFocus = (tierFocus === code) ? null : code;
      tierHover = null;
      const araInp = $("#tierAra");
      if (araInp) araInp.value = tierFocus || "";
      paintTierFocus();
    });
    /* Üstüne gelince önizleme; tıklayınca kilit. Kilit varken hover karışmaz
       ki dokunmatikte de (hover yok) tıkla-kilit tek davranış olsun. */
    li.addEventListener("mouseenter", () => {
      if (tierFocus) return;
      tierHover = li.dataset.c; paintTierFocus();
    });
    li.addEventListener("mouseleave", () => {
      if (tierFocus) return;
      tierHover = null; paintTierFocus();
    });
  });

  /* Dış-önşart rozeti: tıkla/enter ile kodları aç-kapa. stopPropagation ki
     rozete basmak dersi odaklamasın. */
  stage.querySelectorAll(".dispre").forEach(ch => {
    const list = ch.nextElementSibling;
    const ac = () => {
      const acik = ch.getAttribute("aria-expanded") === "true";
      ch.setAttribute("aria-expanded", acik ? "false" : "true");
      if (list) list.hidden = acik;
    };
    ch.addEventListener("click", e => { e.stopPropagation(); ac(); });
    ch.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); ac(); }
    });
  });

  const bagli = grup.tiers.reduce((a,t) =>
    a + t.courses.filter(c => (c.needs||[]).length).length, 0);
  const disari = new Set();
  grup.tiers.forEach(t => t.courses.forEach(c => (c.outside||[]).forEach(x => disari.add(x))));
  $("#tierFoot" + i).innerHTML =
    `${bagli} ders plan içinden bir önşarta bağlıdır` +
    (disari.size ? ` · ${disari.size} önşart plan dışındandır (anadalda alınmış olabilir)` : "") +
    ` · kademe 0: hemen alınabilir. Planların önşart zincirleri
      ${disLink("ituHelperOnsart", "İTÜ Helper Önşart Zinciri")} sayfasında da incelenebilir.`;
}

function drawTierLinks(){
  (DATA.tierGroups || []).forEach((g, i) => drawTierGroupLinks(g, i));
  paintTierFocus();
}

function drawTierGroupLinks(grup, i){
  const stage = $("#tierStage" + i), svg = $("#tierLinks" + i);
  if (!stage || !svg) return;
  const box = stage.getBoundingClientRect();
  const at = {};
  stage.querySelectorAll(".tier li").forEach(li => {
    const r = li.getBoundingClientRect();
    at[li.dataset.c] = {x: r.left - box.left + r.width / 2,
                        r: r.right - box.left,          /* sağ kenar (mobil oluk) */
                        t: r.top - box.top, b: r.bottom - box.top};
  });
  svg.setAttribute("width", stage.scrollWidth);
  svg.setAttribute("height", stage.scrollHeight);
  /* ★ Her bağ İKİ yol: önce zemin renginde KILIF (casing), sonra çizgi.
     Bütün kılıflar bütün çizgilerin ALTINDA olsun diye ayrı biriktirip
     kılıf+çizgi sırayla değil, önce hepsi-kılıf sonra hepsi-çizgi basılıyor;
     yoksa sonraki kılıf önceki çizgiyi örterdi. */
  const kilif = [], cizgi = [];
  (grup.tiers || []).forEach(t => t.courses.forEach(c => (c.needs||[]).forEach(dep => {
    const a = at[dep], b = at[c.course];
    if (!a || !b) return;                       /* ders çizilmemişse çizgi de yok */
    /* Kademeler AŞAĞI doğru: çizgi önşartın ALTINDAN çıkıp dersin ÜSTÜNE
       giriyor. */
    const dy = b.t - a.b;
    let dd;
    if (Math.abs(b.x - a.x) < 24) {
      /* ★ Dikey bağ — mobilde kutular TEK SÜTUNda alt alta olunca bütün
         çizgiler aynı x'te üst üste biniyor ve diyagram "tek bir çizgi" gibi
         görünüp dallanmayı gizliyordu (telefon raporu 28.08.2026). Çizgiyi
         kutunun SAĞ KENARINDAN çıkarıp sağdaki OLUĞA kavislendiriyoruz —
         kutu içeriğini (kredi sayısı) kesmiyor. Kavis dikey mesafeyle
         büyüdüğü için kademe ATLAYAN bağ aradaki kutuların etrafından geniş
         bir yayla dolaşıp komşu bağlardan ayrışıyor. (Masaüstünde kutular
         yatay yayıldığından bu dal nadiren çalışır.) */
      const rx = a.r;                               /* iki kutu da aynı sağ kenar */
      const oluk = Math.max(0, box.width - rx);
      const kav = Math.min(oluk * 0.85, 20 + dy * 0.14);
      const cx = rx + kav;
      dd = `M ${rx} ${a.b} C ${cx} ${a.b + dy*0.30}, ${cx} ${b.t - dy*0.30}, ${rx} ${b.t}`;
    } else {
      const d = Math.max(14, dy / 2);
      dd = `M ${a.x} ${a.b} C ${a.x} ${a.b+d}, ${b.x} ${b.t-d}, ${b.x} ${b.t}`;
    }
    kilif.push(`<path class="casing" d="${dd}"></path>`);
    cizgi.push(`<path class="line" d="${dd}" data-a="${esc(dep)}" data-b="${esc(c.course)}"></path>`);
  })));
  svg.innerHTML = kilif.join("") + cizgi.join("");
}

function renderTierDetay(code){
  const kutu = $("#tierDetay"), temBtn = $("#tierTemizle");
  if (temBtn) temBtn.hidden = !code;
  if (!kutu) return;
  if (!code){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const gruplar = (DATA.tierGroups || []).filter(g => (g.tiers || []).length);
  const g = gruplar.find(x => (x.tiers || []).some(t => (t.courses || []).some(c => c.course === code)));
  if (!g){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const z = tierYonluZincir(g.tiers, code), d = z.ders;
  if (!d){ kutu.hidden = true; kutu.innerHTML = ""; return; }
  const kd = kademeDurumu(d);
  const durumAd = kd.s === "DONE" ? "Tamamlandı"
    : kd.s === "READY" ? "Alınabilir"
    : kd.s === "READY_KAPALI" ? `Önşartı tamam · ${kd.not}`
    : "Önşart bekliyor";
  const programda = sel.some(x => x.course === code);
  const aday = candOf(code);
  const chipCiz = (liste, dogrudan) => liste.length
    ? `<div class="tierchipler">${liste.map(k => {
        const b = z.bilgi[k] || {};
        const st = b.status === "DONE" ? "DONE" : b.status === "READY" ? "READY" : "BLOCKED";
        const rol = dogrudan.has(k) ? "doğrudan" : "dolaylı";
        return `<button type="button" class="tierchip" data-st="${st}" data-tc="${esc(k)}"
          title="${esc(b.name || k)} (${rol})">${esc(k)}${dogrudan.has(k) ? "" : " ·"}</button>`;
      }).join("")}</div>`
    : `<div class="meta">Yok</div>`;
  const disOn = (d.outside || []).length
    ? `<div class="meta" style="margin-top:var(--sp-2)">Plan dışı önşart: <span class="mono">${
        d.outside.map(esc).join(" · ")}</span></div>` : "";
  kutu.innerHTML = `
    <div class="tierdetaybas">
      <div>
        <b class="mono">${esc(d.course)}</b>
        ${d.name ? ` · ${esc(d.name)}` : ""}
        <span class="chip">${esc(durumAd)}</span>
        <span class="meta"> · Kademe ${d.tier} · ${d.credits} kredi${
          z.derinlik ? ` · en fazla ${z.derinlik} kademe zincir açar` : ""}</span>
      </div>
      <div class="tierchipler">
        ${aday ? `<button type="button" class="ghost mini" id="tierDersAc">${
          programda ? "Programda aç" : "Şubeleri gör"}</button>` : ""}
        <button type="button" class="ghost mini" id="tierKapat">Kapat</button>
      </div>
    </div>
    <div class="tierzincir">
      <div>
        <h4>Önce gerekenler (${z.once.length})</h4>
        ${chipCiz(z.once, z.dogrudanOnce)}
        ${disOn}
      </div>
      <div>
        <h4>Bu dersin açtıkları (${z.sonra.length})</h4>
        ${chipCiz(z.sonra, z.dogrudanSonra)}
      </div>
    </div>`;
  kutu.hidden = false;
  kutu.querySelectorAll("[data-tc]").forEach(btn => btn.addEventListener("click", () => {
    const araInp = $("#tierAra");
    if (araInp) araInp.value = btn.dataset.tc;
    tierFocusSec(btn.dataset.tc, true);
  }));
  const kapat = $("#tierKapat");
  if (kapat) kapat.addEventListener("click", () => {
    const araInp = $("#tierAra");
    if (araInp) araInp.value = "";
    tierFocusSec(null);
  });
  const acBtn = $("#tierDersAc");
  if (acBtn) acBtn.addEventListener("click", () => {
    if (sel.some(x => x.course === code)) courseDialog(code);
    else if (candOf(code)) addDialog(code);
  });
}

function paintTierFocus(){
  const secili = tierHover || tierFocus;   /* hover kilidi geçici olarak eziyor */
  (DATA.tierGroups || []).forEach((g, i) => {
    const stage = $("#tierStage" + i);
    if (!stage) return;
    /* Zincir GRUBUN KENDİ grafından: iki program arasında önşart bağı yok,
       birinde seçilen ders öbürünü söndürmemeli ama aydınlatmamalı da. */
    const kendinde = (g.tiers || []).some(t =>
      t.courses.some(c => c.course === secili));
    const chain = (secili && kendinde) ? tierChain(g.tiers, secili) : null;
    stage.classList.toggle("focus", !!chain);
    stage.querySelectorAll(".tier li").forEach(li => {
      li.classList.toggle("on", !!chain && chain.has(li.dataset.c));
      li.classList.toggle("root", li.dataset.c === secili);
    });
    /* Yalnız çizgiler; kılıf her zaman zeminde kalsın diye .line hedefleniyor. */
    stage.querySelectorAll(".tierlinks path.line").forEach(p => p.classList.toggle(
      "on", !!chain && chain.has(p.dataset.a) && chain.has(p.dataset.b)));
  });
  renderTierDetay(tierFocus);
  onsartEtkiGoster(tierFocus);
}

addEventListener("resize", () => requestAnimationFrame(drawTierLinks));

/* ★ Tek giriş noktası. Sunucudan yeni durum gelince (program/dönem/transkript
   değişti) sayfa yenilenmeden buradan yeniden çiziliyor. */
/** `onceki` yoksa İLK açılış; varsa `applyState`ten geliyor (Faz 53). */
function boot(onceki){
  bildirimBolgesi();      /* canlı bölge ÖNCE var olsun (Faz 51) */
  if(!onceki) istemciKvEsle();
  setupBar();
  renderHeader();
  renderGpa();
  renderLoad();
  renderFloor();
  renderCredits();
  renderSuggestions();
  renderAcikDenklik();
  renderChanges();
  wireRefresh();
  wirePicks();
  renderBlockers();
  renderHero();
  renderSonraki();
  renderYenilikler();       // Faz 194
  renderNotSonrasi();       // Faz 164
  renderYeniDonem();        // Faz 140
  renderBasvuru();
  renderTiers();
  YH_SENARYO = null; YH_AYAR = null;   // Faz 61 — yeni durumda eski senaryo yok
  renderRoadmap();
  cevrimdisiDurumu();       // Faz 60
  if(!onceki){
    useMode(0);
  }else{
    /* Faz 53: kip anahtarıyla korunuyor; yoksa (program değişti, dönem
       kipi kalktı) ilk kipe düşülüyor. Kaydedilen program YÜKLENMİYOR. */
    /* Faz 54: kurulum işlerinden sonra VARSAYILAN kip (dönem ilk kez
       seçilince dönemlik kip açılsın — ilk kartın verdiği söz). */
    const i = onceki.varsayilan ? -1 : MODES.findIndex(m => m.key === onceki.kip);
    useMode(i >= 0 ? i : 0, {kayitli: false});
    if(i >= 0 && onceki.koru) seciliGeriKoy(onceki);
  }
  renderSaved();      // useMode'dan SONRA: MODES aday havuzu kurulmuş olmalı
  renderDevam();      // Faz 170 — renderSecNav'dan önce: görünürlüğü belli olsun
  if(typeof renderCalisma === "function") renderCalisma();  // Faz 178
  renderSecNav();     // en sona: hangi bölümlerin açık olduğu ancak burada belli
  // ★ Paylaşılan bağlantı (#crn=…) EN SON: kaydedilen programı da eziyor,
  // çünkü kullanıcı o bağlantıya bilerek tıkladı. ⚠️ Yalnız İLK açılışta —
  // yoksa her ayar değişikliği bağlantının programını yeniden yüklerdi.
  if(!onceki) baglantidanYukle();
  _acildi = true;
}

/** `koru`: öneriyi değiştirmeyen bir işten sonra (izleme, kaydetme) sekme
    ve ızgara OLDUĞU GİBİ kalsın. Seçimdeki bir ders artık çözülemiyorsa
    (havuzdan çıktı) seçimi zorla tutmuyoruz — öneriye dönülüyor. */
function seciliGeriKoy(onceki){
  if(onceki.active < (M().schedules || []).length) active = onceki.active;
  const hepsi = onceki.sel.length && onceki.sel.every(x => sectionOf(x.course, x.crn));
  if(hepsi){ sel = onceki.sel.map(x => ({course: x.course, crn: x.crn})); render(); }
  else resetTo(active);
}
/* ★★ FAZ 55 — PENCERENİN DIŞINA TIKLAYINCA KAPANSIN (kullanıcı 23.09.2026:
   *"sitenin üzerine açılan sekmelerde arka tarafa yani normal arayüze
   tıklayınca oraya geçip açılan kısım kapansın"*).

   Üç pencere de (`detail`, `setup`, `basvuruDlg`) kipli `<dialog>`: arka
   plan tıklamayı yutuyordu, kapatmanın tek yolu "Kapat" ya da Esc idi.
   Artık perdeye tıklamak pencereyi kapatıyor.

   ★★ FAZ 57 — TIKLAMA ARTIK ALTINA GEÇMİYOR (kullanıcı 23.09.2026: *"when a
   window opens and to close mouse is clicked out of the window just close
   the window do not interact with background"*). Faz 55'te dış tıklama
   pencereyi kapatıp ALTINDAKİ öğeye de iletiliyordu (ray bağlantısı,
   ızgaradaki başka ders). Pratikte kapatmak için tıklanan yer çoğu zaman
   rastgele bir yerdi: pencere kapanırken ızgarada başka bir dersin
   penceresi açılıyor ya da görünüm değişiyordu — kullanıcı yalnız kapatmak
   istemişti. Dış tıklamanın TEK işi artık kapatmak; olay orada duruyor.

   ⚠️ Üç tuzak, üçü de ölçüldü:
   · Pencere İÇİNDE başlayıp DIŞINDA biten sürükleme (kutudaki metni
     seçerken) de bir "click" üretiyor ve hedefi pencerenin kendisi. Yalnız
     `pointerdown` da dışarıda olduysa kapanıyor.
   · Pencerenin kenarı (üstteki 6px şerit) da hedefi pencere olan bir
     tıklama; koordinat kutunun İÇİNDEYSE kapanmıyor.
   · KAYDEDİLMEMİŞ değişiklik varken (kurulum penceresi: program, dönem,
     transkript, tercih…) dışarıya tıklamak işi SESSİZCE silmiyor: pencere
     açık kalıyor ve ne yapılacağı yazıyor. Bir kez daha dışarıya tıklamak
     artık bilerek bırakmak demek. */
let SETUP_KIRLI = false;
(function pencereDisinaTiklama(){
  const kb = $("#setupBody");
  if(kb){
    kb.addEventListener("input", () => { SETUP_KIRLI = true; });
    kb.addEventListener("change", () => { SETUP_KIRLI = true; });
    kb.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("button");
      if(b && !b.matches("[data-close], #setupSave")) SETUP_KIRLI = true;
    });
  }
  const disarida = (d, e) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right
        || e.clientY < r.top || e.clientY > r.bottom;
  };
  let basla = null, uyarildi = false;
  document.querySelectorAll("dialog").forEach(d => {
    d.querySelectorAll(".dlgx").forEach(x => x.addEventListener("click", () => d.close()));
    d.addEventListener("close", () => { uyarildi = false; });
    d.addEventListener("pointerdown", (e) => {
      basla = (e.target === d && disarida(d, e)) ? d : null;
    });
    d.addEventListener("click", (e) => {
      const gecerli = basla === d && e.target === d && disarida(d, e);
      basla = null;
      if(!gecerli) return;
      if(d.id === "setup" && SETUP_KIRLI && !uyarildi){
        uyarildi = true;
        say("Kaydedilmemiş değişiklikler bulunmaktadır. Saklamak için Kaydet düğmesini, "
            + "vazgeçmek için pencere dışına ikinci kez tıklayınız veya Kapat düğmesini kullanınız.", true);
        return;
      }
      /* Faz 57 — yalnız kapat. Olay burada duruyor: belge düzeyindeki
         dinleyiciler (sayfa içi bağlantı, açıklamaya dokunma) onu görmesin. */
      e.preventDefault();
      e.stopPropagation();
      d.close();
    });
  });
})();

/* ★★ FAZ 159 — İNGİLİZCE ARAYÜZ (denetim N4), ilk adım.
   Türkçe metin kaynak olarak kalıyor; İngilizce seçiliyken bu katman metin
   düğümlerini ve `title`/`aria-label`/`placeholder` niteliklerini sözlükle
   (`ceviri.py`) çeviriyor. Sözlükte olmayan metin Türkçe kalıyor — uydurma
   çeviri yok. Çizim değiştikçe (MutationObserver) yeni düğümler de
   çevriliyor; Türkçeye dönünce saklanan özgün metin geri konuyor.
   Tercih tarayıcıda (`itucap.dil`); sunucuya gitmiyor. */
const CEVIRI = __CEVIRI__;
const CEVIRI_KALIP = CEVIRI.kaliplar.map(([k, y]) => [new RegExp(k, "u"), y]);
const CEVIRI_PARCA = CEVIRI.parca.map(([k, y]) => [new RegExp(k, "gu"), y]);
const CEVIRI_SOZCUK = (() => {
  const s = {...CEVIRI.gunler, ...CEVIRI.aylar, ...CEVIRI.sozcuk};
  const anahtar = Object.keys(s).sort((a, b) => b.length - a.length)
    .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return {s, re: new RegExp(`(?<![\\p{L}])(${anahtar.join("|")})(?![\\p{L}])`, "gu")};
})();
let DIL = localStorage_get("dil") === "en" ? "en" : "tr";
const DIL_OZGUN = new WeakMap();          // metin düğümü → özgün Türkçe
const DIL_NITELIK = new WeakMap();        // öğe → {nitelik: özgün}
const DIL_NITELIKLER = ["title", "aria-label", "placeholder"];

/* ★ Faz 162 — BİLEŞİK METİN. Motorun ürettiği satırların çoğu " · ", "; ",
   " — " ve ", " ile birleştirilmiş parçalar ("1 dersin önşartı; tek şube;
   ÇAP dersi — arzı kısıtlı"). Her birleşimi sözlüğe yazmak yerine metin
   bütün olarak bulunamazsa ayraçlardan bölünüp HER PARÇA çevriliyor.
   Kural: çevrilemeyen bir parça Türkçe görünüyorsa (Türkçe harf ya da sık
   Türkçe sözcük) ve özel ad değilse (bütün sözcükleri büyük harfle başlayan:
   "Doç. Dr. H. Çelik", "INB — İnşaat Fakültesi") bütün metin Türkçe kalır —
   yarı çevrilmiş cümle olmasın. */
const CEVIRI_AYRAC = /( · | — |; |, )/u;
const CEVIRI_TR = /[çğıöşüÇĞİÖŞÜ]|(?<![\p{L}'’])(ve|ile|bu|için|yok|var|dönem|ders|dersi|dersin|kredi|olarak|bir|veya|gibi|kalan|şube|yarıyıl|önşart|değil|kadar|sonra|önce|yalnız|yalnızca|alınamaz|alınabilir)(?![\p{L}])/iu;
/* Çevrilmeyen özel adlar (kurum, yerleşke, sistem): Türkçe harf taşısalar da
   cümleyi "Türkçe" yapmıyorlar. */
const CEVIRI_OZEL = /(?<![\p{L}])(İTÜ|ÇAP|Ayazağa|Maçka|Gümüşsuyu|Taşkışla|Tuzla|Kepler|OBS|Ders Kayıt İşlemleri|e-Devlet|ÖİDB)(?![\p{L}])/gu;
const turkceMi = s => CEVIRI_TR.test(s.replace(CEVIRI_OZEL, ""));
/* Özel ad: bütün sözcükler büyük harfle (ya da harf dışıyla) başlıyor; ders
   adlarındaki bağlaçlar ("Atatürk İlkeleri ve İnkılap Tarihi") sayılmıyor. */
const OZEL_BAGLAC = new Set(["ve", "ile", "and", "of", "the", "for", "to", "in", "de", "da"]);
const ozelAd = s => s.split(/\s+/).every(w => OZEL_BAGLAC.has(w) || /^[^\p{Ll}]/u.test(w));
/** Ölçüm (tools/ceviri_olcumu.py) için: bu metin İngilizce ekranda TÜRKÇE mi kalıyor?
    Bileşik metinde parçalardan biri Türkçe ve özel ad değilse evet. */
function turkceKaliyor(t){
  return t.split(CEVIRI_AYRAC).some((p, i) => !(i % 2) && p && turkceMi(p) && !ozelAd(p));
}
/** Seçili dil İngilizceyse metnin çevirisi (yoksa kendisi). DOM dışındaki
    çıktılar için: takvim dosyası, program resmi (Faz 162). */
function dilde(s){
  return DIL === "en" ? (cevir(s) ?? s) : s;
}
function cevir(metin){
  if(!metin || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(metin)) return null;
  const bas = metin.match(/^\s*/)[0], son = metin.match(/\s*$/)[0];
  const govde = metin.trim().replace(/\s+/g, " ");
  let out = cevirGovde(govde);
  /* Yalnız parça (dönem adı) çevrilip Türkçe kalan sonuç: önce bileşik dene. */
  if(out !== null && turkceKaliyor(out)){
    const b = CEVIRI_AYRAC.test(govde) ? cevirBilesik(govde) : null;
    if(b !== null) out = b;
  }
  if(out === null){
    /* Baştaki "· " ve sondaki " ·" (satır içi ayraç düğümleri) ayrı tutulur. */
    const m = govde.match(/^(· )?(.*?)( ·)?$/u);
    const ic = m[2];
    let o = ic && ic !== govde ? cevirGovde(ic) : null;
    if(o === null && CEVIRI_AYRAC.test(ic)) o = cevirBilesik(ic);
    if(o !== null) out = (m[1] || "") + o + (m[3] || "");
  }
  return out === null || out === govde ? null : bas + out + son;
}
function cevirBilesik(govde){
  const parca = govde.split(CEVIRI_AYRAC);
  let degisti = false, olmaz = false;
  const yeni = parca.map((p, i) => {
    if(i % 2 || !p) return p;
    const c = cevirGovde(p);
    if(c !== null){ degisti = true; return c; }
    if(CEVIRI_TR.test(p) && !ozelAd(p)) olmaz = true;
    return p;
  });
  return degisti && !olmaz ? yeni.join("") : null;
}
/** Bütün metin (boşlukları tekleştirilmiş) → çeviri ya da null. */
function cevirGovde(govde){
  let out = CEVIRI.tam[govde];
  if(out === undefined){
    for(const [re, yerine] of CEVIRI_KALIP){
      if(re.test(govde)){
        out = govde.replace(re, yerine)
          .replace(CEVIRI_SOZCUK.re, m => CEVIRI_SOZCUK.s[m] ?? m);
        for(const [pr, py] of CEVIRI_PARCA) out = out.replace(pr, py);
        break;
      }
    }
  }
  if(out === undefined){
    let p = govde;
    for(const [re, yerine] of CEVIRI_PARCA) p = p.replace(re, yerine);
    if(p === govde) return null;
    out = p;
  }
  return out === govde ? null : out;
}
function dilDugum(n){
  if(n.nodeType === 3){
    const ust = n.parentElement;
    if(!ust || ust.closest("script,style,[data-cevirme]")) return;
    const ozgun = DIL_OZGUN.has(n) ? DIL_OZGUN.get(n) : n.nodeValue;
    const c = cevir(ozgun);
    if(c !== null && n.nodeValue !== c){ DIL_OZGUN.set(n, ozgun); n.nodeValue = c; }
    return;
  }
  if(n.nodeType !== 1 || n.closest("script,style,[data-cevirme]")) return;
  const kok = [n, ...n.querySelectorAll("*")];
  kok.forEach(e => DIL_NITELIKLER.forEach(a => {
    if(!e.hasAttribute(a)) return;
    const kayit = DIL_NITELIK.get(e) || {};
    const ozgun = a in kayit ? kayit[a] : e.getAttribute(a);
    const c = cevir(ozgun);
    if(c !== null && e.getAttribute(a) !== c){
      kayit[a] = ozgun; DIL_NITELIK.set(e, kayit); e.setAttribute(a, c);
    }
  }));
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
  let t; while((t = w.nextNode())) dilDugum(t);
}
function dilGeriAl(){
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t; while((t = w.nextNode())) if(DIL_OZGUN.has(t)) t.nodeValue = DIL_OZGUN.get(t);
  document.querySelectorAll("*").forEach(e => {
    const kayit = DIL_NITELIK.get(e);
    if(kayit) Object.entries(kayit).forEach(([a, v]) => e.setAttribute(a, v));
  });
}
const DIL_GOZCU_SEC = {childList: true, subtree: true, characterData: true,
                       attributes: true, attributeFilter: DIL_NITELIKLER};
const DIL_GOZCU = new MutationObserver(kayitlar => {
  if(DIL !== "en") return;
  const hedefler = new Set();
  for(const k of kayitlar){
    if(k.type === "characterData" || k.type === "attributes") hedefler.add(k.target);
    else k.addedNodes.forEach(n => hedefler.add(n));
  }
  if(!hedefler.size) return;
  DIL_GOZCU.disconnect();
  try{
    hedefler.forEach(dilDugum);
  }finally{
    if(DIL === "en") DIL_GOZCU.observe(document.body, DIL_GOZCU_SEC);
  }
});
function dilUygula(){
  document.documentElement.lang = DIL;
  const b = $("#dilBtn");
  if(b){
    b.textContent = DIL === "en" ? "TR" : "EN";
    b.setAttribute("lang", DIL === "en" ? "tr" : "en");
    b.setAttribute("aria-label", DIL === "en"
      ? "Interface language: English. Türkçeye geçmek için tıklayınız"
      : "Arayüz dili: Türkçe. İngilizceye geçmek için tıklayınız");
  }
  DIL_GOZCU.disconnect();
  if(DIL === "en"){
    dilDugum(document.body);
    DIL_GOZCU.observe(document.body, DIL_GOZCU_SEC);
  }else{
    dilGeriAl();
  }
}
$("#dilBtn").addEventListener("click", () => {
  DIL = DIL === "en" ? "tr" : "en";
  localStorage_set("dil", DIL);
  renderDevam();            // Faz 170 — "%80" ↔ "80%" (rakamsız metin sözlükten geçmiyor)
  dilUygula();
});
dilUygula();

/* ★ FAZ 162 — Hızlı arama komut paleti (Ctrl+K / ⌘K). Ders kodu, ad, CRN,
   hoca, bina, görünüm ve hızlı işlemler tek pencerede aranır. */
function paletVerisi(){
  const ogeler = [];
  const gorulduDers = new Set();
  const selSet = new Set(sel.map(x => x.course));
  const enMetin = (s) => {
    const t = String(s || "");
    const c = cevir(t);
    return c && c !== t ? c : "";
  };
  const araBirlestir = (parcalar) => {
    const hepsi = parcalar.flatMap(p => {
      const s = String(p || "");
      const e = enMetin(s);
      return e ? [s, e] : [s];
    }).join(" ");
    return hepsi.toLocaleLowerCase("tr") + " " + hepsi.toLowerCase();
  };
  const adayKaynak = Object.values(TUM_CAND());
  adayKaynak.forEach(c => {
    if(!c || !c.course || gorulduDers.has(c.course)) return;
    gorulduDers.add(c.course);
    const crnler = (c.sections || []).map(s => s.crn).filter(Boolean);
    const hocalar = [...new Set((c.sections || []).map(s => s.instructor).filter(Boolean))];
    const yerler = [...new Set((c.sections || []).flatMap(s =>
      (s.meetings || []).map(m => [m.building, m.room].filter(Boolean).join(" "))).filter(Boolean))];
    const programda = selSet.has(c.course);
    ogeler.push({
      grup: programda ? "Programdaki dersler" : "Alınabilecek dersler",
      baslik: c.course,
      alt: [c.name, hocalar.slice(0, 2).join(", "), programda ? "programda" : `${crnler.length} şube`].filter(Boolean).join(" · "),
      ara: araBirlestir([c.course, c.name, ...crnler, ...hocalar, ...yerler,
                         programda ? "programda in timetable" : "alınabilir available"]),
      eylem: () => { if(selSet.has(c.course)) courseDialog(c.course); else addDialog(c.course); },
    });
  });
  acikGorunumler().forEach(([id, ad, grp]) => {
    ogeler.push({
      grup: "Bölümler",
      baslik: ad,
      alt: grp,
      ara: araBirlestir([ad, grp, id]),
      eylem: () => { const d = $("#detail"); if(d && d.open) d.close(); gorunumAc(id, true); },
    });
  });
  [
    ["Kayıt günü CRN listesi", "crn kayıt kepler yedek registration day checklist", crnDialog],
    ["Boş derslik bul", "boş derslik sınıf oda çalışma bina empty classroom room study building", () => { const d = $("#detail"); if(d && d.open) d.close(); bosDerslikDialog(); }],
    ["Takvime aktar & Vize/teslim tarihleri", "ics takvim vize ödev proje teslim export calendar midterm homework deadline", takvimDialog],
    ["Resim / Duvar kâğıdı (PNG) & Yazdır", "png resim duvar kağıdı telefon yazdır image wallpaper phone print", resimDialog],
    ["Programları karşılaştır", "kıyas karşılaştır alternatif plan compare timetables plans", () => karsilastirDialog()],
    ["Danışman özeti", "danışman özet dilekçe advisor summary petition", danismanDialog],
    ["Yenilikler", "yenilikler yeni özellik değişiklik neler yeni what's new changelog features", yeniliklerDialog],
    ...(LIVE ? [["Öğretim üyesi tercihleri", "hoca tercih sıralama seç instructor preferences", () => { const d = $("#detail"); if(d && d.open) d.close(); tercihDialog(); }]] : []),
    ["Dönem içi puan ve final hedefi", "vize final puan baraj ortalama hesapla midterm in-semester score final target", () => { const d = $("#detail"); if(d && d.open) d.close(); renderDonemPuan("", true); gorunumAc("creditSection", true); }],
    ["Dersten çekilme (W) simülatörü", "çekilme drop bırak w kredi taban mezuniyet withdraw drop simulator", () => { const d = $("#detail"); if(d && d.open) d.close(); cekilmeDialog(); }],
    ["Tek sayfa dönem özeti (PDF)", "yazdır pdf özet vize final crn program one-page semester pdf", () => { const d = $("#detail"); if(d && d.open) d.close(); donemOzetiYazdir(); }],
    ["Toplu vize / ödev içe aktar", "csv toplu vize ödev takvim aktar bulk import csv", () => { const d = $("#detail"); if(d && d.open) d.close(); topluTakvimDialog(); }],
    ["Tam yedek indir / yükle", "yedek cihaz aktar devam takvim full backup restore transfer", () => { const d = $("#detail"); if(d && d.open) d.close(); gorunumAc("setupbar", true); }],
    ["Hata bildir / öneri gönder", "hata bildir geri bildirim öneri sorun github bug report feedback suggestion", () => { const d = $("#detail"); if(d && d.open) d.close(); geriBildirimDialog(); }],
    ["Kurum içi yatay geçiş simülatörü", "yatay geçiş kurum içi transfer sayılan ders gno internal transfer simulator", () => { const d = $("#detail"); if(d && d.open) d.close(); openBasvuru("yatay"); }],
    ["Dilekçe taslağı üretici", "dilekçe fyk fakülte yönetim kurulu denklik çakışma kredi aşımı petition draft", () => { const d = $("#detail"); if(d && d.open) d.close(); danismanDialog(); }],
    ["Şifreli QR / cihaz aktarımı", "şifreli qr cihaz aktarım senkronizasyon parola encrypted sync qr transfer", () => { const d = $("#detail"); if(d && d.open) d.close(); sifreliAktarimDialog(); }],
    ["Geçiş intibakı (yatay geçiş / DGS)", "intibak muafiyet yatay geçiş dgs dikey önceki üniversite eşleştir transfer exemption course matching", () => { const d = $("#detail"); if(d && d.open) d.close(); intibakDialog(); }],
    ["Yaz okulu planlayıcı", "yaz okulu öğretimi başka üniversite 12 kredi dilekçe summer school planner other university", () => { const d = $("#detail"); if(d && d.open) d.close(); yazPlanDialog(); }],
    ["Haftalık çalışma ve ders dosyaları", "haftalık çalışma ders notu fotoğraf pdf slayt dosya week study files images", () => { const d = $("#detail"); if(d && d.open) d.close(); gorunumAc("calismaSection", true); }],
  ].forEach(([ad, anahtar, fn]) => {
    ogeler.push({
      grup: "Hızlı işlemler",
      baslik: ad,
      alt: "eylem",
      ara: araBirlestir([ad, anahtar]),
      eylem: fn,
    });
  });
  (DATA.blockers || []).forEach(b => {
    if(!b.course || gorulduDers.has(b.course)) return;
    gorulduDers.add(b.course);
    ogeler.push({
      grup: "Alınamayan dersler",
      baslik: b.course,
      alt: [b.name, (LABELS[b.reason] || [b.reason])[0]].filter(Boolean).join(" · "),
      ara: araBirlestir([b.course, b.name, b.reason, (LABELS[b.reason] || [b.reason])[0]]),
      eylem: () => { const d = $("#detail"); if(d && d.open) d.close(); gorunumAc("blockSection", true); },
    });
  });
  (DATA.tierGroups || []).forEach(g => (g.tiers || []).forEach(t => (t.courses || []).forEach(c => {
    if(!c.course || gorulduDers.has(c.course)) return;
    gorulduDers.add(c.course);
    ogeler.push({
      grup: "Önşart grafı (Kademeler)",
      baslik: c.course,
      alt: [c.name, `Kademe ${t.tier}`].filter(Boolean).join(" · "),
      ara: araBirlestir([c.course, c.name, "kademe önşart tier prerequisite", `Kademe ${t.tier}`]),
      eylem: () => {
        const d = $("#detail"); if(d && d.open) d.close();
        gorunumAc("tierSection", true);
        setTimeout(() => tierFocusSec(c.course, true), 40);
      },
    });
  })));
  return ogeler;
}

function hizliAraDialog(){
  const tum = paletVerisi();
  let secIdx = 0, gorunen = [];
  openDialog(`
    <div class="eyebrow">Hızlı arama (Ctrl+K)</div>
    <h2 style="margin-bottom:4px">Ders, CRN, hoca veya bölüm ara</h2>
    <input type="search" id="paletAra" class="paletara" autocomplete="off" autofocus
      placeholder="Örn. MAT 103E, 21456, hoca adı, yol haritası, duvar kâğıdı…"
      aria-label="Ders, CRN, hoca veya bölüm ara">
    <div id="paletSonuc" class="paletlist" role="listbox" aria-label="Arama sonuçları"></div>`);
  const inp = $("#paletAra"), kutu = $("#paletSonuc");
  const ciz = () => {
    const qRaw = (inp.value || "").trim();
    const parcalarTr = qRaw ? qRaw.toLocaleLowerCase("tr").split(/\s+/).filter(Boolean) : [];
    const parcalarEn = qRaw ? qRaw.toLowerCase().split(/\s+/).filter(Boolean) : [];
    const eslesen = parcalarTr.length
      ? tum.filter(o => parcalarTr.every(p => o.ara.includes(p))
                      || parcalarEn.every(p => o.ara.includes(p))).slice(0, 24)
      : tum.filter(o => o.grup === "Bölümler" || o.grup === "Hızlı işlemler").slice(0, 16);
    gorunen = eslesen;
    if(secIdx >= gorunen.length) secIdx = 0;
    if(!gorunen.length){
      kutu.innerHTML = `<div class="empty">Eşleşen ders, CRN, hoca veya bölüm bulunamadı.</div>`;
      return;
    }
    let sonGrup = "";
    kutu.innerHTML = gorunen.map((o, idx) => {
      const bas = o.grup !== sonGrup ? `<div class="paletgrup">${esc(o.grup)}</div>` : "";
      sonGrup = o.grup;
      return bas + `<button type="button" class="paletoge${idx === secIdx ? " etkin" : ""}"
        role="option" aria-selected="${idx === secIdx}" data-pidx="${idx}">
        <span><b class="mono">${esc(o.baslik)}</b></span>
        <span class="meta">${esc(o.alt)}</span>
      </button>`;
    }).join("");
    kutu.querySelectorAll("[data-pidx]").forEach(b => b.addEventListener("click", () => {
      const o = gorunen[Number(b.dataset.pidx)];
      if(o && o.eylem) o.eylem();
    }));
  };
  if(inp){
    inp.addEventListener("input", () => { secIdx = 0; ciz(); });
    inp.addEventListener("keydown", (e) => {
      if(e.key === "ArrowDown"){
        e.preventDefault();
        if(gorunen.length){ secIdx = (secIdx + 1) % gorunen.length; ciz(); }
      }else if(e.key === "ArrowUp"){
        e.preventDefault();
        if(gorunen.length){ secIdx = (secIdx - 1 + gorunen.length) % gorunen.length; ciz(); }
      }else if(e.key === "Enter"){
        e.preventDefault();
        const o = gorunen[secIdx];
        if(o && o.eylem) o.eylem();
      }
    });
  }
  ciz();
  setTimeout(() => inp && inp.focus(), 10);
}

const hizliAraDugme = $("#hizliAraBtn");
if(hizliAraDugme) hizliAraDugme.addEventListener("click", hizliAraDialog);
document.addEventListener("keydown", (e) => {
  if((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === "k"){
    e.preventDefault();
    hizliAraDialog();
  }
});

boot();
