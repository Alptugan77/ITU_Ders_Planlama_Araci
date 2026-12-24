# Faz 264 — Yayından sonraki ilk açılış

Kullanıcı 24.12.2026, iPhone ekran görüntüsüyle: *"it looks like this when
opening can you look into that too"*. Kayıtlı programı olan telefonda, yeni
sürümden sonra 12. saniyede hâlâ yükleme ekranı (14,6 / 19,8 MB); ekranın üstü
kesik, kutular seçili temaya benzemiyor.

## Neden

* **Kayıt atılıyordu.** Faz 251 son durumu saklayıp sayfayı hemen açıyor, ama
  motorun kodu değişince o kaydı "biçimi farklı olabilir" diye kullanmıyordu.
  Yani her yayından sonraki ilk açılış eski yoldan, ~20 MB'ı bekleyerek.
* **Ekranın üstü kaydırılamıyordu.** İçerik ekrandan uzunsa `align-items:center`
  üstü negatif bölgeye itiyor (390 × 844'te 93 px): uygulamanın adı ve durum
  satırı görünmüyordu.
* **Kutular temadan önceki biçimdeydi** (köşesiz, solda renkli çizgi).

## Değişen

* Kod değişse de kayıtlı durum hemen gösteriliyor; motor hazır olunca yenisi
  hesaplanıp ekranda değiştiriliyor (`koru`: ekrandaki program aynı kalıyor).
* Yükleme ekranı üstten başlıyor, sığıyorsa ortada. "Bugün" kartı temanın
  `levha`sında (Arı'da petekli bal rengi), CRN kutusu `hucre`de. Kopyala
  düğmesi 44 px.

## Eski kaydı yeni arayüz çizebiliyor mu

Ölçüldü (`tools/vitrin.py` öğrencisi, dört görünüm): durumdan bir alan
eksiltilip çizildi.

| | alan | sorunsuz | hemen hata veriyor | yazıda "undefined" |
|---|---:|---:|---:|---:|
| üst alan | 65 | 63 | 2 | 0 |
| iç içe alan | 991 | 948 | 33 | 10 |

Hemen hata veren kayıt atılıp motor bekleniyor (Faz 251'in yolu). Kalan onu
hep var olan temel alanlar (saat, kredi, ad). Sonradan patlayan yok. Test üst
alanları her koşuda deniyor. Biçim bağdaşmayacak kadar değişirse kayıttaki `v`
artırılmalı.

Test: `tests/test_faz264_guncelleme_sonrasi.py`.
