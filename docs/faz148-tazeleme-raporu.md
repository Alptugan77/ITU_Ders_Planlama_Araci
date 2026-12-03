# Faz 148 — Yarım kalan tazeleme görünür

**Tarih:** 02.12.2026
**İstek:** "continue to add improvements" — denetim listesinde I8
(tazelemenin bir adımı düşünce hangi verinin eski kaldığı belli değil).

## Sorun

* `make refresh` içinde İTÜ Helper adımı düşünce tazelemenin TAMAMI
  duruyordu; planlar ve final takvimi de tazelenmiyordu.
* Daha kötüsü: `db.run_step` düşen adımın kaydını yazarken `commit`
  ediyordu. `load_lessons` önce eski şubeleri siliyor; ortada düşerse
  silme de kalıcı oluyordu. Yorum "eski veriyi silme" diyordu, kod siliyordu.
* Arayüzde yalnız şube verisinin tarihi vardı. Öğretim planları haftalarca
  eski kalsa da bir yerde görünmüyordu.

## Değişiklik

* `db.run_step`: hata olunca önce `rollback`, sonra kayıt. Daha önce
  commit edilmiş parçalar (branş branş yazan adımlar) korunuyor.
* `db.kaynak_durumu`: adımlar kullanıcının tanıdığı kaynaklara toplanıyor
  (şubeler, öğretim planları, denklikler, final takvimi, öbür yarıyılın
  şubeleri). Kaynağın herhangi bir adımı son denemesinde düştüyse "fail";
  eski veri tarihi o adımın son başarısı. Bir saatten uzun "running" kalan
  koşu ölmüş sayılıyor.
* Final takvimi adımı sonucunu `obs.finaller` olarak kaydediyor (bütün
  branşlar hata verdiyse düşmüş).
* `refresh`: İTÜ Helper adımı düşse de öbür adımlar çalışıyor. Sonda
  "Adım raporu" (✅/❌, satır, hata metni, eski veri tarihi); düşen adım
  varsa "KISMEN başarılı" ve çıkış kodu 1.
* Arayüz: başlıktaki veri şeridi alınamayan kaynağı ve eski verisinin
  tarihini yazıyor. Hata metni tarayıcıya gönderilmiyor (yerel yol
  taşıyabilir). Site kurulumu `ingest_run`dan her adımın son koşusunu ve
  son başarısını tutuyor, mesajları siliyor.

## Doğrulama

* `tests/test_faz148_tazeleme_raporu.py`: geri alma, kaynak durumu,
  final kaydı, adım raporu, bağlantılar ve vitrinde masaüstü + telefon.
* Ekran görüntüleri: `Claude outputs/f148-tazeleme-uyari*.png`.
