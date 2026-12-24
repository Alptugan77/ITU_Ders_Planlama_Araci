/* ★★ FAZ 271 — TEMA SEÇİMİ (kullanıcı 24.12.2026: üç temanın üçü de yapılsın,
   aralarında seçim olsun; "arı should be the default").

   Tema = `<html data-tasarim>`: jetonlar `tasarim.py`de, kurallar
   `arayuz/tema/<id>.css`te. Açık/koyu ayrı bir seçim (`data-theme`) ve her
   temada çalışır. `<head>`teki betik kayıtlı seçimi boyamadan önce yazar;
   burası pencere, anında uygulama ve temaya göre değişen ilerleme çizimi. */

/** Temayı uygular. Tanınmayan ad (bozuk ya da ileri sürümden kayıt) → varsayılan. */
function tasarimUygula(id){
  const yeni = TASARIMLAR.some(t => t.id === id) ? id : TASARIM_VARSAYILAN;
  document.documentElement.setAttribute("data-tasarim", yeni);
  temaRenginiUygula();
  if(DATA && DATA.panels) renderPanels();          // ilerleme çizimi temaya ait
}
function tasarimSec(id){
  localStorage_set("tasarim", id);
  tasarimUygula(id);
}
/** "" = telefonun/bilgisayarın ayarına göre. */
function duzenSec(d){
  const kok = document.documentElement;
  if(d) kok.setAttribute("data-theme", d); else kok.removeAttribute("data-theme");
  localStorage_set("tema", d);
  temaRenginiUygula();
}
function koyuMu(){
  const t = document.documentElement.getAttribute("data-theme");
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

/* Kart resmi: temanın KENDİ renkleriyle küçük bir ekran (üst çubuk, "şimdi"
   kartı, iki ders) ve temanın imzası. Ekran görüntüsü değil: renk değişince
   resim eskimesin. */
const TEMA_IMZA = {
  ari: r => ["anadal", "vurgu", "hucre"].map((k, i) => petekGozu(76 + i * 17.4, 33, 9, r[k], r["border-strong"])).join(""),
  klasik: r => `<rect x="72" y="30" width="40" height="4" rx="2" fill="${r["border-strong"]}"/><rect x="72" y="30" width="24" height="4" rx="2" fill="${r.anadal}"/>`,
};
function petekGozu(x, y, b, dolgu, cizgi){
  const n = [0, 1, 2, 3, 4, 5].map(a => `${(x + b * Math.sin(a * Math.PI / 3)).toFixed(1)},${(y - b * Math.cos(a * Math.PI / 3)).toFixed(1)}`);
  return `<polygon points="${n.join(" ")}" fill="${dolgu}" stroke="${cizgi}" stroke-width=".6"/>`;
}
function temaResmi(t){
  const r = koyuMu() ? t.gece : t.gunduz, kose = t.id === "klasik" ? 3 : 6;
  return `<svg viewBox="0 0 120 76" aria-hidden="true" focusable="false"><rect width="120" height="76" fill="${r.ground}"/>
    <rect width="120" height="15" fill="${r.ust}"/><rect x="8" y="6" width="30" height="4" rx="2" fill="${r.ink}" opacity=".75"/>
    <rect x="8" y="22" width="56" height="22" rx="${kose}" fill="${r.levha}" stroke="${r["border-strong"]}" stroke-width=".5"/>
    <rect x="14" y="28" width="26" height="4" rx="2" fill="${r.ink}" opacity=".75"/>
    ${(TEMA_IMZA[t.id] || (() => ""))(r)}
    <rect x="8" y="51" width="50" height="17" rx="${kose}" fill="${r["anadal-soft"]}"/><rect x="62" y="51" width="50" height="17" rx="${kose}" fill="${r["cap-soft"]}"/>
    <rect x="14" y="57" width="20" height="4" rx="2" fill="${r.anadal}"/><rect x="68" y="57" width="20" height="4" rx="2" fill="${r.cap}"/></svg>`;
}
function temaPenceresi(){
  const dlg = $("#temaDlg");
  const ciz = () => {
    const secili = tasarimAdi(), duzen = localStorage_get("tema") || "";
    const odak = /** @type {any} */ (document.activeElement), odakId = odak && odak.dataset ? odak.dataset.tema : "";
    $("#temaKartlar").innerHTML = TASARIMLAR.map(t => `<button type="button" class="temakart" data-tema="${t.id}"
        aria-pressed="${t.id === secili}">${temaResmi(t)}<b>${esc(t.ad)}</b><span>${esc(t.tanim)}</span></button>`).join("");
    if(odakId){ const b = $(`#temaKartlar [data-tema="${odakId}"]`); if(b) b.focus(); }
    $("#temaDuzen").querySelectorAll("button").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.duzen === (["light", "dark"].includes(duzen) ? duzen : ""))));
  };
  if(!dlg.dataset.bagli){
    dlg.dataset.bagli = "1";
    $("#temaKartlar").addEventListener("click", ev => {
      const b = /** @type {any} */ (ev.target).closest("[data-tema]");
      if(b){ b.focus(); tasarimSec(b.dataset.tema); ciz(); }
    });
    $("#temaDuzen").addEventListener("click", ev => {
      const b = /** @type {any} */ (ev.target).closest("[data-duzen]");
      if(b){ duzenSec(b.dataset.duzen); ciz(); }
    });
    $("#temaRenkler").addEventListener("click", () => { dlg.close(); renkPenceresi(); });
    dlg.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dlg.close()));
  }
  ciz();
  pencereAdiVer(dlg);
  dlg.showModal();
}

/* ---------- ilerleme çizimi ----------
   Kartın yazdığı üç sayının (tamam, bu dönem, kalan) resmi; her tema kendi
   nesnesiyle çizer, klasik çizmez (ölçek çubuğu kalır). Sayılar kartta yazılı
   olduğu için resim ekran okuyucuya kapalı, altındaki anahtar açık. */
const cizimSinifi = (i, tamam, bu) => i < tamam ? "cz-tamam" : i < tamam + bu ? "cz-bu" : "cz-kalan";
const ILERLEME_CIZIM = {
  /* Petek: planın her yuvası bir göz. */
  ari(tamam, bu, hepsi){
    const genis = matchMedia("(min-width:701px)").matches, b = hepsi > 20 ? 21 : 26, en = b * Math.sqrt(3);
    const kol = Math.max(3, Math.floor(((genis ? 430 : 310) - en / 2) / en));
    let s = "";
    for(let i = 0; i < hepsi; i++){
      const satir = Math.floor(i / kol), x = en / 2 + (i % kol) * en + (satir % 2 ? en / 2 : 0) + 1, y = b + satir * b * 1.5 + 1;
      const n = [0, 1, 2, 3, 4, 5].map(a => `${(x + (b - 1.6) * Math.sin(a * Math.PI / 3)).toFixed(1)},${(y - (b - 1.6) * Math.cos(a * Math.PI / 3)).toFixed(1)}`);
      s += `<polygon class="${cizimSinifi(i, tamam, bu)}" points="${n.join(" ")}"/>`;
    }
    const satir = Math.ceil(hepsi / kol);
    return [Math.ceil(Math.min(hepsi, kol) * en + (satir > 1 ? en / 2 : 0) + 2), Math.ceil(b * 2 + (satir - 1) * b * 1.5 + 2), s];
  },
};
function ilerlemeCizimi(p, plan){
  const ciz = ILERLEME_CIZIM[tasarimAdi()], hepsi = p.slotsTotal || 0;
  if(!ciz || !hepsi) return "";
  const tamam = Math.min(p.slotsDone, hepsi), bu = Math.min(plan.slots || 0, hepsi - tamam), kalan = hepsi - tamam - bu;
  const sonuc = ciz(tamam, bu, hepsi, p);
  if(!sonuc) return "";
  const [en, boy, s] = sonuc;
  return `<div class="cizim"><svg viewBox="0 0 ${en} ${boy}" width="${en}" height="${boy}" aria-hidden="true" focusable="false">${s}</svg>
    <div class="cizimanahtar"><span class="cz-tamam">${tamam} tamam</span>${bu ? `<span class="cz-bu">${bu} bu dönem</span>` : ""}<span class="cz-kalan">${kalan} kalan</span></div></div>`;
}
