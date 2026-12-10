# Faz 212 — Yılda bir gelen verinin kendiliğinden alınması

Kullanıcı 10.12.2026: fikir listesinde madde 5, *"implement all"*.

`docs/acik-isler.md`'de iki iş elle bekleniyordu:

* **Not dağılımları.** Güz 2026'nın harf notu dağılımları notlar açıklanınca
  (Şubat 2027) OBS'de yayınlanıyor. Katalog sürümü ancak biri
  `make notdagilimi` çalıştırırsa yenileniyordu; Faz 144/180 izleyicisi yalnız
  itu-helper şubelerine bakıyor.
* **Akademik takvim.** 2027-28 takvimi yaz başında ilan edilecek;
  `AKADEMIK_TAKVIM`/`KAYIT_TAKVIMI` elle giriliyor. Eklenmezse 202810'dan
  itibaren yoklama, haftalık çalışma ve `.ics` tahmine düşüyor (Faz 184).

## Ne değişti

* `src/itucap/yeni_veri.py` (karar, ağsız): `son_biten_donem` (katalog
  202720 ise 202710; yaz atlanıyor), `notlar_var_mi`, `guncellenecek_dersler`
  (dağılımı bilinen her ders + açık şubeliler; kişisel plan gerekmiyor),
  `takvim_yeni_yillar` (sayfadaki "2027-2028" araçta 202810 yoksa yeni).
* `pipeline yeni-veri`: hedef dönemin dağılımı katalogda yoksa OBS'ye en
  fazla iki ders sorar (MAT 103E, FIZ 101E); takvim sayfasını okur. Çıktı
  JSON ve `GITHUB_OUTPUT` (`yeni_not`, `not_donemi`, `not_yili`,
  `yeni_takvim`).
* `pipeline notdagilimi --guncelle`: planı olmadan çalışan kapsam (akışta
  `settings.toml` yok).
* `.github/workflows/yeni-veri.yml`, her gün 06:23:
  * not dağılımı geldiyse çeker (~30–45 dk), `katalog-YYYYMMDD-notlar`
    sürümünü açar, `pages`ı başlatır;
  * yeni takvim yılı varsa `tools/yeni_veri_bildir.py` bir issue açar
    (etiket `yeni-veri`, yapılacaklar listesiyle). Aynı yıl için açık issue
    varsa yenisini açmaz. Takvim koda elle giriyor: tatiller ve kayıt saatleri
    okunup doğrulanmalı.
  * Elle çalıştırmada `kuru: true` (varsayılan) yalnız kararı yazar.

Bu container OBS'ye ve takvim sitesine ulaşamıyor; ağ kısmı testlerde taklit
edildi. İlk gerçek koşu birleştirmeden sonraki sabah; istenirse elle
`kuru: true` ile hemen denenebilir.

Test: `tests/test_faz212_yeni_veri.py`.
