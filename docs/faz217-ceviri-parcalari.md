# Faz 217 — Özellik başına çeviri dosyaları

Kullanıcı 10.12.2026: ikinci fikir listesinde madde 4, *"implement all"*.

`src/itucap/ceviri.py` 2 766 satır ve her yeni özellik ona ekleme yapıyordu.
10.12.2026 turunun dokuz PR'ından dördü (#99, #101, #102, #104…) aynı
bölgelere yazdı; birleştirirken çakışıyorlar.

## Ne değişti

* `src/itucap/ceviriler/`: yeni özelliğin çevirisi kendi dosyasında,
  `f<faz>_<kısa_ad>.py`, içinde `TAM`, `KALIPLAR` ve/veya `SOZCUK` (biçim
  `ceviri.py`'nin başında anlatılanla aynı). `_ornek.py` kopyalanacak taslak
  (`_` ile başlayan dosya yüklenmez).
* `ceviri.py` sonunda `_parcalari_yukle()`: dosyaları ada göre sırayla
  yüklüyor, kalıplarını öne ekliyor. `parca_cakismalari()`: aynı anahtar iki
  dosyada farklı çevrilmişse listeler; test boş olmasını istiyor.
* Statik site değişmedi: oraya `ceviri.py` yerine taslak gidiyor
  (`site_kur._ceviri_soy`), sözlük derlemede index.html'e gömülüyor.

## Bilerek yapılmayan

Eski bloklar `ceviri.py`'den TAŞINMADI: açık dokuz PR (#99–#107) o
dosyanın satırlarına dokunuyor; taşımak hepsini çakıştırırdı. Onlar
birleşince bloklar özellik özellik taşınabilir. Bu turun öbür PR'ları
(Faz 218–224) çevirilerini bu klasöre koyuyor; o yüzden bu PR **önce**
birleşmeli.

Test: `tests/test_faz217_ceviri_parcalari.py`.
