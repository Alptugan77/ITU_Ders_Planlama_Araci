# Faz 319: Seçmeli ve denkliği açık ders öbür yarıyıla da konabiliyor

Kaynak: 128 lisans programında planını harfiyen izleyen örnek öğrenci (Faz 318'deki ölçüm, geçen Bahar'ın şubeleriyle birlikte). 1–7. yarıyıl arasında 130 durumda harita mezuniyeti planın son yarıyılından sonraya yazıyordu.

İki neden haritanın kendisindeydi:

- "7. yarıyıl seçmelisi" yalnız Güz'e konuyordu. Oysa aynı havuzun dersleri Bahar'da da açılıyor; öğrenci 8. yarıyılda alıp mezun olabilir.
- ATA 101 yalnız Güz dersi sayılıyordu. Oysa öneri onun yerine, iki yarıyılda da açılan ATA 121'i veriyor (resmî denklik, dilekçesiz).

## Kural

- **Havuz:** öbür yarıyılda öğrencinin programına açık, alınmamış ve birbirinden farklı en az iki ders varsa (aynı seçenekleri paylaşan boş yuva daha çoksa en az o kadar) yuva o yarıyıla da konabiliyor. Bir dersin iki dili tek ders.
- **Zorunlu ders:** planın yarıyılı dışında, onu tek başına sayan resmî denkliğin şubesi programa açıksa.
- Kaynak `lesson` (bu dönem) ve `ref_lesson` (öbür mevsimin en son arşivi). Öbür mevsimin arşivi yoksa kural çalışmıyor, harita eskisi gibi.
- Yarıyılın kendi dersleri önce yerleşiyor; öbür yarıyıldan gelen yalnız kalan yere (`Birim.obur_yarida`). İlk denemede bu yoktu: Bahar'a gelen seçmeli, yalnız Bahar'da açılan dersi bir yıl öteye itiyor, 10 haritanın mezuniyeti gecikiyordu.

Haritada seçmelinin yanında "bu havuzdan Bahar'da da ders açılıyor", kodu kapalı dersin yanında "ATA 121 koduyla açılıyor" yazıyor. Kaç dersin yer değiştirdiği varsayımlar arasında.

## Sonuç

130 geç durumun 16'sı bir dönem erkene geldi (6'sı artık zamanında), geciken yok. Kalanların çoğunda 7. yarıyılın zorunlu dersi bu Güz açılmamış: plan yeni, o yarıyıla gelen öğrencisi henüz yok. Harita onu haklı olarak gelecek Güz'e yazıyor.

Test: `tests/test_faz319_iki_mevsim.py`.
