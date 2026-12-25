/* ★★ FAZ 288 — ARAMA KUTUSU BÜTÜN KATALOĞU ARIYOR. Ölçüm (25.12.2026,
   gerçek katalog): "termodinamik", "almanca", "operating systems", "BLG 312E"
   için "eşleşen ders bulunamadı" yazıyordu; kutu yalnız öğrencinin kendi
   listesine bakıyordu. Eksik kalan, yazma durunca motordan geliyor:
   · bu dönem açılanlar (`/api/katalog`): tıklayınca şube seçimi;
   · açılmayanlar (`/api/courses`): tıklayınca dersin kısa kartı. */
const PALET_DOLGU = new Set(("ders dersi dersleri dersin dersini kac kredi akts var mi mu yok ne zaman nerede kim kimler hoca hocasi veriyor "
  + "acildi acik acilir acilacak bu donem almak istiyorum alabilir miyim nasil bir hakkinda bilgi "
  + "course courses class classes credits is are there the who teaches when where open offered this term i want to take can about info").split(" "));
/** Yazılandan aranacak söz: CRN, ders kodu ya da soru sözcükleri atılmış ad. */
function paletKatalogSozu(q){
  const {crn, kod} = dersMetniCoz(q);
  if(crn.length) return crn[0];
  if(kod.length) return kod[0];
  const w = q.trim().split(/\s+/).filter(x => !PALET_DOLGU.has(hosgorKatla(x).trim()));
  return w.length > 5 || w.join("").length < 3 ? "" : w.join(" ");
}
/** Palet öğeleri; `tum`daki dersler kendi satırlarıyla (kendi eylemleriyle) döner. */
async function paletKatalogAra(soz, tum){
  const yerel = new Map(tum.map(o => [o.baslik, o])), gorulen = new Set();
  const satir = (kod, grup, alt, eylem) => {
    if(gorulen.has(kod)) return [];
    gorulen.add(kod);
    return [yerel.get(kod) || {disari: true, grup, baslik: kod, alt: alt.filter(Boolean).join(" · "), ara: `${kod} ${alt.join(" ")}`, eylem}];
  };
  const acik = (kod, alt) => satir(kod, "Bu dönem açılan dersler", alt, () => void katalogEkle(kod, $("#paletSonuc")));
  if(/^\d{5}$/.test(soz))
    return (((await api("/api/crn", {crns: [soz]})).crn || {}).found || []).flatMap(x => acik(x.course, [x.name, `CRN ${x.crn}`, x.instructor]));
  const acilan = (((await api("/api/katalog", {q: soz})).katalog || {}).items || []).slice(0, 12)
    .flatMap(x => acik(x.course, [x.name, x.altName !== x.name && x.altName, `${x.credits} kredi`, `${x.sectionCount} şube`]));
  if(acilan.length >= 6) return acilan;
  const hepsi = (await api("/api/courses", {q: soz})).results || [];
  return [...acilan, ...hepsi.flatMap(x => satir(x.code, "Bu dönem açılmayan dersler", [x.name, x.altName !== x.name && x.altName, `${x.credits || 0} kredi`],
    () => dersKartiDialog(x))).slice(0, 6)];
}
/** Bu dönem şubesi olmayan ders: neyi işlediği ve hangi dönemlerde kimin verdiği. */
function dersKartiDialog(x){
  openDialog(`<div class="eyebrow">Bu dönem açılmayan ders</div>
    <h2 class="mono" tabindex="-1" autofocus>${esc(x.code)}</h2>
    <div style="color:var(--ink-2);font-size:var(--fs-md);margin:2px 0 6px">${esc(x.name || "")}</div>
    <div class="meta">${x.credits || 0} kredi · ${x.ects || 0} AKTS</div>
    <div id="dersIcerikKutu" class="dersicerikkutu"></div>
    <div id="gecmisHocaKutu" class="gecmishocakutu"></div>
    <div class="dislinkler">Resmî kaynaklarda: ${disLink("obsProgram", "şube ve kontenjan (OBS Ders Programı)")}
      · ${disLink("obsPlan", "önşart ve ders planı (OBS Ders Planları)")}</div>`);
  void dersIcerikYukle(x.code, $("#dersIcerikKutu"));
  void gecmisHocaYukle({course: x.code, sections: []}, $("#gecmisHocaKutu"));
}
/** Kendi listesiyle katalogdan gelenler tek listede: önce kendi dersleri, gruplar bölünmüyor, tam
    eşleşme varken yazım hatasına yakın olanlar elenmiş oluyor. */
function paletBirlestir(bulunan, katalog, soz){
  /* Yanlış CRN'ye "yakın" CRN önermek başka bir dersi önermek olur. */
  if(!katalog.length) return bulunan.yakin && /^\d{5}$/.test(soz) ? {liste: [], yakin: false} : bulunan;
  const tam = !hosgorSuz(katalog, soz, o => o.ara).yakin;
  const once = bulunan.yakin && tam ? bulunan.liste.filter(o => katalog.includes(o)) : bulunan.liste.slice(0, 24);
  const yeni = katalog.filter(o => !once.includes(o));
  const l = [...once, ...yeni.filter(o => !o.disari), ...yeni.filter(o => o.disari)], sira = [...new Set(l.map(o => o.grup))];
  return {liste: l.sort((a, b) => sira.indexOf(a.grup) - sira.indexOf(b.grup)), yakin: bulunan.yakin && !tam};
}
