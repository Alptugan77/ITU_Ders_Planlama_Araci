/* ★★ FAZ 171 — SİTE İÇİ AYLIK VİZE / ÖDEV / SINAV TAKVİMİ (GG/AA/YYYY). */
let TK_DURUM = {
  yil: new Date().getFullYear(),
  ay: new Date().getMonth(),       // 0..11
  seciliGun: gunKodu(new Date()),  // YYYY-MM-DD
  durumSuz: "yaklasan",            // yaklasan | hepsi | tamam
  turSuz: "",                      // "" | vize | odev | proje | lab | quiz | diger
  dersSuz: "",                     // "" | ders kodu
  duzenleId: null,
};

function tkTakvimOlayHaritasi(){
  const harita = new Map();
  const ekle = (iso, o) => {
    if(!iso) return;
    if(!harita.has(iso)) harita.set(iso, []);
    harita.get(iso).push(o);
  };
  kisiselTarihler().forEach(k => ekle(k.date, {
    kaynak: "kisisel", id: k.id, tur: k.kind || "diger",
    etiket: `${k.course ? k.course + " " : ""}${k.title}`,
    baslik: k.title, course: k.course || "", time: k.time || "",
    place: k.place || "", weight: k.weight || "", note: k.note || "", done: !!k.done,
  }));
  finalSatirlari().forEach(({p, f}) => ekle(f.date, {
    kaynak: "final", tur: "final",
    etiket: `${f.kind === "ek" ? "Ek sınav" : "Final"}: ${p.cand.course}`,
    baslik: `${f.kind === "ek" ? "Ek sınav" : "Final"} — ${p.cand.name || p.cand.course}`,
    course: p.cand.course, time: hhmm(f.start), place: f.place || "",
  }));
  Object.keys(AKADEMIK_TAKVIM).forEach(term => {
    const t = AKADEMIK_TAKVIM[term], sezon = SEZON_AD[term.slice(4)] || "";
    ekle(t.bas, {kaynak: "akademik", tur: "akademik", etiket: `${sezon}: ilk ders`, baslik: `${sezon} dönemi: derslerin ilk günü`});
    ekle(t.son, {kaynak: "akademik", tur: "akademik", etiket: `${sezon}: son ders`, baslik: `${sezon} dönemi: son ders günü`});
    t.tatil.forEach(([a, b, ad]) => {
      for(const d = tarihG(a); d <= tarihG(b); d.setDate(d.getDate() + 1)){
        ekle(gunKodu(d), {kaynak: "tatil", tur: "akademik", etiket: buyukBas(ad), baslik: `${buyukBas(ad)} (ders yok)`});
      }
    });
  });
  KAYIT_TAKVIMI.forEach(([a, , ad]) => ekle(a, {kaynak: "akademik", tur: "akademik", etiket: ad, baslik: ad}));
  DIGER_TAKVIM.forEach(([a, b, ad]) => ekle(a, {kaynak: "akademik", tur: "akademik", etiket: ad, baslik: a === b ? ad : `${ad} (${aralikYazi(a, b)})`}));
  return harita;
}

function renderYaklasanTarihler(){
  const el = $("#yaklasanTarihler");
  if(!el) return;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const bugunIso = gunKodu(bugun);
  const sinir = new Date(bugun); sinir.setDate(sinir.getDate() + 14);
  const sinirIso = gunKodu(sinir);
  const liste = kisiselTarihler().filter(k => !k.done && k.date >= bugunIso && k.date <= sinirIso);
  /* ★ Faz 243 — kayıtlı programı olan bunları Bugün'de görüyor. */
  if(!liste.length || bugunHazir()){ el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `<div class="yaklasanbas">
      <h3 id="yaklasanBaslik">Yaklaşan vize ve teslimler (14 gün)</h3>
      <button type="button" class="ghost mini" id="yaklasanAc">Takvimi aç</button>
    </div>
    <div class="takvimlist">${liste.slice(0, 5).map(k => `<div class="takvimsatir">
      <div><span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
        ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}<span>${esc(k.title)}</span>${
          k.weight ? ` <span class="meta">(%${esc(k.weight)})</span>` : ""}</div>
      <div><span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
        <span class="meta">(${esc(tkKalanGun(k.date, bugun))})</span></div>
    </div>`).join("")}</div>`;
  const ac = $("#yaklasanAc");
  if(ac) ac.addEventListener("click", () => gorunumAc("takvimSection", true));
}

/* ★ FAZ 173 (#9) — Toplu vize / ödev içe aktarma (metin yapıştırma veya CSV/TXT).
   Biçim: Ders, Başlık, GG/AA/YYYY, [Ağırlık%], [SS:DD], [Tür], [Yer]
   Ayırıcı olarak sekme (\t), noktalı virgül (;) veya virgül (,) kabul edilir. */
function topluTakvimTurCoz(s){
  const k = String(s || "").trim().toLocaleLowerCase("tr");
  if(!k) return "";
  if(/^(vize|midterm|sınav|sinav|exam)$/.test(k)) return "vize";
  if(/^(ödev|odev|hw|homework|assignment|teslim)$/.test(k)) return "odev";
  if(/^(proje|project)$/.test(k)) return "proje";
  if(/^(lab|laboratuvar|laboratory)$/.test(k)) return "lab";
  if(/^(quiz|kısa sınav|kisa sinav)$/.test(k)) return "quiz";
  if(/^(diğer|diger|other)$/.test(k)) return "diger";
  return "";
}
function topluTakvimTurTahmin(baslik){
  const k = String(baslik || "").toLocaleLowerCase("tr");
  if(/(proje|project)/.test(k)) return "proje";
  if(/(\blab\b|laboratuvar|laboratory)/.test(k)) return "lab";
  if(/(quiz|kısa\s*sınav|kisa\s*sinav)/.test(k)) return "quiz";
  if(/(ödev|odev|\bhw\b|homework|assignment|teslim)/.test(k)) return "odev";
  if(/(vize|midterm|sınav|sinav|exam|final)/.test(k)) return "vize";
  return "diger";
}
function topluTakvimCoz(metin){
  const satirlar = String(metin || "").split(/\r?\n/);
  const gecerli = [], hatali = [];
  satirlar.forEach((hamSatir, idx) => {
    const ham = hamSatir.trim();
    if(!ham || ham.startsWith("#")) return;
    const ayir = ham.includes("\t") ? "\t" : (ham.includes(";") ? ";" : ",");
    const parcalar = ham.split(ayir).map(p => p.trim().replace(/^["']|["']$/g, "").trim());
    if(idx === 0 && (
      /^(ders|course|kod|code)$/i.test(parcalar[0] || "") ||
      /^(tarih|date)$/i.test(parcalar[2] || "") ||
      /^(tarih|date)$/i.test(parcalar[1] || "")
    )) return;
    let ders = "", baslik = "", tarihHam = "", kalan = [];
    if(parcalar.length >= 3 && dmyToIso(parcalar[2])){
      ders = /^(genel|-)$/i.test(parcalar[0]) ? "" : parcalar[0].toUpperCase().replace(/\s+/g, " ");
      baslik = parcalar[1];
      tarihHam = parcalar[2];
      kalan = parcalar.slice(3);
    }else if(parcalar.length >= 2 && dmyToIso(parcalar[1])){
      baslik = parcalar[0];
      tarihHam = parcalar[1];
      kalan = parcalar.slice(2);
    }else{
      const neden = parcalar.length < 2 ? "En az başlık ve tarih (GG/AA/YYYY) gereklidir"
        : "Tarih GG/AA/YYYY biçiminde okunamadı";
      hatali.push({satir: idx + 1, metin: ham, neden});
      return;
    }
    const iso = dmyToIso(tarihHam);
    if(!baslik || !iso){
      hatali.push({satir: idx + 1, metin: ham, neden: !baslik ? "Başlık boş bırakılamaz" : "Geçersiz tarih"});
      return;
    }
    /** @type {string | number} */
    let agirlik = "";
    let saat = "", tur = "", yer = "";
    kalan.forEach(tok => {
      if(!tok) return;
      const saatM = /^(\d{1,2}):(\d{2})$/.exec(tok);
      if(!saat && saatM){
        const norm = `${saatM[1].padStart(2, "0")}:${saatM[2]}`;
        const g = gecerliSaat(norm);
        if(g){ saat = g; return; }
      }
      const agM = /^%?\s*(\d{1,3}(?:[.,]\d+)?)\s*%?$/.exec(tok);
      if(agirlik === "" && agM){
        const v = Number(agM[1].replace(",", "."));
        if(!Number.isNaN(v) && v >= 0 && v <= 100){ agirlik = v; return; }
      }
      const tCoz = topluTakvimTurCoz(tok);
      if(!tur && tCoz){ tur = tCoz; return; }
      if(!yer) yer = tok;
    });
    gecerli.push({
      course: ders,
      title: baslik,
      date: iso,
      time: saat,
      kind: tur || topluTakvimTurTahmin(baslik),
      weight: agirlik,
      place: yer,
    });
  });
  return {gecerli, hatali};
}

function topluTakvimDialog(){
  const dersSec = tkDersSecenekleri();
  const d1 = dersSec[0] || "BLG 223E", d2 = dersSec[1] || "MAT 271E";
  const ornek = [
    `${d1}, 1. Vize, 14/11/2026, 25%, 10:00, Vize, MED A11`,
    `${d1}, Ödev 1, 25/11/2026, 15%, 23:59, Ödev`,
    `${d2}, Ara Sınav, 20/11/2026, 30%, 14:30, Vize, FEB D201`,
  ].join("\n");
  openDialog(`
    <div class="eyebrow">Toplu içe aktarma</div>
    <div class="basliksatir">
      <h2>Toplu vize / ödev içe aktar</h2>
      ${bilgiDugmeHTML("tkTopluBilgi", "Biçim kılavuzu")}
    </div>
    ${bilgiKutuHTML("tkTopluBilgi", `<p>Her satıra bir kayıt yapıştırın veya CSV / TXT dosyası seçin. Biçim: <code class="mono">Ders, Başlık, GG/AA/YYYY, [Ağırlık%], [SS:DD], [Tür], [Yer]</code>. Virgül, noktalı virgül veya sekme ile ayrılmış tablolar doğrudan okunur.</p>`)}
    <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-2)">
      <label class="ghost mini" style="cursor:pointer;display:inline-flex;align-items:center">
        CSV / TXT dosyası seç
        <input type="file" id="tkTopluDosya" accept=".csv,.txt,.tsv,text/csv,text/plain" hidden>
      </label>
      <button type="button" class="ghost mini" id="tkTopluOrnek">Örnek doldur</button>
    </div>
    <textarea id="tkTopluMetin" rows="6" class="mono" style="width:100%;font-size:var(--fs-sm);padding:var(--sp-3);border:1px solid var(--border);border-radius:var(--r-sm);background:var(--surface);color:var(--ink)"
      aria-label="Toplu vize ve ödev satırları"
      placeholder="${esc(ornek)}"></textarea>
    <label style="display:flex;align-items:center;gap:var(--sp-2);margin-top:var(--sp-2);font-size:var(--fs-sm);color:var(--ink-2)">
      <input type="checkbox" id="tkTopluPuan" checked>
      <span>Ağırlıkları dönem içi puan hesaplayıcıya da aktar</span>
    </label>
    <div id="tkTopluOniz" class="tktopluoniz" hidden></div>
    <div style="margin-top:var(--sp-4);display:flex;gap:var(--sp-2);align-items:center">
      <button type="button" class="ghost primary" id="tkTopluAktar" disabled>İçe aktar (0)</button>
      <span class="meta" id="tkTopluDurum"></span>
    </div>`);
  const alan = $("#tkTopluMetin"), oniz = $("#tkTopluOniz"), aktarBtn = $("#tkTopluAktar"), durum = $("#tkTopluDurum");
  let sonCoz = {gecerli: [], hatali: []};
  const guncelle = () => {
    sonCoz = topluTakvimCoz(alan.value);
    const n = sonCoz.gecerli.length, h = sonCoz.hatali.length;
    aktarBtn.disabled = n === 0;
    aktarBtn.textContent = `İçe aktar (${n})`;
    durum.textContent = (n || h) ? `${n} geçerli kayıt${h ? ` · ${h} hatalı satır` : ""}` : "";
    if(!n && !h){ oniz.hidden = true; oniz.innerHTML = ""; return; }
    oniz.hidden = false;
    oniz.innerHTML = [
      ...sonCoz.gecerli.map(k => `<div class="tktoplusatir">
        <span><span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
          ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}${esc(k.title)}${
            k.weight !== "" ? ` <span class="meta">(%${esc(k.weight)})</span>` : ""}${
            k.place ? ` <span class="meta">· ${esc(k.place)}</span>` : ""}</span>
        <span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
      </div>`),
      ...sonCoz.hatali.map(x => `<div class="tktoplusatir hata">
        <span>Satır ${x.satir}: ${esc(x.neden)}</span>
        <span class="mono">${esc(x.metin.slice(0, 36))}</span>
      </div>`),
    ].join("");
  };
  alan.addEventListener("input", guncelle);
  $("#tkTopluOrnek").addEventListener("click", () => { alan.value = ornek; guncelle(); alan.focus(); });
  $("#tkTopluDosya").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if(!f) return;
    const r = new FileReader();
    r.onload = () => { alan.value = String(r.result || ""); guncelle(); };
    r.readAsText(f, "utf-8");
  });
  aktarBtn.addEventListener("click", () => {
    if(!sonCoz.gecerli.length) return;
    const mevcut = kisiselTarihler();
    const parmak = k => `${k.course || ""}|${(k.title || "").toLocaleLowerCase("tr")}|${k.date}`;
    const varSet = new Set(mevcut.map(parmak));
    let eklenen = 0;
    const yeniler = [];
    sonCoz.gecerli.forEach((k, i) => {
      if(varSet.has(parmak(k))) return;
      varSet.add(parmak(k));
      eklenen++;
      yeniler.push({
        id: "kt_" + Date.now().toString(36) + "_" + i + "_" + Math.random().toString(36).slice(2, 5),
        course: k.course,
        kind: k.kind,
        title: k.title,
        date: k.date,
        time: k.time,
        place: k.place,
        weight: k.weight,
        note: "",
        done: false,
      });
    });
    if(yeniler.length) kisiselTarihKaydet([...mevcut, ...yeniler]);
    if($("#tkTopluPuan").checked){
      const gruplar = new Map();
      sonCoz.gecerli.forEach(k => {
        if(!k.course || k.weight === "" || Number(k.weight) <= 0) return;
        if(!gruplar.has(k.course)) gruplar.set(k.course, []);
        gruplar.get(k.course).push(k);
      });
      if(gruplar.size){
        const tum = donemPuanVerisi();
        gruplar.forEach((ogeler, ders) => {
          const yeniDers = !tum[ders];
          if(yeniDers){
            const bilesenler = ogeler.map(o => ({
              ad: o.title,
              agirlik: Number(o.weight),
              puan: "",
              final: /final/i.test(o.title),
            }));
            const top = bilesenler.reduce((s, b) => s + b.agirlik, 0);
            if(top < 100 && !bilesenler.some(b => b.final)){
              bilesenler.push({ad: "Final", agirlik: Math.round((100 - top) * 10) / 10, puan: "", final: true});
            }
            tum[ders] = {baraj: 40, hedef: 70, bilesenler};
          }else{
            const k = donemPuanDersKaydi(ders, true);
            const adSet = new Set(k.bilesenler.map(b => String(b.ad || "").toLocaleLowerCase("tr")));
            ogeler.forEach(o => {
              const key = o.title.toLocaleLowerCase("tr");
              if(adSet.has(key)) return;
              adSet.add(key);
              k.bilesenler.push({ad: o.title, agirlik: Number(o.weight), puan: "", final: /final/i.test(o.title)});
            });
          }
        });
        donemPuanKaydet();
      }
    }
    if(yeniler.length){
      const ilk = tarihG(yeniler[0].date);
      TK_DURUM.yil = ilk.getFullYear(); TK_DURUM.ay = ilk.getMonth();
      TK_DURUM.seciliGun = yeniler[0].date;
    }
    $("#detail").close();
    renderTakvim(); renderYaklasanTarihler(); renderDonemPuan(); raySayilari();
    say2(eklenen ? `${eklenen} kayıt takvime eklendi` : "Tüm kayıtlar zaten takvimde");
  });
}

function renderTakvim(){
  const kutu = $("#takvimBody");
  if(!kutu) return;
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const bugunIso = gunKodu(bugun);
  const liste = kisiselTarihler();
  const yaklasanSay = liste.filter(k => !k.done && k.date >= bugunIso).length;
  const tamamSay = liste.filter(k => k.done).length;
  const finalSay = finalSatirlari().length;
  const harita = tkTakvimOlayHaritasi();
  const dersSec = tkDersSecenekleri();

  /* Aylık ızgara: Pazartesi başlangıçlı 6 hafta (42 hücre) veya 5 hafta. */
  const y = TK_DURUM.yil, a = TK_DURUM.ay;
  const ayIlk = new Date(y, a, 1);
  const ilkGunHafta = (ayIlk.getDay() + 6) % 7;     // 0=Pzt .. 6=Paz
  const baslangic = new Date(y, a, 1 - ilkGunHafta);
  const aySon = new Date(y, a + 1, 0).getDate();
  const hucreSay = (ilkGunHafta + aySon) > 35 ? 42 : 35;
  const hucreler = [];
  for(let i = 0; i < hucreSay; i++){
    const d = new Date(baslangic); d.setDate(baslangic.getDate() + i);
    const iso = gunKodu(d);
    const dis = d.getMonth() !== a;
    const olaylar = harita.get(iso) || [];
    const tatilMi = olaylar.some(o => o.kaynak === "tatil");
    const sinif = ["tkgun", dis ? "dis" : "", tatilMi ? "tatil" : "",
      iso === bugunIso ? "bugun" : "", iso === TK_DURUM.seciliGun ? "sec" : ""].filter(Boolean).join(" ");
    const gorunen = olaylar.slice(0, 3).map(o => `<span class="tkolay${o.done ? " tamam" : ""}"
      data-tur="${esc(o.tur)}" title="${esc(o.baslik)}">${esc(o.etiket)}</span>`).join("");
    const fazla = olaylar.length > 3 ? `<span class="meta">+${olaylar.length - 3}</span>` : "";
    hucreler.push(`<button type="button" class="${sinif}" data-tkgun="${iso}"
      aria-label="${esc(isoToDmy(iso))}${olaylar.length ? `, ${olaylar.length} etkinlik` : ""}">
      <span class="tkgunno"><span>${d.getDate()}</span>${fazla}</span>
      <span class="tkolaylar">${gorunen}</span>
    </button>`);
  }

  const secOlaylar = harita.get(TK_DURUM.seciliGun) || [];
  const gunDetay = `<div class="tkgundetay">
    <h4><span>Seçili gün: <span class="mono">${esc(isoToDmy(TK_DURUM.seciliGun))}</span></span>
      <span class="meta">${secOlaylar.length ? `${secOlaylar.length} kayıt` : "Kayıt yok"}</span></h4>
    ${secOlaylar.length ? `<div class="takvimlist">${secOlaylar.map(o => `<div class="takvimsatir">
      <div><span class="chip">${esc(o.tur === "final" ? "Final" : o.tur === "akademik" ? "Akademik" : (KISISEL_TUR[o.tur] || "Etkinlik"))}</span>
        ${o.course ? `<b class="mono">${esc(o.course)}</b> · ` : ""}<span>${esc(o.baslik)}</span>${
          o.place ? ` <span class="meta">· ${esc(o.place)}</span>` : ""}${
          o.weight ? ` <span class="meta">· %${esc(o.weight)}</span>` : ""}</div>
      <div class="mono">${esc(o.time || "tüm gün")}</div>
    </div>`).join("")}</div>` : `<div class="meta">Bu güne vize, ödev veya teslim eklemek için sağdaki formu kullanınız.</div>`}
  </div>`;

  const duzenlenen = TK_DURUM.duzenleId ? liste.find(x => x.id === TK_DURUM.duzenleId) : null;
  const varsayilanTarih = isoToDmy(duzenlenen ? duzenlenen.date : (TK_DURUM.seciliGun || bugunIso));

  /* Ajanda süzgeci */
  const suzulen = liste.filter(k => {
    if(TK_DURUM.durumSuz === "yaklasan" && (k.done || k.date < bugunIso)) return false;
    if(TK_DURUM.durumSuz === "tamam" && !k.done) return false;
    if(TK_DURUM.turSuz && k.kind !== TK_DURUM.turSuz) return false;
    if(TK_DURUM.dersSuz && k.course !== TK_DURUM.dersSuz) return false;
    return true;
  });

  const tumDersSuz = [...new Set([...dersSec, ...liste.map(x => x.course).filter(Boolean)])]
    .sort((x, y) => x.localeCompare(y, "tr"));

  const yogun = takvimYogunlukAnalizi([
    ...liste.filter(k => !k.done && k.date >= bugunIso),
    ...finalSatirlari().map(({p, f}) => ({date: f.date, title: `Final: ${p.cand.course}`, course: p.cand.course, kind: "final", done: false})),
  ]);
  const yogunHTML = (yogun.ayniGun.length || yogun.yogunHaftalar.length) ? `<div class="tkyogun" id="tkYogunluk">
    <b>Sınav / teslim yoğunluk uyarısı</b>
    ${yogun.ayniGun.slice(0, 3).map(g => `<div class="tkyogunsatir">
      <span><b class="mono">${esc(isoToDmy(g.date))}</b> — aynı günde <b>${g.ogeler.length}</b> sınav/teslim:
        ${g.ogeler.map(o => esc(o.course || o.title)).join(", ")}</span>
      <button type="button" class="ghost mini" data-tkgun="${esc(g.date)}">Güne git</button>
    </div>`).join("")}
    ${yogun.yogunHaftalar.slice(0, 2).map(w => `<div class="tkyogunsatir">
      <span>Yoğun hafta (<b class="mono">${esc(isoToDmy(w.bas))} – ${esc(isoToDmy(w.son))}</b>):
        <b>${w.sayi}</b> sınav/teslim (${w.dersler.slice(0, 4).map(esc).join(", ")}${w.dersler.length > 4 ? ` +${w.dersler.length - 4}` : ""})</span>
      <button type="button" class="ghost mini" data-tkgun="${esc(w.bas)}">Haftaya git</button>
    </div>`).join("")}
  </div>` : "";

  const ekAcik = !!(duzenlenen && (duzenlenen.place || duzenlenen.weight || duzenlenen.note));
  kutu.innerHTML = `
    <div class="tkust">
      <div class="basliksatir" style="margin-bottom:0">
        <h2>Vize ve teslim takvimi</h2>
        ${bilgiDugmeHTML("tkBilgi", "Takvim açıklaması")}
      </div>
      <div class="tkozet">
        <span class="chip">${yaklasanSay} yaklaşan</span>
        ${tamamSay ? `<span class="chip">${tamamSay} tamamlandı</span>` : ""}
        ${finalSay ? `<span class="chip">${finalSay} final</span>` : ""}
        <button type="button" class="ghost" id="tkTopluBtn">Toplu içe aktar</button>
        <button type="button" class="ghost primary" id="tkIcsBtn">Takvime aktar (.ics)</button>
      </div>
    </div>
    ${bilgiKutuHTML("tkBilgi", `<p class="aciklama">Vize, ödev, proje, lab ve quiz tarihlerinizi <b>GG/AA/YYYY</b> biçiminde ekleyin;
      OBS final sınavları ve İTÜ akademik takvimi aynı takvimde birleşir. Veriler yalnız bu cihazda saklanır.</p>`)}
    ${yogunHTML}
    <div class="tkduzen">
      <div>
        <div class="tkaybas">
          <h3>${esc(TK_AYLAR[a])} ${y}</h3>
          <div class="tkaygezin">
            <button type="button" class="ghost mini" id="tkOnceki" aria-label="Önceki ay">‹ Önceki</button>
            <button type="button" class="ghost mini" id="tkBugun">Bugün</button>
            <button type="button" class="ghost mini" id="tkSonraki" aria-label="Sonraki ay">Sonraki ›</button>
          </div>
        </div>
        <div class="tkizgara" role="group" aria-label="Aylık vize ve teslim takvimi">
          ${TK_HAFTA.map(g => `<div class="tkhafta">${g}</div>`).join("")}
          ${hucreler.join("")}
        </div>
        ${gunDetay}
      </div>
      <div class="tkformkart">
        <h3>${duzenlenen ? "Kaydı düzenle" : "Yeni vize / teslim ekle"}</h3>
        <form id="tkForm">
          <div class="tkformgrid">
            <label>Ders
              <select id="tkDers">
                <option value="">Genel</option>
                ${dersSec.map(c => `<option value="${esc(c)}"${duzenlenen && duzenlenen.course === c ? " selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </label>
            <label>Tür
              <select id="tkTur">
                ${Object.entries(KISISEL_TUR).map(([k, v]) => `<option value="${k}"${(duzenlenen ? duzenlenen.kind : "vize") === k ? " selected" : ""}>${v}</option>`).join("")}
              </select>
            </label>
            <label class="tam">Başlık
              <input type="text" id="tkBaslik" required placeholder="Örn. 1. Vize, Ödev 2, Lab Raporu"
                value="${esc(duzenlenen ? duzenlenen.title : "")}">
            </label>
            <label>Tarih (GG/AA/YYYY)
              <input type="text" id="tkTarih" class="mono" inputmode="numeric" maxlength="10" required
                placeholder="GG/AA/YYYY" value="${esc(varsayilanTarih)}">
              <span class="tkhizlitarih">
                <button type="button" class="ghost mini" data-tkhizli="0">Bugün</button>
                <button type="button" class="ghost mini" data-tkhizli="1">Yarın</button>
                <button type="button" class="ghost mini" data-tkhizli="7">+7 gün</button>
              </span>
            </label>
            <label>Saat (SS:DD)
              <input type="text" id="tkSaat" class="mono" inputmode="numeric" maxlength="5"
                placeholder="Örn. 14:30" value="${esc(duzenlenen ? (duzenlenen.time || "") : "")}">
            </label>
          </div>
          <details class="tkekalan"${ekAcik ? " open" : ""}>
            <summary>Ayrıntılar (yer, ağırlık %, not)</summary>
            <div class="tkformgrid">
              <label>Yer / Derslik
                <input type="text" id="tkYer" placeholder="Örn. MED A11"
                  value="${esc(duzenlenen ? (duzenlenen.place || "") : "")}">
              </label>
              <label>Ağırlık %
                <input type="number" id="tkAgirlik" min="0" max="100" step="1" placeholder="Örn. 20"
                  value="${esc(duzenlenen && duzenlenen.weight ? duzenlenen.weight : "")}">
              </label>
              <label class="tam">Not
                <input type="text" id="tkNot" placeholder="Konu kapsamı, teslim bağlantısı vb."
                  value="${esc(duzenlenen ? (duzenlenen.note || "") : "")}">
              </label>
            </div>
          </details>
          <div id="tkHata" class="tkhata" role="alert" hidden></div>
          <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-3)">
            <button type="submit" class="ghost primary">${duzenlenen ? "Güncelle" : "Ekle"}</button>
            ${duzenlenen ? `<button type="button" class="ghost" id="tkVazgec">Vazgeç</button>` : ""}
          </div>
        </form>
      </div>
    </div>
    <div class="tksuz">
      ${[["yaklasan", "Yaklaşan"], ["hepsi", "Tümü"], ["tamam", "Tamamlanan"]].map(([k, ad]) =>
        `<button type="button" class="ghost mini" data-tkdurum="${k}" aria-pressed="${TK_DURUM.durumSuz === k}">${ad}</button>`).join("")}
      <span class="meta">·</span>
      <button type="button" class="ghost mini" data-tktur="" aria-pressed="${TK_DURUM.turSuz === ""}">Tüm türler</button>
      ${Object.entries(KISISEL_TUR).map(([k, v]) =>
        `<button type="button" class="ghost mini" data-tktur="${k}" aria-pressed="${TK_DURUM.turSuz === k}">${v}</button>`).join("")}
      ${tumDersSuz.length ? `<select id="tkDersSuz" aria-label="Derse göre süz">
        <option value="">Tüm dersler</option>
        ${tumDersSuz.map(c => `<option value="${esc(c)}"${TK_DURUM.dersSuz === c ? " selected" : ""}>${esc(c)}</option>`).join("")}
      </select>` : ""}
    </div>
    <div class="tkajanda" id="tkListe">
      ${suzulen.length ? suzulen.map(k => `<div class="tkkart${k.done ? " tamam" : ""}">
        <div class="tkkartsol">
          <input type="checkbox" data-tktamam="${esc(k.id)}"${k.done ? " checked" : ""}
            aria-label="${esc(k.title)} tamamlandı olarak işaretle">
          <div>
            <div>
              <span class="chip">${esc(KISISEL_TUR[k.kind] || "Etkinlik")}</span>
              ${k.course ? `<b class="mono">${esc(k.course)}</b> · ` : ""}
              <span class="tkbaslik">${esc(k.title)}</span>
              ${k.weight ? `<span class="chip">%${esc(k.weight)}</span>` : ""}
            </div>
            ${k.place || k.note ? `<div class="tknot">${[k.place, k.note].filter(Boolean).map(esc).join(" · ")}</div>` : ""}
          </div>
        </div>
        <div class="tkkartsag">
          <span class="mono">${esc(isoToDmy(k.date))}${k.time ? " " + esc(k.time) : ""}</span>
          <span class="meta">(${esc(tkKalanGun(k.date, bugun))})</span>
          <button type="button" class="ghost mini" data-tkduzenle="${esc(k.id)}">Düzenle</button>
          <button type="button" class="ghost mini" data-tksil="${esc(k.id)}" aria-label="${esc(k.title)} kaydını sil">×</button>
        </div>
      </div>`).join("")
      : `<div class="empty">Bu süzgece uyan vize, ödev veya teslim kaydı bulunmamaktadır.</div>`}
    </div>`;

  const topluBtn = $("#tkTopluBtn");
  if(topluBtn) topluBtn.addEventListener("click", topluTakvimDialog);
  const icsBtn = $("#tkIcsBtn");
  if(icsBtn) icsBtn.addEventListener("click", takvimDialog);
  const onceki = $("#tkOnceki"), sonraki = $("#tkSonraki"), bugBtn = $("#tkBugun");
  if(onceki) onceki.addEventListener("click", () => {
    if(TK_DURUM.ay === 0){ TK_DURUM.ay = 11; TK_DURUM.yil--; } else TK_DURUM.ay--;
    renderTakvim();
  });
  if(sonraki) sonraki.addEventListener("click", () => {
    if(TK_DURUM.ay === 11){ TK_DURUM.ay = 0; TK_DURUM.yil++; } else TK_DURUM.ay++;
    renderTakvim();
  });
  if(bugBtn) bugBtn.addEventListener("click", () => {
    const n = new Date();
    TK_DURUM.yil = n.getFullYear(); TK_DURUM.ay = n.getMonth(); TK_DURUM.seciliGun = gunKodu(n);
    renderTakvim();
  });
  kutu.querySelectorAll("[data-tkgun]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.seciliGun = b.dataset.tkgun;
    const d = tarihG(b.dataset.tkgun);
    TK_DURUM.yil = d.getFullYear(); TK_DURUM.ay = d.getMonth();
    renderTakvim();
  }));
  const tkT = $("#tkTarih"), tkS = $("#tkSaat");
  if(tkT) tkT.addEventListener("input", () => { tkT.value = dmyOtomatikBicim(tkT.value); });
  if(tkS) tkS.addEventListener("input", () => { tkS.value = saatOtomatikBicim(tkS.value); });
  kutu.querySelectorAll("[data-tkhizli]").forEach(b => b.addEventListener("click", () => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + Number(b.dataset.tkhizli || 0));
    if(tkT) tkT.value = isoToDmy(gunKodu(d));
  }));
  const vazgec = $("#tkVazgec");
  if(vazgec) vazgec.addEventListener("click", () => { TK_DURUM.duzenleId = null; renderTakvim(); });
  const form = $("#tkForm");
  if(form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const baslik = ($("#tkBaslik").value || "").trim();
    const iso = dmyToIso($("#tkTarih").value);
    const saatHam = ($("#tkSaat").value || "").trim();
    const saat = gecerliSaat(saatHam);
    const hata = $("#tkHata");
    if(!baslik){
      if(hata){ hata.hidden = false; hata.textContent = "Lütfen bir başlık giriniz."; }
      return;
    }
    if(!iso){
      if(hata){ hata.hidden = false; hata.textContent = "Geçerli bir tarih giriniz (GG/AA/YYYY, örn. 15/11/2026)."; }
      return;
    }
    if(saatHam && !saat){
      if(hata){ hata.hidden = false; hata.textContent = "Saat SS:DD biçiminde olmalıdır (örn. 14:30)."; }
      return;
    }
    const agirlikRaw = ($("#tkAgirlik").value || "").trim();
    const agirlik = agirlikRaw ? Math.max(0, Math.min(100, Number(agirlikRaw))) : "";
    const kayit = {
      id: duzenlenen ? duzenlenen.id : ("kt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6)),
      course: $("#tkDers").value || "",
      kind: $("#tkTur").value || "vize",
      title: baslik,
      date: iso,
      time: saat,
      place: ($("#tkYer").value || "").trim(),
      weight: agirlik,
      note: ($("#tkNot").value || "").trim(),
      done: duzenlenen ? !!duzenlenen.done : false,
    };
    const yeniListe = duzenlenen
      ? liste.map(x => x.id === duzenlenen.id ? kayit : x)
      : [...liste, kayit];
    kisiselTarihKaydet(yeniListe);
    const hd = tarihG(iso);
    TK_DURUM.yil = hd.getFullYear(); TK_DURUM.ay = hd.getMonth();
    TK_DURUM.seciliGun = iso; TK_DURUM.duzenleId = null;
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  });
  kutu.querySelectorAll("[data-tkdurum]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.durumSuz = b.dataset.tkdurum; renderTakvim();
  }));
  kutu.querySelectorAll("[data-tktur]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.turSuz = b.dataset.tktur; renderTakvim();
  }));
  const dersSuz = $("#tkDersSuz");
  if(dersSuz) dersSuz.addEventListener("change", () => {
    TK_DURUM.dersSuz = dersSuz.value; renderTakvim();
  });
  kutu.querySelectorAll("[data-tktamam]").forEach(cb => cb.addEventListener("change", () => {
    const id = cb.dataset.tktamam;
    kisiselTarihKaydet(kisiselTarihler().map(x => x.id === id ? Object.assign({}, x, {done: cb.checked}) : x));
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  }));
  kutu.querySelectorAll("[data-tkduzenle]").forEach(b => b.addEventListener("click", () => {
    TK_DURUM.duzenleId = b.dataset.tkduzenle;
    const h = kisiselTarihler().find(x => x.id === TK_DURUM.duzenleId);
    if(h){ const d = tarihG(h.date); TK_DURUM.yil = d.getFullYear(); TK_DURUM.ay = d.getMonth(); TK_DURUM.seciliGun = h.date; }
    renderTakvim();
  }));
  kutu.querySelectorAll("[data-tksil]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.tksil;
    if(TK_DURUM.duzenleId === id) TK_DURUM.duzenleId = null;
    kisiselTarihKaydet(kisiselTarihler().filter(x => x.id !== id));
    renderTakvim(); renderYaklasanTarihler(); raySayilari();
  }));
}

/* ---------- ★★ FAZ 61 — DANIŞMAN ÖZETİ ----------
   İTÜ'de ders kaydı danışman onayıyla bitiyor. Öğrenci görüşmeye ne
   götüreceğini beş ayrı görünümden (program, kredi, yol haritası, darboğaz,
   başvuru) kendisi topluyordu. Burada tek sayfa: durum, bu dönemin programı
   CRN'leriyle, mevzuat kontrolleri, tahmini bitiş ve — asıl işe yarayan —
   KENDİLİĞİNDEN ÇIKAN SORULAR: yalnız ölçülen sorunlardan (taban eksiği,
   yük aşımı, dolu şube, gecikme, yerleşmeyen ders, tutmayan eşik…).
   ⚠️ GNO içeriyor — resimden (Faz 58) farkı bu: danışman zaten transkripti
   görüyor. Sayfa bunu yazıyor. Hesaplar görünümlerle AYNI yardımcılardan
   (`tabanDurumu`, `totals`, `picks`); özet kendi hesabını yapmıyor. */
const buyukBas = (m) => m ? m.charAt(0).toLocaleUpperCase("tr") + m.slice(1) : m;
/* ★★ Faz 112 — YALNIZ DİLEKÇE GEREKTİRENLER (kullanıcı 28.09.2026: "danışman
   özeti kısmında da dilekçe dışında danışmana sorulacak diye yazdığın
   şeyleri çıkarabilirsin"). Eskiden ~20 kaynaktan soru üretiliyordu (bitiş
   gecikmesi, GNO eşikleri, zor dersler, kalma riski, saat…); bunlar
   görünümlerde zaten var. Burada yalnız danışman görüşmesinde DİLEKÇEYLE
   yapılacak işler kalıyor: yük sınırı, ÇAP tabanı indirimi, dolu şubeye
   kontenjan, denklikle saydırma. */
function danismanSorulari(){
  const q = [], F = DATA.secondFloor, t = totals();
  if(DATA.maxLoad && t.load > DATA.maxLoad)
    q.push(`Programım <b>${t.load}</b> ${esc(DATA.unitLabel)} olup ${DATA.maxLoad} sınırını
      aşmaktadır; sınırın üzerinde ders alabilmek için dilekçe gerekir.`);
  if(F && !F.undeclared && F.relief){
    const d = tabanDurumu(F);
    const arz = tabanArzi();                                    // Faz 129
    if(!d.ok) q.push(`İkinci anadaldan bu dönem <b>${d.kredi}</b> kredi alıyorum; yarıyıl
      tabanı ${F.min} kredidir (<b>${d.eksik}</b> kredi eksik).${arz.kredi + 1e-9 < F.min
        ? ` Bu dönem ikinci anadaldan alınabilecek derslerin tamamı ${arz.kredi} krediden
          ibarettir (${arz.dersler.map(x => esc(x.course)).join(", ")}).` : ""} Tabanın ${F.relief.min}
      krediye indirilmesi için dilekçe verilebilir.`);
  }
  /* ★★ Faz 90 — dolu şubeler TEK maddede; programla çakışmayan BOŞ şubesi
     olan ders dilekçe değil, tek dokunuşla çözülüyor (bosSube). */
  const doluSube = picks().filter(p => p.sec.capacity && yerSayisi(p.sec) === 0 && !bosSube(p.cand.course));
  if(doluSube.length) q.push(`${doluSube.map(p => `<b class="mono">${esc(p.cand.course)}</b>
      (CRN ${esc(p.sec.crn)})`).join(", ")} ${doluSube.length > 1 ? "şubelerimin" : "şubemin"}
    kontenjanı doludur ve programımla çakışmayan boş şube bulunmamaktadır; kontenjan
    açılması için dilekçe verilebilir.`);
  /* ★ Faz 111/112 — programdaki ders, gereken bir dersin resmî denkliğiyse ve
     şubesi bölümüne açık DEĞİLSE saydırmak için dilekçe gerekiyor. */
  const secili = new Set(picks().map(p => p.cand.course));
  (DATA.openEquivalents || []).filter(e => !e.declared && e.needed).forEach(e =>
    e.sources.filter(k => secili.has(k.code) && k.open && !k.passed && !k.dilekcesiz)
      .forEach(k => q.push(`<b class="mono">${esc(k.code)}</b> dersini
        <b class="mono">${esc(e.target)}</b> yerine saydırmak için denklik dilekçesi
        verilmelidir${e.confidence === "requires_approval"
          ? " (bölüm/yönetim kurulu onayı gerekebilir)" : ""}.`)));
  return q;
}

/** Bölümün açık adı ("HTAE" → "Harita Mühendisliği"); bilinmiyorsa kodu. */
function bolumAdi(kod){
  const p = ((SETUP && SETUP.programs) || []).find(x => x.code === kod && x.name);
  return p ? p.name : kod;
}
function danismanOzeti(){
  const t = totals(), R = DATA.roadmap, g = DATA.gpa, F = DATA.secondFloor;
  const saat = p => p.sec.meetings.length ? p.sec.meetings.map(m =>
    `<span class="dsaat">${DAYS[m.day - 1]} ${hhmm(m.start)}–${hhmm(m.end)}</span>`).join(", ") : "saat yok";
  const satirlar = picks().map(p => `<tr><td class="mono"><b>${esc(p.cand.course)}</b></td>
    <td>${esc(p.cand.name)}</td><td>${{PLAN_DISI: "plan dışı", ANADAL: "anadal", YANDAL: "yandal"}[p.cand.role] || esc(rolYazi(p.cand.role))}</td>
    <td class="mono">${p.cand.credits}<span class="dozetkr"> kredi</span></td><td class="mono">${esc(p.sec.crn)}${
      p.sec.capacity && yerSayisi(p.sec) === 0 ? ` <span class="uyari">dolu</span>${
        (b => b ? `<div class="meta">boş şube: ${esc(b.crn)}</div>` : "")(bosSube(p.cand.course))}` : ""}</td>
    <td>${saat(p)}</td><td>${(z => z ? `${esc(z.label)} <span class="mono">${zp(z.score)}</span>`
      : "—")(zorlukOf(p.cand))}</td></tr>`).join("");
  const kontrol = [];
  if(DATA.maxLoad) kontrol.push(`Dönem yükü <b class="mono">${t.load} / ${DATA.maxLoad}</b>
    ${esc(DATA.unitLabel)} ${t.load > DATA.maxLoad ? "— <b>sınır aşıldı</b>" : "✓"}`);
  if(F && !F.undeclared){
    const d = tabanDurumu(F);
    kontrol.push(`ÇAP yarıyıl tabanı <b class="mono">${d.kredi} / ${F.min}</b> ${d.ok ? "✓" : "— <b>eksik</b>"}`);
  }
  if(g && g.counted) kontrol.push(`GNO (tahmini) <b class="mono">${g.value.toFixed(2)}</b> ·
    <span class="mono">${g.credits}</span> kredi`);
  const pz = programZorlugu(picks().map(p => p.cand));                // Faz 89
  /* Faz 100 — dönem zorluğu ders sayısı ve krediyle artıyor. */
  if(pz.ort !== null) kontrol.push(`Tahmini dönem zorluğu <b class="mono">${zp(pz.donem)}</b> / 10
    (${ZORLUK_AD[pz.donemKademe]}; ${pz.ders} ders, ${pz.akts} AKTS; geçmiş not dağılımından) ·
    ders ortalaması <span class="mono">${zp(pz.ort)}</span> · ${pz.zor ? `<b>${pz.zor}</b> zor ders` : "zor ders yok"}${
    pz.yok ? ` · ${pz.yok} ders için veri yok` : ""}`);
  const bitis = R && !R.error && !R.noTranscript ? (R.programs || []).map(p => `<li><b>${esc(buyukBas(p.label))}</b>:
    ${p.finish ? `${esc(p.finish.label)}${p.finishSemester ? ` (${p.finishSemester}. yarıyıl)` : ""}`
      : p.jointDegree ? `tahmin edilmedi — ortak program (${esc(p.jointDegree)})` : "hesaplanamadı"}${p.nominal && p.finish ? (p.finish.index > p.nominal.index
      ? ` — plandakinden ${p.finish.index - p.nominal.index} dönem geç` : " — plandakiyle aynı") : ""}</li>`)
    .join("") : "";
  const sorular = danismanSorulari();
  /* ★ Faz 281 — teknik resim anteti: belge adı üstte, altında bölme bölme künye. */
  const bolme = (/** @type {string} */ ad, /** @type {string} */ deger) =>
    `<div><span class="meta">${ad}</span><b>${deger}</b></div>`;
  return `<div class="dozet">
    <div class="dantet">
      <div class="dantetad"><h2 tabindex="-1" autofocus>Danışman özeti</h2>
        <span class="meta">__AD_TAM__</span></div>
      <div class="dantetbolme">
        ${bolme("Anadal", esc(bolumAdi(DATA.anadal || "")))}
        ${SECONDS().map(x => bolme(esc(x.label), esc(bolumAdi(x.program)))).join("")}
        ${DATA.donem ? bolme("Yarıyıl", `<span class="mono">${DATA.donem}</span>`) : ""}
        ${bolme("Dönem", `<span class="mono">${esc(DATA.termLabel || "")}</span>`)}
        ${bolme("Hazırlandı", `<span class="mono">${esc(simdiYazi())}</span>`)}
      </div>
    </div>
    <h3>Bu dönemin programı</h3>
    ${satirlar ? `<table><thead><tr><th>Ders</th><th>Ad</th><th>Program</th><th>Kr</th>
      <th>CRN</th><th>Saat</th><th>Tahmini zorluk</th></tr></thead><tbody>${satirlar}</tbody></table>`
      : `<div class="empty">Programda ders bulunmamaktadır.</div>`}
    <h3>Kontroller</h3><ul>${kontrol.map(k => `<li>${k}</li>`).join("")}</ul>
    ${bitis ? `<h3>Tahmini bitiş</h3><ul>${bitis}</ul>` : ""}
    <h3>Dilekçe gerektirenler</h3>
    ${sorular.length ? `<ul class="dsoru">${sorular.map(x => `<li>${x}</li>`).join("")}</ul>`
      : `<div class="meta">Dilekçe gerektiren bir durum bulunmamaktadır.</div>`}
    <div class="dnot">GNO ve bitiş bilgileri tahminidir (transkript ve yol haritası
      varsayımlarına dayanır). Kesin bilgi için OBS esas alınmalıdır. ⚠️ Bu sayfa GNO
      bilgisini içerir; yalnızca danışmanınızla paylaşınız. __AD_TAM__ ile hazırlanmıştır;
      ${esc(veriYasiMetni())}.</div>
  </div>`;
}

function dilekceMetniUret(tur, meta){
  const tarih = new Date().toLocaleDateString("tr-TR");
  const ad = (meta && meta.ad ? meta.ad : "").trim() || "[AD SOYAD]";
  const no = (meta && meta.no ? meta.no : "").trim() || "[ÖĞRENCİ NO]";
  const fak = (meta && meta.fak ? meta.fak : "").trim() || "İlgili Fakülte Dekanlığına / Fakülte Yönetim Kuruluna";
  const gerekce = (meta && meta.gerekce ? meta.gerekce : "").trim();
  const anadal = DATA.anadal || SETUP.anadalProgram || "[ANADAL]";
  const gno = (DATA.gpa && DATA.gpa.value != null) ? Number(DATA.gpa.value).toFixed(2) : "—";
  const donem = DATA.donem ? `${DATA.donem}. yarıyıl` : "mevcut yarıyıl";
  const ps = picks();
  const topKredi = totals().credits;
  const maxKredi = DATA.maxLoad || "—";

  let konu = "", govde = "", ek = "";
  if(tur === "denklik"){
    const eqListe = (DATA.openEquivalents || []).slice(0, 4).map(e => `${e.course} (${(e.replaces || []).join(", ")})`);
    konu = "Ders Denklik / İntibak Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim. Aşağıda belirtilen ders(ler)in önceki başarım veya resmi denklik tabloları kapsamında mezuniyet planıma sayılmasını / intibakının yapılmasını talep ediyorum.${
      eqListe.length ? `\n\nİlgili açık eşdeğerlikler: ${eqListe.join("; ")}.` : "\n\nSayılacak ders(ler): [SAYILACAK DERS KODU ↔ HEDEF DERS KODU]."
    }\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği Ders Saydırma / İntibak Esasları.`;
    ek = "Transkript belgesi, ders içerikleri";
  }else if(tur === "taban_indirim"){
    const minTaban = (DATA.secondFloor && DATA.secondFloor.min) || "ilgili alt sınır";
    konu = "ÇAP Yarıyıl Kredi Alt Sınırı Muafiyet Talebi Hk.";
    govde = `${anadal} anadal ve ${SECONDS().map(s => s.program).join(", ") || "[İKİNCİ ANADAL]"} ÇAP öğrencisiyim. ${donem} kapsamında ÇAP tarafından önerilebilecek veya açılabilecek ders arzı/önşart durumu nedeniyle, ÇAP yarıyıl asgari kredi sınırının (${minTaban} kredi) bu dönem için düşürülmesi veya muafiyet tanınması hususunda gereğini arz ederim.\n\nDayanak: İTÜ Çift Anadal Programı (ÇAP) Yönergesi Madde 11 ve Madde 12.`;
    ek = "Güncel dönem ders programı, ÇAP durum dökümü";
  }else if(tur === "kredi_asim"){
    konu = "Azami Dönem Kredi Yükü Artırım Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim (GNO: ${gno}). ${donem} ders planlamamda mezuniyet takvimimi aksatmamak amacıyla azami dönem kredi sınırımın (${maxKredi} kredi) üzerinde ${topKredi || "[TALEP EDİLEN KREDİ]"} kredi ders alabilmem için kredi artırımına izin verilmesini arz ederim.\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği Madde 17 (Dönemlik Kredi Yükü).`;
    ek = "Güncel transkript, taslak ders kayıt listesi";
  }else{
    const cakisan = ps.filter(p => (p.sec && !p.sec.free)).map(p => `${p.cand.course} (CRN ${p.sec.crn})`);
    const kapali = (DATA.blockers || []).slice(0, 4).map(b => b.course);
    konu = "Ders Çakışması / Kontenjan İstisna Talebi Hk.";
    govde = `${anadal} programı ${no} numaralı öğrencisiyim. ${donem} ders kaydında zorunlu veya mezuniyet kritik dersler arasındaki saat çakışması / kontenjan yetersizliği nedeniyle mağduriyet yaşamamak adına ekteki dersler için kontenjan veya çakışma kolaylığı sağlanmasını arz ederim.${
      cakisan.length || kapali.length ? `\n\nEtkilenen dersler: ${[...cakisan, ...kapali].slice(0, 6).join(", ")}.` : "\n\nEtkilenen ders/CRN: [DERS KODU / CRN]."
    }\n\nDayanak: İTÜ Lisans Eğitim ve Öğretim Yönetmeliği ve Akademik Danışmanlık İlkeleri.`;
    ek = "Ders programı çıktısı";
  }
  if(gerekce) govde += `\n\nÖğrenci ek açıklaması: ${gerekce}`;
  return `${fak.toUpperCase()}\nTarih: ${tarih}\n\nKonu: ${konu}\n\nSayın Yetkili,\n\n${govde}\n\nBilgilerinizi ve gereğini saygılarımla arz ederim.\n\nAdı Soyadı : ${ad}\nÖğrenci No : ${no}\nBölüm      : ${anadal}\nİmza       : __________________\n\nEk: ${ek}`;
}

function dilekceBolumuHTML(){
  return `<section class="dilekcekutu" id="dilekceKutu">
    <div class="dilekcebas">
      <h3>Danışman / FYK Dilekçe Taslağı Üretici</h3>
      <span class="meta">Ad ve öğrenci numarası hiçbir yere kaydedilmez; yalnızca bellek içi önizleme ve yazdırma içindir.</span>
    </div>
    <div class="dilekcealanlar">
      <label class="field"><span>Dilekçe türü</span>
        <select id="dilTur">
          <option value="denklik">Ders denklik / intibak dilekçesi</option>
          <option value="taban_indirim">ÇAP yarıyıl kredi alt sınırı muafiyeti</option>
          <option value="kredi_asim">Azami dönem kredi artırımı</option>
          <option value="cakisma">Kontenjan / saat çakışması istisnası</option>
        </select>
      </label>
      <label class="field"><span>Makam / Fakülte</span>
        <input type="text" id="dilFakulte" autocomplete="off" placeholder="İlgili Fakülte Dekanlığına">
      </label>
      <label class="field"><span>Adı Soyadı (yalnız bellek içi)</span>
        <input type="text" id="dilAdSoyad" autocomplete="off" placeholder="Ad Soyad">
      </label>
      <label class="field"><span>Öğrenci Numarası (yalnız bellek içi)</span>
        <input type="text" id="dilOgrNo" autocomplete="off" placeholder="1502XXXXX">
      </label>
      <label class="field dilekcetam"><span>Ek gerekçe (isteğe bağlı)</span>
        <input type="text" id="dilGerekce" autocomplete="off" placeholder="Ör. Mezuniyet dönemim olduğundan bu ders gereklidir…">
      </label>
    </div>
    <label class="field"><span>Düzenlenebilir taslak</span>
      <textarea id="dilMetin" rows="10" class="mono dilekceonizleme"></textarea>
    </label>
    <div class="dilekcedugmeler">
      <button type="button" class="ghost mini" id="dilKopyala">Taslağı kopyala</button>
      <button type="button" class="ghost primary mini" id="dilYazdir">Dilekçeyi yazdır (A4)</button>
    </div>
  </section>`;
}

function wireDilekce(){
  const guncelle = () => {
    const out = $("#dilMetin");
    if(!out) return;
    out.value = dilekceMetniUret($("#dilTur").value, {
      ad: $("#dilAdSoyad").value,
      no: $("#dilOgrNo").value,
      fak: $("#dilFakulte").value,
      gerekce: $("#dilGerekce").value,
    });
  };
  ["#dilTur", "#dilAdSoyad", "#dilOgrNo", "#dilFakulte", "#dilGerekce"].forEach(s => {
    const el = $(s);
    if(el) el.addEventListener("input", guncelle);
    if(el && s === "#dilTur") el.addEventListener("change", guncelle);
  });
  guncelle();
  const k = $("#dilKopyala");
  if(k) k.addEventListener("click", () => {
    const metin = $("#dilMetin").value || "";
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).catch(() => {});
    say2("Dilekçe taslağı kopyalandı");
  });
  const y = $("#dilYazdir");
  if(y) y.addEventListener("click", () => {
    const kab = $("#ozetBaski");
    if(kab.parentElement !== document.body) document.body.appendChild(kab);
    kab.innerHTML = `<div class="dozet"><pre class="dilekcebaski">${esc($("#dilMetin").value || "")}</pre></div>`;
    document.body.classList.add("ozetbaski");
    $("#detail").close();
    const bitti = () => { document.body.classList.remove("ozetbaski"); kab.innerHTML = "";
                          removeEventListener("afterprint", bitti); };
    addEventListener("afterprint", bitti);
    window.print();
  });
}

function danismanDialog(){
  const html = danismanOzeti();
  openDialog(html + `<div style="margin-top:12px">
    <button class="ghost primary" id="ozetYazdir">Yazdır</button></div>` + dilekceBolumuHTML());
  $("#ozetYazdir").addEventListener("click", () => {
    /* Baskı kuralı body'nin DOĞRUDAN çocuklarını gizliyor; kap bir
       sarmalayıcının içinde kalırsa sayfa BOŞ basılıyordu (ölçüldü). */
    const kab = $("#ozetBaski");
    if(kab.parentElement !== document.body) document.body.appendChild(kab);
    kab.innerHTML = html;
    document.body.classList.add("ozetbaski");
    $("#detail").close();
    const bitti = () => { document.body.classList.remove("ozetbaski"); kab.innerHTML = "";
                          removeEventListener("afterprint", bitti); };
    addEventListener("afterprint", bitti);
    window.print();
  });
  wireDilekce();
}

/* ---------- ★★ FAZ 58 — PROGRAMIN RESMİ (PNG) ----------
   Ders programı kurucularının (Coursicle, Schedule Builder) en çok
   paylaşılan çıktısı haftanın resmi; bizde bağlantı ve `.ics` vardı, resim
   yoktu — öğrenci ekran görüntüsü alıp kırpıyordu (telefonda ızgara zaten
   gün listesine dönüyor, resim hiç çıkmıyordu).
   `<canvas>`a tarayıcıda çiziliyor; dış kütüphane yok (gizlilik denetimi
   dış kaynağı reddediyor), hiçbir yere gönderilmiyor.
   Renkler SAYFANIN: jetonlar `:root`tan, blok zemini ve yazısı ızgaradaki
   bloğun HESAPLANMIŞ renginden (ton merdiveni dahil) — resim ekrandaki
   temayla aynı. ⚠️ İçinde yalnız bölüm, ders, şube, saat ve bina var; not,
   transkript, GNO YOK. */
async function resimIndir(opt = {}){
  const ps = picks();
  if(!ps.length){ alertLine("Programda ders bulunmadığından resim oluşturulmadı."); return; }
  if(document.fonts && document.fonts.ready) await document.fonts.ready;
  /* ★★ Faz 135 — TEMA SEÇİLEBİLİR. Renkler hâlâ SAYFANIN jetonları; istenen
     tema bir anlığına `data-theme` ile kuruluyor, bütün renkler EŞZAMANLI
     okunuyor, tema geri alınıyor. Arada boyama yok, ekran kırpışmıyor. */
  const kokEl = document.documentElement;
  const eskiTema = kokEl.getAttribute("data-theme");
  /* ⚠️ Blokların renk geçişi (Faz 133) varken hesaplanmış renk geçişin
     BAŞINDAKİ değer: koyu resimde bloklar açık temanın renginde çıkıyordu
     (ölçüldü). Ölçüm boyunca geçiş kapalı. */
  kokEl.classList.add("gecissiz");
  if(opt.tema) kokEl.setAttribute("data-theme", opt.tema);
  const kok = getComputedStyle(kokEl);
  const JET = {};
  ["ground", "surface", "surface-2", "border", "border-strong", "ink", "ink-2", "ink-3",
   "font-sans", "font-mono", "anadal", "cap", "yandal", "anadal-soft", "cap-soft",
   "yandal-soft", "anadal-ink", "cap-ink", "yandal-ink"]
    .forEach(ad => { JET[ad] = kok.getPropertyValue("--" + ad).trim(); });
  const j = (ad) => JET[ad];
  const BLOK = {};
  ps.forEach(p => {
    const blk = document.querySelector(`#grid .blk[data-course="${CSS.escape(p.cand.course)}"]`);
    if(!blk) return;
    const hs = getComputedStyle(blk);
    BLOK[p.cand.course] = {zemin: hs.backgroundColor, yazi: hs.color,
                           serit: hs.borderLeftColor, cevrimici: blk.classList.contains("online")};
  });
  if(opt.tema){
    if(eskiTema) kokEl.setAttribute("data-theme", eskiTema);
    else kokEl.removeAttribute("data-theme");
  }
  /* Geri dönüşü de geçişsiz hesaplat; yoksa ekrandaki bloklar ölçülen
     temadan ekranınkine doğru bir kez renk değiştirirdi. */
  document.querySelectorAll("#grid .blk").forEach(b => getComputedStyle(b).backgroundColor);
  kokEl.classList.remove("gecissiz");
  const SANS = j("font-sans") || "sans-serif", MONO = j("font-mono") || "monospace";
  const mesgul = (DATA.busy || []).filter(b => b.ok);
  const saatli = ps.filter(p => p.sec.meetings.length);
  const saatsiz = ps.filter(p => !p.sec.meetings.length);
  const dk = [...saatli.flatMap(p => p.sec.meetings), ...mesgul];
  const bas = Math.floor(Math.min(...dk.map(m => m.start), 8 * 60 + 30) / 60) * 60;
  const son = Math.ceil(Math.max(...dk.map(m => m.end), 12 * 60) / 60) * 60;
  /* ★ Faz 135 / 162 — üç biçim: "yatay" geniş, "dikey" telefonda paylaşım (9:16),
     "duvar" kilit ekranı duvar kâğıdı (9:19.5 — üstte saat boşluğu, altta düğme payı). */
  const duvar = opt.bicim === "duvar";
  const dikey = opt.bicim === "dikey";
  const dar = dikey || duvar;
  /* ★★ Faz 281 — PAFTA (25.12.2026: "framed margin, a crisp border header with
     your semester and major … frame it"). Çerçeve, orta işaretleri, üstte üç
     bölmeli antet, altta renk açıklaması ve tarih. Duvar kâğıdında çerçeve yok:
     kilit ekranının saati ve düğmeleri üstüne biniyordu. */
  const CER = duvar ? 0 : dikey ? 9 : 16, ANT = duvar ? 0 : dikey ? 70 : 78;
  const O = 2, G = dar ? 540 : 1100, PAY = duvar ? 14 : CER + (dikey ? 10 : 18), SOL = PAY + (dar ? 34 : 44);
  const SAAT_PAY = duvar ? 250 : 0;
  const UST = duvar ? SAAT_PAY + 76 : CER + ANT + 8, GUN_UST = 30, KOSE = 5;
  const altSatir = (saatsiz.length ? 22 : 0) + (dikey ? 82 : 64) + CER;
  const DK = duvar
    ? Math.min(1.45, Math.max(0.72, (1170 - UST - GUN_UST - altSatir - 84) / Math.max(240, son - bas)))
    : (dikey ? 1.45 : 1.2);                       // 1.2: bir saatlik blokta CRN satırı da sığıyor
  const Y = duvar ? 1170 : UST + GUN_UST + (son - bas) * DK + altSatir;
  const tuval = document.createElement("canvas");
  tuval.width = G * O; tuval.height = Math.ceil(Y) * O;
  const c = tuval.getContext("2d");
  c.scale(O, O);
  c.fillStyle = j("ground"); c.fillRect(0, 0, G, Y);
  const sigdir = (m, font, genislik) => {
    c.font = font;
    while(m.length > 1 && c.measureText(m).width > genislik) m = m.slice(0, -2) + "…";
    return m;
  };
  const yaz = (metin, x, y, font, renk, genislik) => {
    /* ★ Faz 162 — resim de seçili dilde (sözlük aynı: `cevir`). */
    let m = dilde(String(metin));
    if(genislik) m = sigdir(m, font, genislik);
    c.font = font; c.fillStyle = renk;
    c.fillText(m, x, y);
  };
  /** Metni en çok `n` satıra böl; sığmayan kuyruk son satırda "…". */
  const satirlara = (metin, font, genislik, n) => {
    c.font = font;
    const cikti = [""];
    for(const s of dilde(String(metin)).split(" ")){
      const son = cikti[cikti.length - 1], aday = son ? son + " " + s : s;
      if(!son || cikti.length === n || c.measureText(aday).width <= genislik) cikti[cikti.length - 1] = aday;
      else cikti.push(s);
    }
    return cikti.map(m => sigdir(m, font, genislik));
  };
  const yuvarlak = (x, y, w, h, r) => {
    c.beginPath();
    if(c.roundRect) c.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); else c.rect(x, y, w, h);
  };
  const hat = (x1, y1, x2, y2, renk, kalin) => {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = renk; c.lineWidth = kalin; c.stroke(); c.lineWidth = 1;
  };
  /* Uygulama simgesi: geometri itucap/simge_sekli.py'de (üreteçle aynı liste).
     Zemin her temada simgenin kendi rengi. */
  const simge = (ix, iy, boy) => {
    const k = boy / 512;
    const P = ([x, y]) => /** @type {[number, number]} */ ([ix + x * k, iy + y * k]);
    c.fillStyle = "__SIMGE_ZEMIN__"; yuvarlak(ix, iy, boy, boy, boy * .2); c.fill();
    SIMGE_BLOK.forEach((s) => {
      const renk = SIMGE_RENK[s[s.length - 1]];
      c.fillStyle = renk; c.strokeStyle = renk;
      if(s[0] === "rect"){ yuvarlak(...P([s[1], s[2]]), s[3] * k, s[4] * k, s[5] * k); c.fill(); }
      else if(s[0] === "daire"){ c.beginPath(); c.arc(...P([s[1], s[2]]), s[3] * k, 0, 7); c.fill(); }
      else {
        c.beginPath(); s[1].forEach((n, i) => c[i ? "lineTo" : "moveTo"](...P(n)));
        if(s[0] === "poly"){ c.closePath(); c.fill(); }
        else { c.save(); c.lineWidth = s[2] * k; c.lineCap = c.lineJoin = "round"; c.stroke(); c.restore(); }
      }
    });
  };
  const t = totals();
  const yuk = `${t.load}${DATA.maxLoad ? "/" + DATA.maxLoad : ""}`;
  if(duvar){
    /* Üst bant: kilit ekranı saati için üst 250px boş bırakılır. */
    yaz("Haftalık ders programı", PAY, SAAT_PAY + 24, `700 18px ${SANS}`, j("ink"));
    yaz(`${DATA.termLabel || ""} · ${t.n} ders · ${yuk} ${DATA.unitLabel || ""}`,
        PAY, SAAT_PAY + 48, `500 13px ${SANS}`, j("ink-2"));
  }else{
    /* Çerçeve ve ortadaki dört işaret: teknik resim paftasının katlama ve hizalama çizgileri. */
    const cizgi = j("ink"), ince = j("border-strong"), g = G - 2 * CER, ty = CER + ANT;
    c.strokeStyle = cizgi; c.lineWidth = 1.5; c.strokeRect(CER, CER, g, Y - 2 * CER); c.lineWidth = 1;
    [[G / 2, 2, G / 2, CER + 5], [G / 2, Y - 2, G / 2, Y - CER - 5],
     [2, Y / 2, CER + 5, Y / 2], [G - 2, Y / 2, G - CER - 5, Y / 2]]
      .forEach(([x1, y1, x2, y2]) => hat(x1, y1, x2, y2, cizgi, 1.5));
    hat(CER, ty, G - CER, ty, cizgi, 1.5);
    /* Antet: kimin aracı | ne, hangi dönem, hangi bölüm | kaç ders, ne kadar yük. */
    const b1 = CER + (dikey ? 126 : 210), b2 = G - CER - (dikey ? 128 : 236);
    hat(b1, CER, b1, ty, ince, 1); hat(b2, CER, b2, ty, ince, 1);
    if(dikey){
      simge(PAY, CER + 12, 24);
      yaz("__AD_TAM__", PAY, CER + 56, `700 14px ${SANS}`, j("ink"), b1 - PAY - 6);
    }else{
      simge(PAY, CER + 19, 40);
      yaz("__AD_TAM__", PAY + 52, CER + 38, `700 19px ${SANS}`, j("ink"));
      yaz("__AD_ACILIM_DUZ__", PAY + 52, CER + 56, `500 12px ${SANS}`, j("ink-2"), b1 - PAY - 58);
    }
    const mx = b1 + (dikey ? 10 : 18), mg = b2 - mx - 8;
    yaz(DATA.termLabel || "", mx, CER + (dikey ? 20 : 22), `600 ${dikey ? 11 : 12.5}px ${MONO}`, j("ink-2"), mg);
    yaz("Haftalık ders programı", mx, CER + (dikey ? 40 : 45), `700 ${dikey ? 16 : 21}px ${SANS}`, j("ink"), mg);
    /* Bölümlerin açık adı; sığmıyorsa kısaltmaları (yarım kalmış ad değil). */
    const bolum = (/** @type {(k: string) => string} */ ad) =>
      [ad(DATA.anadal || ""), ...SECONDS().map(x => `${dilde(x.label)} ${ad(x.program)}`)].filter(Boolean).join(" · ");
    const by = `500 ${dikey ? 11 : 12.5}px ${SANS}`;
    c.font = by;
    yaz(c.measureText(bolum(bolumAdi)).width <= mg ? bolum(bolumAdi) : bolum(k => k),
        mx, CER + (dikey ? 57 : 64), by, j("ink-2"), mg);
    const olcu = [[iki("Ders", "Courses"), String(t.n), .42], [buyukBas(DATA.unitLabel || "Kredi"), yuk, .58]];
    let ox = b2;
    olcu.forEach(([ad, deger, pay], i) => {
      const w = (G - CER - b2) * /** @type {number} */ (pay);
      if(i) hat(ox, CER, ox, ty, ince, 1);
      yaz(ad, ox + (dikey ? 8 : 16), CER + (dikey ? 25 : 28), `500 ${dikey ? 11 : 12.5}px ${SANS}`, j("ink-2"), w - 10);
      yaz(deger, ox + (dikey ? 8 : 16), CER + (dikey ? 48 : 56), `600 ${dikey ? 15 : 22}px ${MONO}`, j("ink"), w - (dikey ? 12 : 24));
      ox += w;
    });
  }
  const sw = (G - SOL - PAY) / 5;
  const x0 = (gun) => SOL + (gun - 1) * sw;
  const y0 = (dak) => UST + GUN_UST + (dak - bas) * DK;
  DAYS.forEach((d, i) => yaz(d, x0(i + 1) + 4, UST + 18, `600 12px ${SANS}`, j("ink-2")));
  /* Saat başı ince hat, buçuklarda noktalı kâğıt; saat, hattın hizasında yazıyor. */
  hat(SOL, UST + GUN_UST - .5, G - PAY, UST + GUN_UST - .5, j("border-strong"), 1);
  for(let m = bas + 60; m <= son; m += 60) hat(SOL, y0(m) + .5, G - PAY, y0(m) + .5, j("border"), 1);
  c.fillStyle = j("border-strong");
  const adim = sw / Math.round(sw / (30 * DK));
  for(let m = bas + 30; m < son; m += 60)
    for(let x = SOL; x <= G - PAY + 1; x += adim){ c.beginPath(); c.arc(x, y0(m), .8, 0, 7); c.fill(); }
  c.textAlign = "right";
  for(let m = bas; m <= son; m += 60)
    yaz(hhmm(m), SOL - 7, y0(m) + 3.5, `500 ${dar ? 9.5 : 11}px ${MONO}`, j("ink-2"));
  c.textAlign = "left";
  const BOS = 2;                                 // blok arası: arka arkaya iki ders ayrışsın
  mesgul.forEach(b => {
    const x = x0(b.day) + BOS, y = y0(b.start) + BOS, w = sw - 2 * BOS, h = (b.end - b.start) * DK - 2 * BOS;
    c.fillStyle = j("surface-2"); yuvarlak(x, y, w, h, KOSE); c.fill();
    c.save(); yuvarlak(x, y, w, h, KOSE); c.clip();
    c.strokeStyle = j("border");
    for(let k = -h; k < w; k += 10){ c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); }
    yaz(b.label || "meşgul", x + 8, y + 16, `600 12px ${SANS}`, j("ink-2"), w - 12);
    if(h > 24) yaz(`${hhmm(b.start)}–${hhmm(b.end)}`, x + 8, y + 30,
                   `400 11px ${MONO}`, j("ink-2"), w - 12);                 // Faz 127
    c.restore();
  });
  const rolRenk = {ANADAL: "anadal", CAP: "cap", YANDAL: "yandal"};
  saatli.forEach(p => {
    const B = BLOK[p.cand.course];
    const rol = rolRenk[p.cand.role];
    p.sec.meetings.forEach(m => {
      const x = x0(m.day) + BOS, y = y0(m.start) + BOS, w = sw - 2 * BOS, h = (m.end - m.start) * DK - 2 * BOS;
      /* Önce jeton (her tarayıcı okur), sonra bloğun hesaplanmış rengi:
         `color-mix()` sonucunu okuyamayan tarayıcıda atama sessizce
         düşer ve jeton kalır. ★ Faz 135: çevrimiçi bloğun ızgaradaki
         zemini BİLEREK saydam; resimde ızgara çizgileri bloğun içinden
         geçiyordu. Resimde kart zemini + kesikli çerçeve. */
      c.fillStyle = rol ? j(rol + "-soft") : j("surface-2");
      if(B && !(B.cevrimici || /rgba\(.*,\s*0\)$|transparent/.test(B.zemin))) c.fillStyle = B.zemin;
      else if(B) c.fillStyle = j("surface");
      const zemin = c.fillStyle;
      c.fillStyle = rol ? j(rol + "-ink") : j("ink");
      if(B) c.fillStyle = B.yazi;
      const yazi = c.fillStyle;
      c.fillStyle = rol ? j(rol) : j("ink-3");
      if(B && B.serit) c.fillStyle = B.serit;
      const serit = c.fillStyle;
      c.fillStyle = zemin; yuvarlak(x, y, w, h, KOSE); c.fill();
      c.save(); yuvarlak(x, y, w, h, KOSE); c.clip();
      c.strokeStyle = serit; c.lineWidth = 1.5;
      if(B && B.cevrimici) c.setLineDash([4, 3]);
      yuvarlak(x + .75, y + .75, w - 1.5, h - 1.5, KOSE); c.stroke(); c.setLineDash([]); c.lineWidth = 1;
      c.fillStyle = serit; c.fillRect(x, y, 4, h);
      const ic = w - 16, kodYazi = `700 ${dar ? 11 : 12.5}px ${MONO}`, adYazi = `400 11px ${SANS}`;
      yaz(p.cand.course, x + 10, y + 17, kodYazi, yazi, ic);
      /* İkinci programın dersi yalnız renkle ayrılmasın: adı da yazıyor. */
      const etiket = p.cand.role === "CAP" ? dilde("ÇAP") : p.cand.role === "YANDAL" ? dilde("yandal") : "";
      c.font = kodYazi;
      const kodEn = c.measureText(p.cand.course).width, etYazi = `700 ${dar ? 8.5 : 10}px ${SANS}`;
      c.font = etYazi;
      const etEn = etiket ? c.measureText(etiket).width : 0;
      const ustte = kodEn + etEn + 4 <= w - 17;      // dar sütunda etiket altta, dersliğin yanında
      if(etiket && ustte) yaz(etiket, x + w - 7 - etEn, y + 16.5, etYazi, yazi);
      /* ★ Faz 127 (kullanıcı isteği 29.09.2026: "ders bloklarının içine saat
         aralığını yazar mısın") — ızgaradaki blokta vardı, resimde yoktu.
         Ders adından ÖNCE: en kısa (1 saatlik) blokta da görünsün. */
      if(h > 24) yaz(`${hhmm(m.start)}–${hhmm(m.end)}`, x + 10, y + 31,
                     `600 ${dar ? 10 : 11}px ${MONO}`, yazi, ic);
      /* Yer varsa ad kırpılmıyor, alt satıra geçiyor; derslik en altta kutusunda. */
      const kutulu = h > 82, yer = p.sec.online ? "çevrimiçi" : yerYazi(m);
      let sy = y + 46;
      if(h > 42) satirlara(p.cand.name || "", adYazi, ic, kutulu ? Math.max(1, Math.floor((h - 72) / 14)) : 1)
        .forEach(s => { yaz(s, x + 10, sy, adYazi, yazi); sy += 14; });
      const crn = `CRN ${p.sec.crn}`, crnYazi = `400 10px ${MONO}`, crnYer = `${crn} · ${dilde(yer)}`;
      c.font = crnYazi;
      const birlikte = !kutulu && c.measureText(crnYer).width <= ic;
      if(h > 62) yaz(birlikte ? crnYer : crn, x + 10, sy + 1, crnYazi, yazi, ic);
      if(h > 76 && !kutulu && !birlikte) yaz(yer, x + 10, sy + 14, crnYazi, yazi, ic);
      if(kutulu && yer){
        const yy = `600 ${dar ? 9.5 : 10.5}px ${MONO}`, metin = sigdir(dilde(yer), yy, ic - 8);
        c.font = yy;
        const kutuEn = c.measureText(metin).width + 9;
        c.strokeStyle = yazi; c.globalAlpha = .55; c.strokeRect(x + 10.5, y + h - 23.5, kutuEn, 16);
        c.globalAlpha = 1;
        yaz(metin, x + 15, y + h - 12, yy, yazi);
        if(etiket && !ustte) yaz(etiket, x + w - 7 - etEn, y + h - (kutuEn + etEn + 6 <= w - 17 ? 12 : 29), etYazi, yazi);
      }
      c.restore();
    });
  });
  let ay = y0(son) + 26;
  if(saatsiz.length){
    yaz(`Saati olmayan: ${saatsiz.map(p => p.cand.course + " (CRN " + p.sec.crn
          + (p.sec.sinav ? ", " + p.sec.sinav.toLowerCase() : "") + ")").join(", ")}`,
        PAY, ay, `400 12px ${SANS}`, j("ink-2"), G - 2 * PAY);
    ay += 22;
  }
  /* Renk açıklaması: resmi gören kişi (danışman, arkadaş) yeşilin ne
     olduğunu bilmiyor. Yalnız programda bulunan roller. */
  let lx = PAY;
  const roller = ["ANADAL", "CAP", "YANDAL"].filter(r => saatli.some(p => p.cand.role === r));
  roller.forEach(r => {
    c.fillStyle = j(rolRenk[r]); yuvarlak(lx, ay - 9, 10, 10, 2); c.fill();
    const ad = dilde(r === "ANADAL" ? "anadal" : r === "CAP" ? "ÇAP" : "yandal");
    yaz(ad, lx + 15, ay, `500 12px ${SANS}`, j("ink-2"));
    c.font = `500 12px ${SANS}`; lx += 15 + c.measureText(ad).width + 18;
  });
  if(mesgul.length){
    c.fillStyle = j("surface-2"); yuvarlak(lx, ay - 9, 10, 10, 2); c.fill();
    c.strokeStyle = j("border-strong"); c.stroke();
    yaz("meşgul saat", lx + 15, ay, `500 12px ${SANS}`, j("ink-2"));
  }
  const dip = `400 11px ${SANS}`, uyari = "CRN'leri kayıttan önce OBS'de doğrulayınız";
  if(!dar){
    c.textAlign = "right"; yaz(uyari, G - PAY, ay, dip, j("ink-3")); c.textAlign = "left";
  }
  ay += 22;
  yaz(`Oluşturuldu: ${simdiYazi()} · kontenjan ve saatler değişebilir`, PAY, ay, dip, j("ink-3"), G - 2 * PAY);
  if(dikey) yaz(uyari, PAY, ay + 18, dip, j("ink-3"), G - 2 * PAY);
  if(opt.onizleme) return tuval;
  const blob = await new Promise(r => tuval.toBlob(r, "image/png"));
  if(!blob) throw new Error("tarayıcı resmi oluşturamadı");
  const dosyaAdi = duvar ? "ders-programi-duvar-kagidi.png"
    : (dikey ? "ders-programi-telefon.png" : "ders-programi.png");
  /* ★ Faz 135 — telefonda "Paylaş": dosya doğrudan paylaşım sayfasına
     (WhatsApp, galeriye kaydet). Yalnız kullanıcı Paylaş'a bastığında. */
  if(opt.paylas && navigator.canShare){
    const dosya = new File([blob], dosyaAdi, {type: "image/png"});
    if(navigator.canShare({files: [dosya]})){
      await navigator.share({files: [dosya], title: "Haftalık ders programı"});
      return {genislik: tuval.width, yukseklik: tuval.height, paylasildi: true};
    }
  }
  await dosyaKaydet(blob, dosyaAdi);
  return {genislik: tuval.width, yukseklik: tuval.height};
}

/* ★★ Faz 135 — RESİM PENCERESİ. Eskiden düğme resmi doğrudan indiriyordu:
   ne göründüğü indirmeden önce bilinmiyordu, tema her zaman ekranınki,
   biçim her zaman yatay (telefonda paylaşınca okunmayacak kadar küçük).
   Pencere önizlemeyi gösteriyor; tema ve biçim seçilip indiriliyor. */
let RESIM_SECIM = null;
const SIMGE_BLOK = __SIMGE_BLOK__;
const SIMGE_RENK = __SIMGE_RENK__;
function resimDialog(){
  if(!picks().length){ alertLine("Programda ders bulunmadığından resim oluşturulmadı."); return; }
  const kok = document.documentElement.getAttribute("data-theme");
  const koyu = kok ? kok === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  RESIM_SECIM = RESIM_SECIM || {tema: koyu ? "dark" : "light",
                                bicim: matchMedia("(max-width:700px)").matches ? "dikey" : "yatay"};
  const grup = (ad, etiket, secenek) => `<div class="resimsecim" role="group" aria-label="${etiket}">
    <span class="eyebrow">${etiket}</span>
    <div class="radios">${secenek.map(([k, y]) => `<button type="button" data-resim-${ad}="${k}"
      aria-pressed="${RESIM_SECIM[ad] === k}">${y}</button>`).join("")}</div></div>`;
  const paylasVar = !!(navigator.canShare && window.File);
  openDialog(`<div class="eyebrow">Program resmi</div>
    <h2 style="margin-bottom:4px">Resim olarak kaydet</h2>
    <p class="modenote" style="margin:2px 0 10px">Resimde bölümünüz, dersler, şubeler, saatler
      ve derslikler bulunur; notlarınız ve transkriptiniz <b>eklenmez</b>. Duvar kâğıdı
      biçimi (9:19.5) kilit ekranı saati için üstte boşluk bırakır.</p>
    <div class="resimayar">${grup("tema", "Tema", [["light", "Açık"], ["dark", "Koyu"]])}
      ${grup("bicim", "Biçim", [["yatay", "Geniş"], ["dikey", "Telefon"], ["duvar", "Duvar kâğıdı"]])}</div>
    <div class="resimonizleme" id="resimOnizleme" aria-live="polite"></div>
    <div class="resimeylem">
      <button class="ghost primary" id="resimKaydet">PNG indir</button>
      <button class="ghost" id="resimYazdir" type="button">Yazdır (A4)</button>
      <button class="ghost" id="resimDonemOzeti" type="button">Dönem özeti (PDF)</button>
      ${paylasVar ? `<button class="ghost" id="resimPaylas">Paylaş</button>` : ""}
    </div>`);
  const ciz = async () => {
    const kutu = $("#resimOnizleme");
    if(!kutu) return;
    const tuval = await resimIndir({...RESIM_SECIM, onizleme: true});
    if(!(tuval instanceof HTMLCanvasElement)) return;
    const img = new Image();
    img.src = tuval.toDataURL("image/png");
    const bicimAd = RESIM_SECIM.bicim === "duvar" ? "kilit ekranı duvar kâğıdı"
      : RESIM_SECIM.bicim === "dikey" ? "telefon için dikey" : "geniş";
    img.alt = `Program resminin önizlemesi (${RESIM_SECIM.tema === "dark" ? "koyu" : "açık"} tema, ${bicimAd})`;
    kutu.dataset.bicim = RESIM_SECIM.bicim;
    kutu.replaceChildren(img);
  };
  $("#detailBody").querySelectorAll("[data-resim-tema],[data-resim-bicim]").forEach(b =>
    b.addEventListener("click", () => {
      const ad = b.dataset.resimTema ? "tema" : "bicim";
      RESIM_SECIM[ad] = b.dataset.resimTema || b.dataset.resimBicim;
      b.parentElement.querySelectorAll("button").forEach(x =>
        x.setAttribute("aria-pressed", String(x === b)));
      ciz();
    }));
  const kaydet = $("#resimKaydet");
  kaydet.addEventListener("click", () =>
    resimIndir({...RESIM_SECIM}).catch(err => hataBildir(kaydet, err)));
  const yazdir = $("#resimYazdir");
  if(yazdir) yazdir.addEventListener("click", () => {
    const dlg = $("#detail");
    if(dlg && dlg.open) dlg.close();
    setTimeout(() => window.print(), 60);
  });
  const ozetYazdir = $("#resimDonemOzeti");
  if(ozetYazdir) ozetYazdir.addEventListener("click", donemOzetiYazdir);
  const pay = $("#resimPaylas");
  if(pay) pay.addEventListener("click", () =>
    resimIndir({...RESIM_SECIM, paylas: true}).catch(err => {
      if(err && err.name === "AbortError") return;             // kullanıcı vazgeçti
      hataBildir(pay, err);
    }));
  ciz();
}

/* ---------- paylaşılabilir bağlantı (Faz 25/B4) ----------
   Program yalnız CRN'lerden ibaret. Adres çubuğuna yazınca arkadaşın da
   aynı ızgarayı görüyor.
   ✔ Gizlilik: CRN kişisel veri değil. Not, transkript, bölüm — hiçbiri
   bağlantıya GİRMİYOR. Bunu kullanıcıya da yazıyoruz, çünkü "programımı
   paylaşınca notlarım da gider mi" haklı bir soru. */
function paylasBaglantisi(){
  const crns = picks().map(p => p.sec.crn).filter(Boolean);
  const kok = location.href.split("#")[0];
  return crns.length ? `${kok}#crn=${crns.join(",")}` : "";
}

/* ★★ Faz 177 (#8) — SIFIR-BİLGİ ŞİFRELİ QR VE BAĞLANTI AKTARIMI.
   Üçüncü taraf sunucuya veya harici kütüphaneye sıfır istek: tamamen tarayıcı içi
   WebCrypto (PBKDF2 SHA-256 + AES-GCM 256-bit + CompressionStream gzip) ve
   saf JavaScript ISO/IEC 18004 Bayt-kipi QR kod üreteci. */
const _QR_EC_L = [
  null,
  [19, 7, 1, 19, 0, 0],
  [34, 10, 1, 34, 0, 0],
  [55, 15, 1, 55, 0, 0],
  [80, 20, 1, 80, 0, 0],
  [108, 26, 1, 108, 0, 0],
  [136, 18, 2, 68, 0, 0],
  [156, 20, 2, 78, 0, 0],
  [194, 24, 2, 97, 0, 0],
  [232, 30, 2, 116, 0, 0],
  [274, 18, 2, 68, 2, 69],
  [324, 20, 4, 81, 0, 0],
  [370, 24, 2, 92, 2, 93],
  [428, 26, 4, 107, 0, 0],
  [461, 30, 3, 115, 1, 116],
  [523, 22, 5, 87, 1, 88],
  [589, 24, 5, 98, 1, 99],
  [647, 28, 1, 107, 5, 108],
  [721, 30, 5, 120, 1, 121],
  [795, 28, 3, 113, 4, 114],
  [861, 28, 3, 107, 5, 108],
  /* Faz 267 — 21–40. Tablo 20'de (858 bayt) bitiyordu: 40 dersi olan öğrencinin
     bağlantısı ~1.400 bayt, yani QR kod hiç çıkmıyordu. */
  [932, 28, 4, 116, 4, 117], [1006, 28, 2, 111, 7, 112], [1094, 30, 4, 121, 5, 122],
  [1174, 30, 6, 117, 4, 118], [1276, 26, 8, 106, 4, 107], [1370, 28, 10, 114, 2, 115],
  [1468, 30, 8, 122, 4, 123], [1531, 30, 3, 117, 10, 118], [1631, 30, 7, 116, 7, 117],
  [1735, 30, 5, 115, 10, 116], [1843, 30, 13, 115, 3, 116], [1955, 30, 17, 115, 0, 0],
  [2071, 30, 17, 115, 1, 116], [2191, 30, 13, 115, 6, 116], [2306, 30, 12, 121, 7, 122],
  [2434, 30, 6, 121, 14, 122], [2566, 30, 17, 122, 4, 123], [2702, 30, 4, 122, 18, 123],
  [2812, 30, 20, 117, 4, 118], [2956, 30, 19, 118, 6, 119],
];
const _QR_HIZALA = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78],
  [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170],
];
const _QR_GF_EXP = new Uint8Array(512);
const _QR_GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for(let i = 0; i < 255; i++){
    _QR_GF_EXP[i] = x;
    _QR_GF_LOG[x] = i;
    x <<= 1;
    if(x & 256) x ^= 0x11d;
  }
  for(let i = 255; i < 512; i++) _QR_GF_EXP[i] = _QR_GF_EXP[i - 255];
})();
function _qrGfMul(a, b){
  return (a === 0 || b === 0) ? 0 : _QR_GF_EXP[_QR_GF_LOG[a] + _QR_GF_LOG[b]];
}
function _qrRsGen(ecSay){
  let poly = [1];
  for(let i = 0; i < ecSay; i++){
    const next = new Array(poly.length + 1).fill(0);
    const alfa = _QR_GF_EXP[i];
    for(let j = 0; j < poly.length; j++){
      next[j] ^= poly[j];
      next[j + 1] ^= _qrGfMul(poly[j], alfa);
    }
    poly = next;
  }
  return poly;
}
function _qrRsKalan(veri, ecSay){
  const gen = _qrRsGen(ecSay);
  const res = veri.concat(new Array(ecSay).fill(0));
  for(let i = 0; i < veri.length; i++){
    const k = res[i];
    if(!k) continue;
    for(let j = 1; j < gen.length; j++) res[i + j] ^= _qrGfMul(gen[j], k);
  }
  return res.slice(veri.length);
}
function _qrBchFormat(mask){
  const d = (1 << 3) | mask;
  let v = d << 10;
  for(let b = 14; b >= 10; b--) if((v >> b) & 1) v ^= 0x537 << (b - 10);
  return ((d << 10) | v) ^ 0x5412;
}
function _qrBchSurum(ver){
  let v = ver << 12;
  for(let b = 17; b >= 12; b--) if((v >> b) & 1) v ^= 0x1f25 << (b - 12);
  return (ver << 12) | v;
}
function _qrMaskKural(m, r, c){
  if(m === 0) return (r + c) % 2 === 0;
  if(m === 1) return r % 2 === 0;
  if(m === 2) return c % 3 === 0;
  if(m === 3) return (r + c) % 3 === 0;
  if(m === 4) return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
  if(m === 5) return ((r * c) % 2) + ((r * c) % 3) === 0;
  if(m === 6) return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
  return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
}
function _qrCezaPuan(g){
  const n = g.length;
  let puan = 0;
  for(let r = 0; r < n; r++){
    let runR = 1, runC = 1;
    for(let i = 1; i < n; i++){
      if(g[r][i] === g[r][i - 1]) runR++;
      else{ if(runR >= 5) puan += 3 + (runR - 5); runR = 1; }
      if(g[i][r] === g[i - 1][r]) runC++;
      else{ if(runC >= 5) puan += 3 + (runC - 5); runC = 1; }
    }
    if(runR >= 5) puan += 3 + (runR - 5);
    if(runC >= 5) puan += 3 + (runC - 5);
  }
  for(let r = 0; r < n - 1; r++) for(let c = 0; c < n - 1; c++){
    const k = g[r][c];
    if(k === g[r][c + 1] && k === g[r + 1][c] && k === g[r + 1][c + 1]) puan += 3;
  }
  return puan;
}
function qrMatrisUret(metin){
  const bayt = new TextEncoder().encode(String(metin || ""));
  let ver = 0;
  for(let v = 1; v < _QR_EC_L.length; v++){
    const bas = v < 10 ? 2 : 3;
    if(bayt.length <= _QR_EC_L[v][0] - bas){ ver = v; break; }
  }
  if(!ver) return null;
  const [topVeri, ecSay, b1, d1, b2, d2] = _QR_EC_L[ver];
  const bitler = [];
  const ekleBit = (v, n) => { for(let i = n - 1; i >= 0; i--) bitler.push((v >> i) & 1); };
  ekleBit(0b0100, 4);
  ekleBit(bayt.length, ver < 10 ? 8 : 16);
  for(let i = 0; i < bayt.length; i++) ekleBit(bayt[i], 8);
  const topBit = topVeri * 8;
  ekleBit(0, Math.min(4, Math.max(0, topBit - bitler.length)));
  while(bitler.length % 8 !== 0) bitler.push(0);
  let dolgu = 0;
  while(bitler.length < topBit){ ekleBit(dolgu % 2 ? 0x11 : 0xec, 8); dolgu++; }
  const kodlar = [];
  for(let i = 0; i < bitler.length; i += 8){
    let b = 0;
    for(let j = 0; j < 8; j++) b = (b << 1) | bitler[i + j];
    kodlar.push(b);
  }
  const blokVeri = [], blokEc = [];
  let idx = 0;
  for(let i = 0; i < b1 + b2; i++){
    const len = i < b1 ? d1 : d2;
    const parca = kodlar.slice(idx, idx + len);
    idx += len;
    blokVeri.push(parca);
    blokEc.push(_qrRsKalan(parca, ecSay));
  }
  const sonAkis = [];
  const maxLen = Math.max(d1, d2);
  for(let c = 0; c < maxLen; c++) for(let r = 0; r < blokVeri.length; r++) if(c < blokVeri[r].length) sonAkis.push(blokVeri[r][c]);
  for(let c = 0; c < ecSay; c++) for(let r = 0; r < blokEc.length; r++) sonAkis.push(blokEc[r][c]);

  const N = 17 + 4 * ver;
  const g = Array.from({length: N}, () => new Int8Array(N).fill(-1));
  const f = Array.from({length: N}, () => new Uint8Array(N));
  const koy = (r, c, v) => { if(r >= 0 && r < N && c >= 0 && c < N){ g[r][c] = v ? 1 : 0; f[r][c] = 1; } };
  const bulucu = (r0, c0) => {
    for(let dr = -1; dr <= 7; dr++) for(let dc = -1; dc <= 7; dc++){
      const r = r0 + dr, c = c0 + dc;
      if(r < 0 || r >= N || c < 0 || c >= N) continue;
      const koyu = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      koy(r, c, koyu ? 1 : 0);
    }
  };
  bulucu(0, 0); bulucu(0, N - 7); bulucu(N - 7, 0);
  const hz = _QR_HIZALA[ver];
  for(let i = 0; i < hz.length; i++) for(let j = 0; j < hz.length; j++){
    const r0 = hz[i], c0 = hz[j];
    if(f[r0][c0]) continue;
    for(let dr = -2; dr <= 2; dr++) for(let dc = -2; dc <= 2; dc++){
      koy(r0 + dr, c0 + dc, (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) ? 1 : 0);
    }
  }
  for(let i = 8; i < N - 8; i++){
    if(!f[6][i]) koy(6, i, (i % 2 === 0) ? 1 : 0);
    if(!f[i][6]) koy(i, 6, (i % 2 === 0) ? 1 : 0);
  }
  koy(4 * ver + 9, 8, 1);
  for(let i = 0; i < 9; i++){ if(!f[8][i]) koy(8, i, 0); if(!f[i][8]) koy(i, 8, 0); }
  for(let i = 0; i < 8; i++){ if(!f[8][N - 1 - i]) koy(8, N - 1 - i, 0); }
  for(let i = 0; i < 7; i++){ if(!f[N - 1 - i][8]) koy(N - 1 - i, 8, 0); }
  if(ver >= 7){
    const vs = _qrBchSurum(ver);
    for(let i = 0; i < 18; i++){
      const bit = (vs >> i) & 1;
      const a = Math.floor(i / 3), b = N - 11 + (i % 3);
      koy(a, b, bit); koy(b, a, bit);
    }
  }
  const akisBit = [];
  for(const by of sonAkis) for(let b = 7; b >= 0; b--) akisBit.push((by >> b) & 1);
  let bitI = 0, yukari = -1;
  for(let sag = N - 1; sag >= 1; sag -= 2){
    if(sag === 6) sag--;
    for(let adim = 0; adim < N; adim++){
      const r = yukari < 0 ? N - 1 - adim : adim;
      for(let s = 0; s < 2; s++){
        const c = sag - s;
        if(!f[r][c]){
          g[r][c] = bitI < akisBit.length ? akisBit[bitI++] : 0;
        }
      }
    }
    yukari = -yukari;
  }
  let enIyiMask = 0, enAzCeza = Infinity, enIyiGrid = null;
  for(let mask = 0; mask < 8; mask++){
    const cand = g.map((row, r) => row.map((val, c) =>
      f[r][c] ? val : (val ^ (_qrMaskKural(mask, r, c) ? 1 : 0))));
    const fmt = _qrBchFormat(mask);
    for(let i = 0; i < 6; i++){ cand[8][i] = (fmt >> (14 - i)) & 1; cand[N - 1 - i][8] = (fmt >> i) & 1; }
    cand[8][7] = (fmt >> 8) & 1; cand[8][8] = (fmt >> 7) & 1; cand[7][8] = (fmt >> 6) & 1;
    for(let i = 9; i < 15; i++) cand[14 - i][8] = (fmt >> (14 - i)) & 1;
    for(let i = 0; i < 8; i++) cand[8][N - 8 + i] = (fmt >> (7 - i)) & 1;
    const p = _qrCezaPuan(cand);
    if(p < enAzCeza){ enAzCeza = p; enIyiMask = mask; enIyiGrid = cand; }
  }
  return enIyiGrid;
}
/** `genislik`: kodun sığacağı yer (px). Bir kare tam sayı piksel: kesirli
    kare bulanık çiziliyor ve sıkı bir kodu kamera çözemiyor (Faz 267). */
function qrSvgUret(metin, genislik){
  const m = qrMatrisUret(metin);
  if(!m) return "";
  const n = m.length, pad = 4, t = n + pad * 2;
  const parcalar = [];
  for(let r = 0; r < n; r++) for(let c = 0; c < n; c++){
    if(m[r][c]) parcalar.push(`M${c + pad},${r + pad}h1v1h-1z`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t * Math.max(2, Math.min(5, Math.floor((genislik || 0) / t)))}" class="qrsvg" role="img" aria-label="Şifreli aktarım QR kodu"><rect width="${t}" height="${t}" fill="white"/><path d="${parcalar.join("")}" fill="black"/></svg>`;
}
function b64UrlKodla(u8){
  let s = "";
  for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64UrlCoz(metin){
  const b64 = String(metin || "").trim().replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64 + "===".slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function _akiTuket(stream){
  const r = stream.getReader();
  const parcalar = [];
  let top = 0;
  for(;;){
    const {done, value} = await r.read();
    if(done) break;
    parcalar.push(value);
    top += value.length;
  }
  const out = new Uint8Array(top);
  let off = 0;
  for(const p of parcalar){ out.set(p, off); off += p.length; }
  return out;
}
async function _hamSikistir(u8){
  if(typeof CompressionStream !== "function") return {flag: 0, data: u8};
  const cs = new CompressionStream("gzip");
  const w = cs.writable.getWriter();
  w.write(u8); w.close();
  return {flag: 1, data: await _akiTuket(cs.readable)};
}
async function _hamAc(u8, flag){
  if(!flag) return u8;
  if(typeof DecompressionStream !== "function") throw new Error("Bu tarayıcı paketi açamıyor; tarayıcınızı güncelleyin");
  const ds = new DecompressionStream("gzip");
  const w = ds.writable.getWriter();
  w.write(u8); w.close();
  return await _akiTuket(ds.readable);
}
async function sifreliPaketUret(nesne, parola){
  if(!globalThis.crypto || !globalThis.crypto.subtle) throw new Error("Tarayıcı WebCrypto API desteklemiyor");
  const pass = String(parola || "");
  if(pass.length < 4) throw new Error("Parola en az 4 karakter olmalıdır");
  const salt = crypto.getRandomValues(new Uint8Array(12));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ham = new TextEncoder().encode(JSON.stringify(nesne));
  const {flag, data} = await _hamSikistir(ham);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    {name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256"},
    keyMat, {name: "AES-GCM", length: 256}, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, data));
  const out = new Uint8Array(25 + ct.length);
  out.set(salt, 0); out.set(iv, 12); out[24] = flag; out.set(ct, 25);
  return "v1." + b64UrlKodla(out);
}
async function sifreliPaketCoz(kod, parola){
  if(!globalThis.crypto || !globalThis.crypto.subtle) throw new Error("Tarayıcı WebCrypto API desteklemiyor");
  let temiz = String(kod || "").trim();
  const hm = /[#&]sync=([A-Za-z0-9_.-]+)/.exec(temiz);
  if(hm) temiz = hm[1];
  if(!temiz.startsWith("v1.")) throw new Error("Geçersiz aktarım paketi biçimi");
  const ham = b64UrlCoz(temiz.slice(3));
  if(ham.length < 28) throw new Error("Paket bozuk veya eksik");
  const salt = ham.subarray(0, 12);
  const iv = ham.subarray(12, 24);
  const flag = ham[24];
  const ct = ham.subarray(25);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(parola || "")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    {name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256"},
    keyMat, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
  let dec;
  try{
    dec = new Uint8Array(await crypto.subtle.decrypt({name: "AES-GCM", iv}, key, ct));
  }catch(e){
    throw new Error("Parola hatalı veya paket bozulmuş");
  }
  const plain = await _hamAc(dec, flag);
  return JSON.parse(new TextDecoder().decode(plain));
}
/* ★★ FAZ 267 — PAKET ÖĞRENCİNİN BÜTÜN KAYDI. Eskiden burada elde olan
   alanlardan toplanıyordu (bölüm, dönem, transkript, seçili CRN'ler); kilitler,
   meşgul saatler, tercihler, izlenen dersler, alternatifler, denklikler, yol
   haritasında sabitlenenler yolda sessizce kayboluyordu. Şimdi motorun yarısını
   `aktarim.py` topluyor, tarayıcı kayıtları `yerelVeriTopla`dan geliyor.
   Kaydedilmemiş düzenleme varsa (`ekran`) o da taşınıyor. */
async function aktifDurumPaketiTopla(){
  const {paket} = await api("/api/aktarim", {});
  return {
    tur: "itucap-aktarim", surum: 2, tarih: bugunKodu(), motor: paket, local: yerelVeriTopla(),
    ekran: izgaraKaynagi() ? [] : picks().map(p => ({course: p.cand.course, crn: p.sec.crn})),
  };
}
/** Paketin içindekiler, uygulamadan önce gösterilecek kısa liste. */
function paketOzeti(p){
  const m = p.motor || {}, a = m.ayar || {}, s = p.setup || {};
  const say = v => (Array.isArray(v) ? v.length : 0);
  const secim = say(m.secim) || (say(p.picks) ? 1 : 0), O = yerelVeriOzet(p.local);
  const dosya = calismaAktifDosyaIdleri(p.local).length;
  return {
    anadal: a.anadal_program || s.anadalProgram || "", tarih: p.tarih || "", dosya,
    satir: [
      `${say(m.ders) || say(p.transcript)} ders`,
      secim ? `${secim} kayıtlı program` : "",
      say(m.alt) ? `${say(m.alt)} alternatif program` : "",
      say(a.kilitli) ? `${say(a.kilitli)} kilit` : "",
      say(a.mesgul) ? `${say(a.mesgul)} meşgul saat` : "",
      say(a.watch_courses) ? `${say(a.watch_courses)} izlenen ders` : "",
      m.denk ? `${(m.denk.match(/^\[\[denklik\]\]/gm) || []).length} denklik beyanı` : "",
      say(a.yol_sabit) ? `${say(a.yol_sabit)} yol haritası sabiti` : "",
      O.devamSayi ? `${O.devamSayi} devam kaydı` : "",
      O.takvimSayi ? `${O.takvimSayi} takvim öğesi` : "",
      O.puanSayi ? `${O.puanSayi} puan tablosu` : "",
    ].filter(Boolean),
  };
}
async function aktifDurumPaketiUygula(paket){
  const eski = !!paket && paket.tur === "itucap-sync";
  if(!eski && !(paket && paket.tur === "itucap-aktarim" && paket.motor))
    throw new Error("Beklenen aktarım nesnesi değil");
  let adres = location.href.split("#")[0];
  if(eski) await eskiPaketiUygula(paket);
  else{
    const son = await api("/api/aktarim/uygula", {paket: paket.motor});
    const ekran = Array.isArray(paket.ekran) ? paket.ekran : [];
    /* Kaydedilmemiş program: öbür cihazda kayıtlısı yoksa kaydediliyor, varsa
       yine kaydedilmemiş olarak açılıyor (kayıtlının üstüne yazmasın). */
    if(ekran.length && !(son.savedPicks && son.savedPicks.picks || []).length) await api("/api/picks", {picks: ekran});
    else if(ekran.length) adres += "#crn=" + ekran.map(p => String(p.crn).replace(/\D/g, "")).join(",");
  }
  /* Yedekteki kural: pakette olmayan kayıt bu cihazda da kalmıyor. */
  const yazilacak = yerelVeriYaz(paket.local);
  if(LIVE) await api("/api/kv", {items: yazilacak});
  try{ sessionStorage.setItem("itucap.aktarildi", "1"); }catch(e){ /* yalnız bildirim */ }
  /* Tema, dil ve bellekteki bütün kopyalar için tek güvenilir yol. */
  history.replaceState(null, "", adres);
  location.reload();
}
/** Faz 267'den önceki sürümün paketi (tur "itucap-sync"): yalnız taşıdığı alanlar. */
async function eskiPaketiUygula(paket){
  const s = paket.setup || {};
  if(s.anadalProgram) await api("/api/programs", {anadalProgram: s.anadalProgram, secondKind: s.secondKind || "",
    secondPrograms: s.secondPrograms || [], programCodes: s.programCodes || []});
  if(Array.isArray(paket.transcript)) await api("/api/transcript", {items: paket.transcript, replace: true});
  if(s.donem) await api("/api/donem", {donem: s.donem, capBaslangic: s.capBaslangic || 0});
  if(s.maxLoad && !s.maxLoadAuto) await api("/api/maxload", {maxLoad: s.maxLoad});
  if(Array.isArray(paket.picks) && paket.picks.length) await api("/api/picks", {picks: paket.picks});
}
/** Aktarımdan sonraki ilk açılışta bir kez söyle. */
function aktarimBildir(){
  try{
    if(!sessionStorage.getItem("itucap.aktarildi")) return;
    sessionStorage.removeItem("itucap.aktarildi");
  }catch(e){ return; }
  say2("Aktarım tamamlandı");
}
function sifreliAktarimDialog(gelenKod){
  const kisaKod = String(gelenKod || "").trim();
  const s = SETUP || {transcript: []}, dolu = tasinacakVeri();
  const dosya = calismaAktifDosyaIdleri().length;
  const dosyaNotu = n => n ? `<p class="meta">${n} çalışma dosyası (görsel/PDF) bağlantıya sığmaz; onlar, “Çalışma dosyalarını dahil et” seçilerek alınan tam yedekle taşınır.</p>` : "";
  const uret = `<section class="sifrelikutu">
        <h3>Bu cihazdan gönder</h3>
        ${dolu ? `<div class="meta">Transkript, programlar, tercihler, kilitler, denklikler, devam, takvim ve notlar: girdiğiniz her şey pakete girer.</div>
        ${dosyaNotu(dosya)}
        <label class="field"><span>Aktarım parolası (en az 4 karakter)</span>
          <input type="password" id="syncSifreUret" autocomplete="new-password" placeholder="Güçlü bir aktarım parolası belirleyin">
        </label>
        <div class="sifrelidugmeler">
          <button type="button" class="ghost primary" id="syncUretBtn">Şifreli QR ve bağlantı üret</button>
        </div>
        <div id="syncCikti" hidden>
          <div class="qrkutu" id="syncQrKutu"></div>
          <p class="meta" id="syncQrNot"></p>
          <label class="field"><span>Şifreli aktarım bağlantısı (#sync=…)</span>
            <input type="text" id="syncBaglantiMetin" class="mono" readonly>
          </label>
          <div class="sifrelidugmeler">
            <button type="button" class="ghost mini" id="syncKopyalaBtn">Bağlantıyı kopyala</button>
          </div>
        </div>
        <div class="msg" id="syncUretHata" role="status"></div>`
        : `<div class="meta">Bu cihazda henüz taşınacak veri yok.</div>`}
      </section>`;
  const al = `<section class="sifrelikutu">
        <h3>Bu cihaza al</h3>
        ${kisaKod ? `<div class="meta">Paket bağlantıyla geldi. Gönderen cihazda belirlediğiniz parolayı girin.</div>` : ""}
        <label class="field"${kisaKod ? " hidden" : ""}><span>Şifreli bağlantı veya #sync kodu</span>
          <textarea id="syncGelenKod" rows="3" class="mono" placeholder="https://…#sync=v1.… veya v1.…">${esc(kisaKod)}</textarea>
        </label>
        <label class="field"><span>Çözme parolası</span>
          <input type="password" id="syncSifreCoz" autocomplete="off" placeholder="Gönderen cihazda belirlediğiniz parola">
        </label>
        <div class="sifrelidugmeler">
          <button type="button" class="ghost${kisaKod ? " primary" : ""}" id="syncCozBtn">Paketi çöz ve önizle</button>
        </div>
        <div id="syncOnizleme" class="syncozet" hidden></div>
        <div class="msg" id="syncCozHata" role="status"></div>
      </section>`;
  openDialog(`
    <div class="eyebrow">Cihazlar arası aktarım</div>
    <h2>Şifreli QR kod ve bağlantı</h2>
    <div class="aciklama">Verileriniz bu tarayıcıda, parolanızla şifrelenir (AES-256-GCM); hiçbir sunucuya gönderilmez.</div>
    <div class="sifreliiki${kisaKod ? " tek" : ""}">${kisaKod ? al : uret + al}</div>`);
  if(kisaKod) $("#syncSifreCoz").focus();
  else if(dolu) sifreliUretBagla();
  $("#syncCozBtn").addEventListener("click", async () => {
    const err = $("#syncCozHata"), box = $("#syncOnizleme");
    err.textContent = ""; box.hidden = true;
    let p;
    try{ p = await sifreliPaketCoz($("#syncGelenKod").value, $("#syncSifreCoz").value); }
    catch(e){ err.textContent = e.message; return; }
    const o = paketOzeti(p);
    box.innerHTML = `<b>Paket çözüldü</b>
      <ul class="syncliste">${[o.anadal || "bölüm yok", ...o.satir].map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      ${dosyaNotu(o.dosya)}
      ${dolu ? `<p class="uyari">Bu cihazdaki kayıtlar silinir, yerine bunlar gelir (şu an: ${esc(s.anadalProgram || "bölüm yok")}, ${s.transcript.length} ders).</p>` : ""}
      <div class="sifrelidugmeler">
        ${dolu && window.__ITUCAP_YEDEK__ ? `<button type="button" class="ghost" id="syncOnceYedek">Önce mevcut verileri indir</button>` : ""}
        <button type="button" class="ghost primary" id="syncUygulaBtn">Bu cihaza uygula</button>
      </div>
      <p class="meta" id="syncBekle" role="status"></p>`;
    box.hidden = false;
    const y = $("#syncOnceYedek");
    if(y) y.addEventListener("click", () => window.__ITUCAP_YEDEK__.indir({materyalDahil: false}));
    $("#syncUygulaBtn").addEventListener("click", async () => {
      const b = $("#syncUygulaBtn"); b.disabled = true; b.textContent = "Uygulanıyor…";
      if(siteMi()) $("#syncBekle").textContent = "Bu cihazda ilk açılışsa hesaplayıcı hazırlanırken yarım dakika sürebilir.";
      try{ await aktifDurumPaketiUygula(p); }
      catch(e){
        b.disabled = false; b.textContent = "Bu cihaza uygula";
        $("#syncBekle").textContent = ""; err.textContent = e.message;
      }
    });
  });
}
function sifreliUretBagla(){
  $("#syncUretBtn").addEventListener("click", async () => {
    const err = $("#syncUretHata"), b = $("#syncUretBtn"); err.textContent = "";
    b.disabled = true;
    try{
      const kod = await sifreliPaketUret(await aktifDurumPaketiTopla(), $("#syncSifreUret").value);
      const url = `${location.href.split("#")[0]}#sync=${kod}`;
      $("#syncBaglantiMetin").value = url;
      $("#syncCikti").hidden = false;
      $(".sifreliiki").classList.add("tek");              // QR okunacak kadar büyük olsun
      const kutu = $("#syncQrKutu");
      kutu.hidden = false;
      const svg = qrSvgUret(url, kutu.clientWidth - 16);
      kutu.innerHTML = svg;
      kutu.hidden = !svg;
      aracKaydir("#syncQrKutu", $("#detail"));
      $("#syncQrNot").textContent = svg
        ? "Öbür cihazın kamerasıyla okutun, açılan sayfada aynı parolayı girin. iPhone’da ana ekrandaki uygulamaya almak için bağlantıyı kopyalayıp uygulamada bu pencereye yapıştırın."
        : "Verileriniz tek bir QR koda sığmıyor. Bağlantıyı kopyalayıp öbür cihaza gönderin ya da tam yedek dosyasını kullanın.";
      say2("Şifreli aktarım paketi oluşturuldu");
    }catch(e){
      err.textContent = e.message;
    }finally{ b.disabled = false; }
  });
  $("#syncKopyalaBtn").addEventListener("click", () => {
    const metin = $("#syncBaglantiMetin").value || "";
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).catch(() => {});
    say2("Şifreli aktarım bağlantısı kopyalandı");
  });
}

function baglantidanYukle(){
  const sm = /[#&]sync=([A-Za-z0-9_.-]+)/.exec(location.hash || "");
  if(sm && sm[1]){
    sifreliAktarimDialog(sm[1]);
    return true;
  }
  const m = /[#&]crn=([\d,]+)/.exec(location.hash || "");
  if(!m || !LIVE) return false;
  const liste = m[1].split(",").filter(Boolean);
  if(!liste.length) return false;
  api("/api/crn", {crns: liste}).then(cevap => {
    const bulunan = (cevap.crn && cevap.crn.found) || [];
    const eksik = (cevap.crn && cevap.crn.missing) || [];
    if(bulunan.length) loadFromCrn(bulunan);
    /* ⚠️ Bulunamayan CRN sessizce atılmıyor: bağlantıdaki 6 dersin 4'ü
       gelirse hangi ikisinin düştüğü yazmalı. */
    if(eksik.length) alertLine(
      `Bağlantıdaki ${eksik.length} CRN katalogda bulunamadı: ${eksik.join(", ")}`);
  }).catch(err => alertLine("Bağlantı yüklenemedi: " + err.message));
  return true;
}

/* ---------- kayıt öncesi kontrol (Faz 25/C1) ----------
   ★ Araç bu bilgilerin HEPSİNİ zaten biliyordu ama beş ayrı bölüme
   dağılmıştı: tavan üstte, taban ortada, çakışma ızgarada, kontenjan
   tabloda. Kayıt tuşuna basmadan önce tek ekranda görülmesi gereken şey.

   ⚠️ Üç durumlu: ✓ tamam · ✗ sorun var · — BURADAN BAKILAMAZ. Üçüncüsü
   şart; ör. transkript girilmemişse tavan bilinmiyor demektir, "tamam"
   demek olmaz. */
function kayitKontrol(){
  const ps = picks();
  const L = DATA.load || {};
  const t = totals();
  const satirlar = [];
  const ekle = (ok, ad, not) => satirlar.push({ok, ad, not});

  // 1) Kredi tavanı
  if(L.noTranscript || L.noGrades)
    ekle(null, "Kredi sınırı", L.noGrades
      ? "harf notu girilmediğinden sınır bilinmemektedir"
      : "transkript girilmediğinden sınır bilinmemektedir");
  else
    ekle(t.credits <= DATA.maxLoad + 1e-9, "Kredi sınırı",
         `${t.credits} / ${DATA.maxLoad} ${DATA.unitLabel}`);

  // 2) Çakışma — ızgaradaki kuralın AYNISI
  const carpisan = [];
  ps.forEach((a, i) => ps.slice(i + 1).forEach(b => {
    if(clash(a.sec, b.sec)) carpisan.push(`${a.cand.course} ↔ ${b.cand.course}`);
  }));
  ekle(!carpisan.length, "Saat çakışması", carpisan.join(", ") || "bulunmuyor");

  // 3) Kontenjan
  const doluOlan = ps.filter(p => !p.sec.free).map(p => p.cand.course);
  ekle(!doluOlan.length, "Kontenjan",
       doluOlan.length ? "dolu: " + doluOlan.join(", ")
                       : `${ps.length} şubede kontenjan mevcut (${esc(veriTarihi())} verisi;
                          kayıt sırasında OBS'deki güncel sayıyı kontrol ediniz)`);

  // 4) Yarıyıl tabanı — YALNIZ ÇAP varsa ve başlangıç yarıyılı beyan edilmişse.
  // ⚠️ Beyan yoksa "tamam" değil, "bakılamıyor": yönerge tabanı başlangıç
  // yarıyılına bağlıyor ve biz onu bilmiyoruz.
  const F = DATA.secondFloor;
  if(F && !F.undeclared){
    const ikinci = +ps.filter(p => p.cand.role !== "ANADAL" && p.cand.role !== "PLAN_DISI")
                      .reduce((a, p) => a + (p.cand.credits || 0), 0).toFixed(1);
    ekle(ikinci + 1e-9 >= F.min, "İkinci anadal tabanı",
         `${ikinci} / ${F.min} kredi`);
  }else if(F){
    ekle(null, "İkinci anadal tabanı",
         "ÇAP'a başlanan yarıyıl belirtilmediğinden taban değerlendirilmedi");
  }

  // 5) CRN'ler elinde mi
  const crnYok = ps.filter(p => !p.sec.crn).map(p => p.cand.course);
  ekle(!crnYok.length, "Her dersin CRN'i var", crnYok.join(", ") || `${ps.length} CRN`);

  const isaret = (ok) => ok === null ? "—" : (ok ? "✓" : "✗");
  const sinif = (ok) => ok === null ? "unknown" : (ok ? "ok" : "bad");
  return `<div class="field"><span>Kayıt öncesi kontrol</span>
    <div class="checks">${satirlar.map(r => `
      <div class="check ${sinif(r.ok)}"><span class="mark">${isaret(r.ok)}</span>
        <span><b>${esc(r.ad)}</b> <span class="meta">${r.not}</span></span></div>`).join("")}
    </div>
    <span class="hint">&#8220;—&#8221; işareti, koşulun bu araçla denetlenemediğini
      gösterir; koşulun sağlandığı anlamına gelmez. Kontenjan sayıları son veri
      tazelemesine aittir.</span></div>`;
}

function subeHizEtiketi(sec){
  const v = sec && sec.velocity;
  if(!v || !v.band) return null;
  const ad = {
    kritik: "kritik doluş",
    hizli: "hızlı doluyor",
    tukendi: "tükendi",
    rahat: "sakin",
    dengeli: "dengeli",
  }[v.band] || "";
  if(!ad) return null;
  const detay = v.snapshots >= 2 && v.delta > 0
    ? `${v.snapshots} taramada +${v.delta} kayıt`
    : (v.band === "kritik" ? "doluluk %85 üzeri veya son 3 yer"
      : v.band === "rahat" ? "geniş kontenjan" : "mevcut taramaya göre");
  return {band: v.band, label: ad, title: `${ad} (${detay})`};
}
function subeHizRozet(sec){
  const h = subeHizEtiketi(sec);
  if(!h || h.band === "tukendi" || h.band === "dengeli") return "";
  if(h.band === "rahat" && (!(sec.velocity && sec.velocity.snapshots >= 2))) return "";
  return ` <span class="yerdurum hiz${esc(h.band)}" title="${esc(h.title)}">${esc(h.label)}</span>`;
}
/* ★★ FAZ 211 — DOLUŞ GEÇMİŞİ (liste 10.12.2026, madde 3).
   Kayıt haftası arşivi (Faz 198) 30 dakikada bir kontenjan görüntüsü
   topluyor. Buradan iki cümle:
   · bu dönem (ekle-bırakta işe yarar): "bu şube kayıt açıldıktan 40 dk sonra doldu";
   · geçen yılın aynı dönemi (CRN'ler değiştiği için ders koduyla):
     "geçen yıl 4 şubenin 3'ü doldu, en hızlısı 2 saatte".
   Veri: sitede `kontenjan-gecmis.json` (yayında arşivden), yerelde
   `/api/kontenjangecmis` (`make kontenjan-gecmis`). Arşiv yoksa sessiz.
   Süreler 30 dakikalık görüntülerden: "ilk 30 dakikada"dan kesin değil. */
let KONTENJAN_GECMIS = null;            // Promise
let KONTENJAN_GECMIS_VERI = null;       // yüklenince {donem, donemler}
function kontenjanGecmisAl(){
  if(KONTENJAN_GECMIS) return KONTENJAN_GECMIS;
  const bos = {donem: "", donemler: {}};
  if(window.__ITUCAP_API__){
    KONTENJAN_GECMIS = fetch("kontenjan-gecmis.json").then(r => r.ok ? r.json() : bos).catch(() => bos);
  }else if(LIVE){
    KONTENJAN_GECMIS = api("/api/kontenjangecmis", {}).then(r => r.gecmis || bos).catch(() => bos);
  }else{
    KONTENJAN_GECMIS = Promise.resolve(bos);
  }
  KONTENJAN_GECMIS = KONTENJAN_GECMIS.then(g => { KONTENJAN_GECMIS_VERI = g || bos; return KONTENJAN_GECMIS_VERI; });
  return KONTENJAN_GECMIS;
}
/** 30 dakikalık görüntülerden doluş süresi, okunur biçimde. */
function dolmaSuresiYazi(dk){
  if(dk == null) return "";
  if(dk <= 30) return "ilk 30 dakikada";
  if(dk < 120) return `${dk} dakikada`;
  if(dk < 48 * 60) return `${Math.round(dk / 60)} saatte`;
  return `${Math.round(dk / 1440)} günde`;
}
/** Saf: bir ders/şube için gösterilecek satırlar ve kayıt sırası için risk.
    @param {{donem:string, donemler:Object<string, any>}} G */
function dolmaGecmisi(G, ders, crn){
  const out = {satirlar: [], hizli: false};
  if(!G || !G.donem || !G.donemler) return out;
  const bu = G.donemler[G.donem];
  const once = G.donemler[String(Number(G.donem) - 100)];
  const c = bu && crn ? (bu.crn || {})[crn] : null;
  if(c){
    if(c[1]) out.satirlar.push("Bu dönem kayıt açılırken zaten doluydu");
    else if(c[0] != null){
      out.satirlar.push(`Bu dönem kayıt açıldıktan sonra ${dolmaSuresiYazi(c[0])} doldu`);
      if(c[0] <= 60) out.hizli = true;
    }
  }
  const d = once && ders ? (once.ders || {})[ders] : null;
  if(d){
    const [n, dolan, basta, , enHizli] = d;
    if(dolan + basta === 0) out.satirlar.push(`Geçen yıl ${n} şubenin hiçbiri dolmadı`);
    else{
      out.satirlar.push(enHizli != null
        ? `Geçen yıl ${n} şubenin ${dolan + basta} tanesi doldu, en hızlısı ${dolmaSuresiYazi(enHizli)}`
        : `Geçen yıl ${n} şubenin ${dolan + basta} tanesi doldu`);
      if((enHizli != null && enHizli <= 60) || basta) out.hizli = true;
    }
  }
  return out;
}
function dolmaGecmisiHTML(ders, crn){
  const g = dolmaGecmisi(KONTENJAN_GECMIS_VERI, ders, crn);
  return g.satirlar.length
    ? `<div class="meta kggecmis">${g.satirlar.map(x => `<span>${esc(x)}</span>`).join(" · ")}</div>` : "";
}
function watchYapilandirmaHTML(dersler){
  const liste = [...new Set((dersler || []).filter(Boolean).map(String))].slice(0, 12);
  if(!liste.length) return "";
  /* Faz 262 — sitede terminal ve settings.toml yok; düğme sitede çalışıyor. */
  if(typeof siteMi === "function" && siteMi()) return izlemeKutusuHTML();
  const toml = `izleme = [${liste.map(c => `"${c}"`).join(", ")}]`;
  const komut = `make watch ARGS="--kayit"`;
  return `<details class="field kgwatchkutu">
    <summary class="kgwatchozet">Otomatik kontenjan takibi (make watch)</summary>
    <div class="why">Kayıt sabahında bu derslerde kontenjan açıldığında bildirim almak için <span class="mono">settings.toml</span> dosyanıza aşağıdaki satırı ekleyip komutu çalıştırabilirsiniz:</div>
    <pre class="mono kgwatchkod">${esc(toml)}
${esc(komut)}</pre>
    <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;margin-top:var(--sp-2)">
      <button type="button" class="ghost mini" data-watch-kopyala="${esc(toml + "\n" + komut)}">Komut ve ayarı kopyala</button>
    </div>
  </details>`;
}
function keplerYedekZinciri(list, altHarita){
  const kitlikPuan = p => {
    const s = p.sec || {};
    const bos = Math.max(0, Number(s.free || 0));
    const band = (s.velocity && s.velocity.band) || "";
    const risk = band === "kritik" || band === "hizli" ? 200 : 0;
    const yedekSay = ((altHarita && altHarita.get(p.cand.course)) || []).filter(o => !o.carpisan.length && o.s.free > 0).length;
    const rolBonus = p.cand.role === "ANADAL" ? 10 : 0;
    /* Faz 211 — geçen yıl (ya da bu dönem) bir saat içinde dolduysa öne. */
    const gecmis = dolmaGecmisi(KONTENJAN_GECMIS_VERI, p.cand.course, p.sec.crn).hizli ? 150 : 0;
    return (bos === 0 ? 1000 : Math.max(0, 100 - bos)) + risk + gecmis + Math.max(0, 30 - yedekSay * 5) + rolBonus;
  };
  const oncelikSirasi = list.slice().sort((a, b) => kitlikPuan(b) - kitlikPuan(a) || a.cand.course.localeCompare(b.cand.course));
  const sekmeSatiri = oncelikSirasi.map(p => p.sec.crn).filter(Boolean).join("\t");
  const oncelikSatiri = oncelikSirasi.map(p => p.sec.crn).filter(Boolean).join(" ");
  const adaylar = (M().candidates || []);
  const seciliKodlar = new Set(list.map(p => p.cand.course));
  const havuzYedek = new Map();
  list.forEach(p => {
    const havuzlar = (p.cand.slots || []).filter(Boolean);
    if(!havuzlar.length) return;
    const disindaki = list.filter(q => q.cand.course !== p.cand.course);
    const bulunan = [];
    adaylar.forEach(c => {
      if(c.course === p.cand.course || seciliKodlar.has(c.course)) return;
      const ayniHavuz = (c.slots || []).find(sl => havuzlar.includes(sl));
      if(!ayniHavuz) return;
      const acikSube = (c.sections || []).slice()
        .filter(s => s.free > 0 && !disindaki.some(q => clash(s, q.sec)))
        .sort((x, y) => Number(y.free || 0) - Number(x.free || 0))[0];
      if(acikSube) bulunan.push({course: c.course, sec: acikSube, pool: ayniHavuz});
    });
    if(bulunan.length) havuzYedek.set(p.cand.course, bulunan.slice(0, 3));
  });
  const planB = [];
  const degisiklik = [];
  oncelikSirasi.forEach(p => {
    const band = (p.sec.velocity && p.sec.velocity.band) || "";
    if(p.sec.free > 0 && band !== "kritik"){
      planB.push(p.sec.crn);
      return;
    }
    const ayniYedek = ((altHarita && altHarita.get(p.cand.course)) || []).find(o => !o.carpisan.length && o.s.free > 0);
    if(ayniYedek){
      planB.push(ayniYedek.s.crn);
      degisiklik.push({fromCourse: p.cand.course, toCourse: p.cand.course, crn: ayniYedek.s.crn, kind: "sube"});
      return;
    }
    const hv = (havuzYedek.get(p.cand.course) || [])[0];
    if(hv){
      planB.push(hv.sec.crn);
      degisiklik.push({fromCourse: p.cand.course, toCourse: hv.course, crn: hv.sec.crn, kind: "havuz"});
      return;
    }
    planB.push(p.sec.crn);
  });
  return {oncelikSirasi, sekmeSatiri, oncelikSatiri, havuzYedek, planB: planB.join(" "), degisiklik};
}

/** Metni panoya kopyalar; düğme bir an ✓ gösterir. */
const kopyalaMetin = (txt, btn) => {
  const done = () => { if(btn){ const e = btn.textContent; btn.textContent = "✓"; setTimeout(() => { btn.textContent = e; }, 1200); } };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done).catch(done);
  }else{
    const t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select();
    try{ document.execCommand("copy"); }catch(e){} t.remove(); done();
  }
};

function crnDialog(){
  const ps = picks();
  if(!ps.length){ openDialog(`<div class="empty">Programda ders bulunmamaktadır.</div>`); return; }
  /* Faz 211 — doluş geçmişi henüz yüklenmediyse yükle; gelince pencere hâlâ
     açıksa bir kez yeniden çiz (sıra ve satırlar değişebilir). */
  if(!KONTENJAN_GECMIS_VERI){
    kontenjanGecmisAl().then(g => {
      if(g && Object.keys(g.donemler || {}).length && $("#kgListe")) crnDialog();
    });
  }
  const list = ps.slice().sort((a, b) => a.cand.course.localeCompare(b.cand.course));
  const line = list.map(p => p.sec.crn).join(" ");
  /* ★ Faz 25/B2 — YEDEK PLAN. Eskiden yalnız "öbür CRN'ler" listeleniyordu;
     hangisinin çakıştığı, hangisinde yer kaldığı yazmıyordu. Kayıt gününde
     lazım olan cümle şu: "10493 dolarsa 10495'e geç, çakışma yok". */
  const alts = list.map(p => {
    const others = p.cand.sections.filter(s => s.crn !== p.sec.crn)
      .map(s => {
        const carpisan = conflictsWith(s, p.cand.course);
        return {s, carpisan, sira: (carpisan.length ? 1 : 0) * 1000 - s.free};
      })
      .sort((a, b) => a.sira - b.sira);
    return {course: p.cand.course, sec: p.sec, others};
  }).filter(x => x.others.length);
  const altHarita = new Map(alts.map(a => [a.course, a.others]));
  const savas = keplerYedekZinciri(list, altHarita);
  const tamamSay = list.filter(p => kayitKontrolAl(p.sec.crn)).length;
  openDialog(`
    <div class="eyebrow">Kayıt günü</div>
    <div class="basliksatir">
      <h2>CRN listesi ve kayıt takibi</h2>
      ${bilgiDugmeHTML("crnBilgi", "Kayıt günü açıklaması")}
      <span class="chip" id="kgIlerleme">${tamamSay} / ${list.length} kayıtlı</span>
    </div>
    ${bilgiKutuHTML("crnBilgi", `Ders kaydı ${disLink("kepler")} üzerinden, “Ders Kayıt İşlemleri” ekranına CRN girilerek yapılır. Araç, ders kaydını sizin adınıza yapmaz; bu liste kayıt ekranına elle girilmek üzere hazırlanmıştır. Kayıttan hemen önce güncel kontenjan ${disLink("obsProgram")} sayfasından kontrol edilebilir.`)}
    ${kayitTakvimiHTML()}
    ${kayitKontrol()}
    <div class="kgsavas" id="kgSavasKutu">
      <div class="kgsavasust">
        <b>Kepler kayıt sabahı hızlı sıra</b>
        <span class="meta">Az boş yeri olan ve hızlı dolan CRN'ler öne alınmıştır.</span>
      </div>
      <div class="kgonceliksatir mono">${savas.oncelikSirasi.map(p =>
        `<span class="chip">${esc(p.sec.crn)} · ${esc(p.cand.course)}</span>`).join("")}</div>
      <div class="kgsavasdugmeler">
        <button type="button" class="ghost mini" id="kgOncelikKopyala">Öncelik sırasını kopyala</button>
        <button type="button" class="ghost mini" id="kgSekmeliKopyala">Sekmeli kopyala (Kepler kutuları)</button>
        ${savas.degisiklik.length ? `<button type="button" class="ghost mini primary" id="kgPlanBUygula">Plan B CRN zincirini uygula (${savas.degisiklik.length})</button>` : `<button type="button" class="ghost mini" id="kgPlanBKopyala">Plan B CRN kopyala</button>`}
      </div>
    </div>
    <label class="field"><span>Tümü (kopyala)</span>
      <input type="text" id="crnLine" class="mono" readonly value="${esc(line)}">
      <span class="hint" id="crnCopied"></span></label>
    <div class="kgliste" id="kgListe">${list.map(p => {
      const ok = kayitKontrolAl(p.sec.crn);
      const yedekler = (altHarita.get(p.cand.course) || []).filter(o => !o.carpisan.length);
      const havuzlar = savas.havuzYedek.get(p.cand.course) || [];
      const toplamYedek = yedekler.length + havuzlar.length;
      const saat = p.sec.meetings.length
        ? p.sec.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ")
        : saatsizYazi(p.sec, "kisa");
      return `<div class="kgsatir${ok ? " tamam" : ""}" data-kg-crn="${esc(p.sec.crn)}">
        <div class="kgust">
          <label class="kgsol">
            <input type="checkbox" data-kg-onay="${esc(p.sec.crn)}"${ok ? " checked" : ""} aria-label="${esc(p.cand.course)} kayıt oldu">
            <b class="mono">${esc(p.sec.crn)}</b>
            <b class="mono">${esc(p.cand.course)}</b>
            <span class="tag ${p.cand.role === "ANADAL" ? "ANADAL" : "CAP"}">${esc(rolYazi(p.cand.role))}</span>
            <span class="meta mono">${esc(saat)} · <span class="${p.sec.free ? "" : "over"}">${p.sec.free ? p.sec.free + " boş" : "dolu"}</span></span>${subeHizRozet(p.sec)}
          </label>
          <span style="display:flex;gap:var(--sp-1);flex-wrap:wrap">
            <button type="button" class="ghost mini" data-kg-kopyala="${esc(p.sec.crn)}">Kopyala</button>
            ${toplamYedek ? `<button type="button" class="ghost mini" data-kg-yedekac="${esc(p.cand.course)}">Doldu — yedek (${toplamYedek})</button>` : ""}
          </span>
        </div>
        ${dolmaGecmisiHTML(p.cand.course, p.sec.crn)}
        ${toplamYedek ? `<div class="kgyedek" data-kg-yedekkutu="${esc(p.cand.course)}" hidden>${yedekler.slice(0, 4).map(o => `<div class="kgyedeksatir">
          <span><b class="mono">${esc(o.s.crn)}</b> · <span class="mono">${o.s.free ? o.s.free + " boş" : "dolu"}</span> ·
            <span class="meta mono">${o.s.meetings.length ? o.s.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ") : "saati yok"}</span>${
              o.s.instructor ? ` · ${esc(o.s.instructor)}` : ""}</span>
          <button type="button" class="ghost mini" data-kg-gec="${esc(p.cand.course)}" data-crn="${esc(o.s.crn)}">Buna geç ve kopyala</button>
        </div>`).join("")}${havuzlar.map(h => `<div class="kgyedeksatir">
          <span><span class="chip">${esc(h.pool)} yedeği</span> <b class="mono">${esc(h.course)}</b> · <b class="mono">${esc(h.sec.crn)}</b> · <span class="mono">${h.sec.free} boş</span></span>
          <button type="button" class="ghost mini" data-kg-havuzgec="${esc(p.cand.course)}" data-yeni="${esc(h.course)}" data-crn="${esc(h.sec.crn)}">Dersi değiştir ve kopyala</button>
        </div>`).join("")}</div>` : ""}
      </div>`;
    }).join("")}</div>
    ${alts.length ? `<details class="field"${
      list.some(p => !p.sec.free) ? " open" : ""}>
      <summary style="cursor:pointer;font-size:var(--fs-md);color:var(--seal)"
        >Yedek plan — seçilen şubenin dolması durumunda</summary>
      <div class="scroll" style="max-height:240px" tabindex="0" role="region" aria-label="Yedek şubeler">
        <table class="trtable"><tbody>${alts.map(a => `<tr>
          <td style="vertical-align:top"><b class="mono">${esc(a.course)}</b>
            <div class="meta mono">mevcut: ${esc(a.sec.crn)}</div></td>
          <td>${a.others.map(o => `<div class="yedek ${
              o.carpisan.length ? "carpisir" : (o.s.free ? "uyar" : "dolu")}">
            <b class="mono">${esc(o.s.crn)}</b>
            <span class="mono">${o.s.free ? o.s.free + " boş" : "dolu"}</span>
            <span class="meta mono">${o.s.meetings.length
              ? o.s.meetings.map(m => `${DAYS[m.day-1]} ${hhmm(m.start)}`).join(", ")
              : "saati yok"}</span>
            <span class="meta">${o.carpisan.length
              ? "çıkarılır: " + o.carpisan.map(x => esc(x.cand.course)).join(", ")
              : "çakışmıyor"}</span>
          </div>`).join("")}</td></tr>`).join("")}</tbody></table>
      </div></details>` : ""}
    ${(DATA.alternatives || []).length ? `<details class="field"${
      list.some(p => !p.sec.free) ? " open" : ""}>
      <summary style="cursor:pointer;font-size:var(--fs-md);color:var(--seal)"
        >Alternatif programlar (${DATA.alternatives.length})</summary>
      ${DATA.alternatives.map((a, idx) => {
        const o = altOzet(a.picks);
        return `<div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:var(--sp-2)">
            <span><b>${esc(a.name)}</b> · ${o.n} ders · ${o.kredi} kredi${o.dolu.length ? ` · dolu: ${o.dolu.map(esc).join(", ")}` : ""}</span>
            <button type="button" class="ghost mini" data-kg-altyukle="${idx}">Bu plana geç</button>
          </div>
          <input type="text" class="mono" readonly value="${esc(a.picks.map(p => p.crn).join(" "))}"></div>`;
      }).join("")}</details>` : ""}
    ${watchYapilandirmaHTML(list.map(p => p.cand.course))}`);
  const oncBtn = $("#kgOncelikKopyala");
  if(oncBtn) oncBtn.addEventListener("click", () => {
    kopyalaMetin(savas.oncelikSatiri, oncBtn);
    say2("Öncelik sırası CRN listesi kopyalandı");
  });
  const sekBtn = $("#kgSekmeliKopyala");
  if(sekBtn) sekBtn.addEventListener("click", () => {
    kopyalaMetin(savas.sekmeSatiri, sekBtn);
    say2("Sekme ayrımlı CRN listesi kopyalandı");
  });
  const pbKBtn = $("#kgPlanBKopyala");
  if(pbKBtn) pbKBtn.addEventListener("click", () => {
    kopyalaMetin(savas.planB, pbKBtn);
    say2("Plan B CRN listesi kopyalandı");
  });
  const pbUBtn = $("#kgPlanBUygula");
  if(pbUBtn) pbUBtn.addEventListener("click", () => {
    savas.degisiklik.forEach(d => {
      if(d.kind === "sube") choose(d.toCourse, d.crn);
      else{
        sel = sel.filter(x => x.course !== d.fromCourse);
        sel.push({course: d.toCourse, crn: d.crn});
      }
    });
    render();
    kopyalaMetin(savas.planB, pbUBtn);
    say2(`Plan B uygulandı (${savas.degisiklik.length} ders) ve CRN'ler kopyalandı`);
    crnDialog();
  });
  const input = $("#crnLine");
  if(input){
    input.addEventListener("click", () => {
      input.select();
      try{ document.execCommand("copy"); $("#crnCopied").textContent = "kopyalandı ✓"; }
      catch(e){ $("#crnCopied").textContent = "seçildi; Cmd+C (Ctrl+C) ile kopyalayınız"; }
    });
    $("#crnCopied").textContent = "tıklandığında kopyalanır";
  }
  $("#detailBody").querySelectorAll("[data-kg-onay]").forEach(cb => cb.addEventListener("change", () => {
    kayitKontrolAyarla(cb.dataset.kgOnay, cb.checked);
    const sat = cb.closest(".kgsatir");
    if(sat) sat.classList.toggle("tamam", cb.checked);
    const n = list.filter(p => kayitKontrolAl(p.sec.crn)).length;
    const il = $("#kgIlerleme");
    if(il) il.textContent = `${n} / ${list.length} kayıtlı`;
    renderBugun();                                                  // Faz 255: ortak işaret
  }));
  $("#detailBody").querySelectorAll("[data-kg-kopyala]").forEach(b => b.addEventListener("click", () => {
    kopyalaMetin(b.dataset.kgKopyala, b);
    say2(`CRN ${b.dataset.kgKopyala} kopyalandı`);
  }));
  $("#detailBody").querySelectorAll("[data-watch-kopyala]").forEach(b => b.addEventListener("click", () => {
    kopyalaMetin(b.dataset.watchKopyala || "", b);
    say2("İzleme yapılandırması kopyalandı");
  }));
  $("#detailBody").querySelectorAll("[data-kg-yedekac]").forEach(b => b.addEventListener("click", () => {
    const kutu = $("#detailBody").querySelector(`[data-kg-yedekkutu="${CSS.escape(b.dataset.kgYedekac)}"]`);
    if(kutu) kutu.hidden = !kutu.hidden;
  }));
  $("#detailBody").querySelectorAll("[data-kg-gec]").forEach(b => b.addEventListener("click", () => {
    choose(b.dataset.kgGec, b.dataset.crn);
    kopyalaMetin(b.dataset.crn);
    say2(`${b.dataset.kgGec} → CRN ${b.dataset.crn} (kopyalandı)`);
    crnDialog();
  }));
  $("#detailBody").querySelectorAll("[data-kg-havuzgec]").forEach(b => b.addEventListener("click", () => {
    sel = sel.filter(x => x.course !== b.dataset.kgHavuzgec);
    sel.push({course: b.dataset.yeni, crn: b.dataset.crn});
    render();
    kopyalaMetin(b.dataset.crn);
    say2(`${b.dataset.kgHavuzgec} → ${b.dataset.yeni} CRN ${b.dataset.crn} (kopyalandı)`);
    crnDialog();
  }));
  $("#detailBody").querySelectorAll("[data-kg-altyukle]").forEach(b => b.addEventListener("click", () => {
    const a = (DATA.alternatives || [])[+b.dataset.kgAltyukle];
    if(!a) return;
    altYukle(a);
    crnDialog();
  }));
}

/* ---------- veriyi tazele ---------- */
function wireRefresh(){
  const btn = $("#refreshBtn");
  if(!btn) return;
  /* ★ Tarayıcıda (statik site) tarama yapılamaz: `httpx`/`selectolax` yok,
     üstelik OBS'ye tarayıcıdan istek atmak CORS'a takılır. Çalışmayacak bir
     düğme göstermek, kullanıcıya var olmayan bir yol önermek olurdu. */
  if(LIVE && DATA.canRefresh === false){
    btn.hidden = true;
    const not = $("#changeWhen");
    if(not) not.textContent = "Katalog siteyle birlikte yayımlanır ve "
      + "dönem başında güncellenir.";
    return;
  }
  if(!LIVE) return;
  btn.onclick = () => tazele(btn);
}

/* ★ Tazeleme İKİ yerden başlatılabiliyor: "Ne değişti" bölümündeki düğme ve
   veri-yaşı satırındaki küçük düğme. İlerlemeyi TIKLANAN düğme gösteriyor —
   eskiden metin hep gizli bölümdeki düğmeye yazılıyordu ve oradan
   başlatılmayan tazeleme 1–2 dakika boyunca hiçbir iz bırakmıyordu. */
async function tazele(btn){
  if(!btn || btn.disabled) return;
  const geri = dugmeMesgul(btn, "Tazeleniyor… (1–2 dk)");    /* dönen halka */
  await bekleBoyansin();          // ★ halka boyansın, sonra bloklayan tarama
  try{
    const next = await api("/api/refresh", {});
    applyState(next);
    const n = (next.changes && next.changes.count) || 0;
    /* Sonuç, "Ne değişti" bölümü artık görünür olduğu için oraya yazılıyor;
       görünmüyorsa (karşılaştırma çıkmadıysa) düğmenin yanında duruyor. */
    const not = $("#changeWhen");
    const ek = next.obsError
      ? `⚠ OBS'ye ulaşılamadı, eski plan verisi korundu (${next.obsError})`
      : (n ? `${n} değişiklik bulundu` : "değişiklik bulunmadı");
    if(not && !$("#changeSection").hidden) not.textContent += "  ·  " + ek;
    else say2(ek);
  }catch(err){
    const g = $("#changeBody");
    if(g && !$("#changeSection").hidden)
      g.innerHTML = `<div class="note">Tazeleme başarısız: ${esc(err.message)}</div>`;
    else say2("Tazeleme başarısız: " + err.message);
    geri();
  }
}

/* ★ Katalogda ilan edilmiş kredi tabanı (Faz 37).
   Kaynak sütuna "Sınıf Kısıtı" diyor ama değerleri kredi (95,00 / 60,00 /
   30,00 / Yok). Yorum bizim olduğu için hem KAYNAĞI hem doğrulanma durumunu
   yazıyoruz ve kapatılabilir olduğunu söylüyoruz — kesinmiş gibi sunmuyoruz. */
function catalogCreditHtml(info){
  const c = info && info.catalog;
  if(!c || !c.enabled) return "";
  /* ⚠️ Transkript yokken "engel yok" DEMİYORUZ — bakamadığımızı yazıyoruz. */
  if(c.noTranscript)
    return `<div class="modenote" style="margin-top:6px">Katalogda bazı dersler
      için ayrıca <b>kredi koşulu</b> ilan edilmiştir (95 / 60 / 30 kredi).
      Hangi koşulların sağlandığı, transkript girildikten sonra görüntülenir.</div>`;
  if(!c.blocked || !c.blocked.length) return "";
  const GOSTER = 12;
  const rows = c.blocked.slice(0, GOSTER).map(b =>
    `<li><span class="mono">${esc(b.course)}</span> ${esc(b.name)} —
       en az <b class="mono">${b.min}</b> kredi,
       <b class="mono">${b.missing}</b> kredi eksik</li>`).join("");
  const fazla = c.blocked.length - GOSTER;
  return `<div class="note" style="margin-top:6px">
    Katalogda bu <b>${c.blocked.length}</b> ders için ayrıca kredi koşulu ilan edilmiştir;
    koşul şu anda <b>sağlanmadığından</b> bu dersler önerilere dahil edilmemiştir:
    <ul style="margin:6px 0 0 20px;padding:0">${rows}${
      fazla > 0 ? `<li>… ve ${fazla} ders daha</li>` : ""}</ul>
    <div style="margin-top:6px;color:var(--ink-3)">
      Kaynak: ${esc(c.source)}${c.verified ? ""
        : " · ⚠ sütundaki değerler (30, 60, 95) kredi koşulu olarak yorumlanmıştır; danışmanınızla doğrulayınız."}
    </div></div>`;
}

/* ---------- kredi eşiği ---------- */
let STAJ_KAYIT = null;
function stajKayitOku(){
  if(STAJ_KAYIT) return STAJ_KAYIT;
  const varsHedef = (DATA.credits && DATA.credits.milestones && DATA.credits.milestones.defaultDays) || 45;
  let o = {hedef: varsHedef, tamam: 0};
  try{
    const raw = localStorage_get("stajKayit");
    if(raw){
      const p = JSON.parse(raw);
      if(p && typeof p === "object"){
        const h = Number(p.hedef); const t = Number(p.tamam);
        o = {
          hedef: isFinite(h) && h >= 0 ? Math.min(180, Math.round(h)) : varsHedef,
          tamam: isFinite(t) && t >= 0 ? Math.min(180, Math.round(t)) : 0,
        };
      }
    }
  }catch(e){}
  STAJ_KAYIT = o;
  return o;
}
function stajKayitYaz(hedef, tamam){
  const h = Math.max(0, Math.min(180, Math.round(Number(hedef) || 0)));
  const t = Math.max(0, Math.min(180, Math.round(Number(tamam) || 0)));
  STAJ_KAYIT = {hedef: h, tamam: t};
  localStorage_set("stajKayit", JSON.stringify(STAJ_KAYIT));
}
function stajKalanGun(){
  if(!(DATA.credits && DATA.credits.milestones)) return 0;
  const s = stajKayitOku();
  return Math.max(0, s.hedef - s.tamam);
}
function ingilizceDersMiJS(code){
  return /\b\d{3,4}E[A-Z]*$/.test(String(code || "").trim().toUpperCase());
}
function ingilizceSeciliKredi(){
  return Math.round(picks()
    .filter(p => p.cand.role === "ANADAL" && ingilizceDersMiJS(p.cand.course))
    .reduce((a, p) => a + Number(p.cand.credits || 0), 0) * 10) / 10;
}
function ingilizceKrediEsikHTML(info){
  const er = info && info.englishRatio;
  if(!er || !er.totalCredits) return "";
  const planEn = ingilizceSeciliKredi();
  const yeniEn = Math.round((Number(er.englishDone || 0) + planEn) * 10) / 10;
  const yeniOran = Math.round(1000 * yeniEn / er.totalCredits) / 10;
  const hedef = Number(er.targetCredits || er.totalCredits);
  const eksikSimdi = Math.max(0, Math.round((hedef - yeniEn) * 10) / 10);
  const barYuzde = er.mode === "yuzde30"
    ? Math.min(100, Math.round(1000 * yeniEn / hedef) / 10)
    : Math.min(100, Math.round(10 * yeniOran) / 10);
  const ok = er.mode === "yuzde30" ? yeniEn + 1e-9 >= hedef : er.ok;
  return `<div class="gauge ingkutu" id="ingKrediKutu">
    <div class="gaugebar" style="max-width:230px">
      <div class="track"><i class="${ok ? "ok" : ""}" style="width:${Math.max(2, barYuzde)}%"></i></div>
      <div class="gaugelabel"><b class="mono">%${yeniOran}</b>${er.mode === "yuzde30" ? " / %30" : " / %100"}
        ${ok ? "· <b>şart sağlandı</b>"
             : `· <b class="mono">${eksikSimdi}</b> kredi gerekir`}</div>
    </div>
    <div class="ingdetay">
      <b>${er.mode === "yuzde30" ? "%30 İngilizce kredi denetimi" : "%100 İngilizce program takibi"}</b> —
      Geçilen İngilizce dersler <span class="mono">${er.englishDone}</span> kr${
        planEn ? ` (+ bu dönem <span class="mono">${planEn}</span> kr = <b class="mono">${yeniEn}</b> kr)` : ""} /
      toplam plan <span class="mono">${er.estimated ? "≈" : ""}${er.totalCredits}</span> kredi.
      ${er.mode === "yuzde30" && er.electiveEnglishNeeded > 0
        ? `<div class="meta" style="margin-top:var(--sp-1)">Zorunlu İngilizce dersler dışında seçmeli havuzlardan en az <b class="mono">${er.electiveEnglishNeeded}</b> kredi İngilizce ders seçilmelidir.</div>`
        : ""}
      ${er.source ? `<div class="meta" style="margin-top:var(--sp-1)">${esc(er.source)}</div>` : ""}
    </div>
  </div>`;
}
function stajBitirmeHTML(info){
  const ms = info && info.milestones;
  if(!ms) return "";
  const st = stajKayitOku();
  const kalan = Math.max(0, st.hedef - st.tamam);
  const bitPct = ms.bitirmeMinCredits ? Math.min(100, Math.round(1000 * (info.earned || 0) / ms.bitirmeMinCredits) / 10) : 100;
  const stajPct = st.hedef > 0 ? Math.min(100, Math.round(1000 * st.tamam / st.hedef) / 10) : 100;
  return `<div class="stajkutu" id="stajBitirmeKutu">
    <div class="gauge stajalt">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${ms.bitirmeReady ? "ok" : ""}" style="width:${Math.max(2, bitPct)}%"></i></div>
        <div class="gaugelabel"><b class="mono">${info.earned || 0}</b> / ${ms.bitirmeMinCredits} kredi
          ${ms.bitirmeReady ? "· <b>Bitirme açık</b>"
                            : `· <b class="mono">${ms.bitirmeMissing}</b> kredi eksik`}</div>
      </div>
      <div class="ingdetay">
        <b>Bitirme çalışması (4901 / 4902) kapısı</b> —
        ${ms.bitirmeCourses && ms.bitirmeCourses.length
          ? `Plan dersleri: <span class="mono">${ms.bitirmeCourses.map(esc).join(", ")}</span>.`
          : "Anadal planında bitirme çalışması kredi eşiği takip edilmektedir."}
      </div>
    </div>
    <div class="gauge stajalt">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${kalan === 0 ? "ok" : ""}" style="width:${Math.max(2, stajPct)}%"></i></div>
        <div class="gaugelabel" id="stajOzetLbl"><b class="mono">${st.tamam}</b> / ${st.hedef} iş günü
          ${kalan === 0 ? "· <b>tamamlandı</b>"
                        : `· <b class="mono">${kalan}</b> gün kaldı`}</div>
      </div>
      <div class="ingdetay">
        <b>Zorunlu staj takibi</b>
        <span class="chip">${ms.internshipEligibleNow ? "staj kredisi (≥" + ms.internshipMinCredits + " kr) sağlanıyor" : ms.internshipMinCredits + " kredi önerilir"}</span>
        <div class="stajgirdiler">
          <label>Hedef iş günü <input type="number" id="stajHedefGun" class="mono" min="0" max="180" value="${st.hedef}"></label>
          <label>Tamamlanan iş günü <input type="number" id="stajTamamGun" class="mono" min="0" max="180" value="${st.tamam}"></label>
        </div>
        <div class="meta">${esc(ms.note)}</div>
      </div>
    </div>
  </div>`;
}
function ingilizcePanelSatirHTML(p){
  const er = p && p.englishRatio;
  if(!er || !er.totalCredits) return "";
  const planEn = p.role === "ANADAL" ? ingilizceSeciliKredi() : 0;
  const yeni = Math.round((Number(er.englishDone || 0) + planEn) * 10) / 10;
  const yeniOran = Math.round(1000 * yeni / er.totalCredits) / 10;
  const durum = er.mode === "yuzde30"
    ? (yeni + 1e-9 >= (er.targetCredits || 0) ? "≥%30 sağlandı"
      : `%30 için +${Math.round(((er.targetCredits || 0) - yeni) * 10) / 10} kr`)
    : `${er.englishDone} / ${er.totalCredits} kr`;
  return `<div class="ingpanelnot"><span>İngilizce kredi</span> <b class="mono">%${er.currentRatio}</b>${
    planEn ? ` <span class="arrow">→</span> <b class="mono gain">%${yeniOran}</b>` : ""} <span class="meta">· ${esc(durum)}</span></div>`;
}

function renderCredits(){
  const info = DATA.credits;
  const hasGpa = (DATA.gpa && DATA.gpa.counted) || (DATA.load && DATA.load.max);
  const extra = info && (info.englishRatio || info.milestones);
  if((!info || !info.rules || !info.rules.length) && !extra){
    $("#creditBody").innerHTML = "";
    $("#creditSection").hidden = !hasGpa; return;
  }
  $("#creditSection").hidden = false;
  $("#creditBody").innerHTML = (info.rules || []).map(r => {
    const pct = Math.min(100, Math.round(1000 * info.earned / r.min) / 10);
    return `<div class="gauge" style="margin-bottom:12px">
      <div class="gaugebar" style="max-width:230px">
        <div class="track"><i class="${r.ok ? "ok" : ""}" style="width:${Math.max(2,pct)}%"></i></div>
        <div class="gaugelabel"><b class="mono">${info.earned}</b> / ${r.min} kredi
          ${r.ok ? "· <b>şart sağlandı</b>"
                 : `· <b class="mono">${r.missing}</b> kredi eksik`}</div>
      </div>
      <div style="flex:2;min-width:240px;font-size:var(--fs-md);color:var(--ink-2)">
        <b>${esc(r.name)}</b> — ${esc(r.note)}
        ${r.holding && r.holding.length ? `<div style="margin-top:6px;color:var(--ink-3)">
          Bu koşula bağlı dersler: <span class="mono">${r.holding.map(esc).join(", ")}</span>
          (önerilere dahil edilmemiştir).</div>` : ""}
      </div>
    </div>`;
  }).join("") + (info.unknown && info.unknown.length
    ? `<div class="note" style="margin-top:6px">Kredisi katalogda bulunamayan
       <b>${info.unknown.length}</b> başarılı ders bulunmaktadır
       (<span class="mono">${info.unknown.slice(0,6).map(esc).join(", ")}</span>).
       Bu dersler <b>0 kredi</b> olarak sayıldığından eşiğe uzaklık olduğundan fazla görünebilir.</div>` : "")
    /* ★ Faz 37 — katalogda ders ders ilan edilmiş taban. Beyan edilmiş
       kuralın dışında kalan dersleri buraya yazmasak, motor onları eler ve
       kullanıcı sebebini hiçbir yerde göremezdi. */
    + catalogCreditHtml(info)
    + ingilizceKrediEsikHTML(info)
    + stajBitirmeHTML(info)
    + `<div class="mezuniyetbar"><button type="button" class="ghost mini" id="mezuniyetBtn">Mezuniyet denetimi</button></div>`
    + (siteMi() ? "" : `<div class="modenote" style="margin-top:8px">Kural
       <span class="mono">config/kurallar.toml</span> dosyasında tanımlanır; mevzuat
       değiştiğinde yalnızca bu dosyanın güncellenmesi yeterlidir.</div>`);
  const mBtn = $("#mezuniyetBtn");
  if(mBtn) mBtn.addEventListener("click", () => { void mezuniyetDialog(); });
  const hInp = /** @type {HTMLInputElement | null} */ ($("#stajHedefGun"));
  const tInp = /** @type {HTMLInputElement | null} */ ($("#stajTamamGun"));
  if(hInp && tInp){
    const guncelle = () => {
      stajKayitYaz(hInp.value, tInp.value);
      renderCredits();
      if(typeof renderRoadmap === "function") renderRoadmap();
    };
    hInp.addEventListener("change", guncelle);
    tInp.addEventListener("change", guncelle);
  }
}

async function mezuniyetDialog(){
  const staj = typeof stajKayitOku === "function" ? stajKayitOku() : {hedef: 0, tamam: 0};
  const secili = (typeof picks === "function" ? picks() : [])
    .map(p => p && p.cand && p.cand.course)
    .filter(Boolean);
  openDialog(`
    <div class="eyebrow">Mezuniyet özeti</div>
    <h2>Mezuniyet denetimi</h2>
    <p class="modenote">Anadal, varsa ÇAP/yandal, İngilizce kredi oranı, GNO eşikleri, şartlı geçilen dersler ve staj durumunu denetler.</p>
    <div class="mezkontrol">
      <label class="mezsec"><input type="checkbox" id="mezSeciliDahil"${secili.length ? " checked" : ""}>
        <span>Bu dönem seçili dersleri dahil et (<span class="mono">${secili.length}</span> ders)</span></label>
      <button type="button" class="ghost mini" id="mezYazdirBtn">Yazdır</button>
    </div>
    <div id="mezSonuc"></div>`);

  const sonucEl = $("#mezSonuc");
  const dahilChk = /** @type {HTMLInputElement | null} */ ($("#mezSeciliDahil"));
  const yazBtn = $("#mezYazdirBtn");
  if(yazBtn) yazBtn.addEventListener("click", () => window.print());

  const yukle = async () => {
    if(!sonucEl) return;
    if(!LIVE && !window.__ITUCAP_API__){
      sonucEl.innerHTML = `<div class="modenote">Mezuniyet denetim listesi yerel sunucu (<span class="mono">make app</span>) üzerinden tam transkript ve plan verisiyle çalışır.</div>`;
      return;
    }
    sonucEl.innerHTML = `<div class="meta">Denetleniyor…</div>`;
    const dahil = !!(dahilChk && dahilChk.checked);
    try{
      const r = await api("/api/mezuniyet", {
        stajTamam: Number(staj.tamam) || 0,
        stajHedef: Number(staj.hedef) || 0,
        seciliKodlar: dahil ? secili : [],
      });
      const d = r && r.mezuniyet;
      if(!d){
        sonucEl.innerHTML = `<div class="empty">Denetim verisi alınamadı.</div>`;
        return;
      }
      const ikon = (st) => st === "ok" ? "✓" : (st === "unknown" ? "?" : "✗");
      const cls = (st) => st === "ok" ? "ok" : (st === "unknown" ? "unknown" : "bad");
      const progs = (d.programs || []).filter(p => (p.openRequired || []).length || (p.openPools || []).length);
      sonucEl.innerHTML = `
        <div class="mezhero ${d.hazir ? "hazir" : "eksik"}">
          <b>${d.hazir ? "Mezuniyet koşulları sağlanıyor" : "Eksik mezuniyet koşulları bulunuyor"}</b>
          <span class="chip">GNO <b class="mono">${Number(d.gpa || 0).toFixed(2)}</b></span>
          <span class="chip">Başarılan: <b class="mono">${Number(d.earnedCredits || 0)}</b> kr</span>
          ${(d.simulatedWith || []).length ? `<span class="chip">+${d.simulatedWith.length} dönem dersi dahil</span>` : ""}
        </div>
        <div class="mezliste">${(d.checks || []).map(c => `<div class="mezsatir">
          <span class="chip ${cls(c.status)}">${ikon(c.status)}</span>
          <div class="mezgovde">
            <div class="mezad"><b>${esc(c.label)}</b>
              ${!c.verified ? `<span class="chip unknown">doğrulanmamış kural</span>` : ""}</div>
            <div class="meta">${esc(c.detail || "")}${c.source ? ` · ${esc(c.source)}` : ""}</div>
          </div>
        </div>`).join("")}</div>
        ${progs.length ? `<div class="mezacik"><h4>Kalan açık ders ve havuzlar</h4>
          ${progs.map(p => `<div class="mezprog">
            <b class="mono">${esc(p.program)} (${esc(p.role)})</b>:
            ${(p.openRequired || []).length ? `<div class="meta">Zorunlu: <span class="mono">${p.openRequired.map(esc).join(", ")}</span></div>` : ""}
            ${(p.openPools || []).length ? `<div class="meta">Seçmeli (${p.openPools.length}): ${p.openPools.slice(0, 8).map(h => esc(h.label)).join(", ")}${p.openPools.length > 8 ? "…" : ""}</div>` : ""}
          </div>`).join("")}
        </div>` : ""}`;
    }catch(err){
      const msg = err && typeof err === "object" && "message" in err ? String(err.message) : "Denetim yapılamadı";
      sonucEl.innerHTML = `<div class="empty">${esc(msg)}</div>`;
    }
  };
  if(dahilChk) dahilChk.addEventListener("change", () => { void yukle(); });
  await yukle();
}

/* ---------- ilerleme panelleri ---------- */
/* ★ Panel iki kez çiziliyor: bir kez sayfa açılırken (yalnız geçilmişler),
   bir kez de her seçim değişiminde (geçilmiş + bu dönem seçili). İkinci
   katman 'bu dönemi bitirirsen ne olur' sorusunun cevabı — barın taralı
   kısmı, yüzdenin sağındaki ok ve kalan zorunlu sayısındaki düşüş. */
function panelHTML(p, plan){
  /* ★ Faz 123 — yüzde AKTS ağırlıklı; plan AKTS taşımıyorsa yuva sayısı. */
  const aktsli = p.percentBasis === "akts" && p.ectsTotal;
  const pctAfter = aktsli
    ? Math.min(100, Math.round(1000 * (p.ectsDone + (plan.ects || 0)) / p.ectsTotal) / 10)
    : p.slotsTotal
    ? Math.round(1000 * (p.slotsDone + plan.slots) / p.slotsTotal) / 10 : p.percent;
  const kind = {ANADAL:"Anadal", CAP:"Çift anadal", YANDAL:"Yandal",
              PLAN_DISI:"Plan dışı"}[p.role] || p.role;
  /* ★ Faz 257 — seçmelinin yükü planda yazmıyorsa havuzun en sık değeri. */
  const yaklasik = p.estimated ? `<span class="aciklamali" title="Seçmeli yuvaların kredisi ve AKTS'si planda yazmıyor; havuzdaki derslerin en sık değeriyle sayıldı">≈</span>` : "";
  const gain = (a) => a ? ` <span class="gain">+${a}</span>` : "";
  /* ★★ Faz 26 — TRANSKRİPT YOKKEN "%0" BİR ÖLÇÜM DEĞİL.
     Siteye ilk giren, bölümünü seçer seçmez "%0 tamamlandı · kalan zorunlu
     44" görüyordu. Bu, hakkında hiçbir şey bilmediğimiz kişiye "hiçbir şey
     yapmamışsın" demek. Kredi tavanında (Faz 24) ve başvuru şartlarında
     zaten düzeltilen hatanın aynısı, en görünür yerde duruyordu. */
  const bilinmiyor = DATA.load && DATA.load.noTranscript;
  return `<article class="card pad panel" data-role="${p.role}">
    <div class="top">
      <div>
        <div class="eyebrow">${kind}</div>
        <h2>${esc(p.program)}</h2>
      </div>
      <div class="pctbox">
        <div class="pct mono${bilinmiyor ? " unknown" : ""}"
          title="${bilinmiyor ? "Başarılan dersler girilmedi" : ""}"
          >${bilinmiyor ? "—" : "%" + p.percent}</div>
        ${bilinmiyor ? "" : `<div class="pctlbl">tamamlandı${aktsli ? " (AKTS)" : ""}</div>`}
      </div>
    </div>
    <div class="name">${esc(p.title)}${p.url
      ? ` <span class="planlink">${disLink("obsPlan", "planı OBS'de görüntüle", p.url)}</span>`
      : p.source === "itu-helper"
        ? ` <span class="planlink">${disLink("ituHelperVeri", "plan kaynağı: İTÜ Helper")}</span>` : ""}</div>
    ${bilinmiyor ? `<div class="proj bilinmiyor">
      <b>İlerleme bilinmemektedir</b>; başarılan dersler girilmemiştir.
      Aşağıdaki sayılar kalan dersleri değil, <b>planın tamamını</b> göstermektedir.
      ${LIVE ? `<button class="ghost" data-setup="plan"
        style="margin-left:8px">Geçtiğiniz dersleri girin</button>` : ""}</div>` : `
    <div class="meter">
      <i style="width:${Math.max(1, p.percent)}%"></i>
      <i class="plan" style="width:${Math.max(0, pctAfter - p.percent)}%"></i>
    </div>${ilerlemeCizimi(p, plan)}`}
    ${bilinmiyor ? "" : `<div class="proj">${plan.slots
      ? `bu dönem <b class="mono">${plan.slots}</b> slot${aktsli
          ? ` (<span class="mono">${plan.ects}</span> AKTS)` : ""} dolarsa
         <span class="mono">%${p.percent}</span> <span class="arrow">→</span>
         <b class="mono">%${pctAfter}</b>`
      : `<span class="flat">bu dönemki seçimde bu plandan ders bulunmamaktadır</span>`}</div>`}
    <div class="stats">
      <span>${bilinmiyor ? "planda slot" : "slot"}
        <b class="mono">${bilinmiyor ? p.slotsTotal
          : p.slotsDone + "/" + p.slotsTotal}</b>${gain(plan.slots)}</span>
      <span>kredi <b class="mono">${bilinmiyor ? yaklasik + p.creditsTotal
        : p.creditsDone + "/" + yaklasik + p.creditsTotal}</b>${gain(plan.credits)}</span>
      <span>akts <b class="mono">${bilinmiyor ? yaklasik + p.ectsTotal
        : p.ectsDone + "/" + yaklasik + p.ectsTotal}</b>${gain(plan.ects)}</span>
      <span>${bilinmiyor ? "zorunlu ders" : "kalan zorunlu"}
        <b class="mono">${p.openRequired}</b>${
        plan.required ? ` <span class="arrow">→</span>
          <b class="mono gain">${p.openRequired - plan.required}</b>` : ""}</span>
    </div>
    ${bilinmiyor ? "" : ingilizcePanelSatirHTML(p)}
    <div class="cats">${p.byCategory.map(c =>
      `<span class="cat${(bilinmiyor || c.done) ? "" : " zero"}"${
        c.key === "OTHER" ? ` title="Bu havuzun kategorisi (MT, TM, ITB…) kaynakta yazmamaktadır"` : ""}>${
        /* ★ Faz 37 — 'OTHER' motorun iç etiketi; kullanıcıya bir şey
           anlatmıyordu. Yandal kartında tek görünen chip oydu. */
        esc(c.key === "OTHER" ? "KATEGORİSİZ" : c.key)} ${
        bilinmiyor ? c.total : c.done + "/" + c.total}</span>`
    ).join("")}</div>
    ${/* ★ Faz 256 — bir ders bir yuvaya sayılıyor; fazlası sessizce
         kaybolmasın. */
      (p.surplus || []).length ? `<p class="hint">Bu planda sayılmayan seçmeli (yuvası dolu):
      <b class="mono">${p.surplus.map(esc).join(", ")}</b></p>` : ""}
    ${bilinmiyor ? "" : donemHTML(p)}
  </article>`;
}

/* ★★ Faz 99 — "İLERLEME DURUMU BİRAZ BOŞ KALDI" (kullanıcı 25.09.2026).
   Kart yüzde ve sayı veriyordu; HANGİ derslerin kaldığını, planın neresinde
   olunduğunu söylemiyordu. Şimdi: dönem şeridi (yalnız dönemleri belli
   planlarda — ÇAP/yandal planında `term_no` yok, uydurmuyoruz) ve kalan
   yuvaların listesi. Ders adına tıklanınca ders penceresi açılıyor; bu
   dönem seçili olan ders işaretli (seçim değişince kart yeniden çiziliyor).

   ⚠️ "Geride kalan" yalnız ANADAL kartında ve dönem biliniyorsa: `DATA.donem`
   anadal dönemi, ÇAP planının dönemleriyle karşılaştırılamaz. */
function donemHTML(p){
  const acik = p.open || [];
  const terms = p.terms || [];
  const donem = p.role === "ANADAL" ? (+DATA.donem || 0) : 0;
  const secili = new Set(picks().map(x => x.cand.course));
  const cip = (o) => {
    const ad = o.name ? `${o.label} — ${o.name}` : o.label;
    if(!o.required)
      return `<span class="kders havuz" title="Seçmeli yuva${o.term ? ` · ${o.term}. dönem` : ""}">${esc(o.label)}</span>`;
    const s = secili.has(o.code);
    const ic = `${s ? "✓ " : ""}${esc(o.label)}`;
    const baslik = esc(ad) + (o.term ? ` · ${o.term}. dönem` : "")
      + (s ? " · bu dönemki programda seçili" : "");
    return candOf(o.code)
      ? `<button type="button" class="kders${s ? " secili" : ""}" data-ders="${esc(o.code)}"
           title="${baslik}">${ic}</button>`
      : `<span class="kders" title="${baslik} · bu dönem açılmamış ya da alınamıyor">${ic}</span>`;
  };
  const GOSTER = 10;
  const grup = (baslik, liste, sinif) => liste.length ? `<div class="kalan">
      <div class="kbas${sinif ? " " + sinif : ""}">${baslik}</div>
      <div class="kliste">${liste.slice(0, GOSTER).map(cip).join("")}${
        liste.length > GOSTER ? `<span class="kders havuz">+${liste.length - GOSTER}</span>` : ""}</div>
    </div>` : "";
  const serit = terms.length ? `<div class="dnmbas">Plan dönemleri · çubuk, dönemdeki
      yuvaların tamamlanan kısmını gösterir</div>
    <div class="dnmler" aria-label="Plan dönemleri">${terms.map(t => {
      const pct = t.total ? Math.round(100 * t.done / t.total) : 0;
      const tamam = t.done === t.total;
      const geride = donem && t.term < donem && !tamam;
      const sinif = [tamam ? "tamam" : "", geride ? "geride" : "",
                     t.term === donem ? "simdi" : ""].filter(Boolean).join(" ");
      return `<div class="dnm${sinif ? " " + sinif : ""}" data-term="${t.term}"
        title="${t.term}. dönem · ${t.done}/${t.total} yuva tamamlandı${
          geride ? " · geride kalan yuva var" : ""}${t.term === donem ? " · bulunduğunuz dönem" : ""}">
        <span class="dbar"><i style="height:${pct}%"></i></span>
        <span class="dno">${t.term}</span>
      </div>`;
    }).join("")}</div>` : "";
  if(!acik.length)
    return serit + `<div class="kalan"><div class="kbas">Plandaki bütün yuvalar tamamlanmıştır.</div></div>`;
  if(donem && terms.length){
    const geride = acik.filter(o => o.term < donem);
    const simdi = acik.filter(o => o.term === donem);
    const sonra = acik.filter(o => o.term > donem);
    return serit
      + grup(`Önceki dönemlerden kalan <b class="mono">${geride.length}</b> yuva`, geride, "geride")
      + grup(`${donem}. dönemin (bulunduğunuz dönem) yuvaları`, simdi)
      + (geride.length || simdi.length ? ""
         : grup(`Sıradaki yuvalar`, sonra.filter(o => o.term === sonra[0].term)));
  }
  const zorunlu = acik.filter(o => o.required);
  const havuz = acik.length - zorunlu.length;
  return serit + grup(`Kalan zorunlu dersler (<b class="mono">${zorunlu.length}</b>)${
      havuz ? ` · ayrıca <b class="mono">${havuz}</b> seçmeli yuva` : ""}`,
    zorunlu.length ? zorunlu : acik);
}

/** Bu dönemki seçimin bir plana katkısı. Slot bazlı sayıyoruz: aynı havuza
    iki ders koyulamadığı için slot sayısı = ilerleyen slot sayısı. */
function planned(planId){
  const seen = new Set();
  let slots = 0, credits = 0, ects = 0, required = 0;
  const ps = picks();
  // Faz 81 — iki seçmeli iki AYRI yuvayı doldurabiliyor (eşleştirme).
  const atama = yuvaAta(ps.map(p => p.cand)) || ps.map(p => p.cand.slotId);
  for(const [i, p] of ps.entries()){
    const yuva = atama[i] || p.cand.slotId;
    if(p.cand.planId !== planId || seen.has(yuva)) continue;
    seen.add(yuva);
    slots++; credits += p.cand.credits; ects += p.cand.ects;
    if(p.cand.required) required++;
  }
  return {slots, credits: +credits.toFixed(1), ects: +ects.toFixed(1), required};
}

function renderPanels(){
  $("#panels").innerHTML =
    DATA.panels.map(p => panelHTML(p, planned(p.planId))).join("");
  /* "İlerleme bilinmiyor" uyarısındaki düğme kurulum çubuğuyla AYNI işi
     yapıyor — tek yerden bağlanıyor ki iki davranış ayrışmasın. */
  $("#panels").querySelectorAll("[data-setup]").forEach(b =>
    b.addEventListener("click", () => ({program: programDialog, donem: termDialog,
                                        plan: checklistDialog,
                                        dersler: courseDialogSetup})[b.dataset.setup]()));
  $("#panels").querySelectorAll("[data-ders]").forEach(b =>
    b.addEventListener("click", () => addDialog(b.dataset.ders)));   /* seçiliyse şube, değilse ekleme */
}

