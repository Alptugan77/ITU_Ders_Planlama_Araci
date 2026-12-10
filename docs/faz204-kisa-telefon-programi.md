# Faz 204 — Telefonda daha kısa haftalık program

Kullanıcı 10.12.2026: *"can you look into ui and ux to make the features easily
accessible and easy to use"*; plan maddesi 3.

## Ölçüm (390 px, vitrin)

Haftalık program görünümü 3423 px'ti; final listesi (7 sınav) tek başına
712 px, programın ve özetin altında bir ekran daha.

## Değişiklik

* Final listesi bir `<details>`: başlık satırı (kaç sınav, tarih aralığı, ilki
  kaç gün sonra) özet olarak her zaman görünüyor. Telefonda (≤700 px) kapalı,
  masaüstünde açık başlıyor. Kullanıcı açıp kapatırsa yeniden çizimde (şube
  değişimi) seçimi korunuyor (`FINAL_ACIK`).
* Sonuç: final bölümü 712 → 68 px; görünüm 3423 → 2779 px.

Test: `tests/test_faz204_kisa_telefon_programi.py`.
