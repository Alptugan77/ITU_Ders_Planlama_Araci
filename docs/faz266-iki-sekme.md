# Faz 266 — Site iki sekmede açıkken

Her sekmenin motoru (Pyodide) ve kullanıcı dosyaları kendi belleğinde; her
değişiklikte dosyaların **tamamı** IndexedDB'ye yazılıyor. Ölçüldü, gerçek
sitede: A sekmesinde transkript ve devam girildi, daha önce açılmış B
sekmesinde bir ders izlemeye alındı. Yeniden açınca:

| | önce | şimdi |
|---|---|---|
| transkript | 0 ders | 3 ders |
| devam kaydı | yalnız B'ninki | ikisi de |
| B'nin ekranı | eski | A'nın değişikliği |

Bilgisayarda günlerce açık kalan sekme olağan bir durum; kayıp sessizdi.

## Motor tarafı (`web/app.js`)

* Depoda bir nesil damgası: `{n, d}`. `n` her yazmada, `d` yalnız durumu
  değiştiren yazmada değişiyor. Yazmadan önce bakılıyor; başka sekme yazmışsa
  motor onun dosyalarını alıyor (`motor.yukle` → `State.kullanici_ac`), sonra
  değişiklik onların üstüne yapılıyor.
* Okuma, hesap ve kayıt bütün sekmelerde tek kilitle sırayla (Web Locks). 10
  saniyede alınamazsa kilitsiz: telefonun durdurduğu sekme herkesi bekletmesin.
* Görünen sekme haber gelince (BroadcastChannel), arkadaki sekme öne gelince
  öbürünün kaydettiği son durumu çiziyor. Aynı sürümse yeniden hesap yok.
* Izgara kaydedilen programı gösteriyorsa yeni kaydedilene geçiyor.
  Kaydedilmemiş değişiklik varsa ızgaraya dokunulmuyor.
* Açılırken okunan dosyalar motor hazır olunca geri yazılıyordu: arada öbür
  sekmede yazılan siliniyordu. Artık damga aynıysa yazılıyor.

## Tarayıcı kayıtları (devam, puan, çalışma, notlar)

Dokuz kayıt bir kez okunup bellekte tutuluyor ve tamamı geri yazılıyor. Öbür
sekme yazınca (`storage` olayı ya da öne gelince karşılaştırma) bellekteki
kopya atılıyor. Yazarken ya da pencere açıkken ekran bekliyor. Yeni bir kayıt
aynı kalıpla eklenirse `test_BELLEKTEKI_her_kopya_atiliyor` düşer.

## Sınır

Web Locks olmayan tarayıcıda (2022 öncesi Safari) iki sekmede **aynı anda**
yapılan yazmalar hâlâ çakışabilir; arka arkaya yapılanlar değil.
