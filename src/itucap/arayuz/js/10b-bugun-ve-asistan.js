/* ★★ FAZ 243 — BUGÜN (kullanıcı 22.12.2026: "this app should be all in one
   easy to use assistant"). Uygulama bütün yıl kayıt aracı gibi açılıyordu:
   final haftasında bile ilk ekran "Öneri 1–3"tü. Sıradaki ders, sınavlar,
   teslimler, devamsızlık ve kayıt tarihleri ayrı görünümlerdeydi. Burası
   hepsini TEK soruya göre topluyor: "şimdi ne yapmalıyım?"

   Kurallar:
   · Yalnız KAYDEDİLEN program konuşuluyor. Kaydedilmemiş bir öneriyi
     "bugünkü dersleriniz" diye göstermek yanlış olurdu.
   · Ders günü gerçek TARİHLE aranıyor (tatil ve dönem sonu atlanıyor);
     `siradaki` yalnız haftanın gününe bakıyor.
   · Yeni veri yok: her satır başka bir görünümün verisi ve oraya götürüyor.
   · Yapılacak iş yoksa liste hiç çizilmiyor; ekran boş yere dolmuyor. */
const BUGUN_YAKLASAN_GUN = 60, BUGUN_YAKLASAN_SAYI = 6, BUGUN_IS_SAYI = 4;

/** Kaydedilen programın dersleri; kayıtlı program yoksa boş. */
function bugunDersleri(){
  const d = devamDersleri();
  return d.kaynak === "kayitli" ? d.liste : [];
}
const gunEkle = (tarih, n) => { const d = new Date(tarih); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const gunFarki = (iso, bugunIso) => Math.round((tarihG(iso).getTime() - tarihG(bugunIso).getTime()) / 864e5);
const haftaGunu = d => ((d.getDay() + 6) % 7) + 1;
const tarihYazi = d => `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_TAM[haftaGunu(d) - 1]}`;

/** O tarihteki dersler (saat sırasıyla). Tatilde, sınav döneminde ve dönem
    dışında boş; takvimi bilinmeyen dönemde yalnız haftanın gününe bakılır. */
function gununDersleri(tarih, liste){
  const d = takvimDurumu(tarih);
  if(d && d.tur !== "ders") return [];
  const g = haftaGunu(tarih);
  return liste.flatMap(p => (p.sec.meetings || []).map((m, i) => ({p, m, k: `${gunKodu(tarih)}#${i}`})))
    .filter(x => x.m.day === g).sort((a, b) => a.m.start - b.m.start);
}
/** Süren ders, bugünün sıradaki dersi ya da (en çok 30 gün içinde) ilk ders
    günü. `gun` = bugünden kaç gün sonra. */
function siradakiDers(an, liste){
  for(let i = 0; i <= 30; i++){
    const t = gunEkle(an.tarih, i);
    const x = gununDersleri(t, liste).find(o => i > 0 || o.m.end > an.dk);
    if(x) return {...x, gun: i, tarih: t, suruyor: i === 0 && x.m.start <= an.dk};
  }
  return null;
}
/** Kaydedilen derslerin finalleri, tarih sırasıyla; `bugunden` verilirse geçmişler yok. */
function finallerim(liste, bugunIso, dk){
  return liste.flatMap(p => (p.sec.finals || []).map(f => ({p, f})))
    .filter(x => !bugunIso || x.f.date > bugunIso || (x.f.date === bugunIso && (x.f.end || 1440) > (dk || 0)))
    .sort((a, b) => a.f.date.localeCompare(b.f.date) || a.f.start - b.f.start);
}
/** "Bahar kaydı: 4. sınıf … (10:00–13:00), 3. sınıf (14:00–17:00)" → 3 için "14:00–17:00". */
function kayitSaati(ad, sinif){
  const m = new RegExp(`(?:^|\\D)${sinif}\\. sınıf[^(\\d]*\\(([^)]*)\\)`).exec(ad || "");
  return m ? m[1] : "";
}
/** Öğrencinin sınıfına göre kendi kayıt günü; sınıfı bilinmiyorsa null. */
function kayitGunum(bugunIso){
  const sinif = DATA.standing && DATA.standing.sinif;
  if(!sinif) return null;
  const x = KAYIT_TAKVIMI.find(([, b, ad]) => b >= bugunIso && kayitSaati(ad, Math.min(4, sinif)));
  return x ? {iso: x[0], saat: kayitSaati(x[2], Math.min(4, sinif)), sinif: Math.min(4, sinif)} : null;
}

/** Yaklaşanlar: finaller, teslimler, kayıt tarihleri, tatiller tek sırada. */
function bugunYaklasan(an, liste, gun = BUGUN_YAKLASAN_GUN){
  const bugun = gunKodu(an.tarih), sinir = gunKodu(gunEkle(an.tarih, gun));
  const out = finallerim(liste, bugun, an.dk).map(({p, f}) => ({
    tur: "final", iso: f.date, son: f.date, saat: `${hhmm(f.start)}–${hhmm(f.end)}`,
    kod: p.cand.course, ad: f.kind === "ek" ? "Ek sınav" : "Final sınavı",
    yer: f.place || "yer bölümce duyurulacak", git: "schedSection"}));
  kisiselTarihler().filter(k => !k.done && k.date >= bugun).forEach(k => out.push({
    tur: "teslim", id: k.id, iso: k.date, son: k.date, saat: k.time || "", kod: k.course || "",
    ad: k.title, yer: k.place || "", git: "takvimSection"}));
  const kayit = kayitGunum(bugun);
  KAYIT_TAKVIMI.filter(([, b]) => b >= bugun).forEach(([a, b, ad]) => {
    if(/\d\. sınıf/.test(ad)){
      /* Sınıfı bilinen öğrenciye yalnız kendi kayıt saati yazılıyor. */
      if(kayit && a !== kayit.iso) return;
      if(kayit){
        out.push({tur: "kayit", iso: a, son: b, saat: kayit.saat, kod: "", ad: "Ders kaydınız",
                  yer: `${kayit.sinif}. sınıf`, git: ""});
        return;
      }
    }
    out.push({tur: "kayit", iso: a, son: b, saat: "", kod: "", ad, yer: "", git: ""});
  });
  const tk = AKADEMIK_TAKVIM[DATA.term];
  if(tk) (tk.tatil || []).filter(([, b]) => b >= bugun).forEach(([a, b, ad]) => out.push({
    tur: "tatil", iso: a, son: b, saat: "", kod: "", ad: ad[0].toLocaleUpperCase("tr") + ad.slice(1), yer: "ders yok", git: ""}));
  return out.filter(x => x.iso <= sinir)
    .sort((a, b) => a.iso.localeCompare(b.iso) || a.saat.localeCompare(b.saat));
}

/** Bugün yapılması gerekenler, önem sırasıyla. Her biri tek eylem. */
function bugunIsleri(an, liste){
  const bugun = gunKodu(an.tarih), out = [];
  const git = id => () => gorunumAc(id, true);
  const evre = takvimDurumu(an.tarih);
  /* Dersler bitince devamsızlık uyarısı yapılacak iş değil. */
  const hesap = evre && !["ders", "tatil"].includes(evre.tur) ? []
    : liste.map(p => devamHesap(p)).filter(h => h.g + h.y > 0);
  hesap.filter(h => h.durum !== "iyi").sort((a, b) => a.kalan - b.kalan).slice(0, 2).forEach(h => out.push({
    acil: true, kod: h.ders,
    metin: h.kalan < 0 ? "devamsızlık sınırı aşıldı" : h.kalan === 0 ? "devamsızlık hakkı kalmadı" : `son ${h.kalan} devamsızlık hakkı`,
    dugme: "Devam takibi", ac: git("devamSection")}));
  if(evre && evre.tur === "ders" && hesap.length){
    const hafta = gunKodu(gunEkle(an.tarih, -7));
    const bos = liste.reduce((a, p) => {
      const k = devamDersKaydi(p.cand.course, false).d;
      return a + (devamOturumlari(p.sec) || []).filter(o => o.iso >= hafta && o.iso < bugun && !k[o.k]).length;
    }, 0);
    if(bos) out.push({metin: `Son 7 günde ${bos} dersin yoklaması işaretlenmedi`, dugme: "İşaretle", ac: git("devamSection")});
  }
  const sinav = finallerim(liste, bugun, an.dk)[0];
  if(sinav && gunFarki(sinav.f.date, bugun) <= 21)
    out.push({metin: "Finaller yaklaşıyor: günlük çalışma planı çıkarın", dugme: "Plan oluştur", ac: () => finalCalismaDialog()});
  const kayit = KAYIT_TAKVIMI.find(([a, b, ad]) => /kaydı/.test(ad) && b >= bugun);
  if(kayit && gunFarki(kayit[0], bugun) <= 21){
    /* Katalog yeni döneme geçtiyse CRN listesi; geçmediyse yol haritasındaki plan. */
    const yeni = evre && evre.tur === "once";
    out.push({metin: "Kayıt yaklaşıyor: gelecek dönemin derslerini belirleyin",
              dugme: yeni ? "Kayıt günü listesi" : "Yol haritası", ac: yeni ? () => crnDialog() : git("roadmapSection")});
  }
  const kart = Object.values(calismaKartlarOku()).reduce((a, l) => a + (Array.isArray(l) ? kartVadesiGelen(l, bugun).length : 0), 0);
  if(kart && gorunumVar("calismaSection"))
    out.push({metin: `${kart} çalışma kartı tekrar bekliyor`, dugme: "Çalış", ac: git("calismaSection")});
  return out.slice(0, BUGUN_IS_SAYI);
}

/** Tarihin altında tek satır: dönemin neresindeyiz. */
function bugunEvreYazi(an){
  const d = takvimDurumu(an.tarih);
  if(!d) return DATA.termLabel || "";
  if(d.tur !== "ders") return d.metin;
  const h = Object.entries(calismaHaftaAraliklari(DATA.term)).find(([, x]) => x.buHafta);
  return `${h ? `${h[0]}. ders haftası · ` : ""}dersler ${gunYazi(AKADEMIK_TAKVIM[DATA.term].son)} günü bitiyor`;
}
const sureYazi = dk => dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa${dk % 60 ? ` ${dk % 60} dk` : ""}`;
const kacGun = (iso, bugunIso) => { const n = gunFarki(iso, bugunIso);
  return n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`; };
/* ⚠️ Sözlükten geçmiyor: "Ara" tek başına arama düğmesinin adı ("Search"). */
const ayKisa = i => { const k = AYLAR[i].slice(0, 3); return DIL === "en" ? (CEVIRI.aylar[k] || k) : k; };
const yerParcasi = (sec, m) => sec.online ? "çevrimiçi" : yerYazi(m);

/** Ekranın ilk satırı: şimdi / sıradaki ne. */
function bugunBasHTML(an, liste){
  const bugun = gunKodu(an.tarih);
  const kutu = (ust, ana, alt) => `<div class="bgsimdi"><span class="bgust">${ust}</span>
    <strong class="bgana">${ana}</strong>${alt ? `<span class="bgalt">${alt}</span>` : ""}</div>`;
  const kod = k => `<span class="mono">${esc(k)}</span>`;
  const evre = takvimDurumu(an.tarih);
  const s = siradakiDers(an, liste);
  const sinav = finallerim(liste, bugun, an.dk)[0];
  const sinavda = evre && (evre.tur === "final" || evre.tur === "bitti");
  if(s && !sinavda){
    const yer = `<span class="yer">${esc(yerParcasi(s.p.sec, s.m))}</span>${s.p.sec.online ? "" : haritaLinkHTML(s.m)}`;
    if(s.suruyor) return kutu("Şu an derstesiniz", kod(s.p.cand.course),
      `<span>bitiş ${hhmm(s.m.end)}</span> · ${yer}`);
    if(s.gun === 0) return kutu(`<span>${esc(sureYazi(s.m.start - an.dk))} sonra</span>`,
      `<span class="mono">${hhmm(s.m.start)}</span> ${kod(s.p.cand.course)}`, yer);
    const vardi = gununDersleri(an.tarih, liste).length;
    return kutu(vardi ? "Bugünkü dersleriniz bitti" : evre && evre.tur === "tatil" ? `<span>${esc(evre.metin)}</span>` : "Bugün dersiniz yok",
      `<span class="bggun">${esc(s.gun === 1 ? "Yarın" : s.gun < 7 ? GUN_TAM[haftaGunu(s.tarih) - 1] : gunYazi(gunKodu(s.tarih)))}</span> <span class="mono">${hhmm(s.m.start)}</span> ${kod(s.p.cand.course)}`, yer);
  }
  if(sinav){
    const g = tarihG(sinav.f.date);
    return kutu(`<span>${esc(kacGun(sinav.f.date, bugun))}</span>`,
      `${kod(sinav.p.cand.course)} <span>finali</span>`,
      `<span>${esc(tarihYazi(g))}</span> · <span class="mono">${hhmm(sinav.f.start)}–${hhmm(sinav.f.end)}</span> · <span class="yer">${esc(sinav.f.place || "yer bölümce duyurulacak")}</span>`);
  }
  const kayit = kayitGunum(bugun);
  if(kayit) return kutu(evre ? `<span>${esc(evre.metin || "")}</span>` : "", "Ders kaydınız",
    `<span>${esc(tarihYazi(tarihG(kayit.iso)))}</span> · <span class="mono">${esc(kayit.saat)}</span>`);
  return evre && evre.metin ? kutu("", `<span>${esc(evre.metin)}</span>`, "") : "";
}

/** Bugünün (bitti ya da yoksa sıradaki ders gününün) dersleri. */
function bugunListeHTML(an, liste){
  const s = siradakiDers(an, liste);
  const bugunku = gununDersleri(an.tarih, liste);
  const bugunGoster = bugunku.length && (!s || s.gun === 0 || an.dk < 20 * 60);
  const tarih = bugunGoster ? an.tarih : s ? s.tarih : null;
  if(!tarih) return "";
  const satirlar = bugunGoster ? bugunku : gununDersleri(tarih, liste);
  const baslik = bugunGoster ? "Bugünün dersleri" : s.gun === 1 ? "Yarının dersleri" : `${GUN_TAM[haftaGunu(tarih) - 1]} dersleri`;
  return `<section class="bgbolum" aria-labelledby="bgDersBaslik"><h3 id="bgDersBaslik">${esc(baslik)}</h3>
    <ul class="bgliste">${satirlar.map(({p, m, k}) => {
      const gecti = bugunGoster && m.end <= an.dk, basladi = bugunGoster && m.start <= an.dk;
      const isaret = devamDersKaydi(p.cand.course, false).d[k] || "";
      const dugme = (v, ad) => `<button type="button" class="ghost mini" data-bg-devam="${v}" data-ders="${esc(p.cand.course)}"
        data-ot="${esc(k)}" aria-pressed="${isaret === v}">${ad}</button>`;
      return `<li class="bgders${gecti ? " gecti" : ""}" data-role="${esc(p.cand.role)}" style="${tonStil(p.cand.course, p.cand.role)}">
        <span class="bgsaat mono">${hhmm(m.start)}<small>${hhmm(m.end)}</small></span>
        <button type="button" class="bgderskod" data-bg-ders="${esc(p.cand.course)}"><b class="mono">${esc(p.cand.course)}</b>
          <span class="bgad">${esc(p.cand.name || "")}</span></button>
        <span class="bgyer">${esc(yerParcasi(p.sec, m))}</span>${basladi ? `<span class="bgdevam" role="group"
          aria-label="${esc(p.cand.course)} yoklaması">${dugme("g", "Geldim")}${dugme("y", "Gelmedim")}</span>` : ""}</li>`;
    }).join("")}</ul></section>`;
}
function bugunIsHTML(isler){
  if(!isler.length) return "";
  return `<section class="bgbolum" aria-labelledby="bgIsBaslik"><h3 id="bgIsBaslik">Yapılacaklar</h3>
    <ul class="bgisler">${isler.map((x, i) => `<li${x.acil ? ' class="acil"' : ""}><span>${
      x.kod ? `<b class="mono">${esc(x.kod)}</b> ` : ""}<span>${esc(x.metin)}</span></span>
      <button type="button" class="ghost mini" data-bg-is="${i}">${esc(x.dugme)}</button></li>`).join("")}</ul></section>`;
}
function bugunYaklasanHTML(an, liste){
  const bugun = gunKodu(an.tarih), hepsi = bugunYaklasan(an, liste);
  if(!hepsi.length) return "";
  return `<section class="bgbolum" aria-labelledby="bgYakBaslik"><h3 id="bgYakBaslik">Yaklaşanlar</h3>
    <ol class="bgyak">${hepsi.slice(0, BUGUN_YAKLASAN_SAYI).map(x => {
      const g = tarihG(x.iso), surer = x.iso < bugun;
      return `<li data-tur="${x.tur}"><span class="bgtarih"><b class="mono">${g.getDate()}</b><span data-cevirme>${esc(ayKisa(g.getMonth()))}</span></span>
        <span class="bgne"><span>${x.kod ? `<b class="mono">${esc(x.kod)}</b> ` : ""}<span>${esc(x.ad)}</span></span>
          <span class="bgayr">${[surer ? `<span>${esc(gunYazi(x.son))} gününe kadar</span>` : `<span>${esc(kacGun(x.iso, bugun))}</span>`,
            x.saat ? `<span class="mono">${esc(x.saat)}</span>` : "", x.yer ? `<span>${esc(x.yer)}</span>` : ""].filter(Boolean).join(" · ")}</span></span>${
        x.tur === "teslim" ? `<label class="bgtamam"><input type="checkbox" data-bg-tamam="${esc(x.id)}"><span>bitti</span></label>` : ""}</li>`;
    }).join("")}</ol>
    <button type="button" class="ghost mini" data-bg-git="takvimSection">Takvimi aç</button></section>`;
}
/** Üç sayı: GNO, anadal ilerlemesi, tahmini mezuniyet. Bilinmeyen yazılmıyor. */
function bugunDurumHTML(){
  const kutular = [];
  const g = DATA.gpa;
  if(g && g.value != null && !(DATA.load && DATA.load.noGrades))
    kutular.push(["creditSection", "GNO", `<span class="mono">${Number(g.value).toFixed(2)}</span>`]);
  (DATA.panels || []).slice(0, 2).forEach(p => { if(p.percent != null)
    kutular.push(["panels", p.role === "ANADAL" ? "Anadal" : (DATA.secondLabel || "İkinci program"), `<span class="mono">%${Math.round(p.percent)}</span>`]); });
  const m = ((DATA.roadmap && DATA.roadmap.programs) || []).find(p => p.role === "ANADAL");
  if(m && m.finish) kutular.push(["roadmapSection", "Tahmini mezuniyet", `<span>${esc(m.finish.label)}</span>`]);
  const acik = kutular.filter(([id]) => gorunumVar(id));
  if(!acik.length) return "";
  return `<section class="bgbolum" aria-labelledby="bgDurumBaslik"><h3 id="bgDurumBaslik">Durumunuz</h3>
    <div class="bgdurum">${acik.map(([id, ad, v]) => `<button type="button" data-bg-git="${id}"><span>${esc(ad)}</span><b>${v}</b></button>`).join("")}</div></section>`;
}

let BUGUN_ISLER = [];
function renderBugun(){
  const kok = $("#bugunBody");
  if(!kok) return;
  const an = SIMDI(), liste = bugunDersleri();
  $("#bugunTarih").textContent = tarihYazi(an.tarih);
  $("#bugunEvre").textContent = bugunEvreYazi(an);
  BUGUN_ISLER = bugunIsleri(an, liste);
  /* Kayıtlı program yoksa ders uydurulmuyor; ne işe yaradığı ve tek adım. */
  const bas = liste.length ? bugunBasHTML(an, liste)
    : `<div class="bgsimdi bos"><strong class="bgana">Programınızı kaydedin</strong>
        <span class="bgalt">Kaydettiğiniz programın dersleri, sınavları ve devamsızlıkları her gün burada görünür.</span>
        <button type="button" class="primary" data-bg-git="schedSection">Haftalık programa git</button></div>`;
  const sol = bugunListeHTML(an, liste) + bugunIsHTML(BUGUN_ISLER);
  const sag = bugunYaklasanHTML(an, liste) + bugunDurumHTML();
  kok.innerHTML = bas + `<div class="bgduzen">${sol ? `<div>${sol}</div>` : ""}${sag ? `<div>${sag}</div>` : ""}</div>`;
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  const b = t && t.closest && t.closest("#bugunSection button");
  if(!b) return;
  if(b.dataset.bgGit) gorunumAc(b.dataset.bgGit, true);
  else if(b.dataset.bgDers) courseDialog(b.dataset.bgDers);
  else if(b.dataset.bgIs){ const x = BUGUN_ISLER[+b.dataset.bgIs]; if(x) x.ac(); }
  else if(b.dataset.bgDevam){
    const k = devamDersKaydi(b.dataset.ders, true), o = b.dataset.ot, v = b.dataset.bgDevam;
    if(k.d[o] === v) delete k.d[o]; else k.d[o] = v;
    devamKaydet(); renderDevam(); renderDevamRiskSerit(); renderBugun();
    const yeni = document.querySelector(`#bugunSection [data-bg-devam="${v}"][data-ot="${o}"][data-ders="${b.dataset.ders}"]`);
    if(yeni) /** @type {HTMLElement} */ (yeni).focus();
    say2("Devam kaydı güncellendi");
  }
});
document.addEventListener("change", ev => {
  const t = /** @type {any} */ (ev.target);
  const id = t && t.dataset && t.dataset.bgTamam;
  if(!id) return;
  kisiselTarihKaydet(kisiselTarihler().map(x => String(x.id) === id ? Object.assign({}, x, {done: true}) : x));
  renderTakvim(); renderYaklasanTarihler(); raySayilari(); renderBugun();
  say2("Tamamlandı olarak işaretlendi");
});
/* Sayfa açık kaldıkça ilk satır eskimesin: dakikada bir ve sekmeye dönünce. */
function bugunTazele(){
  if(GORUNUM === "bugunSection" && !document.hidden
     && !(document.activeElement && document.activeElement.closest("#bugunBody"))) renderBugun();
}
setInterval(bugunTazele, 60000);
document.addEventListener("visibilitychange", bugunTazele);

/** Açılış görünümü: kayıtlı programı olan öğrenci Bugün'le, kayıt haftasında
    ve kayıtlı programı yokken herkes haftalık programla karşılaşıyor. */
function acilisGorunumu(){
  return bugunDersleri().length && !kayitHaftasiMi(SIMDI().tarih) ? "bugunSection" : "schedSection";
}

