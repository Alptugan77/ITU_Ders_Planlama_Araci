# Faz 290: Haftalık çalışma sayfası bu haftayla başlıyor

## Sorun

Ölçüm: 26.12.2026, 390 px telefon, kayıtlı örnek öğrenci (12. hafta).

| | Önce | Sonra |
|---|---|---|
| Sayfa boyu | 3037 px | 2357 px |
| Bu haftanın kutusunun yeri | beş ekran aşağıda | ilk ekranda |
| Açılışta açık kutular | "Genel" ve 1. hafta | yalnız bu hafta |
| Finallerde öne çıkan | 1. hafta | ilk finali olan ders ve "Final hazırlık" |

Ayrıca "0 yazılı not · 0 görsel · 0 belge" gibi boş sayılar, beş süzgeç ve yedi
düğme haftalardan önce geliyordu. Hafta sonu hiçbir hafta "bu hafta" sayılmıyordu.

## Çözüm

- **Bu hafta en üstte ve açık** (`calismaOdakBolumu`). Hafta sonu biten haftayı,
  finallerde "Final hazırlık" bölümünü gösteriyor; dönem bitince liste sırayla.
- **Seçili ders güne göre** (`calismaIlkDers`): 21 gün içinde final varsa sıradaki
  finalin dersi, yoksa bugün son başlayan ders, o da yoksa sıradaki ders. Kullanıcı
  bir ders seçince o kalıyor.
- **Öteki haftalar tek satır.** Konusu, notu ve dosyası olan haftada bunlar kapalı
  satırda da yazıyor.
- **"Haftalarda ara, dışa aktar, paylaş"** tek açılır kutu: arama, süzgeçler, OBS
  konuları, arşiv, paket. Arama ya da süzgeç açıkken bütün haftalar düz sırada.
- Boş sayılar yazılmıyor. "Kart çalış" yalnız kart varken, sınav kapsamındaki
  hafta listesi yalnız en az bir haftaya konu ya da durum girilmişse çıkıyor.

## Sınırlar

Veri biçimi değişmedi; eski notlar, dosyalar, paketler ve yedekler aynen okunuyor.
Ders seçimi cihaza yazılmıyor: sayfa yenilenince yine günün dersi seçili geliyor.

Testler: `tests/test_faz290_calisma_sayfasi.py` (altı tarih, 320 ve 390 px).
