# Faz 185 — Telefonda hız

## Ölçüm

Statik site yerelde sunuldu (ağ süresi dahil değil), 390 px telefon görünümü,
Chrome DevTools ile **4x CPU yavaşlatma**. Senaryo: ilk ziyaret → anadal
(HTAE) kaydı → transkript yapıştırma → 5. yarıyıl → ÇAP (BLG) + yandal
(MAT_YD) kaydı → sayfayı yeniden açma → Yol haritası görünümü.

| Adım | Önce | Sonra |
|---|---|---|
| İlk açılış (hazır) | 13,9 sn | 14,1 sn |
| Anadal kaydı | 5,8 sn | 4,7 sn |
| Transkript | 5,3 sn | 4,6 sn |
| Yarıyıl | 5,8 sn | 5,0 sn |
| ÇAP + yandal kaydı | **18,8 sn** | **7,2 sn** |
| İkinci açılış (kayıtlı veriyle) | **28,7 sn** | **17,4 sn** |
| Yol haritası görünümünü açma | 0,3 sn | 8,7 sn (bir kez, "hesaplanıyor" yazıyor) |

İkinci açılışın aşamaları (ms): Pyodide 5645, motor 350, katalog 433,
veri 40, anlık görüntü 7685 (önce ~15 250), kalan hesap ~3000.

## Ne değişti

1. **Yol haritasının "bu dönem alırsan" ve yaz okulu soruları ertelendi
   (statik sitede).** Ana harita tek kurulum; bu iki soru 18 kurulum daha
   (her aday ders, her çıkarma/takas denemesi, her yaz dersi için harita
   baştan). Sonucu yalnız Yol haritası görünümü okuyor ama her açılışta ve
   her değişiklikte hesaplanıyordu. Şimdi:
   - `State.yol_etkisi_ertele = True` (site `app.js` bunu açıyor) iken anlık
     görüntüde `roadmap.whatIfPending = true`, `takeNow` / `summerGains` boş.
   - Bekleyen hesap sunucuda saklanıyor; salt okunur `/api/yoletki` onu
     çalıştırıp `{takeNow, summerGains}` döndürüyor.
   - Arayüz (`yolEtkiOto`) yalnız Yol haritası görünümü açıkken ve harita
     bekleyen işaretliyken bir kez çağırıyor; o sürede "hesaplanıyor" notu
     (`role="status"`) görünüyor. Hata alınırsa yazılıyor, yeniden denenmiyor.
   - Masaüstü sunucusu (`itucap serve`) değişmedi: hepsi anlık görüntüde.
   - Denetim: gerçek katalogda (ÇAP + yandal + transkript) ertelenmiş
     görüntü + `/api/yoletki` eski çıktıyla **birebir aynı**.
2. **İstek boyunca bir kez hesaplananlar** (gerçek katalogda CPython'da
   anlık görüntü 4,9 → 3,75 sn, profil altında; çıktı birebir aynı):
   - `declared.code_migration_groups`: birleşim-bul her çağrıda yeniden
     kuruluyordu (bir görüntüde ~7500 çağrı); artık göç listesine göre
     saklanıyor.
   - Yol haritasında kredi eşiği: hangi kuralın derse uyduğu krediye bağlı
     değil; ders başına en katı eşik bir kez bulunuyor (`kredi_tamam`).
   - Önşart sonucu aynı ağaç × aynı görünüm için bir kez (`sagla`).
   - Dersin geçmiş mevsimleri (`gecmis_mevsimleri`) istek boyunca bir kez.
3. **Katalog Pyodide'yle aynı anda iniyor** (`katalogIndir`). Eskiden Pyodide
   (~13 MB) bitince başlıyordu; telefonda 4 MB katalog yolun sonuna birkaç
   saniye ekliyordu. Yerel ölçümde ağ olmadığı için tabloda görünmüyor.
4. **Aşama süreleri konsolda**: `[itucap] hazır … {"python":…,"durum":…}`.
   Sonraki ölçümler hangi aşamanın uzun sürdüğünü buradan okuyabilir.

## Kalanlar

- Pyodide açılışı (~6–7 sn, 4x yavaşlatmada) bizim kodumuz değil.
- Anlık görüntünün geri kalanı (aday ve program arama, ilerleme panelleri)
  ~1 sn CPython; anadal kaydı gibi adımlar hâlâ ~5 sn (telefonda 4x).
- Yol haritası görünümü ilk açılışta ~9 sn hesaplıyor (aynı veriyle bir kez).

Test: `tests/test_faz185_telefon_hizi.py`.
