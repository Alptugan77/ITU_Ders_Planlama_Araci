# Faz 149 — Dersi yol haritasında bir döneme sabitleme

**Tarih:** 03.12.2026
**İstek:** "continue developing the site please" — denetim listesinde I3
(yol haritası tamamen otomatik; öğrenci bir dersi istediği döneme koyamıyor).

## Sorun

Yol haritası kalan dersleri kendi sırasıyla yerleştiriyordu. "Bu seçmeliyi
Erasmus dönüşü Bahar'da almak istiyorum" ya da "bitirme projesini bir dönem
erkene çekersem ne olur" gibi soruları sormanın bir yolu yoktu; öğrenci
harita dışında elle hesap yapmak zorundaydı.

## Değişiklik

* Ayarlara `yol_sabit` alanı: `"DERS@DÖNEM"` biçiminde en çok 20 giriş
  (ör. `"GEO 401E@202720"`). `config.sabit_temizle` biçimi doğruluyor, aynı
  ders için son girişi tutuyor. Dönem, Faz 146'daki gibi KOD olarak
  saklanıyor; `yolharitasi.sabit_siralari` o anki döneme göre sıraya
  çeviriyor, geçmişte kalan sabit kendiliğinden düşüyor.
* `YH.kur(..., sabit={ders: sıra})`: sabit ders yalnız kendi döneminde ve
  koşullara BAKILMADAN konuyor; diğer dersler ona göre yerleşiyor.
  Sabitin bozduğu şeyler gizlenmiyor, listeleniyor:
  * derste (`pinIssues`): mevsimde açılmıyor, plandaki yarıyıldan önce,
    önşart tamamlanmıyor, kredi eşiği sağlanmıyor;
  * dönemde (`pinIssues`): kredi sınırı aşılıyor, sabit dersler arasında
    çakışmasız şube kombinasyonu yok (saat bilgisi varsa).
  Sabit dönem boş bırakılmışsa ya da ufkun dışındaysa ders "yerleşemeyen"
  listesine nedeniyle düşüyor ve orada "sabiti kaldır" düğmesi çıkıyor.
* Ana harita, ÇAP seçenekleri, "bu dönem alırsanız" etkisi ve senaryo aynı
  sabitleri kullanıyor. Sonuçta `pins = {saved, applied}`.
* `POST /api/yolsabit {sabit}`: liste doğrulanıp kaydediliyor; geçersiz
  giriş 400.
* Arayüz: içinde bulunulan dönem ve yaz okulu dışındaki her dersin yanında
  küçük bir "başka döneme taşı…" menüsü. Sabit derste menü 📌 ile seçili
  dönemi gösteriyor, ilk seçenek "otomatik yerleştir" (sabiti kaldırır).
  Sabit derse "elle bu döneme sabitlendi" notu ekleniyor; sorun yoksa
  "koşulları sağlanmaktadır" diye bitiyor.

## Doğrulama

* `tests/test_faz149_yol_sabit.py`: temizleme ve sıraya çevirme, ayar
  gidiş-dönüşü, demo öğrencide GEO 401E ile GEO 4902E'yi 202720'ye sabitleme
  (uyarılar, boş dönem nedeni, kaldırınca eski haritaya dönüş), statik
  bağlantılar ve Playwright ile telefonda uçtan uca seçim.
* `python tools/tasarim_envanteri.py --denetle`: 0.
* Ekran: `Claude outputs/f149-yol-sabit.png`,
  `Claude outputs/f149-yol-sabit-telefon.png`.
