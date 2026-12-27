# Faz 303: Dönem geçişi sağlam

Kaynak: 27.12.2026 provası. Gerçek katalog, gerçek boyutta bir bahar dosyasıyla `donem-izle` → `refresh` yolundan geçirildi ve site güz öğrencisi gözüyle açıldı. Bahar programı 4 Ocak'ta ilan ediliyor; geçiş otomatik, o gün kimse başında olmayacak.

## Bulunanlar

| Durum | Eskiden | Şimdi |
|---|---|---|
| Katalog bahara geçiyor (kesin, 4 Ocak) | Yol haritası güz saatlerini kaybediyordu: elde geçen baharın arşivi kalıyordu, güz dönemleri "saatler bilinmiyor" diye planlanıyordu. Denemede bir öğrencinin mezuniyeti bu yüzden bir dönem uzadı. | Biten dönemin şubeleri geçiş anında saklanıyor (`onceki_donem.arsivle`); öbür yarıyıl hem daha yeni saatlerle hem ağa çıkmadan planlanıyor |
| Program ocaktan önce ilan ediliyor | Bahar şubeleri "2026-2027 Güz" diye gösterilirdi: dönem, çekildikleri günün takviminden okunuyordu | Şubelerin damgası günün hemen sonraki dönemiyse damga geçerli (`config.katalog_donemi`); eski damga yine günü ezemiyor (Faz 64) |
| … ve güz dersleri henüz sürüyor | Bugün'deki dersler, "yarın dersim var mı" cevabı kayboluyordu | Önceki dönemin dersleri kendi takvimiyle, saati ve dersliğiyle duruyor |
| Kaynak yarım geliyor (1.200 / 3.740 şube) | "Yeni dönem" sayılıp güzün ortasında yayınlanırdı | Kaynaktaki şubeler katalogda zaten varsa yarım dosya; yayın yok, akışta uyarı |
| Aynı dönemde şubelerin %30'undan çoğu kayboluyor | Kayıt mevsiminde o gün yayınlanırdı | Yayın yok, uyarı |
| Program parça parça ilan ediliyor (ilk gün 1.200, sonra 3.700) | İkinci gün "yaz okulu" sayılırdı | Katalogdaki şubeler duruyorsa aynı dönemin büyümesi |
| Yaz okulu kaynağa hiç gelmezse | Ağustosta güz programı "Yaz" diye yayınlanırdı | Dönem, ilan zamanına göre seçiliyor (`ILAN`); zamanı değilse yayın yok, uyarı |

Ekranda ayrıca: finaller sürerken bir ay sonraki derslerin listesi çıkmıyor; bir haftadan uzaktaki ders günü tarihiyle yazılıyor. Yol haritasının altı cümlesi İngilizcede Türkçe kalıyordu.

## Nasıl

- `ref_meeting`e `building` ve `room` eklendi (`db.ADDED_COLUMNS`): önceki dönemin dersi yeriyle gösteriliyor. Yol haritası yerleri kullanmıyor.
- `arsivle` yalnız güz ve baharda çalışıyor; yaz okulu arşivlenseydi baharın saatlerini silerdi. Tam tazeleme (`refresh`), arşiv sitesinde daha eskisi varsa saklananı ezmiyor.
- Şube adımı düşerse geçiş olmamış sayılıyor: eski şubeler, finaller ve öbür yarıyılın saatleri olduğu gibi kalıyor.
- "Geçen yıl Güz'de de açıldı" yerine "geçen Güz'de de açıldı": baharda bakan için o güz aynı akademik yılın.

Test: `tests/test_faz303_erken_bahar.py`.
