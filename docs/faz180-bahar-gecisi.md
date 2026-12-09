# Faz 180 — bahar geçişi provası ve aynı dönemin güncellemeleri

Bahar 2026-27 ders programı **4 Ocak 2027**'de ilan ediliyor, kayıt **26–27
Ocak**. Bu fazda geçiş, gerçek katalog ve itu-helper'ın gerçek verisiyle
baştan sona prova edildi; bir boşluk bulundu ve kapatıldı.

## Bulunan boşluk: aynı dönemde katalog hiç tazelenmiyordu

Faz 144'ün izleyicisi yalnız **yeni dönemi** yayınlıyordu; aynı dönemde "hiçbir
şey yapmaz". Ölçüm (09.12.2026): yayındaki güz katalogu 05.10.2026'dan,
itu-helper ile arasında **638 şube** farklı (136 açılan, 296 kapanan, 206'sının
kontenjanı / dersliği / hocası / saati değişmiş) ve 2118 şubede yazılan sayısı
değişmiş. Baharda bu daha pahalı olurdu: 4 Ocak'ın ilk anlık görüntüsü kayıt
ve ekle-bırak boyunca donuk kalır, Faz 163'ün "kaydedilen program güncel
veriyle" denetimi hiç tetiklenmezdi.

## Ne değişti

* `donem_izleyici.psv_imzalari` / `katalog_imzalari`: CRN başına yapı imzası
  (ders, hoca, kontenjan, oturumlar: gün/saat/derslik) ve ayrıca yazılan sayısı.
  İki yol aynı biçimi üretiyor: yükleyiciden gidip gelince fark **0** (gerçek
  veride de denendi: tazelemeden sonra 0).
* `donem_izleyici.guncelleme_karari`: aynı dönemse yeniden yayın kararı.
  * **Kayıt mevsimi** (1 Ocak–20 Şubat, 15 Ağustos–10 Ekim): her gün, yazılan
    sayısı değişmesi dahil.
  * Başka zaman: yapı değiştiyse **pazartesi** (haftada bir).
  * Yarım dosya (< 1000 şube) asla.
* `pipeline donem-izle`: JSON'a `guncelleme`, `GITHUB_OUTPUT`a `guncelle`,
  `katalog_kodu`, `guncelleme_nedeni`; denemek için `--bugun YYYY-AA-GG`.
* `donem-izle.yml`: yeni adım "Aynı dönemin değişikliklerini kur"
  (`refresh --skip-obs --offline --term <katalogun dönemi>`; finaller silinmez),
  yayın adımı iki durumda da çalışıyor, sürüm notu nedeni yazıyor. Aynı gün
  ikinci sürüm adı çakışırsa saat ekleniyor.

## Prova (gerçek veri, 09.12.2026)

1. Yayındaki katalog (`katalog-20261204-havuz`) + itu-helper'ın bugünkü dosyası:
   `donem-izle --bugun 2026-12-14` → "haftalık: 136 açılan, 296 kapanan, 206
   değişen şube". Tazelemeden sonra yeniden: benzerlik 1.0, fark 0.
2. Tazeleme havuzdan eklenen 165 dersi (Faz 168) **korudu** (`course` upsert).
3. Bahar taklidi (bütün CRN'ler kaydırıldı): `donem-izle` → yeni dönem 202720;
   `refresh --term 202720` → bütün şubeler 202720, eski final takvimi
   siliniyor, kalite denetimi geçiyor (yalnız bilinen uyarılar);
   `onceki-donem` geçen yılın öbür mevsimini çekiyor; `site_kur` kuruyor.
4. Sitenin "bu dönem"i: şubeler Ocak'ta çekilince tarih boş döner
   (`donem_kodu_tarihten`), dönem katalog damgasından (202720) geliyor; Şubat'ta
   tarihten de 202720. Provada tarih Aralık olduğu için günlük "202710 (katalog
   damgası 202720)" yazdı: prova tarihinin yapıntısı, Ocak'ta olmaz.

## Bilerek yapılmayanlar

* Not dağılımları (`make notdagilimi`) ve OBS planları akışta tazelenmiyor:
  ikisi de dönem içinde değişmiyor; güzün not dağılımı Şubat'ta elle çekilmeli.
* Finaller ve öbür mevsimin şubeleri zaten her `pages` yayınında çekiliyor.
