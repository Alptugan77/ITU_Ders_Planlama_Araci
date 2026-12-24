# Faz 253 — Finaller bahar programı açıklanınca kaybolmuyor

Kullanıcı 24.12.2026: *"continue developing"*. Uygulama takvimin önemli
günlerine götürülüp öğrenci gibi kullanıldı; en ağır boşluk **4–17 Ocak
2027** çıktı.

## Bulunan boşluk

Bahar ders programı **4 Ocak**'ta ilan ediliyor, `donem-izle` akışı kataloğu
aynı gün bahara geçiriyor. Güz finalleri ise **2–17 Ocak**. Her görünüm yalnız
aktif döneme baktığı için, programı kayıtlı bir öğrencide 5 Ocak 2027'de:

| | Önce | Sonra |
|---|---|---|
| Açılış | haftalık program, üstünde 8 derslik not formu | Bugün: "yarın GEO 321E finali" |
| Sınav günü, saati, yeri | hiçbir yerde | Bugün, final listesi, takvim, `.ics` |
| "finallerim ne zaman" | "Önce programınızı kaydedin" | 6 final, ilki yarın |
| "bugün ne çalışmalıyım", çalışma planı | boş | plan çalışıyor |
| Haftalık çalışma notları | görünmüyor | güz notları açık |
| Günlük sınav yeri güncellemesi | duruyor | 17 Ocak'a (+14 gün) kadar sürüyor |

## Yapılan

* **Hangi dönemin finali?** Kataloğun değil takvimin dönemi.
  `gunluk_veri.final_donemi(bugun)`; `gunluk-veri` akışı ve `pipeline
  finaller` (Pages) bununla çalışıyor. Katalog bahardayken bütün branşlar
  okunuyor: güzde açık, baharda kapalı branş da gerekiyor.
* **CRN güvenliği.** CRN'ler dönemler arasında yeniden kullanılıyor. `finaller`
  okumaları dönem alıyor ve satırı tarihinden süzüyor
  (`takvim_kapsami.final_araligi`, final aralığı ±14 gün). Bahar şubesine güz
  sınavı yazılamıyor; bu yüzden `refresh` finaller sürerken tabloyu silmiyor.
* **Önceki dönemin kaydı.** `ui.onceki_kayit` → `DATA.oncekiKayit`: öğrencinin
  o dönem için kaydettiği dersler, CRN'leri ve sınavları.
* **Tarayıcı** (`10e-donem-gecisi.js`): `surenDonem`, `donemEvresi`,
  `oncekiDersler`, `sinavListesi`. Önceki dersler yalnız sınav ve çalışma
  yüzeylerine giriyor; programa, krediye, kayıt günü listesine girmiyor.
  Finaller ve ilan edilmiş son sınav bitince kendiliğinden çekiliyor.
* **"Yeni dönem" kartı** finaller sürerken yalnız haftalık programda ve not
  listesi katlı: notlar daha açıklanmadı. 17 Ocak'tan sonra eski hâli.
* **Haftalık çalışma** dönem seçicisi: geçmiş dönemlerin notları siliniyor
  değildi ama açacak yer yoktu.
* "Kayıt yaklaşıyor" işi, bahar kataloğu varken ve program kaydedilmemişken
  "Programı kur"a gidiyor. "Gelecek dönem ne almalıyım", dönem başlamadıysa
  aktif dönemi anlatıyor.
* "Dönem 1 Şubat'de" → "1 Şubat'ta" (ekler aya göre).

Yaz için de aynı kural geçerli (bahar finalleri / yaz programı).

Test: `tests/test_faz253_donem_gecisi.py`. Ekran:
`/mnt/project-files/redesign/f253-donem-gecisi.png`.
