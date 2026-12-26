/* ★★ FAZ 289 — SORU KUTUSU İŞ DE YAPIYOR. Ölçüm (26.12.2026): "8 ocak 14:00
   BLG 223E quiz ekle", "bugün derse gitmedim", "vizeden 75 aldım" gibi 20
   cümlenin hiçbiri yapılmıyordu; 9'u cevapsızdı, 11'i yanlış anlaşılıyordu.

   · Cümle okunuyor, NE YAPILACAĞI yazılıyor; öğrenci basmadan (ya da Enter)
     hiçbir şey kaydedilmiyor. Kayıttan sonra "Geri al" var.
   · Kayıt yeri aracın kendi pencereleriyle aynı: takvim (`kisiselTarihler`),
     yoklama (`devam`), dönem içi puan (`donemPuan`), harf notu (transkript).
   · Soru ("quiz var mı", "nasıl eklerim") iş sayılmıyor.
   · Eksik bilgi uydurulmuyor: gün ya da ders yoksa soruluyor (`secim`).
   · Hepsi cihazda; cümle hiçbir yere gitmiyor.

   Cevap: {bas, satir, is: {ad, yap}, secim: [{ad, soru | cevap}], git}.
   `yap()` → yapıldıktan sonra gösterilecek cevap, `geri` ile. */

/* — cümleyi okuma: aynı uzunlukta iki metin; tanınan parça ikisinden de silinir — */
const isHarf = c => { const k = c.replace(/İ/, "i").replace(/I/, "ı").toLowerCase().replace(/ı/, "i").normalize("NFD").replace(/[̀-ͯ]/g, ""); return k.length === 1 ? k : " "; };
function isMetni(soru){
  const ham = ` ${String(soru).normalize("NFC").replace(/[’‘`´]/g, "'").replace(/[\s\u00a0]+/g, " ").trim()} `;
  const m = {ham, tam: [...Array(ham.length).keys()].map(i => isHarf(ham[i])).join(""), k: "", al, sil: al};
  m.k = m.tam;
  /** İlk eşleşmeyi alır ve iki metinden de siler. @param {RegExp} re */
  function al(re){
    const x = re.exec(m.k);
    if(!x) return null;
    const bos = " ".repeat(x[0].length), son = x.index + x[0].length;
    m.k = m.k.slice(0, x.index) + bos + m.k.slice(son);
    m.ham = m.ham.slice(0, x.index) + bos + m.ham.slice(son);
    return x;
  }
  return m;
}
const IS_AY = ["oca[kg]|january|jan", "subat|february|feb", "mart|march", "nisan|april|apr", "mayis|may", "haziran|june|jun", "temmuz|july|jul", "agustos|august|aug",
  "eylul|september|sept?", "ekim|october|oct", "kasim|november|nov", "arali[kg]|december|dec"];
const IS_GUN = ["pazartesi|monday|mon", "sali|tuesday|tues?", "carsamba|wednesday|wed", "persembe|thursday|thurs?", "cuma|friday|fri", "cumartesi|saturday|sat", "pazar|sunday|sun"];
const GUN_EKI = "(?:'?(?:yi|ya|ye|yla|i|a|e|da|de|dan|den|nin|nun|ki))?(?: (?:gun(?:u|ku|une|unun|leri)?|gecesi|aksami|sabahi))?";
const IS_SAYI = {bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7};
const isSayi = s => IS_SAYI[s] || Number(s) || 0;
/** Yılsız gün: `gecmis` ise bugüne en yakın geçmiş, değilse gelecek. */
function yilBul(g, a, an, gecmis){
  const bugun = gunKodu(an.tarih), y = an.tarih.getFullYear();
  for(const yil of gecmis ? [y, y - 1] : [y, y + 1]){
    const d = new Date(yil, a - 1, g, 12);
    if(d.getMonth() !== a - 1) return null;
    if(gecmis ? gunKodu(d) <= bugun : gunKodu(d) >= bugun) return d;
  }
  return null;
}
/** Cümledeki gün; `haftalik` = "her salı", "pazartesileri". */
function isGunu(m, an, gecmis = false){
  const t = an.tarih, tarih = d => d ? {d} : null;
  let x = m.al(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if(x) return tarih(tarihG(x[0]));
  if((x = m.al(/\b(\d{1,2})[./](\d{1,2})[./](20\d\d|\d\d)\b/))) return +x[2] <= 12 && +x[1] <= 31 ? tarih(new Date(+x[3] % 100 + 2000, x[2] - 1, +x[1], 12)) : null;
  for(let i = 0; i < 12; i++){
    x = m.al(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (?:${IS_AY[i]})(?:'?[a-z]{1,4})?(?: (20\\d\\d))?(?:'?[dt][ae]n?)?\\b`))
      || m.al(new RegExp(`\\b(?:${IS_AY[i].split("|").slice(1).join("|") || "-"}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?\\b(?![:.]\\d)`));
    if(!x) continue;
    m.al(new RegExp(`\\b(?:${IS_GUN.join("|")})${GUN_EKI}\\b`));                              // "14 ocak perşembe günü"
    const d = x[2] ? new Date(+x[2], i, +x[1], 12) : yilBul(+x[1], i + 1, an, gecmis);
    if(d) return {d};                                                              // "31 şubat" yok: başka gün aranıyor
  }
  if((x = m.al(/\b(\d{1,2})\/(\d{1,2})\b(?!\/)/))){
    /* Türkiye'de gün/ay. "01/08" beş aydan uzağa düşüyorsa ay/gün denenir. */
    const [p, r] = [+x[1], +x[2]], a = r <= 12 && p <= 31 ? yilBul(p, r, an, gecmis) : null, b = p <= 12 && r <= 31 ? yilBul(r, p, an, gecmis) : null;
    const uzak = d => Math.abs(gunFarki(gunKodu(d), gunKodu(t))) > 150;
    return tarih(a && !(b && uzak(a) && !uzak(b)) ? a : b);
  }
  if(m.al(/\b(?:evvelsi gun|onceki gun|the day before yesterday)\b/)) return tarih(gunEkle(t, -2));
  if(m.al(/\b(?:obur gun|(?:the )?day after tomorrow)\b/)) return tarih(gunEkle(t, 2));
  if((x = m.al(/\b(\d{1,2}|bir|iki|uc|dort|bes|alti) (gun|hafta) (?:sonra(?:ya|ki)?|sonrasina)\b/) || m.al(/\bin (\d{1,2}|an?|one|two|three|four|five|six) (day|week)s?\b/)))
    return tarih(gunEkle(t, isSayi(x[1]) * (/^(hafta|week)/.test(x[2]) ? 7 : 1)));
  if(m.al(/\b(?:yarin(?:ki|a)?|tomorrow)\b/)) return tarih(gunEkle(t, 1));
  if(m.al(/\b(?:dun(?:ku)?|yesterday)\b/)) return tarih(gunEkle(t, -1));
  if((x = m.al(/\b(?:bugun(?:ku|e)?|today|tonight|this (?:morning|afternoon|evening)|bu (?:sabah|aksam|ogle)(?:ki)?)\b/))) return {d: gunEkle(t, 0), sabah: /sabah|morning/.test(x[0])};
  for(const i of [5, 0, 1, 2, 3, 4, 6]){                      // "cumartesi" "cuma"dan, "pazartesi" "pazar"dan ayrı
    x = m.al(new RegExp(`\\b(?:her |every )(?:${IS_GUN[i]})s?${GUN_EKI}\\b`)) || m.al(new RegExp(`\\b(?:on )?(?:(?:${IS_GUN[i].split("|")[0]})(?:leri|lari)|(?:${IS_GUN[i].split("|")[1]})s)\\b`));
    if(x) return {d: gunEkle(t, (i + 1 - an.gun + 7) % 7), haftalik: i + 1};
    x = m.al(new RegExp(`\\b(?:(haftaya|gelecek hafta|next(?: week)?)|(gecen(?: hafta)?|last(?: week)?)|(?:bu|this|(onumuzdeki|the coming)|on)(?: hafta| week)?)? ?\\b(?:${IS_GUN[i]})${GUN_EKI}\\b`));
    if(!x) continue;
    const fark = i + 1 - an.gun;
    if(x[1]) return {d: gunEkle(t, fark + 7)};
    if(x[3]) return {d: gunEkle(t, (fark + 6) % 7 + 1)};
    if(x[2]) return {d: gunEkle(t, /hafta|week/.test(x[2]) ? fark - 7 : -((an.gun - i - 1 + 6) % 7 + 1))};
    return {d: gunEkle(t, gecmis ? -((an.gun - i - 1 + 7) % 7) : (fark + 7) % 7), gun: true};
  }
  if((x = m.al(/\bayin (\d{1,2})'?(?:[a-z]{1,5})?\b/) || m.al(/\b(?:on )?the (\d{1,2})(?:st|nd|rd|th)\b/) || m.al(/\b(\d{1,2})'?(?:s?[iu]n(?:[dt]?[ae]n?)|s[iu]|'[iu])\b/)) && +x[1] >= 1 && +x[1] <= 31){
    for(let a = 0; a < 3; a++){
      const d = new Date(t.getFullYear(), t.getMonth() + (gecmis ? -a : a), +x[1], 12);
      if(d.getDate() === +x[1] && (gecmis ? gunKodu(d) <= gunKodu(t) : gunKodu(d) >= gunKodu(t))) return {d};
    }
  }
  if(m.al(/\b(?:haftaya|next week)\b/)) return tarih(gunEkle(t, 7));
  /* "14.01": başka gün yoksa gün.ay ("13.30" saat kalıyor). */
  if((x = /\b(\d{1,2})\.(\d{1,2})\b/.exec(m.k)) && +x[2] >= 1 && +x[2] <= 12 && +x[1] >= 1 && +x[1] <= 31){ m.al(/\b\d{1,2}\.\d{1,2}\b/); return tarih(yilBul(+x[1], +x[2], an, gecmis)); }
  return null;
}
/** Cümledeki saat: {s, bit?} dakika olarak. "5te" → 17:00: önce yazılıp onaylatılıyor. */
function isSaati(m, gunVar){
  const oncu = "(?:(sabah|ogleden sonra|ogle|aksam|gece|this morning|in the (?:morning|afternoon|evening))(?:ki)? )?(?:at |saat(?:i|inde|ler)? ?)?";
  const sonra = "(?:'?(?:y?[ae]|[dt][ae](?:n|ki)?))?";
  const dk = (h, d, ek, evre) => {
    let s = +h;
    if(s > 23 || +(d || 0) > 59) return -1;
    if(ek === "p" && s < 12) s += 12;
    else if(ek === "a") s %= 12;
    else if(!ek && s < 12 && /ogleden|aksam|gece|afternoon|evening/.test(evre || "")) s += 12;
    else if(!ek && s >= 1 && s <= 7 && String(h).length === 1 && !/sabah|morning/.test(evre || "")) s += 12;      // 1–7: öğleden sonra
    return s * 60 + +(d || 0);
  };
  let x = m.al(new RegExp(`\\b${oncu}(\\d{1,2})(?:[:.](\\d{2}))?(?: ?([ap])\\.?m\\b)? ?(?:-|–|ile|to|until|ila) ?(\\d{1,2})(?:[:.](\\d{2}))?(?: ?([ap])\\.?m\\b)?${sonra}(?: aras[iı][a-z]*)?\\b(?! ?(?:st|nd|rd|th|%))`));
  if(x && (gunVar || x[3] || x[6] || /saat|aras/.test(x[0]))){
    const bit = dk(x[5], x[6], x[7], x[1]), s = dk(x[2], x[3], x[4] || (x[7] === "p" && +x[2] < 12 && +x[2] <= +x[5] ? "p" : ""), x[1]);
    if(s >= 0 && bit > s) return {s, bit};
  }
  x = m.al(new RegExp(`\\b${oncu}(\\d{1,2})[:.](\\d{2})(?: ?([ap])\\.?m\\b)?${sonra}\\b`)) || m.al(new RegExp(`\\b${oncu}(\\d{1,2})()(?: ?([ap])\\.?m)\\b`));
  if(x){ const s = dk(x[2], x[3], x[4], x[1]); return s >= 0 ? {s} : null; }
  if((x = m.al(new RegExp(`\\b${oncu}(\\d{1,2})(?:'?[dt][ae])? bucuk(?:ta)?\\b`)))) return {s: dk(x[2], 30, "", x[1])};
  if((x = m.al(/\b(?:(sabah|ogleden sonra|aksam|gece) )?(?:at|saat(?:i|inde)?) ?(\d{1,2})(?:'?(?:y?[ae]|[dt][ae]n?))?\b/) || m.al(/\b(?:(sabah|ogleden sonra|aksam|gece) )(\d{1,2})(?:'?[dt][ae]n?)?\b/)
    || m.al(/\b()(\d{1,2})[' ]?[dt][ae]\b/))){ const s = dk(x[2], 0, "", x[1]); return s >= 0 ? {s} : null; }
  if(m.al(/\b(?:gece yarisi(?:na)?|midnight)\b/)) return {s: 23 * 60 + 59};
  if(m.al(/\b(?:at noon|noon|tam ogle(?:n|de|yin)?)\b/)) return {s: 720};
  return null;
}

/* — ders — */
const IS_KOD = /\b(?!(?:ocak|mart|ekim|may|june|july|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|saat|puan|not|got|on|in|at|by|the|den|dan|yil|crn)\b)([a-z]{2,4}) ?(\d{3,4}) ?(el|e|l)?(?:'?(?:y[iaeu]|[iaeu]|n?[dt][ae]n?|n[iu]n|s[iu]n?|[iu]n)|'[a-z]{1,4})?\b/;
const IS_AD_DISI = /^(program|sinav|final|donem|calis|class|course|exam|study|proje|project|teslim|gitme|ogren|hafta|week|ders)/;
/** Cümledeki ders: {kod} ya da birden çoğuna uyuyorsa {hangi: [...]}. */
function isDersi(m, liste){
  const x = m.al(IS_KOD), bosluksuz = s => hosgorKatla(s).replace(/ /g, "");
  if(x){
    const k = x[1] + x[2], bul = [...liste.map(p => p.cand.course), ...[...bilinenDersler().values()].map(d => d.kod)]
      .find(c => [k + (x[3] || ""), k + "e", k].includes(bosluksuz(c)));
    return {kod: bul || `${x[1]} ${x[2]}${x[3] || ""}`.toUpperCase(), bildik: !!bul};
  }
  const adlar = liste.map(p => ({kod: p.cand.course, ad: ` ${hosgorKatla([p.cand.name, p.cand.altName].join(" "))} `}));
  for(const w of m.k.split(/[^a-z0-9]+/).filter(w => w.length >= 5 && !IS_AD_DISI.test(w))){
    const uyan = adlar.filter(a => a.ad.split(" ").some(y => y.length >= 5 && (y.startsWith(w) || w.startsWith(y) && w.length - y.length <= 5)));
    if(uyan.length !== 1) continue;
    m.al(new RegExp(`\\b${w}\\b`));
    return {kod: uyan[0].kod, bildik: true, adiyla: true};
  }
  /* "mat vizesi": listede tek MAT dersi varsa o, birkaç tane varsa soruluyor. */
  const o = /\b([a-z]{3})(?:'?[a-z]{0,3})? (?=(?:ders|quiz|vize|final|odev|proje|lab|midterm|sinav|exam|homework|hw|project)[a-z]*\b)/.exec(m.k);
  const l = o ? [...new Set(liste.map(p => p.cand.course).filter(c => hosgorKatla(c).startsWith(o[1] + " ")))] : [];
  if(!l.length) return null;
  if(l.length > 1) return {hangi: l, onek: o[1]};
  m.al(new RegExp(`\\b${o[1]}(?:'?[a-z]{0,3})?(?= )`));
  return {kod: l[0], bildik: true};
}

/* — sözcükler — */
/** @type {[string, string, string, RegExp][]} tür, Türkçe, İngilizce ad, sözcük (öncelik sırasıyla) */
const IS_TUR = [["quiz", "Quiz", "Quiz", /\b(quiz|kisa sinav)[a-z]*/], ["odev", "Ödev", "Homework", /\b(odev|homework|assignment|hw)[a-z]*/], ["proje", "Proje", "Project", /\b(proje|project)[a-z]*/],
  ["lab", "Lab", "Lab", /\b(lab|laboratuvar|laboratory|deney)(?:[iu][a-z]*)?\b/], ["vize", "Vize", "Midterm", /\b(vize|mid ?term|ara ?sinav)[a-z]*/], ["proje", "Sunum", "Presentation", /\b(sunum|sunus|presentation)[a-z]*/],
  ["odev", "Rapor", "Report", /\b(rapor|report)[a-z]*/], ["vize", "Final", "Final", /\bfinal[a-z]*/], ["vize", "Sınav", "Exam", /\b(sinav|exam)[a-z]*/], ["odev", "Teslim", "Due", /\b(teslim|deadline)[a-z]*|\bdue\b/]];
const isTuru = k => IS_TUR.find(x => x[3].test(k)) || null;
const IS_RICA = /\b(?:ekle|hatirlat|kaydet|isaretle|sil|not al)[a-z]* m[iu]s[iu]n|\b(?:can|could|would) you\b/;
const IS_SORU = /\?|\bm[iu](?:y[iu]m|y[iu]z|s[iu]n|s[iu]n[iu]z|yd[iu]|dir)?\b|\bne\b|\bkac(?:i|inci|ta)?\b|\bnasil|\bhangi|\bnere|\bneden|\bniye\b|\bnicin|\bkim\b|\b(?:when|what|how|where|which|who|why|does|if|any|should)\b|\b(?:is|are) there|\b(?:do|did|can|will|am) i\b|\b(?!aksam)[a-z]{2,}s[ae]m\b|\bolur\b/;
const IS_ISTEK = /\b(lazim|gerek[a-z]*|istiyorum|hedef[a-z]*|need|want|almam|almak)\b/;
const IS_EKLE = /\b(?:ekle(?:yin|yelim|r misin)?|hatirlat(?:ir misin|ma|in)?|hatirlatici|not al|not et|unutma|unutturma|takvim(?:e|ime)?|kaydet|add|remind(?:er)?(?: me)?|put|note|schedule|don't forget|save|calendar)\b/;
const IS_VAR = /\b(?:var|teslim[a-z]*|olacak|yapilacak|due|deadline|i have|i've got|we have|there is|there's|lazim|gerek(?:iyor)?)\b/;
const IS_YOK = /\b(?:gi[td]medim|gidemedim|gelmedim|gelemedim|girmedim|giremedim|katilmadim|katilamadim|kacirdim|ektim|astim|kirdim|yoktum|missed|skipped|(?:didn't|did not|couldn't|could not) (?:go|attend|make)|wasn't (?:at|in)|was not (?:at|in)|was absent)\b/;
const IS_GELDIM = /\b(?:gittim|geldim|girdim|katildim|dersteydim|attended|went to|was (?:in|at) (?:class|school|the))\b/;
const IS_OLMADI = /\b(?:iptal(?: oldu| edildi| olmus)?|yapilmadi|islenmedi|islemedik|olmadi|cancel+ed|didn't happen)\b/;
const IS_BITTI = /\b(?:bitirdim|bitti|tamamladim|teslim ettim|verdim|yaptim|yolladim|gonderdim|hallettim|finished|submitted|turned in|handed in|done|completed)\b/;
const IS_SIL = /\b(?:sil(?:er misin|in)?|kaldir|cikar|iptal(?: oldu| edildi| et)?|cancel+ed|cancel|delete|remove)\b/;
const IS_TASI = /\b(?:ertelendi|ertele|erteledi|tasindi|tasi|alindi|kaydi|degisti|move|moved|postponed|rescheduled|reschedule|pushed)\b/;
const basHarf = s => s ? s[0].toLocaleUpperCase(DIL === "en" ? "en" : "tr") + s.slice(1) : s;

/** Silinenlerden kalan söz: kaydın başlığı. */
function isBasligi(m, tur){
  let s = m.ham.replace(/\s+/g, " ").trim();
  /* "doktora gitmem lazım" → "Doktora git" */
  s = s.replace(/([\p{L}]+?)m[ea]m (?:lazım|lazim|gerek(?:iyor)?|gerekli)(?![\p{L}])/iu, "$1");
  const uc = /^(?:[-–:,;.!"“”]|(?:bana|beni|ekle(?:yin|yelim)?|hatırlat(?:ma|ır mısın)?|hatirlat(?:ma|ir misin)?|hatırlatıcı|not al|not et|unutma|takvim(?:e|ime)?|kaydet|lütfen|lutfen|var|olacak|yapılacak|günü|gunu|için|icin|kadar|saat|arası|arasi|please|add|set|put|save|note|remind(?:er)?|me|about|to|the|an?|for|on|in|by|of|is|due|next|my|i have|there is|there's|we have|calendar|can you|could you|don't forget)(?![\p{L}']))\s*/iu;
  const son = /\s*(?:[-–:,;.!"“”]|(?<![\p{L}'])(?:ekle(?:yin|yelim|r misin)?|hatırlat(?:ma|ır mısın)?|hatirlat(?:ma|ir misin)?|not al|not et|unutma|kaydet|var|olacak|yapılacak|lazım|lazim|gerek(?:iyor)?|günü|gunu|için|icin|kadar|saat|takvime|takvimime|to|the|an?|for|on|in|by|of|is|due|please|my calendar|calendar))$/iu;
  for(let once = ""; once !== s;){ once = s; s = s.replace(uc, "").replace(son, "").trim(); }
  /* "kitap iadesini hatırlat" → "Kitap iadesi"; "iade etmeyi" → "iade et"; "görüşmem var" → "görüşme". */
  if(/\b(?:hatirlat|unutma)/.test(m.tam)) s = s.replace(/m[ea]y[iı]$/u, "").replace(/([ıiuü])n[ıiuü]$/u, "$1");
  else if(/ var\b/.test(m.tam)) s = s.replace(/([ae])m$/u, "$1").replace(/^işim$/iu, "İşim var");
  s = s.slice(0, 80);
  /* Yalnız türün kendisi kaldıysa ("ödevi", "vizesi") adı yazılıyor: "Ödev 3". */
  const y = tur && /^(\d+)?\.? ?(\S+)(?: (\d+))?$/.exec(s);
  if(tur && (!s || y && isTuru(isMetni(y[2]).k.trim() + " "))) return [iki(tur[1], tur[2]), y && (y[1] || y[3])].filter(Boolean).join(" ");
  return basHarf(s);
}

/* — takvim — */
const takvimCiz = () => { renderTakvim(); renderYaklasanTarihler(); raySayilari(); renderBugun(); };
const takvimGit = iso => gorunumVar("takvimSection") ? pencere("Takvimi aç", "Open calendar", () => {
  const d = tarihG(iso || gunKodu(new Date()));
  TK_DURUM.yil = d.getFullYear(); TK_DURUM.ay = d.getMonth(); TK_DURUM.seciliGun = gunKodu(d);
  renderTakvim(); detayKapat(); gorunumAc("takvimSection", true); }) : null;
const kayitYazi = k => [k.course, k.title].filter(Boolean).join(" ");
const kayitZamani = k => [gunluk(k.date), k.time].filter(Boolean).join(", ");
/** Takvim kaydı ekleme cevabı. */
function takvimEkleCevabi(k, an){
  const mevcut = kisiselTarihler().find(x => x.date === k.date && (x.course || "") === k.course && hosgorKatla(x.title) === hosgorKatla(k.title));
  if(mevcut) return {bas: iki(`Zaten takviminizde: ${kayitYazi(mevcut)}.`, `Already in your calendar: ${kayitYazi(mevcut)}.`), satir: [kayitZamani(mevcut)], git: takvimGit(k.date)};
  const uzak = gunFarki(k.date, gunKodu(an.tarih));
  return {bas: iki(`Takvime eklensin mi: ${kayitYazi(k)}`, `Add to your calendar: ${kayitYazi(k)}?`),
    satir: [`${kayitZamani(k)}${uzak > 1 ? iki(` (${uzak} gün sonra)`, ` (in ${uzak} days)`) : ""}`, k.note, k.weight !== "" ? iki(`Ağırlık: %${k.weight}`, `Weight: ${k.weight}%`) : ""],
    is: {ad: iki("Takvime ekle", "Add to calendar"), yap: () => {
      const yeni = {id: "kt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6), place: "", done: false, ...k};
      kisiselTarihKaydet([...kisiselTarihler(), yeni]); takvimCiz();
      return {bas: iki(`Takvime eklendi: ${kayitYazi(k)}.`, `Added to your calendar: ${kayitYazi(k)}.`), satir: [kayitZamani(k)], git: takvimGit(k.date),
        geri: () => { kisiselTarihKaydet(kisiselTarihler().filter(x => x.id !== yeni.id)); takvimCiz(); }};
    }}};
}
/** Var olan kaydı değiştirme: bitti, sil, taşı. */
function takvimDegisCevabi(k, ne, yeni){
  const yaz = f => { const once = kisiselTarihler(); kisiselTarihKaydet(f(once)); takvimCiz(); return () => { kisiselTarihKaydet(once); takvimCiz(); }; };
  const ad = kayitYazi(k), y = {...k, ...yeni};
  const M = {
    bitti: [iki(`Bitti olarak işaretlensin mi: ${ad}`, `Mark as done: ${ad}?`), iki("Bitti", "Mark as done"), iki(`Bitti olarak işaretlendi: ${ad}.`, `Marked as done: ${ad}.`)],
    sil: [iki(`Takvimden silinsin mi: ${ad}`, `Remove from your calendar: ${ad}?`), iki("Sil", "Remove"), iki(`Takvimden silindi: ${ad}.`, `Removed from your calendar: ${ad}.`)],
    tasi: [iki(`Tarihi değişsin mi: ${ad}`, `Move ${ad}?`), iki("Tarihi değiştir", "Move it"), iki(`Tarihi değişti: ${ad}.`, `Moved: ${ad}.`)]}[ne];
  const zaman = ne === "tasi" ? `${kayitZamani(k)} → ${kayitZamani(y)}` : kayitZamani(k);
  return {bas: M[0], satir: [zaman], is: {ad: M[1], yap: () => ({bas: M[2], satir: [ne === "tasi" ? kayitZamani(y) : zaman], git: takvimGit(y.date),
    geri: yaz(l => ne === "sil" ? l.filter(x => x.id !== k.id) : l.map(x => x.id === k.id ? {...x, ...(ne === "bitti" ? {done: true} : yeni)} : x))})}};
}
/** Cümledeki ders, tür ve sözcüklere uyan açık kayıtlar. */
function takvimdeBul(d, tur, m, an){
  const bugun = gunKodu(an.tarih), hepsi = kisiselTarihler().filter(k => !k.done && k.date >= gunKodu(gunEkle(an.tarih, -14)));
  const soz = m.k.split(/[^a-z0-9]+/).filter(w => w.length >= 4);
  let l = hepsi.filter(k => (!d || !d.kod || k.course === d.kod) && (!tur || k.kind === tur[0] || isTuru(` ${hosgorKatla(k.title)} `) === tur));
  if(!tur && !(d && d.kod)) l = l.filter(k => hosgorKatla(k.title).split(" ").some(w => w.length >= 4 && soz.some(s => s.startsWith(w) || w.startsWith(s))));
  const no = /\b(\d)\b/.exec(m.k);
  if(l.length > 1 && no && l.some(k => new RegExp(`\\b${no[1]}\\b`).test(k.title))) l = l.filter(k => new RegExp(`\\b${no[1]}\\b`).test(k.title));
  return l.sort((a, b) => +(a.date < bugun) - +(b.date < bugun) || a.date.localeCompare(b.date));
}

/* — yoklama — */
const YOKLAMA = {y: ["gelmedim", "absent"], g: ["geldim", "attended"], i: ["ders yapılmadı", "class not held"]};
function yoklamaIsi(m, v, d, an, liste){
  const git = gorunumeGit("devamSection", "Devam takibini aç", "Open attendance"), simdi = gunKodu(an.tarih);
  if(!liste.length) return {bas: iki("Yoklama tutmak için önce programınızı kaydedin.", "Save your timetable first to keep attendance."), satir: [], git: KAYDET_CEVABI().git};
  if(d && d.hangi) return hangiDers(m, d);
  const dersler = d ? liste.filter(p => p.cand.course === d.kod) : liste;
  if(!dersler.length) return {bas: iki(`${d.kod} programınızda yok.`, `${d.kod} isn't in your timetable.`), satir: [], git};
  const hafta = m.al(/\b(?:(bu|this)|(gecen|last)) (?:hafta(?:ki)?|week)\b(?! (?:pazar|sali|cars|pers|cuma))/), gun = hafta ? null : isGunu(m, an, true), saat = isSaati(m, true);
  if(gun && gunKodu(gun.d) > simdi) return null;
  const tumu = dersler.flatMap(p => (devamOturumlari(p.sec) || []).map(o => ({p, o}))).filter(({o}) => o.iso <= simdi);
  if(!tumu.length && !dersler.some(p => devamOturumlari(p.sec))) return d ? sayacCevabi(dersler[0], v, git) : null;
  const basladi = l => { const b = l.filter(({o}) => o.iso < simdi || o.m.start <= an.dk); return b.length ? b : l; };
  let l;
  if(hafta){ const bas = gunKodu(gunEkle(an.tarih, 1 - an.gun - (hafta[2] ? 7 : 0))), son = gunKodu(gunEkle(an.tarih, 7 - an.gun - (hafta[2] ? 7 : 0))); l = tumu.filter(({o}) => o.iso >= bas && o.iso <= son); }
  else if(gun || !d){ const iso = gunKodu(gun ? gun.d : an.tarih); l = tumu.filter(({o}) => o.iso === iso); }
  else l = basladi(tumu).sort((a, b) => a.o.iso.localeCompare(b.o.iso) || a.o.m.start - b.o.m.start).slice(-1);
  l = basladi(l);
  if(saat && l.some(({o}) => Math.abs(o.m.start - saat.s) <= 60)) l = l.filter(({o}) => Math.abs(o.m.start - saat.s) <= 60);
  if(gun && gun.sabah && l.some(({o}) => o.m.start < 720)) l = l.filter(({o}) => o.m.start < 720);
  if(!l.length){
    const hangi = gun ? gunluk(gunKodu(gun.d)) : hafta ? iki("O hafta", "That week") : gunluk(simdi), son = d && tumu.sort((a, b) => a.o.iso.localeCompare(b.o.iso)).slice(-1)[0];
    return {bas: d ? iki(`${hangi} için ${d.kod} dersi yok.`, `There's no ${d.kod} class on ${hangi}.`) : iki(`${hangi} için dersiniz yok.`, `You have no classes on ${hangi}.`),
      satir: [son ? iki(`Son dersi: ${gunluk(son.o.iso)}, ${hhmm(son.o.m.start)}`, `Its last class: ${gunluk(son.o.iso)}, ${hhmm(son.o.m.start)}`) : ""],
      secim: son ? [{ad: gunluk(son.o.iso), cevap: () => yoklamaYaz([son], v, git)}] : [], git};
  }
  return yoklamaYaz(l, v, git);
}
function yoklamaYaz(l, v, git){
  const sozu = iki(YOKLAMA[v][0], YOKLAMA[v][1]), kodlar = [...new Set(l.map(({p}) => p.cand.course))];
  const satir = ({p, o}) => `${p.cand.course}, ${gunluk(o.iso)} ${hhmm(o.m.start)}`;
  const eski = l.map(({p, o}) => devamDersKaydi(p.cand.course, false).d[o.k] || "");
  if(eski.every(x => x === v)) return {bas: iki(`Zaten "${sozu}" olarak işaretli.`, `Already marked "${sozu}".`), satir: l.map(satir), git};
  const uygula = deger => { l.forEach(({p, o}, i) => { const k = devamDersKaydi(p.cand.course, true), x = deger(i); if(x) k.d[o.k] = x; else delete k.d[o.k]; });
    devamKaydet(); renderDevam(); renderDevamRiskSerit(); renderBugun(); };
  const hak = () => kodlar.slice(0, 6).map(kod => { const h = devamHesap(l.find(({p}) => p.cand.course === kod).p);
    return h.kalan < 0 ? iki(`${kod}: devamsızlık sınırı aşıldı`, `${kod}: over the absence limit`) : iki(`${kod}: kalan hak ${h.kalan}`, `${kod}: ${h.kalan} ${h.kalan === 1 ? "absence" : "absences"} left`); });
  return {bas: iki(`Yoklamaya "${sozu}" yazılsın mı?`, `Mark as "${sozu}"?`), satir: l.map(satir), is: {ad: iki(`${basHarf(sozu)} yaz`, `Mark ${sozu}`), yap: () => {
    uygula(() => v);
    return {bas: iki(`Yoklama işaretlendi: ${sozu}.`, `Attendance marked: ${sozu}.`), satir: v === "y" ? hak() : l.map(satir), git, geri: () => uygula(i => eski[i])};
  }}};
}
/** Takvimi bilinmeyen dönem: devam sayfasındaki sayaç. */
function sayacCevabi(p, v, git){
  if(v === "i") return null;
  const kod = p.cand.course, sozu = iki(YOKLAMA[v][0], YOKLAMA[v][1]);
  const ekle = n => { const k = devamDersKaydi(kod, true); k[v] = Math.max(0, (k[v] || 0) + n); devamKaydet(); renderDevam(); renderDevamRiskSerit(); };
  return {bas: iki(`${kod} için "${sozu}" sayısı bir artsın mı?`, `Add one "${sozu}" for ${kod}?`), satir: [], is: {ad: iki("Artır", "Add one"), yap: () => { ekle(1);
    return {bas: iki(`${kod}: ${sozu} +1`, `${kod}: ${sozu} +1`), satir: [], git, geri: () => ekle(-1)}; }}};
}

/* — puan ve harf notu — */
const puanGit = kod => gorunumVar("creditSection") ? pencere("Puanları aç", "Open scores", () => { detayKapat(); renderDonemPuan(kod, true); gorunumAc("creditSection", true); }) : null;
const tanimadik = kod => !bilinenDersler().has(hosgorKatla(kod).replace(/ /g, "")) ? iki(`${kod} ders listenizde yok; kodu kontrol edin.`, `${kod} isn't on your course list; check the code.`) : "";
/** Dersin bileşenlerinden cümledekine uyan; yoksa -1. */
function bilesenBul(l, tur, no){
  const uyan = l.map((b, i) => ({i, k: ` ${hosgorKatla(b.ad)} `})).filter(x => tur[3].test(x.k));
  const sayili = no && uyan.find(x => new RegExp(` ${no} `).test(x.k));
  return sayili ? sayili.i : uyan.length && (!no || no === 1 || uyan.length >= no) ? uyan[Math.max(0, (no || 1) - 1)].i : -1;
}
function puanIsi(kod, tur, no, puan){
  const once = donemPuanVerisi()[kod] ? JSON.stringify(donemPuanVerisi()[kod]) : "", k = donemPuanDersKaydi(kod, false), i = bilesenBul(k.bilesenler, tur, no);
  const ad = i >= 0 ? dilde(k.bilesenler[i].ad) : [iki(tur[1], tur[2]), no].filter(Boolean).join(" "), eski = i >= 0 ? k.bilesenler[i].puan : "";
  if(eski !== "" && eski != null && Number(eski) === puan) return {bas: iki(`${kod} ${ad} puanı zaten ${puan}.`, `Your ${kod} ${ad} score is already ${puan}.`), satir: [], git: puanGit(kod)};
  return {bas: iki(`Puan kaydedilsin mi: ${kod} ${ad}, ${puan}`, `Save this score: ${kod} ${ad}, ${puan}?`),
    satir: [eski !== "" && eski != null ? iki(`Kayıtlı puan ${eski}; yerine ${puan} yazılır.`, `It replaces the saved score, ${eski}.`) : "", tanimadik(kod)],
    is: {ad: iki("Puanı kaydet", "Save score"), yap: () => {
      const y = donemPuanDersKaydi(kod, true), j = bilesenBul(y.bilesenler, tur, no);
      if(j >= 0) y.bilesenler[j].puan = puan; else y.bilesenler.splice(-1, 0, {ad, agirlik: 0, puan, final: false});
      donemPuanKaydet(); renderDonemPuan(kod);
      const b = j >= 0 ? y.bilesenler[j] : {agirlik: 0}, h = donemPuanHesapla(y), g = h.finalVar && !h.finalNotlu ? h.gereken(50) : null;
      return {bas: iki(`Kaydedildi: ${kod} ${ad}, ${puan}.`, `Saved: ${kod} ${ad}, ${puan}.`), satir: [
        !(Number(b.agirlik) > 0) ? iki(`${ad} için ağırlık girilmemiş; hesaba katılması için ağırlığını yazın.`, `${ad} has no weight yet; enter it so the score counts.`)
          : !once ? iki(`Ağırlıklar örnek (${y.bilesenler.map(x => `${x.ad} %${x.agirlik}`).join(", ")}); izlencenize göre düzeltin.`, `The weights are an example (${y.bilesenler.map(x => `${x.ad} ${x.agirlik}%`).join(", ")}); change them to match your syllabus.`)
          : g && (g.durum === "gerekli" || g.durum === "baraj") ? iki(`Toplam 50 için kalanlardan ortalama ${Math.ceil(g.deger)} gerekiyor.`, `You need an average of ${Math.ceil(g.deger)} on the rest for a total of 50.`) : ""],
        git: puanGit(kod), geri: () => { const v = donemPuanVerisi(); if(once) v[kod] = JSON.parse(once); else delete v[kod]; donemPuanKaydet(); renderDonemPuan(kod); }};
    }}};
}
function harfIsi(kod, harf){
  const eski = ((SETUP && SETUP.transcript) || []).find(t => t.course === kod), git = gorunumeGit("creditSection", "Kredi ve not eşikleri", "Credits and GPA");
  const not = t => t ? t.status === "IN_PROGRESS" ? iki("devam ediyor", "in progress") : t.grade || iki("notu bilinmiyor", "grade unknown") : "", gno = () => DATA.gpa && DATA.gpa.credits ? sayi2(DATA.gpa.value) : "";
  if(eski && eski.grade === harf) return {bas: iki(`${kod} notunuz zaten ${harf}.`, `Your ${kod} grade is already ${harf}.`), satir: [], git};
  const yaz = async b => applyState(await api("/api/transcript", {replace: false, items: [], ...b}), {koru: true});
  return {bas: iki(`Harf notu kaydedilsin mi: ${kod}, ${harf}`, `Save this grade: ${kod}, ${harf}?`), satir: [eski ? iki(`Kayıtlı durum: ${not(eski)}`, `Saved now: ${not(eski)}`) : tanimadik(kod)],
    is: {ad: iki("Notu kaydet", "Save grade"), yap: async () => {
      const once = gno();
      await yaz({items: [{course: kod, grade: harf, inProgress: false}]});
      return {bas: iki(`Kaydedildi: ${kod}, ${harf}.`, `Saved: ${kod}, ${harf}.`), satir: [gno() ? once && once !== gno() ? iki(`GNO: ${once} → ${gno()}`, `GPA: ${once} → ${gno()}`) : iki(`GNO: ${gno()}`, `GPA: ${gno()}`) : ""], git,
        geri: () => yaz(eski ? {items: [{course: kod, grade: eski.grade, inProgress: eski.status === "IN_PROGRESS"}]} : {remove: [kod]})};
    }}};
}

/* — eksik bilgi: ders ya da gün soruluyor — */
const hangiDers = (m, d) => ({bas: iki("Hangi ders?", "Which course?"), satir: [], secim: d.hangi.slice(0, 8).map(kod => ({ad: kod,
  soru: d.onek ? m.ilk.replace(new RegExp(`(^|\\s)${d.onek}\\S*`, "i"), `$1${kod}`) : `${kod} ${m.ilk}`}))});
function hangiGun(m, an, bas){
  const son = [["bugün", "today"], ["yarın", "tomorrow"], ...[2, 3, 4].map(n => { const g = haftaGunu(gunEkle(an.tarih, n)) - 1; return [GUN_TAM[g].toLocaleLowerCase("tr"), IS_GUN[g].split("|")[1]]; })];
  return {bas, satir: [iki("Tarihi siz de yazabilirsiniz: 8 ocak 14:00", "You can also type the date: 8 january 14:00")],
    secim: son.map(x => ({ad: basHarf(iki(x[0], x[1])), soru: `${iki(x[0], x[1])} ${m.ilk}`}))};
}
/** "takvime nasıl sınav eklerim", "devamsızlık nasıl işaretlenir": örnekleriyle. */
function isTarifi(m, liste){
  if(!/\b(?:nasil|how|nereden|nereye|where|can i|could i|m[iu]y[iu]m|m[iu])\b/.test(m.k)) return null;
  const kod = liste.length ? liste[0].cand.course : "MAT 103E";
  const y = /\b(?:devamsizlik|yoklama|attendance|absence)[a-z]* .*(?:isaretle|gir|kaydet|ekle|mark|record|add)|\b(?:mark|record|add) .*(?:attendance|absence)/.test(m.k), t = /\b(?:hatirlat[a-z]*|sinav[a-z]*|odev[a-z]*|quiz[a-z]*|vize[a-z]*|takvim[a-z]*) .*(?:kurabilir|ekle(?!me)|girebilir)|\b(?:add|set|put) .*(?:reminder|exam|homework|midterm|quiz|deadline|calendar)/.test(m.k);
  if(!y && !t) return null;
  const o = y ? [["bugün derse gitmedim", "i missed class today"], [`${kod} dersine geldim`, `i attended ${kod}`]]
    : [[`8 ocak 14:00 ${kod} quiz ekle`, `add ${kod} quiz january 8 14:00`], [`cuma ${kod} ödev teslimi`, `${kod} homework due friday`], ["yarın kitabı iade etmeyi hatırlat", "remind me tomorrow to return the book"]];
  return {bas: y ? iki("Bu kutuya yazmanız yeterli; yoklamaya ben işlerim.", "Just type it here and it goes into your attendance.") : iki("Bu kutuya yazmanız yeterli; takvime ben eklerim.", "Just type it here and it goes into your calendar."),
    satir: [iki("Kaydetmeden önce size gösterilir.", "You'll see it before anything is saved.")], secim: o.map(x => ({ad: iki(x[0], x[1]), soru: iki(x[0], x[1])})),
    git: y ? gorunumeGit("devamSection", "Devam takibini aç", "Open attendance") : takvimGit()};
}

/** Kutunun altındaki iş örnekleri; dersi olana kendi dersiyle. */
function isOnerileri(an, liste){
  const p = liste.find(x => x.cand.role !== "SERBEST") || liste[0], kod = p ? p.cand.course : "", ders = liste.length && gununDersleri(an.tarih, liste).some(({m}) => m.start <= an.dk);
  return [[`Yarın ${kod ? `${kod} ödevi` : "kütüphane kitabını iade etmeyi hatırlat"}${kod ? " ekle" : ""}`, kod ? `Add ${kod} homework tomorrow` : "Remind me tomorrow to return the library book"],
    ders ? ["Bugün derse gitmedim", "I missed class today"] : kod ? [`${kod} vizeden 75 aldım`, `I got 75 on the ${kod} midterm`] : ["8 ocak 14:00 dişçi randevusu ekle", "Add dentist appointment january 8 14:00"]];
}

/** Haftalık meşgul saat: aynı pencere, dolu açılıyor. */
function mesgulCevabi(m, gun, saat, ogledenSonra, tek){
  const s = saat ? saat.s : ogledenSonra ? 780 : 540, bit = saat && saat.bit || (saat ? Math.min(1440, saat.s + 120) : ogledenSonra ? 1080 : 1080), ad = isBasligi(m, null), g = dilde(GUN_TAM[gun - 1]);
  const ac = () => { detayKapat(); busyDialog(gun, s, null, {bit, ad}); };
  return {bas: iki(`Her ${g} ${hhmm(s)}–${hhmm(bit)} derse kapatılsın mı?`, `Keep ${g}s ${hhmm(s)}–${hhmm(bit)} free of classes?`), satir: [iki("Araç bu saate ders önermez.", "No course is suggested in these hours.")],
    git: pencere("Saatleri kontrol et ve kaydet", "Check the hours and save", ac), secim: tek ? [{ad: iki(`Yalnız ${gunluk(tek.date)}`, `Only ${gunluk(tek.date)}`), cevap: () => takvimEkleCevabi(tek, SIMDI())}] : []};
}

/** Cümle bir iş mi? `gevsek`: hiçbir soru tutmadıysa "yarın toplantı" da kayıt sayılır. */
function isCevabi(soru, an = SIMDI(), gevsek = false){
  const m = /** @type {any} */ (isMetni(soru)), liste = bugunDersleri(), hepsi = sinavListesi(liste, an.tarih);
  m.ilk = String(soru).trim();
  if(/\b(?:google|apple|iphone|outlook|telefon|phone|ics)/.test(m.k) && /takvim|calendar/.test(m.k)) return null;         // takvime aktarma sorusu
  const rica = IS_RICA.test(m.k);
  if(!rica && IS_SORU.test(m.k)) return gevsek ? null : isTarifi(m, liste);
  const d = isDersi(m, hepsi), kod = d && d.kod || "", tur = isTuru(m.k), sinavSozu = tur && tur[0] !== "lab";
  /* 1. yoklama */
  const dersSozu = d || /\b(?:ders|derse|dersi|dersin|derslere|derslerime|derslerin|dersler|dersleri|dersime|dersine|okula|okul|yoklama|class|classes|lecture|lectures|school|lab)[a-z]*\b/.test(m.k);
  if(dersSozu && !sinavSozu && !IS_ISTEK.test(m.k)){
    const v = IS_YOK.test(m.k) ? "y" : IS_GELDIM.test(m.k) ? "g" : IS_OLMADI.test(m.k) ? "i" : "";
    if(v) return yoklamaIsi(m, v, d, an, liste);
  }
  /* 2. takvimdeki kayıt: ertelendi, silindi, bitti */
  const hedef = IS_TASI.test(m.k) ? "tasi" : IS_SIL.test(m.k) ? "sil" : IS_BITTI.test(m.k) && !/\b(?:aa|b[ab]\+?|c[bc]\+?|d[cd]\+?|ff|vf)\b/.test(m.k) ? "bitti" : "";
  if(hedef && (tur || takvimdeBul(d, null, m, an).length)){
    const g = hedef === "tasi" ? isGunu(m, an) : null, st = hedef === "tasi" ? isSaati(m, true) : null, l = takvimdeBul(d, tur, m, an);
    if(hedef === "tasi" && !g && !st) return l.length ? hangiGun(m, an, iki("Yeni tarih hangi gün?", "Which day is it now?")) : null;
    const yeni = {...(g ? {date: gunKodu(g.d)} : {}), ...(st ? {time: hhmm(st.s)} : {})};
    if(!l.length) return {bas: iki("Takviminizde buna uyan açık bir kayıt yok.", "Nothing in your calendar matches that."), satir: [], git: takvimGit(),
      secim: hedef === "tasi" && g && tur ? [{ad: iki("Yeni kayıt olarak ekle", "Add it as a new entry"), cevap: () => takvimEkleCevabi({course: kod, title: iki(tur[1], tur[2]), kind: tur[0], time: "", weight: "", note: "", ...yeni}, an)}] : []};
    if(l.length === 1) return takvimDegisCevabi(l[0], hedef, yeni);
    return {bas: iki("Hangisi?", "Which one?"), satir: [], secim: l.slice(0, 6).map(k => ({ad: `${kayitYazi(k)}, ${gunluk(k.date)}`, cevap: () => takvimDegisCevabi(k, hedef, yeni)})), git: takvimGit()};
  }
  /* 3. harf notu: "GEO 315E'den AA aldım" */
  const alindi = /\b(?:aldim|geldi|gelmis|bitti|bitirdim|gectim|notum|notu|harf|got|grade|received|passed)\b/.test(m.k);
  if(kod && LIVE && !IS_ISTEK.test(m.k)){
    const h = /\b(aa|b[ab]\+?|c[bc]\+?|d[cd]\+?|ff|vf)(?![a-z0-9+])/.exec(m.k) || (/\b(?:kaldim|failed)\b/.test(m.k) && !tur ? ["", "ff"] : null);
    const harf = h && h[1].toUpperCase(), artik = m.k.replace(/\b(?:aa|b[ab]|c[bc]|d[cd]|ff|vf|final|vize)[a-z]*|[^a-z]/g, "");
    if(harf && (alindi || !h[0] || !artik) && (!SETUP || (SETUP.grades || []).includes(harf))) return harfIsi(kod, harf);
  }
  /* 4. dönem içi puan: "BLG 223E vizeden 75 aldım" */
  const puanFiil = /\b(?:aldim|geldi|gelmis|notum|notu|puan[a-z]*|sonuc[a-z]*|score[a-z]*|got|grade)\b/.test(m.k);
  if((puanFiil || kod && tur) && !IS_ISTEK.test(m.k) && !IS_EKLE.test(m.k)){
    const p = isMetni(m.ham);
    p.al(/\b(?:100|yuz) uzerinden\b|\bout of 100\b/);
    if(puanFiil) isGunu(p, an, true);                                             // "bugün 75 aldım"
    const sira = tur && (new RegExp(`${tur[3].source} (\\d)(?!\\d)`).exec(p.k) || null), no = sira ? +sira[sira.length - 1] : 0;
    const say = [...p.k.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)(?: ?\/ ?100)?(?![\d:/])/g)].map(x => Number(x[1].replace(",", "."))).filter((x, i, a) => x <= 100 && !(no && i === 0 && a.length > 1 && x === no));
    const digeri = say.length === 1 ? say[0] : NaN, yalin = !puanFiil && !/^[^a-z]*$/.test(p.k.replace(tur[3], " "));
    if(!Number.isNaN(digeri) && !yalin && (puanFiil || digeri >= 10) && !/%|\d[:/.]\d/.test(p.k.replace(/\/ ?100/, ""))){
      if(d && d.hangi) return hangiDers(m, d);
      if(!tur) return !kod ? null : {bas: iki("Bu puan hangisinden?", "What is this score from?"), satir: [], secim: donemPuanDersKaydi(kod, false).bilesenler.map(b => ({ad: b.ad, soru: `${kod} ${b.ad} ${digeri}`}))};
      if(!kod) return hepsi.length ? hangiDers(m, {hangi: hepsi.map(x => x.cand.course)}) : null;
      return puanIsi(kod, tur, no, digeri);
    }
  }
  /* 5. takvime ekleme, meşgul saat */
  const mesgul = /\b(?:mesgul[a-z]*|calis(?:iyorum|acagim)|musait degilim|busy|i work|working|isim var|antrenman[a-z]*|practice|kurs[a-z]*|staj[a-z]*|kulub?p?[a-z]*|toplanti[a-z]*)\b/.test(m.k);
  const ekle = rica || IS_EKLE.test(m.k), ogledenSonra = /\b(?:ogleden sonra|afternoon)/.test(m.k);
  if(/\bprogram(?:a|ima|im)\b/.test(m.k)) return null;
  const agir = m.al(/% ?(\d{1,3})\b|\b(\d{1,3}) ?%|\byuzde (\d{1,3})\b/), gunu = isGunu(m, an), saat = isSaati(m, !!gunu);
  if(d && d.hangi && (tur || ekle)) return hangiDers(m, d);
  if(gunu && gunu.haftalik) return kod || tur ? null : mesgulCevabi(m, gunu.haftalik, saat, ogledenSonra, null);
  const randevu = /\b(?:var|i have|i've got|we have)\b/.test(m.k) && !/\b(?:ders|okul|tatil|kayit|yemek|class|school|holiday|registration)/.test(m.k);      // "danışmanla görüşmem var"
  const konulu = tur && m.k.replace(tur[3], " ").replace(/\b(?:tarih|hafta|donem|sonuc|program|takvim|sinav|not)[a-z]*/g, " ").match(/[a-z]{4}/);       // "veri yapıları vizesi 28 aralık"
  const uygun = ekle || gunu && (tur && (kod || saat || konulu || IS_VAR.test(m.k)) || mesgul || randevu || /m[ea]m (?:lazim|gerek)/.test(m.k)) || gevsek && gunu && !kod;
  if(!uygun || !gunu && !tur && !/\b(?:hatirlat[a-z]*|remind[a-z]*|not al|unutma|takvim[a-z]*)\b/.test(m.k)) return null;
  if(IS_ISTEK.test(m.k) && !/m[ea]m (?:lazim|gerek)/.test(m.k) && !ekle) return null;
  const title = isBasligi(m, tur);
  if(!/[a-z]{2}/.test(isMetni(title).k)) return null;
  if(!gunu) return hangiGun(m, an, iki(`Hangi gün için eklensin: ${[kod, title].filter(Boolean).join(" ")}`, `Which day should this go on: ${[kod, title].filter(Boolean).join(" ")}?`));
  if(!gunu.d || gunKodu(gunu.d) < gunKodu(an.tarih)) return ekle && gunu.d ? {bas: iki(`Bu gün geçti: ${gunluk(gunKodu(gunu.d))}.`, `That day has passed: ${gunluk(gunKodu(gunu.d))}.`), satir: [], git: takvimGit()} : null;
  const gecti = gunu.gun && saat && gunKodu(gunu.d) === gunKodu(an.tarih) && saat.s < an.dk, gunD = gecti ? gunEkle(gunu.d, 7) : gunu.d;       // pazartesi akşamı "pazartesi 10:00"
  const kayit = {course: kod, title, kind: tur ? tur[0] : "diger", date: gunKodu(gunD), time: saat ? hhmm(saat.s) : "", weight: agir ? Math.min(100, +(agir[1] || agir[2] || agir[3])) : "",
    note: saat && saat.bit ? `${hhmm(saat.s)}–${hhmm(saat.bit)}` : ""};
  if(!ekle && !kod && !saat && !konulu && tur && (kisiselTarihler().some(k => !k.done && k.date === kayit.date) || finallerim(hepsi, kayit.date, 0).some(({f}) => f.date === kayit.date))) return null;   // zaten bilinen gün: eski cevap
  if(mesgul && gunu.gun && !ekle && !kod && /calis|mesgul|musait|busy|work/.test(m.tam)) return mesgulCevabi(m, haftaGunu(gunD), saat, ogledenSonra, kayit);
  return takvimEkleCevabi(kayit, an);
}
