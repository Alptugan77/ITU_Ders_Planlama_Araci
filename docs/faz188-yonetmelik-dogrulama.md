# Faz 188 — Faz 177 kuralları güncel yönetmelikle

Kaynak: kullanıcının 09.12.2026'da yüklediği **İTÜ Lisans Eğitim ve Öğretim
Yönetmeliği** (RG 11/07/2016-29767; değişiklikler RG 04/12/2023-32389'a kadar).

| Faz 177 kuralı | Eskiden | Yönetmelik | Sonuç |
|---|---|---|---|
| %30 / %100 İngilizce oranı | "MADDE 16" | 14/4 ve 31/1 (16 ön koşul maddesi) | Kaynak düzeltildi |
| %100 programında Türkçe dersler | ATA/TUR da İngilizce bekleniyordu | 14/4, 31/1: "Türkçe verilmesi zorunlu dersler hariç" | ATA/TUR orandan çıkarıldı (`turkce_zorunlu_onekler`); %100 öğrencisi artık "tamam" görebiliyor |
| %30'da İngilizce Tasarım Projesi | — | 18/1: %30'a sayılır | Ders dili İngilizce kaydedilirse zaten sayılıyor |
| Bitirme için 95 kredi | "yönetmelik şartı" gibi | Ayrı bir kapı yok; 95 = 4. sınıf eşiği (15/1-c), Tasarım Projesi I/II 7./8. yarıyıl (18/1) | 95 kaldı (kullanıcı onayı 21.08.2026), not ne olduğunu söylüyor |
| Staj iş günü | "Staj Genel Esasları, 30–60 gün" | 15/5: fakülte esaslarına bırakılmış; 31/1 mezuniyet şartı | `dogrulandi = false` kaldı, kaynak maddeleri yazıldı |
| Kurum içi yatay geçiş | "Kurum İçi Yatay Geçiş Esasları" | 12: YÖK Yatay Geçiş Yönetmeliği + Senato esasları; kontenjanı kurul belirler | Eşikler yönetmelikte yok, `dogrulandi = false` |
| Dilekçe taslakları | — | Taslaklar madde numarası vermiyor | Değişiklik yok |
| Yerleşke ulaşım süreleri | — | Yönetmelik konusu değil | Tahmin; `docs/acik-isler.md` |

Testler: `tests/test_faz188_yonetmelik_dogrulama.py`.
