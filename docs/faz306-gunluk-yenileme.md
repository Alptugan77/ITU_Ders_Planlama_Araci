# Faz 306: Günlük katalog yenilemesi tek bir aksaklıkta durmuyor

Kaynak: 27.12.2026 çalışması (`donem-izle`) `503 Backend.max_conn reached` ile durdu: itu-helper'ın dosyalarını sunan raw.githubusercontent o an doluydu. Katalog bir gün eski kaldı. Aynı şey 4 Ocak'ta olsaydı bahar programı siteye bir gün geç gelirdi. Son 24 çalışmada bir kez oldu.

- `http.download` geçici hatada (bağlantı kopması, 429, 5xx) 5, 20 ve 60 saniye bekleyip yeniden dener. 404 gibi kalıcı hatada beklemez: önceki dönem arşivi 404'ü "o tarihte yok" diye okuyor.
- Dosya önce `.parca` adıyla iniyor, bitince yerine geçiyor. Yarıda kopan indirme artık kısa bir ders listesi bırakmıyor.

Test: `tests/test_faz306_indirme.py`.
