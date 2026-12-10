# Faz 219 — Site açıkken bildirimler

**Ne:** Araçlar → **Bildirimler** (ve Yenilikler). İki seçenek:

1. **Dersten 10 dakika önce** — programdaki bir dersin başlamasına 0–10 dakika
   kaldıysa: başlık "Ders yaklaşıyor", gövde `BLG 223E · 10:30 · EEB 5202`.
   Akademik takvime göre tatil, sınav ya da dönem dışıysa (`takvimDurumu`)
   gönderilmez.
2. **Programımdaki ya da izlediğim bir derste yer açılınca** (yalnız statik
   site) — 5 dakikada bir Faz 186'nın itu-helper dosyası alınır
   (`canliKontenjanCek()`), `acilan` CRN'lerden programdaki şubeler ve izleme
   listesindeki derslerin şubeleri bildirilir. Alınan kontenjan sayfaya da
   işlenir (düğmeye basmışsınız gibi).

**Sınırlar (pencerede de yazıyor):** Sunucu ve push yok. Bildirimler yalnız site
bir sekmede açıkken gelir (dakikada bir `setInterval`). iPhone'da Web
Bildirimleri yalnız ana ekrana eklenmiş siteden çalışır; pencere bunu söyler ve
Faz 218'in "Ana ekrana ekle" penceresine götürür.

**Ayrıntılar:**
- Ayar `itucap.bildirim` = `{ders, kontenjan}`; izin yalnız "Kaydet"e basınca
  istenir. İzin verilmezse ayar boşaltılır.
- Aynı ders için günde bir bildirim: `itucap.bildirimGiden` = `{gun, anahtar[]}`
  (sayfa yenilense de tekrar yok).
- Android Chrome sayfadan `new Notification` kabul etmez; servis işçisi kayıtlıysa
  `registration.showNotification` kullanılır. `web/sw.js`'e yalnız
  `notificationclick` eklendi (sekmeyi öne getirir).
- Çeviriler: `src/itucap/ceviriler/f219_bildirimler.py`.

**Test:** `tests/test_faz219_bildirimler.py` — zaman penceresi ve günde-bir (node),
vitrinde pencere, ayar ve ders bildirimi (sahte `Notification`).
