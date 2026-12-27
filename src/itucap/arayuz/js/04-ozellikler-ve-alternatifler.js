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
/** Dersin kalması mezuniyeti uzatır mı: "risk", "dusuk"; geçilmiş derste boş. */
function zincirRiski(z, kademeSayisi){
  if(!z || !z.ders || z.ders.status === "DONE") return "";
  return z.derinlik + 1 >= kademeSayisi || z.derinlik >= 2 ? "risk" : "dusuk";
}
const ZINCIR_RISKI = {risk: "Mezuniyeti +1 dönem uzatabilir", dusuk: "Doğrudan uzama riski düşük"};
function onsartEtkiGoster(kod){
  const el = $("#zincirEtki");
  if(!el) return;
  if(!kod){ el.hidden = true; el.innerHTML = ""; return; }
  let z = null, grp = null;
  for(const g of [(DATA.tierGroups || [])[tierProgram], ...(DATA.tierGroups || [])].filter(Boolean)){
    const r = typeof tierYonluZincir === "function" ? tierYonluZincir(g.tiers, kod) : null;
    if(r && r.ders){ z = r; grp = g; break; }
  }
  if(!z){ el.hidden = true; el.innerHTML = ""; return; }
  const risk = zincirRiski(z, (grp.tiers || []).length);
  el.hidden = false;
  el.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--sp-2)">
      <div><b class="mono">${esc(kod)}</b>${z.ders.name ? ` · ${esc(z.ders.name)}` : ""}
        ${risk ? `<span class="chip">${ZINCIR_RISKI[risk]}</span>` : ""}</div>
      <button type="button" class="ghost mini" id="zincirEtkiKapat">Kapat</button>
    </div>
    <div class="meta">
      <b>Önce gerekenler (${z.once.length}):</b> ${z.once.length ? z.once.map(esc).join(", ") : "yok"} ·
      <b>Bu dersin açtıkları (${z.sonra.length}):</b> ${z.sonra.length ? z.sonra.slice(0, 10).map(esc).join(", ") + (z.sonra.length > 10 ? ` +${z.sonra.length - 10}` : "") : "yok"}
    </div>
    ${risk ? `<div class="meta">Bu ders ertelenirse veya başarısız olunursa arkasındaki <b>${z.derinlik}</b> kademelik zincir bir sonraki döneme kayar.</div>` : ""}`;
  const kb = $("#zincirEtkiKapat");
  if(kb) kb.addEventListener("click", () => { el.hidden = true; el.innerHTML = ""; });
}

/* --- #5 Devamsızlık risk uyarısı ve bugünkü dersler hızlı işaretleme --- */
function renderDevamRiskSerit(){
  const el = $("#devamRiskSerit");
  if(!el) return;
  if(typeof devamDersleri !== "function" || typeof devamHesap !== "function"){ el.hidden = true; return; }
  /* ★ Faz 243 — kayıtlı programı olan bunu Bugün'de görüyor; programın
     altında ikinci kez durmuyor. */
  if(bugunHazir() || oneriDuruyor()){ el.hidden = true; el.innerHTML = ""; return; }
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
          neredenYer: {bina: binaKoduCikar(once.building), kampus: once.campus},
          nereyeYer: {bina: binaKoduCikar(sonra.building), kampus: sonra.campus},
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

/* Faz 213: Ayazağa ↔ Taşkışla (Taksim) karşılaştırıldı: rome2rio 10.12.2026,
   M2 İTÜ-Ayazağa → Taksim 18 dk tren, kapıdan kapıya ~50 dk (eski metin ~45).
   Öbür satırlar hâlâ ölçülmemiş tahmin; uyarılar "tahmini" diyor ve her
   uyarıda harita servisinin yol tarifi bağlantısı var (01-cekirdek.js). */
const KAMPUS_ULASIM_TABLOSU = {
  "Ayazağa|Gümüşsuyu": [60, "M2 Metro + yürüyüş · ~50 dk"],
  "Ayazağa|Maçka": [60, "M2 Metro + yürüyüş · ~50 dk"],
  "Ayazağa|Taşkışla": [60, "M2 Metro (18 dk) + yürüyüş · ~50 dk"],
  "Gümüşsuyu|Maçka": [30, "yürüyüş · ~20 dk"],
  "Gümüşsuyu|Taşkışla": [20, "Taksim yürüyüş · ~12 dk"],
  "Maçka|Taşkışla": [25, "Maçka Parkı / Teleferik · ~15 dk"],
  "Ayazağa|Tuzla": [120, "Marmaray + M2 Metro · ~110 dk"],
  "Gümüşsuyu|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
  "Maçka|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
  "Taşkışla|Tuzla": [110, "Marmaray + M2 Metro · ~95 dk"],
};
/* ★★ FAZ 223 — AYAZAĞA RİNG SAATLERİ. Kaynak: İTÜ Mobil → Ring → Service
   Hours (kullanıcının 10.12.2026 ekran görüntüleri; hafta içi tarifesi).
   Yalnız yerleşke İÇİ ring; yerleşkeler arası servis değil. Duraklar arası
   süre ve hafta sonu tarifesi ekranlarda yok: hiçbiri uydurulmuyor.
   Dakika gece yarısından; ertesi güne geçen seferler 24×60'ın üstünde.
   KYK ve Arı Kapı için ekranlar 9:30'dan sonra 17:50–23:30'u gösteriyor;
   aradaki gündüz saatleri tablonun üst yarısıyla aynı kabul edildi. */
const RING_GUNDUZ = [9 * 60 + 30];
for(let d = 9 * 60 + 50; d <= 13 * 60 + 10; d += 20) RING_GUNDUZ.push(d);
for(let d = 14 * 60 + 10; d <= 17 * 60 + 50; d += 20) RING_GUNDUZ.push(d);
const RING_AKSAM = ["18:50", "19:10", "19:40", "20:10", "20:40", "21:10", "21:40", "22:10", "22:40", "23:10", "23:30"];
const ringDk = s => { const [h, m] = s.split(":").map(Number); return (h < 5 ? h + 24 : h) * 60 + m; };
const RING_SUREKLI = [7 * 60 + 30, 9 * 60 + 30];   // 07:30–09:30 sürekli ring (dört durakta)
const RING_DURAKLAR = [
  {id: "vadi", ad: "İMKB (Vadi) yurtları", sabah: ["06:30"], gece: ["23:45", "00:45", "01:45"],
   not: "01:45 seferi 02:00'de Kütüphane önündeki durakta."},
  {id: "golet", ad: "Gölet yurtları (MED-B)", sabah: ["06:00", "07:00"], gece: ["00:10", "01:10", "02:07"]},
  {id: "kyk", ad: "KYK Mühendishane yurdu önü", sabah: ["06:00", "07:00"], gece: []},
  {id: "arikapi", ad: "Arı Kapı (metro) önü", sabah: ["06:30"], gece: []},
];
/** Duraktan kalkışlar, dakika (sıralı). Sürekli ring aralığı ayrı (RING_SUREKLI). */
function ringSeferleri(id){
  const d = RING_DURAKLAR.find(x => x.id === id);
  if(!d) return [];
  return [...d.sabah.map(ringDk), ...RING_GUNDUZ, ...RING_AKSAM.map(ringDk), ...d.gece.map(ringDk)]
    .sort((a, b) => a - b);
}
/** `dk`dan (gece yarısından dakika) sonraki `n` kalkış. Sürekli ring
    aralığındaysa {surekli: bitiş} döner. Gece 00:00–04:59 önceki günün
    gece seferlerine bakar. */
function siradakiRing(id, dk, n){
  const an = dk < 5 * 60 ? dk + 24 * 60 : dk;
  if(an >= RING_SUREKLI[0] && an < RING_SUREKLI[1]) return {surekli: RING_SUREKLI[1], seferler: []};
  return {surekli: 0, seferler: ringSeferleri(id).filter(s => s >= an).slice(0, n || 3)};
}
/** Ders başlangıcından en az `pay` dk önceki son kalkış (yoksa null). */
function dersOncesiRing(id, baslangic, pay){
  const sinir = baslangic - pay;
  if(sinir >= RING_SUREKLI[0] && sinir <= RING_SUREKLI[1]) return {surekli: true, dk: sinir};
  const l = ringSeferleri(id).filter(s => s <= sinir);
  return l.length ? {surekli: false, dk: l[l.length - 1]} : null;
}
const ringSaat = dk => hhmm(dk % (24 * 60));
const RING_PAY_DK = 15;
function ringDialog(){
  let durak = localStorage_get("ringDurak") || "";
  if(!RING_DURAKLAR.some(d => d.id === durak)) durak = "arikapi";
  const t = new Date(), gun = ((t.getDay() + 6) % 7) + 1, dk = t.getHours() * 60 + t.getMinutes();
  const ciz = () => {
    const d = RING_DURAKLAR.find(x => x.id === durak);
    const r = siradakiRing(durak, dk, 3);
    const simdi = gun > 5 ? `<p class="note">Bugün hafta sonu: hafta sonu tarifesi bilinmiyor; aşağıdaki saatler hafta içi içindir.</p>` : "";
    const sira = r.surekli ? `<p><b>Şu an sürekli ring</b> <span class="meta">${ringSaat(r.surekli)}'a kadar</span></p>`
      : r.seferler.length ? `<p>Sıradaki seferler: <b class="mono">${r.seferler.map(ringSaat).join(" · ")}</b></p>`
      : `<p class="meta">Bugün bu duraktan başka sefer yok.</p>`;
    const ilk = picks().flatMap(p => p.sec.online ? [] : p.sec.meetings.map(m => ({p, m})))
      .filter(x => x.m.day === gun && x.m.start > dk && /^Ayazağa/.test(x.m.campus || ""))
      .sort((a, b) => a.m.start - b.m.start)[0];
    let ders = "";
    if(ilk && gun <= 5){
      const o = dersOncesiRing(durak, ilk.m.start, RING_PAY_DK);
      ders = `<p>Sıradaki dersiniz <b class="mono">${esc(ilk.p.cand.course)}</b> <span class="mono">${hhmm(ilk.m.start)}</span> · ${
        !o ? "<span>dersten önce bu duraktan sefer yok.</span>"
        : o.surekli ? "<span>o saatte sürekli ring var.</span>"
        : `<span>dersten en az ${RING_PAY_DK} dk önceki son sefer</span> <b class="mono">${ringSaat(o.dk)}</b>`}</p>`;
    }
    const sefer = ringSeferleri(durak);
    return `${simdi}${sira}${ders}
      <details class="ringtablo"><summary>Bütün seferler</summary>
        <p class="mono">${sefer.filter(s => s < RING_SUREKLI[0]).map(ringSaat).join(" · ")}
          · <span>07:30–09:30 sürekli ring</span> · ${sefer.filter(s => s >= RING_SUREKLI[1]).map(ringSaat).join(" · ")}</p>
        <p class="meta">13:10–14:10 öğle molası, 17:50–18:50 akşam molası.</p>
        ${d.not ? `<p class="meta">${esc(d.not)}</p>` : ""}
      </details>`;
  };
  openDialog(`
    <div class="eyebrow">Ayazağa</div>
    <h2>Ring saatleri</h2>
    <label class="field"><span>Durak</span>
      <select id="ringDurak">${RING_DURAKLAR.map(d => `<option value="${d.id}"${d.id === durak ? " selected" : ""}>${esc(d.ad)}</option>`).join("")}</select></label>
    <div id="ringSonuc" aria-live="polite">${ciz()}</div>
    <p class="hint">Kaynak: İTÜ Mobil uygulamasındaki ring tablosu (hafta içi, Aralık 2026). Yalnız Ayazağa yerleşke içi ring. Duraklar arası yolculuk süresi ve hafta sonu tarifesi bilinmiyor; ${RING_PAY_DK} dk pay bir kabuldür. Güncel saatler için İTÜ Mobil esastır.</p>`);
  $("#ringDurak").addEventListener("change", (e) => {
    durak = e.target.value;
    localStorage_set("ringDurak", durak);
    $("#ringSonuc").innerHTML = ciz();
  });
}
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
      if(m.day && m.campus) duz.push({ders, day: m.day, start: m.start, end: m.end, campus: m.campus, building: m.building || ""});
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
          neredenYer: {bina: once.building, kampus: once.campus},
          nereyeYer: {bina: sonra.building, kampus: sonra.campus},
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
  const izlenen = watching();          // Faz 262: `DATA.watch` hiç yoktu, izlenen ders buraya girmiyordu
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
  const ilk = !eski || !eski.map;
  const farklar = (ilk || eski.at === genAt ? [] : kontenjanFarkHesapla(eski.map, simdi, izlenen))
    .filter(f => !YER_HABER.some(x => x.crn === f.crn));             // Faz 262 satırıyla tekrar olmasın
  if(ilk || (eski.at !== genAt && !farklar.length)){
    localStorage_set("kontenjanAnlik", JSON.stringify({at: genAt, map: simdi}));
  }
  if(!farklar.length && !YER_HABER.length){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--sp-2)">
      <b>Kontenjan değişimi (${farklar.length + YER_HABER.length} şube)</b>
      <button type="button" class="ghost mini" id="kfKapat">Tamam</button>
    </div>
    ${yerHaberHTML()}
    ${farklar.slice(0, 6).map(f => `<div class="devamrisksatir">
      <span><b class="mono">${esc(f.course)}</b> <span class="meta mono">CRN ${esc(f.crn)}</span> · ${
        f.tur === "acildi" ? `<b>+${f.simdi} yer açıldı!</b>`
        : f.tur === "artti" ? `+${f.fark} yer (${f.simdi} boş)`
        : `son ${f.simdi} yer kaldı`}</span>
      <button type="button" class="ghost mini" data-kf-ders="${esc(f.course)}">Şubeye bak</button>
    </div>`).join("")}`;
  $("#kfKapat").addEventListener("click", () => {
    localStorage_set("kontenjanAnlik", JSON.stringify({at: genAt, map: simdi}));
    YER_HABER = [];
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
  const finaller = typeof finalSatirlari === "function" ? finalSatirlari(false) : [];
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

/** "2026-12-27T01:49:33" → "27 Aralık 2026, 01:49" (Faz 300). */
const kayitAni = an => {
  const m = /^(\d{4}-\d\d-\d\d)T?\s?(\d\d:\d\d)?/.exec(an || "");
  return m ? `Kaydedildi: ${gunYazi(m[1])} ${m[1].slice(0, 4)}${m[2] ? ", " + m[2] : ""}` : "Kaydedildi";
};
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

  $("#savedWhen").innerHTML = `<span>${esc(kayitAni(DATA.savedPicks.savedAt))}</span>${
    donemYazi() ? `<span>${esc(donemYazi())}</span>` : ""}`;

  let kredi = 0, akts = 0, eksik = 0;
  const sorunlu = kayitSorunlari();                        // Faz 163
  const sorunSatiri = p => sorunlu.filter(x => x.course === p.course)
    .map(x => `<div class="miss">${esc(kayitSorunMetni(x))}</div>`).join("");
  /* ★ FAZ 300 — DERS BAŞINA BİR SATIR. Kart 128 px idi: ad, saat ve düğme alt
     alta; telefonda sekiz ders üç ekran tutuyordu. Artık satırın kendisi dersi
     açıyor, çalışma düğmesi yanında. */
  const calismaBtn = ders => {
    const n = typeof calismaDersOzet === "function" ? calismaDersOzet(ders).dosyaSayisi : 0;
    return `<button type="button" class="ghost mini" data-calisma-ders="${esc(ders)}">Çalışma${n ? ` (${n})` : ""}</button>`;
  };
  const kart = saved.map(p => {
    const hit = findSection(p.course, p.crn);
    if(!hit){ eksik++; return `<div class="savedcard">
      <div class="savedac"><b class="mono">${esc(p.course)}</b><span class="when mono">CRN ${esc(p.crn)}</span></div>${calismaBtn(p.course)}
      ${sorunSatiri(p) || `<div class="miss">şube bu dönemin verisinde bulunmamaktadır</div>`}</div>`; }
    kredi += hit.cand.credits || 0; akts += hit.cand.ects || 0;
    const saat = (hit.sec.meetings || []).map(m =>
      `${DAYS[m.day-1] || "?"} ${hhmm(m.start)}`).join(" · ") || saatsizYazi(hit.sec);
    return `<div class="savedcard ${hit.cand.role === "ANADAL" ? "" : "ikinci"}"
      style="${tonStil(p.course, hit.cand.role)}" ${drOz(p.course, hit.cand.role)}>
      <button type="button" class="savedac" data-kayitli-ders="${esc(p.course)}"><span class="savedad"><b class="mono">${esc(p.course)}</b>
        <span>${esc(hit.cand.name || "")}</span></span>
        <span class="when mono"><span>${esc(saat)}</span><span>CRN ${esc(p.crn)}</span></span></button>${calismaBtn(p.course)}${sorunSatiri(p)}</div>`;
  }).join("");

  $("#savedList").innerHTML = `${planNotuHTML("__ANA__")}
    <div class="savedgrid" style="margin-top:var(--sp-3)">${kart}</div>
    <div class="savedtotals">${saved.length} ders · <b class="mono">${kredi}</b> kredi
      · <b class="mono">${akts}</b> AKTS
      ${eksik ? ` · <b style="color:var(--warn)">${eksik} şube bulunamadı</b>` : ""}</div>`;

  const i = modeIndexFor(saved);
  const uyariKapali = !!(sorunlu.length && LIVE && kayitDenetimKapaliMi(sorunlu));
  $("#savedActions").innerHTML =
    `<button class="ghost primary" id="savedOpen">${currentKey() === savedKey() ? "Programı aç" : "Programa yükle"}</button>
     <button type="button" class="ghost" id="savedDuzenle">Dersleri düzenle</button>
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
  $("#savedDuzenle").addEventListener("click", derslerimDialog);        // Faz 283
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
  $("#savedList").querySelectorAll("[data-kayitli-ders]").forEach(b =>
    b.addEventListener("click", () => addDialog(b.dataset.kayitliDers)));   // Faz 300: programdaysa kendi penceresi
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
      return `<div class="altsatir">
        <div class="altad"><b>${esc(a.name)}</b>${programAnahtari(a.picks) === simdi
          ? ` <span class="chip credit">ızgarada</span>` : ""}
          <span class="meta">${esc(kayitAni(a.savedAt))}</span></div>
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
    mark.textContent = kayitAni(saved.savedAt);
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
  if(yukle) yukle.onclick = derslerimDialog;                 // Faz 283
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

/**
 * Grup üyelerinin ortak dersleri için çakışmasız ve boş kontenjanlı şubeleri sıralar.
 * @param {Array<{cand: any, sec: any}>} benimPicks
 * @param {Array<{ad?: string, bulunan: Array<any>}>} grup
 * @param {Array<any>} adaylar
 */
function grupSubeBul(benimPicks, grup, adaylar){
  const kisiler = grup || [];
  if(!kisiler.length) return [];
  const adayMap = new Map((adaylar || []).map(c => [c.course, c]));
  const cakisirSa = (a, b) => a && b && a.day && b.day && a.day === b.day
    && a.start != null && a.end != null && b.start != null && b.end != null
    && a.start < b.end && b.start < a.end;
  const kisiCakisirMi = (ders, sec, digerDersler) => {
    const ms = (sec && sec.meetings) || [];
    if(!ms.length) return false;
    return digerDersler.some(item => {
      const kod = item.cand ? item.cand.course : item.course;
      if(kod === ders) return false;
      const ims = item.sec ? (item.sec.meetings || []) : (item.meetings || []);
      return ms.some(m => ims.some(n => cakisirSa(m, n)));
    });
  };
  /** @type {Array<any>} */
  const sonuclar = [];
  (benimPicks || []).forEach(p => {
    const kod = p.cand && p.cand.course;
    if(!kod) return;
    const alanlar = kisiler.filter(g => (g.bulunan || []).some(x => x.course === kod));
    if(!alanlar.length) return;
    const cand = adayMap.get(kod) || p.cand;
    const uygunlar = (cand.sections || []).map(s => {
      const cap = Number(s.capacity) || 0;
      const free = Math.max(0, cap - (Number(s.enrolled) || 0));
      const benimCakis = kisiCakisirMi(kod, s, benimPicks);
      const arkCakis = alanlar.some(g => kisiCakisirMi(kod, s, g.bulunan || []));
      const kendimOnda = p.sec && p.sec.crn === s.crn;
      const gerekliYer = (kendimOnda ? 0 : 1) + alanlar.filter(g =>
        !(g.bulunan || []).some(x => x.course === kod && x.crn === s.crn)).length;
      const yerYeter = !cap || free >= gerekliYer;
      const fitsAll = !benimCakis && !arkCakis && yerYeter;
      return {
        crn: s.crn,
        capacity: cap,
        free,
        meetings: s.meetings || [],
        online: !!s.online,
        fitsAll,
        yerYeter,
        benimCakis,
        arkCakis,
        gerekliYer,
      };
    }).filter(s => s.fitsAll).sort((a, b) => b.free - a.free);
    sonuclar.push({
      course: kod,
      name: (cand && cand.name) || "",
      friendCount: alanlar.length,
      allMatch: alanlar.length === kisiler.length,
      sections: uygunlar,
    });
  });
  return sonuclar.sort((a, b) => (b.allMatch ? 1 : 0) - (a.allMatch ? 1 : 0) || b.friendCount - a.friendCount);
}

function _grupOneriHTML(benimPicks, grup, adaylar){
  const oneriler = grupSubeBul(benimPicks, grup, adaylar);
  if(!oneriler.length) return "";
  const satirlar = oneriler.map(o => {
    const s = o.sections[0];
    if(!s) return `<li><b class="mono">${esc(o.course)}</b> <span class="meta">— grup için uygun boş şube bulunamadı</span></li>`;
    const saatYazi = (s.meetings || []).filter(m => m.day && m.start != null)
      .map(m => `${GUNAD[m.day - 1]} ${hhmm(m.start)}–${hhmm(m.end)}`).join(", ") || "saat yok";
    const yerYazi = s.capacity ? `${s.free} boş yer` : "kontenjan bilgisi yok";
    const aktifAyni = benimPicks.some(p => p.cand.course === o.course && p.sec.crn === s.crn);
    return `<li><b class="mono">${esc(o.course)}</b> <span class="meta">CRN ${esc(s.crn)} · ${esc(saatYazi)} · ${esc(yerYazi)}</span> ${
      aktifAyni ? `<span class="chip ok">programınızda</span>`
      : `<button type="button" class="ghost mini" data-arkgec="${esc(o.course)}" data-crn="${esc(s.crn)}">Bu şubeye geç</button>`}</li>`;
  }).join("");
  return `<div class="arkgrup"><h4>Ortak şube önerileri</h4><ul class="arkliste">${satirlar}</ul></div>`;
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
    ${_grupOneriHTML(ps, [{ad: "Arkadaş", bulunan}], (typeof M === "function" && M().candidates) || [])}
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
    ${_grupOneriHTML(ps, grup, (typeof M === "function" && M().candidates) || [])}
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
   ★ Kullanıcı isteği 23.08.2026. Faz 283'ten beri penceresi "Bu dönem
   aldığınız dersler" (`10l-derslerim.js`); burada yalnız şubeyi ızgaraya
   koyan kısım var, bağlantıdan açılış (`#crn=`) da onu kullanıyor.
   ⚠️ Planında OLMAYAN ders de yükleniyor ('plan dışı' etiketiyle). Gizleseydik
   kullanıcı gerçek programını göremezdi — serbest seçmeli, ortak zorunlu ya da
   başka bir bölümden alınan ders de kayıtta olabiliyor. */
/* Bulunan şubeleri aday havuzuna ENJEKTE edip seçime alıyor.
   Havuza koymadan `sel`e yazmak işe yaramaz: ızgara `CAND` üzerinden
   çiziliyor ve bilmediği dersi gösteremez. */
/* Şubeleri havuza yazar ve dersin aday nesnesini döndürür.
   ⚠️ Aday havuzuna da (`M().candidates`) giriyor: yalnız `CAND`'a yazmak
   ızgarayı doldururdu ama ders aday tablosunda görünmezdi ve "nereden
   geldi bu" sorusunu cevapsız bırakırdı. */
function subeNesnesi(x){
  return {crn: x.crn, capacity: x.capacity, enrolled: x.enrolled,
                 free: Math.max(0, (x.capacity||0) - (x.enrolled||0)),
                 instructor: x.instructor || "", online: !!x.online,
                 sinav: x.sinav || null,                       /* Faz 111 */
                 finals: x.finals || [],                       /* Faz 150 */
                 meetings: (x.meetings || []).map(m => ({
                   day: m.day, start: m.start, end: m.end,
                   building: m.building, room: m.room || "", campus: m.campus}))};
}
function havuzDisiAday(x, sec, neden){
  return {course: x.course, name: x.name, altName: x.altName || "",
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
                        : x.denkOf ? `${x.denkOf} yerine (resmî denklik)` : neden || "CRN ile eklendi"],
              sections: [sec]};
}
/* ★★ FAZ 283 — KAYDEDİLEN DERS KAYBOLUYORDU. Kaydedilen şube yalnız öneri
   havuzunda aranıyor; motorun önermediği ders (plan dışı seçmeli, önşartı
   eksik görünen, tekrar alınan) kaydedilir kaydedilmez düşüyor, hepsi
   böyleyse ızgaraya, Bugün'e, finallere ve devama motorun önerisi
   geliyordu. Sunucu bu şubeleri `savedSections` ile veriyor; kip seçilmeden
   ÖNCE havuza katılıyorlar. Dersi bir kip tanıyorsa yalnız o kipe: "bu kipte
   yok" notu (Faz 49) kaybolmasın. */
function kayitliSubeleriKat(){
  (DATA.savedSections || []).forEach(x => {
    const sec = subeNesnesi(x), yeni = havuzDisiAday(x, sec, "kaydettiğiniz programda");
    const taniyan = MODES.map(m => (m.candidates = m.candidates || []).find(y => y.course === x.course)).filter(Boolean);
    if(!taniyan.length) MODES.forEach(m => m.candidates.push(yeni));
    new Set(taniyan).forEach(c => {
      if(!(c.sections = c.sections || []).some(s => s.crn === x.crn)) c.sections.push(sec);
    });
  });
}
function injectSections(bulunan){
  const dokunulan = [];
  bulunan.forEach(x => {
    const sec = subeNesnesi(x);
    let cand = CAND[x.course];
    if(cand){
      if(!cand.sections.some(s => s.crn === x.crn)) cand.sections.push(sec);
    }else{
      cand = havuzDisiAday(x, sec, "");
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
    <div class="meta" style="margin-top:6px">Konusuna göre aramak için (örn. "makine öğrenmesi"):
      <button type="button" class="ghost mini" id="katKonu">Konuya göre ara</button></div>
    <div id="katSonuc" style="margin-top:10px"></div>`);
  $("#katKonu").addEventListener("click", () => konuAramaDialog($("#katQ").value.trim()));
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
            it.role === "PLAN_DISI" ? "plan dışı" : rolYazi(it.role)}</span>${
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

/** `hedef`: durum yazılacak kutu (Faz 209 konu araması kendi kutusunu verir). */
async function katalogEkle(course, hedef){
  const kutu = hedef || $("#katSonuc");
  kutu.innerHTML = `<div class="empty">şubeler getiriliyor…</div>`;
  try{
    const r = await api("/api/ders", {course});
    const bulunan = (r.crn || {}).found || [];
    if(!bulunan.length){
      kutu.innerHTML = `<div class="empty">bu dersin açık şubesi bulunmamaktadır</div>`;
      return;
    }
    injectSections(bulunan);
    renderCandFilters(); renderCandidates();
    $("#detail").close();
    addDialog(course);            /* şube seçimi normal akışla */
  }catch(err){
    kutu.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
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
const AKADEMIK_TAKVIM = __AKADEMIK_TAKVIM__;
/* Kayıt ve ilan tarihleri (bir sonraki kayıt dönemi için "Kayıt günü"nde). */
const KAYIT_TAKVIMI = __KAYIT_TAKVIMI__;
/* ★ Faz 286 — kayıt dışındaki resmî tarihler: [baş, son, ad, tür]. */
const DIGER_TAKVIM = __DIGER_TAKVIM__;
/** Akademik takvimdeki bütün tatiller, sırayla: [baş, son, ad]. */
const TATILLER = [...Object.values(AKADEMIK_TAKVIM).flatMap(t => t.tatil || []), ...DIGER_TAKVIM.filter(x => x[3] === "tatil")]
  .sort((a, b) => a[0].localeCompare(b[0]));
/** Güz ve bahar dönemleri. Yaz okulu herkesin sıradaki dönemi değil. */
const ASIL_DONEMLER = Object.entries(AKADEMIK_TAKVIM).filter(([t]) => t.slice(4) !== "30").sort();
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
               "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/* "1 Şubat'ta", "28 Eylül'de" (Faz 253; hepsi 'de yazılıyordu). */
const AY_EKI = ["ta", "ta", "ta", "da", "ta", "da", "da", "ta", "de", "de", "da", "ta"];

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
  if(k < t.bas) return {tur: "once", metin: `Dönem ${gunYazi(t.bas)}'${AY_EKI[tarihG(t.bas).getMonth()]} başlıyor`};
  const tatil = t.tatil.find(([a, b]) => a <= k && k <= b);
  if(tatil && k <= t.son) return {tur: "tatil", metin: `${tatil[2][0].toLocaleUpperCase("tr") + tatil[2].slice(1)} (${aralikYazi(tatil[0], tatil[1])}): ders yok`};
  if(k <= t.son) return {tur: "ders"};
  if(k < t.final[0]) return {tur: "bitti", metin: `Dersler bitti; finaller ${aralikYazi(t.final[0], t.final[1])}`};
  if(k <= t.final[1]) return {tur: "final", metin: `Final dönemi (${aralikYazi(t.final[0], t.final[1])}): haftalık ders yok`};
  return {tur: "sonra", metin: "Dönem sona erdi"};
}

/** Bugünden sonraki ilk `n` kayıt ve ödeme tarihi (ücreti ödenmeyen kayıt
    yenilenmiş sayılmıyor: Yönetmelik madde 7). */
function yaklasanKayitTarihleri(bugun, n = 4){
  const k = gunKodu(bugun);
  return [...KAYIT_TAKVIMI, ...DIGER_TAKVIM.filter(x => x[3] === "ucret")].filter(([, b]) => b >= k)
    .sort((a, b) => a[0].localeCompare(b[0])).slice(0, n);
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
  DIGER_TAKVIM.forEach(([a, b, ad, tur]) => {
    if(b >= k) ekle(`diger-${tur}`, a, b, ad, tur === "ucret" || tur === "yaz");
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
  void dosyaKaydet(blob, "ders-programi.ics");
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
  const fark = Math.round((new Date(iso + "T00:00:00").getTime() - new Date(b).getTime()) / 86400000);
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

