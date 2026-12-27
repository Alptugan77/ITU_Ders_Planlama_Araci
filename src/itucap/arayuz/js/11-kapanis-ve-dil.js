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
const CEVIRI_OZEL = /(?<![\p{L}])(İTÜ|ÇAP|Ayazağa|Maçka|Gümüşsuyu|Taşkışla|Tuzla|Kepler|OBS|Ders Kayıt İşlemleri|e-Devlet|ÖİDB|ÖSYM|YÖK)(?![\p{L}])/gu;
const turkceMi = s => CEVIRI_TR.test(s.replace(CEVIRI_OZEL, ""));
/* Özel ad: bütün sözcükler büyük harfle (ya da harf dışıyla) başlıyor; ders
   adlarındaki bağlaçlar ("Atatürk İlkeleri ve İnkılap Tarihi") sayılmıyor. */
const OZEL_BAGLAC = new Set(["ve", "ile", "için", "and", "of", "the", "for", "to", "in", "de", "da"]);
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
/** ★ Faz 304 — kalıbın yakaladığı özel ad ("Bilgisayar ve Bilişim Binası",
    "Makina Müh. Giriş ve Etik") sözcük sözcük çevrilmiyor: içindeki "ve"
    İngilizcede "and" oluyordu. Yer tutucuyla geçip sonda geri konuyor. */
const sozcukCevir = s => s.replace(CEVIRI_SOZCUK.re, x => CEVIRI_SOZCUK.s[x] ?? x);
function kalipUygula(govde, re, yerine){
  const adlar = [], m = govde.match(re);
  const ic = yerine.replace(/\$(&|\d\d?)/g, (_, n) => {
    const iki = n.length === 2 && +n >= m.length;            // "$10" onuncu öbek yoksa "$1" + "0"
    const g = m[n === "&" ? 0 : iki ? +n[0] : +n] ?? "";
    /* Sözlükteki adlar (resmî tatiller) çevrilmeye devam ediyor. */
    const ad = / ve /.test(g) && ozelAd(g) && sozcukCevir(g) === g.replace(/ ve /g, " and ");
    return (ad ? `\uE000${adlar.push(g) - 1}\uE001` : g) + (iki ? n[1] : "");
  });
  let out = sozcukCevir(ic);
  for(const [pr, py] of CEVIRI_PARCA) out = out.replace(pr, py);
  return govde.replace(re, () => out.replace(/\uE000(\d+)\uE001/g, (_, i) => adlar[i]));
}
/** Bütün metin (boşlukları tekleştirilmiş) → çeviri ya da null. */
function cevirGovde(govde){
  let out = CEVIRI.tam[govde];
  if(out === undefined){
    for(const [re, yerine] of CEVIRI_KALIP){
      if(re.test(govde)){ out = kalipUygula(govde, re, yerine); break; }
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
    /* Faz 216 (axe, WCAG 2.5.3): ad görünen "EN"/"TR" ile başlıyor ve
       düğmenin `lang`ı olan HEDEF dilde; uzun açıklama `title`da. */
    b.setAttribute("aria-label", DIL === "en"
      ? "TR: arayüzü Türkçeye çevir" : "EN: switch the interface to English");
    b.setAttribute("title", DIL === "en"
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
  renderBugun();            // Faz 243 — ay kısaltması ("Ara" = Aralık, "Search" değil)
  araSorusuYaz();           // Faz 279
  dilUygula();
});
dilUygula();

/* ★★ FAZ 202 — ARAÇLAR (kullanıcı 10.12.2026: "can you look into ui and ux
   to make the features easily accessible and easy to use").
   Ölçüldü: ~20 araç yalnız bir görünümün içindeki düğmede, bir ders
   penceresinde ya da yalnız ⌘K paletinde duruyordu — "Geçiş intibakı"nın
   paletten başka GİRİŞİ YOKTU, yaz okulu planlayıcı yol haritası
   senaryosunun sonundaydı, W simülatörü ders penceresindeydi.
   Tek kayıt: Araçlar görünümü VE ⌘K paleti buradan okuyor; yeni bir araç
   bir kez eklenir, iki yerde birden görünür.
   `kosul`: araç o an anlamlı değilse (sunucu yok, görünüm kapalı) listede
   GÖSTERİLMİYOR — tıklayınca boş açılan bir araç, olmayan araçtan kötüdür
   (Faz 46 ilkesi). */
const ARAC_GRUPLARI = [
  ["kayit", "Kayıt haftası", "Programı Kepler'e taşımak ve seçenekleri tartmak için."],
  ["donem", "Dönem boyunca", "Takvim, puan ve çalışma; dönem içinde her hafta dönülen işler."],
  ["mezuniyet", "Mezuniyet ve başvurular", "Dilekçe, yaz okulu, geçiş ve değişim hesapları."],
  ["veri", "Veri ve cihazlar", "Yedek, aktarım, paylaşım ve geri bildirim."],
];
const detayKapat = () => { const d = $("#detail"); if(d && d.open) d.close(); };
const gorunumVar = id => acikGorunumler().some(([x]) => x === id);
const ARACLAR = [
  {grup: "kayit", ad: "Kayıt günü CRN listesi", yer: ["savedSection"], ac: () => crnDialog(),
   aciklama: "Kepler'e girilecek CRN'ler ve yedekleri; çevrimdışı da açılır.",
   anahtar: "crn kayıt kepler yedek registration day checklist"},
  {grup: "donem", ad: "Bu dönem aldığınız dersler", yer: ["bugunSection", "savedSection"], ac: () => derslerimDialog(),
   aciklama: "Derslerinizi kod, ad ya da CRN ile girin; OBS listesi de yapıştırılabilir.",
   anahtar: "derslerimi gir ekle düzenle crn'den program yükle kepler kayıt geri getir my courses enter load from crn"},
  {grup: "donem", ad: "Dönem notlarınız", yer: ["creditSection"], ac: () => donemNotDialog(), kosul: () => LIVE,
   aciklama: "Açıklanan harf notlarını seçin; dönem ortalamanız ve GNO’nuz hemen hesaplanır.",
   anahtar: "not gir harf notu açıklandı güz bahar dönem ortalaması gno enter grades letter grade term gpa results"},
  {grup: "kayit", ad: "Programları karşılaştır", yer: ["savedSection"], ac: () => karsilastirDialog(),
   aciklama: "Öneriler ve kayıtlı planlar yan yana: fark ve mini hafta.",
   anahtar: "kıyas karşılaştır alternatif plan compare timetables plans"},
  {grup: "kayit", ad: "Öğretim üyesi tercihleri", yer: ["candSection"], ac: () => tercihDialog(), kosul: () => LIVE,
   aciklama: "Tercih ettiğiniz ya da kaçındığınız hocalar öneriye girer.",
   anahtar: "hoca tercih sıralama seç instructor preferences"},
  {grup: "kayit", ad: "Katalogda ara", yer: ["blockSection"], ac: () => katalogDialog(),
   aciklama: "Planınızda olmayan bir dersi bütün katalogda bulur.",
   anahtar: "katalog ders ara bul seçmeli catalog search course"},
  {grup: "donem", ad: "Boş derslik bul", yer: ["bugunSection"], ac: () => bosDerslikDialog(),
   aciklama: "Seçtiğiniz saatte programlı dersi olmayan derslikler.",
   anahtar: "boş derslik sınıf oda çalışma bina empty classroom room study building"},
  {grup: "donem", ad: "Ring saatleri", yer: ["bugunSection", "schedSection"], ac: () => ringDialog(),
   aciklama: "Ayazağa yerleşke içi ring: duraktan sıradaki seferler ve dersten önceki son sefer.",
   anahtar: "ring servis otobüs durak yurt metro arı kapı vadi gölet kyk shuttle bus campus"},
  {grup: "donem", ad: "Yemekhane menüsü", yer: ["bugunSection"], ac: () => menuDialog(),
   kosul: () => !!(GUNLUK.bilgi && GUNLUK.bilgi.menu),
   aciklama: "Önümüzdeki günlerin öğle ve akşam menüsü, kalori ve alerjenlerle.",
   anahtar: "yemek yemekhane menü öğle akşam alerjen canteen cafeteria lunch dinner food"},
  {grup: "kayit", ad: "Konuya göre ders ara", yer: ["candSection", "blockSection"], ac: () => konuAramaDialog(),
   aciklama: "Haftalık konularda geçen dersler: örn. makine öğrenmesi.",
   anahtar: "konu içerik haftalık seçmeli ders ara topic content weekly elective search syllabus"},
  {grup: "donem", ad: "Takvime aktar & Vize/teslim tarihleri", yer: ["takvimSection", "devamSection"], ac: () => takvimDialog(),
   aciklama: "Program, finaller ve akademik takvim telefon takviminize (.ics).",
   anahtar: "ics takvim vize ödev proje teslim export calendar midterm homework deadline"},
  {grup: "donem", ad: "Toplu vize / ödev içe aktar", yer: ["takvimSection"], ac: () => topluTakvimDialog(),
   aciklama: "Ders izlencesindeki tarihleri tek seferde takvime ekler.",
   anahtar: "csv toplu vize ödev takvim aktar bulk import csv"},
  {grup: "donem", ad: "Dönem içi puan ve final hedefi",
   ac: () => { renderDonemPuan("", true); gorunumAc("creditSection", true); },
   kosul: () => gorunumVar("creditSection"),
   aciklama: "Vize ve ödev puanlarından finalde gereken not.",
   anahtar: "vize final puan baraj ortalama hesapla midterm in-semester score final target"},
  {grup: "donem", ad: "Dersten çekilme (W) simülatörü", yer: ["creditSection", "panels", "roadmapSection"], ac: () => cekilmeDialog(),
   aciklama: "Bir dersi bırakırsanız kredi tabanı ve mezuniyet ne olur.",
   anahtar: "çekilme drop bırak w kredi taban mezuniyet withdraw drop simulator"},
  {grup: "donem", ad: "Haftalık çalışma ve ders dosyaları",
   ac: () => gorunumAc("calismaSection", true), kosul: () => gorunumVar("calismaSection"),
   aciklama: "Her ders ve hafta için not, fotoğraf ve dosya.",
   anahtar: "haftalık çalışma ders notu fotoğraf pdf slayt dosya week study files images"},
  {grup: "donem", ad: "Resim / Duvar kâğıdı (PNG) & Yazdır", ac: () => resimDialog(),
   aciklama: "Haftalık programın telefon duvar kâğıdı ya da baskısı.",
   anahtar: "png resim duvar kağıdı telefon yazdır image wallpaper phone print"},
  {grup: "donem", ad: "Tek sayfa dönem özeti (PDF)", yer: ["takvimSection"], ac: () => donemOzetiYazdir(),
   aciklama: "Program, CRN'ler, vize ve finaller tek sayfada.",
   anahtar: "yazdır pdf özet vize final crn program one-page semester pdf"},
  {grup: "mezuniyet", ad: "Danışman özeti", yer: ["panels", "roadmapSection"], ac: () => danismanDialog(),
   aciklama: "Danışman görüşmesine götürülecek tek sayfalık durum.",
   anahtar: "danışman özet advisor summary"},
  {grup: "mezuniyet", ad: "Dilekçe taslağı üretici", yer: ["blockSection", "denklikSection", "suggestSection"],
   ac: () => { danismanDialog(); aracKaydir("#dilekceKutu", $("#detail")); },
   aciklama: "Denklik, çakışma ve kredi aşımı dilekçesi taslağı.",
   anahtar: "dilekçe fyk fakülte yönetim kurulu denklik çakışma kredi aşımı petition draft"},
  {grup: "mezuniyet", ad: "Yaz okulu planlayıcı", yer: ["roadmapSection", "basvuruSection"], ac: () => yazPlanDialog(),
   aciklama: "Yaz okulunda alacağınız dersleri yönetmeliğe göre denetler.",
   anahtar: "yaz okulu öğretimi başka üniversite 12 kredi dilekçe summer school planner other university"},
  {grup: "mezuniyet", ad: "Geçiş intibakı (yatay geçiş / DGS)", yer: ["basvuruSection", "suggestSection"], ac: () => intibakDialog(),
   aciklama: "Önceki üniversitedeki derslerinizin İTÜ'de neyin yerine sayılabileceği.",
   anahtar: "intibak muafiyet yatay geçiş dgs dikey önceki üniversite eşleştir transfer exemption course matching"},
  {grup: "mezuniyet", ad: "Yatay geçiş şansı (geçmiş taban puanlar)", yer: ["basvuruSection", "roadmapSection"],
   ac: () => yatayTahminDialog(),
   aciklama: "ÖSYS puanınız ve AGNO'nuzla hangi İTÜ programlarına geçebileceğiniz.",
   anahtar: "yatay geçiş kurum içi şans tahmin taban puan değerlendirme puanı ösys yks bölüm değiştir internal transfer chance prediction"},
  {grup: "mezuniyet", ad: "Kurum içi yatay geçiş simülatörü", ac: () => openBasvuru("yatay"),
   kosul: () => gorunumVar("basvuruSection"),
   aciklama: "Başka bir İTÜ programına geçişte sayılan dersler ve gereken not ortalaması.",
   anahtar: "yatay geçiş kurum içi transfer sayılan ders gno internal transfer simulator"},
  {grup: "mezuniyet", ad: "ÇAP / yandal başvuru koşulları",
   ac: () => gorunumAc("basvuruSection", true), kosul: () => gorunumVar("basvuruSection"),
   aciklama: "Başvuru şartları ve bu dönem haftanıza uyan program dersleri.",
   anahtar: "çap yandal başvuru koşul şart uyum double major minor application"},
  {grup: "mezuniyet", ad: "Değişim (Erasmus) öğrenim anlaşması", yer: ["basvuruSection"],
   ac: () => { gorunumAc("roadmapSection", true); aracKaydir("#roadmapSection .yhdegisim"); },
   kosul: () => gorunumVar("roadmapSection"),
   aciklama: "Karşı üniversitedeki dersler ve İTÜ'de neyin yerine sayılacağı.",
   anahtar: "erasmus değişim öğrenim anlaşması exchange learning agreement"},
  {grup: "veri", ad: "Bağlantı ve arkadaşla karşılaştır", yer: ["savedSection"], ac: () => paylasDialog(),
   aciklama: "Programınızı bağlantıyla paylaşır; arkadaşınızınkiyle ortak boşlukları gösterir.",
   anahtar: "paylaş bağlantı arkadaş ortak boş share link friend compare"},
  {grup: "veri", ad: "Şifreli QR / cihaz aktarımı", yer: ["setupbar"], ac: () => sifreliAktarimDialog(),
   aciklama: "Verilerinizi parolayla şifreleyip başka bir cihaza taşır.",
   anahtar: "şifreli qr cihaz aktarım senkronizasyon parola encrypted sync qr transfer"},
  {grup: "veri", ad: "Tam yedek indir / yükle", ac: () => gorunumAc("setupbar", true),
   kosul: () => gorunumVar("setupbar"),
   aciklama: "Devam, takvim ve notlar dahil her şeyin dosya yedeği.",
   anahtar: "yedek cihaz aktar devam takvim full backup restore transfer"},
  {grup: "donem", ad: "Seçmeli temaları", yer: ["candSection"], ac: () => secmeliTemalariAc(),
   aciklama: "Seçmeli havuzundaki dersleri haftalık konularına göre temalara ayırır: yapay zekâ, enerji, yapı…",
   anahtar: "seçmeli tema konu alan yapay zeka enerji havuz elective theme topic area pool"},
  {grup: "veri", ad: "Tema", ac: () => temaPenceresi(),
   aciklama: "Görünüşü seçin; açık, koyu ya da cihazınıza göre.",
   anahtar: "tema görünüş renk koyu açık karanlık gece gündüz arı hat defter teknik klasik ozalit blueprint yazı tipi theme dark light mode look appearance"},
  {grup: "veri", ad: "Yenilikler", ac: () => yeniliklerDialog(),
   aciklama: "Son eklenen araçlar ve değişiklikler.",
   anahtar: "yenilikler yeni özellik değişiklik neler yeni what's new changelog features"},
  {grup: "veri", ad: "Bildirimler", ac: () => bildirimDialog(), kosul: () => bildirimDestekli(),
   aciklama: "Dersten 10 dakika önce ve programınızdaki bir şubede yer açılınca; site açıkken.",
   anahtar: "bildirim uyarı hatırlatma alarm ders yaklaşıyor kontenjan yer açıldı notification alert reminder seat"},
  {grup: "veri", ad: "Ana ekrana ekle", ac: () => anaEkranDialog(), kosul: () => siteMi(),
   aciklama: "Siteyi telefonda uygulama gibi açar; simgeye basılı tutunca Bugün, Ara ve Kayıt günü.",
   anahtar: "ana ekran uygulama yükle kur kısayol telefon install home screen app shortcut pwa"},
  {grup: "veri", ad: "Hata bildir / öneri gönder", ac: () => geriBildirimDialog(),
   aciklama: "Bir sorunu ya da fikri GitHub'da bildirir.",
   anahtar: "hata bildir geri bildirim öneri sorun github bug report feedback suggestion"},
  {grup: "mezuniyet", ad: "GNO kurtarma planı", yer: ["schedSection"],
   ac: () => { void gnoKurtarmaDialog(); },
   kosul: () => !!(DATA.gpa && DATA.gpa.credits),
   aciklama: "Hedef ortalamaya ulaşmak için tekrarlanabilecek en etkili dersleri sıralar.",
   anahtar: "gno kurtarma ortalama yükseltme tekrar gpa recovery repeat"},
  {grup: "mezuniyet", ad: "Mezuniyet denetimi", yer: ["creditSection"],
   ac: () => { void mezuniyetDialog(); },
   aciklama: "Anadal, ÇAP/yandal, İngilizce kredi oranı, GNO, şartlı ders ve staj kontrol listesi.",
   anahtar: "mezuniyet denetim kontrol staj şartlı ingilizce graduation audit checklist"},
  {grup: "donem", ad: "Final çalışma planı", yer: ["schedSection"],
   ac: () => finalCalismaDialog(),
   kosul: () => !!(DATA.finalOzet && picks().length),
   aciklama: "İlan edilen finaller için kalan güne ve AKTS'ye göre günlük çalışma programı.",
   anahtar: "final çalışma plan takvim yoğunluk ics study plan exam"},
  {grup: "donem", ad: "Çalışma kartları ve Pomodoro", yer: ["calismaSection"],
   ac: () => gorunumAc("calismaSection", true),
   kosul: () => gorunumVar("calismaSection"),
   aciklama: "Aralıklı tekrar kartları, çalışma süresi sayacı ve sıfır kişisel verili ders paketi.",
   anahtar: "çalışma kart flashcard sm2 pomodoro sayaç ders paketi study deck timer"},
];
/* Aracın görünüm ya da pencere İÇİNDEKİ yerine götürür. ⚠️ `scrollIntoView`
   değil (Faz 48 kuralı): görünüm yeni açıldığında ölçü bir kare sonra geliyor. */
function aracKaydir(secici, kap){
  setTimeout(() => {
    const el = document.querySelector(secici);
    if(!el) return;
    if(kap && kap.open){
      kap.scrollTo({top: el.offsetTop - 16, behavior: "smooth"});
      return;
    }
    scrollTo({top: el.getBoundingClientRect().top + scrollY - 16, behavior: "smooth"});
  }, 80);
}
function araclarUygun(){
  return ARACLAR.filter(a => {
    try{ return !a.kosul || a.kosul(); }catch(_){ return false; }
  });
}
/* ★★ FAZ 205 — İLGİLİ ARAÇLAR. Araçlar görünümü "hepsi nerede"yi çözdü;
   ama öğrenci bir aracı en çok, o aracın konusundaki görünümdeyken arıyor
   (yol haritasındayken yaz okulu, başvurudayken intibak). Her aracın `yer`i
   o görünümlerin sonunda kısa bir satır olarak çıkıyor; sonunda "Bütün
   araçlar". Görünüm her açıldığında yeniden ekleniyor: bölümlerin kendi
   çizimi kartın içeriğini değiştirebiliyor. */
function ilgiliAraclar(id){
  const el = document.getElementById(id);
  if(!el) return;
  const eski = el.querySelector(":scope > .ilgiliarac");
  if(eski) eski.remove();
  const liste = araclarUygun().filter(a => (a.yer || []).includes(id));
  if(!liste.length) return;
  el.insertAdjacentHTML("beforeend", `<nav class="ilgiliarac" aria-label="İlgili araçlar">
    <span class="ilgilibaslik">İlgili araçlar</span>${liste.map(a =>
      `<button type="button" class="ghost mini" data-ilgili="${ARACLAR.indexOf(a)}">${esc(a.ad)}</button>`).join("")}${
      gorunumVar("araclarSection") ? `<button type="button" class="ghost mini ilgilitum" data-ilgili-tum>Bütün araçlar</button>` : ""}
  </nav>`);
  const nav = el.querySelector(":scope > .ilgiliarac");
  nav.querySelectorAll("[data-ilgili]").forEach(b => b.addEventListener("click", () =>
    aracAc(ARACLAR[Number(b.dataset.ilgili)])));
  const tum = nav.querySelector("[data-ilgili-tum]");
  if(tum) tum.addEventListener("click", () => gorunumAc("araclarSection", true));
}
/* ★★ FAZ 240 — ARAÇLARDA ARAMA VE SON KULLANILANLAR (sadeleştirme listesi,
   madde 8). Sayfa 27 kartı dört grupta diziyordu; aranan araç için sayfayı
   taramak gerekiyordu. Üstte bir süzgeç (Faz 230 hoşgörülü arama: "yaz
   okul", "dilekce" bulur; İngilizce adlar da aranıyor) ve son açılan dört
   araç ("Son kullandıklarınız"). Kayıt `itucap.aracSon` (araç adları);
   yedeğe girmiyor, yalnız bu tarayıcının kolaylığı. */
const ARAC_SON_EN_COK = 4;
function aracSonListe(){
  try{
    const v = JSON.parse(localStorage_get("aracSon") || "[]");
    return Array.isArray(v) ? v.filter(x => typeof x === "string") : [];
  }catch(e){ return []; }
}
function aracAc(a){
  detayKapat();
  const son = [a.ad, ...aracSonListe().filter(x => x !== a.ad)].slice(0, ARAC_SON_EN_COK);
  localStorage_set("aracSon", JSON.stringify(son));
  a.ac();
}
/* ★★ FAZ 299 — SAYFA GÜNÜN İŞİYLE AÇILIYOR. Telefonda 3755 px'lik kart
   duvarıydı: final haftasında "Final çalışma planı" 1900 px aşağıdaydı.
   Üstte o günlerde en çok gereken altı araç, altında gruplar kapalı
   (bilgisayarda açık). Mevsim takvimden; takvim bilinmiyorsa yalnız gruplar. */
const ARAC_MEVSIM = {
  final: ["Finaller için", ["Final çalışma planı", "Dönem içi puan ve final hedefi", "Dönem notlarınız", "Çalışma kartları ve Pomodoro",
    "Boş derslik bul", "Ring saatleri", "Yemekhane menüsü", "Tek sayfa dönem özeti (PDF)"]],
  kayit: ["Kayıt için", ["Kayıt günü CRN listesi", "Programları karşılaştır", "Bu dönem aldığınız dersler", "Katalogda ara",
    "Seçmeli temaları", "Öğretim üyesi tercihleri", "Dersten çekilme (W) simülatörü"]],
  ders: ["Bu hafta işinize yarayacaklar", ["Takvime aktar & Vize/teslim tarihleri", "Haftalık çalışma ve ders dosyaları", "Boş derslik bul",
    "Ring saatleri", "Yemekhane menüsü", "Dönem içi puan ve final hedefi", "Toplu vize / ödev içe aktar"]],
  ara: ["Dönem arasında", ["Dönem notlarınız", "Mezuniyet denetimi", "GNO kurtarma planı", "Kurum içi yatay geçiş simülatörü", "ÇAP / yandal başvuru koşulları",
    "Yaz okulu planlayıcı", "Danışman özeti", "Değişim (Erasmus) öğrenim anlaşması"]],
};
const ARAC_MEVSIM_EN_COK = 6;
function aracMevsimi(an = SIMDI()){
  /* Katalogdaki değil, takvimdeki dönem: katalog eski kalsa da sayfa doğru işle açılsın. */
  const k = gunKodu(an.tarih), x = ASIL_DONEMLER.find(([, t]) => t.bas <= k && k <= t.final[1]);
  const kod = x ? x[0] : surenDonem(an.tarih), d = takvimDurumu(an.tarih, kod);
  if(!d) return "";
  const derste = d.tur === "ders" || d.tur === "tatil";
  if(d.tur === "bitti" || d.tur === "final" || (derste && gunFarki(AKADEMIK_TAKVIM[kod].final[0], k) <= 21)) return "final";
  if(KAYIT_TAKVIMI.some(([a, b, ad]) => /kayd|ekle-bırak/.test(ad) && gunFarki(a, k) <= 10 && k <= b)) return "kayit";
  return derste ? "ders" : "ara";
}
const ARAC_ACIK = {};
const genisEkran = () => matchMedia("(min-width:1100px)").matches;
function aracKart(a){
  return `<li><button type="button" class="aracoge"
        data-arac="${ARACLAR.indexOf(a)}"><span class="aracad">${esc(a.ad)}</span
        ><span class="aracaciklama">${esc(a.aciklama)}</span></button></li>`;
}
function renderAraclar(){
  const kutu = $("#araclarBody");
  if(!kutu) return;
  const uygun = araclarUygun();
  const girdi = /** @type {HTMLInputElement|null} */ ($("#aracAra"));
  const q = girdi ? girdi.value.trim() : "";
  if(q){
    const metin = (a) => [a.ad, a.aciklama, cevir(a.ad), cevir(a.aciklama)].join(" ");
    const {liste, yakin} = hosgorSuz(uygun, q, metin);
    kutu.innerHTML = liste.length
      ? `<section class="aracgrup" aria-labelledby="aracGrup-sonuc">
          <h3 id="aracGrup-sonuc">${esc(`Sonuçlar (${liste.length})`)}</h3>${
            yakin ? `<p class="meta">Tam eşleşme yok; yakın sonuçlar.</p>` : ""}
          <ul class="aracliste">${liste.map(aracKart).join("")}</ul></section>`
      : `<p class="meta aracyok">Eşleşen araç yok. Ders ya da CRN arıyorsanız üstteki Ara (⌘K) kullanılabilir.</p>`;
  }else{
    const bul = adlar => adlar.map(ad => uygun.find(a => a.ad === ad)).filter(Boolean);
    const son = bul(aracSonListe()), [mevBas, mevAd] = ARAC_MEVSIM[aracMevsimi()] || ["", []], mev = bul(mevAd).slice(0, ARAC_MEVSIM_EN_COK);
    kutu.innerHTML = (mev.length ? `<section class="aracgrup aracmevsim" aria-labelledby="aracGrup-mevsim">
      <h3 id="aracGrup-mevsim">${esc(mevBas)}</h3>
      <ul class="aracliste">${mev.map(aracKart).join("")}</ul></section>` : "")
    + (son.length ? `<section class="aracgrup aracson" aria-labelledby="aracGrup-son">
      <h3 id="aracGrup-son">Son kullandıklarınız</h3>
      <ul class="aracliste">${son.map(aracKart).join("")}</ul></section>` : "")
    + ARAC_GRUPLARI.map(([g, ad, alt]) => {
      const liste = uygun.filter(a => a.grup === g);
      if(!liste.length) return "";
      return `<details class="aracgrup arackatli" data-aracgrup="${g}"${(ARAC_ACIK[g] ?? (genisEkran() || !mev.length)) ? " open" : ""}>
      <summary><h3>${esc(ad)}</h3> <span class="meta">${liste.length} araç</span></summary><p class="meta">${esc(alt)}</p>
      <ul class="aracliste">${liste.map(aracKart).join("")}</ul></details>`;
    }).join("");
    kutu.querySelectorAll("[data-aracgrup] > summary").forEach(s => s.addEventListener("click", () => {
      const g = /** @type {HTMLDetailsElement} */ (s.parentElement); ARAC_ACIK[g.dataset.aracgrup] = !g.open; }));
  }
  kutu.querySelectorAll("[data-arac]").forEach(b => b.addEventListener("click", () =>
    aracAc(ARACLAR[Number(b.dataset.arac)])));
}
document.addEventListener("input", ev => {
  const t = /** @type {any} */ (ev.target);
  if(t && t.id === "aracAra") renderAraclar();
});
/** Faz 299 — kılavuz telefonda başlıklarıyla: 5876 px'lik metin yerine konu
    listesi. Şablonda hepsi açık; ilk açılışta dar ekranda kapanıyor.
    "Başlarken" henüz kurulum yapmamış öğrencide açık kalıyor. */
let KILAVUZ_HAZIR = false;
function kilavuzHazirla(){
  if(KILAVUZ_HAZIR) return;
  KILAVUZ_HAZIR = true;
  const kurulu = !!((SETUP && (SETUP.transcript || []).length) || (DATA.savedPicks && (DATA.savedPicks.picks || []).length));
  document.querySelectorAll("#yardimSection details").forEach(x => {
    const d = /** @type {HTMLDetailsElement} */ (x);
    d.open = genisEkran() || (d.dataset.kilavuz === "basla" && !kurulu);
  });
}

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
  /* Faz 202 — hızlı işlemler artık `ARACLAR` kaydından: Araçlar görünümü
     ile palet aynı listeyi okuyor, biri eksik kalamıyor. */
  araclarUygun().forEach(a => {
    ogeler.push({
      grup: "Hızlı işlemler",
      baslik: a.ad,
      alt: "eylem",
      ara: araBirlestir([a.ad, a.anahtar, a.aciklama]),
      eylem: () => aracAc(a),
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

/* ★ Faz 244 — aynı kutu soruya da cevap veriyor (`asistanCevapla`). Cevap
   varsa Enter cevabın düğmesine basar; ok tuşları sonuç listesine geçer.
   Tek kelimelik aramada (ör. "final") Enter eskisi gibi ilk sonucu açar. */
function hizliAraDialog(soru = ""){
  const tum = paletVerisi();
  const katliOnbellek = new WeakMap();
  let secIdx = 0, gorunen = [], cevap = null;
  /* Faz 288 — `kat`: katalogdan gelenler, `bekle`: istek yolda. */
  let kat = [], katSoz = "", bekle = false, katHata = "", katZaman = 0;
  /* Faz 297 — `baglam`: "peki yarın?"ın bağlanacağı önceki soru. Yeni bir soru
     yazılmaya başlanınca yenileniyor, yazarken değişmiyor. */
  let baglam = oncekiSoru(), eskiMetin = "", hatirZaman = 0;
  const hatirla = () => { clearTimeout(hatirZaman); if(cevap && !cevap.is && !cevap.geri && !cevap.bitti && eskiMetin) soruyuHatirla(cevap.anla || eskiMetin); };
  openDialog(`
    <div class="eyebrow">Hızlı arama (Ctrl+K)</div>
    <h2 style="margin-bottom:4px">Arayın ya da sorun</h2>
    <input type="search" id="paletAra" class="paletara" autocomplete="off" autofocus
      placeholder="Örn. yarın ne dersim var, MAT 103E, hoca adı" value="${esc(soru)}"
      aria-label="Ders, CRN, hoca veya bölüm arayın ya da soru sorun">
    <div id="paletCevap" class="paletcevap" role="status"></div>
    <div id="paletSonuc" class="paletlist" role="listbox" aria-label="Arama sonuçları"></div>`);
  const inp = $("#paletAra"), kutu = $("#paletSonuc"), cevapKutu = $("#paletCevap");
  const sorCipleri = () => `<div class="sorular" data-cevirme><span class="meta">${esc(iki("Şunları da sorabilirsiniz:", "You can also ask:"))}</span>
    ${soruCipleri(soruOnerileri(), "data-sor")}<span class="meta">${esc(iki("Ya da yazın, ben yapayım:", "Or type it and I'll do it:"))}</span>${soruCipleri(isOnerileri(SIMDI(), bugunDersleri()), "data-sor")}</div>`;
  /** `hazir`: işin ardından gelen cevap; yazılan metinden hesaplanmıyor (Faz 289). */
  const cevapCiz = (hazir = null) => {
    const q = hazir ? "" : (inp.value || "").trim();
    if(!q || !eskiMetin || q[0].toLowerCase() !== eskiMetin[0].toLowerCase() || q.length < eskiMetin.length - 4) baglam = oncekiSoru();
    eskiMetin = q;
    cevap = hazir || (q ? soruCevabi(q, baglam) : null);
    const devam = cevap ? devamOnerileri(cevap.anla || q, cevap) : [];
    cevapKutu.innerHTML = cevap ? asistanHTML(cevap) + (devam.length ? `<div class="asdevam" data-cevirme>${soruCipleri(devam, "data-sor")}</div>` : "") : q ? "" : sorCipleri();
    clearTimeout(hatirZaman); hatirZaman = setTimeout(hatirla, 600);
    /* Cevap varken yazım hatasına yakın sonuçlar gürültü; ders kodu varsa
       sonuçlar yalnız o dersi arıyor. */
    const {liste} = hosgorSuz(tum, cevap && cevap.kod || q, o => o.ara, katliOnbellek);
    secIdx = cevap && (/\s/.test(q) || !liste.length) ? -1 : 0;
  };
  const yaz = s => { hatirla(); eskiMetin = ""; inp.value = s; cevapCiz(); katalogIste(); ciz(); inp.focus(); };
  const goster = c => { inp.value = ""; cevapCiz(c); katalogIste(); ciz(); inp.focus(); };
  /** İşi yapar ya da geri alır; sonucu aynı kutuya yazar. */
  const isYap = async (f, sonra) => {
    const b = cevapKutu.querySelector("[data-as-is],[data-as-geri]"), eski = b && b.textContent;
    if(b){ if(b.disabled) return; b.disabled = true; }
    try{
      const bekle = f();
      if(bekle && bekle.then && b){ b.textContent = iki("Kaydediliyor…", "Saving…"); await bekleBoyansin(); }
      const c = sonra(await bekle);
      if(cevapKutu.isConnected) goster(c);
    }catch(err){ if(b){ b.disabled = false; b.textContent = eski; hataBildir(b, err); } }
  };
  const katalogIste = () => {
    clearTimeout(katZaman);
    const soz = LIVE && (!cevap || cevap.konu) ? paletKatalogSozu(inp.value || "") : "";
    if(soz === katSoz) return;
    katSoz = soz; kat = []; katHata = ""; bekle = !!soz;
    if(soz) katZaman = setTimeout(async () => {
      let l = [], hata = "";
      try{ l = await paletKatalogAra(soz, tum); }catch(e){ hata = e.message; }
      if(soz !== katSoz || !kutu.isConnected) return;          // geciken eski cevap yenisini ezmesin
      kat = l; katHata = hata; bekle = false; ciz();
    }, 220);
  };
  const ciz = () => {
    const qRaw = cevap && cevap.kod || (inp.value || "").trim();
    /* ★ Faz 230 — aksansız, yazım hatasına hoşgörülü (`hosgorSuz`). */
    const bulunan = qRaw ? paletBirlestir(hosgorSuz(tum, qRaw, o => o.ara, katliOnbellek), kat, katSoz)
      : {liste: tum.filter(o => o.grup === "Bölümler" || o.grup === "Hızlı işlemler"), yakin: false};
    const yakin = bulunan.yakin && !cevap;
    gorunen = cevap && (cevap.is || cevap.secim || cevap.geri || cevap.bitti) || bulunan.yakin && cevap ? [] : bulunan.liste.slice(0, cevap ? 6 : qRaw ? 24 + kat.length : 16);
    if(secIdx >= gorunen.length) secIdx = cevap ? -1 : 0;
    if(!gorunen.length){
      /* Faz 252 — cevabı olmayan soru: isteyen, metni kendisi görüp gönderir. */
      kutu.innerHTML = cevap ? "" : bekle ? `<div class="empty">Katalogda aranıyor…</div>` : `<div class="empty">${katHata ? esc(katHata) : "Eşleşen ders, CRN, hoca veya bölüm bulunamadı."}</div>${sorCipleri()}${
        /\S\s+\S/.test(qRaw) ? `<button type="button" class="ghost mini soruoner" data-soru-oner>Bu soruya cevap eklenmesini öner</button>` : ""}`;
      return;
    }
    let sonGrup = "";
    kutu.innerHTML = (yakin ? `<div class="meta paletyakin">Tam eşleşme yok; yazım hatasına yakın sonuçlar</div>` : "")
      + gorunen.map((o, idx) => {
      const bas = o.grup !== sonGrup ? `<div class="paletgrup">${esc(o.grup)}</div>` : "";
      sonGrup = o.grup;
      return bas + `<button type="button" class="paletoge${idx === secIdx ? " etkin" : ""}"
        role="option" aria-selected="${idx === secIdx}" data-pidx="${idx}">
        <span><b class="mono${/^\p{Lu}{2,4} \d+\S*$/u.test(o.baslik) ? " paletkod" : ""}">${esc(o.baslik)}</b></span>
        <span class="meta">${esc(o.alt)}</span>
      </button>`;
    }).join("");
    kutu.querySelectorAll("[data-pidx]").forEach(b => b.addEventListener("click", () => {
      const o = gorunen[Number(b.dataset.pidx)];
      if(o && o.eylem) o.eylem();
    }));
  };
  if(inp){
    inp.addEventListener("input", () => { cevapCiz(); katalogIste(); ciz(); });
    $("#detail").querySelectorAll("#paletCevap,#paletSonuc").forEach(k => k.addEventListener("click", ev => {
      const b = /** @type {any} */ (ev.target).closest("[data-sor],[data-as-git],[data-soru-oner],[data-as-is],[data-as-geri],[data-as-secim]");
      if(!b) return;
      if(b.hasAttribute("data-soru-oner")){ geriBildirimDialog("oneri", `${iki("Cevaplanmasını istediğim soru", "Question I'd like answered")}: ${inp.value.trim()}`); return; }
      if(b.dataset.sor) yaz(b.dataset.sor);
      else if(b.dataset.asSecim){ const x = cevap.secim[+b.dataset.asSecim]; if(x.soru) yaz(x.soru); else goster(x.cevap()); }
      else if(b.hasAttribute("data-as-is")) void isYap(cevap.is.yap, c => c);
      else if(b.hasAttribute("data-as-geri")) void isYap(cevap.geri, () => ({bitti: true, bas: iki("Geri alındı.", "Undone."), satir: []}));
      else if(cevap && cevap.git) cevap.git.ac();
    }));
    inp.addEventListener("keydown", (e) => {
      if(e.key === "ArrowDown"){
        e.preventDefault();
        if(gorunen.length){ secIdx = (secIdx + 1) % gorunen.length; ciz(); }
      }else if(e.key === "ArrowUp"){
        e.preventDefault();
        if(gorunen.length){ secIdx = (Math.max(secIdx, 0) - 1 + gorunen.length) % gorunen.length; ciz(); }
      }else if(e.key === "Enter"){
        e.preventDefault();
        const o = gorunen[secIdx];
        hatirla();
        if(o && o.eylem) o.eylem();
        else if(cevap && cevap.is) void isYap(cevap.is.yap, c => c);
        else if(cevap && !cevap.geri && !cevap.secim && cevap.git) cevap.git.ac();
      }
    });
  }
  cevapCiz(); katalogIste(); ciz();
  setTimeout(() => inp && inp.focus(), 10);
}

const hizliAraDugme = $("#hizliAraBtn");
if(hizliAraDugme) hizliAraDugme.addEventListener("click", () => hizliAraDialog());
document.addEventListener("keydown", (e) => {
  if((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === "k"){
    e.preventDefault();
    hizliAraDialog();
  }
});

/* ★★ Faz 218 — ANA EKRAN KISAYOLLARI. Manifestte (`ui.web_manifest`)
   üç kısayol var: simgeye basılı tutunca "Bugün", "Ara", "Kayıt günü".
   Her biri `./?ac=…` açıyor; ilk çizimden sonra (`baglantidanYukle`
   gibi, 10-cap-ve-kademeler.js) burada yerine getiriliyor ve adres
   temizleniyor (yenileyince yeniden açılmasın). Bilinmeyen değer yok
   sayılıyor. Çevrimdışı da çalışıyor: sw.js kabuğu `ignoreSearch` ile buluyor. */
const KISAYOL_EYLEM = {
  bugun: () => {
    /* Faz 243 — kayıtlı program varsa Bugün; yoksa eskisi gibi programın bugünü. */
    if(acilisGorunumu() === "bugunSection"){ gorunumAc("bugunSection", true); return; }
    gorunumAc("schedSection", true);
    /* Telefonda gün şeridindeki bugünün düğmesi (Faz 157; scrollIntoView değil, Faz 48). */
    requestAnimationFrame(() => {
      const b = document.querySelector(`#daylist .gunatla [data-gun="${SIMDI().gun}"]`);
      if(b && matchMedia("(max-width: 700px)").matches) /** @type {HTMLElement} */ (b).click();
    });
  },
  ara: () => hizliAraDialog(),
  kayit: () => crnDialog(),
};
function kisayolDegeri(adres){
  try{
    const ac = new URL(adres).searchParams.get("ac");
    return ac && Object.prototype.hasOwnProperty.call(KISAYOL_EYLEM, ac) ? ac : "";
  }catch(e){ return ""; }
}
function kisayolAc(){
  const ac = kisayolDegeri(location.href);
  if(!ac) return false;
  const u = new URL(location.href);
  u.searchParams.delete("ac");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
  KISAYOL_EYLEM[ac]();
  return true;
}

/* ★ FAZ 219 — SAYFA AÇIKKEN BİLDİRİM. Sunucu ve push yok: site bir sekmede
   açık kaldıkça dakikada bir bakılıyor. (1) Programdaki bir ders 10 dakika
   içinde başlıyorsa (tatil/sınav haftasında değil). (2) Yalnız statik sitede:
   5 dakikada bir itu-helper kontenjanı alınıyor; programınızdaki ya da
   izlediğiniz bir dersin şubesinde yer açıldıysa (10i-izleme.js). Ayar ve gönderilenler
   yalnız bu tarayıcıda (localStorage). */
const BILDIRIM_ANAHTAR = "itucap.bildirim";
const BILDIRIM_GIDEN = "itucap.bildirimGiden";
const BILDIRIM_ONCE_DK = 10;
const BILDIRIM_KONTENJAN_MS = 5 * 60 * 1000;
function bildirimAyar(){
  try{ return JSON.parse(localStorage.getItem(BILDIRIM_ANAHTAR) || "null") || {}; }catch(e){ return {}; }
}
function bildirimAyarYaz(a){
  try{ localStorage.setItem(BILDIRIM_ANAHTAR, JSON.stringify(a)); }catch(e){ /* gizli sekme */ }
}
function bildirimDestekli(){ return typeof Notification !== "undefined"; }
function bildirimIzinli(){ return bildirimDestekli() && Notification.permission === "granted"; }
/** Bugünün tarihiyle anahtarlar: aynı ders/şube için günde bir bildirim,
    sayfa yenilense de. */
function bildirimGittiMi(anahtar, gun){
  let k = null;
  try{ k = JSON.parse(localStorage.getItem(BILDIRIM_GIDEN) || "null"); }catch(e){ k = null; }
  if(!k || k.gun !== gun) k = {gun, anahtar: []};
  if(k.anahtar.includes(anahtar)) return true;
  k.anahtar.push(anahtar);
  try{ localStorage.setItem(BILDIRIM_GIDEN, JSON.stringify(k)); }catch(e){ /* önemli değil */ }
  return false;
}
async function bildirimGonder(baslik, govde, etiket){
  if(!bildirimIzinli()) return false;
  const secenek = {body: govde, tag: etiket || baslik, icon: "icon-192.png", lang: DIL === "en" ? "en" : "tr"};
  try{
    /* Android Chrome sayfadan `new Notification` kabul etmiyor: servis işçisi. */
    const kayit = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if(kayit){ await kayit.showNotification(baslik, secenek); return true; }
    const n = new Notification(baslik, secenek);
    n.onclick = () => { window.focus(); n.close(); };
    return true;
  }catch(e){ return false; }
}
/** `dersler`: [{p, m}] (m.day 1–7, m.start dakika). `an`: {gun, dk}.
    Başlamasına 0 < fark ≤ `once` dakika kalan dersler. */
function dersHatirlatmalari(dersler, an, once){
  return dersler.filter(x => x.m.day === an.gun && x.m.start - an.dk > 0 && x.m.start - an.dk <= once)
    .map(x => ({...x, fark: x.m.start - an.dk, anahtar: `ders:${x.p.cand.course}:${x.m.start}`}));
}
function bugunKodu(t){
  const d = t || new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function bildirimDersTuru(an){
  const durum = takvimDurumu(an.tarih);
  if(durum && durum.tur !== "ders") return 0;
  const gun = bugunKodu(an.tarih);
  const liste = dersHatirlatmalari(picks().flatMap(p => p.sec.meetings.map(m => ({p, m}))), an, BILDIRIM_ONCE_DK);
  let n = 0;
  liste.forEach(x => {
    if(bildirimGittiMi(x.anahtar, gun)) return;
    const yer = x.p.sec.online ? dilde("çevrimiçi") : yerYazi(x.m);
    bildirimGonder(dilde("Ders yaklaşıyor"), `${x.p.cand.course} · ${hhmm(x.m.start)} · ${yer}`, x.anahtar);
    n++;
  });
  return n;
}
let BILDIRIM_KONTENJAN_SON = 0;
function bildirimTuru(){
  try{ if(bildirimIzinli() && bildirimAyar().ders) bildirimDersTuru(SIMDI()); }catch(e){ /* önemli değil */ }
  bildirimKontenjanTuru(Date.now()).catch(() => 0);          // 10i: izlenen ders varsa izin gerekmez
}
setInterval(bildirimTuru, 60000);
/** `onceden`: kutusu işaretli gelecek seçenekler (izleme düğmesi: {kontenjan: true}). */
function bildirimDialog(onceden){
  const a = {...bildirimAyar(), ...onceden};
  const ios = iosCihaz() && !uygulamaOlarakAcik();
  const izin = bildirimDestekli() ? Notification.permission : "yok";
  const durum = izin === "yok"
    ? (ios ? "iPhone'da bildirim yalnız ana ekrana eklenmiş siteden gösterilir. Önce siteyi ana ekrana ekleyin, sonra oradan açın."
       : "Bu tarayıcı bildirim göstermiyor.")
    : izin === "denied" ? "Bildirim izni bu site için tarayıcı ayarlarında kapalı. Açmak için adres çubuğundaki site ayarlarından izin verin."
    : izin === "granted" ? "Bildirim izni verildi." : "Seçip kaydedince tarayıcı bir kez izin soracak.";
  openDialog(`
    <div class="eyebrow">Araçlar</div>
    <h2>Bildirimler</h2>
    <p>${esc(durum)}</p>
    <label class="tickbox" style="white-space:normal"><input type="checkbox" id="bdlDers"${a.ders ? " checked" : ""}>
      <span>Dersten 10 dakika önce (yer ve saatle)</span></label>
    ${siteMi() ? `<label class="tickbox" style="white-space:normal"><input type="checkbox" id="bdlKont"${a.kontenjan ? " checked" : ""}>
      <span>Programımdaki ya da izlediğim bir derste yer açılınca</span></label>
    <p class="hint">Kontenjan 5 dakikada bir itu-helper'dan alınır; yalnız bu dosya indirilir.</p>
    <div id="izlemeListe">${izlemeListesiHTML()}</div>` : ""}
    <p class="hint">Bildirimler yalnız site bir sekmede açıkken gelir; site kapalıyken bildirim gelmez. Hiçbir sunucuya kayıt yapılmaz.</p>
    ${izin === "yok" && ios ? `<button type="button" class="ghost" id="bdlAnaEkran">Ana ekrana ekle</button>` : ""}
    ${izin !== "yok" && izin !== "denied" ? `<button type="button" class="ghost primary" id="bdlKaydet">Kaydet</button>` : ""}
    <p class="meta" id="bdlSonuc" aria-live="polite"></p>`);
  izlemeListesiBagla($("#detailBody"));                       // Faz 262
  const ae = document.getElementById("bdlAnaEkran");
  if(ae) ae.addEventListener("click", () => anaEkranDialog());
  const kb = document.getElementById("bdlKaydet");
  if(kb) kb.addEventListener("click", async () => {
    const yeni = {ders: !!document.getElementById("bdlDers")?.checked,
                  kontenjan: !!document.getElementById("bdlKont")?.checked};
    let izinS = Notification.permission;
    if((yeni.ders || yeni.kontenjan) && izinS === "default"){
      try{ izinS = await Notification.requestPermission(); }catch(e){ izinS = "denied"; }
    }
    const sonuc = document.getElementById("bdlSonuc");
    if((yeni.ders || yeni.kontenjan) && izinS !== "granted"){
      bildirimAyarYaz({});
      if(sonuc) sonuc.textContent = dilde("İzin verilmedi; bildirimler kapalı.");
      return;
    }
    bildirimAyarYaz(yeni);
    if(yeni.ders || yeni.kontenjan){
      bildirimGonder(dilde("Bildirimler açık"), dilde("Site açık kaldıkça haber vereceğiz."), "bildirim-deneme");
      if(sonuc) sonuc.textContent = dilde("Kaydedildi. Deneme bildirimi gönderildi.");
    }else if(sonuc) sonuc.textContent = dilde("Bildirimler kapalı.");
  });
}

/* (Cümlelerde <b> yok: çevirici metin düğümünü bütün olarak çeviriyor.)
   Ana ekrana ekleme: Chrome/Android `beforeinstallprompt` olayını veriyor
   (düğmeyle kurulum); iOS Safari vermiyor, orada yol tarifi yazılıyor.
   Zaten uygulama olarak açıksa (standalone) araç bunu söylüyor. */
let KURULUM_ISTEMI = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); KURULUM_ISTEMI = e; });
function uygulamaOlarakAcik(){
  return matchMedia("(display-mode: standalone)").matches || /** @type {any} */ (navigator).standalone === true;
}
function anaEkranDialog(){
  const ios = iosCihaz();
  const govde = ios ? iosAnaEkranGovdesi() : uygulamaOlarakAcik()
    ? `<p>Site zaten ana ekrandan, uygulama olarak açık. Simgeye basılı tutunca
        Bugün, Ara ve Kayıt günü kısayolları çıkar.</p>`
    : KURULUM_ISTEMI
    ? `<p>Ana ekrana eklenince site adres çubuğu olmadan, uygulama gibi açılır;
        simgeye basılı tutunca Bugün, Ara ve Kayıt günü kısayolları çıkar.</p>
       <p><button type="button" class="primary" id="anaEkranKur">Ana ekrana ekle</button></p>`
    : `<p>Tarayıcının menüsünden “Ana ekrana ekle” ya da “Uygulamayı yükle” seçeneğini seçin.
        Simgeye basılı tutunca Bugün, Ara ve Kayıt günü kısayolları çıkar.</p>`;
  /* Android'de uygulama tarayıcının deposunu kullanıyor; iPhone'da ayrı (Faz 265). */
  openDialog(`<div class="eyebrow">Telefon</div><h2>Ana ekrana ekle</h2>${govde}
    ${ios ? "" : `<p class="modenote">Verileriniz yine yalnız bu tarayıcıda kalır; ana ekran
      simgesi aynı siteyi açar.</p>`}`);
  yedekDugmesiBagla($("#detailBody"));
  const b = document.getElementById("anaEkranKur");
  if(b) b.addEventListener("click", async () => {
    const istem = KURULUM_ISTEMI;
    KURULUM_ISTEMI = null;
    if(!istem) return;
    istem.prompt();
    try{ await istem.userChoice; }catch(e){ /* kullanıcı kapattı */ }
    $("#detail").close();
  });
}

/* Tek seferlik ipucu: yalnız sitede, telefonda, tarayıcıdan (uygulama
   değil) ÜÇÜNCÜ açılışta. Gösterildiği an "gösterildi" yazılıyor; bir daha
   çıkmıyor. Sayfanın altında küçük bir şerit (Faz 203: üstte tek şerit
   kuralı ilk ekranı korumak için; bu, içeriğin üstüne binmiyor). */
function anaEkranIpucuGoster(simdi){
  if(!siteMi() || uygulamaOlarakAcik() || !matchMedia("(max-width: 700px)").matches) return false;
  let n = 0;
  try{
    if(localStorage.getItem("itucap.anaEkranIpucu")) return false;
    n = (+localStorage.getItem("itucap.acilisSayisi") || 0) + 1;
    localStorage.setItem("itucap.acilisSayisi", String(n));
  }catch(e){ return false; }
  if(n < 3 || document.getElementById("anaEkranIpucu")) return false;
  try{ localStorage.setItem("itucap.anaEkranIpucu", simdi || new Date().toISOString().slice(0, 10)); }catch(e){}
  const bar = document.createElement("div");
  bar.id = "anaEkranIpucu";
  bar.className = "anaekranipucu";
  bar.setAttribute("role", "status");
  bar.innerHTML = `<span>${safariSekmesi() && iosCihaz()
      ? "Siteyi ana ekrana ekleyin: Safari 7 gün dokunulmayan sitenin verilerini siler, uygulamanınkini silmez."
      : "Siteyi ana ekrana ekleyin: uygulama gibi açılır."}</span>
    <button type="button" class="ghost mini" data-ae="nasil">Nasıl?</button>
    <button type="button" class="ghost mini" data-ae="kapat" aria-label="Kapat">×</button>`;
  bar.querySelector('[data-ae="nasil"]').addEventListener("click", () => { bar.remove(); anaEkranDialog(); });
  bar.querySelector('[data-ae="kapat"]').addEventListener("click", () => bar.remove());
  document.body.appendChild(bar);
  return true;
}
setTimeout(() => { try{ anaEkranIpucuGoster(); }catch(e){ /* önemli değil */ } }, 4000);

boot();
