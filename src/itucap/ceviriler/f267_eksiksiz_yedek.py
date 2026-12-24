"""Faz 267 — yedek ve şifreli aktarım her şeyi taşıyor; cihazdaki veriyi silme."""
TAM = {
    "Verileriniz bu tarayıcıda, parolanızla şifrelenir (AES-256-GCM); hiçbir sunucuya gönderilmez.":
        "Your data is encrypted in this browser with your password (AES-256-GCM). Nothing is sent to a server.",
    "Bu cihazdan gönder": "Send from this device",
    "Bu cihaza al": "Receive on this device",
    "Transkript, programlar, tercihler, kilitler, denklikler, devam, takvim ve notlar: girdiğiniz her şey pakete girer.":
        "Transcript, programmes, preferences, locks, equivalences, attendance, calendar, notes: everything you entered goes in the package.",
    "Bu cihazda henüz taşınacak veri yok.": "There is no data to move on this device yet.",
    "Paket bağlantıyla geldi. Gönderen cihazda belirlediğiniz parolayı girin.":
        "The package came with the link. Enter the password you set on the sending device.",
    "Bu cihazda ilk açılışsa hesaplayıcı hazırlanırken yarım dakika sürebilir.":
        "If this is the first time on this device, the calculator needs up to half a minute to get ready.",
    "Öbür cihazın kamerasıyla okutun, açılan sayfada aynı parolayı girin. iPhone’da ana ekrandaki uygulamaya almak için bağlantıyı kopyalayıp uygulamada bu pencereye yapıştırın.":
        "Scan it with the other device's camera, then enter the same password on the page that opens. To get it into the Home Screen app on an iPhone, copy the link, then paste it into this window in the app.",
    "Verileriniz tek bir QR koda sığmıyor. Bağlantıyı kopyalayıp öbür cihaza gönderin ya da tam yedek dosyasını kullanın.":
        "Your data doesn't fit in one QR code. Copy the link to the other device, or use the full backup file.",
    "Aktarım tamamlandı": "Transfer complete",
    "Bu tarayıcı paketi açamıyor; tarayıcınızı güncelleyin": "This browser can't open the package. Please update your browser",
    "Parola hatalı veya paket bozulmuş": "Wrong password, or the package is damaged",
    "Paket bozuk veya eksik": "The package is damaged or incomplete",
    "Geçersiz aktarım paketi biçimi": "This isn't a valid transfer package",
    "Beklenen aktarım nesnesi değil": "This isn't a transfer package from this tool",
    "Parola en az 4 karakter olmalıdır": "The password needs at least 4 characters",
    "Bu cihazdaki verileri sil…": "Delete the data on this device…",
    "Bölümünüz, dersleriniz, notlarınız, programlarınız, takvimleriniz ve çalışma dosyalarınız bu tarayıcıdan silinecek.":
        "Your programme, courses, grades, timetables, calendars and study files will be deleted from this browser.",
    "Geri alınamaz; ortak bir bilgisayardaysanız işiniz bitince silin.":
        "This can't be undone. On a shared computer, delete them when you finish.",
    "Hepsini sil": "Delete everything",
    "bölüm yok": "no programme",
    "Bu yedek, mevcut verilerin yerine geçecektir.": "This backup will replace the current data.",
    "Yedeği yükle": "Restore the backup",
    "Önce mevcut verileri indir": "Download the current data first",
    "Başka cihaza taşırken hiçbir şey kaybolmuyor": "Nothing is lost when you move to another device",
    "Şifreli QR ve bağlantı artık kilitleri, tercihleri, meşgul saatleri, alternatif programları, denklikleri de taşıyor; QR kod çok dersi olanlarda da çıkıyor. Ayar’a “Bu cihazdaki verileri sil…” eklendi.":
        "The encrypted QR code and link now carry locks, preferences, busy times, alternative timetables and equivalences too, and the QR code also works for students with many courses. Settings has a new “Delete the data on this device…” button.",
}
KALIPLAR = [
    (r"^(\d+) çalışma dosyası \(görsel/PDF\) bağlantıya sığmaz; onlar, “Çalışma dosyalarını dahil et” seçilerek alınan tam yedekle taşınır\.$",
     "$1 study file(s) (images/PDFs) don't fit in the link. Move them with a full backup that includes study files."),
    (r"^Bu cihazdaki kayıtlar silinir, yerine bunlar gelir \(şu an: (.+), (\d+) ders\)\.$",
     "The data on this device is deleted, and this replaces it (now: $1, $2 courses)."),
    (r"^Yedeğin tarihi: (.+)\. Bu cihazda şu an: (.+), (\d+) ders\.$",
     "Backup date: $1. On this device now: $2, $3 courses."),
    (r"^(\d+) çalışma dosyası$", "$1 study file(s)"),
    (r"^(\d+) kayıtlı program$", "$1 saved timetable(s)"),
    (r"^(\d+) alternatif program$", "$1 alternative timetable(s)"),
    (r"^(\d+) devam kaydı$", "$1 attendance record(s)"),
    (r"^(\d+) takvim öğesi$", "$1 calendar item(s)"),
    (r"^(\d+) puan tablosu$", "$1 grade sheet(s)"),
    (r"^(\d+) kilit$", "$1 lock(s)"),
    (r"^(\d+) meşgul saat$", "$1 busy time(s)"),
    (r"^(\d+) izlenen ders$", "$1 watched course(s)"),
    (r"^(\d+) denklik beyanı$", "$1 equivalence(s)"),
    (r"^(\d+) yol haritası sabiti$", "$1 pinned course(s)"),
    (r"^aktarım paketi okunamadı: (.+)$", "couldn't read the transfer package: $1"),
]
