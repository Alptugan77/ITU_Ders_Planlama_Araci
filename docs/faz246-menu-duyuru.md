# Faz 246 — Yemekhane menüsü ve Öğrenci İşleri duyuruları

Bugün ekranı (Faz 243) öğrencinin gün içinde baktığı iki şeyi daha
gösteriyor; ikisi de günlük akıştan (Faz 245, `gunluk-veri` dalı).

| Ne | Kaynak | Günde istek |
|---|---|---|
| Menü (8 gün, öğle + akşam, kalori, alerjen) | İTÜ Mobil `service.aspx?method=GetDailyFoodMenuByDate` (girişsiz) | 16 |
| Duyurular (son 45 gün, en çok 8) | sis.itu.edu.tr `duyurular.php` | 1 |

* **Bugün**: "Yemekhane" sıradaki iki öğünü yazıyor (öğle 14:00'te, akşam
  19:30'da düşüyor), "Haftanın menüsü" bütün günleri alerjenlerle açıyor.
  "Öğrenci İşleri duyuruları" son 30 günden üç başlık, yeni sekmede.
  Telefonda ikisi de sınav ve teslimlerden sonra.
* **Sor**: "bugün yemekte ne var", "yarın akşam yemeği", "son duyurular".
* **Araçlar**: "Yemekhane menüsü" (veri varsa).
* Dosya yoksa bölümler hiç çizilmiyor; soruya "şu an alınamadı" deniyor.

## Koruma

* Duyuru bağlantısı dışarıdan geliyor: hem akış hem tarayıcı yalnız `https`
  ve `itu.edu.tr` adreslerini kabul ediyor; başlık metin olarak yazılıyor.
* Bir parça düşerse (503, biçim değişikliği) yalnız o parça eskide kalıyor
  ve koşuda uyarı çıkıyor. Duyuru sayfasında üçten az tarihli bağlantı
  bulunursa "yapı değişti" sayılıyor.
* Yemek adları ve duyuru başlıkları çevrilmiyor (kaynağın dili).
* Fiyat yazılmıyor: yılda birkaç kez değişiyor ve uçta yok.

⚠️ Menü ucu belgelenmemiş ve duyuru sayfasının ham HTML'i bu ortamdan
görülemedi (ayrıştırıcı sayfanın metne çevrilmiş hâline göre yazıldı).
Birleştirmeden sonraki ilk koşunun özetine bakılmalı.

Test: `tests/test_faz246_menu_duyuru.py`.
