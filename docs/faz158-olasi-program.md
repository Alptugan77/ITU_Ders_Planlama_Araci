# Faz 158 — Yol haritasından olası haftalık program

**Tarih:** 03.12.2026
**İstek:** "can you also add the ability to click in roadmap for a possible
weekly schedule for next semesters"

## Değişiklik

* Yol haritasında ileriki (yaz dışı) her dönemin altında
  "olası haftalık program" düğmesi. Düğme yalnız API varken ve dönemin saat
  denetimi yapılabiliyorsa (`timeCheck` "var" ya da "onceki") görünür.
* Kaynak: dönem bu dönemle aynı mevsimdeyse bu dönemin şubeleri; değilse
  geçen yılın o mevsime ait arşiv şubeleri (`ref_donemleri`, Faz 144 ile aynı
  yol). İkisi de yoksa bütün dersler "saati bilinmiyor" listesine düşer.
* `yolharitasi.olasi_program`: meşgul saatlerle çakışan şubeleri eler,
  derinlik öncelikli aramayla en çok dersi çakışmasız yerleştirir (bütçe
  20.000 düğüm; hepsi yerleşince durur). Yerleşemeyen ders "çakışma",
  saati olmayan ders "saati bilinmiyor" listesinde; her ders bu üç
  listeden tam birinde.
* Uç nokta `/api/olasiprogram` (salt okunur; istek önbelleği ile).
  Dönem kodu ve ders listesi doğrulanıyor.
* Pencere: 5 günlük hafta ızgarası, ders blokları (kod, saat, derslik ya da
  "çevrimiçi"), altta şube listesi. CRN'lerin kayıtta kullanılamayacağı
  açıkça yazıyor.

## Doğrulama

* `tests/test_faz158_olasi_program.py` (4 test): her ders tek listede,
  yerleşenler çakışmıyor, geçersiz girdiler reddediliyor; uç nokta salt
  okunur; arayüz bağlantısı; tarayıcıda pencere açılıyor, sayfa hatası yok.
* Gerçek katalog (HTAE + BLG): 2026-2027 Bahar, 2025-2026 Bahar arşivinden;
  10 ders yerleşti, 2 dersin saati bilinmiyor.
* `tasarim_envanteri --denetle`: 0.
* Ekran: `Claude outputs/f158-olasi-program.png`,
  `Claude outputs/f158-olasi-program-telefon.png`
