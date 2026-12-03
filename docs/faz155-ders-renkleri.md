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
  anadal **soğuk** (155°–230°: yeşil → gök mavisi), ÇAP **sıcak** (45°–90°:
  turuncu → altın), yandal **mor** (280°–340°). Kırmızı yok (tehlike,
  çakışma), lacivert yok (Faz 153 yapı rengi). Sıcak aile 90°'de bitiyor:
  105°+ zeytin gündüzde soğuk yeşile karışıyordu (vitrinde görüldü).
* Ailedeki ton sayısını aşan derslere (5. anadal dersi gibi) Faz 40
  merdiveninden bir açıklık basamağı ekleniyor; iki ders aynı renk + aynı
  açıklıkta olmuyor. Sondalama önce aynı katta boş ton arıyor.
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
  zemin arası ΔE ≥0.017. `kontrast_olcumu.py` (80 çift) ve `ton_merdiveni.py`
  geçiyor.
* Faz 56 lejant testi: yandal noktası artık `var(--yandal)` ya da mor aile
  şeridi olabilir; ÇAP rengi/şeridi olmamalı (testin amacı aynı).

Önce/sonra: `Claude outputs/f155-ders-renkleri-once-sonra.png`,
`Claude outputs/f155-renk-ayari.png`.
