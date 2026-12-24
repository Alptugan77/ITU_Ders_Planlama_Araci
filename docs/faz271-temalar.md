# Faz 271 — Tema seçimi ve Arı

Kullanıcı 24.12.2026: *"can you implement all and add the ability to select
either one"*, *"arı should be the default"*. Üç yeni tema (Arı, Hat, Defter)
ve önceki görünüş ("Klasik") seçilebilir; varsayılan Arı. Bu faz seçimi ve
Arı'yı ekliyor; Hat ve Defter Faz 272'de.

## Seçim

* Üst çubuktaki **Tema** (telefonda "⋯") bir pencere açıyor: tema kartları ve
  **Otomatik / Açık / Koyu**. Dokununca hemen uygulanıyor. Eskiden bu düğme
  yalnız açık/koyu arasında dönüyordu.
* `<html data-tasarim="ari|klasik">`. `<head>`teki betik kayıtlı seçimi
  boyamadan önce yazıyor; tanınmayan değer varsayılana düşüyor.
* Seçim `itucap.tasarim`; yedeğe, sunucudaki kopyaya ve cihaz aktarımına
  giriyor (`student.YEREL_ANAHTARLAR`, `YEDEK_YEREL_ANAHTARLAR` × 2).
* Tarayıcı çubuğunun rengi (`theme-color`) temanın üst çubuğu.

## Yapı

| | |
|---|---|
| `tasarim.TASARIMLAR` | temanın jetonları: ortak (yazı tipi, köşe, boy), gece, gündüz |
| `tasarim.TEMA_JETONLARI` | anlam jetonları: `ust`, `levha`, `vurgu`, `nokta`, `hucre` |
| `arayuz/tema/ortak.css` | klasik dışındaki temaların ortak kuralları |
| `arayuz/tema/<id>.css` | temanın imzası (Arı: petek) |
| `arayuz/js/10g-tema.js` | pencere, uygulama, ilerleme çizimi |

**Yeni tema eklemek:** `TASARIMLAR`a bir kayıt, `tema/<id>.css`, JS'te
`TEMA_IMZA` (karttaki küçük resim) ve istenirse `ILERLEME_CIZIM`; yazı tipi
yeniyse `ui._FONT_YUZLERI` ve lisansı. Kart, betik, yükleme ekranı, kontrast
ölçümü ve testler `TASARIMLAR`dan okuyor.

* **Klasik değişmedi:** tema kuralları `:not([data-tasarim="klasik"])` altında.
* **Kâğıt klasik:** tema kuralları `@media screen` içinde; yazdırma her temada
  aynı.
* `:not(#_)` yalnız öncelik için (tema, bileşenin medya sorgulu kuralını da
  ezsin).

## Arı

Arı İTÜ'nün simgesi. Bal rengi üst çubuk ve "şimdi" kartı; bulunulan sekme,
tarihler ve ilerleme peteğin gözleri. İlerlemede planın her yuvası bir göz:
tamamlanan, bu dönem, kalan. Gabarito (başlık) ve Figtree (gövde), OFL.

## Yazı tipleri sitede ayrı dosya

Hepsi sayfaya gömülseydi herkes bütün temaların yüzünü indirirdi. Sitede
`fonts/` altında; tarayıcı yalnız kullanılanı indiriyor (Arı: 4 dosya, 77 KB;
önce Geist gömülü ~140 KB). `make ui`/`make app` tek dosya kalıyor, orada
gömülü. Service worker kurulumda varsayılan temanınkileri alıyor, ötekini ilk
kullanımda; yazı tipi önbellekten geliyor, ağı beklemiyor.

## Ölçüm

* Kontrast: 4 palet (2 tema × gece/gündüz), 212 çift, hepsi tabanın üstünde;
  ayrıca axe 17 görünüm ve 30 pencerede, telefonda ve masaüstünde 0 bulgu.
* Yan taşma yok (390 ve 1440px).

## Yol üstünde düzelenler (her temada)

* "Bildirimler" ve "Tercihler"de uzun onay kutusu etiketi telefonda kesiliyor
  ya da kutunun altına düşüyordu; yanına sarıyor.
* Başvuru koşullarında yönetmelik maddesi 3:1'in altındaydı (opaklık .7).

Test: `tests/test_faz271_temalar.py`.
