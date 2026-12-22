# Faz 245 — Veri sağlığı ve günlük veri

## Bulunan

1. **Akademik takvim adresi 404.** İTÜ tabloyu `/TR/akademik-takvim/` altına
   taşımış. Adres dört yerde ayrı ayrı yazılıydı. Haftalık alarm bunu
   söyledi (issue #136) ama her gün bakan `yeni-veri` akışı hatayı yutup
   "yeni takvim: yok" yazıyordu; yani 2027-28 takvimi ilan edilse kimse
   haber almayacaktı.
2. **Ders planı alarmı yanlıştı.** Yoklama OBS'ye `BLG` soruyordu; doğru kod
   `BLG_LS`. Asıl çekim yolu doğru kodu kullandığı için veri sağlamdı.
3. **Final yerleri bayat.** Finaller yalnız site yeniden yayınlanınca
   çekiliyordu. Yerler ise dönemin son haftalarında gün gün açıklanıyor.

## Değişen

* `config.TAKVIM_TABLO`: adres tek yerde (site bağlantısı dahil).
* `yeni-veri`: takvim okunamazsa `takvim_hata` çıktısı, koşuda uyarı ve
  özette "okunamadı". Yıl içermeyen sayfa da hata sayılıyor.
* **`gunluk-veri` akışı** (`.github/workflows/gunluk-veri.yml`): her gün iki
  kez `pipeline gunluk-veri` → `gunluk-veri` dalında `finaller.json`.
  Yalnız finallerden 45 gün önce – son sınavdan 14 gün sonra çalışıyor
  (~350 istek, sitenin her yayında zaten yaptığı kadar). Dal hep tek commit.
* **Tarayıcı** (`arayuz/js/10c-gunluk-veri.js`): sitede dosyayı
  raw.githubusercontent.com'dan okuyup finalleri ekrandaki şubelere yazıyor;
  motor yeniden hesaplamıyor. En çok altı saatte bir istek.
* **Bugün**: kaydedilen programdaki bir finalin yeri açıklanırsa ya da
  günü/saati değişirse yapılacaklarda yazıyor, "Gördüm" denene kadar
  duruyor (`itucap.sonFinal`, yalnız tarayıcıda).

## Koruma

| Risk | Önlem |
|---|---|
| CRN bahar döneminde başka dersin | dosyada `term`; aralık dışı satır yazılmıyor, tarayıcı dönemi tutmayan dosyayı yok sayıyor |
| OBS kapalıyken eski veri "bugünün" sanılır | bugün branşların yarısından azı okunduysa dosyaya dokunulmuyor |
| Dosya inmez | sessiz; katalogdaki finaller duruyor |
| Gizlilik | istekte öğrenciye ait bilgi yok; herkes aynı dosyayı indiriyor |

⚠️ Akış ancak ana dala girince zamanlanıyor. İlk dosya, birleştirmeden sonra
elle "Run workflow" ya da ertesi sabahki koşuyla oluşur; o zamana kadar site
eskisi gibi.

Test: `tests/test_faz245_gunluk_veri.py`.
