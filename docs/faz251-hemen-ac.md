# Faz 251 — Sayfa hemen açılıyor, hesaplayıcı arkada hazırlanıyor

## Bulunan

Faz 250 donmayı bitirdi ama sayfa hâlâ Python hazır olana kadar yükleme
ekranındaydı. Oysa dönen öğrencinin görmek istediği (bugünkü dersleri,
programı, CRN'leri) bir önceki ziyarette zaten hesaplanmıştı; ilk gelenin
gördüğü boş ekran da herkes için aynı.

Hıza ek olarak iki eski sorun ölçerken çıktı:

* **Büyük dosya inmezse uygulama sonsuza kadar bekliyordu.** Pyodide,
  `.wasm` indirmesi kopunca ne hata veriyor ne bitiyor; "Yeniden dene" hiç
  çıkmıyordu.
* **Yavaş bağlantıda sayfanın kendisi motorla yarışıyordu.** `app.js`
  `<head>`te başlayıp ~18 MB'ı hemen istiyor, HTML'nin kalanı aynı hattı
  paylaşıyordu.

Yavaş bağlantı (ağ sınırlı, işlemci tam hız; birer ölçüm):

| Sayfanın görünmesi | önce (`main`) | sonra |
|---|---:|---:|
| 1,6 Mbps, 150 ms | 91,5 sn | 2,7 sn |
| 9 Mbps, 60 ms | 19,2 sn | 0,6 sn |

Sıra düzeltilmeden önce aynı sayfa 11,5 ve 1,8 sn'ydi. İlk ziyaret; boş önbellek.

Yavaş telefon (4 kat yavaş işlemci, ağ süresi yok; `tools/telefon_hizi.py`,
iki ölçümün en iyisi, `main` Faz 250'yi içermiyor):

| | önce (`main`) | sonra |
|---|---:|---:|
| İlk ziyaret, sayfa görünüyor | 16,7 sn | 1,0 sn |
| İlk ziyaret, hesaplayıcı hazır | 16,7 sn | 13,0 sn |
| Kayıtlı veriyle, sayfa görünüyor | 22,7 sn | 1,7 sn |
| Kayıtlı veriyle, hesaplayıcı hazır | 22,7 sn | 13,3 sn |
| Açılıştan bölüm kaydına | 22,4 sn | 21,8 sn |
| En uzun donma | 8,6 sn | 0,9 sn |

## Değişen

* **Son durum saklanıyor.** Motorun son tam cevabı IndexedDB'de `durum`
  kaydında (öğrencinin öteki verisiyle aynı yerde, aynı cihazda). Açılışta
  sayfa ondan çiziliyor. Saklanan her zaman SON istekten; "notlar işlendi"
  gibi tek seferlik alanlar (`ekler`) ayıklanıyor, yoksa her açılışta yeniden
  çıkardı. Veri yaşı ("8 gün önce") saklanan sayıdan değil, bugünden sayılıyor.
* **İlk ziyarete hazır durum.** `tools/ilk_durum.py`, `motor.js`teki aynı
  Python kurulumunu site kurulurken bir kez çalıştırıp `ilk-durum.json`
  yazıyor. Gerçek site testi bunu tarayıcıdaki motorun sonucuyla alan alan
  karşılaştırıyor.
* **Ne zaman kullanılmıyor.** Sayfanın sürümü (`<meta name="itucap-surum">`)
  iki özet: motor kodu ve katalog. Kod değiştiyse kayıt gösterilmiyor (alanlar
  uyuşmayabilir), eski yol. Yalnız katalog değiştiyse kayıt gösterilip motor
  hazır olunca yenileniyor; pencere açıkken ya da bir kutuya yazılırken
  bekliyor, kaydırma korunuyor.
* **Çizilemeyen kayıt atılıyor** ve motor bekleniyor; yoksa bozuk bir kayıt
  her açılışı aynı yerde durdururdu.
* **Hazır olmadan verilen istek kaybolmuyor.** Bölüm seçip kaydetmek için
  beklemek gerekmiyor; istek motor hazır olunca işleniyor.
* **Köşede küçük bir kart**: yüzde ve ne yapılabileceği. Motor açılamazsa
  aynı yerde "Yeniden dene" var ve sayfa okunabilir kalıyor.
* **Kopan indirme** bir kez daha deneniyor, yine olmazsa hata söyleniyor.
* **Önce sayfa, sonra motor** (`sayfaIndi`). Motorun indirmesi HTML'nin son
  baytından sonra başlıyor. Toplam aynı; sıra farklı.
* **Betikler yorumsuz iniyor** (`tools/js_kucult.py`): arayüz betiği
  sıkıştırılmış 354 KB'tan 259 KB'a. Adlar kısaltılmıyor. `js_denetimi.py`
  her koşuda kaynağın ve küçültülenin söz dizim ağacını karşılaştırıyor.
* **Yedek seçilince "okunuyor" yazıyor.** Sayfa artık motordan önce açıldığı
  için özet birkaç saniye gecikebiliyor; kutu boş kalıyordu.

## Sınırlar

* Hesap isteyen ilk işlem hâlâ motoru bekliyor (yavaş telefonda ~13 sn; eskiden
  her şey bekliyordu). Bölüm kaydı bu yüzden belirgin kısalmadı.
* Yayımdan sonraki ilk ziyaret, motor kodu değiştiyse, eski hızında açılır.
* Saklanan durum yedek dosyasına girmiyor (yedekten yeniden hesaplanıyor) ve
  yedek yüklenince siliniyor.
