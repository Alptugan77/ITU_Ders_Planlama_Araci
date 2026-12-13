# Faz 236 — program yan paneli sadeleşti

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 4).

## Sorun

Haftalık programın sağ sütunu kredi, rozetler, plan dışı kredi, DOLU şube,
tekrar alınacak ders blokları, lejant, iki kayıt düğmesi ve yedi aynı
ağırlıkta paylaşım düğmesini alt alta diziyordu (vitrin, 1440 px: 950 px).

## Değişiklik

1. **Uyarılar tek kutuda** (`ozetUyariKutusu`): plan dışı kredi, DOLU
   şubeler ve programda olmayan tekrar dersleri bir `<details>` içinde.
   Başlık sayıyı ve her uyarının kısa adını taşıyor: "⚠ 2 uyarı · GEO 331E
   dolu · MAT 210E tekrar". Uyarı gizlenmiyor; ayrıntı ve düğmeler ("boş
   şubeye geç", "ekle, … çıkar") bir tık uzakta. Açılan kutu yeniden
   çizimde açık kalıyor.
2. **"Diğer işlemler" menüsü**: "Kayıt günü" görünür (en çok basılan);
   CRN'den yükle, Takvime aktar, Resim, Danışman özeti, Bağlantı ve Boş
   derslik menüde. Kimlikler aynı: işleyiciler, ⌘K paleti ve Araçlar
   sayfası değişmedi. Seçince ya da dışarı tıklayınca menü kapanıyor.

| | Önce | Sonra |
|---|---|---|
| Sağ sütunun boyu (vitrin, 1440×1100) | 950 px | 678 px |
| Görünen paylaşım düğmesi | 7 | 2 |

Ekran: `/mnt/project-files/redesign/f236-yan-panel-once-sonra.png` (sağda
kutu ve menü açık).

Test: `tests/test_faz236_yan_panel.py`. Paylaşım düğmelerine basan eski
testler önce menüyü, uyarı satırlarını okuyanlar önce kutuyu açıyor.
