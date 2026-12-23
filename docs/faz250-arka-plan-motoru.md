# Faz 250 — Motor arka planda: hesap sürerken sayfa donmuyor

## Bulunan

Site Python'u tarayıcıda çalıştırıyor (Pyodide). Bugüne kadar bu, sayfanın
**ana iş parçacığında** oluyordu: Python çalışırken kaydırma yok, düğme
basılmıyor, yükleme çubuğu bile duruyordu. 390 px, 4 kat yavaş işlemci
(ortalama bir telefon):

| | önce | sonra |
|---|---:|---:|
| Sayfanın yanıt vermediği en uzun süre | 7,4 sn | 0,6 sn |
| İlk açılış | 14,5 sn | 14,7 sn |
| Bölüm kaydı | 4,9 sn | 4,7 sn |
| Kayıtlı veriyle açılış | 19,4 sn | 18,6 sn |

Toplam süre bu fazda bilerek aynı; kısaltmak Faz 251'in işi. Buradaki kazanç
"sayfa yanıt vermiyor"un bitmesi.

## Değişen

* **`web/motor.js` (yeni).** Pyodide, motor dosyaları, katalog ve
  `State.dispatch` artık bir modül **Web Worker**'ında. Sayfa (`app.js`)
  yalnız mesaj gönderip sonucu alıyor; arayüzün `api()` sözleşmesi aynı.
* **Kullanıcı verisi hâlâ yalnız sayfada saklanıyor.** Worker IndexedDB'ye
  dokunmuyor: dosyaları açılışta mesajla alıyor, her yazmadan sonra mesajla
  geri veriyor. Kayıtlar sırayla yazılıyor; üst üste binen iki istekte eski
  transkript yenisinin üstüne düşemiyor.
* **Worker açılamazsa** (eski tarayıcı, engelleyen eklenti) aynı `motor.js`
  sayfanın içinde kuruluyor: Faz 249'daki davranış, yani çalışıyor ama donuyor.
* **Üstte ince bir şerit.** Ekran donmayınca "bastım mı?" belirsiz kalırdı:
  çeyrek saniyeyi aşan her istekte kayan şerit çıkıyor (`apiMesgul`).
  Azaltılmış harekette duruyor, yalnız dolu çizgi.
* **Tarayıcıda SQLite kilidi bir kez alınıyor** (`db._tarayici_hizi`). Bir
  durum hesabı ~7.500 sorgu ve her biri dosyayı kilitleyip açıyordu; Worker'da
  bu geçişler daha pahalı olduğu için aynı hesap %30 yavaşlıyordu. EXCLUSIVE
  kilit ve 40 MB sayfa önbelleğiyle Worker eski hızın önünde. Her `commit`
  yine ana dosyaya yazıyor (test, bağlantı açıkken dosyayı kopyalayıp bakıyor).
* **IndexedDB okuma hatası artık "kayıt yok" sayılmıyor.** Eskiden okunamayan
  kayıt boş kabul ediliyor, ardından ilk kurulumun boş dosyaları üstüne
  yazılabiliyordu. Şimdi hata ekranı ve "Yeniden dene" çıkıyor.

## Ölçüm aracı düzeltildi (`tools/telefon_hizi.py`)

* CDP'nin işlemci yavaşlatması Worker'a **ulaşmıyor**; motoru taşımak ölçümde
  4 kat hızlanma gibi görünürdü. Artık çizim süreci bütünüyle, SIGSTOP/SIGCONT
  ile zamanın dörtte birinde çalıştırılıyor; `main` ile PR aynı şartta.
* Kayıtlı veriyle açılış **yeni sekmede** ölçülüyor. Aynı sekme yenilenince
  tarayıcı derlenmiş Python'u süreçte tutuyordu ve sayı gerçekten iyiydi.
* Yeni satır: **en uzun donma** (bütçeye dahil).

## Uçtan uca test yeniden çalışıyor

`test_GERCEK_SITE_bastan_sona` gerçek Pyodide ile bölüm seçimi, kayıt,
yeniden açılış, paylaşılan bağlantı ve yedekten dönmeyi deniyor; ama yalnız
`node_modules/pyodide` varsa koşuyor ve GitHub'da hep atlanıyordu. Faz 247'de
düğme adı değişince bozulmuş, görünmemişti. Düzeltildi ve `telefon-hizi`
akışında (Pyodide orada zaten var) her PR'da koşuyor.

## Neden modül Worker'ı

Pyodide 314 klasik Worker'da (`importScripts`) çalışmıyor; kendi kodu "Classic
web workers are not supported" diyerek duruyor. O yüzden `pyodide.js` değil
`pyodide.mjs` yükleniyor ve çevrimdışı katmandaki kopya da o.
