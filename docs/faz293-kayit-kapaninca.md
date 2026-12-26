# Faz 293: Ekle-bırak bitince sayfalar gelecek döneme bakıyor

## Sorun

Ölçüm: 26.12.2026, 390 px telefon, kayıtlı örnek öğrenci. Ekle-bırak 9 Ekim'de bitmişti.

| | Önce | Sonra |
|---|---|---|
| Yol haritasında ilk öneri | "BLG 252E yerine … dene" (artık yapılamaz) | 2026-2027 Bahar dersleri |
| Bahar planının yeri | dört ekran aşağıda | bitiş kartlarının hemen altında |
| Açık "başka döneme taşı…" seçimi | her ders için bir tane | yok; "Ders taşı" ile açılıyor |
| Aday dersler sayfası | dönemin kapandığı yazmıyor | üstte tarihiyle yazıyor |

## Çözüm

- **`kayitKapandi(an)`** (`10l-derslerim.js`): aktif dönemin ekle-bırakının son günü,
  geçtiyse; geçmediyse ya da takvimde yoksa boş. `donemKaydiBitti` buna dayanıyor, tek
  fark final bitince yanlışa dönmesi. Katalog yeni döneme geçince kendiliğinden kapanıyor.
- **Yol haritası**: kayıt kapalıyken "bu dönem alın" kutusu çıkmıyor; sıradaki dönemin
  kartı ("sıradaki dönem" etiketi ve öğrencinin kendi kayıt günüyle) ayarların üstünde.
  Öteki dönemler aşağıda eskisi gibi.
- **"Ders taşı"**: dönem seçimleri kartın düğmesiyle açılıyor (her zaman, yalnız kapalı
  dönemde değil).
- **Aday dersler ve Alınamayan dersler**: ekleme gününün bittiğini söyleyen tek satır ve
  gelecek dönemin planına giden düğme (telefonda listeyi aşağı itmesin diye tek satır).
- **"Program hazır, sonraki adımlar"** şeridi kayıt kapandıktan sonra çıkmıyor.
- Finaller sürerken yapılacaklar satırı "Finaller yaklaşıyor" yerine "Kalan finaller için
  günlük çalışma planı çıkarın" diyor.

## Sınırlar

Hesap değişmedi; yalnız neyin önce geldiği değişti. Kayıt günü, öğrencinin seçtiği
sınıfa göre akademik takvimden geliyor; takvimde yoksa yazılmıyor.

Testler: `tests/test_faz293_kayit_kapaninca.py`. Yol haritasının ekle-bırak dönemindeki
hâlini ölçen eski testler (57, 58, 85, 137, 185) artık saati o döneme sabitliyor.
