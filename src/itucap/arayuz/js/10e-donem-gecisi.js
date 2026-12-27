/* ★★ FAZ 253 — DÖNEM GEÇİŞİ. Bahar programı 4 Ocak'ta ilan ediliyor ve
   katalog o gün bahara geçiyor; güz finalleri ise 17 Ocak'a kadar sürüyor.
   Her görünüm yalnız aktif döneme baktığı için o gün sınav günleri, yerleri,
   geri sayım, çalışma planı ve haftalık çalışma notları ekrandan kalkıyordu.

   · Önceki dönemin KAYDEDİLEN dersleri sınavlarıyla motordan geliyor
     (`DATA.oncekiKayit`, `ui.onceki_kayit`); sınav yerlerini günlük dosya
     tazeliyor (`finalleriIsle`).
   · Şubeleri yeni katalogda yok: buluşma saati boş. Yalnız sınav ve çalışma
     yüzeylerine giriyor; programa, krediye, kayıt günü listesine GİRMİYOR.
   · Finaller (ve ilan edilmiş son sınav) bitince kendiliğinden çekiliyor. */

/** Takvime göre bugün hâlâ süren dönem. Katalog yeni döneme geçmiş olsa bile
    öncekinin finalleri bitene kadar önceki; yoksa aktif dönem. */
function surenDonem(tarih = SIMDI().tarih){
  const k = gunKodu(tarih), aktif = String(DATA.term || "");
  const x = ASIL_DONEMLER.find(([t, tk]) => t < aktif && tk.bas <= k && k <= tk.final[1]);
  return x ? x[0] : aktif;
}
/** Dönemin neresindeyiz: aktif dönemin değil, süren dönemin takvimi. */
const donemEvresi = tarih => takvimDurumu(tarih, surenDonem(tarih));

/** Önceki dönemin finalleri sürerken o dönemin kaydedilen dersleri; yoksa []. */
function oncekiDersler(tarih = SIMDI().tarih){
  const o = DATA.oncekiKayit;
  if(!o || !o.picks || !(String(o.term) < String(DATA.term || ""))) return [];
  const k = gunKodu(tarih);
  if(surenDonem(tarih) !== String(o.term) && !o.picks.some(p => (p.finals || []).some(f => f.date >= k))) return [];
  return o.picks.map(p => ({onceki: true,
    cand: {course: p.course, name: p.name, credits: p.credits, ects: p.ects, role: "ANADAL"},
    sec: {crn: p.crn, meetings: p.meetings || [], finals: p.finals || []}}));      // saatler Faz 303
}
/** Sınavı olabilecek bütün dersler: aktif dönemin kaydı + süren önceki dönem. */
const sinavListesi = (liste, tarih) => liste.some(p => p.onceki) ? liste : [...liste, ...oncekiDersler(tarih)];
/** Bugün görünümünün konuşacağı bir şey var mı? */
const bugunHazir = () => bugunDersleri().length > 0 || oncekiDersler().length > 0;

/* ★★ FAZ 254 — NOTLAR AÇIKLANMADAN PLANLAMA (`ui.varsayim_ozeti`). Notu
   girilmeyen önceki dönem dersleri önerilerde, önşartlarda ve yol
   haritasında geçilmiş sayılıyor. Varsayım, sonucuna bakılan her ekranda
   YAZILI ve oradan değişiyor (hangi görünümler: stil.css `.varsayim`).
   GNO, ilerleme ve mezuniyet denetimi yalnız girilmiş notları sayıyor. */
const varsayilanlar = (gecer) => ((DATA.varsayim && DATA.varsayim.courses) || []).filter(c => c.gecer === gecer);

function renderVarsayim(){
  const el = $("#varsayim");
  if(!el) return;
  const v = DATA.varsayim, heroDuruyor = DATA.onboarding && !localStorage_get("heroKapali");
  el.hidden = !v || heroDuruyor;
  if(el.hidden){ el.innerHTML = ""; return; }
  const kalan = varsayilanlar(false), n = v.courses.length;
  const metin = `<span class="vsmetin">Notu girilmeyen ${n} ders (${esc(v.label)}) önerilerde ${
    kalan.length === n ? "geçilmemiş" : "geçilmiş"} sayılıyor.${kalan.length && kalan.length < n
      ? ` <span>Geçilmemiş sayılan:</span> <b class="mono">${kalan.map(c => esc(c.course)).join(", ")}</b>` : ""}</span>`;
  if(!LIVE){ el.innerHTML = metin; return; }
  el.innerHTML = `<details><summary>${metin} <span class="vsac">Değiştir</span></summary>
    <fieldset class="vsliste"><legend>Geçeceğinizi düşündüğünüz dersler</legend>${v.courses.map(c => `
      <label class="tickbox"><input type="checkbox" data-vs="${esc(c.course)}"${c.gecer ? " checked" : ""}>
        <span><b class="mono">${esc(c.course)}</b>${c.title ? ` <span class="vsad">${esc(c.title)}</span>` : ""}</span></label>`).join("")}</fieldset>
    <p class="vsnot">İşareti kaldırılan ders yeniden önerilir; onu önşart isteyen dersler alınamaz görünür.
      Not girilince bu varsayım kalkar. GNO ve ilerleme etkilenmez.</p>
    <div class="vsdugme"><button type="button" class="ghost primary" id="vsKaydet">Kaydet</button>
      <button type="button" class="ghost" data-dn-ac>Notları gir</button></div></details>`;
  const kaydet = /** @type {HTMLButtonElement} */ (el.querySelector("#vsKaydet"));
  kaydet.addEventListener("click", async () => {
    const secim = /** @type {HTMLInputElement[]} */ ([...el.querySelectorAll("input[data-vs]")]);
    const geri = dugmeMesgul(kaydet, "Kaydediliyor…");
    await bekleBoyansin();
    try{
      applyState(await api("/api/varsayim", {kalan: secim.filter(x => !x.checked).map(x => x.dataset.vs)}));
      say2("öneriler yenilendi");
      const ozet = /** @type {HTMLElement|null} */ (document.querySelector("#varsayim summary"));
      if(ozet) ozet.focus();
    }catch(err){ geri(); hataBildir(kaydet, err); }
  });
}
