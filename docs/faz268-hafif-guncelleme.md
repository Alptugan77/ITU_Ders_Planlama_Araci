# Faz 268 — Güncellemeden sonra yalnız değişen dosya iniyor

GitHub Pages'in ETag'i dosyanın içeriğine değil **yayın anına** bağlı. Çevrimdışı
katman (Faz 60) her dosyayı ağdan doğruluyordu; yayından sonra hiçbiri
tutmuyor, tek satırlık bir düzeltme bütün siteyi yeniden indiriyordu. Gerçek
site, Pages gibi davranan bir sunucuda ölçüldü (telefon ekranı):

| | önce | şimdi |
|---|---|---|
| yalnız arayüzün değiştiği yayın | 12,5 MB | 0,50 MB |
| motorda bir dosyanın değiştiği yayın | 12,5 MB | 0,51 MB |
| yayın yokken açılış | 53 doğrulama isteği | 4 |
| ilk ziyaret | 12,5 MB | 12,0 MB (sayfa iki kez iniyordu) |
| yayın sonrası, 1,2–1,6 Mbps | "çevrimdışı açıldı", eski katalog + yeni motor | kayıtlı sürüm bütün hâliyle, sonra "Yenile" |

Son satır ayrı bir hataydı: dosyanın **tamamı** inmeden sayfaya bayt
verilmiyordu. 4 MB'lık katalog yavaş hatta 8 saniyeyi aşınca çevrimiçi
öğrenciye "Cihazdaki kopyadan açıldı" deniyordu.

## Sürümlü adres (`site_kur.surumle`)

`index.html` → `app.js?v=…` → içine gömülü manifest → `motor.js?v=…`,
`katalog.sqlite3.gz?v=…`, `itucap/*.py?v=…`, `config/*?v=…`. `v` içeriğin
SHA-256 özeti (16 hane). Ağdan taze istenen tek dosya sayfa; öbürleri adres
değişmedikçe cihazdan geliyor. Bir sayfa her zaman kendi yayınının motoruyla ve
kataloğuyla açılıyor.

## `web/sw.js`

* Sürümlü dosyalar ve yazı tipleri `itucap-dosya` önbelleğinde; yayından yayına
  kalıyor. Saklamadan önce özet hesaplanıyor: yayın sürerken gelen eski gövde
  yeni adla saklanmıyor.
* Sayfanın tamamı 2 saniyede inmezse kayıtlı sürüm açılıyor. Yeni sayfanın
  kopyasını yalnız kurulum yazıyor; iki yayın karışmıyor.
* Kurulum yarım kalırsa düşüyor: önceki sürüm çevrimdışı da çalışmaya devam
  ediyor, inen dosyalar sonraki sefere kalıyor. Eskiden yarım sürüm tamını
  siliyordu.
* Eski dosyalar, yeni sayfa motoru kurduktan sonra siliniyor.

## Sayfa (`web/app.js`)

* Çevrimdışı notu artık katalogdan değil `manifest.json`dan: ağa sorulabildiyse
  not yok, yayın aynıysa katalog da güncel demektir.
* Yeni yayın varsa dosyaları inince "Yenile" çubuğu çıkıyor. Ana ekrandaki
  uygulama günlerce açık kalıyor; öne gelince de (saatte en çok bir) bakılıyor.

## Sınır

Bu yayına geçişte eski çevrimdışı katman bir kez daha her şeyi indiriyor
(ölçüldü: 5,1 MB). Sonraki yayından itibaren hafif.

## Pencere baştan açılıyor

CI'da `test_faz263_telefon_pencereleri` düştü: telefonda "Yenilikler" 475 px
kaymış açılıyordu. Tarayıcı `showModal()` ile ilk düğmeye odaklanıp ona
kaydırıyor; üstteki girişlerin "Aç" düğmesi olmayınca ilk düğme aşağıda
kalıyor ve en yeni haberler görünmüyordu. `openDialog` artık kaymış açılan
pencerede odağı başlığa alıyor ve başa dönüyor. Kaymayan pencerelerde odak
değişmedi.
