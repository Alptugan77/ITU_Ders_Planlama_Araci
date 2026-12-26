# Faz 295: Önşart haritası dönem dönem

## İstek

Kullanıcı 26.12.2026, Faz 294'ün resimlerini gördükten sonra: *"can you add a option to list
them term by term too"*.

## Çözüm

Kademeler sayfasında **Kademeler | Dönemler** düğmesi. Açılış yine kademe; seçim saklanıyor
(`kademeDizi`, yedekte de var). Seçili ders, senaryo kipi ve arama iki dizide de aynı.

- **Anadal**: satırlar resmî plandaki yarıyıllar (`plan_slot.term_no`) ve planın tamamı
  içinde. Önşart bağı olmayan dersler ve seçmeli yuvalar da kendi yarıyılında; dolmuş
  seçmelide dersin kodu yazıyor. Öğrencinin yarıyılı "bu dönem" diye işaretli.
- **ÇAP ve yandal**: bu planlarda yarıyıl yok (OBS düz liste veriyor), uydurulmuyor. Ders,
  yol haritasında hangi döneme konduysa orada; geçilenler başta "Alınanlar" satırında. Yol
  haritası kurulamadıysa önşartlarına göre alınabileceği en erken dönemde. Hangisinin
  kullanıldığı haritanın altında yazıyor.
- **Hatlar** duruyor, yalnız önceki dönemden sonrakine çiziliyor. "Veya"lı önşartta iki ders
  aynı dönemde durabiliyor; aralarına hat çizmek "biri olmadan öbürü olmaz" derdi.
- Ayrıntı panelinde dersin yarıyılı da yazıyor.

`donemSatirlari` ve `donemBaglari` (`10p-onsart-haritasi.js`) saf işlev; yerleşim ve çizim Faz
294'ün aynısı, `haritaYerlesimi(…, hepsi)` bütün dersleri tek banda diziyor.

## Ölçüm

Yayındaki katalogdaki 132 lisans planı, 2.825 hat; planların hiçbirinde bir dersin önşartı
daha sonraki yarıyılda değil, altı bağ aynı yarıyıl içinde.

| | 4–6 sütun (bilgisayar) | 3 sütun, 390px | 3 sütun, 360px |
|---|---|---|---|
| Kart kesen hat | 0 | 0 | 0 |
| Birbirine 2px'ten yakın giden hat parçası | en çok 1 | 45 | 125 |

Dönem dizisi kademeden sık: uzun hatlar birkaç yarıyıl boyunca kartların arasından iniyor.
Bir derse basınca yalnız zinciri kalıyor.

Yan düzeltme: İngilizcede kartın "önce MAT 103E" yazısı "before MAT 103E" diye ters
okunuyordu, artık "needs MAT 103E".

Testler: `tests/test_faz295_donem_dizisi.py`.
