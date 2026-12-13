# Faz 235 — rayda daha az başlık

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 3).

## Sorun

Rayın son üç başlığı ("Araçlar", "Ayar", "Yardım") birer öğe taşıyordu; üç
başlık, üç öğe. "Kullanım kılavuzu" ayrıca üst çubukta "Kılavuz" düğmesi
olarak duruyordu (Faz 96).

## Değişiklik

* Üç başlık tek başlıkta: **"Araçlar ve ayarlar"** (Bütün araçlar; Bölüm,
  yarıyıl, notlar; Sade görünüm anahtarı).
* Kılavuz rayda değil (`RAYDA_YOK`); üst çubuktaki düğme duruyor. Kılavuz
  açıkken rayda görünüyor (açık bölüm her zaman rayda, Faz 182 kuralı).
  Telefonda "Daha" yaprağında da yok. "Tüm araçları göster (N)" sayısı
  kılavuzu saymıyor.

Ray masaüstünde 5 başlık + 15 öğeden 3 başlık + 14 öğeye indi (~80 px kısa).

Ekran: `/mnt/project-files/redesign/f235-ray-gruplari-once-sonra.png`.

Test: `tests/test_faz235_ray_gruplari.py` (Faz 96 ve 202 testleri yeni grup
adına göre güncellendi).
