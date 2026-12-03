# Faz 166 — Akademik durum: gözetim listesi

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 4. maddesi (akademik durum
ve mevzuat sınırları, denetim I5).

## Kaynak

Konteynerden sis.itu.edu.tr ve mevzuat.gov.tr'ye ulaşılamıyor. Metin
03.12.2026'da kullanıcının cihazındaki tarayıcıyla
`sis.itu.edu.tr/TR/mevzuat/lisans-yonetmelik.php` sayfasından okundu
(RG 11.07.2016/29767; MADDE 17 değişikliği RG 22.07.2022/31900, MADDE 23
değişikliği RG 04.12.2023/32389). Lexpera'daki 2011 tarihli metin mülga ve
farklı (gözetim tavanı 15, MADDE 17 bandı 15–22) — kullanılmadı.

MADDE 21:
* (1) 1. ve 2. sınıfta GNO 1.80, 3. sınıfta 1.90, 4. sınıfta 2.00 altı →
  gözetim listesi.
* (2) Listedekinin kredi yükü en çok 18. Daha önce kalınan, şartlı geçilen
  ve önşartı sağlanan dersler yarıyıl gözetmeksizin alınabilir. Eşiğin
  üstüne çıkan normal statüye döner.

MADDE 17/1'deki 13–22 bandı "gözetim listesinde bulunmayan" öğrenciler için.

## Önce ne oluyordu

Araç gözetim listesini hiç bilmiyordu: 1. sınıfta GNO'su 1.80'in altındaki
öğrenciye MADDE 17 bandıyla 22 kredilik program kuruyordu.

## Değişiklik

* `config/kurallar.toml` `[gozetim]` (eşikler, 18, kaynak, doğrulandı).
* `policy.load_gozetim`, `policy.sinif` (yarıyıl → sınıf; yönetmelik sınıfı
  tanımlamıyor, beyan edilen yarıyıldan çıkarılıyor ve arayüz bunu yazıyor),
  `policy.gozetim_durumu`.
* `policy.load_limit(..., gozetim, gozetim_max)`: listedeyse tavan 18, alt
  sınır yok, kaynak MADDE 21/2. `collect`'teki iki çağrı ve
  `not_sonrasi.durum` aynı kuralı kullanıyor — motor da 18 krediyle kuruyor.
* Durum yanıtında `standing`. "Kredi ve not eşikleri" görünümünde akademik
  durum notu (normal / eşiğe yakın / gözetimde, sonraki sınıfın eşiği),
  başlıkta "(gözetim listesi)", "Notlar işlendi" notunda listeye giriş/çıkış.

## Test

`tests/test_faz166_akademik_durum.py`: kural dosyası, sınıf eşlemesi,
eşik sınırları (1.80 "altında" değil), tavan, tarayıcıda uçtan uca
(7. yarıyıl + FF notları → gözetim, tavan 18, program ≤ 18 kredi, İngilizce).
