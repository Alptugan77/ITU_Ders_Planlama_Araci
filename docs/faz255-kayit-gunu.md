# Faz 255 — Kayıt günü Bugün'de

Kullanıcı 24.12.2026: *"continue developing"*. Uygulama takvimin önemli
günlerine götürülüp öğrenci gibi kullanıldı (yöntem: Faz 253). Üçüncü boşluk
**23–29 Ocak 2027**: kayıt haftası.

## Bulunan boşluk

26 Ocak 13:50, 3. sınıf (kayıt 14:00–17:00), bahar programı kaydedilmiş:

| | Önce | Sonra |
|---|---|---|
| Açılış | haftalık program; üstünde iki telefon ekranı boyu not formu | Bugün: "10 dk sonra · Ders kaydınız 14:00–17:00" |
| Bugün'ün ilk satırı | "Bugün dersiniz yok" | 3 ders, 9 kredi, 1 şube dolu |
| Yapılacak | "gelecek dönemin derslerini belirleyin" (belirlenmişken) | girilmemiş notlar, yarıyıl geçişi |
| CRN'ler | üç dokunuş ötede bir pencerede | ilk ekranda: kopyala, girildi işareti, dolu olanın yedekleri |
| "ders kaydı nasıl yapılır", "boş kontenjan var mı", "kontenjan dolarsa ne yapayım" | cevapsız ya da yalnız tarih | cevap |
| "BLG 311E yerine ne alabilirim" | "zaten programınızda" | programa sığan şubeler ve aynı havuzdan dersler |
| 1 Şubat'ta "dersler ne zaman başlıyor" | "takvimde yok" | "1 Şubat Pazartesi başladı" |

## Yapılan

* `10f-kayit-gunu.js`. **`kayitPenceresi`**: sınıfın kendi saati, o geçince
  "herkese yeniden açık" günler. Yalnız dersler başlamadan ve en çok üç gün
  kala. Başka sınıfların günü gösterilmiyor; sınıf bilinmiyorsa saat yazılmıyor.
* **Kutu ve CRN listesi.** Sıra, dolu şube ve yedekler kayıt günü listesindeki
  hesapla aynı (`keplerYedekZinciri`); girildi işareti ortak
  (`itucap.kayitKontrol`). Hepsi işaretlenince Bugün ilk ders gününe dönüyor.
* **Sitede** "Kontenjanı yenile" kutunun içinde; veri paneli
  yalnız kayıtlı program yoksa kendiliğinden açılıyor (Faz 234'te kayıt
  haftasında herkese açılıyordu). Paneldeki düğme telefonda beş satıra
  bölünüyordu; düzeldi.
* **Açılış.** Kayıtlı programı olan öğrenci her gün Bugün'le açıyor. Kayıtlı
  programı olmayan yine haftalık programla.
* **Yeni dönem kartı** yalnız haftalık programda. İlk işi "Transkripti yükle";
  tek tek not girme katlı. Aynı iki iş Bugün'de birer satır (`donemIsleri`).
* Yalnız "dolu" uyarısı varsa kayıt denetimi şeridi Bugün'de gizli: aynı şeyi
  CRN listesi söylüyor.

* **Ekle-bırak (1–12 Şubat).** Son iki gün Bugün'de "Ekle-bırak yarın/bugün
  bitiyor"; Yaklaşanlar süren pencerenin başını değil son gününü yazıyor.
  "GEO 341E bırakabilir miyim" cevabı hangi pencerede olduğunuzu da söylüyor;
  "ders ekleyebilir miyim" ve "kaç hafta kaldı" artık cevaplı.

* **"Kontenjan dolu" uyarısı** dersler başlayınca (ya da ders girildi diye
  işaretlenince) kalkıyor: dolu şubedekilerden biri sizsiniz. Öncesinde bütün
  dönem "Kayıttan önce gözden geçiriniz" diyordu.

## Sınırlar

* 2026-2027 Güz ekle-bırak ve çekilme tarihleri takvim dosyasında yok; o
  dönem için bir şey söylenmiyor.
* Araç kayıt yapmıyor ve kaydın yapıldığını bilemez; işareti öğrenci koyuyor.
* Harç ve danışman onayı için veri yok; bu sorular cevapsız kalıyor.

Test: `tests/test_faz255_kayit_gunu.py`. Ekran:
`/mnt/project-files/redesign/f255-kayit-gunu.png`.
