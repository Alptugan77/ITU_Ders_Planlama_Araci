# Faz 156 — Yol haritasında AKTS

**Tarih:** 03.12.2026
**İstek:** "yol haritası kısmında aktsleri de gösterir misin"

## Değişiklik

* Her dersin satırında kredinin yanında AKTS: `· 3 kr · 5 AKTS`.
* Her dönemin başında AKTS toplamı: `24 kredi · 40 AKTS`.
* AKTS kaynağı: planın satırı, yoksa ders kataloğu. Seçmeli havuz yuvasında
  plan çoğu zaman AKTS yazmıyor (gerçek katalogda 7.040 yuvanın 1.196'sı);
  havuzun AKTS'si bilinen bütün seçenekleri **aynı** AKTS'deyse o kullanılıyor
  (`yolharitasi.havuz_aktsleri`, ~2.700 yuva daha). Seçenekler farklıysa
  tahmin edilmiyor.
* AKTS'si bilinmeyen ders toplamı tahmin ettirmiyor: dönem satırı
  "en az N AKTS" yazıyor, ipucu kaç dersin sayılmadığını söylüyor
  (`ectsUnknown`). Hiç bilinen yoksa AKTS yazılmıyor.
* Her programın özetinde kalan AKTS: "11 ders, 33 kredi, 63 AKTS kaldı"
  (bilinmeyen varsa "en az").
* Yan etki (düzeltme): kart üstündeki "tahmini dönem zorluğu" AKTS
  ağırlıklıydı ama harita AKTS vermediği için krediden tahmin ediyordu;
  artık gerçek AKTS'yi kullanıyor.

## Doğrulama

* `tests/test_faz156_yol_akts.py` (4 test): toplam bilinmeyeni saymıyor,
  havuz AKTS'si yalnız seçenekler aynıysa, demo öğrencide ders ve dönem
  AKTS'si, arayüz bağlantısı.
* İlgili yol haritası testleri: 214 geçti. `tasarim_envanteri --denetle`: 0.
* Ekran: `Claude outputs/f156-yol-akts.png`, `Claude outputs/f156-yol-akts-telefon.png`
  (telefonda taşma yok).
