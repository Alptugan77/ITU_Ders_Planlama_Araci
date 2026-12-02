# Faz 150 — Final sınav takvimi

> Numara 150: aynı gün başka bir dal Faz 140+ (yeni dönem sihirbazı ve denetim maddeleri) üzerinde çalışıyordu; çakışmasın diye.

Kullanıcı (02.12.2026): *"also the finals are announced publicly and they
never crash so just implement a finals schedule too"*.

## Ne yapıldı

* **Kaynak:** OBS `/public/FinalTakvimi` (bkz. `obs-endpoints.md` §6).
  Herkese açık, CRN bazında; katalogdaki şubelerle aynı anahtar.
* **Çekme:** `make finaller` (`python -m itucap.pipeline finaller`).
  Varsayılan kapsam katalogda açık şubesi olan branşlar; `--hepsi` OBS'nin
  listelediği 422 branşın hepsi. `make refresh` de çekiyor. Yayınlanmamış
  branş `final_exam_run.status='yayinlanmamis'` olarak kaydediliyor.
* **Yayın:** `pages.yml` her yayında takvimi OBS'den TAZE çekiyor (katalog
  sürümü haftalarca eski olabilir; finaller dönem sonuna doğru ilan edilip
  güncelleniyor). Adım düşerse site yine yayınlanıyor.
* **Saklama:** `final_exam` (crn, tarih, başlangıç anahtarlı) +
  `final_exam_run`. Ayrıştırma `itucap/finaller.py`de, standart
  kütüphaneyle — tarayıcıya giden motorun parçası (`site_kur.ENGINE`).
* **Arayüz:** haftalık programın altında "Final sınavları": seçili
  şubelerin sınavları tarih sırasıyla, gün + saat + derslik. Aynı günün
  ikinci sınavı tarihi tekrar etmiyor; "aynı gün N sınav" notu. Yeri ilan
  edilmemiş sınav "yer bölümce duyurulacak". Takvimde olmayan ders adıyla
  söyleniyor ("finali yok" denmiyor). Başlıkta ilk sınava kaç gün kaldığı.
* **Takvime aktar:** `.ics` dosyası finalleri GERÇEK tarih ve saatle ekliyor
  (haftalık dersler tahmini başlangıçlı taslak olarak kalıyor).
* **CRN'den yükle:** sunucu şubeyle birlikte sınavlarını da dönüyor.

## Ne YAPILMADI

* **Çakışma denetimi.** İTÜ sınavları çakışmayacak biçimde yerleştiriyor.
* **Bina kırılımlı görünüm** (OBS'de ayrı bağlantı) — aynı veri.

## Ekran

`Claude outputs/f150-final-takvimi-once-sonra.png`
