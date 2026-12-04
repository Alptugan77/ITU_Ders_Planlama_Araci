# Faz 171 — Vize, Ödev, Proje ve Sınav Takvimi (GG/AA/YYYY)

Kullanıcı talebiyle kişisel vize/ödev/teslim takvimi `.ics` penceresinden çıkarılarak sitenin kendi birinci sınıf görünümüne (`#takvimSection`) dönüştürüldü ve tüm tarih girişi/gösterimi `GG/AA/YYYY` (`dd/mm/yyyy`) biçimine geçirildi:

- **Yeni görünüm (`PLANLA → Vize ve teslim takvimi`, telefonda `Daha → Takvim`):**
  - Pazartesi–Pazar (`Pzt..Paz`) aylık görsel takvim; önceki/sonraki ay ve `Bugün` düğmeleri.
  - Kişisel kayıtlar (`Vize`, `Ödev`, `Proje`, `Lab`, `Quiz`, `Diğer`), OBS final sınavları ve İTÜ akademik takvim tatilleri/tarihleri aynı aylık takvimde renkli etiketlerle gösterilir.
  - Takvimde herhangi bir güne tıklandığında o günün ayrıntı kartı açılır ve sağdaki ekleme formunun tarihi `GG/AA/YYYY` olarak dolar.
- **Açık `GG/AA/YYYY` (`dd/mm/yyyy`) tarih ve `SS:DD` 24 saat girişi:**
  - Tarayıcı diline göre `mm/dd/yyyy` gösteren yerel `<input type="date">` kaldırıldı; yazarken `/` ekleyen (`15042026` → `15/04/2026`), artık yıl dahil gerçek takvim günü doğrulayan metin girişi + `Bugün` / `Yarın` / `+7 gün` kısayolları eklendi.
  - İsteğe bağlı saat (`SS:DD`), yer/derslik, ağırlık (`%`) ve not alanları desteklenir; kayıtlar düzenlenebilir, tamamlandı (`✓`) olarak işaretlenebilir ve silinebilir.
- **Haftalık programda yaklaşan şerit (`#yaklasanTarihler`):**
  - Önümüzdeki 14 gün içinde tamamlanmamış kişisel vize/teslim varsa haftalık programda finallerin hemen altında özet şerit görünür.
- **`.ics` uyumu & İngilizce:**
  - Yer (`LOCATION`), ağırlık ve not bilgileri `.ics` çıktısına aktarılır; sol rayda yaklaşan kayıt sayısı gösterilir; tüm yeni metinler `src/itucap/ceviri.py` içine eklendi.
