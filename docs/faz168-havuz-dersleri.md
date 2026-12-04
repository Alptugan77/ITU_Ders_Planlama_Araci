# Faz 168 — Katalogda olmayan havuz dersleri

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 7. maddesi (seçmeli havuz verisi).

## Ölçüm (katalog-20261006)

* Havuz seçeneklerinden **190 farklı ders kodu** (1548 seçenek satırı) katalogun
  `course` tablosunda yok; 249 `pool_group_id`'ye dağılıyorlar. Grup kimliği
  olmayan havuzlarda 25 kod daha var.
* Bu dersler adsız ve kredisiz göründüğü için ne aday listesine ne de kredi
  hesabına doğru giriyor.
* 13 boş havuzun 11'i OBS'de tablosuz (`no_table`), 2'si eski itu-helper
  planlarından geliyor: kazımayla doldurulamazlar, bu faz onlara dokunmuyor.

## Ne yapıldı

* `obs_plan.havuz_ders_bilgisi(tree)`: OBS havuz sayfasındaki tablodan
  `{kod: (ad, dil, kredi, akts)}`. Sütunlar başlıktan (`Dil/Language`,
  `Kredi/Credit`, `AKTS/ECTS`) bulunur; başlık yoksa boş döner, tahmin yok.
* `obs_plan.havuz_derslerini_yaz(con, bilgi)`: yalnız katalogda OLMAYAN
  dersleri `source='obs-havuz'` ile ekler (`ON CONFLICT DO NOTHING`).
  Var olan bir derse asla dokunmaz.
* `fetch_pool_options` her havuz sayfasında bunu da yapıyor; `make refresh`
  bundan sonra eksikleri kendiliğinden tamamlar.
* `pipeline havuz-dersleri` (`make havuz-dersleri`): yalnız eksik ders içeren
  grupları okur; özet `{grup, eklenen, hata, kalan}`.
* `.github/workflows/havuz-dersleri.yml`: konteyner OBS'ye erişemediği için
  adım GitHub Actions'ta çalışır. Elle tetiklenir; `kuru=true` (varsayılan)
  yalnız raporlar. `kuru=false` yeni `katalog-YYYYMMDD-havuz` sürümünü yayımlar
  ve siteyi yeniden kurar.

## Test

`tests/test_faz168_havuz_dersleri.py`: başlıktan sütun eşleme, başlıksız
tablo, var olan derse dokunmama, yalnız eksik grupların istenmesi.
