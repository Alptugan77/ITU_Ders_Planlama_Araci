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
   Faz 243 — açılış görünümü artık sıradan değil `acilisGorunumu()`dan:
   kayıtlı programı olana Bugün, olmayana haftalık program (aracın ÜRETTİĞİ
   şey o). Bilinmeyen/kapalı bir id de haftalık programa düşüyor. */
/* ★ Faz 205 — grup adları öğrencinin sözlüğünde (C5 ilkesi): "PLANLA /
   DURUM" yerine işin zamanı — bu dönem mi, mezuniyete kadar mı. */
/** @type {Array<[string, string, string, string, boolean]>} */
const SECTIONS = [
  /* ★ Faz 243 — "şimdi ne yapmalıyım": gün, sınavlar, işler tek yerde. */
  ["bugunSection", "Bugün", "BU DÖNEM", "Bugün", false],
  ["schedSection", "Haftalık program", "BU DÖNEM", "Program", false],
  ["candSection", "Alınabilecek dersler", "BU DÖNEM", "Dersler", false],
  /* Faz 243 — telefonda "Daha" altında: alt çubukta en çok beş yer var ve
     Bugün daha sık açılıyor; nedenler ders aramasından da okunuyor. */
  ["blockSection", "Alınamayan dersler", "BU DÖNEM", "Engeller", true],
  ["savedSection", "Kaydedilen program", "BU DÖNEM", "Kayıtlı", true],
  /* Faz 205 — "Son değişiklikler" bu dönemin şube/kontenjan değişimi: yeri
     "Bu dönem", mezuniyet durumu değil. */
  ["changeSection", "Son değişiklikler", "BU DÖNEM", "Değişen", true],
  /* Faz 170 — devam takibi; dönem boyunca her hafta dönülen yer. */
  ["devamSection", "Devam takibi", "BU DÖNEM", "Yoklama", true],
  /* Faz 178 — kaydedilen dersler için hafta bazlı görsel, dosya ve çalışma notları. */
  ["calismaSection", "Haftalık çalışma", "BU DÖNEM", "Çalışma", true],
  /* Faz 171 — vize, ödev, proje, lab ve sınav takvimi (GG/AA/YYYY). */
  ["takvimSection", "Vize ve teslim takvimi", "BU DÖNEM", "Takvim", true],
  ["panels", "İlerleme durumu", "MEZUNİYET", "İlerleme", false],
  /* Faz 57 — mezuniyet yol haritası. Telefonda "Daha" altında: dönemde
     birkaç kez bakılan bir şey, kayıt haftasının dört işinden biri değil. */
  ["roadmapSection", "Yol haritası", "MEZUNİYET", "Harita", true],
  ["creditSection", "Kredi ve not eşikleri", "MEZUNİYET", "Kredi", true],
  ["suggestSection", "Sayılabilecek dersler", "MEZUNİYET", "Sayılan", true],
  ["denklikSection", "Denk dersler", "MEZUNİYET", "Denklik", true],
  ["basvuruSection", "Başvuru", "MEZUNİYET", "Başvuru", true],
  ["tierSection", "Kademeler", "MEZUNİYET", "Kademe", true],
  /* ★ Faz 235 — "Araçlar", "Ayar" ve "Yardım" tek öğelik üç başlıktı;
     tek başlıkta toplandı (sadeleştirme listesi, madde 3). */
  /* ★ Faz 202 — bütün araçlar tek yerde (⌘K paletiyle aynı kayıt, `ARACLAR`).
     Kendi başlığı altında: görünümlerin içine dağılmış araçların girişi. */
  ["araclarSection", "Bütün araçlar", "ARAÇLAR VE AYARLAR", "Araçlar", true],
  /* ★ Kurulum çubuğu da bir görünüm (Faz 46): her ziyarette bakılan bir
     şey değil, ama kaybolmamalı — bölüm/dönem/not düzeltmenin tek yeri. */
  ["setupbar", "Bölüm, yarıyıl, notlar", "ARAÇLAR VE AYARLAR", "Ayar", true],
  /* Faz 96 — kullanım kılavuzu; her zaman açık, telefonda "Daha" altında. */
  ["yardimSection", "Kullanım kılavuzu", "ARAÇLAR VE AYARLAR", "Kılavuz", true],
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
  if(b && b.dataset.ac === "sor") hizliAraDialog();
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
  if(!acik.some(([x]) => x === id)) id = acik.some(([x]) => x === "schedSection") ? "schedSection" : acik[0][0];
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
  /* Faz 202 — araç listesi açılışta yeniden: koşulları (ör. yol haritası)
     sayfa açıldıktan sonra değişebiliyor. */
  if(id === "bugunSection") renderBugun();           // Faz 243 — her açılışta güncel
  if(id === "araclarSection" && typeof renderAraclar === "function") renderAraclar();
  if(id === "yardimSection" && typeof kilavuzHazirla === "function") kilavuzHazirla();
  if(id === "setupbar" && typeof yerelDepoDurumYenile === "function") void yerelDepoDurumYenile();
  if(typeof ilgiliAraclar === "function") ilgiliAraclar(id);   // Faz 205
  araSorusuYaz();                                              // Faz 279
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
  bugunSection: "M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z", /* sun */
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
  araclarSection: "M224,64H176V56a24,24,0,0,0-24-24H104A24,24,0,0,0,80,56v8H32A16,16,0,0,0,16,80V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V80A16,16,0,0,0,224,64ZM96,56a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96ZM224,80v32H192v-8a8,8,0,0,0-16,0v8H80v-8a8,8,0,0,0-16,0v8H32V80Zm0,112H32V128H64v8a8,8,0,0,0,16,0v-8h96v8a8,8,0,0,0,16,0v-8h32v64Z",
  yardimSection: "M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z", /* question */
  ara: "M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z",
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
/* ★ Faz 235 — kılavuz rayda YOK: üst çubukta her zaman "Kılavuz" düğmesi
   var (Faz 96). Aynı hedefe iki giriş rayı uzatıyordu. Açıkken rayda
   görünüyor (`rayGizli` açık bölümü hiç gizlemez). */
const RAYDA_YOK = ["yardimSection"];
function sadeMi(){
  let v = localStorage_get("sade");
  if(v !== "1" && v !== "0"){
    v = DATA && DATA.onboarding ? "1" : "0";
    localStorage_set("sade", v);
  }
  return v === "1";
}
function mevsimdeMi(id){
  const d = oncekiDersler().length ? donemEvresi(SIMDI().tarih) : takvimDurumu(SIMDI().tarih);   // Faz 253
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
  if(RAYDA_YOK.includes(id) && $("#kilavuzBtn")) return true;
  return sadeMi() && SADE_GIZLI.includes(id);
}

function renderSecNav(){
  const nav = $("#secnav");
  if(!nav) return;
  const hepsi = acikGorunumler();
  const acik = hepsi.filter(([id]) => !rayGizli(id));
  const sakli = hepsi.filter(([id]) => !RAYDA_YOK.includes(id)).length
    - acik.filter(([id]) => !RAYDA_YOK.includes(id)).length;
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
      role="button" aria-pressed="${sadeMi() ? "true" : "false"}">${raySimge("daha")}<span class="rayad uzun">${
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
  /* ★★ FAZ 239 — "DAHA" YAPRAĞI GRUPLU (sadeleştirme listesi, madde 7).
     12 kutucuk düz bir ızgaradaydı: görünümler (Değişen, Harita, Başvuru)
     ayarla (Ayar, Sade) karışıktı. Artık raydaki başlıklarla aynı gruplar:
     her grubun başlığı kendi satırında, grubun öğeleri yeni satırdan
     başlıyor. Satır sırası Faz 153'teki gibi ters `order` ile (yaprak
     `wrap-reverse`); başlık satırı tam genişlik, kırıcıya gerek yok.
     Sade anahtarı son grubun içinde. */
  const altlar = [...nav.querySelectorAll("a[data-alt]")];
  if(altlar.length){
    const grupAdi = (a) => {
      const k = SECTIONS.find(([x]) => x === a.dataset.gorunum);
      return k ? k[2] : "";
    };
    /** @type {Array<{ad:string, ogeler:HTMLElement[]}>} */
    const gruplar = [];
    for(const a of altlar){
      const g = grupAdi(a);
      const son = gruplar[gruplar.length - 1];
      if(son && (!g || son.ad === g)) son.ogeler.push(a);
      else gruplar.push({ad: g, ogeler: [a]});
    }
    /* Art arda gelen tek-iki öğelik gruplar (ör. "Araçlar", "Ayar",
       "Yardım") tek satırda "Diğer" başlığıyla: her biri için ayrı başlık
       yaprağı uzatıyordu. */
    for(let k = 1; k < gruplar.length;){
      const a = gruplar[k - 1], b = gruplar[k];
      if((a.ad === "DİĞER" || a.ogeler.length <= 2) && b.ogeler.length <= 2){
        a.ogeler.push(...b.ogeler); a.ad = "DİĞER"; gruplar.splice(k, 1);
      }else k++;
    }
    const sutun = 4;
    nav.style.setProperty("--sutun", sutun);
    /** @type {Array<{baslik?:string, ogeler?:HTMLElement[]}>} */
    const satirlar = [];
    for(const g of gruplar){
      if(g.ad) satirlar.push({baslik: g.ad});
      for(let k = 0; k < g.ogeler.length; k += sutun) satirlar.push({ogeler: g.ogeler.slice(k, k + sutun)});
    }
    satirlar.forEach((st, r) => {
      const sira = 2 + satirlar.length - 1 - r;
      if(st.baslik){
        nav.insertAdjacentHTML("beforeend",
          `<div class="dahabaslik" style="--sira:${sira}">${esc(st.baslik)}</div>`);
        return;
      }
      st.ogeler.forEach(a => a.style.setProperty("--sira", String(sira)));
      /* ⚠️ Her satırın SONUNA bir kırıcı (Faz 153): kısa satıra bir üstteki
         satırın ilk öğesi sızmasın. */
      nav.insertAdjacentHTML("beforeend",
        `<span class="raysatirkes" aria-hidden="true" style="--sira:${sira}"></span>`);
    });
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
  gorunumAc(GORUNUM || acilisGorunumu());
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
/* Faz 241 — öncelik ve senaryo panosu katlı, bitiş kartlarının altında. */
let YH_AYAR_ACIK = false;
function yhAyarKatli(ic, senaryoAcik){
  if(!ic.trim()) return "";
  return `<details class="yhayarkatli"${YH_AYAR_ACIK || senaryoAcik ? " open" : ""}>
    <summary><span class="yhayarbas">Senaryoyu değiştir</span>
      <span class="meta">öncelik, dönem başına kredi, boş dönem, yaz okulu</span></summary>
    ${ic}</details>`;
}
document.addEventListener("toggle", ev => {
  const k = /** @type {any} */ (ev.target);
  if(k && k.matches && k.matches("#roadmapBody .yhayarkatli")) YH_AYAR_ACIK = k.open;
}, true);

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
/* Faz 293 — "başka döneme taşı…" listesi her dersin altında hep açıktı (sekiz
   derste sekiz satır); artık kartın "Ders taşı" düğmesiyle çıkıyor. */
const YH_TASI = new Set();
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
/* ★★ FAZ 313 — harita olağan yükle (22, ikinci programla 25 kredi) kuruluyor.
   Sınırı daha yüksek olan öğrenci bitişi o sınırla tek dokunuşla görüyor. */
function yhSinirDugmesi(T, R){
  const sinir = T.loadLimit || T.maxLoad;
  if(R !== T || !(sinir > T.maxLoad) || !(LIVE || window.__ITUCAP_API__)) return "";
  return ` <button type="button" class="ghost mini" id="yhYukSinir">Sınırınız olan ${sinir} krediyle hesapla</button>`;
}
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
      <button type="button" class="ghost mini" id="yhYukSifirla">Olağan yüke dön</button>`);
  }else if(T.maxLoad > 25){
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
    : t.ectsApprox ? ` · <span class="aciklamali" title="Seçmeli yuvaların AKTS'si planda yazmıyor; havuzdaki derslerin en sık değeriyle sayıldı"
        >yaklaşık <span class="mono">${t.ects}</span> AKTS</span>`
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
            (Number(yuzde(b.end)) - Number(yuzde(b.start))).toFixed(2)}%"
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
      <div class="meta">CRN'ler ${o.source === "bu" ? "bu dönemindir" : esc(o.refLabel || "geçen") + " dönemindir"};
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

/* ★★ FAZ 207 — KURUM İÇİ YATAY GEÇİŞ TAHMİNİ. Öğrenci ÖSYS (YKS) puanını
   ve sınav yılını girer; araç her İTÜ programı için Yönerge md. 30/6-c'deki
   değerlendirme puanını hesaplar (0.40 × ÖSYS / hedef programın o yılki
   tabanı + 0.60 × yüzlük AGNO / 100) ve geçmiş yılların taban değerlendirme
   puanlarıyla karşılaştırır. Hesap `yatay_tahmin.tahmin`de (Python,
   `/api/yataytahmin`); AGNO ve kredi transkriptten gelir. Girdi yalnız bu
   cihazda (`itucap.yatayTahmin`). */
function yatayTahminOku(){
  try{ return JSON.parse(localStorage_get("yatayTahmin") || "null") || {}; }catch(_){ return {}; }
}
function yatayTahminYaz(v){ localStorage_set("yatayTahmin", JSON.stringify(v)); }
const YT_DURUM = {
  guclu: ["güçlü", "ok", "Geçmiş yılların hepsinde bu puan yeterdi."],
  olasi: ["olası", "", "Bazı yıllarda yeterdi, bazılarında yetmezdi."],
  yerlesen_yok: ["boş kaldı", "", "Kontenjan açıldı ama kimse yerleşmedi; şartları sağlayan başvuru yeterli olabilir."],
  zayif: ["zayıf", "dusuk", "Geçmiş yılların hiçbirinde bu puan yetmezdi."],
  veri_yok: ["veri yok", "", "Geçmiş yıllarda bu yarıyıl için kontenjan açılmadı ya da sonuç bulunamadı."],
  hesaplanamaz: ["hesaplanamaz", "", "Bu programın puan türünde puanınız ya da sınav yılınızın taban puanı yok."],
  yapamaz: ["başvurulamaz", "dusuk", ""],
};
let ytSuzgec = "hepsi";
function ytPuan(n){ return n == null ? "—" : Number(n).toFixed(5); }
function ytGecmis(g){
  return g.map(y => `<span class="ytyil"><span class="mono">${esc(y.yil)}</span> ${
    y.yerlesen && y.taban != null
      ? `taban <b class="mono">${ytPuan(y.taban)}</b> <span class="meta">${y.yerlesen}${y.kontenjan != null ? "/" + y.kontenjan : ""} kişi</span>`
      : `<span class="meta">${y.kontenjan ? `${y.kontenjan} kontenjan, yerleşen yok` : "kontenjan yok"}</span>`}</span>`).join("")
    || `<span class="meta">Geçmiş sonuç yok</span>`;
}
async function yatayTahminHesapla(){
  const v = yatayTahminOku(), kutu = $("#ytSonuc");
  if(!kutu) return;
  if(!v.say && !v.ea){ kutu.innerHTML = `<div class="meta">Puanınızı girip “Hesapla”ya basın.</div>`; return; }
  kutu.innerHTML = `<div class="meta">Hesaplanıyor…</div>`;
  let r;
  try{
    r = (await api("/api/yataytahmin", {osys: {SAY: v.say || null, EA: v.ea || null},
      sinavYili: v.yil || null, yariyil: v.yy || null})).yatayTahmin;
  }catch(err){ kutu.innerHTML = ""; hataBildir(null, err); return; }
  if(!r){ kutu.innerHTML = `<div class="empty">Hesaplanamadı.</div>`; return; }
  const sayac = {};
  r.programlar.forEach(p => { sayac[p.durum] = (sayac[p.durum] || 0) + 1; });
  const sart = s => `<li class="ibb ${s.ok === false ? "hata" : s.ok === null ? "uyari" : ""}"><span class="chip">${
    s.ok === false ? "sağlanmıyor" : s.ok === null ? "kontrol edin" : "sağlanıyor"}</span> <span class="mono ibmadde">md. ${esc(s.madde)}</span> ${esc(s.metin)}</li>`;
  const filtre = ["hepsi", "guclu", "olasi", "yerlesen_yok", "zayif"].filter(k => k === "hepsi" || sayac[k]);
  const liste = r.programlar.filter(p => ytSuzgec === "hepsi" || p.durum === ytSuzgec);
  kutu.innerHTML = `
    <div class="ytozet">
      <span>AGNO <b class="mono">${r.gno == null ? "—" : Number(r.gno).toFixed(2)}</b></span>
      <span>Başarılan kredi <b class="mono">${r.kredi}</b></span>
      <span>Başvuru <b>${r.yariyil ? r.yariyil + ". yarıyıl" : "—"}</b></span>
      ${r.kendi ? `<span class="meta">Kendi programınız listede yok: <b>${esc(r.kendi)}</b></span>` : ""}
    </div>
    ${r.uygun ? "" : `<div class="note ytuyari">Başvuru şartlarından en az biri şu an sağlanmıyor. Aşağıdaki şans, şartlar başvuruya kadar sağlanırsa geçerli.</div>`}
    <ul class="ibbulgu">${r.sartlar.map(sart).join("")}</ul>
    ${r.eksikTur.length ? `<div class="meta">${esc(r.eksikTur.join(", "))} puanı girilmediği için o puan türündeki programlar hesaplanamadı.</div>` : ""}
    <div class="radios ytsuzgec" role="group" aria-label="Duruma göre süz">${filtre.map(k =>
      `<button type="button" data-yt-suz="${k}" aria-pressed="${ytSuzgec === k}">${
        k === "hepsi" ? "Hepsi" : YT_DURUM[k][0]} <span class="mono">${k === "hepsi" ? r.programlar.length : sayac[k]}</span></button>`).join("")}</div>
    <ul class="ytliste">${liste.map(p => {
      const d = YT_DURUM[p.durum] || [p.durum, "", ""];
      return `<li class="yt-${esc(p.durum)}">
        <div class="ytust"><b>${esc(p.ad)}</b> <span class="chip">%${p.ing} EN</span>
          <span class="chip ytdurum ${d[1]}" title="${esc(p.engel || d[2])}">${esc(d[0])}</span></div>
        ${p.engel ? `<div class="meta">${esc(p.engel)}</div>` : `<div class="ytsayi">
          <span>Puanınız <b class="mono">${ytPuan(p.puan)}</b>${p.fark != null ? ` <span class="mono ${p.fark >= 0 ? "ytarti" : "yteksi"}">${p.fark >= 0 ? "+" : ""}${Number(p.fark).toFixed(5)}</span>` : ""}</span>
          <span>Gereken AGNO <b class="mono">${p.gerekenGno != null ? Number(p.gerekenGno).toFixed(2) : p.gerekenUlasilmaz ? "4.00+" : "—"}</b></span>
          <span class="meta">${esc(p.tur)} tabanı ${r.sinavYili || "?"}: <span class="mono">${p.tabanYks == null ? "—" : Number(p.tabanYks).toFixed(p.resmiTaban ? 5 : 3)}</span></span>
        </div>`}
        <div class="ytgecmis">${ytGecmis(p.gecmis)}</div>
      </li>`;
    }).join("")}</ul>
    <div class="ibkaynak">Değerlendirme puanı = 0.40 × (ÖSYS puanınız / hedef programın sınav yılınızdaki taban puanı) + 0.60 × (AGNO'nuzun YÖK tablosuna göre yüzlük karşılığı / 100), md. 30/4 ve 30/6-c.
      “Gereken AGNO” son yılın tabanına ulaşmak için; taban, o yıl asil yerleşen son kişinin puanı. Geçmiş taban her yıl başvuranlara göre değişir; bu bir tahmindir.
      Kaynak: ${esc(r.kaynak)}; sonuçlar ${esc(r.yillar.join(", "))} (ÖİDB). Kontenjanlar her yıl ÖİDB duyurusunda ilan edilir.</div>`;
  kutu.querySelectorAll("[data-yt-suz]").forEach(b => b.addEventListener("click", () => {
    ytSuzgec = b.dataset.ytSuz; yatayTahminHesapla();
  }));
}
function yatayTahminDialog(){
  const v = yatayTahminOku();
  const yil = new Date().getFullYear();
  const yillar = [yil, yil - 1, yil - 2, yil - 3].filter(y => y >= 2023);
  const yilSec = v.yil || (yil - 1);
  openDialog(`
    <div class="eyebrow">Kurum içi yatay geçiş</div>
    <h2>Yatay geçiş şansı</h2>
    <p class="meta">Üniversiteye yerleştiğiniz yılın ÖSYS (YKS) puanını girin. Her İTÜ programı için yönergedeki değerlendirme puanınız hesaplanır ve geçmiş yıllarda o programa asil yerleşen son kişinin puanıyla karşılaştırılır. AGNO ve kredi transkriptinizden alınır. Girdiğiniz puan yalnız bu cihazda saklanır.</p>
    <div class="ibayar ytayar">
      <label>SAY puanı <input type="number" id="ytSay" class="mono" min="100" max="600" step="0.00001" inputmode="decimal" value="${esc(v.say || "")}" placeholder="ör. 498.12345"></label>
      <label>EA puanı <input type="number" id="ytEa" class="mono" min="100" max="600" step="0.00001" inputmode="decimal" value="${esc(v.ea || "")}" placeholder="isteğe bağlı"></label>
      <label>Sınav yılı <select id="ytYil">${yillar.map(y => `<option value="${y}"${Number(yilSec) === y ? " selected" : ""}>${y}</option>`).join("")}</select></label>
      <label>Yarıyıl <select id="ytYy">
        <option value=""${!v.yy ? " selected" : ""}>Krediden</option>
        <option value="3"${v.yy === "3" ? " selected" : ""}>3. yarıyıl</option>
        <option value="5"${v.yy === "5" ? " selected" : ""}>5. yarıyıl</option></select></label>
      <button type="button" class="ghost primary" id="ytHesapla">Hesapla</button>
    </div>
    <div id="ytSonuc" aria-live="polite"></div>`);
  $("#ytHesapla").addEventListener("click", () => {
    yatayTahminYaz({say: $("#ytSay").value, ea: $("#ytEa").value, yil: $("#ytYil").value, yy: $("#ytYy").value});
    yatayTahminHesapla();
  });
  yatayTahminHesapla();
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
/** ★ Faz 286 — sıradaki yaz okulunun resmî tarihleri; ilan edilmediyse boş. */
function yazTarihleri(){
  const k = gunKodu(new Date()), x = Object.entries(AKADEMIK_TAKVIM).find(([t, tk]) => t.slice(4) === "30" && tk.final[1] >= k);
  if(!x) return [];
  return [...DIGER_TAKVIM.filter(([a, , , tur]) => tur === "yaz" && a.slice(0, 4) === x[0].slice(0, 4)).map(([a, b, ad]) => [a, b, ad]),
    [x[1].bas, x[1].son, "Yaz okulu dersleri"], [x[1].final[0], x[1].final[1], "Yaz okulu sınavları"]].sort((a, b) => a[0].localeCompare(b[0]));
}
function yazTarihleriHTML(){
  const l = yazTarihleri();
  return l.length ? `<div class="kayittakvim"><b>Resmî tarihler</b><ul>${l.map(([a, b, ad]) =>
    `<li><span class="tarih">${esc(aralikYazi(a, b))}</span> <span>${esc(ad)}</span></li>`).join("")}</ul></div>` : "";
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
    ${yazTarihleriHTML()}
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
      /** @type {any} */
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
      data-setup="plan" style="margin-left:8px">Geçtiğiniz dersleri girin</button>` : ""}</div>`;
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
    || r === "YANDAL" ? r : "PLAN_DISI"}">${esc(r === "PLAN_DISI" ? "plan dışı" : rolYazi(r))}</span>` : "";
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
          ? `, ${p.remainingEctsUnknown ? "en az " : p.remainingEctsApprox ? "yaklaşık " : ""}<span class="mono">${p.remainingEcts}</span> AKTS`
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
  const kapandi = !!kayitKapandi();       // Faz 293: bu dönem artık ders alınamıyor
  const etkiBekliyor = R === T && T.whatIfPending;
  const etkiNotu = etkiBekliyor
    ? `<div class="note yhsimdi yhetkibekle" role="status">Bu dönem alınırsa bitişi
        değiştirecek dersler ve yaz okulu seçenekleri hesaplanıyor…</div>`
    : (R === T && YOL_ETKI.harita === T && YOL_ETKI.hata
      ? `<div class="meta yhetkihata">Bu dönem alınacak ders ve yaz okulu önerileri
          hesaplanamadı: ${esc(YOL_ETKI.hata)}</div>` : "");
  const simdi = !kapandi && (R.takeNow || []).length ? `<div class="note yhsimdi">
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
      alınacağı varsayılmıştır; kontenjan ve yaz okulu hesaba katılmamıştır.${yhSinirDugmesi(T, R)}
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
  /* ★ Faz 293 — ekle-bırak bittikten sonra kararı verilecek dönem sıradaki: kartı
     bitiş kartlarının hemen altında. Telefonda dört ekran aşağıdaydı, üstünde artık
     yapılamayacak bir "bu dönem alın" önerisi duruyordu. */
  const sirada = kapandi ? (R.terms || []).find(t => !t.current && !t.summer && !t.skipped && t.items.length) : null;
  const oteki = (R.terms || []).filter(t => t !== sirada);
  const nD = oteki.length, kol = m => nD ? Math.ceil(nD / Math.ceil(nD / m)) : m;
  const kayitGunu = sirada ? kayitGunum(gunKodu(new Date())) : null, siradaTk = sirada ? AKADEMIK_TAKVIM[sirada.code] : null;
  const tasinir = t => !t.current && !t.summer && !t.skipped && t.items.some(i => i.course && !i.exchange);
  const kart = t => `
    <section class="yhdonem${t.current ? " simdi" : ""}${t.summer ? " yaz" : ""}${t === sirada ? " sirada" : ""}${YH_TASI.has(t.code) ? " tasi" : ""}${
      t.items.length ? "" : " bos"}${t.skipped ? " atlandi" : ""}">
      <h3><span>${esc(t.label)}</span>${t === sirada ? '<span class="chip credit">sıradaki dönem</span>' : t.current
        ? '<span class="chip credit">bu dönem</span>'
        : t.summer ? `<span class="chip">${t.plannedSummer ? "planlı yaz okulu" : "yaz okulu"}</span>` : ""}</h3>
      <div class="yhkredi"><span class="mono">${t.credits}</span> kredi${yhAkts(t)}${
        t.current ? ` · ${esc(R.source || "")}` : ""}</div>
      ${t === sirada && kayitGunu && siradaTk && kayitGunu.iso <= siradaTk.son ? `<div class="yhkayit">Ders kaydınız: <b>${
        esc(tarihYazi(tarihG(kayitGunu.iso)))}</b> <span class="mono">${esc(kayitGunu.saat)}</span></div>` : ""}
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
            title="Planlarda bulunmamaktadır; bu dönemin ve öbür yarıyılın en son şubelerine bakıldı"
            >${i.season ? `yalnız ${i.season === "10" ? "Güz'de" : "Bahar'da"} açılıyor` : "iki yarıyılda da açılıyor"} (şubelerden)</span>` : ""}
          ${i.alsoSeasonSource === "onceki" ? `<span class="yhad"
            title="Plan farklı bir yarıyıl belirtmektedir; bu yarıyılın en son programında da şubesi vardı"
            >geçen ${i.alsoSeason === "10" ? "Güz'de de" : "Bahar'da da"} açıldı</span>` : ""}
          ${i.alsoSeasonSource === "gecmis" ? `<span class="yhad"
            title="Plan farklı bir yarıyıl belirtmektedir; ders geçmişte bu yarıyılda da açılmıştır"
            >geçmişte ${i.alsoSeason === "10" ? "Güz'de de" : "Bahar'da da"} verildi</span>` : ""}
          ${i.alsoSeasonSource === "secenek" && t.code.slice(4) === i.alsoSeason ? `<span class="yhad"
            title="Plan öbür yarıyılı yazıyor; bu havuzdan bu yarıyılda da yeterli sayıda ders açılıyor"
            >bu havuzdan ${i.alsoSeason === "10" ? "Güz'de de" : "Bahar'da da"} ders açılıyor</span>` : ""}
          ${i.openAs ? `<span class="yhad"
            title="${i.openAsTwin ? "Bu kodla şubesi yok; İngilizce şubesi programınıza açık"
              : "Bu kodla şubesi yok; resmî denkliği programınıza açık ve dilekçesiz sayılıyor"}"
            ><b class="mono">${esc(i.openAs)}</b> koduyla açılıyor</span>` : ""}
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
      ${tasinir(t) ? `<button type="button" class="ghost mini yhtasi" data-yhtasi="${esc(t.code)}" aria-pressed="${YH_TASI.has(t.code)}">Ders taşı</button>` : ""}
    </section>`;
  const donemler = `<h3 class="yhbolum">Dönem planı</h3>` + gecmisAciklama
    + `<div class="yhdonemler" style="--yhkol4:${kol(4)};--yhkol3:${kol(3)}">${oteki.map(kart).join("")}</div>`;
  const siradaHTML = sirada ? `<div class="yhsirada">${kart(sirada)}</div>` : "";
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
  /* ★★ Faz 241 — SONUÇ ÖNCE (sadeleştirme listesi, madde 9). Öncelik ve
     senaryo panosu bitiş kartlarının ÜSTÜNDEYDİ: sayfayı açan önce iki satır
     ayar görüyordu, cevabı (ne zaman biterim) ancak altında. Artık: senaryo
     şeridi (varsa) → bitiş kartları → katlı "Senaryoyu değiştir". Senaryo
     açıkken ya da kullanıcı açtıysa katlı açık kalıyor (`YH_AYAR_ACIK`). */
  const ayarlar = yhAyarKatli(`${yhOncelikPaneli(T, R)}${yhSenaryoPaneli(T)}`, R !== T);
  body.innerHTML = `${serit}<div class="yhprogramlar">${programlar}</div>${siradaHTML}${ayarlar}${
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
  const sinirBtn = $("#yhYukSinir");                     // Faz 313
  if(sinirBtn) sinirBtn.addEventListener("click", async () => {
    const geri = dugmeMesgul(sinirBtn, "hesaplanıyor…");
    yhAyar().maxLoad = T.loadLimit; await yhSenaryoKur(); geri(); });
  const zorSec = $("#yhZor");
  if(zorSec) zorSec.addEventListener("change", () => { yhAyar().zor = +zorSec.value; yhSenaryoKur(); });
  /* ★ Faz 158 — dönemin olası haftalık programı. */
  body.querySelectorAll("[data-olasi]").forEach(b => b.addEventListener("click", () => {
    const t = (R.terms || []).find(x => x.code === b.dataset.olasi);
    if(t) olasiProgramDialog(t, b);
  }));
  /* ★ Faz 149 — dersi bir döneme sabitle / sabiti kaldır. */
  body.querySelectorAll("[data-yhtasi]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.yhtasi, ac = !YH_TASI.has(k);
    if(ac) YH_TASI.add(k); else YH_TASI.delete(k);
    b.setAttribute("aria-pressed", String(ac)); b.closest(".yhdonem").classList.toggle("tasi", ac);
  }));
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
  /** @type {Array<[string, () => number]>} */ ([
    ["#yhYukKaydet", () => yhAyar().maxLoad],
    ["#yhYukSifirla", () => 0],
  ]).forEach(([id, deger]) => {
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
        ? ` <span>· ${esc(c.source)}</span>` : ""}</div>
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
    const q = hosgorKatla(filtre);
    const liste = (y.options || []).filter(o => !q
      || hosgorKatla([o.code, o.name, ...(o.already || [])].join(" ")).includes(q));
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
    <div class="note" style="margin:12px 0">${verdict}
      <button type="button" class="ghost mini" id="yatayTahminAc">Puanıma göre şansım (geçmiş tabanlar)</button></div>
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
  const ytAc = $("#yatayTahminAc");                      /* Faz 207 */
  if(ytAc) ytAc.addEventListener("click", () => { $("#basvuruDlg").close(); yatayTahminDialog(); });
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
        ? ` <span>· ${esc(c.source)}</span>` : ""}</div>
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

