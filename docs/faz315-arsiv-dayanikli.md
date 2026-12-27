# Faz 315: Kontenjan arşivi kısa kesintide okumayı kaybetmiyor

Kaynak: 26 Ocak'ta kendiliğinden başlayacak `kontenjan-arsivi` akışının provası. Dört koşu düzgün geçti (dal açılıyor, yalnız değişen şubeler yazılıyor, değişiklik yoksa itilmiyor), iki zayıf nokta çıktı:

- Kaynak o an yanıt vermezse okuma kayboluyordu. Faz 306'daki indirici kullanılıyor: 15, 45 ve 90 saniye sonra yeniden dener. Yine olmazsa koşu uyarıyla biter ve arşive dokunmaz; sıradaki okuma yarım saat sonra. Kaynağın uzun süre kapalı kalmasını günlük `donem-izle` zaten kırmızıyla bildiriyor.
- `python … | tee sonuc.txt` çöken komutu **başarılı** gösteriyordu: GitHub `shell` yazılmayınca pipefail açmıyor. Dört akışta (`kontenjan-arsivi`, `gunluk-veri`, `havuz-dersleri`, `ders-icerik`) `defaults.run.shell: bash` yazıldı.

`gunluk-veri` tek bir parça düştüğünde yine yeşil biter (uyarı yazar); yalnız hiçbir parça alınamazsa kırmızı olur, eski dosyalar dalda kalır.

Test: `tests/test_faz315_arsiv_dayanikli.py`.
