# Faz 324 — Hız bütçesinde notu olan öğrenci

## Neden

Faz 320'nin ilk sürümü, planı Türkçe kodlu ve notu girilmiş öğrencide her tıklamayı 1 saniyeden 30 saniyeye çıkarıyordu. Yayınlanmadan, 128 programı deneyen ölçümle bulundu. PR'lardaki telefon hızı işi (Faz 220) yeşildi: bütün adımları **notsuz**, planı İngilizce kodlu (HTAE) öğrenciyle koşuyor. O öğrencide fark yalnız %13'tü.

## Ne değişti

`tools/telefon_hizi.py` kayıtlı veriyle açılıştan sonra bölümü BLG yapıyor, planın ilk dört yarıyılındaki zorunlu dersleri BB ile kaydediyor ve yalnız bu kaydın süresini ölçüyor (`notlu`). Bütçe öbür adımlarla aynı: main'den hem %30 hem 2 saniyeden fazla yavaşsa iş kırmızı.

Ölçüm (geliştirme makinesi, 4 kat yavaş işlemci, gerçek katalog, 26 ders):

| Sürüm | Dört yarıyılın notlarını kaydetme |
| --- | --- |
| Yayındaki (Faz 316) | 13,9 sn |
| Faz 320'nin ilk sürümü | 75,5 sn (iş kırmızı olurdu) |
| Bu tur (Faz 323) | 13,5 sn |

Test: `tests/test_faz220_telefon_hizi.py`.
