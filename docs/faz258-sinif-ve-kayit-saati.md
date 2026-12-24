# Faz 258 — Sınıf, kayıt saati ve kredi yükü

Kullanıcı 24.12.2026: *"comtinue developing and improving"*. Yöntem Faz 256'daki
gibi: gerçek katalog, 130 lisans programı, birinci ve son sınıf öğrencileri.

## Bulunan hatalar

1. **Sınıf yarıyıldan çıkarılıyordu.** Faz 166 "yönetmelik sınıfı tanımlamıyor"
   diye yazmıştı; MADDE 15/1 tanımlıyor: planda **30 / 60 / 95 kredi**
   tamamlayan 2. / 3. / 4. sınıf öğrencisi. Sınıfa bağlı iki şey yanlıştı:
   gözetim eşiği (MADDE 21) ve kayıt saati.
2. **ÇAP ve UOLP öğrencisinin kayıt saati yanlıştı.** ÖİDB'nin 2026-2027 Güz
   kayıt takvimi ve duyuruları (madde 10): 4. sınıf saatinde kaydoluyorlar. Araç
   3. yarıyıldaki ÇAP öğrencisine bir gün sonrasını söylüyordu.
3. **13 kredilik alt sınırın iki muafı uygulanmıyordu.** `kurallar.toml`
   MADDE 17/1'in üç muafını da yazıyordu (birinci yarıyıl, ÇAP, son sınıf);
   `load_limit` çağrılarının hiçbiri ilk ve son sınıf bilgisini geçirmiyordu.
   Mezuniyetine iki ders kalan öğrenciye "13–25 kredi" deniyordu.
4. **2026 güzünün ekle-bırak ve çekilme tarihleri** takvimde yoktu.

Zamanında ilerleyen öğrencide de fark var. Yarıyılı eksiksiz planı olan bölümlerde
krediden bulunan sınıf (düzenli öğrenci, bütün dersleri geçmiş):

| Yarıyılın başı | Yarıyıldan | Krediden (106 bölüm) |
|---|---|---|
| 4. | 2. sınıf | 54'ünde 2., **52'sinde 3. sınıf** |
| 6. | 3. sınıf | 31'inde 3., **75'inde 4. sınıf** |
| 2., 3., 5., 7., 8. | aynı | aynı (iki istisna) |

Altıncı yarıyıla 95 krediyle giren öğrencinin gözetim eşiği 1.90 değil 2.00.

## Yapılan

* `kurallar.toml` `[sinif]`, `policy.sinif_durumu`, `ui.ogrenci_sinifi`. Durum
  yanıtında `sinif`: numara, plan kredisi, sonraki eşik ve kayıt istisnası.
* Gözetim eşiği, kredi tavanı, "Notlar işlendi" notu ve kayıt saati aynı sınıfı
  kullanıyor. Kredi ve not eşikleri görünümü dayanağı yazıyor.
* `kayitSinifi` (JS): ÇAP/UOLP → 4. sınıf. Dönem sürerken bu dönemin dersleri de
  sayılıyor ve satırda yazıyor: "3. sınıf, bu dönemi geçerseniz".
* Güz 2026 satırları `akademik-takvim.toml`'da; ekle-bırak cevabına ÖİDB'nin
  günlük saatleri (bırakma 10:00–13:00, ekleme 14:00–17:00) eklendi.

## Sınırlar

* Transkript girilmemişse sınıf yalnız ilk iki yarıyılda söyleniyor; sonrası
  yarıyıldan tahmin edilmiyor, genel kayıt günleri listeleniyor.
* ÖİDB'nin takvimi sınıfı tanımlamıyor; yönetmeliğin tanımı kullanıldı ve cevapta
  "OBS'deki sınıfınız farklıysa o geçerlidir" yazıyor.
* UOLP planında yalnız İTÜ'deki yarıyıllar var: sınıf beyan edilen yarıyıldan.

Test: `tests/test_faz258_sinif.py`. Ekran:
`/mnt/project-files/redesign/f258-sinif.png`.
