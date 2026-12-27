# Faz 299: Araçlar günün işiyle, kılavuz başlıklarıyla açılıyor

## Sorun

Ölçüm: 5 Ocak'a kurulu saat, 390 px telefon, kayıtlı örnek öğrenci.

| | Önce | Sonra |
|---|---|---|
| Bütün araçlar | 3755 px, 35 kart | 1416 px, 6 kart ve 4 grup |
| "Final çalışma planı"nın yeri (final haftası) | sayfanın ortasında, 12 kart sonra | ilk sırada |
| Kullanım kılavuzu | 5876 px metin | 1435 px, konu listesi |

## Çözüm

- **Mevsim araçları** (`ARAC_MEVSIM`, `aracMevsimi`): sayfanın başında en çok altı araç.
  Finallere 21 gün kalınca finaller için, kayda 10 gün kalınca ekle-bırakın sonuna kadar
  kayıt için, dönem içinde haftalık işler, dönem arasında mezuniyet ve başvurular. Hangisi
  olduğu akademik takvimden; takvimi bilinmeyen dönemde yalnız gruplar, açık.
- **Gruplar katlı** (`.arackatli`): telefonda kapalı, araç sayısı satırda; bilgisayarda açık.
  Arama yine bütün araçlarda.
- **Kılavuz** (`kilavuzHazirla`): konular `<details>`. Telefonda kapalı, bilgisayarda açık.
  "Başlarken" yalnız henüz ders girmemiş öğrencide açık. Başta "Soru sorun" düğmesi.
- "Boş derslik bul" dönem boyunca kullanıldığı için o gruba geçti.

Testler: `tests/test_faz299_araclar_ve_kilavuz.py`.
