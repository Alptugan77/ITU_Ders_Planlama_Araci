# Faz 146 — Boş dönemi kaydetme (Erasmus, staj)

**Tarih:** 02.12.2026
**İstek:** "continue to add improvements" — denetim listesinde I6
(boş dönem yalnız senaryoda, kaydedilemiyor).

## Sorun

Yol haritasındaki "Boş bırakılacak dönemler" düğmeleri yalnız kaydedilmeyen
bir senaryoydu. Erasmus'a gidecek bir öğrenci her açılışta dönemi yeniden
seçmek zorundaydı; ana harita, "bu dönem alırsanız" hesabı ve ÇAP
seçenekleri o dönemi hâlâ dolu sayıyordu.

## Değişiklik

* Ayarlara `bos_donemler` alanı (en çok 6 Güz/Bahar dönem kodu, ör.
  `202810`). Kod olarak saklanıyor; sıra numarası her dönem kaydığı için
  saklanmıyor.
* `yolharitasi.bos_siralari(term, kodlar)`: kayıtlı kodları o anki dönemden
  sayılan sıralara çeviriyor. Geçmişte kalan kod kendiliğinden düşüyor.
* Ana harita, ÇAP seçenekleri ve "bu dönem alırsanız" etkisi `YH.kur(...,
  bos=...)` ile kayıtlı boş dönemleri atlıyor. Sonuçta `emptyTerms =
  {saved, applied}`.
* `POST /api/bosdonem {kodlar}`: liste doğrulanıp kaydediliyor.
* Senaryo şeridinde seçim kayıtlıdan farklıysa "Boş dönemleri kaydet (…)"
  ya da "Kaydedilen boş dönemleri kaldır" düğmesi; kayıtlı dönem varsa
  altında bir açıklama satırı. Senaryo, kayıtlı boş dönemleri taban kabul
  ediyor.

## Doğrulama

* `tests/test_faz146_bos_donem.py`: kod → sıra çevrimi (yaz dönemi, geçmiş
  kod), ayar gidiş-dönüş, sunucu doğrulaması, haritanın dönemi atlaması,
  arayüz bağlantıları ve vitrin öğrencisiyle uçtan uca (kaydet, yeniden
  yükle, kayıt duruyor).
* Ekran görüntüsü: `Claude outputs/f146-bos-donem.png`.
