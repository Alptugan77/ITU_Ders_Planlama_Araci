# Faz 147 — Öbür mevsimde saat çakışması (geçen yılın şubeleri)

**Tarih:** 02.12.2026
**İstek:** "can you find the course schedule for last spring term to
accurately create a roadmap that considers course clashes"

## Sorun

Yol haritası saat çakışmasına yalnız bu dönemle AYNI mevsimdeki dönemlerde
bakıyordu (Faz 82). Güz'deyken Bahar şubeleri bilinmediği için Bahar
dönemlerine aynı saatteki iki ders birlikte konabiliyordu; kartta "saatler
bilinmiyor" yazıyordu.

## Kaynak arayışı

* OBS ve itu-helper yalnız aktif dönemi yayınlıyor.
* `itu-helper/data` deposunun geçmişi 02.12.2026'da silinmiş ("Cleared
  History"); eski `lessons.psv` sürümleri yok.
* `keepdying/itu-web-archive` (MIT) OBS ders programını üç ayda bir, branş
  branş CSV olarak arşivliyor. `2026-04-15` görüntüsü 2025-2026 Bahar:
  124 branş, 3643 şube. `dates.json` ve `course_codes.json` dizin olarak
  kullanılıyor.

## Değişiklik

* `sources/onceki_donem.py`: görüntü tarihi → dönem kodu (Şubat–Mayıs Bahar,
  Ekim–Aralık Güz; Ocak ve yaz ayları belirsiz, kullanılmıyor), katalogdaki
  dönemin ÖBÜR mevsiminin en son görüntüsünü seçme, CSV ayrıştırma ve
  `ref_lesson` / `ref_meeting` / `ref_allowed_program` tablolarına yazma.
  Hoca adı ve kontenjan saklanmıyor; bu şubeler alınamaz, yalnız saat tahmini.
* `python -m itucap.pipeline onceki-donem`; `refresh` de çalıştırıyor.
  Pages akışı siteyi kurmadan önce çalıştırıyor (düşerse site yine yayında).
* `recommend.load_ref_sections`: program kısıtı ve sınav şubesi ayıklaması
  `load_sections` ile aynı.
* Yol haritası: öbür mevsimdeki dönemlerde çakışmasız program denetimi
  geçen yılın şubeleriyle. Kart: "2025-2026 Bahar şube saatleriyle
  çakışmasız program kurulabiliyor" (`timeCheck: "onceki"`). Bu dönem şubesi
  olmayan dersin haftalık saati de geçen yılın şubesinden.
* Mevsim: planlarda yarıyılı yazmayan ders bu dönem ve geçen yılın öbür
  mevsiminde açıksa "iki yarıyılda da", yalnız birinde açıksa "yalnız
  o yarıyılda" (`seasonSource: "onceki"`). Branşı arşivde olmayan derse
  yokluktan sonuç çıkarılmıyor. Plan ya da lisans planı yazıyorsa o kalıyor.
* Bahar şubeleri ilan edilince (Faz 144 izleyicisi) öbür mevsim Güz olur ve
  `2026-10-15` görüntüsü kendiliğinden seçilir.

## Doğrulama

* `tests/test_faz147_onceki_donem.py`: görüntü seçimi, ayrıştırma ve yükleme,
  eski katalog (tablo yok), bağlantılar, vitrinde Bahar çakışmasının bir
  dersi sonraki Bahar'a taşıması ve mevsim çıkarımı.
* Gerçek katalogla (HTAE + BLG ÇAP): Bahar dönemleri "onceki" denetimiyle;
  bitiş tahmini değişmedi, 2026-2027 Bahar'da haftalık saat gerçek şube
  sürelerinden hesaplandı.
* Ekran görüntüsü: `Claude outputs/f147-onceki-bahar.png`.
