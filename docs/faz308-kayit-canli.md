# Faz 308: Kayıt gününde kontenjan kendiliğinden güncel

Kaynak: 28.12.2026, tam bahar kataloğu ve dolan şubelerle kayıt günü provası (26 Ocak 13:50, telefon).

| | Eskiden | Şimdi |
|---|---|---|
| Bugün'deki "30 boş yer" | 22 gün önce yayımlanan katalog | açılışta alınan güncel sayı |
| Sayının saati | yalnız üst çubuktaki çipte | kayıt kutusunda ve kayıt günü listesinde |
| Sayfa yeniden açılınca | eski sayı geri geliyor | yeniden alınıyor |
| Şubeniz dolunca | yalnız düğmeye basınca | haber (izin verildiyse bildirim) |

- Dosya (itu-helper, Faz 186) kayıt ve ekle-bırak günlerinde, saat 08:00'den sonra, ekran açıkken en çok beş dakikada bir alınıyor. Öbür günler eskisi gibi yalnız düğmeyle ya da izlenen ders varken (Faz 262). Yalnız dosya indiriliyor; notlar ve plan hiçbir yere gitmiyor.
- Kayıt günü listesi açıkken de yenileniyor; liste kaydırıldığı yerde kalıyor. Öbür pencereler ve yazılan kutular bölünmüyor.
- "Programınızda dolan: BLG 312E" haberi yalnız girilmemiş şubeler için ve şube başına bir kez.
- Dosya alınamadıysa ya da kayıt sürerken on beş dakikadır aynıysa satır bunu söylüyor ve OBS Ders Programı'na bağlantı veriyor: itu-helper'ın gecikmesi dışarıdan ancak böyle anlaşılıyor.
- Dosya başka dönemin çıkarsa o oturumda bir daha sorulmuyor.

Ölçüm (Pyodide, 5.574 şube): alma ve işleme 1,9 sn; ekran en çok 23 ms bekliyor.

Test: `tests/test_faz308_kayit_canli.py`.
