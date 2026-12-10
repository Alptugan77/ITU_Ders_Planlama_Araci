# Faz 206 — Kılavuz ve Yenilikler araçlara götürüyor

Kullanıcı 10.12.2026: *"can you look into ui and ux to make the features easily
accessible and easy to use"*; plan maddesi 5. Faz 202 ve 205'in üstüne.

## Bulgu

9–10 Aralık turunun araçları (boş derslik 189, ÇAP/yandal uyumu 191, geri
bildirim 193, yaz okulu 197, intibak 199) **Yenilikler listesinde yoktu**:
geri dönen öğrenci şeritte yalnız 8 Aralık öncesini görüyordu. Kılavuz da
Araçlar sayfasından habersizdi.

## Değişiklik

* `YENILIKLER`'e 2026-12-10 tarihli altı giriş: Bütün araçlar (202), intibak,
  yaz okulu, ÇAP/yandal uyumu, boş derslik, geri bildirim. Her birinin "Aç"
  düğmesi aracı ya da görünümü açıyor. Tarih 12-10: 12-09'da "Tamam, gördüm"
  diyen öğrenci bunları yine yeni görüyor. Ders içeriği (196) eklenmedi:
  `ders-icerik.yml` henüz çalışmadı, içerik sitede yok.
* Kılavuzun "Neler yapabilirsiniz" bölümüne "Daha fazla araç" kartı: Araçlar
  sayfası ve ilgili araç satırı, "Bütün araçlar" düğmesiyle.

Test: `tests/test_faz206_kilavuz_ve_yenilikler.py`.
