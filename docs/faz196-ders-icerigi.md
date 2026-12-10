# Faz 196 — OBS ders katalog formundan ders içeriği

09.12.2026 listesinin 8. maddesi. Öğrenci bir derse kaydolmadan önce "bu ders
ne anlatıyor, hangi kitap, kaç ödev" sorusunun cevabını OBS'de ayrı ayrı
aramak zorundaydı. Haftalık çalışma (Faz 178) da konuları elle yazdırıyordu.

## Kaynak

    GET https://obs.itu.edu.tr/public/DersKatalog/DersKatalogBilgiBransDersKodu?bransKodu=BLG&dersNo=223

09.12.2026'da cihaz tarayıcısıyla 12 ders üzerinde bakıldı:

- `dersNo` **E'siz**; TR ve E şube aynı formu paylaşıyor (kod hücresi
  `BLG223-BLG223E`). Anahtar bu yüzden `BLG 223`.
- Formda: ad (TR/EN), dil, kredi/AKTS/T-U-L, önşart metni, tanım, amaç,
  öğrenme çıktıları, **DERS PLANI / COURSE PLAN** (14 hafta), ders kitabı,
  diğer kaynaklar, ödevler, lab, bilgisayar kullanımı.
- **Değerlendirme ağırlıkları formda yok** (vize/final yüzdesi). Listede
  "değerlendirme" yazıyordu; bu veri OBS'de herkese açık değil.
- 12 dersin 3'ünde (ELK 211, ING 112, MIM 101) form **iskelet**: başlıklar
  var, konu ve tanım boş, kaynaklar "-". 2'sinde (ISL 201, MUK 101) form hiç
  yok: HTTP 200, tablo yok.
- Gerçek sayfada başlıklar kaynakta satır sonlu ("Dersin\n Tanımı"); yalnız
  `<br>` ve `<li>` satır sayılıyor.

Test verisi: `tests/fixtures/ders_katalog_BLG223.html` (dolu, sadeleştirilmiş),
`ders_katalog_ELK211.html` (iskelet, kaynak boşlukları korunmuş),
`ders_katalog_bulunamadi.html`.

## Kod

- `src/itucap/ders_katalog.py`: ayrıştırıcı (yalnız standart kütüphane,
  `html.parser`), `ders_icerik` tablosu (`anahtar`, `durum` ok/yok, `veri`
  JSON, `cekildi`), `getir`, `kapsam`, `brans_dosyalari`.
- `src/itucap/sources/obs_ders_katalog.py`: tek ağ çağrısı.
- `pipeline ders-icerik`: varsayılan kapsam bu dönem şubesi olan dersler
  (~2100 form, ~45 dk). Son 120 günde çekilen ya da "formu yok" kaydedilen
  atlanır (`--gun`, `--yenile`). `--ders`, `--hepsi`, `--en-cok`, `--kuru`.
  Arşivleme kapalı (`ObsClient(archive=False)`; 2100 × 70 KB gereksiz).
- `.github/workflows/ders-icerik.yml`: elle. `kuru: true` (varsayılan) ilk 40
  dersi dener, sürüm açmaz. `kuru: false` tüm kapsamı çeker,
  `katalog-YYYYMMDD-icerik` sürümü açar ve `pages`'i başlatır.
- `/api/dersicerik` (salt okunur).

## Site

Katalog dosyası her açılışta iniyor; ~2000 formu (~9 MB ham) oraya koymak
Faz 185'in telefon kazancını geri alırdı. `tools/site_kur.py` tabloyu
katalogdan çıkarıp `ders-icerik/BRANŞ.json` dosyalarına yazıyor (iskelet
formlar yazılmıyor). Sayfa yalnız açılan dersin branşını istiyor; çevrimdışı
katman bu dosyaları ilk kurulumda önbelleğe almıyor.

## Arayüz

- **Ders penceresi**, "Ders hakkında" altında katlanır **Ders içeriği**:
  tanım, haftalık konular, ders kitabı, diğer kaynaklar, ödevler ve OBS'deki
  forma bağlantı. İngilizce arayüzde formun İngilizce alanları gösteriliyor
  (yoksa Türkçesi); bu metinler `data-cevirme` ile çeviri katmanının dışında.
- **Haftalık çalışma**: kendi konusu boş haftada OBS konusu kesik çizgili bir
  çip olarak görünüyor. **Konuları OBS'den doldur** boş konu alanlarını
  dolduruyor; öğrencinin yazdığı konu hiç ezilmiyor.

## Yapılacak

Kod birleştikten sonra `ders-icerik` akışını önce `kuru: true` ile koşup
özeti kontrol etmek, sonra `kuru: false` ile yayınlamak. Bu kapsayıcıdan
OBS'ye erişilemiyor; akış GitHub'ın makinesinden çalışıyor.
