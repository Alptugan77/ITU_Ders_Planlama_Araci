# Faz 241 — yol haritasında sonuç önce

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 9).

## Sorun

Yol haritası görünümü önce iki satırlık ayar panosunu (öncelik; dönem başına
kredi, zor ders, boş dönemler, planlı yaz okulu) gösteriyordu; asıl cevap
(tahmini bitiş kartları) masaüstünde ~500 px aşağıdaydı.

## Değişiklik

* Sıra: senaryo şeridi (varsa) → **bitiş kartları** → katlı **"Senaryoyu
  değiştir"** (öncelik ve senaryo panosu içinde) → bu dönem alınacak ders →
  varsayımlar (Faz 57: planın üstünde) → dönem planı.
* Senaryo açıkken ya da kullanıcı açtıysa katlı kutu açık kalıyor
  (`YH_AYAR_ACIK`, yeniden çizimde korunuyor).

Ekran: `/mnt/project-files/redesign/f241-yol-sonuc-once-once-sonra.png`.

Test: `tests/test_faz241_yol_sonuc_once.py`. Senaryo denetimlerine basan
eski testler (Faz 61, 89, 118, 119, 146) önce kutuyu açıyor.
