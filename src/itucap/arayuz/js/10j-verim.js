/* ★★ FAZ 265 — VERİNİZ NEREDE DURUYOR, NASIL TAŞINIR.
   iPhone'da ana ekrandaki uygulama verisini Safari'den AYRI tutuyor (WebKit
   hata kaydı 181849: "by design"). Araç "ana ekran simgesi aynı siteyi açar,
   verileriniz tarayıcıda kalır" diyordu: Safari'de notlarını giren öğrenci
   ana ekrana ekleyince boş bir araçla karşılaşıyor, yeni simge için silip
   yeniden ekleyince de verisi gidebiliyordu. Safari ayrıca 7 gün
   dokunulmayan sitenin deposunu siliyor; ana ekrandaki uygulama bunun
   dışında (webkit.org/tracking-prevention).

   Burada: cihazı tanıma, dosyayı güvenli kaydetme (iPhone uygulamasında
   indirme bağlantısı sayfayı dosya önizlemesinde bırakabiliyor: WebKit
   236943, 290847; paylaşım penceresi "Dosyalar'a Kaydet" veriyor) ve arama
   kutusunun "verilerim nerede, simge neden eski" gibi soruları. */

/** iPhone ya da iPad mi? iPadOS kendini Mac diye tanıtıyor; dokunma noktası ayırıyor. */
function iosCihaz(){
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}
/** Ana ekrandan açılmış iPhone/iPad uygulaması: verisi Safari'den ayrı. */
function iosUygulama(){ return iosCihaz() && uygulamaOlarakAcik(); }
/** Safari sekmesi: 7 gün dokunulmazsa sitenin verisi siliniyor. */
function safariSekmesi(){
  const u = navigator.userAgent;
  return !uygulamaOlarakAcik() && /Safari\//.test(u) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Android/.test(u);
}

/** Dosyayı kullanıcıya ver. iPhone uygulamasında paylaşım penceresi, öbür
    her yerde indirme. `false`: kullanıcı paylaşımı kapattı, dosya kaydedilmedi. */
async function dosyaKaydet(blob, ad){
  if(iosUygulama() && navigator.canShare && window.File){
    const dosya = new File([blob], ad, {type: blob.type});
    if(navigator.canShare({files: [dosya]})){
      try{ await navigator.share({files: [dosya]}); return true; }
      catch(e){ if(e && e.name === "AbortError") return false; }        // başka hata: indirmeyi dene
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

/** Kullanıcının kendi girdiği bir şey var mı (taşınacak veri)? */
function tasinacakVeri(){ return !!(SETUP && (SETUP.anadalProgram || SETUP.transcript.length)); }
/** Ayar'daki veri kutusunun cihaza özel cümlesi. */
function veriYeriNotu(){
  if(iosUygulama()) return "Bu uygulamanın verileri Safari’dekinden ayrıdır. Simgeyi silerseniz veriler de silinebilir; önce tam yedek alın.";
  if(!safariSekmesi()) return "";
  return iosCihaz()
    ? "Safari, 7 gün dokunulmayan sitelerin verilerini siler. Ana ekrana eklenen uygulamada bu silme yapılmaz."
    : "Safari, 7 gün dokunulmayan sitelerin verilerini siler; düzenli yedek almanız önerilir.";
}
/** Ana ekran penceresindeki "Yedeği kaydet" düğmesi. */
function yedekDugmesiBagla(kok){
  const b = kok.querySelector("[data-yedek-al]"), s = kok.querySelector("[data-yedek-durum]");
  const Y = window.__ITUCAP_YEDEK__;
  if(!b || !Y) return;
  b.addEventListener("click", async () => {
    try{
      const n = await Y.indir();
      if(s) s.textContent = dilde(n == null ? "Yedek kaydedilmedi." : "✓ Yedek kaydedildi. Dosyayı yeniden seçebileceğiniz bir yerde tutun.");
    }catch(e){ hataBildir(b, e); }
  });
}
/** "Bu cihazdaki verileri sil…": ne silineceğini söyle, yedeği öner, onay al. */
function veriSilSor(kutu){
  const Y = window.__ITUCAP_YEDEK__;
  kutu.innerHTML = `<b>Bölümünüz, dersleriniz, notlarınız, programlarınız, takvimleriniz ve çalışma dosyalarınız bu tarayıcıdan silinecek.</b>
    <p class="meta">Geri alınamaz; ortak bir bilgisayardaysanız işiniz bitince silin.</p>
    <div class="veridugmeler">
      ${tasinacakVeri() ? `<button type="button" class="ghost" data-sil="once">Önce mevcut verileri indir</button>` : ""}
      <button type="button" class="ghost" data-sil="evet">Hepsini sil</button>
      <button type="button" class="ghost" data-sil="vazgec">Vazgeç</button></div>`;
  kutu.onclick = async e => {
    const b = e.target.closest("[data-sil]"), is = b && b.dataset.sil;
    if(is === "once") void Y.indir({materyalDahil: true});
    if(is === "vazgec"){ kutu.textContent = ""; kutu.onclick = null; }
    if(is === "evet"){
      b.disabled = true;
      try{ await Y.sil(); }catch(err){ hataBildir(b, err); }
    }
  };
  kutu.querySelector('[data-sil="vazgec"]').focus();
}
const YEDEK_DUGMESI = `<button type="button" class="ghost primary" data-yedek-al>Yedeği kaydet</button>
  <span class="meta" data-yedek-durum role="status" aria-live="polite"></span>`;
/** "Ana ekrana ekle" penceresinin iPhone/iPad gövdesi. */
function iosAnaEkranGovdesi(){
  const yedek = !!window.__ITUCAP_YEDEK__ && tasinacakVeri();
  if(uygulamaOlarakAcik()) return `<p>Site zaten ana ekrandan, uygulama olarak açık.</p>
    <p>Bu uygulamanın verileri Safari’dekinden ayrıdır. Simgeyi silerseniz veriler de silinebilir.</p>
    <p>iPhone simgeyi eklendiği günkü hâliyle tutar. Yenisi için:</p>
    <ol class="aeadim">
      ${yedek ? `<li><span>Yedeğinizi kaydedin.</span> ${YEDEK_DUGMESI}</li>` : ""}
      <li>Simgeyi ana ekrandan silin, siteyi Safari’de açıp yeniden ekleyin.</li>
      ${yedek ? `<li>Yeni uygulamada “Yedekten devam et”e dokunup kaydettiğiniz dosyayı seçin.</li>` : ""}
    </ol>`;
  const ekle = `<li>Safari’de Paylaş’a, sonra “Ana Ekrana Ekle”ye dokunun.</li>`;
  return yedek ? `<p>Ana ekrandaki uygulama verilerini Safari’den ayrı tutar; burada girdikleriniz oraya yedekle taşınır.</p>
    <ol class="aeadim">
      <li><span>Yedeğinizi kaydedin.</span> ${YEDEK_DUGMESI}</li>
      ${ekle}
      <li>Uygulamayı ana ekrandan açın, “Yedekten devam et”e dokunup kaydettiğiniz dosyayı seçin.</li>
    </ol>` : `<p>Ana ekrandaki uygulama verilerini Safari’den ayrı tutar. Önce ekleyin, bilgilerinizi orada girin.</p>
    <ol class="aeadim">${ekle}<li>Uygulamayı ana ekrandan açıp bölümünüzü seçin.</li></ol>`;
}

/* — Arama kutusunun veri ve uygulama soruları — */
const veriGit = () => siteMi() ? gorunumeGit("setupbar", "Yedek ve veriler", "Backup and data") : null;
const veriNerede = () => !siteMi() ? iki("Verileriniz bu bilgisayarda, aracın data/ klasöründe durur.", "Your data is on this computer, in the tool's data/ folder.")
  : iosUygulama() ? iki("Verileriniz yalnız bu uygulamada, telefonunuzda durur.", "Your data is only in this app, on your phone.")
  : iki("Verileriniz yalnız bu tarayıcıda, bu cihazda durur.", "Your data is only in this browser, on this device.");
const ayriVeriSatiri = () => siteMi() && iosCihaz() ? iki("iPhone’da Safari ile ana ekrandaki uygulamanın verileri ayrıdır; birinde girdiğiniz ötekinde görünmez.", "On an iPhone, Safari and the Home Screen app keep separate data: what you enter in one doesn't show in the other.") : "";
function veriGizlilikCevabi(q){
  const yer = veriNerede();
  const bas = / (kim|who|guven\S*|gizlilik|kvkk|privacy)(?= )/.test(q) ? iki("Girdiklerinizi yalnız siz görürsünüz; hiçbir yere gönderilmez.", "Only you can see what you enter. It isn't sent anywhere.")
    : / (hesa[bp]\S*|uye\S*|giris|oturum|sign|signin|signup|log|login|account)(?= )/.test(q) ? iki("Hesap açmanız gerekmez; araç girişsiz çalışır.", "You don't need an account. The tool works without signing in.") : yer;
  return {bas, satir: [bas === yer ? iki("Hesap ya da giriş yok; girdikleriniz hiçbir sunucuya gönderilmez.", "There is no account or sign-in, and nothing you enter is sent to a server.") : yer,
    siteMi() ? iki("Cihaz değişirse ya da tarayıcı verisi silinirse kaybolur; arada bir yedek alın.", "It is lost if you change devices or clear browser data, so save a backup now and then.") : "", ayriVeriSatiri()], git: veriGit()};
}
/** "yedek" şube, ders ve program için de söyleniyor; orada susuyor. */
function veriYedekCevabi(q){
  if(/ (sube\S*|crn\S*|ders\S*|plan\S*|program\S*|liste\S*|section\S*|course\S*|timetable\S*)(?= )/.test(q)) return null;
  return siteMi() ? {bas: iki("Tam yedek bir dosyadır: bölüm, dersler, notlar, program ve takvimleriniz içindedir.", "A full backup is one file with your programme, courses, grades, timetable and calendars."),
    satir: [iki("Ayar’da “Tam yedek indir”; geri yüklemek için “Yedekten yükle”.", "In Settings: “Download full backup”, and “Restore from backup” to load it again."), ayriVeriSatiri()], git: veriGit()} : null;
}
function veriSilCevabi(){
  return siteMi() ? {bas: iki("Verilerinizi Ayar’daki “Bu cihazdaki verileri sil…” düğmesiyle silebilirsiniz.", "You can delete your data with “Delete the data on this device…” in Settings."),
    satir: [iki("Yalnız bu tarayıcıdaki kayıt silinir ve geri alınamaz; gerekirse önce tam yedek alın.", "Only the data in this browser is deleted, and it can't be undone. Save a full backup first if you may need it.")], git: veriGit()} : null;
}
function veriTasiCevabi(){
  return siteMi() ? {bas: iki("Verilerinizi başka cihaza iki yolla taşıyabilirsiniz.", "There are two ways to move your data to another device."),
    satir: [iki("Tam yedek: dosyayı kaydedin, öbür cihazda “Yedekten yükle” deyin.", "Full backup: save the file, then choose “Restore from backup” on the other device."),
      iki("Şifreli QR ya da bağlantı: parola koyun, öbür cihazda okutup aynı parolayı girin.", "Encrypted QR or link: set a password, then scan it on the other device and enter the same password."), ayriVeriSatiri()],
    git: pencere("Şifreli QR / cihaz aktarımı", "Encrypted QR / device transfer", () => sifreliAktarimDialog())} : null;
}
function veriKayipCevabi(){
  return siteMi() ? {bas: iki("Veriler yalnız cihazınızda tutulduğu için sunucudan geri getirilemez; yedeğiniz varsa yükleyebilirsiniz.", "Your data is kept only on your device, so it can't be recovered from a server. If you have a backup, you can load it."),
    satir: [iosCihaz() ? iki("Önce öbür yere bakın: Safari ile ana ekrandaki uygulamanın verileri ayrıdır.", "First check the other place: Safari and the Home Screen app keep separate data.")
      : iki("Aynı siteyi başka bir tarayıcıda ya da gizli sekmede kullanmış olabilirsiniz; oraya da bakın.", "You may have used the site in another browser or a private tab, so check there too."),
      safariSekmesi() ? iki("Safari, 7 gün dokunulmayan sitelerin verilerini siler.", "Safari deletes the data of sites you haven't touched for 7 days.") : ""], git: veriGit()} : null;
}
function simgeCevabi(){
  return siteMi() ? {bas: iosCihaz() ? iki("iPhone simgeyi eklendiği günkü hâliyle tutar; yenisi için silip yeniden eklemek gerekir.", "An iPhone keeps the icon as it was when you added it. For the new one, remove it and add it again.")
      : iki("Yeni simge genellikle bir süre sonra kendiliğinden gelir; gelmezse uygulamayı kaldırıp yeniden ekleyebilirsiniz.", "The new icon usually arrives by itself after a while. If not, remove the app and add it again."),
    satir: [iosCihaz() ? iki("Silmeden önce yedeğinizi kaydedin; simgeyle birlikte veriler de silinebilir.", "Save a backup before you remove it, because your data can be deleted with the icon.") : ""],
    git: pencere("Ana ekrana ekle", "Add to home screen", () => anaEkranDialog())} : null;
}
function uygulamaCevabi(q){
  return siteMi() ? {bas: / (ana ekran|home ?screen)\S*(?= )/.test(q) ? iki("Siteyi ana ekrana ekleyince uygulama gibi açılır; adımları pencerede.", "Add the site to your home screen and it opens like an app. The window shows the steps.") : iki("App Store ya da Google Play’de uygulaması yok; siteyi ana ekrana ekleyince uygulama gibi açılır.", "It isn't in the App Store or Google Play. Add the site to your home screen and it opens like an app."),
    satir: [ayriVeriSatiri()], git: pencere("Ana ekrana ekle", "Add to home screen", () => anaEkranDialog())} : null;
}
/** @type {[RegExp, Function][]} */
const VERI_SORULARI = [
  [/ (simge|ikon|icon|logo)\S*( \S+){0,4} (degis\S*|yeni\S*|eski\S*|guncel\S*|old|new|change\S*|update\S*)(?= )| (yeni|eski|new|old) (simge|ikon|icon|logo)\S*(?= )/, simgeCevabi],
  [/ (app store|play store|google play|mobil uygulama\S*|uygulamayi (indir|yukle|kur)\S*|(iphone|ios|android|telefon) uygulama\S*|ana ekran\S*|home ?screen)(?= )| (is there an?|install( the)?|download( the)?) app(?= )/, uygulamaCevabi],
  [/ (veri|bilgi|ders|not|program)(ler|lar)?(im|imin|lerim|larim)?( \S+){0,2} (gitti|gitmis|silindi|silinmis|kayboldu|kaybolmus|sifirlandi|yok oldu)(?= )| her sey(im)? (gitti|silindi|sifirlandi|kayboldu)(?= )| (my|all|everything)( \S+){0,3} (is|are|was|got|has) (all )?(gone|lost|deleted|disappeared)(?= )| lost my (data|courses|grades|timetable)(?= )/, veriKayipCevabi],
  [/ (veri|bilgi|kayit)\S*( \S+){0,3} (sil|silmek|sileyim|silebilir\S*|silerim|silinir|sifirla\S*|temizle\S*)(?= )| (araci|siteyi|uygulamayi|her seyi) (sifirla\S*|temizle\S*|bastan)(?= )| (delete|erase|clear|wipe|reset|remove)( \S+){0,2} (data|everything|information)(?= )| reset (the )?(app|site|tool)(?= )/, veriSilCevabi],
  [/ (yedek|yedegi\S*|yedekle\S*|yedekten|back ?ups?|restore)(?= )/, veriYedekCevabi],
  [/ (baska|yeni|diger|obur|other|another|new) (telefon|cihaz|bilgisayar|tablet|ipad|iphone|phone|device|computer|laptop)\S*(?= )| (telefon|cihaz|bilgisayar|tablet)\S*( \S+){0,3} (degistir\S*|aktar\S*|tasi\S*|esitle\S*)(?= )| (senkron\S*|sync\S*)(?= )/, veriTasiCevabi],
  [/ (hesabim|hesap (ac\S*|gerek\S*|lazim)|uye ol\S*|uyelik\S*|giris yap\S*|oturum ac\S*|sign ?(in|up)|log ?in|account|gizlilik|kvkk|privacy)(?= )| (guvenli|guvende) mi(?= )| (veri|bilgi|not)\S*( \S+){0,3} (nerede (sakla\S*|tutul\S*|dur\S*)|kim\S* gor\S*|sakla\S*|paylasil\S*)(?= )| who can see( \S+){0,2} (data|grades|courses)(?= )| where( \S+){0,2} (data|grades)( \S+)? (stored|kept|saved)(?= )/, veriGizlilikCevabi],
];
