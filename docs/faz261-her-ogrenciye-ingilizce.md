# Faz 261 — İngilizce arayüz her öğrenci için, ders adları düzgün

## Sorun

İngilizce kapsam testi (Faz 162) **tek öğrenciyle** ölçülüyordu: vitrindeki
5. yarıyıl, ÇAP'lı, notları girilmiş öğrenci. Gerçek katalogla sekiz farklı
öğrenci (END 1, MIM 3 transkriptsiz; INS 8, MAK 4 kaldığı derslerle; ISL 6,
BLG 7, KIM 2; EHB 5 yandallı) İngilizce ekranda gezildi: **~330 metin**
Türkçe kalıyordu. En görünürleri: aday listesinin başlığı ("Aday dersler"),
"programda / programa ekle", zorluk ipucu (AKTS'si 4,5 olan her derste), GNO
ve kredi gerekçeleri, yol haritasının varsayımları, boş saat penceresi.

Ayrıca katalogdaki 11 009 ders adının **715'inde** bağlaç önceki sözcüğe
yapışık: "Lineer Cebirve Uygulamaları", "Bilg. Müh. Girişve Etik",
"Structural Analysis& Design I". Kaynak (itu-helper) böyle yayınlıyor.

## Yapılan

* `ceviriler/f261_her_ogrenci.py`: ~250 tam metin, ~160 kalıp. `<b>` ile
  bölünen cümlelerin parçaları art arda okununca cümle olacak biçimde.
* `ceviri_olcumu.py` ve `vitrin.py`: `ogrenci="yeni"` (1. yarıyıl, transkript
  yok) ve `"dusuk"` (8. yarıyıl, DC ve FF'ler). Katlanmış kutular da açılıp
  ölçülüyor. Test iki öğrenciyi de geziyor.
* Ölçüm artık Türkçe harf taşımayan metni de görüyor ("8 aday", "Havuz:",
  "Kural"): sözlüğün yalnız Türkçe tarafında geçen sözcükler aranıyor.
* Zorluk rozeti "unlikely 8.4" yazıyordu: "zor", yatay geçiş penceresindeki
  "zor" (düşük ihtimal) çevirisini alıyordu. Orası artık "zayıf"; rozet "hard".
* `normalize.ders_adi_duzelt`: "ve" yalnız sözcüğün kendisi "ve" ile
  bitmiyorsa ayrılıyor (Microwave, Creative, Rölöve bölünmüyor). İngilizce
  adda "ve" yerine "and" ("Fashion Art and Design"). Katalog yüklenirken,
  site kurulurken ve yerel sunucu açılırken uygulanıyor.

## Yol üstünde düzelenler

* "önşart eksik: MIM 304, MIM 304E, MIM 306, MIM 306E +24": dersin Türkçe ve
  İngilizce kodu artık tek yazılıyor.
* Not yokken gerekçe "GNO 0.00 → en fazla 22 kredi" diyordu, altında da "bu
  hesaplanmış bir değer değildir" notu vardı. Gerekçe artık "GNO
  bilinmediğinden en fazla 22 kredi"; not kalktı.
* Boş saat penceresi "çıkarılır: HUK 215, HUK 215 (aynı havuz)" yazabiliyordu.
* "16:29'de bitiyor", "Güz'de da açıldı": ekler.
* 40 harfte kesilen ders adı artık "…" ile bitiyor.
* Ekrandaki geliştirici notları ("bkz. Faz 23", "kurallar.toml → …
  kullan = false") kalktı.

## Bilinen sınır

Kaynağın kısalttığı adlar ("Intr.toComp.Aid.Model.of Strc.") olduğu gibi:
açılımı tahmin edilmiyor. Hata bildirimi metnindeki teşhis satırları Türkçe
(geliştiriciye gidiyor).
