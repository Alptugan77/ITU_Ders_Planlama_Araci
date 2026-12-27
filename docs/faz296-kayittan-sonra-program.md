# Faz 296: Program sayfası kayıttan sonra ve finallerde

## Sorun

Program sayfası bütün yıl kayıt günündeki gibiydi. Ölçüm: 27.12.2026, 390 px telefon,
kayıtlı örnek öğrenci.

| | Önce | Sonra |
|---|---|---|
| 5 Ocak (final haftası), sayfa boyu | 3455 px | 1929 px |
| Sınav listesinin yeri | 2900 px aşağıda, katlı | sayfanın başında |
| 10 Kasım (dönem içi), sayfa boyu | 3569 px | 2344 px |
| "Öneri 1/2/3", doluluk, "Dönemi hafifletmek için" | bütün yıl | yalnız ders ekleme bitene kadar |

Ayrıca gerçek katalogla 128 programın bütün sayfaları açıldı. Uzun havuz adları olan 16
programda aday dersler sayfası bilgisayarda (1280 px) 1164 px'e kadar yana taşıyordu.

## Çözüm

- **`programModu(an)`** (`06-haftalik-program.js`): ızgarada kaydedilen program varken
  ve ders ekleme bittiyse `"ders"`, haftalık dersler de bittiyse `"final"`; yoksa boş
  (sayfa eskisi gibi). Kaydedilmemiş ya da değiştirilmiş programda hep boş.
- **Dönem içinde** öneri sekmeleri, kip düğmeleri, doluluk işaretleri, öneri puanı ve
  "Kayıt günü" çekiliyor; "Takvime aktar" öne çıkıyor. Telefonda sıradaki ders günü açık,
  öteki günler tek satır (küçük hafta zaten yukarıda).
- **Finallerde** sayfa "Final programı": kalan sınavlar, sıradakinin kaç gün sonra olduğu,
  aradaki boş günler, sınav yerinin harita bağlantısı. Biten sınavlar katlı. Haftalık
  program bir düğmenin ardında.
- **Yeni dönemin kataloğu gelince** (4 Ocak) sayfa gelecek dönemin planını gösteriyor;
  süren finaller yine en üstte (telefonda tek satır, basınca açılıyor).
- **"Önerileri göster"** her şeyi geri getiriyor, "Kaydedilen programa dön" kapatıyor.
- Havuz düğmeleri satır kırıyor; aday dersler sayfası hiçbir programda taşmıyor.

## Sınırlar

Harita bağlantısı yalnız sınav yerindeki bina adı katalogda varsa çıkıyor. Tarihler akademik
takvimden; takvimi araçta olmayan dönemde sayfa eskisi gibi kalıyor.

Testler: `tests/test_faz296_kayittan_sonra.py`.
