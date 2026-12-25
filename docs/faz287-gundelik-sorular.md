# Faz 287 — Soru kutusu gündelik soruları cevaplıyor

Kullanıcı 25.12.2026: *"can you continue improving"*.

## Ölçüm

İki liste: 166 gündelik soru ve kod yazılmadan önce ayrılan 125 yeni soru
(Türkçe ve İngilizce), programı kaydedilmemiş öğrenciyle, 25 Aralık akşamı.

| | Önce | Sonra |
|---|---|---|
| 166 soruda cevapsız | 45 | 4 |
| 125 soruda cevapsız | 82 | 3 |
| Yalnız "önce programınızı kaydedin" | ~20 | 4 (gerçekten program isteyenler) |

Kalan cevapsızlar araçta olmayan şeyler (spor salonu, askerlik tecil) ya da
yalnız sitede cevaplanan yedek soruları.

Yanlış cevaplar da vardı: "1 ocak tatil mi" bahar tatilini, "notlarım ne
zaman girilecek" transkript yüklemeyi, "kayıt dondurma" kayıt gününü,
"sınav kağıdımı görebilir miyim" program kaydetmeyi söylüyordu.

## Yapılan

* Yeni parça `10m-gundelik-sorular.js`. `GUNDELIK_SORULAR` ve
  `DERS_GUNDELIK` öteki tablolardan önce bakılıyor.
* `kayitsizCevap`: program yokken de söylenebilen söyleniyor (final dönemi,
  devam kuralı, o günün takvimdeki yeri, haftanın tarihleri); altında
  "Derslerimi gir".
* Akademik takvimden iki satır daha: **harf notlarının son giriş günü**
  (20 Ocak 17:00, 28 Mayıs 12:00) ve **mezuniyet töreni** (3 Temmuz).
  Kaynak: takvim.sis.itu.edu.tr, 25.12.2026. Not günü Yaklaşanlar'da da
  çıkıyor (dersini girmiş olana).
* `konuDersi`: hiçbir tablo tanımadıysa "yapay zeka dersi var mı" konu
  aramasını o sözle açıyor.
* "itb / tm / mt seçmeli" havuzun kısaltması sayılıyor; bu yarıyılın havuzu
  doluysa sonraki yarıyılların havuzuna bakılıyor.
* `engelYazi`: "önşart eksik: eksik: …" yinelemesi kalktı.
* Adından tahmin edilen ders cevap vermediyse soru dersle ilgili sayılmıyor
  ("object to a grade" ↔ Object Oriented Programming).

## Kaynaklar

Yönetmelik cümleleri okunan maddelerden: 7, 9, 11, 14, 17, 20, 23, 24, 28,
32. Ücret ve belge bilgisi Öğrenci İşleri'nin, saatler İTÜ Kütüphanesi'nin
sayfasından (25.12.2026); cevapta tarihi, düğmede sayfanın kendisi var.
Bu iki bilgi yılda bir gözden geçirilmeli.

## Bilerek yapılmayan

* Katkı payı tutarı yazılmıyor (her yıl ve fakülteye göre değişiyor); sayfa
  bağlantısı var.
* "Bütünleme" için tarih uydurulmuyor: yönetmelikte yok, mazeret sınavı
  anlatılıyor.
