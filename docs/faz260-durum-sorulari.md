# Faz 260 — Arama kutusu öğrencinin durumuna göre cevap veriyor

Kullanıcı 24.12.2026: *"comtinue developing and improving"*. Arama kutusunun
soruları (Faz 244 ve 252) örnek öğrenciyle yazılmıştı: 6. yarıyıl, GNO 2.78,
kaldığı ders yok. Aynı kutuya üç başka öğrenciyle soruldu:

* Endüstri, 1. yarıyıl, notu yok
* Makine, 4. yarıyıl, GNO 1.33, iki FF, gözetim listesinde
* İnşaat, 8. yarıyıl, GNO 2.00, INS 4901'den CC (INS 4902 en az BB istiyor)

170 soruda cevapsızlar kadar **yanlış cevaplar** da çıktı.

| Soru | Önce | Şimdi |
|---|---|---|
| kaç dersten kaldım | planda kalan 41 ders | 2 ders: MAT 103, MAK 114 |
| hangi dersleri tekrar almalıyım | cevap yok | kalınanlar ve hangisinin GNO'yu ne kadar yükselttiği |
| ortalamam çok düşük, ne yapmalıyım | "GNO'nuz düşer" hesabı | en çok yükselten ders |
| yandal yapabilir miyim (8. yarıyıl) | koşulları karşılıyorsunuz | başvuru yarıyılı geçmiş |
| ne zaman mezun olurum (INS 4902 engelli) | açılacağı dönem bilinmiyor | hangi ders, neden |
| okulu uzatır mıyım | cevap yok | 1 yarıyıl uzuyor |
| kaç kredi alabilirim (notu yok) | harf notu gerekiyor | genel sınır 22; 25 ve üstünün koşulu |
| bıraktığım dersi tekrar almak zorunda mıyım | en zor dersiniz ("zorunda") | planda zorunluysa evet |
| CRN nedir | CRN listesi | tanımı |

## Yapılan

* `10h-durum-sorulari.js`: `DURUM_SORULARI` tablosu, 10d'dekilerden **önce**
  bakılıyor (özel soru genelden önce). Kuralların maddesi cevapta yazıyor.
  Tanımlar (AKTS, CRN, havuz, önşart, VF, BL, BZ, ÇAP, yandal) `TERIMLER`'de.
* Araçta karşılığı olmayan soruda (burs, hazırlık muafiyeti) öyle deniyor.
* **Bugün:** gözetim listesindeki öğrenciye sınırı, 18 kredi kuralını ve "Nasıl
  yükseltirim?" düğmesini gösteren satır (`gozetimSatiriHTML`).
* **Örnek sorular** duruma göre (`soruOnerileri`): 1. yarıyıla "Hangi dersleri
  almalıyım?", gözetim listesine "Hangi dersleri tekrar almalıyım?"; GNO hedefi
  sıradaki eşik (GNO'su 1.33 olana 3.00 değil 2.00).
* **ÇAP ve yandal koşulları** (`basvuru._checks`): yeni "Başvuru yarıyılı". Yönerge
  madde 15/a ve 22/b: en erken 3., en geç 5. yarıyıl başında. 1. ve 5. yarıyılda
  "—" (başvuru daha açılmadı / düzensiz öğrencide değişir). Transkript yokken ✓
  yok; yoksa ekran tek bilinen şarta bakıp "sağlanıyor" derdi (Faz 84).

## Kaynaklar

İTÜ Lisans Eğitim ve Öğretim Yönetmeliği madde 14, 15, 16, 17, 19, 20, 21, 22, 31;
ÇAP/Yandal Yönergesi madde 15 ve 22; ÖİDB 2026-2027 Güz kayıt duyurusu (AA ve BL
ile geçilen ders eklenemez; CC ve üstü "herkese açık" günden itibaren).

## Ölçüm

170 soru × 3 öğrenci. Hiç kullanılmamış 48 soruluk ayrı sette ilk seferde 13 hata
vardı; düzeltildi. Cevapsız bırakılan sorular (`CEVAPSIZ`, Faz 252) hâlâ cevapsız.
Test: `tests/test_faz260_durum_sorulari.py`.
