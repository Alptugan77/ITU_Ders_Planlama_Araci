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
  /* Faz 303: yeni dönemin programı dersler sürerken ilan edilirse önceki
     dönemin dersleri kendi takvimine bakıyor. */
  const surer = t => { const d = takvimDurumu(tarih, t); return !d || d.tur === "ders"; };
  const aktif = surer(), onceki = liste.some(p => p.onceki) && surer(DATA.oncekiKayit.term);
  const g = haftaGunu(tarih);
  return liste.filter(p => p.onceki ? onceki : aktif).flatMap(p => (p.sec.meetings || []).map((m, i) => ({p, m, k: `${gunKodu(tarih)}#${i}`})))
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
/** ★ Faz 258 — kayıt saatinin sınıfı: {no, neden, kosullu}; bilinmiyorsa null.
    ÇAP ve UOLP öğrencisi 4. sınıf saatinde (ÖİDB duyurusu); ötekilerin sınıfı
    planda tamamlanan krediden. Dönem sürerken bu dönemin dersleri de
    sayılıyor: kayıt günü geldiğinde notları girilmiş olacak. */
function kayitSinifi(an = SIMDI()){
  const s = DATA.sinif;
  if(!s || (!s.no && !s.kayitNeden)) return null;
  if(s.kayitNeden) return {no: 4, neden: s.kayitNeden, kosullu: false};
  if(s.kredi === null || s.no === 4) return {no: s.no, neden: "", kosullu: false};
  const gecti = new Set(((DATA.setup && DATA.setup.transcript) || []).filter(x => x.status === "PASSED").map(x => x.course));
  /* Aktif dönem başladıysa sıradaki kayıt bir sonraki dönemin; başlamadıysa
     bu dönemin, arada notu bekleyen eski dönem dersleri var (Faz 254). */
  const suren = (takvimDurumu(an.tarih) || {}).tur !== "once";
  const ek = suren ? bugunDersleri().filter(p => !gecti.has(p.cand.course)).reduce((a, p) => a + (p.cand.credits || 0), 0)
    : ((DATA.varsayim && DATA.varsayim.courses) || []).filter(x => x.gecer).reduce((a, x) => a + (x.credits || 0), 0);
  const no = 1 + s.esik.filter(e => s.kredi + ek + 1e-9 >= e).length;
  return {no, neden: "", kosullu: no !== s.no};
}
/** "4. sınıf", "ÇAP: 4. sınıf saati" ya da "3. sınıf, bu dönemi geçerseniz". */
const kayitSinifYazi = k => k.neden ? `${k.neden === "cap" ? "ÇAP" : "UOLP"}: 4. sınıf saati`
  : k.kosullu ? `${k.no}. sınıf, bu dönemi geçerseniz` : `${k.no}. sınıf`;
/** Öğrencinin kendi kayıt günü; sınıfı bilinmiyorsa null. */
function kayitGunum(bugunIso, an = SIMDI()){
  const k = kayitSinifi(an);
  if(!k) return null;
  /* Bugünkü saati geçtiyse o gün artık "yaklaşan" değil (Faz 311). */
  const bitti = saat => an.dk >= [...saat.matchAll(/(\d{1,2}):(\d{2})/g)].map(m => +m[1] * 60 + +m[2]).slice(1).concat(1440)[0];
  const x = KAYIT_TAKVIMI.find(([, b, ad]) => { const s = kayitSaati(ad, k.no); return s && (b > bugunIso || (b === bugunIso && !bitti(s))); });
  return x ? {iso: x[0], saat: kayitSaati(x[2], k.no), sinif: k.no, yazi: kayitSinifYazi(k), k} : null;
}

/** Yaklaşanlar: finaller, teslimler, kayıt tarihleri, tatiller tek sırada. */
function bugunYaklasan(an, liste, gun = BUGUN_YAKLASAN_GUN){
  const bugun = gunKodu(an.tarih), sinir = gunKodu(gunEkle(an.tarih, gun));
  const out = finallerim(liste, bugun, an.dk).map(({p, f}) => ({
    tur: "final", iso: f.date, son: f.date, saat: `${hhmm(f.start)}–${hhmm(f.end)}`,
    kod: p.cand.course, ad: f.kind === "ek" ? "Ek sınav" : "Final sınavı",
    yer: sinavYeriYazi(f.place) || "yer bölümce duyurulacak", git: "schedSection"}));
  kisiselTarihler().filter(k => !k.done && k.date >= bugun).forEach(k => out.push({
    tur: "teslim", id: k.id, iso: k.date, son: k.date, saat: k.time || "", kod: k.course || "",
    ad: k.title, yer: k.place || "", git: "takvimSection"}));
  const kayit = kayitGunum(bugun, an), sinifli = !!kayitSinifi(an);
  KAYIT_TAKVIMI.filter(([, b]) => b >= bugun).forEach(([a, b, ad]) => {
    if(/\d\. sınıf/.test(ad)){
      /* Sınıfı bilinen öğrenciye yalnız kendi kayıt saati yazılıyor. */
      if(sinifli && !(kayit && a === kayit.iso)) return;
      if(kayit){
        out.push({tur: "kayit", iso: a, son: b, saat: kayit.saat, kod: "", ad: "Ders kaydınız",
                  yer: kayit.yazi, git: ""});
        return;
      }
    }
    out.push({tur: "kayit", iso: a, son: b, saat: "", kod: "", ad, yer: "", git: ""});
  });
  /* ★ Faz 286 — finale giremeyecekler listesi yalnız dersi olana. */
  DIGER_TAKVIM.filter(([, b, , tur]) => b >= bugun && (tur === "ucret" || tur === "yaz" || ((tur === "liste" || tur === "not") && liste.length)))
    .forEach(([a, b, ad]) => out.push({tur: "kayit", iso: a, son: b, saat: "", kod: "", ad, yer: "", git: ""}));
  TATILLER.filter(([, b]) => b >= bugun).forEach(([a, b, ad]) => out.push({
    tur: "tatil", iso: a, son: b, saat: "", kod: "", ad: ad[0].toLocaleUpperCase("tr") + ad.slice(1), yer: "ders yok", git: ""}));
  return out.filter(x => x.iso <= sinir)
    .sort((a, b) => a.iso.localeCompare(b.iso) || a.saat.localeCompare(b.saat));
}

/** Bugün yapılması gerekenler, önem sırasıyla. Her biri tek eylem. */
function bugunIsleri(an, liste){
  const bugun = gunKodu(an.tarih), out = [];
  const git = id => () => gorunumAc(id, true);
  const evre = donemEvresi(an.tarih), kayitli = liste.filter(p => !p.onceki);      // Faz 253
  if(evre && evre.tur !== "once" && sonucSorusu(an, kayitli).length)                 // Faz 311
    out.push({acil: true, metin: "Hangi dersleri aldığınızı işaretleyin", dugme: "İşaretle", ac: () => kayitSonucuDialog()});
  finalDegisen(liste, bugun).slice(0, 3).forEach(x => out.push({       // Faz 245
    acil: true, kod: x.kod, metin: x.metin, dugme: "Gördüm", ac: () => { finalGoruldu(x.kod); renderBugun(); }}));
  /* Dersler bitince devamsızlık uyarısı yapılacak iş değil. */
  const hesap = evre && !["ders", "tatil"].includes(evre.tur) ? []
    : kayitli.map(p => devamHesap(p)).filter(h => h.g + h.y > 0);
  hesap.filter(h => h.durum !== "iyi").sort((a, b) => a.kalan - b.kalan).slice(0, 2).forEach(h => out.push({
    acil: true, kod: h.ders,
    metin: h.kalan < 0 ? "devamsızlık sınırı aşıldı" : h.kalan === 0 ? "devamsızlık hakkı kalmadı" : `son ${h.kalan} devamsızlık hakkı`,
    dugme: "Devam takibi", ac: git("devamSection")}));
  if(evre && evre.tur === "ders" && hesap.length){
    const hafta = gunKodu(gunEkle(an.tarih, -7));
    const bos = kayitli.reduce((a, p) => {
      const k = devamDersKaydi(p.cand.course, false).d;
      return a + (devamOturumlari(p.sec) || []).filter(o => o.iso >= hafta && o.iso < bugun && !k[o.k]).length;
    }, 0);
    if(bos) out.push({metin: `Son 7 günde ${bos} dersin yoklaması işaretlenmedi`, dugme: "İşaretle", ac: git("devamSection")});
  }
  const sinav = finallerim(liste, bugun, an.dk)[0];
  if(sinav && gunFarki(sinav.f.date, bugun) <= 21)
    out.push({metin: evre && evre.tur === "final" ? "Kalan finaller için günlük çalışma planı çıkarın" : "Finaller yaklaşıyor: günlük çalışma planı çıkarın", dugme: "Plan oluştur", ac: () => finalCalismaDialog()});
  const kayit = KAYIT_TAKVIMI.find(([a, b, ad]) => /kaydı/.test(ad) && b >= bugun);
  out.push(...ekleBirakIsi(an), ...donemIsleri(an));                               // Faz 255
  if(kayit && gunFarki(kayit[0], bugun) <= 21){
    /* Katalog yeni döneme geçtiyse program; geçmediyse yol haritasındaki plan.
       Program kaydedilmişse belirlenecek bir şey yok (Faz 255). */
    const yeni = (takvimDurumu(an.tarih) || {}).tur === "once";
    if(!(yeni && kayitli.length) && !kayitGundemi(an, kayitli) && !araKaydi(an, kayitli))   // Faz 302: ilk satırda yazıyor
      out.push({metin: "Kayıt yaklaşıyor: gelecek dönemin derslerini belirleyin",
                dugme: yeni ? "Programı kur" : "Yol haritası", ac: git(yeni ? "schedSection" : "roadmapSection")});
  }
  const kart = Object.values(calismaKartlarOku()).reduce((a, l) => a + (Array.isArray(l) ? kartVadesiGelen(l, bugun).length : 0), 0);
  if(kart && gorunumVar("calismaSection"))
    out.push({metin: `${kart} çalışma kartı tekrar bekliyor`, dugme: "Çalış", ac: git("calismaSection")});
  return out.slice(0, BUGUN_IS_SAYI);
}

/** Tarihin altında tek satır: dönemin neresindeyiz. */
function bugunEvreYazi(an){
  const ara = donemArasi(an), t = ara && ara.term || surenDonem(an.tarih), d = takvimDurumu(an.tarih, t);      // Faz 302
  if(!d) return DATA.termLabel || "";
  if(d.tur !== "ders") return d.metin;
  const h = Object.entries(calismaHaftaAraliklari(t)).find(([, x]) => x.buHafta);
  return `${h ? `${h[0]}. ders haftası · ` : ""}dersler ${gunYazi(AKADEMIK_TAKVIM[t].son)} günü bitiyor`;
}
const sureYazi = dk => dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa${dk % 60 ? ` ${dk % 60} dk` : ""}`;
const kacGun = (iso, bugunIso) => { const n = gunFarki(iso, bugunIso);
  return n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`; };
/* ⚠️ Sözlükten geçmiyor: "Ara" tek başına arama düğmesinin adı ("Search"). */
const ayKisa = i => { const k = AYLAR[i].slice(0, 3); return DIL === "en" ? (CEVIRI.aylar[k] || k) : k; };
const yerParcasi = (sec, m) => sec.online ? "çevrimiçi" : yerYazi(m);

/** ★ Faz 270 — süren dersin neresindeyiz: başlangıç, bitiş, kalan süre. */
function dersCubuguHTML(m, dk){
  const oran = Math.round((dk - m.start) / (m.end - m.start) * 100);
  return `<span class="bgcubuk" style="--oran:${oran}%"><span class="mono">${hhmm(m.start)}</span><i aria-hidden="true"><b></b></i
    ><span class="mono">${hhmm(m.end)}</span><span class="bgkalan">${esc(sureYazi(m.end - dk))} kaldı</span></span>`;
}

/** Ekranın ilk satırı: şimdi / sıradaki ne. */
function bugunBasHTML(an, liste){
  const bugun = gunKodu(an.tarih);
  const kutu = (ust, ana, alt, cubuk = "") => `<div class="bgsimdi${cubuk ? " suruyor" : ""}"><span class="bgust">${ust}</span>
    <strong class="bgana">${ana}</strong>${alt ? `<span class="bgalt">${alt}</span>` : ""}${cubuk}</div>`;
  const kod = k => `<span class="mono">${esc(k)}</span>`;
  const evre = donemEvresi(an.tarih);
  const s = siradakiDers(an, liste);
  const sinav = finallerim(liste, bugun, an.dk)[0];
  const sinavda = evre && (evre.tur === "final" || evre.tur === "bitti");
  if(s && !sinavda){
    const yer = `<span class="yer">${esc(yerParcasi(s.p.sec, s.m))}</span>${s.p.sec.online ? "" : haritaLinkHTML(s.m)}`;
    if(s.suruyor) return kutu("Şu an derstesiniz", kod(s.p.cand.course),
      `<span>bitiş ${hhmm(s.m.end)}</span> · ${yer}`, dersCubuguHTML(s.m, an.dk));
    if(s.gun === 0) return kutu(`<span>${esc(sureYazi(s.m.start - an.dk))} sonra</span>`,
      `<span class="mono">${hhmm(s.m.start)}</span> ${kod(s.p.cand.course)}`, yer);
    const vardi = gununDersleri(an.tarih, liste).length;
    return kutu(evre && evre.tur === "once" ? "Yeni dönemin ilk dersi" : vardi ? "Bugünkü dersleriniz bitti" : evre && evre.tur === "tatil" ? `<span>${esc(evre.metin)}</span>` : "Bugün dersiniz yok",
      `<span class="bggun">${esc(s.gun === 1 ? "Yarın" : s.gun < 7 ? GUN_TAM[haftaGunu(s.tarih) - 1] : gunYazi(gunKodu(s.tarih)))}</span> <span class="mono">${hhmm(s.m.start)}</span> ${kod(s.p.cand.course)}`, yer);
  }
  if(sinav){
    const g = tarihG(sinav.f.date);
    return kutu(`<span>${esc(basHarf(kacGun(sinav.f.date, bugun)))}</span>`,
      `${kod(sinav.p.cand.course)} <span>finali</span>`,
      `<span>${esc(tarihYazi(g))}</span> · <span class="mono">${hhmm(sinav.f.start)}–${hhmm(sinav.f.end)}</span> · <span class="yer">${esc(sinavYeriYazi(sinav.f.place) || "yer bölümce duyurulacak")}</span>`);
  }
  const kayit = kayitGunum(bugun, an);
  if(kayit) return kutu(evre ? `<span>${esc(evre.metin || "")}</span>` : "", "Ders kaydınız",
    `<span>${esc(tarihYazi(tarihG(kayit.iso)))}</span> · <span class="mono">${esc(kayit.saat)}</span>`);
  return evre && evre.metin ? kutu("", `<span>${esc(evre.metin)}</span>`, "") : "";
}

/** Faz 244 — sor alanı. Örnekler bu ekranda YAZMAYAN şeyleri soruyor;
    cevabı zaten görünen bir soruyu önermek yer kaplardı. */
function bugunSorHTML(an, liste){
  const o = [], b = gunKodu(an.tarih);
  const d = liste.find(p => p.cand.role !== "SERBEST");
  /* Faz 289 — mevsimine göre: finaller yakınsa finaller, ders hâlâ bırakılabiliyorsa bırakma. Biri de iş. */
  if(d) o.push(sinavYakin(an, liste, 7) ? SINAV_ORNEKLERI[1] : sinavYakin(an, liste, 21) ? SORU_ORNEKLERI[1]
    : birakmaPencereleri(an).some(([, son]) => son >= b) ? [`${d.cand.course} bırakılırsa ne olur?`, `What if I drop ${d.cand.course}?`] : SORU_ORNEKLERI[0], ...isOnerileri(an, liste).slice(0, 1));
  const g = gnoHedefSorusu();
  if(donemArasi(an)) o.splice(0, o.length, bekleyenNot(an) ? ["Notlarım açıklandı", "My grades are out"] : SORU_ORNEKLERI[2],
    ["Gelecek dönem ne almalıyım?", "What should I take next term?"], SORU_ORNEKLERI[6]);
  if(kayitSonrasi(an) && donemArasi(an)) o[0] = ["Ekle-bırak ne zaman?", "When is add/drop?"];              // Faz 311
  if(d && kayitPenceresi(an)) o.splice(0, o.length, ...KAYIT_ORNEKLERI);                                     // Faz 314
  if(g) o.push(g);
  if(!d && !donemArasi(an)) o.unshift(SORU_ORNEKLERI[2], SORU_ORNEKLERI[6]);
  return `<div class="bgsor" data-cevirme><button type="button" class="bgsoralan" data-bg-sor="">${esc(iki("Bir şey sorun ya da arayın", "Ask or search for anything"))}</button>
    <div class="bgcipler">${soruCipleri(o.slice(0, 3), "data-bg-sor")}</div></div>`;
}
/** `gun` gün içinde final var mı. */
const sinavYakin = (an, liste, gun) => finallerim(sinavListesi(liste, an.tarih), gunKodu(an.tarih), an.dk).some(({f}) => gunFarki(f.date, gunKodu(an.tarih)) <= gun);
const soruCipleri = (l, nitelik) => l.map(o => { const s = iki(o[0], o[1]);
  return `<button type="button" class="sorucip" ${nitelik}="${esc(s)}">${esc(s)}</button>`; }).join("");

/** Bugünün (bitti ya da yoksa sıradaki ders gününün) dersleri. */
function bugunListeHTML(an, liste){
  const s = siradakiDers(an, liste);
  const bugunku = gununDersleri(an.tarih, liste);
  const bugunGoster = bugunku.length && (!s || s.gun === 0 || an.dk < 20 * 60);
  const tarih = bugunGoster ? an.tarih : s ? s.tarih : null;
  if(!tarih) return "";
  /* Faz 303 — finaller sürerken bir ay sonraki ders listesi yer kaplamasın;
     bir haftadan uzaktaki gün de yalnız "Pazartesi" diye yazılmasın. */
  const uzak = !bugunGoster && s.gun > 6;
  if(uzak && (donemEvresi(an.tarih) || {}).tur === "final") return "";
  const satirlar = bugunGoster ? bugunku : gununDersleri(tarih, liste);
  const baslik = bugunGoster ? "Bugünün dersleri" : s.gun === 1 ? "Yarının dersleri" : `${uzak ? tarihYazi(tarih) : GUN_TAM[haftaGunu(tarih) - 1]} dersleri`;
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
        <span class="bgyer">${esc(yerParcasi(p.sec, m))}</span>${basladi && !p.onceki ? `<span class="bgdevam" role="group"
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
      const surer = x.iso < bugun, g = tarihG(surer ? x.son : x.iso);      // süren pencerede önemli olan son gün
      return `<li data-tur="${x.tur}"><span class="bgtarih"><b class="mono">${g.getDate()}</b><span data-cevirme>${esc(ayKisa(g.getMonth()))}</span></span>
        <span class="bgne"><span>${x.kod ? `<b class="mono">${esc(x.kod)}</b> ` : ""}<span>${esc(x.ad)}</span></span>
          <span class="bgayr">${[surer ? `<span>${x.son === bugun ? "bugün son gün" : `${esc(gunYazi(x.son))} gününe kadar`}</span>` : `<span>${esc(kacGun(x.iso, bugun))}</span>${x.son > x.iso ? ` · <span>${esc(aralikYazi(x.iso, x.son))}</span>` : ""}`,
            x.saat ? `<span class="mono">${esc(x.saat)}</span>` : "", x.yer ? `<span>${esc(x.yer)}</span>` : ""].filter(Boolean).join(" · ")}</span></span>${
        x.tur === "teslim" ? `<label class="bgtamam"><input type="checkbox" data-bg-tamam="${esc(x.id)}"><span>bitti</span></label>` : ""}</li>`;
    }).join("")}</ol>
    <button type="button" class="ghost mini" data-bg-git="takvimSection">Takvimi aç</button></section>`;
}
/** Üç sayı: GNO, anadal ilerlemesi, tahmini mezuniyet. Bilinmeyen yazılmıyor. */
function bugunDurumHTML(){
  const kutular = [];
  const g = DATA.gpa;
  if(g && g.value != null && g.credits)              // Faz 259: notsuz öğrenciye "GNO 0.00" yazıyordu
    kutular.push(["creditSection", "GNO", `<span class="mono">${Number(g.value).toFixed(2)}</span>`]);
  (DATA.panels || []).slice(0, 2).forEach(p => { if(p.percent != null)
    kutular.push(["panels", p.role === "ANADAL" ? "Anadal" : (DATA.secondLabel || "İkinci program"), `<span class="mono">%${Math.round(p.percent)}</span>`]); });
  const m = ((DATA.roadmap && DATA.roadmap.programs) || []).find(p => p.role === "ANADAL");
  if(m && m.finish) kutular.push(["roadmapSection", "Tahmini mezuniyet", `<span>${esc(m.finish.label)}</span>`]);
  const acik = kutular.filter(([id]) => gorunumVar(id));
  if(!acik.length) return "";
  return `<section class="bgbolum bgsonra" aria-labelledby="bgDurumBaslik"><h3 id="bgDurumBaslik">Durumunuz</h3>
    <div class="bgdurum">${acik.map(([id, ad, v]) => `<button type="button" data-bg-git="${id}"><span>${esc(ad)}</span><b>${v}</b></button>`).join("")}</div>${gozetimSatiriHTML()}</section>`;
}

let BUGUN_ISLER = [];
function renderBugun(){
  const kok = $("#bugunBody");
  if(!kok) return;
  const an = SIMDI(), liste = bugunDersleri(), hepsi = sinavListesi(liste, an.tarih);   // Faz 253
  $("#bugunTarih").textContent = tarihYazi(an.tarih);
  $("#bugunEvre").textContent = bugunEvreYazi(an);
  BUGUN_ISLER = bugunIsleri(an, hepsi);
  const gundem = kayitGundemi(an, liste);                                        // Faz 255
  const denetim = $("#kayitDenetim");             // yalnız "dolu" diyorsa CRN listesi zaten söylüyor
  if(denetim) denetim.classList.toggle("bgdevir", !!(gundem && liste.length) && kayitSorunlari().every(x => x.tur === "dolu"));
  /* Kayıtlı program yoksa ders uydurulmuyor; ne işe yaradığı ve tek adım. */
  const soru = gundem || !donemArasi(an) ? [] : sonucSorusu(an, liste);            // Faz 311: dersler başlayınca yapılacak iş
  const ara = gundem ? "" : soru.length ? sonucKutuHTML(soru) : araKutuHTML(an, liste);      // Faz 302
  const bas = gundem ? kayitKutuHTML(gundem, liste) : ara || (hepsi.length ? bugunBasHTML(an, hepsi)
    /* Faz 283/285: ekle-bırak bittiyse iş program kurmak değil, alınan dersleri girmek. */
    : dersleriBilinmiyor(an) || (donenOgrenci() && LIVE) ? `<div class="bgsimdi bos"><strong class="bgana">Bu dönem aldığınız dersleri girin</strong>
        <span class="bgalt">Dersleriniz, finalleriniz ve devamsızlıklarınız her gün burada görünür.</span>
        <div class="bgdugme">${derslerimDugme()}</div></div>`
    : `<div class="bgsimdi bos"><strong class="bgana">Programınızı kaydedin</strong>
        <span class="bgalt">Kaydettiğiniz programın dersleri, sınavları ve devamsızlıkları her gün burada görünür.</span>
        <div class="bgdugme"><button type="button" class="ghost primary" data-bg-git="schedSection">Haftalık programa git</button>
          ${derslerimDugme("ghost")}</div></div>`);
  const sol = (gundem ? kayitListeHTML(liste) : soru.length ? "" : bugunListeHTML(an, hepsi)) + (gundem ? "" : eksikDerslerHTML(an, liste)) + bugunIsHTML(BUGUN_ISLER) + bugunMenuHTML(an);
  const sag = bugunYaklasanHTML(an, hepsi) + bugunDuyuruHTML(an) + bugunDurumHTML();
  const suren = hepsi.filter(p => p.onceki);                                      // Faz 303: önce süren dönem
  kok.innerHTML = bas + bugunSorHTML(an, suren.length ? suren : liste) + `<div class="bgduzen">${sol ? `<div>${sol}</div>` : ""}${sag ? `<div>${sag}</div>` : ""}</div>`;
}
document.addEventListener("click", ev => {
  const t = /** @type {any} */ (ev.target);
  const b = t && t.closest && t.closest("#bugunSection button");
  if(!b) return;
  if(b.dataset.bgGit) gorunumAc(b.dataset.bgGit, true);
  else if(b.dataset.bgSor !== undefined) hizliAraDialog(b.dataset.bgSor);
  else if(b.dataset.bgMenu !== undefined) menuDialog();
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

/** Açılış görünümü: kayıtlı programı olan öğrenci Bugün'le, olmayan haftalık
    programla karşılaşıyor. Kayıt günleri de Bugün'de (Faz 255): kayıt saati ve
    CRN'ler orada; ekle-bırak haftalarında dersler başlamış oluyor. Geçen dönem
    kullanan öğrenci yeni programını kaydetmese de Bugün'le (Faz 302). */
function acilisGorunumu(){
  return bugunHazir() || donenOgrenci() ? "bugunSection" : "schedSection";
}

/* ★★ FAZ 244 — SORUYA CEVAP (kullanıcı 22.12.2026: "all in one easy to use
   assistant"). Ölçüm: Ctrl+K'ya 16 gündelik soru yazıldı ("yarın ne dersim
   var", "GNO kaç", "kayıt ne zaman"); 12'si "bulunamadı" dedi, oysa cevap
   araçta vardı. Artık arama kutusu soruyu tanıyorsa sonuçların üstünde tek
   cümlelik cevap ve ilgili görünüme giden bir düğme çıkıyor.

   · Yapay zekâ yok: sabit kurallar, cihazda, bedava; soru hiçbir yere gitmiyor.
   · Yeni hesap yok: her cevap aracın zaten gösterdiği bir sayı ya da tarih.
   · Tanınmayan soruya uydurma cevap verilmiyor (`null`); arama eskisi gibi.
   · Metin iki dilde birlikte yazılıyor (`iki`): cevap cümlesi parçalardan
     kuruluyor, sözlükle çevrilseydi her birleşim ayrı kalıp isterdi. */
const iki = (tr, en) => DIL === "en" ? en : tr;
const gunluk = iso => dilde(tarihYazi(tarihG(iso)));
/* Sözlüğün `sozcuk` bölümü (ay adları, tatiller) yalnız kalıpların içinde
   kullanılıyor; burada tek başına gerekiyor. */
const sozcukle = s => DIL === "en" ? s.replace(CEVIRI_SOZCUK.re, x => CEVIRI_SOZCUK.s[x]) : s;
/** @type {[string, number][]} */
const SORU_GUN = [["cumartesi", 6], ["pazartesi", 1], ["sali", 2], ["carsamba", 3], ["persembe", 4], ["cuma", 5], ["pazar", 7],
  ["monday", 1], ["tuesday", 2], ["wednesday", 3], ["thursday", 4], ["friday", 5], ["saturday", 6], ["sunday", 7]];
const SORU_AY = ["ocak|january", "subat|february", "mart|march", "nisan|april", "mayis|may", "haziran|june",
  "temmuz|july", "agustos|august", "eylul|september", "ekim|october", "kasim|november", "aralik|december"];

/** Sorudaki gün: "yarın", "cuma", "4 ocak"… Yoksa null. */
function soruGunu(q, an){
  if(/ (obur gun|day after tomorrow)/.test(q)) return gunEkle(an.tarih, 2);
  if(/ (yarin|tomorrow)/.test(q)) return gunEkle(an.tarih, 1);
  if(/ (bugun|today|bu aksam|tonight)/.test(q)) return gunEkle(an.tarih, 0);
  for(let i = 0; i < 12; i++){
    const m = new RegExp(` (\\d{1,2}) (?:${SORU_AY[i]})`).exec(q) || new RegExp(` (?:${SORU_AY[i].split("|")[1]}) (\\d{1,2})(?= )`).exec(q);
    if(!m) continue;
    const d = new Date(an.tarih.getFullYear(), i, +m[1], 12);
    if(d.getMonth() !== i) return null;
    if(gunKodu(d) < gunKodu(an.tarih)) d.setFullYear(d.getFullYear() + 1);
    return d;
  }
  const g = SORU_GUN.find(([ad]) => q.includes(" " + ad));
  return g ? gunEkle(an.tarih, (g[1] - an.gun + 7) % 7) : null;
}

/** Aracın bildiği dersler: kod (boşluksuz, katlanmış) → {kod, ad}. */
function bilinenDersler(){
  const m = new Map();
  const ekle = (kod, ad) => { const k = hosgorKatla(kod).replace(/ /g, ""); if(k && !m.has(k)) m.set(k, {kod, ad: ad || ""}); };
  (DATA.candidates || []).forEach(c => ekle(c.course, c.name));
  (DATA.blockers || []).forEach(c => ekle(c.course, c.name));
  (DATA.tierGroups || []).forEach(g => (g.tiers || []).forEach(t => (t.courses || []).forEach(c => ekle(c.course, c.name))));
  ((DATA.setup && DATA.setup.transcript) || []).forEach(c => ekle(c.course, c.name));
  oncekiDersler().forEach(p => ekle(p.cand.course, p.cand.name));      // Faz 253
  return m;
}
/** Sorudaki ders: kodla ("mat 210", "blg223e") ya da programdaki dersin
    adıyla. `yok` = kod yazılmış ama araç o dersi tanımıyor. */
function soruDersi(q, liste){
  const bilinen = bilinenDersler();
  const m = / ([a-z]{2,4}) ?(\d{3,4})(el|e|l)?(?= )/.exec(q);
  if(m){
    const k = m[1] + m[2] + (m[3] || "");
    const d = bilinen.get(k) || bilinen.get(k + "e") || bilinen.get(m[1] + m[2]) ;
    if(d) return d;
    if([...bilinen.keys()].some(x => x.startsWith(m[1]) && /\d/.test(x[m[1].length])))
      return {kod: `${m[1].toUpperCase()} ${m[2]}${(m[3] || "").toUpperCase()}`, ad: "", yok: true};
  }
  /* "program" sözcüğü "Object Oriented Programming"e uyuyordu (Faz 252). */
  const kelime = q.split(" ").filter(w => w.length >= 5 && !/^(program|sinav|final|donem|calis|class|course|exam|study)/.test(w));
  const ad = liste.map(p => p.cand).filter(c => {
    const s = " " + hosgorKatla([c.name, c.altName].join(" "));
    return kelime.some(w => s.includes(" " + w));
  });
  return ad.length === 1 ? {kod: ad[0].course, ad: ad[0].name || "", adiyla: true} : null;
}

const gorunumeGit = (id, tr, en) => gorunumVar(id) ? {ad: iki(tr, en), ac: () => { detayKapat(); gorunumAc(id, true); }} : null;
const KAYDET_CEVABI = () => ({kaydet: true,                                  // Faz 287: `kayitsizCevap`
  bas: iki("Önce programınızı kaydedin.", "Save your timetable first."),
  satir: [iki("Bu soru kaydettiğiniz programdan cevaplanıyor.", "This question is answered from your saved timetable.")],
  git: donemKaydiBitti() ? pencere("Derslerimi gir", "Enter my courses", () => derslerimDialog())
    : gorunumeGit("schedSection", "Haftalık programa git", "Go to weekly timetable")});
const bulusmaYazi = sec => (sec.meetings || []).map(m =>
  `${dilde(GUN_TAM[m.day - 1])} ${hhmm(m.start)}–${hhmm(m.end)}, ${dilde(yerParcasi(sec, m))}`);
const finalYazi = f => `${gunluk(f.date)}, ${hhmm(f.start)}–${hhmm(f.end)}${f.place ? `, ${sinavYeriYazi(f.place)}`
  : iki(", yer bölümce duyurulacak", ", room to be announced by the department")}`;

/** Alınamama sebebi. Ayrıntı etiketi yinelemesin (Faz 287): "bu dönem açılmamış:
    bu dönem şube açılmamıştır", "önşart eksik: eksik: BLG 102E" yazıyordu. */
function engelYazi(b){
  const ad = dilde((LABELS[b.reason] || [b.reason])[0]), ek = b.reason === "ACILMAMIS" ? "" : String(b.detail || "").replace(/^eksik: /, "");
  return ek ? `${ad}: ${dilde(ek)}` : ad;
}
/** ★ Faz 323 — plandaki ders bu dönem başka kodla açık olabiliyor: İngilizce
    şubesi (BLG 223 → BLG 223E, Faz 320) ya da resmî denkliği (ARC 209E → MIM 209E).
    "BLG 223 alabilir miyim" sorusuna "önerilen dersler arasında değil" deniyordu. */
function acikKarsiligi(kod){
  const h = TUM_CAND();
  return h[kod] ? null : Object.values(h).find(c => c.esOf === kod || c.denkOf === kod) || null;
}
const karsilikYazi = (kod, c) => c.esOf === kod
  ? iki(`Planınızdaki ${kod} bu dönem İngilizce şubeyle açık: ${c.course}.`, `${kod} in your plan is offered this term as an English section: ${c.course}.`)
  : iki(`${kod} bu kodla açılmadı; yerine resmî denkliği ${c.course} sayılıyor, dilekçe gerekmiyor.`, `${kod} has no section under this code. Its official equivalent ${c.course} counts instead, with no petition.`);
/** Faz 321 — önşartı planınızda olmayan ders. */
const planDisiYazi = c => c && (c.planDisi || []).length ? iki(`Önşartı planınızda yok: ${c.planDisi.join(", ")}. Kayıt sistemi dersi kabul etmeyebilir.`,
  `Its prerequisite isn't in your plan: ${c.planDisi.join(", ").replace(/ veya /g, " or ")}. Registration may refuse it.`) : "";
/** Dersin durumu: alınabilir mi, neden değil. */
function dersAlinirMi(d, liste){
  const c = TUM_CAND()[d.kod], T = (DATA.setup && DATA.setup.transcript) || [];
  const gecmis = T.find(x => x.course === d.kod) || T.find(x => x.course === d.kod + "E" && x.status === "PASSED");
  if(c){
    const sube = c.sections || [], bos = sube.filter(s => !s.capacity || s.free > 0);
    const uyan = bos.filter(s => !liste.some(p => p.cand.course !== d.kod && clash(p.sec, s)));
    const programda = liste.some(p => p.cand.course === d.kod);
    return {kod: d.kod, bas: programda ? iki(`${d.kod} zaten programınızda.`, `${d.kod} is already in your timetable.`)
        : (c.planDisi || []).length ? iki(`${d.kod} açık, ama önce bölümünüze sorun.`, `${d.kod} is open, but ask your department first.`)
        : iki(`Evet, ${d.kod} bu dönem alınabilir.`, `Yes, you can take ${d.kod} this term.`),
      satir: [planDisiYazi(c),
        iki(`${sube.length} şube, ${bos.length} tanesinde yer var.`, `${adet(sube.length, "section")}, ${bos.length} with free seats.`),
        !liste.length || programda || !bos.length ? "" : uyan.length ? iki(`${uyan.length} şube kaydettiğiniz programla çakışmıyor.`, `${uyan.length} of them fit your saved timetable.`)
          : iki("Yer olan şubeler kaydettiğiniz programla çakışıyor.", "The open sections clash with your saved timetable."),
        (c.assumes || []).length ? iki(`Önşartı ${c.assumes.join(", ")}: notu henüz girilmedi, geçilmiş sayıldı.`, `It needs ${c.assumes.join(", ")}, which has no grade yet; this assumes you pass it.`) : "",
        gecmis && gecmis.status !== "PASSED" && gecmis.grade ? iki(`Notunuz ${gecmis.grade}; dersi tekrar almanız gerekiyor.`, `Your grade is ${gecmis.grade}; you need to retake it.`) : ""],
      git: {ad: iki("Şubeleri gör", "See sections"), ac: () => { sel.some(x => x.course === d.kod) ? courseDialog(d.kod) : addDialog(d.kod); }}};
  }
  if(varsayilanlar(true).some(x => x.course === d.kod))
    return {kod: d.kod, bas: iki(`${d.kod} notu henüz girilmedi; önerilerde geçilmiş sayılıyor.`, `${d.kod} has no grade yet; suggestions assume you pass it.`),
      satir: [iki("Kalabileceğinizi düşünüyorsanız aday listesinin üstündeki “Değiştir” ile yeniden önerilmesini sağlayabilirsiniz.", "If you may fail it, use “Change” above the course list to have it suggested again.")],
      git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")};
  const b = (DATA.blockers || []).find(x => x.course === d.kod);
  if(b) return {kod: d.kod, bas: iki(`Hayır, ${d.kod} şu an alınamıyor.`, `No, you can't take ${d.kod} right now.`),
    satir: [engelYazi(b)],
    git: gorunumeGit("blockSection", "Alınamayan dersler", "Blocked courses")};
  if(gecmis && gecmis.status === "PASSED")
    return {kod: d.kod, bas: iki(`${gecmis.course} dersini geçtiniz (${gecmis.grade}).`, `You've already passed ${gecmis.course} (${gecmis.grade}).`), satir: [],
      git: gorunumeGit("panels", "İlerleme durumu", "Progress")};
  return {kod: d.kod, bas: iki(`${d.kod} bu dönem size önerilen dersler arasında değil.`, `${d.kod} isn't among the courses open to you this term.`),
    satir: [iki("Planınızda olmayabilir ya da şubesi açılmamış olabilir.", "It may not be in your curriculum, or no section is open.")],
    git: {ad: iki("Katalogda ara", "Search the catalog"), ac: () => katalogDialog()}};
}

/* Ders kodu geçen sorular. Sıra önemli: özelden genele. */
/** @type {[RegExp, Function][]} */
const DERS_SORULARI = [
  [/ (final|sinav|exam)/, (d, liste) => {
    const benim = sinavListesi(liste).filter(x => x.cand.course === d.kod), c = TUM_CAND()[d.kod];
    const p = benim.find(x => (x.sec.finals || []).length) || benim[0];
    const f = p ? (p.sec.finals || []) : (c ? c.sections : []).flatMap(s => s.finals || []);
    if(!f.length) return {bas: iki(`${d.kod} final takviminde görünmüyor.`, `${d.kod} isn't in the finals schedule.`),
      satir: [iki("Sınav ilan edilmemiş ya da dersin finali olmayabilir.", "The exam may not be announced yet, or the course may have no final.")]};
    if(!p) return {bas: iki(`${d.kod} finali:`, `${d.kod} final:`), satir: [...new Set(f.map(finalYazi))].slice(0, 5)};
    return {bas: iki(`${d.kod} finaliniz ${kacGun(f[0].date, gunKodu(SIMDI().tarih))}.`, `Your ${d.kod} final is ${dilde(kacGun(f[0].date, gunKodu(SIMDI().tarih)))}.`),
      satir: f.map(finalYazi), git: gorunumeGit("schedSection", "Final listesi", "All finals")};
  }],
  [/ (birak|cekil|drop|withdraw)/, d => {
    const s = cekilmeSimuleEt(d.kod);
    if(!s) return null;
    return {bas: iki(`${d.kod} bırakılırsa ${s.eskiKredi} krediden ${s.yeniKredi} krediye düşersiniz.`, `Dropping ${d.kod} takes you from ${s.eskiKredi} to ${s.yeniKredi} credits.`),
      satir: [s.tumTorunlar.length ? iki(`${s.tumTorunlar.length} dersi geciktirir: ${s.tumTorunlar.slice(0, 5).join(", ")}`, `It delays ${s.tumTorunlar.length} later course${s.tumTorunlar.length > 1 ? "s" : ""}: ${s.tumTorunlar.slice(0, 5).join(", ")}`)
        : iki("Arkasında bekleyen bir ders yok.", "No later course depends on it."),
        s.tabanRisk && s.tabanRisk.bozulur ? iki(`İkinci program için gereken en az ${s.tabanRisk.min} kredinin altında kalırsınız.`, `You'd fall below the ${s.tabanRisk.min}-credit minimum for your second program.`) : "", birakmaSuresi(SIMDI())],
      git: {ad: iki("Ayrıntılı hesap", "Full simulation"), ac: () => cekilmeDialog(d.kod)}};
  }],
  [/ (devamsiz|absen|yoklama|attendance)/, (d, liste) => {
    const p = liste.find(x => x.cand.course === d.kod);
    return p ? devamsizlikCevabi([p]) : null;
  }],
  [/ (neyi ac|ne ac|actig|unlock|onsartı oldug|hangi derslerin onsart|zincir)/, d => {
    const z = (DATA.tierGroups || []).map(g => tierYonluZincir(g.tiers, d.kod)).find(x => x && x.ders);
    if(!z) return null;
    return {bas: z.sonra.length ? iki(`${d.kod} ${z.sonra.length} dersin önünü açıyor.`, `${d.kod} unlocks ${z.sonra.length} courses.`)
        : iki(`${d.kod} başka bir dersin önşartı değil.`, `${d.kod} isn't a prerequisite for anything in your plan.`),
      satir: [z.sonra.slice(0, 10).join(", ")], git: gorunumeGit("tierSection", "Kademeler", "Course tiers")};
  }],
  [/ (hoca|kim veri|kimden|ogretim uye|who|instructor|professor|teach)/, d => {
    const c = TUM_CAND()[d.kod], h = c ? [...new Set((c.sections || []).map(s => s.instructor).filter(Boolean))] : [];
    return h.length ? {bas: iki(`${d.kod} dersini bu dönem ${h.length === 1 ? "bir" : h.length} öğretim üyesi veriyor.`, `${h.length} instructor${h.length > 1 ? "s teach" : " teaches"} ${d.kod} this term.`),
      satir: h.slice(0, 6), git: {ad: iki("Şubeleri gör", "See sections"), ac: () => { sel.some(x => x.course === d.kod) ? courseDialog(d.kod) : addDialog(d.kod); }}} : null;
  }],
  [/ (zor|kolay|gecme|kalma|kalan|ortalama|not dagil|hard|easy|difficult|pass rate|fail)/, d => {
    const c = TUM_CAND()[d.kod], z = c && c.grades && c.grades.difficulty;
    if(!z || z.passRate == null) return {bas: iki(`${d.kod} için not dağılımı verisi yok.`, `There's no grade data for ${d.kod}.`), satir: []};
    return {bas: iki(`${d.kod}: geçenlerin oranı %${Math.round(z.passRate)}, ortanca not ${z.median}.`, `${d.kod}: ${Math.round(z.passRate)}% pass, median grade ${z.median}.`),
      satir: [iki(`${z.n} öğrencinin notuna göre (${(z.termLabels || []).join(", ")}).`, `Based on ${z.n} grades (${(z.termLabels || []).map(t => dilde(t)).join(", ")}).`)],
      git: {ad: iki("Not dağılımı", "Grade distribution"), ac: () => { sel.some(x => x.course === d.kod) ? courseDialog(d.kod) : addDialog(d.kod); }}};
  }],
  [/ (al|neden|niye|acik|acil|onsart|dolu|yer var|kontenjan|bos|can i|take|why|available|open|prereq|seat|full)/, (d, liste) => dersAlinirMi(d, liste)],
  [/ (ne zaman|saat|nerede|hangi gun|kacta|derslik|sinif|when|where|time|room)/, (d, liste) => {
    const p = liste.find(x => x.cand.course === d.kod), c = TUM_CAND()[d.kod];
    if(p) return {bas: iki(`${d.kod} dersinizin saatleri:`, `Your ${d.kod} class times:`), satir: bulusmaYazi(p.sec), git: {ad: iki("Dersi aç", "Open course"), ac: () => courseDialog(d.kod)}};
    if(!c) return null;
    return {bas: iki(`${d.kod} bu dönem ${c.sections.length} şubede açık.`, `${d.kod} has ${c.sections.length} sections this term.`),
      satir: c.sections.slice(0, 4).map(s => `CRN ${s.crn}: ${bulusmaYazi(s).join("; ") || iki("gün ve saat belli değil", "time not announced")}`),
      git: {ad: iki("Şubeleri gör", "See sections"), ac: () => { sel.some(x => x.course === d.kod) ? courseDialog(d.kod) : addDialog(d.kod); }}};
  }],
];

function devamsizlikCevabi(ps){
  const h = ps.map(p => devamHesap(p));
  const yazi = x => x.kalan < 0 ? iki(`${x.ders}: sınır ${-x.kalan} ders aşıldı`, `${x.ders}: over the limit by ${-x.kalan}`)
    : iki(`${x.ders}: ${x.kalan} hak (${x.y} devamsızlık)`, `${x.ders}: ${x.kalan} left (${x.y} missed)`);
  const isaretli = h.some(x => x.g + x.y > 0);
  return {bas: h.length === 1 ? (h[0].kalan < 0 ? iki(`${h[0].ders} devamsızlık sınırı aşıldı.`, `You're over the absence limit in ${h[0].ders}.`)
      : iki(`${h[0].ders} dersinde ${h[0].kalan} devamsızlık hakkınız kaldı.`, `You have ${h[0].kalan} absences left in ${h[0].ders}.`))
      : iki("Kalan devamsızlık haklarınız:", "Absences you have left:"),
    satir: [...(h.length > 1 ? h.sort((a, b) => a.kalan - b.kalan).map(yazi) : []),
      isaretli ? iki("İşaretlediğiniz yoklamalara göre.", "Based on the attendance you've marked.")
        : iki("Henüz yoklama işaretlemediniz; sayılar hiç devamsızlık yokmuş gibi.", "You haven't marked attendance yet, so this assumes no absences.")],
    git: gorunumeGit("devamSection", "Devam takibi", "Attendance")};
}
function gunCevabi(tarih, an, liste){
  const x = gununDersleri(tarih, sinavListesi(liste, an.tarih)), iso = gunKodu(tarih), fark = gunFarki(iso, gunKodu(an.tarih));
  const ad = fark === 0 ? iki("Bugün", "Today") : fark === 1 ? iki("Yarın", "Tomorrow") : gunluk(iso);
  const evre = donemEvresi(tarih);
  const sinav = finallerim(sinavListesi(liste, an.tarih), "").filter(f => f.f.date === iso);
  const teslim = kisiselTarihler().filter(k => !k.done && k.date === iso).map(k => [k.course, k.title, k.time].filter(Boolean).join(" · "));
  const satir = [...x.map(o => `${hhmm(o.m.start)}–${hhmm(o.m.end)} ${o.p.cand.course}, ${dilde(yerParcasi(o.p.sec, o.m))}`),
    ...sinav.map(o => `${o.p.cand.course} ${iki("finali", "final")}, ${hhmm(o.f.start)}–${hhmm(o.f.end)}${o.f.place ? ", " + sinavYeriYazi(o.f.place) : ""}`), ...teslim];
  const bas = sinav.length ? iki(`${ad} ${sinav.length} finaliniz var.`, `${ad}: ${sinav.length} final${sinav.length > 1 ? "s" : ""}.`)
    : x.length ? iki(`${ad} ${x.length} dersiniz var.`, `${ad}: ${x.length} class${x.length > 1 ? "es" : ""}.`)
    : iki(`${ad} dersiniz yok.`, `${ad}: no classes.`);
  /* Faz 297 — finallerde sınavsız gün: sıradaki sınav da yazılıyor. */
  const sonraki = !x.length && !sinav.length && evre && (evre.tur === "final" || evre.tur === "bitti") ? siradakiFinal(finallerim(sinavListesi(liste, an.tarih), iso, 1440)[0]) : "";
  return {bas, satir: x.length || sinav.length || !evre || !evre.metin ? satir : [dilde(evre.metin), ...satir, sonraki],
          git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")};
}
function haftaCevabi(kac, an, liste){
  const pzt = gunEkle(an.tarih, 1 - an.gun + 7 * kac);
  const gunler = [0, 1, 2, 3, 4, 5, 6].map(i => gunEkle(pzt, i));
  const sinav = finallerim(sinavListesi(liste, an.tarih), "");
  const satir = gunler.map(t => {
    const iso = gunKodu(t);
    const l = [...gununDersleri(t, sinavListesi(liste, an.tarih)).map(o => `${o.p.cand.course} ${hhmm(o.m.start)}`),
      ...sinav.filter(o => o.f.date === iso).map(o => `${o.p.cand.course} ${iki("finali", "final")} ${hhmm(o.f.start)}`),
      ...kisiselTarihler().filter(k => !k.done && k.date === iso).map(k => [k.course, k.title].filter(Boolean).join(" · "))];
    return l.length ? `${dilde(GUN_TAM[haftaGunu(t) - 1])}: ${l.join(", ")}` : "";
  }).filter(Boolean);
  const ad = kac ? iki("Gelecek hafta", "Next week") : iki("Bu hafta", "This week");
  const evre = donemEvresi(gunler[0]);
  return {bas: satir.length ? iki(`${ad}, gün gün:`, `${ad}, day by day:`) : iki(`${ad} dersiniz yok.`, `${ad}: no classes.`),
    satir: satir.length || !evre || !evre.metin ? satir : [dilde(evre.metin)],
    git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")};
}
function finalCevabi(q, an, liste){
  const l = finallerim(sinavListesi(liste, an.tarih), gunKodu(an.tarih), an.dk);
  if(!l.length) return {bas: iki("Programınızda yaklaşan final görünmüyor.", "No upcoming finals for your timetable."),
    satir: [DATA.finalOzet ? "" : iki("Bu dönemin final takvimi araçta yok.", "This term's finals schedule isn't in the tool yet.")]};
  return {bas: iki(`${l.length} finaliniz var; ilki ${kacGun(l[0].f.date, gunKodu(an.tarih))}.`, `You have ${l.length} finals; the first is ${dilde(kacGun(l[0].f.date, gunKodu(an.tarih)))}.`),
    satir: l.slice(0, 8).map(({p, f}) => `${p.cand.course}: ${finalYazi(f)}`),
    git: {ad: iki("Çalışma planı oluştur", "Make a study plan"), ac: () => finalCalismaDialog()}};
}
/** Kayıt saatinin gerekçesi, tek cümle. */
function kayitNedeni(k){
  const s = DATA.sinif;
  if(k.neden) return k.neden === "cap" ? iki("ÇAP öğrencileri 4. sınıf saatinde kaydolur.", "Double-major students register in the 4th-year slot.")
    : iki("UOLP öğrencileri 4. sınıf saatinde kaydolur.", "Dual-diploma (UOLP) students register in the 4th-year slot.");
  if(k.kosullu) return iki(`Şu an ${s.kredi} plan kredisiyle ${s.no}. sınıfsınız; bu dönemki dersleri geçerseniz ${k.no}. sınıf olursunuz.`,
    `You're in year ${s.no} now with ${s.kredi} plan credits; if you pass this term's courses you'll be in year ${k.no}.`);
  return s.kredi === null ? iki(`${k.no}. sınıf öğrencisisiniz.`, `You're a year ${k.no} student.`)
    : iki(`${k.no}. sınıfsınız: planınızda ${s.kredi} kredi tamam.`, `You're in year ${k.no}: ${s.kredi} credits of your plan are done.`);
}
function kayitCevabi(q, an){
  const bugun = gunKodu(an.tarih);
  const satir = x => `${sozcukle(aralikYazi(x[0], x[1]))}: ${dilde(x[2])}`;
  const gelecek = KAYIT_TAKVIMI.filter(([, b]) => b >= bugun);
  const sec = / (cekil|withdraw)/.test(q) ? gelecek.filter(x => /çekilme/.test(x[2]))
    : / (ekle|birak|add|drop)/.test(q) ? gelecek.filter(x => /ekle-bırak/.test(x[2])) : null;
  if(!gelecek.length || (sec && !sec.length)) return {bas: iki("Bir sonraki kayıt tarihleri henüz ilan edilmedi.", "The next registration dates haven't been announced yet."), satir: []};
  if(sec) return {bas: satir(sec[0]), satir: [/ekle-bırak/.test(sec[0][2]) ? iki("2026 güzünde bırakma 10:00–13:00, ekleme 14:00–17:00 arasındaydı.", "In fall 2026, dropping was open 10:00–13:00 and adding 14:00–17:00.") : ""], git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
  const k = kayitGunum(bugun, an);
  return {bas: k ? iki(`Kayıt gününüz ${gunluk(k.iso)}, saat ${k.saat}.`, `Your registration slot is ${gunluk(k.iso)}, ${dilde(k.saat)}.`)
      : iki("Yaklaşan kayıt tarihleri:", "Upcoming registration dates:"),
    satir: [k ? kayitNedeni(k.k) : "", k && !k.k.neden && DATA.sinif.kredi !== null ? iki("OBS'deki sınıfınız farklıysa o geçerlidir.", "If OBS shows a different year for you, that one counts.") : "", ...gelecek.filter(x => !k || !/\d\. sınıf/.test(x[2])).slice(0, 4).map(satir)],
    git: {ad: iki("Kayıt günü listesi", "Registration checklist"), ac: () => crnDialog()}};
}
/** Faz 246 — "bugün yemekte ne var", "yarın akşam yemeği". */
function menuCevabi(q, an){
  const tarih = soruGunu(q, an) || an.tarih, iso = gunKodu(tarih), g = menuGunu(iso);
  const tek = / (aksam|dinner)/.test(q) ? ["aksam"] : / (ogle|lunch)/.test(q) ? ["ogle"] : ["ogle", "aksam"];
  const fark = gunFarki(iso, gunKodu(an.tarih));
  const gun = fark === 0 ? iki("Bugün", "Today") : fark === 1 ? iki("Yarın", "Tomorrow") : gunluk(iso);
  const l = g ? tek.filter(o => g[o]) : [];
  if(!l.length) return {bas: GUNLUK.bilgi && GUNLUK.bilgi.menu ? iki(`${gun} için yemekhane menüsü yayımlanmamış.`, `${gun}: no canteen menu published.`)
    : iki("Yemekhane menüsü şu an alınamadı.", "The canteen menu isn't available right now."), satir: []};
  return {bas: iki(`${gun} yemekhanede:`, `At the canteen, ${gun.toLowerCase()}:`),
    satir: l.map(o => { const s = ogunSaati(o, tarih);
      return `${o === "ogle" ? iki("Öğle", "Lunch") : iki("Akşam", "Dinner")} ${hhmm(s[0])}–${hhmm(s[1])}: ${YEMEK_ADI(g[o])}`; }),
    git: {ad: iki("Haftanın menüsü", "This week's menu"), ac: () => menuDialog()}};
}
function gnoCevabi(q, liste){
  const g = DATA.gpa;
  if(!g || g.value == null || !g.credits) return {bas: iki("GNO için harf notlarınız gerekiyor.", "Your GPA needs letter grades."), satir: [],
    git: gorunumeGit("setupbar", "Notlarımı gir", "Add my grades")};
  const git = gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA");
  const m = / ([1-4]) (\d{1,2})(?= )/.exec(q) || / ([1-4])()(?= )/.exec(q);
  const simdi = iki(`GNO'nuz ${Number(g.value).toFixed(2)}.`, `Your GPA is ${Number(g.value).toFixed(2)}.`);
  if(m){
    const hedef = Number(`${m[1]}.${m[2] || "0"}`), t = gnoTabani(g.credits, g.points, liste.length ? liste : picks());
    if(hedef <= 4 && t.T){
      const x = (hedef * (t.C + t.T) - t.P) / t.T, h = hedef.toFixed(2);
      return {bas: x > 4 ? iki(`Bu dönem ${h} GNO'ya ulaşılamıyor; hepsi AA olsa ${((t.P + 4 * t.T) / (t.C + t.T)).toFixed(2)} olur.`, `A ${h} GPA isn't reachable this term; straight AAs would give ${((t.P + 4 * t.T) / (t.C + t.T)).toFixed(2)}.`)
          : x <= 0 ? iki(`GNO'nuz bu dönem ne olursa olsun ${h} altına düşmez.`, `Your GPA stays above ${h} whatever happens this term.`)
          : iki(`${h} GNO için bu dönem ortalamanız en az ${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)} olmalı.`, `For a ${h} GPA you need at least a ${(Math.ceil(x * 100 - 1e-6) / 100).toFixed(2)} average this term.`),
        satir: [simdi, iki(`Bu dönemki ${t.T} kredi üzerinden.`, `Based on ${t.T} credits this term.`)], git};
    }
  }
  const s = DATA.standing;
  return {bas: simdi, satir: [iki(`${g.credits} kredi üzerinden.`, `Over ${g.credits} credits.`),
    s && s.esik ? (s.gozetim ? iki(`Gözetim sınırının (${s.esik.toFixed(2)}) altında.`, `Below the watch-list limit (${s.esik.toFixed(2)}).`)
      : iki(`Gözetim sınırı ${s.esik.toFixed(2)}; üzerindesiniz.`, `The watch-list limit is ${s.esik.toFixed(2)}; you're above it.`)) : ""], git};
}
function mezuniyetCevabi(kalan = false){
  const pr = ((DATA.roadmap && DATA.roadmap.programs) || []).filter(p => p.finish);
  if(!pr.length){                                    // Faz 260: "–" yerine sebebi
    const p = (DATA.panels || [])[0], n = p ? (p.open || []).length : 0, U = (DATA.roadmap && DATA.roadmap.unplaced) || [];
    const ad = U.slice(0, 3).map(x => x.course || dilde(x.pool || x.name || "")).filter(Boolean).join(", ");
    return p ? {bas: !n ? iki("Planınızda kalan ders görünmüyor.", "No courses are left in your plan.")
        : ad ? iki(`Bitiş dönemi hesaplanamıyor; bir döneme yerleştirilemeyen ders var: ${ad}.`, `Your finishing term can't be worked out: ${ad} can't be placed in any term.`)
        : iki("Bitiş dönemi hesaplanamıyor.", "Your finishing term can't be worked out."),
      satir: n ? [...U.slice(0, 3).map(x => `${x.course || dilde(x.pool || "")}: ${dilde(x.reason || "")}`), iki(`${p.program}: ${n} ders kaldı.`, `${p.program}: ${adet(n, "course")} left.`)] : [], git: gorunumeGit("roadmapSection", "Yol haritası", "Roadmap")} : null;
  }
  return {bas: kalan ? iki(`${pr[0].remaining} ders, ${pr[0].remainingCredits} kredi kaldı.`, `${adet(pr[0].remaining, "course")}, ${pr[0].remainingCredits} credits left.`) : iki(`Bu plana göre ${pr[0].finish.label} sonunda bitiriyorsunuz.`, `On this plan you finish at the end of ${dilde(pr[0].finish.label)}.`),
    satir: kalan && pr.length === 1 ? [iki(`Bu plana göre bitiş: ${pr[0].finish.label}.`, `On this plan you finish in ${dilde(pr[0].finish.label)}.`)] : pr.map(p => iki(`${dilde(p.label)} (${p.program}): ${p.remaining} ders, ${p.remainingCredits} kredi kaldı; bitiş ${p.finish.label}.`,
      `${dilde(p.label)} (${p.program}): ${p.remaining} courses, ${p.remainingCredits} credits left; finishes ${dilde(p.finish.label)}.`)),
    git: gorunumeGit("roadmapSection", "Yol haritası", "Roadmap")};
}
/* Faz 297 — final haftasında önerilen sorular. */
const SINAV_ORNEKLERI = [["Yarın sınavım var mı?", "Do I have an exam tomorrow?"], ["Sınava ne götürmeliyim?", "What should I bring to the exam?"]];
const SORU_ORNEKLERI = [["Yarın ne dersim var?", "What classes do I have tomorrow?"], ["Finallerim ne zaman?", "When are my finals?"],
  ["Kayıt günüm ne zaman?", "When is my registration?"], ["GNO 3.00 için kaç ortalama gerekiyor?", "What average do I need for a 3.00 GPA?"],
  ["Ne zaman mezun olurum?", "When will I graduate?"], ["Kaç devamsızlık hakkım kaldı?", "How many absences do I have left?"],
  ["Kaç kredi alabilirim?", "How many credits can I take?"]];

/* Ders kodu geçmeyen sorular; sıra özelden genele. Her satır: [desen, cevap]. */
/** @type {[RegExp, Function][]} */
const GENEL_SORULAR = [
  [/ (neler sor|ne sor|ne yapabilirsin|what can (i ask|you)|yardim|help)/, () => ({bas: iki("Örneğin şunları sorabilirsiniz:", "For example, you can ask:"),
    satir: [...SORU_ORNEKLERI, ...isOnerileri(SIMDI(), bugunDersleri())].map(o => iki(o[0], o[1]))})],
  [/ (yeme[kg]|menu|kafeterya|canteen|cafeteria|lunch|dinner|(what|something) to eat)/, (q, an) => menuCevabi(q, an)],
  [/ (duyuru|announcement)/, (q, an) => { const l = sonDuyurular(an, 45);
    return {bas: l.length ? iki("Son Öğrenci İşleri duyuruları:", "Latest Student Affairs announcements:") : iki("Duyurular şu an alınamadı.", "Announcements aren't available right now."),
      satir: l.slice(0, 5).map(d => `${sozcukle(gunYazi(d.tarih))}: ${d.baslik}`), git: l.length ? gorunumeGit("bugunSection", "Bağlantılar Bugün'de", "Open links in Today") : null}; }],
  [/ (bos (sinif|derslik|oda)|empty (class)?room|calisacak yer|study room)/, () => ({bas: iki("Seçtiğiniz saatte dersi olmayan derslikler bulunabilir.", "You can find rooms with no class at a given time."), satir: [],
    git: {ad: iki("Boş derslik bul", "Find an empty classroom"), ac: () => bosDerslikDialog()}})],
  [/ (final\S*( not\S*| puan\S*)? (kac|ne kadar) (al|gerek|lazim|puan|olmali)|kac al(mam|mali)|need (on|in) (the |my )?final)/, () => ({bas: iki("Vize ve ödev puanlarınızı girince finalde gereken not hesaplanır.", "Enter your midterm and homework scores to see what you need on the final."), satir: [],
    git: gorunumVar("creditSection") ? {ad: iki("Final hedefini hesapla", "Calculate final target"), ac: () => { detayKapat(); renderDonemPuan("", true); gorunumAc("creditSection", true); }} : null})],
  [/ (kac(inci)? kredi (al|sinir)|kredi (sinir|ust|limit)|en (cok|fazla) kac kredi|(max|credit) (credits?|limit)|how many credits can)/, () => {
    const L = DATA.load;
    if(!L || L.noTranscript || L.noGrades) return notsuzKrediCevabi();
    return {bas: iki(`Bu dönem en fazla ${DATA.maxLoad} ${DATA.unitLabel} alabilirsiniz.`, `You can take up to ${DATA.maxLoad} ${dilde(DATA.unitLabel)} this term.`),
      satir: (L.reasons || []).map(x => dilde(x)), git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
  }],
  [/ (devamsiz|absen|yoklama|attendance)/, (q, an, liste) => liste.length ? devamsizlikCevabi(liste) : KAYDET_CEVABI()],
  [/ (kayit|kaydim|kaydi|kaydol|registration|register|ekle birak|add drop|cekilme|withdrawal)/, (q, an) => kayitCevabi(q, an)],
  [/ (vize|midterm|odev|homework|teslim|deadline|quiz)/, (q, an) => {
    const l = kisiselTarihler().filter(k => !k.done && k.date >= gunKodu(an.tarih));
    return {bas: l.length ? iki(`Yaklaşan ${l.length} vize ve teslim var.`, `You have ${l.length} upcoming midterms and deadlines.`)
        : iki("Eklediğiniz bir vize ya da teslim yok.", "You haven't added any midterms or deadlines."),
      satir: l.length ? l.slice(0, 6).map(k => `${gunluk(k.date)}${k.time ? " " + k.time : ""}: ${[k.course, k.title].filter(Boolean).join(" · ")}`)
        : [iki("Vize tarihleri OBS'de yayımlanmıyor; izlencedeki tarihleri siz ekliyorsunuz.", "Midterm dates aren't published on OBS; add them from your syllabus.")],
      git: gorunumeGit("takvimSection", "Takvimi aç", "Open calendar")};
  }],
  [/ (gno|agno|gano|gpa|ortalama|average)/, (q, an, liste) => gnoCevabi(q, liste)],
  [/ (mezun|graduat|bitir|finish)/, q => / (bitirme|capstone)/.test(q) ? bitirmeCevabi() : mezuniyetCevabi()],
  [/ (kac ders\S* kal|kalan (ders|kredi)|kac kredi\S* kal|remaining (course|credit)|(courses|credits) (left|remaining))/, () => mezuniyetCevabi(true)],
  [/ (kac kredi|how many credits)/, () => DATA.credits && DATA.credits.earned ? {bas: iki(`${DATA.credits.earned} kredi tamamladınız.`, `You've completed ${DATA.credits.earned} credits.`),
    satir: (DATA.panels || []).map(p => `${p.program}: ${iki(`%${Math.round(p.percent)} tamamlandı`, `${Math.round(p.percent)}% complete`)}`),
    git: gorunumeGit("panels", "İlerleme durumu", "Progress")} : null],
  [/ (staj|internship)/, () => { const m = DATA.credits && DATA.credits.milestones;
    return m && m.internshipMinCredits ? {bas: m.internshipEligibleNow ? iki("Staj için gereken krediyi tamamladınız.", "You have enough credits for an internship.")
        : iki(`Staj için en az ${m.internshipMinCredits} kredi gerekiyor.`, `You need at least ${m.internshipMinCredits} credits for an internship.`),
      satir: [iki("Kesin koşullar ve gün sayısı fakültenizin staj esaslarında.", "Your faculty's internship rules set the exact conditions and number of days.")],
      git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")} : null; }],
  [/ (bitirme|tasarim projesi|capstone|senior project)/, () => bitirmeCevabi()],
  [/ (ingilizce|english)/, () => { const r = DATA.credits && DATA.credits.englishRatio;
    return r && r.totalCredits ? {bas: iki(`İngilizce derslerinizin oranı %${Math.round(r.currentRatio)}; gereken %${Math.round(r.minRatio * 100)}.`, `${Math.round(r.currentRatio)}% of your credits are in English; you need ${Math.round(r.minRatio * 100)}%.`),
      satir: [iki(`${r.englishDone} / ${r.totalCredits} kredi.`, `${r.englishDone} of ${r.totalCredits} credits.`)],
      git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")} : null; }],
  [/ (ring|servis|shuttle|otobus|bus )/, (q, an) => {
    const r = RING_DURAKLAR.map(d => [d, siradakiRing(d.id, an.dk, 2)]);
    return {bas: an.gun > 5 ? iki("Hafta sonu ring tarifesi araçta yok.", "The weekend ring schedule isn't in the tool.") : iki("Sıradaki ring seferleri:", "Next ring departures:"),
      satir: an.gun > 5 ? [] : r.map(([d, s]) => `${d.ad}: ${s.surekli ? iki(`${hhmm(s.surekli)}'a kadar sürekli`, `continuous until ${hhmm(s.surekli)}`) : s.seferler.map(x => hhmm(x % 1440)).join(", ") || "–"}`),
      git: {ad: iki("Ring saatleri", "Ring timetable"), ac: () => ringDialog()}};
  }],
  [/ (tatil|holiday|break)/, (q, an) => {
    const k = gunKodu(an.tarih);
    const t = TATILLER.filter(x => x[1] >= k), uzun = t.find(x => x[1] > x[0]);
    const guz = ASIL_DONEMLER.find(([kod, d]) => kod.slice(4) === "10" && d.bas <= k && d.final[1] >= k);   // Faz 297: yarıyıl tatili de tatildir
    return {bas: t.length ? iki("Sıradaki tatil: ", "Next break: ") + sozcukle(`${t[0][2]}, ${aralikYazi(t[0][0], t[0][1])}.`)
        : iki("Akademik takvimde yaklaşan tatil yok.", "No upcoming breaks in the academic calendar."),
      satir: [guz && t.length && t[0][0] <= guz[1].final[1] ? yariyilTatiliCevabi(q, an).bas : "",
        uzun && uzun !== t[0] ? iki("Sıradaki uzun tatil: ", "Next long break: ") + sozcukle(`${uzun[2]}, ${aralikYazi(uzun[0], uzun[1])}.`) : "",      // Faz 287
        iki("Dini bayramlar ayrıca ilan edilir.", "Religious holidays are announced separately.")]};
  }],
  [/ (kacinci hafta|hangi hafta|which week|what week|donem\S* ne zaman bit|(term|semester) end|dersler ne zaman bit|son ders gunu|(classes|lectures) end)/, (q, an) => ({bas: `${dilde(bugunEvreYazi(an))}.`, satir: []})],
  [/ (cap|cift ?anadal\S*|yandal\S*|yan dal|double major|minor)(?= )/, q => capYandalCevabi(q)],
  [/ (final|sinav|exam)/, (q, an, liste) => { const g = soruGunu(q, an);
    return !sinavListesi(liste, an.tarih).length ? KAYDET_CEVABI() : g ? gunCevabi(g, an, liste) : finalCevabi(q, an, liste); }],
  [/ (hangi dersleri? al|ne almaliyim|what (courses )?(should|can) i take|alabilecegim ders)/, () => ({
    bas: iki(`Bu dönem alabileceğiniz ${(DATA.candidates || []).length} ders var.`, `${(DATA.candidates || []).length} courses are open to you this term.`),
    satir: [M().schedules[0] ? iki("İlk öneri: ", "Top suggestion: ") + M().schedules[0].picks.map(p => p.course).join(", ") : "", varsayimSatiri()],
    git: gorunumeGit("candSection", "Alınabilecek dersler", "Available courses")})],
  [/ (kaldigim|kalinan|basarisiz|failed|did i fail|ff )/, () => { const l = ((DATA.setup && DATA.setup.transcript) || []).filter(x => x.status !== "PASSED" && x.grade);
    return {bas: l.length ? iki(`Tekrar almanız gereken ${l.length} ders var.`, `You have ${adet(l.length, "course")} to retake.`) : iki("Kaldığınız ders görünmüyor.", "No failed courses on record."),
      satir: l.map(x => `${x.course} (${x.grade})`), git: gorunumeGit("setupbar", "Notlar", "Grades")}; }],
  [/ (bos gun|hangi gun(ler)?(im)? bos|free day|which days?( \S+){0,3} free)/, (q, an, liste) => { if(!liste.length) return KAYDET_CEVABI();
    const bos = [1, 2, 3, 4, 5].filter(g => !liste.some(p => (p.sec.meetings || []).some(m => m.day === g))).map(g => dilde(GUN_TAM[g - 1]));
    return {bas: bos.length ? iki(`Boş gününüz: ${bos.join(", ")}.`, `Free days: ${bos.join(", ")}.`) : iki("Hafta içi her gün dersiniz var.", "You have classes every weekday."), satir: [], git: gorunumeGit("schedSection", "Haftalık program", "Weekly timetable")}; }],
  [/ (bu hafta|this week|(gelecek|onumuzdeki|haftaya) ?(hafta)?|next week)(?= )(?!.* (sirada|next class))/, (q, an, liste) =>
    sinavListesi(liste, an.tarih).length ? haftaCevabi(/ (gelecek|onumuzdeki|haftaya|next)/.test(q) ? 1 : 0, an, liste) : KAYDET_CEVABI()],
  [/ (sirada|sonraki ders|simdi|su an|next (class|lecture)|right now|nerede(?!n)|nereye|where (is|do|am i))/, (q, an, liste) => {
    /* Faz 252 — "kantin nerede": tanınmayan yer sıradaki dersle cevaplanmasın. */
    if(/ (nerede|where)(?= )/.test(q) && q.trim().includes(" ") && !/ (sirada\S*|sonraki|simdi|su an|ders\S*|sinif\S*|gid\S*|next|now|class\S*|lecture|go|am i)(?= )/.test(q)) return null;
    if(!sinavListesi(liste, an.tarih).length) return KAYDET_CEVABI();
    const s = siradakiDers(an, sinavListesi(liste, an.tarih));
    if(!s) return finalCevabi(q, an, liste);
    const yer = dilde(yerParcasi(s.p.sec, s.m)), kod = s.p.cand.course;
    return {bas: s.suruyor ? iki(`Şu an ${kod}, ${yer}; ${saatte(s.m.end)} bitiyor.`, `Now: ${kod}, ${yer}; ends at ${hhmm(s.m.end)}.`)
        : iki(`Sıradaki: ${kod}, ${s.gun === 0 ? "bugün" : s.gun === 1 ? "yarın" : gunluk(gunKodu(s.tarih))} ${hhmm(s.m.start)}, ${yer}.`, `Next: ${kod}, ${s.gun === 0 ? "today" : s.gun === 1 ? "tomorrow" : gunluk(gunKodu(s.tarih))} at ${hhmm(s.m.start)}, ${yer}.`),
      satir: [], git: gorunumeGit("bugunSection", "Bugün", "Today")};
  }],
  [/ (ders|class|lecture|program|schedule|ne var|ne yap|bos muyum|free)/, (q, an, liste) => { const g = soruGunu(q, an);
    return g ? (sinavListesi(liste, an.tarih).length ? gunCevabi(g, an, liste) : KAYDET_CEVABI()) : null; }],
];
/** "çap yapabilir miyim", "yandal için kaç ortalama gerekiyor" */
function capYandalCevabi(q){
  const y = / (yan ?dal|minor)/.test(q), b = DATA.basvuru && DATA.basvuru[y ? "yandal" : "cap"];
  const ad = y ? iki("Yandal", "minor") : iki("ÇAP", "double major");
  const C = (b && b.checks) || [], bilinmeyen = C.filter(c => c.ok !== true && c.ok !== false).length;     // Faz 260: hiçbir koşul ölçülmeden "karşılıyorsunuz" deniyordu
  return b ? {bas: b.eligible && DATA.load && DATA.load.noTranscript ? iki(`${ad} için notlarınız gerekiyor; koşullar şunlar:`, `We need your grades to check the ${ad} requirements:`)
        : b.eligible && bilinmeyen ? iki(`${ad} için araçta denetlenebilen koşulları karşılıyorsunuz; ${bilinmeyen} koşulu siz kontrol edin.`, `You meet the ${ad} requirements the tool can check; check the other ${bilinmeyen} yourself.`)
        : b.eligible ? iki(`${ad} başvuru koşullarını karşılıyorsunuz.`, `You meet the ${ad} requirements.`) : iki(`${ad} başvurusu için eksik koşullar var.`, `You don't meet every ${ad} requirement yet.`),
      satir: (b.checks || []).map(c => `${c.ok ? "✓" : c.ok === false ? "✗" : "–"} ${dilde(c.label)}: ${dilde(c.detail)}`), git: gorunumeGit("basvuruSection", "Başvuru", "Applications")} : null;
}
function bitirmeCevabi(){
  const m = DATA.credits && DATA.credits.milestones;
  if(!m || !m.bitirmeMinCredits) return null;
  return {bas: m.bitirmeReady ? iki("Bitirme çalışması için kredi eşiğini geçtiniz.", "You've passed the credit threshold for the graduation project.")
      : iki(`Bitirme çalışması için ${m.bitirmeMissing} kredi daha gerekiyor.`, `You need ${m.bitirmeMissing} more credits for the graduation project.`),
    satir: [iki(`Eşik ${m.bitirmeMinCredits} kredi.`, `The threshold is ${m.bitirmeMinCredits} credits.`)],
    git: gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA")};
}

/** Soruya cevap: {bas, satir, git?, kod?} ya da null (soru tanınmadı). */
function asistanCevapla(soru, an = SIMDI()){
  soru = devamSozu(soru).ham;                                                     // Faz 297: "peki …"
  const q = ` ${hosgorKatla(soru)} `;
  if(q.trim().length < 3) return null;
  const liste = bugunDersleri();
  const d = soruDersi(q, sinavListesi(liste, an.tarih)), kodlu = d && !d.adiyla;
  const s = kodlu ? sinavDersSorusu(d, q, an, liste) : sinavSorusu(q, an, liste);      // Faz 297
  if(s) return kodlu ? {kod: d.kod, ...s} : s;
  /* Faz 289: "… ekle", "gelmedim". Kayıt günü "derse giremedim" yoklama değil (Faz 314). */
  const is = !(kayitPenceresi(an) && / giremed/.test(q)) && isCevabi(soru, an);
  if(is) return is;
  if(d){
    const y = acikKarsiligi(d.kod), acik = y && {...d, kod: y.course};                // Faz 323
    const acikla = c => ({kod: acik.kod, ...c, satir: [karsilikYazi(d.kod, y), ...(c.satir || [])]});
    for(const [re, fn] of [...KAYIT_DERS_SORULARI, ...DERS_GUNDELIK, ...DERS_SORULARI_ONCE, ...DERS_SORULARI]) if(re.test(q)){
      const a = acik && !DERS_GUNDELIK.some(x => x[1] === fn) ? fn(acik, liste, q) : null, c = a ? acikla(a) : fn(d, liste, q);
      if(c) return {kod: d.kod, ...c};
    }
    /* Yalnız kod yazılmışsa alınabilen ders için bu bir arama; sonuç satırı
       zaten dersi açıyor. Alınamayan ya da geçilmiş derste durumu yazıyoruz. */
    if(!d.adiyla) return TUM_CAND()[d.kod] || d.yok ? null : acik ? acikla(dersAlinirMi(acik, liste)) : dersAlinirMi(d, liste);
    /* Faz 287: addan tahmin edilen ders cevap vermediyse soru dersle ilgili
       değil ("how do I object to a grade" ↔ Object Oriented Programming). */
  }
  for(const [re, fn] of [...KAYIT_SORULARI, ...GUNDELIK_SORULAR, ...VERI_SORULARI, ...DURUM_SORULARI, ...GENEL_SORULAR_ONCE, ...GENEL_SORULAR]) if(re.test(q)){
    const c = fn(q, an, liste);
    if(c) return c.kaydet && kayitsizCevap(q, an) || c;
  }
  return isCevabi(soru, an, true) || yalnizGun(soru, an, liste) || konuDersi(q, String(soru));
}
function asistanHTML(c){
  if(!c) return "";
  return `<div class="asistan" data-cevirme>${c.anla ? `<p class="asanla">${esc(iki("Anladığım soru:", "I read this as:"))} <b>${esc(c.anla)}</b></p>` : ""}<p class="asbas">${esc(c.bas)}</p>${
    (c.satir || []).filter(Boolean).length ? `<ul>${c.satir.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${
    (c.secim || []).length ? `<div class="assecim">${c.secim.map((x, i) => `<button type="button" class="sorucip" data-as-secim="${i}">${esc(x.ad)}</button>`).join("")}</div>` : ""}${
    c.is || c.geri || c.git ? `<div class="asdugme">${c.is ? `<button type="button" class="ghost primary" data-as-is>${esc(c.is.ad)}</button>` : ""}${
      c.geri ? `<button type="button" class="ghost mini" data-as-geri>${esc(iki("Geri al", "Undo"))}</button>` : ""}${
      c.git ? `<button type="button" class="ghost mini" data-as-git>${esc(c.git.ad)}</button>` : ""}</div>` : ""}</div>`;
}

