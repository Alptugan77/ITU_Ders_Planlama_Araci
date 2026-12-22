/* ★★ FAZ 248 — KENDİ YAPAY ZEKÂNIZA SORUN (22.12.2026). Arama kutusu
   (Faz 244) hazır kurallarla cevap veriyor; "hangi seçmeli bana uyar" gibi
   açık uçlu bir soruya veremez. Site bir yapay zekâ hizmetine bağlı DEĞİL
   ve olmayacak: notlar cihazdan çıkardı, anahtar ve ücret gerekirdi. Onun
   yerine öğrencinin zaten kullandığı araca yapıştıracağı metin hazırlanıyor.

   · Hiçbir şey gönderilmiyor; metin yalnız panoya kopyalanıyor ve
     kopyalanmadan önce tamamı pencerede görünüyor.
   · Notlar ve ortalama KAPALI geliyor. Ad, numara, kişisel notlar hiç yok.
   · Metin modele "bilgide olmayanı uydurma" diyor; karar danışman ve OBS'de. */
const YZ_BOLUM = [
  ["program", true, "Bu dönemki derslerim ve sınavlarım"],
  ["kalan", true, "Kalan derslerim ve mezuniyet tahmini"],
  ["aday", false, "Bu dönem alabileceğim dersler"],
  ["not", false, "Notlarım ve ortalamam"],
];
const YZ_ADAY_SAYI = 60;

/** Kopyalanacak metin. `sec`: hangi bölümler girsin. */
function yapayZekaMetni(soru, sec){
  const an = SIMDI(), kayitli = bugunDersleri(), liste = kayitli.length ? kayitli : picks();
  const ders = c => `${c.course}${c.name ? ` ${c.name}` : ""}`;
  /* Yalın kod ("GEO 401E", "HTAE") modele bir şey söylemiyor; adı da yazılıyor. */
  const ad = {};
  ((DATA.roadmap && DATA.roadmap.terms) || []).forEach(t => (t.items || []).forEach(x => { if(x.course) ad[x.course] = x.name; }));
  [...(DATA.blockers || []), ...Object.values(TUM_CAND())].forEach(x => { if(x.name) ad[x.course] = x.name; });
  const programAdi = kod => { const p = ((DATA.setup && DATA.setup.programs) || []).find(x => x.code === kod && x.name && x.name !== kod); return p ? `${p.name} [${kod}]` : kod; };
  const out = [iki("İTÜ'de lisans öğrencisiyim. Aşağıdaki bilgilere dayanarak soruma cevap ver. Bilgide olmayan ders, kural ya da tarih uydurma; eksik bir şey varsa bana sor. Kesin karar için danışmanıma ve OBS'ye bakacağım.",
    "I'm an undergraduate at Istanbul Technical University (İTÜ). Answer my question using the information below. Don't make up courses, rules or dates that aren't there; if something is missing, ask me. I'll check with my advisor and OBS before deciding."),
    "", `${iki("Soru", "Question")}: ${soru.trim() || iki("(sorunuzu buraya yazın)", "(write your question here)")}`, ""];
  const satir = (bas, l) => { if(l.length) out.push(bas, ...l.map(x => `- ${x}`), ""); };
  satir(iki("Durumum", "My situation"), [
    `${iki("Program", "Programme")}: ${[DATA.anadal && programAdi(DATA.anadal), ...SECONDS().map(s => `${programAdi(s.program)} (${dilde(s.label)})`)].filter(Boolean).join(" + ")}`,
    [dilde(DATA.termLabel || ""), DATA.donem ? iki(`${DATA.donem}. yarıyıl`, `semester ${DATA.donem}`) : "", dilde(bugunEvreYazi(an))].filter(Boolean).join(", "),
    `${iki("Bugünün tarihi", "Today's date")}: ${gunKodu(an.tarih)}`]);
  if(sec.program){
    const yuk = liste.reduce((t, p) => t + (Number(p.cand.credits) || 0), 0);
    satir(`${kayitli.length ? iki("Bu dönemki derslerim", "My courses this term") : iki("Sitenin önerdiği program (henüz kaydetmedim)", "Timetable suggested by the site (not saved yet)")} (${yuk} ${iki("kredi", "credits")})`,
      liste.map(p => `${ders(p.cand)}, ${p.cand.credits} ${iki("kredi", "credits")}${(p.sec.meetings || []).length ? `: ${bulusmaYazi(p.sec).join("; ")}` : ""}`));
    satir(iki("Finallerim", "My finals"), finallerim(liste, gunKodu(an.tarih), an.dk).map(o => `${o.p.cand.course}: ${o.f.date} ${hhmm(o.f.start)}–${hhmm(o.f.end)}`));
  }
  if(sec.kalan){
    satir(iki("Planımda kalan zorunlu dersler", "Required courses left on my plan"), (DATA.panels || []).filter(p => (p.remaining || []).length).map(p =>
      `${p.program} (${iki(`%${Math.round(p.percent)} tamam`, `${Math.round(p.percent)}% done`)}): ${p.remaining.map(k => ders({course: k, name: ad[k]})).join(", ")}`));
    const m = mezuniyetCevabi();
    if(m) satir(iki("Sitenin mezuniyet tahmini", "Graduation estimate from the site"), m.satir);
  }
  if(sec.aday){
    const l = (M().candidates || []), k = l.slice(0, YZ_ADAY_SAYI);
    satir(iki(`Bu dönem alabileceğim dersler (${l.length} dersten ilk ${k.length})`, `Courses I can take this term (first ${k.length} of ${l.length})`),
      k.map(c => `${ders(c)}, ${c.credits} ${iki("kredi", "credits")}${c.required ? iki(", zorunlu", ", required") : ""}`));
  }
  if(sec.not){
    const g = DATA.gpa, notlar = ((DATA.setup && DATA.setup.transcript) || []).filter(t => t.grade && t.course);
    satir(iki("Notlarım", "My grades"), [
      ...(g && g.value != null ? [`${iki("GNO", "GPA")}: ${g.value.toFixed(2)} (${g.credits} ${iki("kredi", "credits")})`] : []),
      ...(notlar.length ? [notlar.map(t => `${ders(t)}: ${t.grade}`).join(", ")] : [])]);
  }
  return out.join("\n").trim();
}

function yapayZekaDialog(soru = ""){
  const notVar = ((DATA.setup && DATA.setup.transcript) || []).length > 0;
  openDialog(`
    <div class="eyebrow">Araçlar</div>
    <h2>Kendi yapay zekânıza sorun</h2>
    <p class="lead">Kullandığınız yapay zekâ aracına yapıştıracağınız metni hazırlar. Bu site hiçbir şey göndermez.</p>
    <label class="field"><span>Sorunuz</span>
      <textarea id="yzSoru" rows="2" maxlength="600" data-cevirme placeholder="${esc(iki("Örn. Kalan seçmelilerimi veri bilimine göre nasıl seçmeliyim?", "E.g. How should I pick my remaining electives for data science?"))}">${esc(soru)}</textarea></label>
    <fieldset class="yzsec"><legend>Metne girecekler</legend>${YZ_BOLUM.filter(([k]) => k !== "not" || notVar).map(([k, acik, ad]) =>
      `<label><input type="checkbox" data-yz="${k}"${acik ? " checked" : ""}> <span>${ad}</span></label>`).join("")}</fieldset>
    <div class="toolbar"><button type="button" class="ghost primary" id="yzKopyala">Metni kopyala</button></div>
    <details class="gbonizleme" open><summary>Kopyalanacak metin</summary><pre id="yzMetin" data-cevirme tabindex="0"></pre></details>
    <p class="hint">Metinde adınız ve öğrenci numaranız yoktur. Yapay zekâ yanılabilir; kesin bilgi için danışmanınıza ve OBS'ye başvurunuz.</p>`);
  const D = $("#detail"), kutu = $("#yzMetin");
  const metin = () => yapayZekaMetni($("#yzSoru").value,
    Object.fromEntries([...D.querySelectorAll("[data-yz]")].map(e => [/** @type {any} */ (e).dataset.yz, /** @type {any} */ (e).checked])));
  const ciz = () => { kutu.textContent = metin(); };
  $("#yzSoru").addEventListener("input", ciz);
  D.querySelectorAll("[data-yz]").forEach(e => e.addEventListener("change", ciz));
  $("#yzKopyala").addEventListener("click", async () => {
    try{ await navigator.clipboard.writeText(metin()); say2("Metin panoya kopyalandı."); }
    catch(_){ getSelection().selectAllChildren(kutu); say2("Kopyalanamadı; metin seçildi, elle kopyalayabilirsiniz."); }
  });
  ciz();
}

