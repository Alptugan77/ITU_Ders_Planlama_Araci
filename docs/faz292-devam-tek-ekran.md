# Faz 292: Devam takibi tek ekranda

## Sorun

Ölçüm: 26.12.2026, 390 px telefon, kayıtlı örnek öğrenci (8 ders).

| | Önce | Sonra |
|---|---|---|
| Sayfa boyu | 4407 px | 1700 px |
| Açılışta görünen düğme | 109 tarih + 8 "geldim say" | 4 |
| Dünkü dersi işaretlemek | dersin kartını bulup tarihini aramak | "Son 7 günde işaretlenmeyen 9 ders" |

## Çözüm

- **Ders tek satır** (`devamKart`, `<details>`): kod, ad, kalan hak, ölçek çubuğu,
  gelmediği ve işaretlemediği ders sayısı. "Sınırda" ve "sınır aşıldı" satırda da
  yazıyor. Oran, sınır seçimi ve tarihler satıra basınca açılıyor; işaretlerken açık
  kalıyor.
- **"Son 7 günde işaretlenmeyen N ders"** (`devamSonHTML`): bugünkü derslerin altında
  kapalı kutu, Geldim / Gelmedim / Yapılmadı düğmeleriyle. İşaretlenen satır çıkıyor.
- **"Bütün işaretsizleri 'geldim' say"**: takibe dönem ortasında başlayan bir kez basıp
  yalnız gelmediklerini düzeltiyor. Tek ders için olan düğme gibi bu da bildirimden
  geri alınabiliyor.
- Dönemin takvimi bilinmiyorsa (sayaç kipi) satırlar açık geliyor: artı/eksi düğmeleri
  yalnız orada.

## Sınırlar

Hesap ve kayıt biçimi aynı. İşaretsiz ders yine oranı etkilemiyor; uygulama hiçbir
dersi kendiliğinden "geldim" saymıyor.

Testler: `tests/test_faz292_devam_tek_ekran.py`.
