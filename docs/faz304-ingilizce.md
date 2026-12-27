# Faz 304: İngilizcede Türkçe kalan yer yok

Kaynak: 27.12.2026 provası. Gerçek bahar kataloğuyla üç öğrenci (BLG 6., MAK 4., İşletme 7. yarıyıl + Endüstri ÇAP) bütün görünümleri, ders pencerelerini ve araçları İngilizce açtı. Ekrandaki her metinden ders, hoca, bina ve program adları çıkarıldı; kalan Türkçe parçalar listelendi.

- **23 metin Türkçe kalıyordu**: aday dersleri sıralama seçenekleri, "dönem yükü çok ağır", ÇAP tabanı kutusu, not simülasyonunun listeleri, yanlış mevsim uyarısı, resmî denkliği açık ama önşartı eksik ders, önşart haritasının altı. Üçü cümlenin ortasına giren `<b>` yüzünden bölünmüştü; cümle bütün hâle getirildi.
- **Özel adların içindeki "ve"** İngilizcede "and" oluyordu: "Bilgisayar and Bilişim Binası", "Makina Müh. Giriş and Etik". Kalıbın yakaladığı parça özel adsa ve sözlük yalnız "ve"yi değiştirecekse ad olduğu gibi kalıyor (`kalipUygula`). Resmî tatiller sözlükten çevrilmeye devam ediyor.
- **"bugün" yalnız ders haftasında**: ocakta bahar programına bakarken "Salı bugün" yazıyordu; o gün ders yok (`programBugunu`).

Seçmeli havuzlarının ve planların adları ("Seçmeli Ders (Analitik)-MT") OBS'deki hâliyle duruyor.

Test: `tests/test_faz304_ingilizce.py`.
