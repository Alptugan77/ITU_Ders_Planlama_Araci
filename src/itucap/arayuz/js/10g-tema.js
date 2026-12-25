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
  hat: r => `<path d="M74 33H112" stroke="${r.anadal}" stroke-width="4"/>${[74, 93, 112].map((x, i) =>
    `<circle cx="${x}" cy="33" r="${i === 1 ? 6 : 4.5}" fill="${i === 1 ? r.nokta : r.ground}" stroke="${i === 1 ? r.ink : r.anadal}" stroke-width="2.5"/>`).join("")}`,
  defter: r => `<rect x="11" y="25" width="34" height="10" rx="2" fill="${r.vurgu}"/><rect x="14" y="28" width="26" height="4" rx="2" fill="${r["vurgu-ink"]}"/>${
    [78, 85, 92, 99].map(x => `<path d="M${x} 24l1 18" stroke="${r.anadal}" stroke-width="2.4" stroke-linecap="round"/>`).join("")}<path d="M73 39l33-13" stroke="${r.anadal}" stroke-width="2.4" stroke-linecap="round"/>`,
  teknik: r => `<circle cx="92" cy="33" r="10" fill="none" stroke="${r["border-strong"]}" stroke-width="4" stroke-dasharray="2.6 1.3"/><path d="M92 23A10 10 0 1 1 82.6 36.4" fill="none" stroke="${r.ink}" stroke-width="4" stroke-dasharray="2.6 1.3"/>`,
  klasik: r => `<rect x="72" y="30" width="40" height="4" rx="2" fill="${r["border-strong"]}"/><rect x="72" y="30" width="24" height="4" rx="2" fill="${r.anadal}"/>`,
};
function petekGozu(x, y, b, dolgu, cizgi){
  const n = [0, 1, 2, 3, 4, 5].map(a => `${(x + b * Math.sin(a * Math.PI / 3)).toFixed(1)},${(y - b * Math.cos(a * Math.PI / 3)).toFixed(1)}`);
  return `<polygon points="${n.join(" ")}" fill="${dolgu}" stroke="${cizgi}" stroke-width=".6"/>`;
}
function temaResmi(t){
  const r = koyuMu() ? t.gece : t.gunduz, kose = t.id === "ari" ? 6 : ["defter", "teknik"].includes(t.id) ? 1.5 : 3;
  const kareli = ["defter", "teknik"].includes(t.id) ? `<path d="${[20, 30, 40, 50, 60, 70].map(y => `M0 ${y}.5H120`).join("")}${
    Array.from({length: 12}, (_, i) => `M${i * 10 + 5}.5 15V76`).join("")}" stroke="${r.desen}"/>` : "";
  return `<svg viewBox="0 0 120 76" aria-hidden="true" focusable="false"><rect width="120" height="76" fill="${r.ground}"/>${kareli}
    <rect width="120" height="15" fill="${r.ust}"/><rect x="8" y="6" width="30" height="4" rx="2" fill="${r["ust-ink"]}" opacity=".85"/>
    <rect x="8" y="22" width="56" height="22" rx="${kose}" fill="${r.levha}" stroke="${r["border-strong"]}" stroke-width=".5"/>
    <rect x="14" y="28" width="26" height="4" rx="2" fill="${r["levha-ink"]}" opacity=".85"/>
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
  const secili = /** @type {any} */ ($('#temaKartlar [aria-pressed="true"]'));
  if(secili) secili.focus({preventScroll: true});   // klavye seçili temadan başlasın, ilk karttan değil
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
  /* Hat: her yuva bir durak. Dönemleri belli planda hattı dönem şeridi çiziyor
     (`.dnmler`), aynı şeyi iki kez göstermeyelim. */
  hat(tamam, bu, hepsi, p){
    if((p.terms || []).length || hepsi < 2) return null;
    const W = matchMedia("(min-width:701px)").matches ? 440 : 310, a = 12, ara = (W - 2 * a) / (hepsi - 1);
    const x = i => (a + i * ara).toFixed(1), yol = (sinif, n) => n > 1 ? `<path class="${sinif}" d="M${a} 14H${x(n - 1)}"/>` : "";
    let s = yol("yol-kalan", hepsi) + yol("yol-bu", tamam + bu) + yol("yol-tamam", tamam);
    for(let i = 0; i < hepsi; i++)
      s += `<circle class="${cizimSinifi(i, tamam, bu)}" cx="${x(i)}" cy="14" r="${Math.min(9, ara * .36).toFixed(1)}"/>`;
    return [W, 28, s];
  },
  /* Defter: beşer beşer çetele. Eğrilik sıra numarasından: her çizimde aynı. */
  defter(tamam, bu, hepsi){
    const W = matchMedia("(min-width:701px)").matches ? 440 : 320, H = 34, ad = 11;
    let s = "", x0 = 6, y = 6;
    for(let i = 0; i < hepsi; i += 5){
      const en = 5 * ad;
      if(x0 + en > W){ x0 = 6; y += H + 16; }
      for(let k = 0; k < Math.min(5, hepsi - i); k++){
        const sinif = cizimSinifi(i + k, tamam, bu), e = ((i * 7 + k * 5) % 5) - 2;
        s += k < 4 ? `<path class="${sinif}" d="M${x0 + k * ad + 2} ${(y + 1 + e * .4).toFixed(1)}q${(e * .7).toFixed(1)} ${H / 2} ${(-e * .5).toFixed(1)} ${(H - e * .6).toFixed(1)}"/>`
                   : `<path class="${sinif}" d="M${x0 - 4} ${y + H - 5}q${2.2 * ad} ${(-H * .42).toFixed(1)} ${4.4 * ad} ${(-H * .72).toFixed(1)}"/>`;
      }
      x0 += en + 10;
    }
    return [W, y + H + 6, s];
  },
  /* Teknik: bir kadran. Planın her yuvası bir bölme; bu dönem taralı. */
  teknik(tamam, bu, hepsi, p){
    const R = 62, r = 46, m = 68, bosluk = hepsi > 40 ? .014 : .022, n = a => [Math.sin(a), -Math.cos(a)];
    const nokta = (a, y) => { const [x, z] = n(a); return `${(m + x * y).toFixed(1)} ${(m + z * y).toFixed(1)}`; }, tara = `tkTara${p.role}`;
    let s = `<defs><pattern id="${tara}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="tktara" width="1.6" height="4"/></pattern></defs>`;
    for(let i = 0; i < hepsi; i++){
      const a = (i / hepsi) * 2 * Math.PI + bosluk, b = ((i + 1) / hepsi) * 2 * Math.PI - bosluk;
      const sinif = cizimSinifi(i, tamam, bu);
      s += `<path class="${sinif}"${sinif === "cz-bu" ? ` style="fill:url(#${tara})"` : ""} d="M${nokta(a, R)}A${R} ${R} 0 0 1 ${nokta(b, R)}L${nokta(b, r)}A${r} ${r} 0 0 0 ${nokta(a, r)}Z"/>`;
    }
    return [2 * m, 2 * m, `${s}<text x="${m}" y="${m + 3}" text-anchor="middle" class="tksayi">${tamam}</text><text x="${m}" y="${m + 19}" text-anchor="middle" class="tkalt">/ ${hepsi}</text>`];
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
