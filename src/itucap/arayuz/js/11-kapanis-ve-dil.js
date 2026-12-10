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
