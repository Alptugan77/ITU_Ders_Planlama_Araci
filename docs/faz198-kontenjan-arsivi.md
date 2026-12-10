# Faz 198 — kayıt haftası kontenjan arşivi

09.12.2026 listesinin 10. maddesi. Kayıt günü kontenjanlar dakikalar içinde
doluyor; bu dönem nasıl dolduğu dönem bitince kayboluyordu. Gelecek dönemde
"bu şube geçen bahar kayıt açıldıktan 40 dakika sonra doldu" diyebilmek için
zaman serisi gerekiyor.

## Nasıl

- Kaynak: itu-helper `lessons.psv` (OBS Ders Programı'ndan 5 dakikada bir
  tazeleniyor; `canli_kontenjan.KAYNAK_URL`). 09.12.2026'da 3740 şube.
- `.github/workflows/kontenjan-arsivi.yml`: 30 dakikada bir. Cron geniş
  (UTC), asıl pencere `kontenjan_arsivi.PENCERELER` (İTÜ saatiyle):
  **2027-01-26 – 2027-02-12** (bahar kaydı + ekle-bırak). Pencere dışında
  koşu hiçbir şey yazmadan biter.
- Yazdığı yer: **`kontenjan-arsivi` dalı** (ana dal, PR'lar ve sürümler
  kirlenmez). Dönem başına dizin (`202720/`):
  - `YYYY-AA-GG.csv` (`zaman,crn,kontenjan,yazilan`): günün ilk koşusu tam
    görüntü (~130 KB), sonrası yalnız değişen şubeler; kaybolan şube
    kontenjan 0 olarak yazılır.
  - `son.json`: son görüntü (bir sonraki farkın tabanı).
  - `ozet.json`: şube başına `[doldu, bastaDolu, enAzBos, sonKontenjan,
    sonYazilan]` (~130 KB).
- `pipeline kontenjan-arsivle --kok DİZİN [--donem KOD] [--ozet]`.
- Elle çalıştırma (`deneme: true`, varsayılan) gerçek bir görüntüyü 999920
  deneme dönemine yazar ve dala itmez.

Tahmini boyut: 18 gün × (130 KB tam + değişenler) ≈ 3–5 MB.

Kişisel veri yok: yalnız CRN ve sayılar.

## Bakım

Yeni kayıt dönemi ilan edilince `PENCERELER`'e bir satır ve akışa bir cron
satırı eklenir. `tests/test_faz198_kontenjan_arsivi.py` bahar penceresini
arayüzdeki `KAYIT_TAKVIMI` ile karşılaştırıyor; takvim değişip pencere
değişmezse test kırılır.

## Sonra

Arşivin ilk verisi Ocak 2027'de oluşacak. Arayüzde kullanmak (Faz 177
doluş hızı rozetinin yanında "geçen dönem şu sürede doldu") bir yıl sonra,
aynı mevsimin verisi olunca anlamlı; bu PR yalnız toplamayı kuruyor.
