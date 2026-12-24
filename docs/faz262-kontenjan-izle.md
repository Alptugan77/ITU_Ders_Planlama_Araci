# Faz 262 — "Kontenjanı izle" sitede de çalışıyor

## Sorun

* **Düğme sitede işe yaramıyordu.** Dersi listeye yazıyor, sonra `make watch`
  çalıştırmayı söylüyordu. Sitedeki öğrencinin terminali yok.
* **"İzlediğim bir derste yer açılınca" bildirimi hiç gelmiyordu.** Faz 171 ve
  219 listeyi `DATA.watch`tan okuyordu; durumda böyle bir alan yok (doğrusu
  `setup.watchCourses`).
* **Asıl izlenecek ders izlenemiyordu.** Düğme yalnız programdaki dersin
  penceresindeydi; dolu olduğu için programa giremeyen derste yoktu.
* **Kontenjan yenilenince program siliniyordu.** `canliKontenjanCek` durumu
  `koru` olmadan uyguluyordu: ızgara 1. öneriye dönüyordu. Ölçüm: ekranda iki
  ders bırakılıp kontenjan yenilenince sekiz ders geri geldi. Bildirimler
  açıkken bu beş dakikada bir oluyordu.

## Yapılan

* **Motor** (`canli_kontenjan.izlenenler`): itu-helper dosyasından izlenen
  derslerin bütün şubeleri. Katalogda olmayan (sonradan açılan) şube `yeni`;
  öğrencinin programına kapalı şubedeki yer sayılmıyor; ek sınav şubesi yok.
* **Sayfa** (`10i-izleme.js`): izlenen ders varsa bildirim izni olmasa da site
  açıkken 5 dakikada bir bakılıyor. Haber, bu tarayıcının son gördüğünde yer
  yokken şimdi olan şube (`itucap.yerDurum`); sayfa yenilenince tekrar gelmiyor.
  Haftalık programın üstündeki kutuda "Tamam"a kadar duruyor.
* Pencere açıkken ya da kutuya yazılırken bakılmıyor (ekran yeniden çiziliyor).
* **Bildirimler** penceresinde izlenen dersler, son durumları ve "İzlemeyi bırak".
* **Arama kutusu:** "BLG 336E'de yer açılınca haber ver", "hangi dersleri
  izliyorum", "bildirimleri nasıl açarım".
* Sitede `make …` ve `config/*.toml` anlatan notlar kalktı (yerelde duruyor).

## Sınır

Sunucu yok: site kapalıyken haber gelmez (pencerede yazıyor). Yerel uygulamada
izleme eskisi gibi `make watch` ile.
