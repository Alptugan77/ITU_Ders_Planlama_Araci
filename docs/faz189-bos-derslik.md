# Faz 189 — Boş derslik bulucu

Liste (09.12.2026), madde 1: bir bina ve saat seçince o saatte **programlı
dersi olmayan** derslikleri göstermek. Katalogda her buluşmanın binası ve
dersliği zaten var; yeni veri gerekmiyor.

## Ne yapıldı

* `src/itucap/bos_derslik.py`: `bos_derslikler(con, gun, dakika, bina, en_az)`
  bina başına boş derslikleri, ne zamana kadar boş olduklarını (`kadar`,
  `sure`) ve sıradaki dersi döndürüyor; `bina_listesi(con)` seçim kutusu için.
* Uç: `/api/bosderslik` (salt okunur; yerel uygulama ve statik site aynı
  `State._route_diger`). `ENGINE`e `bos_derslik` eklendi.
* Arayüz: program araç çubuğunda **Boş derslik** düğmesi ve Ctrl+K paletinde
  "Boş derslik bul". Pencere varsayılan olarak *şimdi*yi açıyor (hafta sonu ya
  da ders saati dışında pazartesi 10:30). Bina ve "en az" süre seçimi bu
  tarayıcıda (`itucap.bosDerslik`).
* İngilizce karşılıklar `ceviri.py`de.

## Dürüstlük sınırları

* Katalog yalnız dönemlik ders programını biliyor. Sınav, etkinlik, telafi,
  rezervasyon ve kilitli kapı bilinmiyor; pencere "boş" değil "programlı ders
  yok" diyor.
* Dersliği ilan edilmemiş buluşmalar (202710'da 3869'un 1447'si) bir dersliğe
  yazılamıyor. O saatte binada böyle bir ders sürüyorsa liste bunu söylüyor.
* Haftada ≤2 ders saati olan derslikler (çoğu laboratuvar) "kilitli olabilir"
  notu alıyor.
* Çevrimiçi ve sınav şubeleri (Faz 111) derslik tutmuyor sayılıyor.

202710 kataloğunda salı 11:00: 365 derslikten 134'ünde programlı ders yok.

## Test

`tests/test_faz189_bos_derslik.py`.
