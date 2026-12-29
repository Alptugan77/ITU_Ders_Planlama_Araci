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
  const d = $("#detail");
  pencereAdiVer(d, $("#detailBody"));
  d.showModal();
  /* ★ Faz 268 — PENCERE BAŞTAN AÇILIR. Tarayıcı açılışta ilk düğmeye
     odaklanıp ona kaydırıyor. Yenilikler'in üstteki girişlerinde "Aç" yoksa
     telefonda pencere ortasından açılıyor, en yeni haberler görünmüyordu.
     Kaymışsa odak başlığa geçer; kaymamışsa odak olduğu yerde kalır. */
  if(d.scrollTop > 0){
    const h = $("#detailBody").querySelector("h2");
    if(h){ h.tabIndex = -1; h.focus({preventScroll: true}); }
    d.scrollTop = 0;
  }
}

function optionRow(cand, section, note){
  const times = section.meetings.length
    ? section.meetings.map(m =>
        `${DAYS[m.day-1]} ${hhmm(m.start)}–${hhmm(m.end)} <span class="yer" title="${
           esc(yerBaslik(m))}">${esc(yerYazi(m))}</span>`).join("<br>")
    : saatsizYazi(section, "kisa");
  return `<button class="opt" data-course="${esc(cand.course)}" data-crn="${esc(section.crn)}">
      <span><b class="mono">${esc(cand.course)}</b>
        <span class="tag ${cand.role}" style="margin-left:6px">${rolYazi(cand.role)}</span>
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
  const uyari = yanlisMevsim ? `<div class="ndmevsim">⚠ Bu ders için ${esc(g.wantedSeason)}
    dönemine ait dağılım bulunmamaktadır; ${esc(donem.season)} dönemi gösterilmektedir.
    <span>Dersin olağan yarıyılı dışında dersi çoğunlukla tekrar alan öğrenciler aldığından
    bu dağılım dersin olağan dönemini yansıtmayabilir.</span></div>` : "";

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
/* ★★ FAZ 209 — KONUYA GÖRE DERS ARAMA (liste 10.12.2026, madde 1).
   "Makine öğrenmesi işleyen hangi seçmeli var?" Katalog araması yalnız kod
   ve ada bakıyordu. Dizin (`konu_arama.py`): her dolu formun adı, tanımı ve
   haftalık konuları, TR ve EN. Bir kez iner (sitede `ders-icerik/dizin.json`,
   ~1,3 MB sıkıştırılmış; yerelde `/api/konudizin`), arama tarayıcıda.
   Sonuçta: eşleşen haftalar, bu dönem açık mı, planınızda mı (`/api/konubilgi`). */
let KONU_DIZIN = null;                  // Promise<dizi>

/* ★ FAZ 221 — SEÇMELİ TEMALARI. Havuzda 20–40 ders; öğrenci çoğu zaman
   "yapay zekâ üzerine iki seçmeli" diye seçiyor. Temalar Faz 209 dizininin
   İngilizce metninden, açık bir anahtar kelime tablosuyla (`konu_tema.py`):
   havuz seçilince "Tema" süzgeci çıkıyor. Bir kez iner (sitede
   `ders-icerik/temalar.json` ~100 KB, yerelde `/api/konutema`). */
let KONU_TEMA = null;                   // {temalar: [[id, ad]], dersler: {kod: [[id, puan, kökler]]}}
let KONU_TEMA_ISTEK = null;
function konuTemaAl(){
  if(KONU_TEMA_ISTEK) return KONU_TEMA_ISTEK;
  const bos = {temalar: [], dersler: {}};
  if(window.__ITUCAP_API__){
    KONU_TEMA_ISTEK = fetch("ders-icerik/temalar.json").then(r => r.ok ? r.json() : bos).catch(() => bos);
  }else if(LIVE){
    KONU_TEMA_ISTEK = api("/api/konutema", {}).then(r => r.tema || bos).catch(() => bos);
  }else{
    KONU_TEMA_ISTEK = Promise.resolve(bos);
  }
  return KONU_TEMA_ISTEK.then(t => { KONU_TEMA = t; return t; });
}
/** Dersin temaları ([[id, puan, kökler]]); kod `BLG 454E` ya da `BLG 454`. */
function dersTemalari(kod){
  const d = (KONU_TEMA && KONU_TEMA.dersler) || {};
  return d[kod] || d[String(kod).replace(/E$/, "")] || [];
}
/** Havuz süzgecinden geçen adaylardaki temalar ve ders sayıları, çoktan aza. */
function havuzTemaSayilari(adaylar){
  const n = {};
  adaylar.forEach(c => dersTemalari(c.course).forEach(t => { n[t[0]] = (n[t[0]] || 0) + 1; }));
  const ad = Object.fromEntries((KONU_TEMA && KONU_TEMA.temalar) || []);
  return Object.entries(n).filter(([id]) => ad[id]).map(([id, s]) => [id, ad[id], s])
    .sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], "tr"));
}
/** Araçlar ve Yenilikler: aday listesini seçmelilere süzüp tema satırını açar. */
function secmeliTemalariAc(){
  gorunumAc("candSection", true);
  if(M().candidates.some(c => c.pool)){ FILT.pool = FILT.pool || "__SECMELI__"; renderCandFilters(); renderCandidates(); }
}
function temaSuzgeciCiz(){
  const wrap = $("#candTemaWrap"), box = $("#candTema");
  if(!wrap || !box) return;
  if(!FILT.pool){ wrap.hidden = true; FILT.tema = ""; return; }
  if(!KONU_TEMA){
    wrap.hidden = true;
    konuTemaAl().then(() => { if(FILT.pool){ renderCandFilters(); if(FILT.tema) renderCandidates(); } });
    return;
  }
  const havuzda = M().candidates.filter(c => FILT.pool === "__SECMELI__" ? c.pool : c.pool === FILT.pool);
  const temalar = havuzTemaSayilari(havuzda);
  wrap.hidden = !temalar.length;
  if(!temalar.some(t => t[0] === FILT.tema)) FILT.tema = "";
  box.innerHTML = [["", "Hepsi", 0], ...temalar].map(([id, ad, n]) =>
    `<button type="button" data-t="${esc(id)}" aria-pressed="${id === FILT.tema}"><span>${esc(ad)}</span>${
      n ? ` <span class="meta">${n}</span>` : ""}</button>`).join("");
  box.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    FILT.tema = b.dataset.t; renderCandFilters(); renderCandidates();
  }));
}
function konuDizinAl(){
  if(KONU_DIZIN) return KONU_DIZIN;
  if(window.__ITUCAP_API__){
    const kes = new AbortController();
    const sure = setTimeout(() => kes.abort(), 30000);
    KONU_DIZIN = fetch("ders-icerik/dizin.json", {signal: kes.signal})
      .then(r => r.ok ? r.json() : []).catch(() => [])
      .finally(() => clearTimeout(sure));
  }else if(LIVE){
    KONU_DIZIN = api("/api/konudizin", {}).then(r => r.dizin || []).catch(() => []);
  }else{
    KONU_DIZIN = Promise.resolve([]);
  }
  return KONU_DIZIN.then(d => { if(!d.length) KONU_DIZIN = null; return d; });
}
/** Küçük harf, Türkçe İ/ı, aksan yok: "Öğrenme" ve "ogrenme" eşleşsin. */
function konuKatla(s){
  return String(s || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#]+/g, " ").trim();
}
const KONU_KATLI = new WeakMap();
/** Saf arama: her kelime dersin bir yerinde geçmeli. Ad 6, hafta 3, tanım 2.
    Dönen: [{k, c, ad, puan, haftalar: [[no, tr, en], …]}], puana göre. */
function konuAra(dizin, q, sinir = 40){
  const kelimeler = konuKatla(q).split(" ").filter(w => w.length >= 2);
  if(!kelimeler.length) return [];
  const out = [];
  for(const d of dizin || []){
    /* Katlanmış metin satır başına bir kez (ilk aramada ~170 ms, sonra ~10 ms). */
    let f = KONU_KATLI.get(d);
    if(!f){
      const hk0 = d.h.map(h => konuKatla(h[1] + " " + h[2]));
      f = {ad: konuKatla(d.ad.join(" ")), tanim: konuKatla(d.t.join(" ")), hk: hk0};
      f.hepsi = f.ad + " " + f.tanim + " " + hk0.join(" ");
      KONU_KATLI.set(d, f);
    }
    const {ad, tanim, hk, hepsi} = f;
    if(!kelimeler.every(w => hepsi.includes(w))) continue;
    let puan = 0;
    const haftalar = [];
    for(const w of kelimeler){
      if(ad.includes(w)) puan += 6;
      if(tanim.includes(w)) puan += 2;
    }
    hk.forEach((t, i) => {
      const n = kelimeler.filter(w => t.includes(w)).length;
      if(n){ puan += 3 * n; haftalar.push(d.h[i]); }
    });
    out.push({k: d.k, c: d.c, ad: d.ad, puan, haftalar});
  }
  out.sort((a, b) => b.puan - a.puan || a.k.localeCompare(b.k));
  return out.slice(0, sinir);
}
const KONU_ROL = {ANADAL: "anadal", CAP: "ÇAP", YANDAL: "yandal"};
async function konuAramaDialog(ilk){
  openDialog(`
    <div class="eyebrow">Ders içeriği</div>
    <h2 style="margin-bottom:4px">Konuya göre ders ara</h2>
    <p class="modenote" style="margin:2px 0 10px">OBS ders katalog formlarındaki tanım ve
      haftalık konularda arar (Türkçe ve İngilizce). Formu boş olan dersler bulunamaz.</p>
    <label class="field"><span>Konu</span>
      <input type="search" id="konuQ" autocomplete="off"
        placeholder="örn. makine öğrenmesi, finite element, kriptografi"></label>
    <div id="konuSonuc" style="margin-top:10px" aria-live="polite"><div class="empty">dizin yükleniyor…</div></div>`);
  const kutu = /** @type {HTMLInputElement} */ ($("#konuQ"));
  const sonuc = $("#konuSonuc");
  if(ilk) kutu.value = ilk;
  kutu.focus();
  const dizin = await konuDizinAl();
  if(!sonuc.isConnected) return;
  if(!dizin.length){
    sonuc.innerHTML = `<div class="empty">Ders içerikleri henüz alınmamıştır.</div>`;
    return;
  }
  let sira = 0, zaman = 0;
  const ciz = async () => {
    const benim = ++sira;
    const q = kutu.value.trim();
    if(konuKatla(q).replace(/ /g, "").length < 2){
      sonuc.innerHTML = `<div class="empty">en az iki harf yaz</div>`;
      return;
    }
    const bulunan = konuAra(dizin, q);
    if(!bulunan.length){
      sonuc.innerHTML = `<div class="empty">bu konuyu işleyen ders bulunamadı</div>`;
      return;
    }
    let bilgi = {};
    if(LIVE){
      try{ bilgi = (await api("/api/konubilgi", {kodlar: bulunan.flatMap(b => b.c)})).bilgi || {}; }
      catch(_){ bilgi = {}; }
    }
    if(benim !== sira || !sonuc.isConnected) return;
    const en = DIL === "en";
    sonuc.innerHTML = `<div class="meta">${esc(`${bulunan.length} ders`)}</div>
      <ul class="konuliste">${bulunan.map(b => {
        const acik = b.c.filter(k => (bilgi[k] || {}).subeler > 0);
        const rol = b.c.map(k => (bilgi[k] || {}).rol).find(r => r && r !== "PLAN_DISI");
        const ad = (en ? b.ad[1] || b.ad[0] : b.ad[0] || b.ad[1]) || "";
        return `<li>
          <div class="konubas"><b class="mono">${esc(b.c.join(" / "))}</b> ${esc(ad)}
            ${rol ? `<span class="chip">${esc(KONU_ROL[rol] || rol)}</span>` : ""}
            ${LIVE ? (acik.length ? `<span class="chip acik">bu dönem açık</span>`
                                  : `<span class="chip">bu dönem açılmıyor</span>`) : ""}</div>
          ${b.haftalar.length ? `<ul class="konuhafta">${b.haftalar.slice(0, 3).map(h =>
            `<li><span class="mono">${esc(`${h[0]}. hafta`)}</span> ${esc((en ? h[2] || h[1] : h[1] || h[2]) || "")}</li>`).join("")}
            ${b.haftalar.length > 3 ? `<li class="meta">${esc(`ve ${b.haftalar.length - 3} hafta daha`)}</li>` : ""}</ul>`
            : `<div class="meta">dersin tanımında geçiyor</div>`}
          ${acik.length ? `<button type="button" class="ghost mini" data-konu-ekle="${esc(acik[0])}">Programa ekle</button>` : ""}
        </li>`;
      }).join("")}</ul>`;
    sonuc.querySelectorAll("[data-konu-ekle]").forEach(btn => btn.addEventListener("click",
      () => katalogEkle(/** @type {HTMLElement} */ (btn).dataset.konuEkle, sonuc)));
  };
  kutu.addEventListener("input", () => { clearTimeout(zaman); zaman = setTimeout(ciz, 200); });
  ciz();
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
/* ★★ FAZ 222 — DERSİ GEÇMİŞ DÖNEMLERDE KİMLER VERDİ. OBS yalnız bu dönemi
   gösteriyor; `keepdying/itu-web-archive` (MIT) arşivinden son 6 dönem
   (`pipeline gecmis-hocalar`, katalogda `gecmis_hoca`). Sitede
   `gecmis-hoca/BRANŞ.json` yalnız o branştan bir ders açılınca iniyor;
   yerelde `/api/gecmishoca`. Bu dönemki hocalar için "kaç dönemde verdi". */
const GECMIS_HOCA = new Map();          // kod → [[dönem, [[ad, şube]]]]
const GECMIS_HOCA_BRANS = new Map();    // branş → Promise
async function gecmisHocaAl(kod){
  if(GECMIS_HOCA.has(kod)) return GECMIS_HOCA.get(kod);
  let v = [];
  try{
    if(window.__ITUCAP_API__){
      const brans = String(kod).split(" ")[0];
      if(!GECMIS_HOCA_BRANS.has(brans))
        GECMIS_HOCA_BRANS.set(brans, fetch(`gecmis-hoca/${encodeURIComponent(brans)}.json`)
          .then(r => r.ok ? r.json() : {}).catch(() => ({})));
      v = (await GECMIS_HOCA_BRANS.get(brans))[kod] || [];
    }else if(LIVE){
      v = (await api("/api/gecmishoca", {course: kod})).gecmis || [];
    }
  }catch(_){ v = []; }
  GECMIS_HOCA.set(kod, v);
  return v;
}
/** Bu dönemki her hoca için geçmiş dönem sayısı: [[ad, n]], arşivde
    hiç görünmeyenler 0. */
function buDonemHocaGecmisi(sections, gecmis){
  const adlar = [...new Set((sections || []).filter(s => !s.sinav)
    .map(s => (s.instructor || "").trim()).filter(a => a && a !== "-"))];
  return adlar.map(ad => [ad, gecmis.filter(([, h]) => h.some(x => x[0] === ad)).length]);
}
function gecmisHocaHTML(cand, gecmis){
  if(!gecmis || !gecmis.length) return "";
  const bugun = buDonemHocaGecmisi(cand.sections, gecmis);
  return `<details class="gecmishoca">
    <summary>Geçmiş dönemlerde verenler <span class="meta">${gecmis.length} dönem</span></summary>
    ${bugun.length ? `<ul class="ghbugun">${bugun.map(([ad, n]) => `<li><b>${esc(ad)}</b> <span>${
      n ? `${n} dönemde verdi` : "geçmiş dönemlerde görünmüyor"}</span></li>`).join("")}</ul>` : ""}
    <table class="ghtablo"><tbody>${gecmis.map(([t, h]) => `<tr><th scope="row">${esc(donemIleri(t, 0) || t)}</th>
      <td>${h.map(([ad, s]) => `<span class="ghhoca">${esc(ad)}${s > 1 ? ` <span class="meta">×${s}</span>` : ""}</span>`).join(" ")}</td></tr>`).join("")}</tbody></table>
    <div class="dikaynak">Kaynak: OBS ders programının arşivi (keepdying/itu-web-archive); her dönemin son görüntüsü, ek sınav şubeleri hariç. ×2: iki şube.</div>
  </details>`;
}
async function gecmisHocaYukle(cand, kutu){
  if(!kutu || !cand) return;
  const v = await gecmisHocaAl(cand.course);
  if(kutu.isConnected) kutu.innerHTML = gecmisHocaHTML(cand, v);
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
      cand.denkOf ? " · " + esc(cand.denkOf) + " yerine (resmî denklik)" : ""}${
      cand.esOf ? " · planda " + esc(cand.esOf) + ", İngilizce şube" : ""}</div>
    <h2 class="mono" tabindex="-1" autofocus>${esc(cand.course)}</h2>
    <div style="color:var(--ink-2);font-size:var(--fs-md);margin:2px 0 6px">${esc(cand.name)}</div>
    <div class="meta" style="color:var(--ink-3);font-size:var(--fs-sm)">
      ${cand.credits} kredi · ${cand.ects} AKTS
      ${cand.reasons.length ? "<br>" + cand.reasons.map(esc).join("; ") : ""}
      ${cand.coreqRequires && cand.coreqRequires.length ? `<br><span class="chip coreq" title="Bu dersle eşzamanlı alınması gereken / önerilen ders">Eşzamanlı: ${cand.coreqRequires.map(esc).join(", ")}</span>` : ""}</div>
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
    <div id="gecmisHocaKutu" class="gecmishocakutu"></div>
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
  gecmisHocaYukle(cand, $("#gecmisHocaKutu"));      // Faz 222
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
        <span class="yer" title="${esc(yerBaslik(m))}">${esc(yerYazi(m))}</span>${s.online ? "" : haritaLinkHTML(m)}</span>`).join("")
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
  if(siteMi()) return izlemeNotuHTML(list.has(course));          // Faz 262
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
      izlemeSonrasi(b.dataset.course, true);
    }catch(err){ hataBildir(b, err); }
  });
}

function swapOptions(cand){
  /** @type {Array<[number, string]>} */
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
  rows.sort((a,b) => Number(b[0]) - Number(a[0]));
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
    /** @type {Array<[number, string, string, number]>} */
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
      /* Faz 261 — havuz dersi saat yüzünden zaten çıkıyorsa bir kez yazılır. */
      if(pool && !drop.includes(pool.cand.course)) drop.push(pool.cand.course + " (aynı havuz)");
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
    rows.sort((a,b) => Number(b[0]) - Number(a[0]));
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
/** `on`: soru kutusundan gelen bitiş ve ad (Faz 289). @param {{bit?: number, ad?: string}} [on] */
function busyDialog(day, min, remove, on = {}){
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
  const bas = min, bit = on.bit || Math.min(24*60, min + 120);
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
      <input type="text" id="fAd" maxlength="40" value="${esc(on.ad || "")}" placeholder="staj, kulüp toplantısı, çalışma, spor…">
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
const FILT = {q: "", role: "", free: false, fit: false, online: false, istek: false, pool: "", hoca: "", sort: "", tema: ""};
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
/* ★ Faz 230 — son aramada yakın eşleşmeye mi düşüldü (sayaçta söylenir). */
let ARAMA_YAKIN = false;
const ADAY_ARAMA_KATLI = new WeakMap();
function filteredCandidates(){
  const q = FILT.q.trim();
  const kalan = kalanYuk();
  const suzulmus = M().candidates.filter(c => {
    if(FILT.role && c.role !== FILT.role) return false;
    if(FILT.pool === "__SECMELI__" && !c.pool) return false;
    if(FILT.pool && FILT.pool !== "__SECMELI__" && c.pool !== FILT.pool) return false;
    if(FILT.tema && !dersTemalari(c.course).some(t => t[0] === FILT.tema)) return false;
    if(FILT.hoca === "__ISTENEN__" && !c.sections.some(s => hocaTercihDurumu(s.instructor) === "iste")) return false;
    if(FILT.hoca === "__KACINILMAYAN__" && !c.sections.some(s => hocaTercihDurumu(s.instructor) !== "kacin")) return false;
    if(FILT.hoca && FILT.hoca !== "__ISTENEN__" && FILT.hoca !== "__KACINILMAYAN__"
       && !c.sections.some(s => (s.instructor || "").trim() === FILT.hoca)) return false;
    if(FILT.online && !c.sections.some(s => s.online)) return false;
    if(FILT.istek && !secmeliIstekMi(c.course)) return false;
    if(FILT.free && !c.sections.some(s => s.free > 0)) return false;
    if(FILT.fit && !sigdigiSube(c, kalan)) return false;
    return true;
  });
  /* ★ `altName` = aynı dersin ÖBÜR DİLDEKİ adı (MAT 271E ↔ MAT 271).
     İngilizce programın öğrencisi listede "Probability" görüyor ama
     "olasılık" arıyor.
     ★ Hoca adı da aranıyor (Faz 25/B5): öğrencinin gerçekte kullandığı
     ölçütlerden biri "şu hocayı istiyorum". 2530 şubede gerçek ad var.
     ★ Faz 230: aksansız ve yazım hatasına hoşgörülü (`hosgorSuz`). */
  const {liste, yakin} = hosgorSuz(suzulmus, q, c => c.course + " " + c.name + " " +
    (c.altName || "") + " " + (c.pool || "") + " " +
    c.sections.map(s => s.instructor || "").join(" "), ADAY_ARAMA_KATLI);
  ARAMA_YAKIN = yakin;
  return liste;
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
      box.innerHTML = [["", "Hepsi"], ...roles.map(r => [r, rolYazi(r)])].map(([v, l]) =>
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
  temaSuzgeciCiz();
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
  if(!cap) return `<span class="mono kontyok" style="color:var(--ink-3)"
    title="Kontenjan ilan edilmemiş"><span class="capsub">${sections.length} şube · </span>kontenjan yok</span>`;
  const oran = Math.min(1, dolu / cap);
  const sinif = bos === 0 ? "full" : (bos <= 3 ? "tight" : "");
  return `<span class="cap ${sinif}" title="${esc(veriTarihi())} itibarıyla; güncel doluluk bilgisi OBS'dedir">
      <span class="capbar"><i style="width:${(oran * 100).toFixed(0)}%"></i></span>
      <span>${bos === 0 ? "dolu" : bos + " boş"}</span>
      <span class="capsub">${sections.length} şube</span></span>`;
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
  /** @type {{p: any, m: any} | null} */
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
    `yetişmeyebilir.${g.yol ? ` Tahmini ulaşım (doğrulanmamış): ${g.yol}.` : ""}`;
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

/* ★ Faz 270 — telefonda ikincil süzgeçler "Filtreler"in arkasında. Kapalıyken
   seçili bir süzgeç listeyi sessizce kısaltmasın: düğme kaç tanesinin etkin
   olduğunu yazıyor. */
function filtreDugmesiYaz(){
  const b = $("#candFiltreBtn");
  if(!b) return;
  const n = ["role", "pool", "tema", "hoca", "sort"].filter(k => FILT[k]).length;
  b.textContent = n ? `Filtreler (${n})` : "Filtreler";
}
function renderCandidates(){
  filtreDugmesiYaz();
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
  if(cnt && ARAMA_YAKIN && hepsi.length){
    /* Ayrı öğe: çeviri tam metinle eşleşsin (Faz 230). */
    const yk = document.createElement("span");
    yk.className = "candyakin";
    yk.textContent = "Tam eşleşme yok; yazım hatasına yakın dersler gösteriliyor";
    cnt.append(" · ", yk);
  }
  if(cnt && FILT.sort === "ort") cnt.textContent += " · geçmiş not ortalamasına göre"
    + " sıralı (öneri puanına dahil değildir; verisi olmayanlar sonda)";
  if(cnt && FILT.sort === "zor") cnt.textContent += " · tahmini zorluğa göre sıralı, kolaydan"
    + " zora (öneri puanına dahil değildir; verisi olmayanlar sonda)";
  /* Faz 305 — tek programda bütün adaylar "ANADAL": telefonda ayırt ettirmiyor. */
  const tekRol = new Set(M().candidates.map(c => c.role)).size < 2;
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
      <td><div class="adaybas"><span class="adayilk">${c.pool ? `<button type="button" class="istekbtn" data-istek="${esc(c.course)}"
          aria-pressed="${secmeliIstekMi(c.course)}" aria-label="${esc(c.course)} istek listesine ekle"
          title="Seçmeli istek listesi">${secmeliIstekMi(c.course) ? "★" : "☆"}</button>` : ""}<b class="mono">${esc(c.course)}</b><span class="adayad">${esc(c.name)}</span></span>${
        tekRol ? "" : `<span class="tag ${c.role} adayrol">${rolYazi(c.role)}</span>`}${
        inPlan ? `<span class="chip programda" style="color:var(--ok)">programda</span>` : ""}${
        c.critical ? `<span class="chip supply">kritik yol</span>` : ""}${
        hocaIste ? `<span class="chip hocaiste">tercih edilen hoca</span>` : (hocaKacin ? `<span class="chip hocakacin">kaçınılan hoca</span>` : "")}${
        c.denkOf ? `<span class="chip prereq"
          title="Plandaki ${esc(c.denkOf)} dersinin resmî denkliği; şubesi programınıza açık olduğundan dilekçe gerekmez. Bu ders geçilince ${esc(c.denkOf)} yuvası dolar.">${esc(c.denkOf)} yerine</span>` : ""}${
        c.esOf ? `<span class="chip"
          title="Planda yazan ${esc(c.esOf)} dersinin İngilizce şubesi; programınıza açıktır. Geçildiğinde ${esc(c.esOf)} tamamlanmış sayılır.">İngilizce şube</span>` : ""}${
        c.coreqRequires && c.coreqRequires.length ? `<span class="chip coreq"
          title="Bu dersle eşzamanlı alınması gereken / önerilen ders: ${esc(c.coreqRequires.join(", "))}">Eşzamanlı: ${esc(c.coreqRequires.join(", "))}</span>` : ""}${
        c.prereqUnknown ? `<span class="chip unknown"
          title="Önşart metni bulunmakla birlikte okunamamıştır; danışmanınıza danışınız">önşart okunamadı</span>`
          : (c.prereqMissing ? `<span class="chip unknown"
              title="Katalogda önşart metni bulunmamaktadır; bu, dersin önşartı olmadığı anlamına gelmez. OBS'den doğrulayınız.">önşart bilgisi yok</span>` : "")}${
        (c.planDisi || []).length ? `<span class="chip supply"
          title="Bu önşart planınızdaki hiçbir dersle sağlanmıyor. Kayıt sistemi dersi kabul etmeyebilir; kayıttan önce bölümünüze sorunuz.">önşartı bölüme sorun</span>` : ""}${
        c.assumes && c.assumes.length ? `<span class="chip prereq"
          title="Önşartı olan bu dersin notu henüz girilmedi; geçilmiş sayıldığı için öneriliyor">${esc(c.assumes.join(", "))} geçilirse</span>` : ""}${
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
      <td><span class="tag ${c.role}">${rolYazi(c.role)}</span></td>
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
    (FILT.q || FILT.role || FILT.free || FILT.fit || FILT.online || FILT.istek || FILT.pool || FILT.hoca || FILT.tema)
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
    FILT.online = false; FILT.istek = false; FILT.pool = ""; FILT.hoca = ""; FILT.tema = "";
    $("#candQ").value = ""; $("#candFree").checked = false; $("#candFit").checked = false;
    if($("#candOnline")) $("#candOnline").checked = false;
    if($("#candIstek")) $("#candIstek").checked = false;
    if($("#candHoca")) $("#candHoca").value = "";
    renderCandFilters(); renderCandidates();
  });
  listeKenarSolmasi();
}

$("#candFiltreBtn").addEventListener("click", (e) => {
  const b = e.currentTarget;
  b.setAttribute("aria-expanded", b.closest(".candbar").toggleAttribute("data-acik") ? "true" : "false");
});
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
    ${cand.coreqRequires && cand.coreqRequires.length ? `<div class="note coreqnote"><b>Eşzamanlı ders:</b> ${cand.coreqRequires.map(esc).join(", ")}</div>` : ""}
    ${pool ? `<div class="note" style="margin-top:8px">Aynı havuzdan
      <b class="mono">${esc(pool.cand.course)}</b> seçilidir; bu ders eklendiğinde o ders çıkarılır.</div>` : ""}
    <div class="optlist">${rows.map(r => r[1]).join("")}</div>
    ${DATA.live ? `<div class="dlgeylem">${watchButton(cand.course)}</div>${watchNote(cand.course)}` : ""}
    ${zorlukKutusu(cand)}
    ${gecmisDonemNotu(cand)}
    <div id="gecmisHocaKutu" class="gecmishocakutu"></div>
    ${dersNotuBolumuHTML(cand.course)}`);
  wireWatch();                                      // Faz 262
  dersNotuBagla(cand.course);
  gecmisHocaYukle(cand, $("#gecmisHocaKutu"));      // Faz 222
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
/** Faz 323 — DENK_ACIK alınamama sebebi değil (Faz 120: dersin yerine resmî
    denkliği açık), bu yüzden LABELS'ta yok; soru kutusu "DENK_ACIK:" yazıyordu. */
const engelAdi = sebep => sebep === "DENK_ACIK" ? "yerine resmî denkliği açık" : (LABELS[sebep] || [sebep])[0];
/* ---------- Başvurabilir miyim (yapılacaklar 1.3) ----------
   ★ Üç durumlu işaret: ✓ sağlanıyor · ✗ sağlanmıyor · — BURADAN BAKILAMAZ.
   Üçüncüsü şart: yönergedeki "üst %20 sıralama" şartını hesaplayamıyoruz.
   Onu sessizce atlamak, karşılanmamış olabilecek bir şartı karşılanmış
   göstermek olurdu — bu araçtaki en pahalı hata türü. */
let basvuruKind = "cap";

/* ---------- karşılama ----------
   ★ Üç adım ve sırası önemli: bölüm seçilmeden transkript anlamsız,
   transkript girilmeden öneri "her şeyi alabilirsin" der. */
/* ★ FAZ 247 — bölüm seçilmeden önce: bir cümle, bir düğme ve seçince ne
   geleceği. Eskiden aynı adım iki kez (büyük düğme + "şimdi ↑" kartı), öbür
   ikisi de kapalı kart olarak duruyordu: telefonda üç ekran boyu. Kapalı
   adımın yerine adı ve süresi yazıyor; bölüm seçilince kart olarak geliyor. */
const HERO_NELER = [
  ["schedSection", "Haftalık program", "Çakışmayan şubelerden hazır öneriler; değiştirip kaydedebilirsiniz."],
  ["bugunSection", "Bugün", "Günün dersleri ve salonları, sınavlar, yemekhane menüsü."],
  ["roadmapSection", "Mezuniyet yolu", "Kalan dersler, krediler ve dönem dönem plan."],
  ["ara", "Sorularınız", "“Yarın ne dersim var?” yazın; cevap kendi programınızdan gelir."],
];
const heroNelerHTML = istege => `
    <ul class="heroneler">${HERO_NELER.map(([id, ad, ne]) => `
      <li>${raySimge(id)}<span><b>${ad}</b><span>${ne}</span></span></li>`).join("")}</ul>
    ${istege.length ? `<p class="herosonra">Öneriyi iyileştirmek için sonra eklenebilir:
      ${istege.map(s => `<b>${esc(s.label)}</b> (<span>${esc(s.sure)}</span>)`).join(", ")}</p>` : ""}`;

const SALT_OKUNUR = `Bu kopya <b>salt okunurdur</b>; düzenleme için uygulamayı
        <span class="mono">make app</span> ile başlatınız.`;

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
  const dersGir = acik && dersleriBilinmiyor();         // Faz 285: dönem içinde ilk iş alınan dersler
  const sonraki = dersGir ? null : O.steps.find(s => !s.done);
  /* Motor gerçekten çıktı üretiyor mu — ayar dolu olması yetmiyor. */
  const calisiyorMu = () => (M().schedules || []).length > 0
    || (M().candidates || []).length > 0;

  /* ★ Faz 247 — bölüm seçildikten sonra kart KISA: programın kendisi hemen
     altında ve ilk ekranda görünmeli. Her adım bir düğme ve bir cümle; her
     eylem BİR kez var. Biten adım yazıyla kalıyor, sıradaki koyu düğme. */
  const adimHTML = s => s.done
    ? `<li class="bitti"><span class="tik" aria-hidden="true">✓</span> ${esc(s.label)}</li>`
    : `<li>${LIVE ? `<button class="ghost${s === sonraki ? " primary" : ""}" data-act="${s.action}"
        >${esc(s.cta)}</button>` : `<b>${esc(s.label)}</b>`}
        <span class="meta"><b>${esc(s.sure)}</b> · <span>${s.detail}</span></span></li>`;

  box.classList.toggle("kisa", acik);
  box.innerHTML = acik ? `
    <button type="button" class="kapatx kosede" data-kapat="1" aria-label="Bu adımları atla"
      title="Bu adımları atla"><span aria-hidden="true">×</span></button>
    <h2>${dersGir ? "Bu dönem hangi dersleri alıyorsunuz?" : calisiyorMu() ? "Program oluşturuldu" : "Program oluşturulamadı"}</h2>
    <p class="lead">${dersGir ? `Kayıt dönemi bitti; aşağıdaki haftalık program aracın önerisidir.` : calisiyorMu()
      ? `Aşağıdaki adımlar <b>isteğe bağlıdır</b>; tamamlandığında öneriler durumunuza göre
         yeniden oluşturulur.`
      /* ★★ İnceleme B1: bu cümle ızgara BOŞ ve "öneri üretilemedi" yazarken
         de duruyordu. Başlık motorun ÇIKTISINA bakmalı, ayarın varlığına
         değil. */
      : `<b>Öneri üretilemedi.</b> ${esc(DATA.emptyReason
          || "Aday ders bulunamadı. Başarılan dersleri ve yarıyıl bilgisini giriniz.")}`}</p>
    <ul class="heroadim">${dersGir ? `<li>${derslerimDugme()}
        <span class="meta"><b>1 dakika</b> · <span>Bugün, finaller ve devam takibi size göre çalışır.</span></span></li>` : ""}${istege.map(adimHTML).join("")}</ul>
    ${LIVE ? "" : `<div class="herofoot">${SALT_OKUNUR}</div>`}` : `
    <div class="sechead"><div class="eyebrow">Ders Planlama Aracı</div><div class="rule"></div></div>
    <h2>Hoş geldiniz</h2>
    <p class="lead">İTÜ'de bu dönem açılan derslerden <b>çakışmasız haftalık program</b> kurar;
      önşart, kontenjan ve kredi koşullarını denetler. Başlamak için <b>yalnızca
      bölüm seçimi</b> yeterlidir.</p>
    ${LIVE ? `
      <div class="heroCta">
        <button class="ghost primary big" data-act="${sonraki.action}">${esc(sonraki.cta)}</button>
        <span class="meta">${esc(sonraki.sure)}</span>
      </div>` : ""}
    ${/* ★ Faz 265 — iPhone uygulaması boş başlar: Safari'deki veri burada yok. */ ""}
    ${siteMi() && window.__ITUCAP_YEDEK__ && iosUygulama() ? `<div class="heroyedek uygulama">
        <p>Aracı Safari’de kullandıysanız bilgileriniz orada kaldı. Safari’de “Ana ekrana ekle” penceresinden yedeği kaydedin, sonra burada seçin.</p>
        <button class="ghost" id="heroYedek">Yedekten devam et…</button>
        <div class="veriyedek" id="heroYedekDurum" role="status" aria-live="polite"></div>
      </div>` : ""}
    ${heroNelerHTML(istege)}
    <div class="herofoot">
      Seçilebilecek <b class="mono">${O.planCount}</b> bölüm ve
      <b class="mono">${O.lessonCount}</b> açık şube bulunmaktadır.
      ${LIVE ? "" : SALT_OKUNUR}
      <div style="margin-top:6px">${siteMi()
        ? "Girilen bilgiler hiçbir sunucuya gönderilmez; veriler tarayıcıda saklanır."
        : "Girilen bilgiler bu bilgisayarda saklanır (<span class=\"mono\">data/</span>)."}</div>
      ${/* ★ Faz 54: YENİ CİHAZDA yedekten devam — Ayar görünümü kurulum
            bitmeden gizli, yedeği yüklemenin tek yolu burası. */ ""}
      ${siteMi() && window.__ITUCAP_YEDEK__ && !iosUygulama() ? `<div class="heroyedek">Başka bir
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

/** Not girişinin sonucu, satır satır; dönem notları penceresi de bunu yazıyor (Faz 301). */
function notSonrasiSatirlari(f){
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
  if(f.sinif && f.sinif.old && f.sinif.new) satirlar.push(`<li><span class="nsetiket">Sınıf</span>
    <span class="mono">${f.sinif.old}</span> → <b class="mono">${f.sinif.new}</b></li>`);     /* Faz 258 */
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
  return satirlar;
}
function renderNotSonrasi(){
  const el = $("#notSonrasi");
  if(!el) return;
  const f = NOT_FARKI;
  if(!f || !LIVE){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const d = DATA.yeniDonem && DATA.yeniDonem.donem;
  /* Faz 242 — kapatma bir eylem değil: köşede küçük ×. */
  el.innerHTML = `<button type="button" class="kapatx kosede" id="nsKapat" aria-label="Kapat" title="Kapat"><span aria-hidden="true">×</span></button>
    <h2 class="nsbaslik" id="nsBaslik">Notlar işlendi</h2>
    <ul class="nsliste">${notSonrasiSatirlari(f).join("")}</ul>
    <div class="nseylem">
      ${d ? `<button class="ghost primary" id="nsDonem">${d.oneri}. döneme geç</button>` : ""}
      ${acikGorunumler().some(([x]) => x === "roadmapSection") ? `<button class="ghost" id="nsHarita">Yol haritasını aç</button>` : ""}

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

/** Finaller sürüyor ve geçen dönemin notları girilmemiş: not beklemek normal. */
function notlarBekleniyorMu(yd){
  const tk = yd.onceki && AKADEMIK_TAKVIM[yd.onceki.term], son = tk && tk.final && tk.final[1];
  return !!((yd.eksik || []).length && son && gunKodu(SIMDI().tarih) <= son);
}
/** Faz 181 — ders penceresi doğrudan transkript alanında: PDF düğmesi görünür ve odakta. */
function transkriptAc(){
  courseDialogSetup();
  const pdf = $("#trPdfBtn");
  if(pdf) pdf.focus();                 // odak düğmeyi kendisi görünür kılar (Faz 48)
}

function renderYeniDonem(){
  const el = $("#yeniDonem");
  if(!el) return;
  const yd = DATA.yeniDonem;
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  if(!yd || !LIVE || heroDuruyor){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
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
  const notBekleniyor = notlarBekleniyorMu(yd);
  const finalSonu = notBekleniyor ? AKADEMIK_TAKVIM[onceki.term].final[1] : "";
  /* ★ Faz 253 — finaller sürerken not girmek sıradaki iş değil: 1. adım
     bekliyor. Notlar kendi penceresinde giriliyor (Faz 301, `donemNotDialog`). */
  const siradaki = adimlar.findIndex((a, i) => !a.tamam && !(i === 0 && notBekleniyor));
  /* Kart yalnız haftalık programda (stil.css): Bugün'de aynı işler tek
     satırlık (`donemIsleri`), öbür görünümlerde içeriğin önüne geçiyordu. */
  el.innerHTML = `
    <h2 class="ydbaslik" id="ydBaslik">Yeni dönem: ${esc(yd.termLabel)}</h2>
    <ol class="ydadimlar" aria-label="Yeni döneme geçiş adımları">${adimlar.map((a, i) => `
      <li class="${a.tamam ? "tamam" : i === siradaki ? "simdi" : ""}"${i === siradaki ? ' aria-current="step"' : ""}>
        <span class="ydno" aria-hidden="true">${a.tamam ? "✓" : i + 1}</span>
        <span>${a.ad}${a.tamam ? '<span class="sr-only"> (tamamlandı)</span>'
          : i === 0 && notBekleniyor ? '<span class="sr-only"> (bekleniyor)</span>' : ""}</span></li>`).join("")}</ol>
    ${notBekleniyor ? `<p class="ydmetin ydbekle">Finallerin son günü ${esc(gunYazi(finalSonu))};
      notlarınız açıklandıkça buradan girebilirsiniz.</p>` : ""}
    ${eksik.length && onceki ? `${notBekleniyor ? "" : `<p class="ydmetin">${esc(onceki.label)} için kaydedilen programdaki
        <b>${eksik.length}</b> dersin sonucu girilmemiştir. GNO, ilerleme ve
        öneriler ancak notlar girilince kesinleşir.</p>`}
      <div class="ydeylem"><button class="ghost${notBekleniyor ? "" : " primary"}" id="ydNotlar">Notları gir</button>
        <button class="ghost" id="ydTranskript">Transkripti yükle (PDF ya da metin)</button></div>` : ""}
    ${d ? `<div class="ydblok ydsatirdonem">
      <p class="ydmetin">${esc(d.beyanDonemiAdi)} döneminde <b>${d.simdi}. dönem</b>
        olarak kaydedilmiştir. ${esc(yd.termLabel)} için bu değer
        <b>${d.oneri}. dönem</b> olmalıdır; &#8220;dönemlik + alttan&#8221; önerileri
        ve ÇAP yarıyıl tabanı buna bağlıdır.</p>
      <div class="ydeylem"><button class="ghost${eksik.length ? "" : " primary"}" id="ydDonem"
        >${d.oneri}. döneme geç</button></div></div>` : ""}
    ${notBekleniyor ? "" : `<div class="ydblok ydsonra">
      <p class="ydmetin">${siradaki === 2 ? "Notlar ve dönem tamam. " : "Sonra: "}${esc(yd.termLabel)}
        için programı kurunuz; kayıt tarihleri Kayıt günü bölümündedir.</p>
      <div class="ydeylem">
        <button class="ghost" id="ydProgram">Programı aç</button>
        ${acikGorunumler().some(([x]) => x === "roadmapSection") ? `<button class="ghost" id="ydHarita">Yol haritası</button>` : ""}
      </div></div>`}
    <div class="ydalt"><button class="ghost mini" id="ydKapat"
      title="Bu kart ${esc(yd.termLabel)} için bir daha gösterilmez."
      >Bu dönem için gösterme</button></div>`;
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
  const yn = el.querySelector("#ydNotlar");
  if(yn) yn.addEventListener("click", () => donemNotDialog());
  const tr = el.querySelector("#ydTranskript");
  if(tr) tr.addEventListener("click", transkriptAc);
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
  {tarih: "2026-12-29", faz: 325, baslik: "Yarıyılınızda açık ders azsa daha dolu hafta tek dokunuşta",
   metin: "Yarıyılınızın derslerinden azı açıksa haftalık program bunu söylüyor; tek düğmeyle üst yarıyıl derslerini de içeren öneriye geçiyorsunuz.",
   ac: "schedSection"},
  {tarih: "2026-12-29", faz: 321, baslik: "Önşartı planınızda olmayan ders artık gizlenmiyor",
   metin: "Bitirme projeniz, planınızda yer almayan bir önşart yüzünden “alınamaz” görünüyordu. Artık öneriliyor; yanında eksik önşart ve “bölüme sorun” uyarısı yazıyor.",
   ac: "schedSection"},
  {tarih: "2026-12-29", faz: 320, baslik: "Türkçe programlarda İngilizce şube planınızdan sayılıyor",
   metin: "Planınız BLG 223 yazıyor ama bölümünüze yalnız BLG 223E açılmışsa ders artık öneriliyor; geçtiyseniz planınızda tamamlanmış görünüyor.",
   ac: "schedSection"},
  {tarih: "2026-12-29", faz: 319, baslik: "Yol haritası mezuniyeti gereksiz yere geciktirmiyor",
   metin: "Seçmeliler, havuzundan ders açılıyorsa öbür yarıyıla da konuyor. Bu dönem denkliğiyle aldığınız ders ileride ikinci kez yazılmıyor. Tahmini mezuniyetiniz bir iki dönem öne gelebilir.",
   ac: "roadmapSection"},
  {tarih: "2026-12-28", faz: 314, baslik: "Kayıt gününün soruları cevaplanıyor",
   metin: "Soru kutusu artık dolan şubeye çözüm buluyor, CRN'leri hangi sırayla gireceğinizi söylüyor; kaydı kaçırırsanız ya da dersler çakışırsa ne olacağını kaynağıyla yazıyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-28", faz: 313, baslik: "Yol haritası olağan yükle kuruluyor",
   metin: "Dönem başına 40 kredi yerine 22 kredi (ikinci programınız varsa 25). Mezuniyet tahmininiz bir iki dönem ileri gidebilir; sınırınızla hesaplayan düğme bitiş kartlarının altında.",
   ac: "roadmapSection"},
  {tarih: "2026-12-28", faz: 312, baslik: "Öneriler artık üç ayrı yükte",
   metin: "Program sayfasında aynı yükün üç benzer önerisi yerine olağan, hafif ve yoğun program var. Olağan en çok 22 kredi; yoğun, not ortalamanızın izin verdiği sınıra kadar çıkıyor.",
   ac: "schedSection"},
  {tarih: "2026-12-28", faz: 311, baslik: "Kayıttan sonra hangi dersleri aldığınızı soruyor",
   metin: "Kayıt günleri bitince Bugün tek soru soruyor. Alamadığınız dersler programınızdan, finallerden ve devam takibinden çıkıyor; ekle-bırak bitene kadar onlar için programınıza sığan boş yer aranıyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-28", faz: 310, baslik: "Kayıt günü listesi yarıya indi",
   metin: "Liste girilecek ilk CRN'yle başlıyor: her ders tek satır, yedek şubeleri kendi altında. Denetim ve tarihler kapalı duruyor; şube değiştirince değişiklik hemen kaydediliyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-28", faz: 309, baslik: "Dolan şubenin yerine ne geleceği hazır",
   metin: "Programınızdaki şubeler dolunca araç en az değişiklikle yeni programı hesaplıyor: dersin öbür şubesi, gerekiyorsa başka bir dersin saati ya da aynı havuzdan bir ders. Girdiğiniz CRN'ler yerinde kalıyor; tek dokunuşla uygulanıp kaydediliyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-28", faz: 308, baslik: "Kayıt gününde kontenjan kendiliğinden güncel",
   metin: "Kayıt ve ekle-bırak günlerinde kontenjan açılışta ve ekran açıkken beş dakikada bir alınıyor; sayının saati yanında yazıyor. Programınızdaki bir şube dolarsa haber veriliyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-27", faz: 305, baslik: "Aday dersler telefonda üçte bir kısaldı",
   metin: "Telefonda her aday ders üç satır: kod, ad ve puan; rozetler; gerekçe, kredi ve boş yer. İlk ekrana üç yerine beş ders sığıyor; dersin açtıkları derse dokununca açılan pencerede.",
   ac: "candSection"},
  {tarih: "2026-12-27", faz: 304, baslik: "Bütün sayfalar İngilizcede de tam",
   metin: "Gerçek katalogla üç farklı bölümün öğrencisi olarak bütün sayfalar ve pencereler gezildi; İngilizcede Türkçe kalan metinler çevrildi, bina ve ders adlarının ortasındaki “ve” artık “and” olmuyor.",
   ac: "yardimSection"},
  {tarih: "2026-12-27", faz: 303, baslik: "Yol haritası yeni dönemde de iki yarıyılı biliyor",
   metin: "Bahar programı ilan edilince güz şubelerinin saatleri siliniyordu ve yol haritası güz dönemlerini saatsiz planlıyordu. Artık biten dönemin saatleri saklanıyor: gelecek güz, bu güzün saatleriyle çakışmasız kuruluyor.",
   ac: "roadmapSection"},
  {tarih: "2026-12-27", faz: 302, baslik: "Dönem arasında Bugün kayda sayıyor",
   metin: "Finaller bitince ilk satır kaydınız: kaç gün kaldığı, saatiniz ve programınızın hazır olup olmadığı. Kayıttan sonra yeni dönemin ilk dersi, yazın sıradaki resmî tarih yazıyor. Örnek sorular da döneme göre değişiyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-27", faz: 301, baslik: "Notlarınız açıklandıkça tek pencerede",
   metin: "Finaller bitince Bugün’de “Notları gir” çıkıyor. Dönemin dersleri alt alta; notu seçtikçe dönem ortalamanız ve GNO’nuz değişiyor, kaydedince kredi sınırınız, sınıfınız ve tahmini mezuniyetinizdeki değişiklik yazıyor. Arama kutusuna “notlarım açıklandı” yazmak da açıyor.",
   ac: "donemNotDialog"},
  {tarih: "2026-12-27", faz: 300, baslik: "Kaydedilen program kısaldı",
   metin: "Kaydedilen programda her ders tek satır: adı, saatleri ve CRN'si. Satıra basınca dersin penceresi açılıyor, çalışma düğmesi yanında.",
   ac: "savedSection"},
  {tarih: "2026-12-27", faz: 299, baslik: "Araçlar günün işiyle açılıyor",
   metin: "Bütün araçlar sayfasında önce o günlerde işinize yarayanlar geliyor: finallerde çalışma planı ve gereken not, kayıtta CRN listesi, dönem içinde takvim ve boş derslik. Ötekiler gruplarında. Kılavuz da konu başlıklarıyla açılıyor.",
   ac: "araclarSection"},
  {tarih: "2026-12-27", faz: 298, baslik: "Notlar sayfası kısaldı",
   metin: "Kredi ve not eşikleri önce GNO'nuzu, sonra bu dönem beklediğiniz notları gösteriyor. Kredi sınırı, akademik durum, bitirme, İngilizce ve staj koşulları tek satır; açıklaması satıra basınca açılıyor.",
   ac: "creditSection"},
  {tarih: "2026-12-27", faz: 297, baslik: "Soru kutusu “peki yarın?” demenizi anlıyor",
   metin: "Cevaptan sonra yalnız değişeni yazmanız yeterli: “peki cuma?”, “ya BLG 223E?”. Final haftası soruları da kısa cevaplanıyor: bugün sınav var mı, kaç finalim kaldı, en zor finalim hangisi, sınava geç kalırsam ne olur, hesap makinesi serbest mi.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-27", faz: 296, baslik: "Program sayfası finallerde sınavlarla açılıyor",
   metin: "Finaller başlayınca Program sayfasında önce kalan sınavlarınız, aralarındaki boş günler ve sınav yerleri geliyor; haftalık dersler bir düğmenin ardında. Ders ekleme bittikten sonra öneriler, doluluk ve kayıt düğmeleri de çekiliyor; “Önerileri göster” hepsini geri getiriyor.",
   ac: "schedSection"},
  {tarih: "2026-12-27", faz: 295, baslik: "Dersler dönem dönem de dizilebiliyor",
   metin: "Kademeler sayfasında “Dönemler”e basınca dersler, ders planınızdaki yarıyıllara göre sıralanıyor; seçmeliler de kendi yarıyılında, önşart hatları yerinde. ÇAP ve yandalda yarıyıl yazmadığından dersler yol haritanızdaki dönemlerde.",
   ac: "tierSection"},
  {tarih: "2026-12-26", faz: 294, baslik: "Önşart haritası telefonda da, anadalda da",
   metin: "Kademeler sayfası telefonda da bilgisayardaki gibi: dersler satır satır, aralarında önşart hatları. Anadalınızın dersleri de aynı haritada; birbirine bağlı dersler yan yana duruyor. Bir derse basınca zinciri kalıyor, ayrıntısı altta açılıyor.",
   ac: "tierSection"},
  {tarih: "2026-12-26", faz: 293, baslik: "Yol haritası sıradaki dönemle başlıyor",
   metin: "Ekle-bırak bitince yol haritasında önce gelecek dönemin dersleri ve kayıt gününüz geliyor; artık alınamayacak dersleri önermiyor. Aday dersler sayfası da listenin kapanan döneme ait olduğunu yazıyor.",
   ac: "roadmapSection"},
  {tarih: "2026-12-26", faz: 292, baslik: "Devam takibi tek ekranda",
   metin: "Her ders tek satır: kalan hakkınız ve durumu. Tarihler satıra basınca açılıyor. Son 7 günde işaretlemediğiniz dersler ayrı listede; işaretsizlerin hepsini tek düğmeyle “geldim” sayabilir, geri alabilirsiniz.",
   ac: "devamSection"},
  {tarih: "2026-12-26", faz: 291, baslik: "Sınav takvimi tarihlerinizle açılıyor",
   metin: "Finaller, vizeler ve teslimler gün gün sıralı; aynı güne düşenler ve yoğun haftalar yanında yazıyor. Ekleme formu “+ Tarih ekle” düğmesinde, telefonda aylık takvim renk çizgileriyle.",
   ac: "takvimSection"},
  {tarih: "2026-12-26", faz: 290, baslik: "Haftalık çalışma bu haftayla başlıyor",
   metin: "Sayfa açılınca bu haftanın notu, dosyaları ve durumu en üstte. Öteki haftalar tek satır; arama, dışa aktarma ve paylaşma tek kutuda. Finaller yaklaşınca ilk finali olan ders ve final hazırlığı önde geliyor.",
   ac: "calismaSection"},
  {tarih: "2026-12-26", faz: 289, baslik: "Yazın, ben yapayım",
   metin: "Arama kutusuna “8 ocak 14:00 BLG 223E quiz ekle”, “bugün derse gitmedim” ya da “vizeden 75 aldım” yazın: takvime ekleniyor, yoklamaya işleniyor, puanınız kaydediliyor. Kaydetmeden önce gösteriliyor, sonra geri alınabiliyor.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-25", faz: 288, baslik: "Arama kutusu artık bütün dersleri buluyor",
   metin: "“termodinamik”, “almanca”, “BLG 312E” ya da bir CRN yazın: listenizde olmayan dersler de çıkıyor, şubesini seçip programa ekleyebilirsiniz. Bu dönem açılmayan dersin içeriğine ve geçmişte kimin verdiğine de bakabilirsiniz.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-25", faz: 287, baslik: "Soru kutusu daha çok soruyu cevaplıyor",
   metin: "Notların son giriş günü, mazeret sınavı, harç, öğrenci belgesi, not itirazı, kayıt dondurma, kütüphane, tatiller… Finallerin ne zaman olduğunu sormak için artık programınızı kaydetmeniz gerekmiyor.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-25", faz: 286, baslik: "Takvimde mazeret sınavları ve ödeme günleri de var",
   metin: "Finale giremeyecekler listesi, mazeret sınavları, katkı payı ödemesi ve yaz okulu tarihleri İTÜ akademik takviminden eklendi. Yaklaşanlarda, takvimde ve telefona aktarılan dosyada görünüyor.",
   ac: "takvimSection"},
  {tarih: "2026-12-25", faz: 285, baslik: "Aracın önerisi artık sizin programınızmış gibi görünmüyor",
   metin: "Dönem içinde derslerinizi girmediyseniz araç önce onları soruyor; almadığınız derslerin yoklaması, finali ve “Sıradaki” satırı gösterilmiyor.",
   ac: "derslerimDialog"},
  {tarih: "2026-12-25", faz: 284, baslik: "Ders araması Türkçe harflerle ve yazım hatasıyla da buluyor",
   metin: "“istatistik”, “çevre”, “şehir” yazınca dersler artık çıkıyor; “mat103”, “fizik 1” ve “istatstik” de. “Başarılan dersler” penceresindeki arama da sitede artık çalışıyor.",
   ac: "katalogDialog"},
  {tarih: "2026-12-25", faz: 283, baslik: "Derslerinizi bir kez girin, gerisi kendiliğinden gelsin",
   metin: "Bugün, finaller ve devam takibi aldığınız derslere göre çalışır. Artık hepsini tek pencereden girebilirsiniz: ders kodu, adı ya da CRN yazın ya da OBS’den kopyaladığınız listeyi yapıştırın. Aracın önermediği bir dersi kaydedince programdan düşmesi de düzeltildi.",
   ac: "derslerimDialog"},
  {tarih: "2026-12-25", faz: 282, baslik: "Beşinci tema: Teknik",
   metin: "Kareli çizim kâğıdı, mürekkep çerçeveler ve damga; koyu temada ozalit mavisi. “Tema”dan seçin. Varsayılan görünüş Arı olarak kaldı.",
   ac: "temaPenceresi"},
  {tarih: "2026-12-25", faz: 281, baslik: "Program resmi artık çerçeveli bir pafta",
   metin: "Üstünde bölümünüz, dönem ve krediniz yazıyor; uzun ders adları kırpılmıyor, derslik ayrı bir kutuda. Danışman özetinin başına da aynı künye geldi.",
   ac: "resimDialog"},
  {tarih: "2026-12-25", faz: 278, baslik: "Kademeler bir hat şeması gibi okunuyor",
   metin: "Her önşart, dersten derse giden düz bir hat; hiçbiri kartların üstünden geçmiyor. Tamamlanan ders işaretli, alınabilen ders dolu, bekleyen ders boş bir durak.",
   ac: "tierSection"},
  {tarih: "2026-12-25", faz: 277, baslik: "Dolu şube ve sıkışık geçiş takvimde işaretli",
   metin: "Kontenjanı dolu şubenin köşesi, yetişmesi zor bina geçişinin başı taranmış görünüyor: durum yalnız renkle anlatılmıyor. İki programı olanlarda ÇAP ve yandal derslerinde küçük bir etiket var.",
   ac: "schedSection"},
  {tarih: "2026-12-25", faz: 279, baslik: "Arama kutusu üstte, geniş ve soru öneriyor",
   metin: "Bulunduğunuz sayfaya göre bir soru örneği yazıyor. Açılış ekranı da ne indiğini ve ne kadar sürdüğünü satır satır gösteren bir kontrol listesi oldu.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-24", faz: 269, baslik: "Yazılar her görünümde rahat okunuyor",
   metin: "Bugün sayfasındaki “Programınızı kaydedin” kartının yazısı Arı’nın koyu, Hat’ın açık temasında neredeyse görünmüyordu; kutulardaki ipucu yazıları da koyu temada soluktu. Dört görünüm, açık ve koyu, baştan sona ölçüldü ve düzeltildi."},
  {tarih: "2026-12-24", faz: 268, baslik: "Güncellemeler artık çok daha az veri harcıyor",
   metin: "Site her güncellendiğinde telefon yaklaşık 12 MB’ı yeniden indiriyordu; artık yalnız değişen dosyalar iniyor, çoğu zaman yarım MB. Bağlantı yavaşken site kayıtlı sürümle hemen açılıyor, yenisi hazır olunca “Yenile” düğmesi çıkıyor."},
  {tarih: "2026-12-24", faz: 267, baslik: "Başka cihaza taşırken hiçbir şey kaybolmuyor",
   metin: "Şifreli QR ve bağlantı artık kilitleri, tercihleri, meşgul saatleri, alternatif programları, denklikleri de taşıyor; QR kod çok dersi olanlarda da çıkıyor. Ayar’a “Bu cihazdaki verileri sil…” eklendi."},
  {tarih: "2026-12-24", faz: 266, baslik: "İki sekme birbirinin kaydını silmiyor",
   metin: "Site iki sekmede ya da pencerede açıkken birinde yaptığınız değişiklik ötekinin kaydettiklerini siliyordu. Artık öbür sekme değişikliği kendiliğinden alıyor."},
  {tarih: "2026-12-24", faz: 265, baslik: "iPhone’da ana ekrana eklerken verileriniz kaybolmasın",
   metin: "Ana ekrandaki uygulama verilerini Safari’den ayrı tutar. “Ana ekrana ekle” penceresi artık önce yedeği kaydettiriyor, sonra uygulamada geri yüklemeyi gösteriyor. Arama kutusu da “verilerim nerede”, “simge neden eski” gibi soruları yanıtlıyor.",
   ac: "anaEkranDialog"},
  {tarih: "2026-12-24", faz: 264, baslik: "Güncellemeden sonra da programınız hemen açılıyor",
   metin: "Yeni bir sürüm yayımlandığında ilk açılış yükleme ekranında bekletiyordu. Artık son programınız hemen görünüyor, hesaplayıcı arkada güncelleniyor."},
  {tarih: "2026-12-24", faz: 272, baslik: "İki tema daha: Hat ve Defter",
   metin: "Hat: gün, hafta ve mezuniyet duraklı bir metro hattı; sarı durak bulunduğunuz yer. Defter: kareli kâğıt, el yazısı başlıklar ve fosforlu kalem; gece kara tahta. “Tema”dan seçin.",
   ac: "temaPenceresi"},
  {tarih: "2026-12-24", faz: 271, baslik: "Yeni görünüş: Arı",
   metin: "Bal rengi ve petek: bulunduğunuz sayfa, tarihler ve mezuniyet planınız peteğin gözleri. Planda tamamlanan her yuva dolu bir göz. Önceki görünüşe “Tema”dan dönebilirsiniz.",
   ac: "temaPenceresi"},
  {tarih: "2026-12-24", faz: 270, baslik: "Telefonda haftanız tek ekranda",
   metin: "Haftalık program telefonda küçük bir haftayla açılıyor: her ders kendi saatinde, kaydırmadan görünüyor. Aday derslerde ikincil süzgeçler “Filtreler” düğmesinde; Bugün, süren dersin ne kadar kaldığını gösteriyor.",
   ac: "schedSection"},
  {tarih: "2026-12-24", faz: 263, baslik: "Kayıt günü listesi telefona sığıyor",
   metin: "CRN listesinin satırları küçük telefonlarda sıkışıyor ve pencere yana kayıyordu. Danışman özeti de baştan açılıyor ve dersleri satır satır gösteriyor.",
   ac: "crnDialog"},
  {tarih: "2026-12-24", faz: 262, baslik: "“Kontenjanı izle” artık sitede çalışıyor",
   metin: "Dolu ya da açılmamış bir dersi izleyin: yer açılınca veya yeni şube eklenince site haber verir. Kontenjanı yenilemek artık kaydetmediğiniz programı da silmiyor.",
   ac: "bildirimDialog"},
  {tarih: "2026-12-24", faz: 261, baslik: "İngilizce arayüz her öğrenci için tamamlandı, ders adları düzeldi",
   metin: "Birinci yarıyıl, notu düşük ve son sınıf öğrencilerinin gördüğü yaklaşık 300 metin İngilizce ekranda da Türkçe kalıyordu. Katalogda bitişik yazılan 715 ders adı da düzeltildi: \"Lineer Cebirve Uygulamaları\" artık \"Lineer Cebir ve Uygulamaları\".",
   ac: "candSection"},
  {tarih: "2026-12-24", faz: 260, baslik: "Arama kutusu durumunuza göre cevap veriyor",
   metin: "Hangi dersleri tekrar almalıyım, okulu uzatır mıyım, alttan dersim var mı, azami sürem ne kadar, CRN nedir: arama kutusu bunlara da cevap veriyor. Gözetim listesindeyseniz Bugün ekranında sınırınız ve çıkış yolunuz yazıyor. ÇAP ve yandal koşullarına başvuru yarıyılı eklendi.",
   ac: "bugunSection"},
  {tarih: "2026-12-24", faz: 259, baslik: "Birinci yarıyıl programı eksiksiz",
   metin: "19 bölümde fizik ve kimya laboratuvarı öneriye girmiyordu; artık giriyor. Önşart dersini geçtiniz ama notunuz yetmiyorsa gereken not yazıyor. Almanca II gibi devam dersleri, önceki düzeyi almadıysanız listede geride.",
   ac: "schedSection"},
  {tarih: "2026-12-24", faz: 258, baslik: "Sınıfınız artık kredinizden",
   metin: "Yönetmelikte sınıf, planınızda tamamladığınız krediyle belirleniyor: 30, 60 ve 95 kredi. Gözetim sınırı ve kayıt saatiniz buna göre gösteriliyor. ÇAP ve UOLP öğrencileri 4. sınıf saatinde kaydoluyor. Birinci yarıyılda ve son sınıfta 13 kredilik alt sınır uygulanmıyor.",
   ac: "creditSection"},
  {tarih: "2026-12-24", faz: 257, baslik: "İlerleme seçmelileri de sayıyor",
   metin: "Çoğu bölümün planında seçmeli derslerin kredisi yazmıyor ve 0 sayılıyordu. Artık havuzdaki derslerin en sık kredisi ve AKTS'si alınıyor (≈ işaretli); ilerleme yüzdesi, kalan kredi ve İngilizce kredi oranı buna göre hesaplanıyor.",
   ac: "panels"},
  {tarih: "2026-12-24", faz: 256, baslik: "Geçilen her seçmeli artık bir kez sayılıyor",
   metin: "Aynı ders planda birkaç seçmeli yuvasında bulunabiliyor. Geçtiğiniz ders artık yalnız birini dolduruyor; ilerleme yüzdeniz düştüyse sebebi bu. Kalan seçmeli yuvaları aday derslerde ve yol haritasında görünüyor.",
   ac: "panels"},
  {tarih: "2026-12-24", faz: 255, baslik: "Kayıt günü ilk ekranda",
   metin: "Kayda üç gün kala Bugün, kayıt saatinizi, girilecek CRN'leri ve dolu şubeleri gösteriyor. Girdiğiniz dersi işaretleyin; dolanın yanında yedekleri var.",
   ac: "bugunSection"},
  {tarih: "2026-12-24", faz: 254, baslik: "Notlar açıklanmadan baharı planlayın",
   metin: "Bahar programı açıklandığında güz notlarınız henüz yok. Güz dersleriniz artık geçilmiş sayılıyor: aynı dersler yeniden önerilmiyor, onlara bağlı bahar dersleri de listede. Kalabileceğinizi düşündüğünüz dersi “Değiştir” ile ayırın.",
   ac: "candSection"},
  {tarih: "2026-12-24", faz: 253, baslik: "Finaller bahar programı açıklanınca kaybolmuyor",
   metin: "Bahar ders programı 4 Ocak'ta, finallerin ortasında açıklanıyor. Sınav günleriniz, yerleri, çalışma planınız ve haftalık çalışma notlarınız finaller bitene kadar yerinde duruyor. Haftalık çalışmada geçmiş dönemlerin notları da seçilebiliyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-23", faz: 252, baslik: "Arama kutusu çok daha fazla soruya cevap veriyor",
   metin: "“FF alırsam GNO'm kaç olur”, “finallerim çakışıyor mu”, “gelecek dönem ne almalıyım”, “cuma boş program”, “EEB nerede” gibi sorular da artık cevaplanıyor. Cevabı olmayan bir soruyu tek düğmeyle önerebilirsiniz.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-23", faz: 251, baslik: "Site hemen açılıyor",
   metin: "Kayıtlı planınız artık sayfa açılır açılmaz karşınızda; hesaplayıcı arkada hazırlanıyor ve hesap sürerken sayfa donmuyor.",
   ac: "bugunSection"},
  {tarih: "2026-12-22", faz: 246, baslik: "Yemekhane menüsü ve duyurular",
   metin: "Bugün ekranında sıradaki öğle ve akşam menüsü, Öğrenci İşleri'nin son duyuruları; arama kutusuna “yarın yemekte ne var” da yazabilirsiniz.",
   ac: "bugunSection"},
  {tarih: "2026-12-22", faz: 245, baslik: "Final yerleri her gün tazeleniyor",
   metin: "Final günü, saati ve yeri artık site yeniden yayınlanmadan, her sabah OBS'den alınıyor. Kaydettiğiniz programdaki bir sınavın yeri açıklanır ya da saati değişirse Bugün ekranı bunu yazar.",
   ac: "bugunSection"},
  {tarih: "2026-12-22", faz: 244, baslik: "Arama kutusu sorulara cevap veriyor",
   metin: "“Yarın ne dersim var”, “MAT 210'u alabilir miyim”, “GNO 3.00 için kaç ortalama gerekiyor” gibi sorular yazın; cevap kendi verinizden çıkar ve soru cihazınızdan ayrılmaz.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-22", faz: 243, baslik: "Bugün: her şey tek ekranda",
   metin: "Programınızı kaydettiyseniz site artık “Bugün” ile açılır: sıradaki ders ve yeri, yoklama, yapılacaklar, sınavlar, teslimler, kayıt gününüz ve mezuniyet durumunuz.",
   ac: "bugunSection"},
  {tarih: "2026-12-13", faz: 232, baslik: "Final çalışma planı, GNO kurtarma, mezuniyet ve çalışma kartları",
   metin: "Eşzamanlı lab/ders koruması, final yoğunluk analizi, GNO kurtarma planı, mezuniyet denetim listesi, önşart senaryo kipi, grup şube önerisi, aralıklı tekrar kartları (SM-2), Pomodoro ve sıfır kişisel verili ders paketi.",
   ac: "calismaSection"},
  {tarih: "2026-12-10", faz: 230, baslik: "Yazım hatasına hoşgörülü arama",
   metin: "Aday listesinde ve Ctrl+K aramasında “termodnamik” yazınca da Termodinamik bulunur; Türkçe harfsiz yazmak (isletme, ogrenme) ve “blg223” gibi boşluksuz kodlar da çalışır.",
   ac: "hizliAraDialog"},
  {tarih: "2026-12-10", faz: 229, baslik: "Telefonda günler arası kaydırma",
   metin: "Haftalık programın gün listesinde sola kaydırınca sonraki güne, sağa kaydırınca önceki güne geçilir.",
   ac: "schedSection"},
  {tarih: "2026-12-10", faz: 223, baslik: "Ayazağa ring saatleri",
   metin: "Duraktan sıradaki ring seferleri ve sıradaki dersinizden önceki son sefer (İTÜ Mobil'deki hafta içi tablosu).",
   ac: "ringDialog"},
  {tarih: "2026-12-10", faz: 222, baslik: "Dersi geçmişte kimler verdi",
   metin: "Ders penceresinde son 6 dönemde dersi veren hocalar ve bu dönemki hocanın kaç dönemde verdiği.",
   ac: "candSection"},
  {tarih: "2026-12-10", faz: 221, baslik: "Seçmeli temaları",
   metin: "Aday listesinde bir havuz seçince “Tema” süzgeci çıkar: dersler OBS’deki haftalık konularına göre yapay zekâ, enerji, yapı gibi temalara ayrılır.",
   ac: "secmeliTemalariAc"},
  {tarih: "2026-12-10", faz: 219, baslik: "Bildirimler",
   metin: "Site açıkken dersten 10 dakika önce ve programınızdaki bir şubede yer açılınca tarayıcı bildirimi.",
   ac: "bildirimDialog"},
  {tarih: "2026-12-10", faz: 218, baslik: "Ana ekran kısayolları",
   metin: "Siteyi telefonda ana ekrana ekleyince simgeye basılı tutun: Bugün, Ara ve Kayıt günü doğrudan açılır.",
   ac: "anaEkranDialog"},
  {tarih: "2026-12-10", faz: 202, baslik: "Bütün araçlar tek sayfada",
   metin: "Yaz okulu, intibak, W simülatörü, boş derslik ve 20'den fazla araç, ne zaman işe yaradıklarına göre gruplanmış. Her görünümün sonunda da o konudaki araçlar var.",
   ac: "araclarSection"},
  {tarih: "2026-12-10", faz: 208, baslik: "Yedek hatırlatıcı",
   metin: "Verileriniz yalnızca bu tarayıcıda durduğu için hiç yedek yoksa, son yedekten sonra dersleriniz değiştiyse ya da yedek 30 günden eskiyse tek satırla hatırlatır.",
   ac: ""},
  {tarih: "2026-12-10", faz: 207, baslik: "Yatay geçiş şansı",
   metin: "ÖSYS puanınızı girin; her İTÜ programı için yönergedeki değerlendirme puanınızı geçmiş yılların tabanıyla karşılaştırır.",
   ac: "yatayTahminDialog"},
  {tarih: "2026-12-10", faz: 199, baslik: "Yatay geçiş ve DGS intibakı",
   metin: "Önceki üniversitedeki derslerinizi girin; İTÜ'de neyin yerine sayılabileceğini yönergeye göre denetler.",
   ac: "intibakDialog"},
  {tarih: "2026-12-10", faz: 209, baslik: "Konuya göre ders ara",
   metin: "OBS ders formlarındaki haftalık konularda arayın: “makine öğrenmesi” yazın, o konuyu işleyen dersleri, haftalarını ve bu dönem açık olup olmadıklarını görün.",
   ac: "konuAramaDialog"},
  {tarih: "2026-12-10", faz: 197, baslik: "Yaz okulu planlayıcı",
   metin: "Yaz okulunda alacağınız dersleri kredi sınırı ve denklik kurallarına göre denetler.",
   ac: "yazPlanDialog"},
  {tarih: "2026-12-10", faz: 191, baslik: "ÇAP ve yandal: bu dönem haftanıza uyan dersler",
   metin: "Başvuru bölümünde her programın bu dönem programınıza çakışmadan sığan ders sayısı.",
   ac: "basvuruSection"},
  {tarih: "2026-12-10", faz: 213, baslik: "Derslik haritada, yol tarifiyle",
   metin: "Ders penceresinde ve sıradaki ders satırında Haritada aç bağlantısı var. Sıkışık bina ve yerleşke geçişlerinde Yol tarifi gerçek süreyi gösteriyor.",
   ac: ""},
  {tarih: "2026-12-10", faz: 189, baslik: "Boş derslik bul",
   metin: "Seçtiğiniz saatte programlı dersi olmayan derslikler, bina bina ve ne zamana kadar boş oldukları.",
   ac: "bosDerslikDialog"},
  {tarih: "2026-12-10", faz: 210, baslik: "Vize hazırlığında sınav konuları",
   metin: "Haftalık çalışmada vize kartı, vize tarihinize kadar işlenen haftaları ve OBS konularını, hangilerini çalıştığınızla birlikte listeler.",
   ac: "calismaSection"},
  {tarih: "2026-12-10", faz: 193, baslik: "Hata bildir / öneri gönder",
   metin: "Bir sorunu ya da fikri birkaç tıkla GitHub'da bildirin.",
   ac: "geriBildirimDialog"},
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
  /** @type {any} */
  const fn = window[g.ac];
  if(typeof fn === "function"){ fn(); return; }
  if(acikGorunumler().some(([x]) => x === g.ac)) gorunumAc(g.ac, true);
  else say2("Bu bölüm şu an kullanılamıyor (ör. henüz programınız yok).");
}
function yenilikleriGorulduYap(){
  if(YENILIKLER.length) localStorage_set("yenilikGoruldu", YENILIKLER[0].tarih);
  renderYenilikler();
}
/* ★ Faz 233 — yenilikler ŞERİT DEĞİL: üst çubukta noktalı düğme. Şerit
   "Program hazır"la üst üste binip programı aşağı itiyordu; "Tamam, gördüm"
   ayrı bir iş istiyordu. Düğme yalnız görülmemiş giriş varken duruyor;
   pencereyi açmak "gördüm" demek (aşağıda). Liste her zaman Araçlar'da ve
   ⌘K'da ("Yenilikler"). */
function renderYenilikler(){
  const b = $("#yenilikBtn");
  if(!b) return;
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  const yeni = yeniGirisler();
  if(heroDuruyor || !yeni.length || DATA.yeniDonem){ b.hidden = true; return; }
  b.hidden = false;
  const sayi = b.querySelector(".ynsayi");
  if(sayi) sayi.textContent = String(yeni.length);
}
document.addEventListener("click", ev => {
  if(ev.target.closest && ev.target.closest("#yenilikBtn")) yeniliklerDialog();
});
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

/* ★ FAZ 208 — YEDEK HATIRLATICI (liste 10.12.2026, madde 4).
   Sitede her şey yalnız bu tarayıcının deposunda; tarayıcı verisi silinince
   ya da Safari 7 gün girilmeyen sitenin deposunu temizleyince gidiyor. Yedek
   düğmesi Faz 54'ten beri Ayar'da ama kimse hatırlatmıyordu.
   · Kayıt: `itucap.sonYedek` (ISO zaman), `itucap.sonYedekDers` (o anki
     transkript satırı sayısı), `itucap.yedekErtele` (bu güne kadar sorma).
     Üçü de yedeğe GİRMİYOR: yüklenen yedek "yedek alındı" demek değil.
   · Hatırlat: hiç yedek yoksa; son yedekten beri ders sayısı değiştiyse
     (not girildi, transkript yüklendi); son yedek 30 günden eskiyse.
   · Yalnız sitede (yerel sürümde veri `data/` altında), kurulum kartı ve
     öbür şeritler (yenilikler, yeni dönem, notlar, kayıt denetimi) yokken:
     aynı anda tek bildirim (Faz 203). */
const YEDEK_HATIR_GUN = 30, YEDEK_ERTELE_GUN = 7;
/** Saf karar: `null` ya da `{neden: "hic"|"degisti"|"eski", gun}`.
    @param {{ders:number, sonYedek:string, sonYedekDers:(number|null), ertele:string, bugun:string}} o */
function yedekHatirlatmaDurumu(o){
  if(!o || !(o.ders > 0)) return null;
  if(o.ertele && o.bugun < o.ertele) return null;
  if(!o.sonYedek) return {neden: "hic", gun: 0};
  const gun = Math.max(0, Math.floor((Date.parse(o.bugun) - Date.parse(o.sonYedek.slice(0, 10))) / 864e5));
  if(o.sonYedekDers != null && o.sonYedekDers !== o.ders) return {neden: "degisti", gun};
  if(gun >= YEDEK_HATIR_GUN) return {neden: "eski", gun};
  return null;
}
function _yedekBugun(){
  const t = SIMDI().tarih;
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}
/** Bir tam yedek indirilince (app.js `itucap-yedek-indi` olayı) çağrılır. */
function yedekAlindiKaydet(){
  localStorage_set("sonYedek", new Date().toISOString());
  localStorage_set("sonYedekDers", String(SETUP ? SETUP.transcript.length : 0));
  localStorage_set("yedekErtele", "");
  renderYedekHatir();
}
function renderYedekHatir(){
  const el = $("#yedekHatir");
  if(!el) return;
  const Y = window.__ITUCAP_YEDEK__;
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  const baskasi = ["#yeniDonem", "#notSonrasi", "#kayitDenetim"].some(s => {
    const e = $(s); return !!(e && !e.hidden);
  });
  const sd = localStorage_get("sonYedekDers");
  const d = (siteMi() && Y && !heroDuruyor && !baskasi) ? yedekHatirlatmaDurumu({
    ders: SETUP ? SETUP.transcript.length : 0,
    sonYedek: localStorage_get("sonYedek") || "",
    sonYedekDers: sd == null || sd === "" ? null : Number(sd),
    ertele: localStorage_get("yedekErtele") || "",
    bugun: _yedekBugun(),
  }) : null;
  if(!d){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const baslik = d.neden === "hic" ? "Verilerinizin yedeği yok"
    : d.neden === "degisti" ? "Son yedekten sonra dersleriniz değişti"
    : `Son yedek ${d.gun} gün önce`;
  el.innerHTML = `<b id="yhBaslik">${esc(baslik)}</b>
    <span class="ynilk">${veriYeriNotu() || "Verileriniz yalnızca bu tarayıcıda; tarayıcı verisi silinirse kaybolur."}</span>
    <span class="ynbtn">
      <button type="button" class="ghost mini" data-yh="indir">Yedek indir</button>
      <button type="button" class="ghost mini kapat" data-yh="sonra">Sonra hatırlat</button>
    </span>`;
  el.querySelector('[data-yh="indir"]').addEventListener("click", async (ev) => {
    const b = /** @type {HTMLButtonElement} */ (ev.currentTarget);
    try{
      if(await Y.indir() == null) return;        // paylaşım kapatıldı (Faz 265)
      say2("Tam yedek indirildi. Dosyayı güvenli bir yerde saklayınız.");
    }catch(e){ hataBildir(b, e); }
  });
  el.querySelector('[data-yh="sonra"]').addEventListener("click", () => {
    const t = SIMDI().tarih;
    t.setDate(t.getDate() + YEDEK_ERTELE_GUN);
    localStorage_set("yedekErtele",
      `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`);
    renderYedekHatir();
  });
}
window.addEventListener("itucap-yedek-indi", () => yedekAlindiKaydet());

function renderSonraki(){
  const el = $("#sonraki");
  if(!el) return;
  /* Kurulum sürerken gösterme: karşılama kartıyla yarışır. Karşılama
     kapatılmışsa (kullanıcı "şimdilik böyle kalsın" dedi) rapor görünür
     durumda demektir — o zaman gösterilebilir. */
  const heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  /* Faz 140 — yeni dönem kartı varken "program hazır" demek yanlış olur. */
  if(!heroDuruyor && LIVE && !DATA.yeniDonem && derslerimNotu(el)) return;     // Faz 285
  /* Faz 293: ekle-bırak bittiyse "program hazır, sonraki adımlar" kayıt günü listesine çağırıyordu. */
  if(heroDuruyor || !LIVE || localStorage_get("sonrakiKapali") || DATA.yeniDonem || kayitKapandi()){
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
      <button type="button" class="kapat kapatx" data-kapat="1" aria-label="Kapat" title="Kapat"><span aria-hidden="true">×</span></button>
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
  api("/api/kv", {items}, {sessiz: true}).catch(() => {});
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
  YEREL_IZ[k] = String(v);
  _kvSirala(k, String(v));
}
/** Bu anahtarların depodaki değeri dışarıdan değişti: bellekteki kopyayı at,
    görünüm tercihiyse uygula. Çizmek çağırana kalıyor. */
function yerelDegisti(anahtarlar){
  const s = new Set(anahtarlar);
  if(s.has("stajKayit")) STAJ_KAYIT = null;
  if(s.has("haftalikCalisma")) CALISMA_META = null;
  if(s.has("donemPuan")) DONEM_PUAN = null;
  if(s.has("notSenaryo")) NOT_SENARYO = null;
  if(s.has("notSenaryoTekrar")) NOT_SENARYO_TEKRAR = null;
  if(s.has("planNotlari")) PLAN_NOTLARI = null;
  if(s.has("dersNotlari")) DERS_NOTLARI = null;
  if(s.has("secmeliIstek")) SECMELI_ISTEK = null;
  if(s.has("mesgulTurleri")) MESGUL_TUR_MAP = null;
  if(s.has("devam")){
    try{
      const o = JSON.parse(localStorage_get("devam") || "{}");
      DEVAM_KAYIT = o && typeof o === "object" ? o : {};
    }catch(e){}
  }
  if(s.has("izgaraYogunluk")) GRID_YOGUNLUK = localStorage_get("izgaraYogunluk") === "siki" ? "siki" : "rahat";
  if(s.has("kademeDizi")) tierDizi = localStorage_get("kademeDizi") === "donem" ? "donem" : "kademe";
  if(s.has("dersRenk")) RENK = renkAyariUygula();
  if(s.has("tema")){
    const t = localStorage_get("tema");
    if(t === "dark" || t === "light"){
      document.documentElement.setAttribute("data-theme", t);
      temaRenginiUygula();
    }
  }
  if(s.has("tasarim")) tasarimUygula(localStorage_get("tasarim"));
}
/* ★★ FAZ 266 — ÖBÜR SEKME. Devam, puan, çalışma notu gibi kayıtlar bir kez
   okunup bellekte tutuluyor ve TAMAMI geri yazılıyor: açık kalmış eski bir
   sekmede tek bir devamsızlık işaretlemek, öbür sekmede girilen bütün devam
   kaydını siliyordu (ölçüldü). Artık öbür sekme yazınca bellekteki kopya
   atılıyor ve görünen sekme yeniden çiziliyor. `YEREL_IZ` bu sekmenin bildiği
   değerler: olayı kaçıran (durdurulmuş) sekme öne gelince farkı buradan görüyor. */
const YEREL_IZ = Object.fromEntries(YEDEK_YEREL_ANAHTARLAR.map(k => [k, localStorage_get(k)]));
let YEREL_BEKLEYEN = false, _yerelCizim = 0;
function yerelIzle(anahtarlar){
  const gelen = anahtarlar.filter(k => YEREL_IZ[k] !== localStorage_get(k));
  if(!gelen.length) return;
  gelen.forEach(k => { YEREL_IZ[k] = localStorage_get(k); });
  yerelDegisti(gelen);
  YEREL_BEKLEYEN = true;
  clearTimeout(_yerelCizim);
  _yerelCizim = window.setTimeout(yerelCiz, 200);                 // birkaç kayıt art arda gelebilir
}
function yerelCiz(){
  clearTimeout(_yerelCizim);
  if(!YEREL_BEKLEYEN || !_acildi || document.visibilityState !== "visible") return;
  const e = document.activeElement;
  if(document.querySelector("dialog[open]") || (e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))){
    _yerelCizim = window.setTimeout(yerelCiz, 700);               // yazarken ekran altından çekilmesin
    return;
  }
  YEREL_BEKLEYEN = false;
  applyState({}, {koru: true});
}
window.addEventListener("storage", e => {
  const k = (e.key || "").replace(/^itucap\./, "");
  if(!e.key || YEDEK_YEREL_ANAHTARLAR.includes(k)) yerelIzle(e.key ? [k] : YEDEK_YEREL_ANAHTARLAR);
});
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible"){ yerelIzle(YEDEK_YEREL_ANAHTARLAR); yerelCiz(); }
});
function istemciKvEsle(){
  if(!LIVE || !DATA.clientKv || typeof DATA.clientKv !== "object") return;
  const sunucu = DATA.clientKv;
  const eksik = {}, gelen = [];
  _kvSessiz = true;
  try{
    for(const k of YEDEK_YEREL_ANAHTARLAR){
      const yerel = localStorage_get(k);
      if(yerel === null && typeof sunucu[k] === "string"){
        try{ localStorage.setItem("itucap." + k, sunucu[k]); }catch(e){}
        gelen.push(k);
        YEREL_IZ[k] = sunucu[k];
      }else if(yerel !== null && !(k in sunucu)){
        eksik[k] = yerel;
      }
    }
  }finally{
    _kvSessiz = false;
  }
  yerelDegisti(gelen);
  if(gelen.includes("stajKayit") && typeof renderCredits === "function") renderCredits();
  if(gelen.includes("haftalikCalisma")){
    if(typeof renderCalisma === "function") renderCalisma();
    if(typeof renderSaved === "function") renderSaved();
  }
  if(gelen.includes("dil") && typeof dilUygula === "function"){
    const yeniDil = localStorage_get("dil") === "en" ? "en" : "tr";
    if(yeniDil !== DIL){
      DIL = yeniDil;
      dilUygula();
    }
  }
  if(Object.keys(eksik).length) _kvGonder(eksik);
}

