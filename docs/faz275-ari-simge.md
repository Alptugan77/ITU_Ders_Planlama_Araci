# Faz 275 — Arı simgesi: petekten yapılmış arı

Kullanıcı (24.12.2026): *"can you also create arı themed logos too"*. Aynı gün
Arı görünümü sitenin varsayılanı seçildi (*"arı should be the default"*).

## Seçim

Altı taslak çizildi, dördü gösterildi (proje dosyalarında
`redesign/ari-logo/`): petek arı, kepli uçan arı, üstten kepli arı, kepli
petek gözü. Ders renklerinde petek ve bugünkü simgenin bal rengi hali
gösterilmedi: 16 px'te okunmuyorlardı.

## Simge

Koyu kahve zeminde (`#241B08`) bal rengi (`#FFBF1F`) altıgen gövde, iki beyaz
altıgen kanat, iki duyarga. Gövde ve kanatlar aynı gözün iki boyu; şeritler
ayrı bir renk değil, zeminin görünen aralığı. İTÜ'nün resmi amblemi
kullanılmadı.

## Teknik

* Tek kaynak yine `src/itucap/simge_sekli.py`; artık iki simge tutuyor:
  `"ari"` (uygulama simgesi) ve `"bloklar"` (Faz 154). İkisi de aynı dört
  şekille çiziliyor. "bloklar"ın koordinatları değişmedi.
* Ana ekran, sekme, yükleme ekranı, paylaşım kartı ve program resminin köşesi:
  `"ari"`.
* Üst çubukta iki SVG de var, `stil.css` görünüme göre birini gösteriyor:
  `data-tasarim="ari"` ise arı, değilse bloklar.
* iPhone ana ekrana eklenmiş simgeyi kendiliğinden yenilemiyor; siteyi yeniden
  eklemek gerekiyor.
