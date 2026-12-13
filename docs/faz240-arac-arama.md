# Faz 240 — Araçlar sayfasında arama ve son kullanılanlar

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 8).

## Sorun

"Bütün araçlar" 27 kartı dört grupta diziyordu; aranan aracı bulmak için
sayfayı taramak gerekiyordu, sık kullanılan araç her seferinde yeniden
aranıyordu.

## Değişiklik

* **Süzgeç** (`#aracAra`): Faz 230 hoşgörülü arama (`hosgorSuz`) ad ve
  açıklamada; İngilizce karşılıklar da aranıyor ("calendar" → Takvime aktar).
  Tam eşleşme yoksa yakın sonuçlar ve bunu söyleyen satır. Hiç yoksa ders ve
  CRN için ⌘K'ya yönlendiren satır.
* **Son kullandıklarınız**: kartla açılan son dört araç en üstte.
  `itucap.aracSon`, yalnız bu tarayıcıda (yedeğe girmiyor).

Ekran: `/mnt/project-files/redesign/f240-arac-arama-once-sonra.png` (üstte
önce; ortada son kullanılanlar; altta "yaz okul" araması).

Test: `tests/test_faz240_arac_arama.py`.
