# Faz 181 — "dönem bitti" akışı

Güz finalleri 17 Ocak 2027'de bitiyor, bahar programı 4 Ocak'ta ilan ediliyor.
Her öğrencinin verisi dönemde bir kez eskiyor. Parçaların hepsi vardı:

* Faz 140 yeni dönem kartı (geçen dönemin sonucu girilmeyen dersleri, dönem önerisi),
* Faz 161 PDF transkript,
* Faz 164 "Notlar işlendi" (ne değişti, GNO, kredi sınırı, gözetim, bitiş),
* dönem ilerletme ve yol haritası.

Ama kart **sırayı** söylemiyordu; notlar açıklanmadan önce de "sonucu
girilmemiştir" deyip duruyordu.

## Ne değişti

* Kartın başında **üç adım**: 1) geçen dönemin notları, 2) bulunulan dönem,
  3) yeni dönemin programı. Biten adım ✓, sıradaki adım `aria-current="step"`.
* Notlar beklenirken (bugün ≤ önceki dönemin final bitişi, `AKADEMIK_TAKVIM`)
  kart bunu yazıyor: "Finallerin son günü 17 Ocak; notlar açıklanınca
  transkriptinizi yükleyiniz…".
* "Transkript yapıştır" → **"Transkripti yükle (PDF ya da metin)"**; pencere
  açılınca odak doğrudan PDF düğmesinde.
* Kartın sonunda "Programı aç" ve (varsa) "Yol haritası".
* **Kart hiç çevrilmemişti** (Faz 162 ölçümü kartı görmüyordu: vitrinde yeni
  dönem durumu yok). Bütün metinleri `ceviri.py`'ye eklendi; test İngilizce
  kartta Türkçe kalmadığını doğruluyor.

Ekran: `/mnt/project-files/redesign/f181-donem-sonu-karti.png`.

## Doğrulama

`tests/test_faz181_donem_sonu.py` (gerçek tarayıcı: 10 Ocak 2027'ye sabitlenmiş
saatle adımlar, PDF odağı, notlar → 2. adım, dönem → kart kalkıyor; telefonda
İngilizce kart). Faz 140, 164, 159, 48 testleri yeşil.
