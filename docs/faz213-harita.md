# Faz 213 — Derslik haritada, sıkışık geçişte yol tarifi

Kullanıcı 10.12.2026: fikir listesinde madde 6, *"implement all"*.

## Sorun

* "EEB D01" yeni öğrenciye bir yer söylemiyor; araçta harita yoktu.
* Bina arası yürüme (`AYAZAGA_YURUME_DK`) ve yerleşkeler arası süreler
  (`KAMPUS_ULASIM_TABLOSU`) hiç ölçülmemiş tahminlerdi.

## Ne değişti

* `haritaSorgusu(bina, yerleşke, adlar)` (saf): bina kodu → harita araması.
  Çok kullanılan 19 bina haritada bilinen adıyla (`BINA_HARITA_ADI`, ör.
  "İTÜ Elektrik-Elektronik Fakültesi Ayazağa"); öbürleri katalogdaki bina
  adı + yerleşke. Adı bilinmeyen kod, "undeclared" ve çevrimiçi için
  bağlantı yok (kod tek başına aranınca başka yer çıkıyor).
* **Haritada aç**: ders penceresinde seçili şubenin her buluşmasında ve gün
  listesindeki "Sıradaki ders" satırının sonunda (ortada olsaydı çeviri
  kalıbı cümleyi bölünmüş bulurdu). Gün listesi satırları ve ızgara
  blokları düğme olduğu için içlerine bağlantı konmadı.
* **Yol tarifi**: "sıkışık bina geçişi" ve "sıkışık kampüs geçişi"
  kutularındaki her satırda. Aynı yerleşke → yürüyüş, farklı yerleşke →
  toplu taşıma. Gerçek süreyi harita servisi o anki duruma göre veriyor.
* Ayazağa ↔ Taşkışla satırı karşılaştırıldı (rome2rio, 10.12.2026: M2
  İTÜ-Ayazağa → Taksim 18 dk, kapıdan kapıya ~50 dk; eski metin ~45 dk).

* Adresler `config.DIS_BAGLANTILAR`da (`haritaAra`, `haritaYol`; Faz 67
  kuralı: arayüzde elle dış adres yok). Bağlantılar yeni sekmede,
  `noopener noreferrer`.

## Sınırlar

* Koordinat yok: OpenStreetMap bu ortamdan okunamadı, koordinat
  uydurulmadı. Bağlantı bir arama; harita servisi bulduğu yeri gösteriyor.
* Tablodaki öbür süreler hâlâ tahmin ve uyarı eşiği olarak kullanılıyor.
  Kampüs içi tabloda BBB ve MEDC yok (ölçülmeden eklenmedi); bu binalar
  arasında uyarı çıkmıyor, Yol tarifi ise çalışıyor.

Test: `tests/test_faz213_harita.py`. Ekran: proje dosyalarında
`redesign/f213-harita.png`.
