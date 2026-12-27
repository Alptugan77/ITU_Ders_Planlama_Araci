# Faz 317: "Aktarım tamamlandı" program yerine oturunca yazıyor

Kaynak: ana dalda `test_CANLI_kaydedilmemis_program_kaydedilmemis_geliyor` bir kez düştü, sonraki koşuda geçti. Yavaşlatılmış tarayıcıda 45 turda 2 kez yeniden üretildi. Kaydedilmemiş program öbür cihaza `#crn=` ile taşınıyor ve şubeler sunucudan sorulduktan sonra yükleniyor; bildirim ise bu cevabı beklemeden çıkıyordu. O kısa arada ekranda kaydedilen program duruyordu. Veri kaybı yoktu, birkaç yüz milisaniye sonra doğru program geliyordu.

Bildirim artık şubeler yüklendikten sonra çıkıyor (yüklenemezse hata satırıyla birlikte).

Test: `tests/test_faz267_eksiksiz_aktarim.py` (aynı test; bildirimi bekliyor).
