# Faz 269 — Dört görünümde okunabilirlik

Dört görünüm (Arı, Hat, Defter, Klasik), açık ve koyu, telefon ve bilgisayar:
16 sayfa ve 28 pencere axe-core ile ve ayrıca **altındaki gerçek piksele** göre
ölçüldü. Palet testleri jetonları ikişer ikişer ölçüyor; hangi yazının hangi
zemine düştüğünü bilmiyor.

| | önce | şimdi |
|---|---|---|
| Bugün, "Programınızı kaydedin" yazısı: Arı koyu | 1,3:1 | 8,9:1 |
| aynı yazı: Hat açık | 1,35:1 | 12,9:1 |
| kutulardaki ipucu yazısı (koyu tema) | 2,2–3,3:1 | 5,9–8,1:1 |
| "⋯" üstündeki "yenilik var" noktası: Hat, Defter açık | 1,2:1 ve 1,6:1 | 8,3:1 ve 5,1:1 |

* Boş kart kuralın dışında bırakılmıştı (`.bgsimdi:not(.bos)`); programını
  henüz kaydetmemiş herkes o kartı görüyor.
* İpucu yazısı tarayıcının kendi grisiydi; hiçbir tema onu değiştirmiyordu.
* Nokta, telefon kuralının seçicisi daha güçlü olduğu için temanın rengini
  almıyordu; renk artık `--ust-nokta` ile geçiyor.
* Ekran okuyucu: takvim ızgarası satırsız `role="grid"` idi, `group` oldu. Kayıt
  günü penceresindeki kayan yedek listesine klavyeyle girilebiliyor.
