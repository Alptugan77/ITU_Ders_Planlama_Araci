# Faz 162 — İngilizce arayüz tamamlandı (denetim N4'ün kalanı)

> Aynı numarayı taşıyan başka bir not var: `faz162-ozellikler.md` (iki ayrı iş).

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 1. maddesi: yol haritası,
uyarılar, engel sebepleri, kılavuz, danışman özeti ve dışa aktarımlar hâlâ
Türkçeydi.

## Ölçüm

`tools/ceviri_olcumu.py` vitrin öğrencisiyle arayüzü açıp İngilizceye
geçiyor; AÇIK olan her görünümü (masaüstü ve telefon), 16 pencereyi ve takvim
dosyasının SUMMARY/LOCATION/DESCRIPTION satırlarını geziyor. Türkçe ölçütü
sayfanın kendi ölçütü (`turkceKaliyor`): Türkçe harf ya da sık Türkçe sözcük
taşıyan ve özel ad olmayan metin.

| | tekil Türkçe metin |
|---|---|
| başlangıç (Faz 161 sonrası) | **817** |
| sözlük + bileşik çeviri | **0** |

## Ne değişti

* **Bileşik metin (`ui.py` → `cevir`).** Motorun satırları çoğunlukla
  parçaların " · ", "; ", " — ", ", " ile birleşimi ("1 dersin önşartı; tek
  şube; ÇAP dersi — arzı kısıtlı"). Bütün metin sözlükte yoksa ayraçlardan
  bölünüp her parça çevriliyor. Çevrilemeyen parça Türkçe görünüyorsa ve özel
  ad değilse (bütün sözcükleri büyük harfle başlayan: "Doç. Dr. H. Çelik",
  "INB — İnşaat Fakültesi") metnin tamamı Türkçe kalıyor — yarım çeviri yok.
  Baştaki "· " / sondaki " ·" ayrı tutuluyor.
* **Sözlük (`ceviri.py`, "Faz 162" bölümü).** 493 yeni tam metin (223 → 716) ve 91 yeni kalıp (51 → 142):
  kılavuz, yol haritası, ilerleme, kredi/GNO eşikleri, kademeler, başvuru,
  ders/şube/ekleme pencereleri, tercih, danışman özeti, tahmini zorluk ipucu
  (iş yükü × az veri birleşimleri ayrı kalıp).
* **DOM dışı çıktılar.** `dilde()` takvim dosyasında (satır satır, satır sonu
  korunuyor) ve program resminde (`yaz`) kullanılıyor; dosya, düğmeye
  basıldığı andaki dilde iniyor.
* **Kalıp önceliği.** Yeni kalıplar listenin BAŞINA ekleniyor: eski genel
  kalıplar (`^(\d+) (\S+)$`) "1 şube"yi çevirmeden yakalıyordu. Tekil ("1
  ders") çoğuldan önce: "1 ders" eskiden "1 courses" oluyordu.

## Yakalanan iki hata

* Python'da geçerli bir desen (`\"`) JS'in `u` bayrağında geçersiz kaçış;
  TEK hatalı desen bütün betiği durduruyordu (sayfa açılmıyor). Test: bütün
  desenler `node` ile derleniyor.
* Kalıp sonucuna gün/ay kısaltmaları uygulanıyor: İngilizce "Per the ITU
  calendar" → "Thu the ITU calendar" oldu. Test: hiçbir İngilizce kalıp
  sonucu gün/ay/sözcük anahtarı taşımıyor.

## Ayrıca

Faz 161'in kıyas penceresine eklediği "taban yap" düğmesi
`test_faz78_karsilastirma` başlık testini kırmıştı (main'de kırmızı); test
yalnız program adını okuyor.

## Doğrulama

`tests/test_faz162_ingilizce.py`: desenler (Python + JS), gün/ay çakışması,
bileşik çeviri örnekleri (Türkçe kip dokunulmaz), uçtan uca ölçüm = 0.
