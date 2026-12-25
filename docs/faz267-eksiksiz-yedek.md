# Faz 267 — Yedek ve aktarım her şeyi taşıyor

Öğrenci bilgilerini iki yolla başka cihaza taşıyabiliyor: yedek dosyası ve
şifreli QR/bağlantı. İkisi de tam değildi ve hangisinin neyi atladığı hiçbir
yerde yazmıyordu. Gerçek sitede her alan doldurulup boş cihaza taşınarak
ölçüldü (39 ders):

| | önce | şimdi |
|---|---|---|
| Bağlantı: kilit, tercih, meşgul saat, izleme | gitmiyor | gidiyor |
| Bağlantı: alternatif program, denklik, yol sabitleri, değişim dersleri | gitmiyor | gidiyor |
| Notu bilinmeyen ders | öbür cihazda kesin DD | bilinmeyen |
| QR kod | 858 baytı geçince çıkmıyor (yaklaşık 20 ders) | 2953 bayta kadar |
| Yedek: intibak, yatay tahmin, yaz planı, ring durağı, boş derslik | yok | var |
| Yeni sürümün yedeği eski sürümde | "beklenmeyen alan" | tanıdıklarını alıyor |

## Paket (`src/itucap/aktarim.py`)

* Alanlar tek tek sayılmıyor: `config._EDITABLE` içindeki, varsayılandan
  farklı bütün ayarlar giriyor. Yarın eklenen ayar kendiliğinden taşınır.
* `[watch] webhook` düzenlenebilir ayar değil; cihazdan çıkmıyor.
* Uygulamak **yerine geçirir**, karıştırmaz. Bütünü önce doğrulanıyor; tek
  alan bozuksa hiçbir şey yazılmıyor. Eski `denklikler.toml` `.onceki` olarak
  duruyor.
* Kaydedilmemiş program düzenlemesi kaydedilmemiş olarak geliyor.
* Çalışma dosyaları (görsel, PDF) QR koda sığmaz. Pencere kaç dosyanın
  kaldığını ve yedek dosyasıyla gideceğini söylüyor.
* Önceki sürümün bağlantıları (`itucap-sync`, sürüm 1) hâlâ okunuyor.

## Tarayıcı kayıtları

Liste üç yerde (`02-…js`, `web/app.js`, `student.py`). Yeni bir
`localStorage_set("x")` ya listeye ya testteki `GIRMEYEN` kümesine yazılmazsa
`test_YAZILAN_her_kayit_yedekte_ya_da_bilerek_disarida` düşer.

## QR

Tablolar 40. sürüme uzatıldı ve standarttaki formülle sınanıyor. Kareler tam
sayı piksel çiziliyor: 466 px'lik kesirli kod ekrandan okunmuyordu.

## Bu cihazdaki verileri sil

Kütüphane bilgisayarında kullanan öğrencinin transkripti orada kalıyordu.
Ayar'daki düğme (yalnız sitede) önce soruyor, yedek öneriyor, sonra dosyaları,
çalışma dosyalarını ve `itucap.*` kayıtlarını siliyor. Açık öbür sekme de
boşalıyor. Arama kutusu "verilerimi sil" yazınca aynı yere götürüyor.
