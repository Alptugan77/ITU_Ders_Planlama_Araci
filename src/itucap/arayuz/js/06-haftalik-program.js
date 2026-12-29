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
/* ★★ FAZ 237 — KİP ANAHTARI KENDİNİ AÇIKLIYOR (sadeleştirme listesi, madde 5).
   "5. dönem + alttan" ve kısa ad düğmesi iki kısa ad olarak Öneri 1/2/3 sekmelerinin
   yanında duruyordu; ne seçtiğini söyleyen tek yer altındaki uzun not
   satırıydı. Her düğmenin altında artık düz sözle ne kapsadığı yazıyor ve
   grubun bir adı var ("Hangi dersler"). Kip adları aynı (kullanıcı isteği,
   27.08.2026). */
const KIP_ALT = {term: "bu yarıyıl ve geride kalanlar", all: "üst yarıyıllar dahil"};
function renderModes(){
  const kutu = $("#modes");
  kutu.setAttribute("role", "group");
  kutu.setAttribute("aria-label", "Hangi dersler");
  kutu.innerHTML = MODES.length < 2 ? "" : MODES.map((m,i) =>
    `<button class="modebtn" aria-pressed="${i===mode}" data-i="${i}"><span class="modead">${esc(m.label)}</span>${
      KIP_ALT[m.key] ? `<span class="modealt">${esc(KIP_ALT[m.key])}</span>` : ""}</button>`
  ).join("");
  $("#modes").querySelectorAll(".modebtn").forEach(b =>
    b.addEventListener("click", () => useMode(+b.dataset.i, ONERI_GOSTER ? {kayitli: false} : undefined)));
  /* ★ Faz 259 — birinci yarıyılda seçim yok: planın birinci yarıyıl
     derslerinin tamamı alınır, üst yarıyıl dersine kaydolunmaz (MADDE 15/2,
     ÖİDB 2026-2027 kayıt rehberi). */
  $("#modeNote").innerHTML = [M().note, ilkYariyil() ? M().key === "all"
    ? "Birinci yarıyılda üst yarıyıl derslerine kaydolunmaz; bu liste ileriyi görmek içindir."
    : "Birinci yarıyılda planınızdaki birinci yarıyıl derslerinin tamamını almanız gerekir (Yönetmelik MADDE 15/2)." : ""]
    .filter(Boolean).map(x => `<span>${esc(x)}</span>`).join(" · ");
}

/** ★ Faz 325 — yarıyılın (ve alttan kalanların) açık dersi azsa daha dolu haftanın
    kipi, yoksa null. 128 programda plan izleyen öğrencinin beşte birinde ilk ekran
    9 kredinin altındaydı ("Olağan · 3 kredi", tek ders); öbür kipteki 15 kredilik
    öneri iki düğme ötede duruyordu ama bunu söyleyen yoktu.
    Yalnız ÖNERİ gösterilirken: kaydedilen programa "az" denmiyor. */
const AZ_KREDI = 12, AZ_FARK = 4;
function doluKip(){
  const sc = M().schedules[active], i = MODES.findIndex(m => m.key === "all"), dolu = i >= 0 && MODES[i].schedules[0];
  if(M().key !== "term" || !sc || !dolu || edited() || ilkYariyil()) return null;
  const az = M().schedules[0].credits;                    // en dolu öneri; "Hafif" sekmesi az diye çıkmasın
  return az < AZ_KREDI && dolu.credits >= az + AZ_FARK ? {i, az, dolu: dolu.credits} : null;
}
function renderAzDers(){
  let el = $("#azDers");
  if(!el){
    $("#modeNote").insertAdjacentHTML("beforebegin", '<div class="azders" id="azDers" hidden></div>');
    el = $("#azDers");
  }
  const k = doluKip();
  el.hidden = !k;
  el.innerHTML = k ? `<span>Yarıyılınızdan ve alttan alınabilecek dersler bu dönem ${k.az} kredi tutuyor.</span>
    <button type="button" class="ghost">Üst yarıyıllarla ${k.dolu} kredilik öneriyi göster</button>` : "";
  if(k) el.querySelector("button").addEventListener("click", () => useMode(k.i, {kayitli: false}));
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
        <td>${esc(kisaAd(p.cand.name))}</td>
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
  </div>${bilgiKutuHTML("binaGecisBilgi", binaGecis.map(g => gecisHattiHTML(g, `~${g.yurumeDk} dk yürüme`)).join(""))}` : "";
  const kampusGecis = typeof kampusGecisAnalizi === "function" ? kampusGecisAnalizi(picks()) : [];
  const kampusHTML = kampusGecis.length ? `<div class="ozetsekil" style="margin-top:var(--sp-1);display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap">
    <span class="yerdurum az">${kampusGecis.length} sıkışık kampüs geçişi</span>
    ${bilgiDugmeHTML("kampusGecisBilgi", "Yerleşke ulaşım süreleri")}
  </div>${bilgiKutuHTML("kampusGecisBilgi", kampusGecis.map(g => gecisHattiHTML(g, g.yol)).join("")
    + `<p class="meta">Yerleşkeler arası süreler doğrulanmamış tahminlerdir; resmî bir kaynaktan alınmadı.</p>`)}` : "";
  return `<div class="ozetsekil"><span class="aciklamali" title="Yüz yüze dersin
    olduğu günler (çevrimiçi şube sayılmıyor)"><b class="mono">${gunler.length}</b>
    gün kampüste</span> · ${gunler.map(d => DAYS[d - 1]).join(" ")} ·
    <span class="mono">${hhmm(ilk)}–${hhmm(son)}</span>${ara >= 60
      ? ` · en uzun ara <span>${saat(ara)}</span> (${DAYS[araGun - 1]})` : ""}</div>${binaHTML}${kampusHTML}`;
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
  ONERI_GOSTER = false;                          // Faz 296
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

/* ★★ FAZ 312 — ÖNERİNİN ADI YÜKÜ. Üç sekme "Öneri 1/2/3" diye aynı yükün
   neredeyse aynı üç programıydı; artık olağan, hafif ve yoğun (`yuk_programlari`).
   Yükü bilinmeyen öneri (elle yazılan sınır, AKTS birimi) eski adıyla kalıyor. */
const YUK_ADI = {olagan: "Olağan", hafif: "Hafif", yogun: "Yoğun", plan: "Planlanan"};
function oneriAdi(i, S = M().schedules || []){
  const ad = S[i] && YUK_ADI[S[i].yuk];
  if(!ad) return `Öneri ${i + 1}`;
  const n = S.slice(0, i).filter(s => s.yuk === S[i].yuk).length;
  return n ? `${ad} ${n + 1}` : ad;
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
  /* Faz 216 (axe: aria-required-parent) — sekmeler bir `tablist` içinde.
     "Karşılaştır" bir sekme değil (pencere açıyor), listenin DIŞINDA;
     sarmalayıcı `display:contents`, düzen aynı. */
  const sekmeler = (disKaynak ? kaynakSekmesi(disKaynak, !kaynak)
      : kayitliVar ? kaynakSekmesi({tur: "kayitli", ad: "Kaydedilen"}, false, false) : "")
    + M().schedules.map((s,i) => {
    const eksik = (s.floorGaps || []);
    /* ⚠️ `title` HER sekmede tam metni taşıyor: telefonda ayırt edici
       kısım seçili olmayan sekmede gizleniyor (Faz 46) ve bilgi yalnız
       görsel olarak katlanıyor, yok olmuyor. */
    const ad = oneriAdi(i), tam = `${YUK_ADI[s.yuk] ? ad.replace(/( \d+)?$/, " yük$1") : ad} · ${s.credits} kredi`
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
       >${ad}<span class="tabfark"> · ${s.credits} kredi<span class="tabayrim">${
         oneriFarki(s, i)}</span></span>${eksik.length
         ? ` <span class="tabtaban">· taban ✗</span>` : ""}</span></button>`;
  }).join("");
  $("#tabs").innerHTML = sekmeler
    ? `<span class="sekmeliste" role="tablist" aria-label="Öneriler">${sekmeler}</span>` : oneriYok();
  /* ★ Faz 27 — yan yana karşılaştırma. Sekmeler arasında geçiş vardı ama
     farkı görmek için ızgarayı iki kez ezberlemek gerekiyordu. */
  if(karsilastirmaSutunlari().length > 1)         // Faz 78 — alternatifler de sayılıyor
    $("#tabs").innerHTML += `<button class="tab" id="karsilastir">Karşılaştır</button>`;
  $("#tabs").querySelectorAll(".tab[data-i]").forEach(b =>
    b.addEventListener("click", () => {
      /* Faz 145 — sekme değişince ne değiştiğini bir satırda söyle. */
      const once = sel.map(p => ({course: p.course, crn: p.crn}));
      active = +b.dataset.i; resetTo(active);
      if(once.length) sekmeFarkiSoyle(oneriAdi(active), once, sel);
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
     olmayan bir üstünlük iddia etmek olurdu.
     ⚠️ Faz 312: öneriler artık farklı yükte. Az dersli programın az beklemesi
     üstünlük değil, dersin azlığı; bu ve sonraki ölçü yalnız AYNI yüktekiler
     arasında. */
  const ayniYuk = hepsi.filter(x => x.yuk === s.yuk);
  const bosluk = (x) => SEKIL(x).gaps ?? null;
  const benim = bosluk(s);
  if(benim !== null){
    const enAzB = Math.min(...ayniYuk.map(x => bosluk(x) ?? Infinity));
    if(benim === enAzB && ayniYuk.some(x => (bosluk(x) ?? Infinity) >= benim + 30))
      return ` · <b>en az bekleme</b>`;
  }
  /* 6) En erken BİTEN bu mu? Aynı eşikle. */
  const gec = (x) => SEKIL(x).latest ?? null;
  if(gec(s) !== null){
    const enErkenBitis = Math.min(...ayniYuk.map(x => gec(x) ?? Infinity));
    if(gec(s) === enErkenBitis
        && ayniYuk.some(x => (gec(x) ?? Infinity) >= enErkenBitis + 30))
      return ` · <b>${saatte(gec(s))} bitiyor</b>`;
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
  M().schedules.forEach((s, i) => ekle(oneriAdi(i),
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
  if(!s || oneriDuruyor(an)) return "";                    // Faz 285: önerinin "sıradaki dersi" olmaz
  /* ★ Faz 143 — tatilde, final döneminde ya da dönem dışında "sıradaki
     ders" demek yanlış olurdu: takvim cümlesi yazılıyor. */
  const durum = takvimDurumu(an.tarih);
  if(durum && durum.tur !== "ders")
    return `<div class="siradaki takvimde" title="İTÜ akademik takvimine göre">${esc(durum.metin)}</div>`;
  const yer = s.p.sec.online ? "çevrimiçi" : yerYazi(s.m);
  const ders = `<b class="mono">${esc(s.p.cand.course)}</b> · <span class="yer">${esc(yer)}</span>`;
  /* Faz 213 — bağlantı cümlenin SONUNDA: ortada olsaydı çeviri kalıbı
     ("Sıradaki: … (N dk sonra)") metni bölünmüş bulurdu. */
  const harita = s.p.sec.online ? "" : haritaLinkHTML(s.m);
  const sure = (dk) => dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa ${dk % 60 ? (dk % 60) + " dk" : ""}`.trim();
  const metin = s.tur === "simdi"
      ? `Şimdi: ${ders} · bitiş ${hhmm(s.m.end)}`
      : s.tur === "sonra"
      ? `Sıradaki: ${hhmm(s.m.start)} ${ders} (${sure(s.fark)} sonra)`
      : `Bugün başka ders yok. ${GUN_TAM[s.gun - 1] || ""} ilk ders: ${hhmm(s.m.start)} ${ders}`;
  return `<div class="siradaki" title="${takvimDurumu(an.tarih) ? "Programınıza ve İTÜ akademik takvimine göre; telafi dersleri bilinmiyor" : "Programınıza göre; bu dönemin akademik takvimi araçta bulunmadığından tatil ve sınav haftaları bilinmiyor"}">${metin}${harita}</div>`;
}

/* Sayfa açık kaldıkça yalnız bu satır tazeleniyor (dakikada bir); liste
   baştan çizilmiyor — dokunuş ve odak bozulmasın. */
setInterval(() => {
  const el = document.querySelector("#daylist .siradaki");
  if(el) el.outerHTML = siradakiHTML(SIMDI());          // boşsa satır kalkıyor
  miniSimdiTazele();
}, 60000);

/** ★ Faz 304 — haftalık programda işaretlenecek gün: dönem başlamadıysa ya da
    dersler bittiyse 0 (ocakta bahar programında "Salı bugün" yazıyordu). */
function programBugunu(){
  const an = SIMDI(), d = takvimDurumu(an.tarih);
  return !d || d.tur === "ders" || d.tur === "tatil" ? an.gun : 0;
}
/* ★★ FAZ 157 — TELEFONDA GÜNE ATLA. Gün listesi telefonda alt alta beş
   gün; dolu bir haftada sayfa ~4000px ve perşembeye inmek için uzun bir
   kaydırma gerekiyordu, nerede olduğunu gösteren bir şey de yoktu. Listenin
   üstünde yapışkan bir gün şeridi: her gün ders sayısıyla, bugün işaretli,
   kaydırdıkça bulunduğun gün seçili. Masaüstünde ızgara var, şerit yok. */
function gunAtlaHTML(byDay){
  const bugun = programBugunu();
  return `<nav class="gunatla" aria-label="Güne git" title="Günler arasında kaydırın">${DAYS.map((g, i) => {
    const n = (byDay[i + 1] || []).filter(x => !x.busy).length;
    /* Faz 216 (axe, WCAG 2.5.3): `aria-label` görünen "Pzt 2"yle
       başlamıyordu. Kısaltma ve sayı ekran okuyucudan gizli, tam cümle
       görünmez bir metin: ad yine "Pazartesi: 2 ders, bugün". */
    return `<button type="button" data-gun="${i + 1}"${i + 1 === bugun ? " data-bugun" : ""}>
      <span aria-hidden="true">${g}</span><small aria-hidden="true">${n || "–"}</small><b class="sr-only"
      >${GUN_TAM[i]}: ${n ? n + " ders" : "boş"}${i + 1 === bugun ? ", bugün" : ""}</b></button>`;
  }).join("")}</nav>`;
}
/* Faz 296 — kayıttan sonra telefonda yalnız sıradaki ders günü açık; ötekiler tek
   satır ("Çar · 3 ders · 08:30–14:29"). Hafta zaten yukarıdaki küçük ızgarada. */
const GUN_ACIK = {};
function gunuAc(s, acik){
  GUN_ACIK[s.id] = acik;
  s.classList.toggle("kapali", !acik);
  s.querySelector("[data-gunac]").setAttribute("aria-expanded", String(acik));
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
    if(hedef.classList.contains("kapali")) gunuAc(hedef, true);        // Faz 296
    sec(+b.dataset.gun);
    /* ⚠️ `scrollIntoView` değil (Faz 48 sınıf testi): hedef bu açık
       görünümün içinde, konumu şeridin yüksekliği kadar yukarıdan. */
    scrollTo({top: hedef.getBoundingClientRect().top + scrollY - serit.offsetHeight,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  }));
  gunKaydirmaBagla(box);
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

/* ★★ FAZ 270 — TELEFONDA HAFTA BİR BAKIŞTA (kullanıcı 24.12.2026, tasarım
   önerisini onayladı). Ölçüldü (390×844): haftanın 9 dersinden ekranda yalnız
   2'si görünüyordu; hangi günün dolu, hangi saatin boş olduğu kaydırmadan
   anlaşılmıyordu. Gün şeridi artık küçük bir haftanın başlığı: altında her
   ders kendi saatinde bir blok. Ayrıntı (CRN, ad, uyarılar) aşağıdaki listede.
   · Aynı `byDay`: ızgara, liste ve bu üçü aynı veriden çiziliyor.
   · Ekran okuyucuya ve klavyeye kapalı: aynı dersler hemen altta, tam metinle.
   · Çakışan dersler yan yana; üst üste binip birbirini gizlemiyor. */
const MINI_SAAT_PX = 27, MINI_KISA_DK = 75;
let MINI_ARALIK = null;
const miniY = dk => ((dk / 60 - MINI_ARALIK[0]) * MINI_SAAT_PX).toFixed(1) + "px";
function miniHaftaHTML(byDay){
  const hepsi = Object.values(byDay).flat();
  MINI_ARALIK = null;
  if(!hepsi.length) return "";
  const [bas, son] = MINI_ARALIK = [Math.floor(Math.min(...hepsi.map(x => x.m.start)) / 60),
                                    Math.ceil(Math.max(...hepsi.map(x => x.m.end)) / 60)];
  let saatler = "";
  for(let s = bas + 1; s < son; s += 2) saatler += `<span style="--t:${miniY(s * 60)}">${s}</span>`;
  const gunler = DAYS.map((_, i) => {
    const liste = [...(byDay[i + 1] || [])].sort((a, b) => a.m.start - b.m.start);
    return `<div class="mhgun" data-mh-gun="${i + 1}">${liste.map(x => {
      const kesisen = liste.filter(y => y.m.start < x.m.end && x.m.start < y.m.end);
      const yer = `--t:${miniY(x.m.start)};--h:${((x.m.end - x.m.start) / 60 * MINI_SAAT_PX - 1).toFixed(1)}px;--kol:${
        kesisen.length};--sira:${kesisen.indexOf(x)}`;
      const kisa = x.m.end - x.m.start < MINI_KISA_DK || kesisen.length > 1 ? " kisa" : "";
      if(x.busy) return `<button type="button" tabindex="-1" class="mhblk mesgul${kisa}" style="${yer}"
        data-mh-mesgul="${esc(x.busy.raw)}">${esc(x.busy.label || "meşgul")}</button>`;
      const {cand, sec} = x.p;
      return `<button type="button" tabindex="-1" class="mhblk${sec.online ? " online" : ""}${kisa}${dersIsaretleri(x.p, x.m).sinif}"
        data-role="${esc(cand.role)}" ${drOz(cand.course, cand.role)} data-mh-ders="${esc(cand.course)}"
        style="${tonStil(cand.course, cand.role)};${yer}">${esc(cand.course)}<small>${
        sec.online ? "⌂" : esc(yerYazi(x.m))}</small></button>`;
    }).join("")}</div>`;
  }).join("");
  return `<div class="telhafta" aria-hidden="true"
    style="--boy:${miniY(son * 60)};--saat:${MINI_SAAT_PX}px"><div class="mhsaat">${saatler}</div>${gunler}</div>`;
}
/** Şu anın noktası: yalnız ders günlerinde ve haftanın saatleri içinde. */
function miniSimdiTazele(){
  document.querySelectorAll("#daylist .mhsimdi").forEach(e => e.remove());
  const an = SIMDI(), d = takvimDurumu(an.tarih);
  if(!MINI_ARALIK || (d && d.tur !== "ders")) return;
  if(an.dk < MINI_ARALIK[0] * 60 || an.dk > MINI_ARALIK[1] * 60) return;
  const gun = document.querySelector(`#daylist [data-mh-gun="${an.gun}"]`);
  if(gun) gun.insertAdjacentHTML("beforeend", `<i class="mhsimdi" style="--t:${miniY(an.dk)}"></i>`);
}
function miniHaftaBagla(box){
  box.querySelectorAll("[data-mh-ders]").forEach(b =>
    b.addEventListener("click", () => courseDialog(b.dataset.mhDers)));
  box.querySelectorAll("[data-mh-mesgul]").forEach(b =>
    b.addEventListener("click", () => busyDialog(null, null, b.dataset.mhMesgul)));
  miniSimdiTazele();
}

/* ★ Faz 229 — TELEFONDA GÜNLER ARASI KAYDIRMA. Gün listesinde sola
   kaydırınca sonraki, sağa kaydırınca önceki güne atlıyor (şeritteki gün
   düğmesine basmakla aynı: aynı kaydırma, aynı `aria-current`). Yalnız
   belirgin YATAY bir hareket sayılıyor; dikey kaydırma bozulmasın. */
const KAYDIRMA_EN_AZ_PX = 60, KAYDIRMA_EN_COK_MS = 700;
/** -1 (önceki gün), +1 (sonraki gün) ya da 0 (kaydırma değil). */
function kaydirmaYonu(dx, dy, ms){
  if(!(ms <= KAYDIRMA_EN_COK_MS) || Math.abs(dx) < KAYDIRMA_EN_AZ_PX) return 0;
  if(Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
/** Gün 1–5 içinde kalarak bir sonraki/önceki gün; sınırdaysa 0. */
function kaydirmaHedefGun(gun, yon){
  const h = (gun || 1) + yon;
  return yon && h >= 1 && h <= 5 ? h : 0;
}
/** Hareket yatay kayan bir öğede başladıysa (ör. sıradaki ders şeridi)
    o öğenin kendi kaydırması; gün değişmez. */
function yatayKayanIcinde(el, kok){
  for(let e = el; e && e !== kok; e = e.parentElement){
    if(e.scrollWidth > e.clientWidth + 1){
      const ox = getComputedStyle(e).overflowX;
      if(ox === "auto" || ox === "scroll") return true;
    }
  }
  return false;
}
function gunKaydirmaBagla(box){
  if(box.dataset.kaydirma) return;          // #daylist her çizimde aynı öğe
  box.dataset.kaydirma = "1";
  let bas = null;
  box.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    bas = e.touches.length === 1 && !yatayKayanIcinde(e.target, box)
      ? {x: t.clientX, y: t.clientY, an: Date.now()} : null;
  }, {passive: true});
  box.addEventListener("touchend", (e) => {
    if(!bas) return;
    const t = e.changedTouches[0];
    const yon = kaydirmaYonu(t.clientX - bas.x, t.clientY - bas.y, Date.now() - bas.an);
    bas = null;
    const serit = box.querySelector(".gunatla");
    if(!yon || !serit) return;
    const simdiki = serit.querySelector("[aria-current]") || serit.querySelector("[data-bugun]");
    const hedef = kaydirmaHedefGun(simdiki ? +simdiki.dataset.gun : 1, yon);
    const dugme = hedef && serit.querySelector(`[data-gun="${hedef}"]`);
    if(dugme) dugme.click();
  }, {passive: true});
  box.addEventListener("touchcancel", () => { bas = null; }, {passive: true});
}

/* ★★ Faz 214 — TELEFONDA İLK KARE. Sitede Pyodide + katalog açılana kadar
   (yavaş telefonda 10–30 sn) yalnız yükleme çubuğu görünüyordu. Programın
   SON hâli (saat, ders, derslik) küçük bir JSON olarak saklanıyor; app.js
   yükleyicide bunu hemen çiziyor: "bugün 09:30 BLG 223E · EEB D01" bilgisi
   Python'u beklemiyor. HTML değil VERİ saklanıyor (yükleyicide sayfanın
   CSS'i yok; app.js DOM'u textContent ile kuruyor). `localStorage_set`
   değil: yedeğe/sunucu eşlemesine girmesin, her açılışta yeniden yazılıyor. */
const SON_EKRAN_ANAHTAR = "itucap.sonEkran";
function sonEkranVerisi(liste, donem, bugun){
  const dersler = [];
  (liste || []).forEach(p => {
    const s = p && p.sec, c = p && p.cand;
    if(!s || !c || !c.course) return;
    const bul = (s.meetings || []).filter(m => m && m.day && m.start != null && m.end != null)
      .map(m => ({g: m.day, b: m.start, s: m.end,
                  y: s.online ? "" : [m.building, m.room].filter(Boolean).join(" ")}));
    if(!bul.length) return;
    dersler.push({k: c.course, a: c.name || "", crn: s.crn || "", o: !!s.online, m: bul});
  });
  return dersler.length ? {v: 1, donem: donem || "", tarih: bugun, dersler} : null;
}
let _sonEkranHam = null;
function sonEkranYaz(){
  if(!siteMi()) return;
  const t = new Date();
  const gun = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const v = sonEkranVerisi(picks(), DATA.termLabel || DATA.term || "", gun);
  const ham = v ? JSON.stringify(v) : "";
  if(ham === _sonEkranHam) return;
  _sonEkranHam = ham;
  try{
    if(ham) localStorage.setItem(SON_EKRAN_ANAHTAR, ham);
    else localStorage.removeItem(SON_EKRAN_ANAHTAR);
  }catch(e){ /* dolu depo: ilk kare yalnız eskisi kalır */ }
}
function renderDayList(){
  sonEkranYaz();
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
  const sirada = PRG_MOD === "ders" ? siradaki(SIMDI()) : null;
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
    const ad = `${DAYS[d-1]}${d === programBugunu() ? ` <span class="bugun">bugün</span>` : ""}`;
    const dersler = items.filter(x => !x.busy), katlanir = !!sirada && dersler.length > 0;
    const acik = !katlanir || (GUN_ACIK["gun" + d] ?? (d === (sirada.gun || SIMDI().gun)));
    out += `<section id="gun${d}"${acik ? "" : ` class="kapali"`}><h3>${katlanir
      ? `<button type="button" data-gunac aria-expanded="${acik}">${ad} <span class="gunozet">${dersler.length} ders ·
          <span class="mono">${hhmm(dersler[0].m.start)}–${hhmm(Math.max(...dersler.map(x => x.m.end)))}</span></span></button>` : ad}</h3>`;
    out += items.length ? items.map((it,i) => it.busy
      ? `<button class="row mesgul${clash.has(i) ? " clash" : ""}"
           data-busy="${esc(it.busy.raw)}" data-bas="${hhmm(it.m.start)}" data-bit="${hhmm(it.m.end)}" title="Kaldırmak için dokununuz">
           <span><b>${esc(it.busy.label || "meşgul")}</b>
             <small class="mono">${hhmm(it.m.start)}–${hhmm(it.m.end)} · ders yerleştirilmez</small></span>
           ${clash.has(i) ? '<span class="warn">çakışıyor</span>' : ""}
         </button>`
      : `<button class="row${clash.has(i) ? " clash" : ""}${dersIsaretleri(it.p, it.m).sinif}${
         it.p.sec.online ? " online" : ""}${
         kilitliMi(it.p.cand.course, it.p.sec.crn) ? " kilit" : ""}"
         data-role="${it.p.cand.role}"
         data-course="${esc(it.p.cand.course)}" data-bas="${hhmm(it.m.start)}" data-bit="${hhmm(it.m.end)}"
         style="${tonStil(it.p.cand.course, it.p.cand.role)}" ${drOz(it.p.cand.course, it.p.cand.role)}>
         <span><b class="mono">${esc(it.p.cand.course)}</b>${rolEtiketi(it.p.cand.role)}
           ${kilitliMi(it.p.cand.course, it.p.sec.crn)
             ? `<span class="kilitim" role="img"
                  aria-label="${esc(kilitBaslik(it.p.cand.course))}"
                  style="position:static;display:inline-block;
                  vertical-align:-1px;margin-left:4px">${KILIT_SVG}</span>` : ""}
           ${it.p.cand.name ? `<span class="blkad">${esc(it.p.cand.name)}</span>` : ""}
           <small class="mono"><span class="rsaat">${hhmm(it.m.start)}–${hhmm(it.m.end)} </span>${
             it.p.sec.online ? `<span class="duz">çevrimiçi ⌂</span>`
               : `<span class="yer" title="${esc(yerBaslik(it.m))}">${
                    esc(yerYazi(it.m))}</span>`}
             · ${esc(it.p.sec.crn)}${PRG_MOD ? "" : yerDurumu(it.p.sec)}${gecisNotu(it.p, it.m)}</small></span>
         ${clash.has(i) ? '<span class="warn">çakışıyor</span>' : ""}
       </button>`).join("")
      : `<div class="none">boş</div>`;
    out += `</section>`;
  }
  box.innerHTML = gunAtlaHTML(byDay) + miniHaftaHTML(byDay) + siradakiHTML(SIMDI()) + out;
  gunAtlaBagla(box);
  miniHaftaBagla(box);
  box.querySelectorAll("[data-gunac]").forEach(b => b.addEventListener("click", () => {
    const s = b.closest("section");
    gunuAc(s, s.classList.contains("kapali"));
  }));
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
/* Faz 253: `onceki` → önceki dönemin süren finalleri de (`oncekiDersler`). */
function finalSatirlari(onceki = true){
  return [...picks(), ...(onceki ? oncekiDersler() : [])].flatMap(p => (p.sec.finals || []).map(f => ({p, f})))
    .sort((a, b) => a.f.date.localeCompare(b.f.date) || a.f.start - b.f.start);
}
/**
 * Seçili dersler arasında eşzamanlı dersi eksik olanları döndürür.
 * @param {Array<{cand?: any, course?: string}>} secili
 * @param {Array<{course: string, coreqRequires?: string[]}>} adaylar
 * @returns {Array<{course: string, missing: string[]}>}
 */
function essartEksikleri(secili, adaylar){
  const adayMap = new Map((adaylar || []).map(c => [c.course, c]));
  const kodlar = new Set((secili || []).map(p => (p.cand ? p.cand.course : p.course)).filter(Boolean));
  /** @type {Array<{course: string, missing: string[]}>} */
  const out = [];
  kodlar.forEach(kod => {
    const c = adayMap.get(kod);
    const reqs = (c && Array.isArray(c.coreqRequires)) ? c.coreqRequires : [];
    /* Faz 259: "FIZ 101EL" planda FIZ 101 (Türkçe) ile de alınıyor. */
    const missing = reqs.filter(r => !kodlar.has(r) && !kodlar.has(r.endsWith("E") ? r.slice(0, -1) : r + "E"));
    if(missing.length) out.push({course: kod, missing});
  });
  return out;
}

/**
 * Final takviminde aynı güne düşen, saatleri çakışan ve ardışık sınavları hesaplar.
 * @param {Array<any>} satirlar
 */
function finalYogunlukHesapla(satirlar){
  /** @type {Array<{course: string, date: string, start: number | null, end: number | null, ects: number}>} */
  const ogeler = [];
  const gorulen = new Set();
  (satirlar || []).forEach(it => {
    const f = (it && it.f) ? it.f : it;
    const p = it && it.p;
    if(!f || !f.date) return;
    const date = String(f.date).trim().slice(0, 10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const course = String((p && p.cand && p.cand.course) || f.course || "").trim();
    const start = f.start != null ? Number(f.start) : null;
    const end = f.end != null ? Number(f.end) : null;
    const ects = Number((p && p.cand && p.cand.ects) || f.ects || 5);
    const key = `${course}|${date}|${start}|${end}`;
    if(gorulen.has(key)) return;
    gorulen.add(key);
    ogeler.push({course, date, start, end, ects});
  });
  /** @type {Map<string, typeof ogeler>} */
  const gunluk = new Map();
  ogeler.forEach(x => {
    if(!gunluk.has(x.date)) gunluk.set(x.date, []);
    gunluk.get(x.date).push(x);
  });
  /** @type {Array<any>} */
  const cakisan = [];
  /** @type {Array<any>} */
  const ayniGun = [];
  const gunler = [...gunluk.keys()].sort();
  gunler.forEach(date => {
    const rows = gunluk.get(date) || [];
    for(let i = 0; i < rows.length; i++){
      for(let j = i + 1; j < rows.length; j++){
        const a = rows[i], b = rows[j];
        if(a.course && a.course === b.course) continue;
        if(a.start != null && a.end != null && b.start != null && b.end != null && a.start < b.end && b.start < a.end)
          cakisan.push({date, courses: [a.course, b.course]});
      }
    }
    const dersler = [...new Set(rows.map(r => r.course).filter(Boolean))];
    if(rows.length >= 2 && (dersler.length >= 2 || !rows.every(r => r.course)))
      ayniGun.push({date, courses: dersler, count: rows.length});
  });
  /** @type {Array<any>} */
  const sikisik = [];
  for(let k = 0; k < gunler.length - 1; k++){
    const d1 = new Date(gunler[k] + "T12:00:00").getTime();
    const d2 = new Date(gunler[k + 1] + "T12:00:00").getTime();
    if(Math.round((d2 - d1) / 864e5) === 1){
      const c1 = (gunluk.get(gunler[k]) || []).map(r => r.course).filter(Boolean);
      const c2 = (gunluk.get(gunler[k + 1]) || []).map(r => r.course).filter(Boolean);
      sikisik.push({dates: [gunler[k], gunler[k + 1]], courses: [...new Set([...c1, ...c2])]});
    }
  }
  const puan = Math.min(100, cakisan.length * 40 + ayniGun.reduce((s, x) => s + Math.max(1, x.count - 1) * 25, 0) + sikisik.length * 10);
  return {cakisan, ayniGun, sikisik, yogunlukPuani: puan, toplam: ogeler.length};
}

/**
 * Final takvimine göre günlük geri sayımlı çalışma dağıtımı üretir.
 * @param {Array<any>} satirlar
 * @param {string} bugunIso
 * @param {number} [gunlukSaat]
 */
function finalCalismaPlaniHesapla(satirlar, bugunIso, gunlukSaat = 6){
  const cap = Math.max(0.5, Number(gunlukSaat) || 6);
  const bugun = String(bugunIso || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
  const bugunMs = new Date(bugun + "T12:00:00").getTime();
  /** @type {Map<string, {course: string, date: string, ms: number, target: number, remaining: number, allocated: number}>} */
  const dersMap = new Map();
  (satirlar || []).forEach(it => {
    const f = (it && it.f) ? it.f : it;
    const p = it && it.p;
    if(!f || !f.date) return;
    const date = String(f.date).trim().slice(0, 10);
    const course = String((p && p.cand && p.cand.course) || f.course || "").trim();
    if(!course || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < bugun) return;
    const ms = new Date(date + "T12:00:00").getTime();
    const ects = Number((p && p.cand && p.cand.ects) || f.ects || 5);
    const target = Math.round(Math.max(4, ects * 1.5) * 2) / 2;
    const once = dersMap.get(course);
    if(!once || date < once.date)
      dersMap.set(course, {course, date, ms, target, remaining: target, allocated: 0});
  });
  if(!dersMap.size) return {gunler: [], dersOzet: [], gunlukSaat: cap, toplamSaat: 0};
  const maxMs = Math.max(...[...dersMap.values()].map(x => x.ms));
  const toplamGun = Math.max(1, Math.round((maxMs - bugunMs) / 864e5) + 1);
  /** @type {Array<any>} */
  const gunler = [];
  for(let off = 0; off < toplamGun; off++){
    const dObj = new Date(bugunMs + off * 864e5);
    const iso = dObj.toISOString().slice(0, 10);
    const aktif = [...dersMap.values()].filter(x => x.remaining > 1e-6 && (x.date > iso || (x.date === iso && iso === bugun)));
    if(!aktif.length) continue;
    const wSum = aktif.reduce((s, x) => s + x.remaining / Math.max(1, Math.round((x.ms - dObj.getTime()) / 864e5)), 0);
    const butce = Math.min(cap, aktif.reduce((s, x) => s + x.remaining, 0));
    if(wSum <= 0 || butce <= 0) continue;
    aktif.sort((a, b) => a.date.localeCompare(b.date) || b.remaining - a.remaining);
    let kalan = butce;
    /** @type {Array<any>} */
    const gorevler = [];
    aktif.forEach((x, idx) => {
      const daysLeft = Math.max(1, Math.round((x.ms - dObj.getTime()) / 864e5));
      const w = x.remaining / daysLeft;
      let pay = idx === aktif.length - 1 ? Math.min(x.remaining, kalan)
        : Math.min(x.remaining, kalan, Math.round((butce * (w / wSum)) * 4) / 4);
      pay = Math.round(Math.max(0, pay) * 100) / 100;
      if(pay <= 0) return;
      x.remaining = Math.round(Math.max(0, x.remaining - pay) * 100) / 100;
      x.allocated = Math.round((x.allocated + pay) * 100) / 100;
      kalan = Math.round(Math.max(0, kalan - pay) * 100) / 100;
      gorevler.push({course: x.course, hours: pay, daysLeft});
    });
    if(gorevler.length) gunler.push({date: iso, hours: Math.round(gorevler.reduce((s, t) => s + t.hours, 0) * 100) / 100, tasks: gorevler});
  }
  const dersOzet = [...dersMap.values()].sort((a, b) => a.date.localeCompare(b.date) || a.course.localeCompare(b.course))
    .map(x => ({
      course: x.course, date: x.date, plannedHours: x.allocated, targetHours: x.target,
      coverage: x.target ? Math.round(Math.min(1, x.allocated / x.target) * 100) / 100 : 1,
    }));
  return {gunler, dersOzet, gunlukSaat: cap, toplamSaat: Math.round(gunler.reduce((s, g) => s + g.hours, 0) * 100) / 100};
}

function finalCalismaIcsIndir(plan){
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//itucap//__AD_ASCII__//TR"];
  (plan.gunler || []).forEach((g, idx) => {
    const dt = String(g.date || "").replace(/-/g, "");
    const oz = (g.tasks || []).map(t => `${t.course} ${t.hours}s`).join(", ");
    lines.push("BEGIN:VEVENT", `UID:fc-${dt}-${idx}@itucap`, `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:Final çalışması (${g.hours} sa): ${oz}`, "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n") + "\r\n"], {type: "text/calendar;charset=utf-8"});
  void dosyaKaydet(blob, "final-calisma-plani.ics");
}

function finalCalismaDialog(){
  const bugun = typeof devamBugunIso === "function" ? devamBugunIso() : new Date().toISOString().slice(0, 10);
  const satir = finalSatirlari();
  const ciz = (saat) => {
    const plan = finalCalismaPlaniHesapla(satir, bugun, saat);
    const yog = finalYogunlukHesapla(satir);
    const wrap = $("#fcSonuc");
    if(!wrap) return;
    if(!satir.length){
      wrap.innerHTML = `<div class="empty">Programdaki dersler için ilan edilmiş final sınavı bulunmamaktadır.</div>`;
      return;
    }
    wrap.innerHTML = `
      <div class="fcyogunozet">
        ${yog.cakisan.length ? `<span class="chip bad">⚠ ${yog.cakisan.length} çakışan final</span>` : ""}
        ${yog.ayniGun.length ? `<span class="chip unknown">${yog.ayniGun.length} gün aynı günde birden fazla sınav</span>` : ""}
        ${yog.sikisik.length ? `<span class="chip unknown">${yog.sikisik.length} ardışık sınav günü</span>` : ""}
        ${!yog.yogunlukPuani ? `<span class="chip ok">Sınav takvimi dengeli</span>` : ""}
      </div>
      <div class="fcbolum">
        <h4>Ders başına çalışma hedefi</h4>
        <div class="fcgrid">${plan.dersOzet.map(d => `<div class="fckart">
          <b class="mono">${esc(d.course)}</b>
          <span class="meta">${esc(d.date.split("-").reverse().join("."))}</span>
          <span class="mono">${d.plannedHours} / ${d.targetHours} sa</span>
        </div>`).join("")}</div>
      </div>
      <div class="fcbolum">
        <h4>Günlük plan (toplam ${plan.toplamSaat} saat)</h4>
        ${plan.gunler.length ? `<ul class="fclist">${plan.gunler.map(g => `<li>
          <b class="mono">${esc(g.date.split("-").reverse().join("."))}</b>
          <span class="meta mono">(${g.hours} sa)</span>
          <span>${g.tasks.map(t => `<span class="chip"><b class="mono">${esc(t.course)}</b> ${t.hours} sa</span>`).join(" ")}</span>
        </li>`).join("")}</ul>` : `<div class="meta">Planlanacak ileri tarihli final bulunamadı.</div>`}
      </div>`;
    const icsBtn = $("#fcIcsIndir");
    if(icsBtn){
      icsBtn.hidden = !plan.gunler.length;
      icsBtn.onclick = () => finalCalismaIcsIndir(plan);
    }
  };
  openDialog(`
    <div class="eyebrow">Final hazırlık</div>
    <h2>Final çalışma planı</h2>
    <p class="modenote">Kalan gün sayısı ve AKTS ağırlığına göre günlük çalışma saatlerini sınavlara paylaştırır.</p>
    <div class="fckontrol">
      <label><span>Günlük hedef çalışma saati</span>
        <input type="number" id="fcGunlukSaat" min="1" max="14" step="0.5" value="6"></label>
      <button type="button" class="ghost" id="fcIcsIndir" hidden>Planı takvime aktar (.ics)</button>
    </div>
    <div id="fcSonuc"></div>`);
  ciz(6);
  const inp = $("#fcGunlukSaat");
  if(inp) inp.addEventListener("input", () => ciz(Number(inp.value) || 6));
}

/* ★ Faz 204 — telefonda final listesi KATLI başlıyor (7 sınav ≈ 710px;
   programın altında, özetten sonra bir ekran daha). Başlık satırı (kaç sınav,
   hangi tarihler, ilki kaç gün sonra) kapalıyken de görünüyor. Kullanıcı
   açtıysa yeniden çizimde (şube değişimi) açık kalıyor. */
let FINAL_ACIK = null;
/* ★★ FAZ 296 — PROGRAM SAYFASI KAYITTAN SONRA. Sayfa bütün yıl kayıt günündeki
   gibiydi: ders ekleme ekimde bitiyor, ama aralıkta da "Öneri 1/2/3", doluluk
   ve "Dönemi hafifletmek için" duruyordu; final haftasında ise bitmiş haftalık
   dersler sayfayı dolduruyor, sınavlar telefonda üç ekran aşağıda katlıydı.
   `PRG_MOD` ızgarada KAYDEDİLEN program varken doluyor (`programModu`):
     "ders"  → ders ekleme bitti: öneri, yer ve kayıt düğmeleri çekiliyor,
     "final" → haftalık dersler de bitti: önce sınavlar, ders programı düğmenin ardında.
   Öneriler silinmiyor: "Önerileri göster" sayfayı eski hâline getiriyor. */
let PRG_MOD = "", ONERI_GOSTER = false, HAFTA_ACIK = null;
function programModu(an = SIMDI()){
  const kay = ((DATA.savedPicks && DATA.savedPicks.picks) || []).filter(p => sectionOf(p.course, p.crn));
  if(!kay.length || ONERI_GOSTER || currentKey() !== kay.map(p => p.course + "@" + p.crn).sort().join("|")) return "";
  const evre = takvimDurumu(an.tarih);
  if(DATA.finalOzet && evre && ["bitti", "final", "sonra"].includes(evre.tur)) return "final";
  return kayitKapandi(an) ? "ders" : "";
}
/** Sınavlar haftalık programın üstünde mi? Yeni dönemin kataloğu geldiyse de
    süren finaller önce (`oncekiDersler`). */
const finalUstte = () => PRG_MOD === "final" || oncekiDersler().length > 0;
function programModunuUygula(){
  PRG_MOD = programModu();
  const s = $("#schedSection"), orta = s && s.querySelector(".prgorta"), fin = $("#finalBody");
  if(!orta || !fin) return;
  const ust = finalUstte();
  s.dataset.mod = PRG_MOD;
  s.dataset.final = ust ? "ust" : "";
  /* Sıra yalnız görünüşte değil: ekran okuyucu ve klavye de önce sınavlara geliyor. */
  if(ust && orta.firstElementChild !== fin) orta.prepend(fin);
  else if(!ust && orta.firstElementChild === fin) $("#daylist").after(fin);
  s.querySelector(".prgbaslik h2").textContent = PRG_MOD === "final" ? "Final programı" : "Haftalık program";
  /* Kayıttan sonra en çok gereken işlem takvime aktarmak: "Kayıt günü"nün yerine geçiyor. */
  const ics = $("#icsBtn"), kg = $("#crnBtn"), menu = s.querySelector("#paylasMenu .aracmenuliste");
  if(ics && kg && menu){
    if(PRG_MOD && ics.parentElement === menu) kg.after(ics);
    else if(!PRG_MOD && ics.parentElement !== menu) $("#crnLoad").after(ics);
  }
  const og = $("#oneriGoster");
  if(og){
    og.hidden = !(PRG_MOD || (kayitKapandi() && savedKey()));
    og.textContent = PRG_MOD ? "Önerileri göster" : "Kaydedilen programa dön";
  }
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target), b = t && t.closest && t.closest("#oneriGoster, #haftaAc");
  if(!b) return;
  if(b.id === "haftaAc"){
    HAFTA_ACIK = b.getAttribute("aria-expanded") !== "true";
    render();
    const y = $("#haftaAc");
    if(y) y.focus({preventScroll: true});
    return;
  }
  if(PRG_MOD){ ONERI_GOSTER = true; resetTo(0); }
  else { geriKaydet("kaydedilen program yüklendi"); startFromSaved(); }
  window.scrollTo({top: 0});
});
/** "…Binası-Z-19 · …Binası-Z-18" → "…Binası-Z-19, Z-18": büyük sınıfların sınavı
    aynı binada birkaç derslikte, bina adı her derslikte yineleniyordu. */
function sinavYeriYazi(yer){
  const g = new Map();
  String(yer || "").split(" · ").forEach(x => {
    const [, bina, oda] = /^(.+? Binası)-(.+)$/.exec(x) || [, x, ""];
    g.set(bina, [...(g.get(bina) || []), ...(oda ? [oda] : [])]);
  });
  return [...g].map(([b, o]) => o.length ? `${b}-${o.join(", ")}` : b).join(" · ");
}
/** Sınav yeri OBS'de "Ayazağa/İnşaat Binası-A102 · …" diye yazılı: ilk yerin
    binası haritada. Bina adı katalogda yoksa bağlantı da yok. */
function sinavHaritasi(yer){
  const [, kampus, kalan] = /^([^/·]+)\/([^·]+)/.exec(String(yer || "")) || [];
  if(!kalan) return "";
  const b = Object.entries(DATA.buildings || {}).filter(([, ad]) => ad && kalan.startsWith(ad))
    .sort((x, y) => y[1].length - x[1].length)[0];
  return b ? haritaLinkHTML({building: b[0], campus: kampus.trim()}) : "";
}
function renderFinaller(){
  const el = $("#finalBody");
  if(!el) return;
  /* ★ Faz 253 — katalog yeni döneme geçti ama finaller sürüyor: liste önceki
     dönemin dersleri. Yeni dönemin şubeleri "takvimde yok" diye sayılmıyor. */
  const onceki = oncekiDersler();
  const oz = onceki.length ? DATA.oncekiKayit : DATA.finalOzet;
  const ps = onceki.length ? onceki : picks();
  if(!oz || !ps.length || (!onceki.length && oneriDuruyor())){ el.hidden = true; el.innerHTML = ""; return; }   // Faz 285
  const satir = finalSatirlari();
  const eksik = ps.filter(p => !(p.sec.finals || []).length);
  const gunSay = {};
  satir.forEach(x => gunSay[x.f.date] = (gunSay[x.f.date] || 0) + 1);
  const an = SIMDI(), bg = gunKodu(an.tarih);
  const bitti = x => x.f.date < bg || (x.f.date === bg && (x.f.end || 1440) <= an.dk);
  const biten = satir.filter(bitti), onde = satir.filter(x => !bitti(x)), ilk = onde[0];
  const yog = finalYogunlukHesapla(onde);          // bitmiş günlerin yoğunluğu uyarı değil
  const kalan = ilk ? gunFarki(ilk.f.date, bg) : null;
  const neZaman = kalan === null ? "" : kalan === 0 ? "bugün" : kalan === 1 ? "yarın" : `<span class="mono">${kalan}</span> gün sonra`;
  const aralik = satir.length
    ? (() => { const a = finalGunu(satir[0].f.date), b = finalGunu(satir[satir.length - 1].f.date);
        return a.gun === b.gun && a.ay === b.ay ? `${a.gun} ${a.ay}` : `${a.gun} ${a.ay} – ${b.gun} ${b.ay}`; })()
    : "";
  /* Sınav satırları; sınavlar arasındaki boş günler ayrı satırda ("3 boş gün"). */
  const liste = (l, aralar) => { let once = ""; return `<ol class="finalliste">${l.map(x => {
    const {p, f} = x, g = finalGunu(f.date), yeniGun = f.date !== once;
    const bos = aralar && once && yeniGun ? gunFarki(f.date, once) - 1 : 0;
    once = f.date;
    return `${bos > 0 ? `<li class="finalara">${bos} boş gün</li>` : ""}<li class="finalsatir${yeniGun ? "" : " aynigun"}${
      x === ilk ? " ilksinav" : ""}">
        <span class="finaltarih" aria-hidden="${yeniGun ? "false" : "true"}">${yeniGun
          ? `<b class="mono">${g.gun}</b><span>${esc(g.ay)}</span>` : ""}</span>
        <span class="finalne">
          <span class="finalkod"><b class="mono">${esc(p.cand.course)}</b>${
            p.cand.name ? `<span class="finalad">${esc(p.cand.name)}</span>` : ""}${
            f.kind === "ek" ? ` <span class="chip">ek sınav</span>` : ""}${
            x === ilk && finalUstte() ? ` <span class="chip ilkcip">${neZaman}</span>` : ""}</span>
          <span class="finalyer"><span class="sr-only">${g.gun} ${esc(g.ay)}, </span>${
            esc(g.hafta)} · <span class="mono">${hhmm(f.start)}–${hhmm(f.end)}</span> · ${
            f.place ? esc(sinavYeriYazi(f.place)) : `<span class="finaltba">yer bölümce duyurulacak</span>`}${
            gunSay[f.date] > 1 && yeniGun ? ` · <span class="finalayni">aynı gün
              <span class="mono">${gunSay[f.date]}</span> sınav</span>` : ""}${
            aralar && f.place ? sinavHaritasi(f.place) : ""}</span>
        </span>
      </li>`; }).join("")}</ol>`; };
  el.hidden = false;
  const tek = PRG_MOD === "final";                 // sayfanın kendisi: katlanmıyor
  const acik = FINAL_ACIK !== null ? FINAL_ACIK
    : !(window.matchMedia && matchMedia("(max-width:700px)").matches);
  const sinav = `<span class="mono">${satir.length}</span> sınav`;
  const meta = !satir.length ? "programdaki şubelerin sınavı takvimde bulunmamaktadır"
    : !onde.length ? `${sinav} · ${esc(aralik)} · <b>hepsi bitti</b>`
    : biten.length ? `<span class="mono">${onde.length}</span> sınav kaldı · sıradaki <b>${neZaman}</b>`
    : `${sinav} · ${esc(aralik)} · ${/** @type {number} */ (kalan) > 1 ? "ilki" : "ilk sınav"} <b>${neZaman}</b>`;
  const haftaAcik = HAFTA_ACIK === null ? !satir.length : HAFTA_ACIK;
  $("#schedSection").classList.toggle("haftakapali", tek && !haftaAcik);
  const donemSonu = tek && AKADEMIK_TAKVIM[DATA.term] ? gunYazi(AKADEMIK_TAKVIM[DATA.term].son) : "";
  el.innerHTML = `${tek ? `<div class="finalkatla">` : `<details class="finalkatla"${acik ? " open" : ""}>`}
    <${tek ? "div" : "summary"} class="finalust">
      <h3 id="finalBaslik"${tek ? ` class="sr-only"` : ""}>${onceki.length ? `Final sınavları (${esc(DATA.oncekiKayit.label)})` : "Final sınavları"}</h3>
      <span class="finalmeta">${meta}</span>
    </${tek ? "div" : "summary"}>
    ${onde.length ? `<div class="finalyogunbar">
      <span class="fcyogunkisim">${yog.cakisan.length ? `<span class="chip bad">⚠ ${yog.cakisan.length} çakışan final</span>`
        : yog.ayniGun.length ? `<span class="chip unknown">${yog.ayniGun.length} gün aynı günde birden fazla sınav</span>`
        : yog.sikisik.length ? `<span class="chip unknown">${yog.sikisik.length} ardışık sınav günü</span>`
        : `<span class="chip ok">Sınav takvimi dengeli</span>`}</span>
      <button type="button" class="ghost mini" id="finalCalismaPlanBtn">Çalışma planı oluştur</button>
    </div>` : ""}
    ${onde.length ? liste(onde, true) : ""}
    ${tek && onde.length ? `<p class="finalkural">Öğrenci kimliğiniz ve resmî bir kimlik yanınızda olsun; ilk 30 dakikadan sonra sınava kimse alınmıyor. ${disLink("sinavKurallari", "Sınav kuralları")}</p>` : ""}
    ${biten.length ? `<details class="finalbiten"${onde.length ? "" : " open"}><summary>Biten ${biten.length} sınav</summary>${liste(biten, false)}</details>` : ""}
    ${eksik.length ? `<div class="finaleksik">Final takviminde bulunmayan: ${eksik.map(p =>
      `<b class="mono">${esc(p.cand.course)}</b>`).join(", ")} (sınav ilan edilmemiş ya da
      dersin finali olmayabilir).</div>` : ""}
    <div class="finalkaynak">Kaynak: İTÜ OBS final sınav takvimi${oz.fetched
      ? ` · <span class="mono">${esc(oz.fetched.slice(0, 10).split("-").reverse().join("."))}</span>
        tarihinde alındı` : ""}. Yer ve saat değişebilir; sınav öncesinde OBS'den doğrulayınız.
      “Takvime aktar” sınavları da ekler.</div>${tek ? "</div>" : "</details>"}${tek
      ? `<button type="button" class="ghost haftaac" id="haftaAc" aria-expanded="${haftaAcik}" aria-controls="grid daylist"
          ><b>Haftalık ders programı</b>${donemSonu ? ` <span>son ders günü ${esc(donemSonu)}</span>` : ""}</button>` : ""}`;
  const d = el.querySelector(".finalkatla");
  if(d) d.addEventListener("toggle", () => { FINAL_ACIK = d.open; });
  const fp = $("#finalCalismaPlanBtn");
  if(fp) fp.addEventListener("click", () => finalCalismaDialog());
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
  const calisma = typeof calismaHaftalikSure === "function" ? calismaHaftalikSure() : {toplamDakika: 0};
  const calisSa = calisma && calisma.toplamDakika ? +(calisma.toplamDakika / 60).toFixed(1) : 0;
  const toplamSa = +(dersSa + bireyselSa + mesgulSa).toFixed(1);
  const tavan = Math.max(56, toplamSa);
  const yuzde = (x) => ((x / tavan) * 100).toFixed(1);
  return `<details class="eforbutce">
    <summary><span>Haftalık efor bütçesi</span><b>≈ ${toplamSa} sa/hf</b></summary>
    <div class="eforbar" role="img" aria-label="Haftalık efor: ${dersSa} saat ders, yaklaşık ${bireyselSa} saat bireysel çalışma, ${mesgulSa} saat meşgul">
      <i class="ef-ders" style="width:${yuzde(dersSa)}%"></i>
      <i class="ef-bireysel" style="width:${yuzde(bireyselSa)}%"></i>
      <i class="ef-mesgul" style="width:${yuzde(mesgulSa)}%"></i>
    </div>
    <div class="eforlej">
      <span><span>Ders saati (programdan)</span><b class="mono">${dersSa} sa</b></span>
      <span><span title="Bologna 1 AKTS ≈ 25 saat / 14 hafta hesabından tahmindir">Bireysel çalışma (≈ AKTS)</span><b class="mono">≈ ${bireyselSa} sa</b></span>
      ${calisSa ? `<span><span>Bu hafta çalışılan süre</span><b class="mono">${calisSa} sa</b></span>` : ""}
      ${mesgulSa ? `<span><span>Meşgul saatler (iş / staj)</span><b class="mono">${mesgulSa} sa</b></span>` : ""}
    </div>
    ${toplamSa > 55 ? `<div class="eforuyari">Haftalık toplam yük 55 saati aşmaktadır; dönem yoğun geçebilir.</div>` : ""}
  </details>`;
}

