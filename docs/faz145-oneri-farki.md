# Faz 145 — Önerileri fark olarak karşılaştırma

**Tarih:** 02.12.2026
**İstek:** "continue to add improvements" — denetim listesinde I2
(öneriler metin olarak karşılaştırılıyor).

## Sorun

"Karşılaştır" penceresi ölçüleri yan yana veriyordu (kredi, boş gün,
bekleme), ama "Öneri 2 neyi değiştiriyor" sorusunun cevabı yoktu. Ortak
bir dersin yalnız şubesi değiştiyse "Değişen dersler" satırı boş kalıyordu.
Sekmeler arasında geçince de ne değiştiğini görmek için ızgarayı ezberlemek
gerekiyordu.

## Değişiklik

* **Hafta** satırı: her sütunda beş günlük küçük bir ızgara (08:00–21:00).
  Görüntülenen programdan farklı şubeler uyarı tonunda.
* **"<görüntülenen> programına göre"** satırı: `programFarki` ile satır
  satır fark. `↔` başka saate geçen ders ("Pzt 11:30 → Sal 08:30"),
  `+` eklenen (saatiyle), `−` çıkan, `·` aynı saatte başka şube.
* Sekme değişince bildirim satırı: "Öneri 2: GEO 381E eklendi · GEO 385E
  çıktı" (en çok iki değişiklik, gerisi sayı olarak).
* Taban, görüntülenen program; listede yoksa ilk sütun.

## Doğrulama

* `tests/test_faz145_oneri_farki.py`: `programFarki` node ile (taşı, ekle,
  çevrimiçi, çıkar, aynı saatte başka şube, fark yok); pencere ve sekme
  bağlantısı; CSS yalnız jeton; vitrin öğrencisiyle masaüstü ve telefonda
  uçtan uca.
* Karşılaştırmaya dokunan eski testler (Faz 27, 28, 43, 50, 78, 88, 106,
  109) geçiyor.
* Ekran: `Claude outputs/f145-oneri-farki.png`.
