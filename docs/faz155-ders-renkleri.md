# Faz 155 — Ders renkleri: her derse ayrı renk, programa ayrı aile

Kullanıcı (03.12.2026): *"can you also change the course colors or add a
feature to change them and can you look into how to color them according to
which major or minor they are from"* ve hemen ardından *"can you use another
system than shading to show different courses maybe coloring them by hot or
cold colors to differentiate the majors or if you got a better idea"*.

## Önce

Program rengi zaten vardı (anadal yeşil, ÇAP amber, yandal mavi) ve Faz 40
her derse rolün İÇİNDE bir açıklık basamağı veriyordu. Ölçülen sorun: yan
yana iki anadal dersi neredeyse aynı yeşildi; yandal mavisi anadalın
yeşil-mavisine yakındı; lejant "anadal" diyordu, programın adını değil.

## Sonra

* **Her ders kendi renginde (ton/hue).** Program rengin AİLESİNDEN okunuyor:
  anadal **soğuk** (145°–245°: yeşil → gök mavisi, 5 ton), ÇAP **sıcak**
  (35°–105°: mercan → hardal, 4 ton), yandal **mor** (285°–345°, 3 ton).
  Kırmızı yok (tehlike, çakışma), lacivert yok (Faz 153 yapı rengi).
* **İkinci tur — "colors are too similar"** (kullanıcı, ilk sürümü görünce).
  İlk sürümde aile içi tonlar 25° aralıklı ve zeminler aynı açıklıktaydı
  (aile içi zemin ΔE en az 0.017). Şimdi tonlar daha geniş aralıkta, daha
  doygun ve zemin İKİ KATTA (açık/koyu); liste ATAMA sırasında dizili ve
  dersler sırayla atanıyor: ilk iki ders hem uzak tona hem farklı kata düşüyor.
  Aile içi her çift ≥0.03, ilk iki ders ≥0.05.
* Ailedeki ton sayısını aşan derslere Faz 40 merdiveninden bir açıklık
  basamağı ekleniyor; iki ders aynı renk + aynı açıklıkta olmuyor.
* **Yandal jetonu maviden mora** (`tasarim.RENKLER`): aday listesi, rozetler
  ve yol haritası da aileyle uyumlu.
* **"Renkler" penceresi** (özetteki lejantın yanında): "Her derse ayrı renk"
  (varsayılan) ya da "Program başına tek renk" (eski görünüm), ve her program
  için aile seçimi. İki program aynı aileyi alamaz: seçilen aile başka bir
  programdaysa ikisi yer değiştiriyor. Seçim `localStorage`da
  (`itucap.dersRenk`). Anadal başka aileye geçse de `--ok` (✓) yeşil kalıyor.
* **Lejant program adıyla**: "HTAE anadal", "BLG ÇAP"; ders kipinde ailenin
  renk şeridiyle.

## Nasıl

* Renkler OKLCH'de üretildi: tema başına sabit açıklık ve doygunluk, yalnız
  ton değişiyor; gamut dışına taşan doygunluk kırpıldı. Hex değerler
  `tasarim.DERS_AILELERI`nde, jetonlar `--dr-<aile>-<i>[-soft|-ink]` olarak
  bütün tema bloklarına (ve kâğıda) giriyor.
* Ders rengi bloğa `data-dr="soguk-2"` ile bağlanıyor; `[data-dr=…]` CSS
  kuralları `--accent/--soft/--accent-ink`i ayarlıyor, Faz 40 tonu satır içi
  kalıyor. Program ailesi kök öğede `data-aile-<rol>`.
* Ölçüm (`tests/test_faz155_ders_renkleri.py`): her renk, Faz 40
  merdiveninin bütün basamaklarında blok yazısı ≥4.5, zemin ΔE ≥0.035;
  çevrimiçi blok yazısı ≥4.5; şerit/yazı kart üstünde ≥4.5; aile içinde iki
  zemin arası ΔE ≥0.03 (ilk iki ders ≥0.05). `kontrast_olcumu.py` (80 çift) ve `ton_merdiveni.py`
  geçiyor.
* Faz 56 lejant testi: yandal noktası artık `var(--yandal)` ya da mor aile
  şeridi olabilir; ÇAP rengi/şeridi olmamalı (testin amacı aynı).

Önce/sonra: `Claude outputs/f155-ders-renkleri-once-sonra.png`,
`Claude outputs/f155-renk-ayari.png`.

## Üçüncü tur: "some colors look wierd" (GEO 351, BLG 252)

Kullanıcı iki dersi gösterdi. BLG 252 zeytin/hardal (105°) zemine,
GEO 351 doygun nane yeşiline (170°, ikinci kat) düşüyordu. İkisinin de
"kirli" görünmesinin sebebi aynı: o tonlar OKLCH'de açık/koyu zeminde
yeşile çalan sarı ve camgöbeği oluyor.

* Sıcak aile artık gül (10°) → mercan (45°) → turuncu (65°) → altın (85°).
  Gül, tehlike renginden (≈31°, turuncu-kırmızı) uzak.
* Soğuk aile 155° → 185° → 210° → 230° → 250°; nane (160–180°) ve
  zeytin (95–130°) test ile yasak.
* İkinci zemin katının doygunluğu düşürüldü (gündüz 0.09 → 0.07,
  gece 0.075 → 0.068); gündüzde camgöbeği zemin ayrıca 0.045'te kısık.
* Aile içi en az zemin ΔE 0.032, ilk iki derste 0.077+.
* Hata: beşinci soğuk ve dördüncü sıcak tonun CSS kuralı yoktu, o ders
  rol rengine düşüyordu (önceki resimde GEO 385 gri-yeşil). Eklendi.

### Yükleyici bütçesi

Renk kuralları yükleyiciden önceki baytı 156 KB'a çıkardı (Faz 52 sınırı
150 KB; `main` zaten 149.5 KB idi). Sitede `<head>` CSS'inin yorumları
artık atılıyor (`tools/site_kur.py` `_css_yorumsuz`): ~55 KB daha az,
ziyaretçi her açılışta daha az indiriyor. Yorumlar kaynakta duruyor.

Resim: `Claude outputs/f155-tuhaf-renkler-once-sonra.png`.
