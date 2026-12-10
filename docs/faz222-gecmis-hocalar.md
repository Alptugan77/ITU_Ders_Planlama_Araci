# Faz 222 — Dersi geçmiş dönemlerde kimler verdi

**Ne:** Ders penceresinde (programdaki ders ve "Programa ekle") yeni bir
açılır bölüm: **Geçmiş dönemlerde verenler**. Üstte bu dönemki her hoca için
"N dönemde verdi" ya da "geçmiş dönemlerde görünmüyor"; altında dönem dönem
hocalar (×2: iki şube).

**Veri:** OBS yalnız aktif dönemi gösteriyor. `keepdying/itu-web-archive`
(MIT, Faz 147'de de kullanılıyor) OBS ders programını üç ayda bir branş branş
arşivliyor. `python -m itucap.pipeline gecmis-hocalar`
(`src/itucap/sources/gecmis_hoca.py`): katalogdaki dönemden önceki son 6
dönemin her biri için en geç görüntü, ~140 branş CSV'si, 8 eşzamanlı indirme.
Ek sınav şubeleri ve hocası "-" olan şubeler sayılmıyor; aynı CRN bir kez.
Katalogda `gecmis_hoca(course_code, term, instructor, sube)` tablosu.
Hoca adları OBS'de herkese açık; öğrenci verisi yok.

10.12.2026 deneme: 202320–202620 arası 6 dönem, 17.928 satır; ilk indirme
sırayla ~9 dk sürdü (şimdi eşzamanlı). Geçmiş görüntüler değişmediği için
diskteki CSV yeniden indirilmiyor; pages.yml `data/onceki_donem` klasörünü
`actions/cache` ile tutuyor.

**Site:** pages.yml her yayında adımı çalıştırıyor (`continue-on-error`:
düşerse bölüm görünmez). `site_kur.gecmis_hocalari_ayir` tabloyu katalogdan
çıkarıp `gecmis-hoca/BRANŞ.json` yazıyor (~630 KB toplam; yalnız o branştan
bir ders açılınca iner). Yerelde `/api/gecmishoca` (salt okunur).

Çeviriler: `src/itucap/ceviriler/f222_gecmis_hocalar.py`.

**Test:** `tests/test_faz222_gecmis_hocalar.py`.
