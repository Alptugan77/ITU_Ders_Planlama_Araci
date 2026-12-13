# Faz 237 — kip anahtarı kendini açıklıyor

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 5).

## Sorun

Haftalık programın başlığında iki kısa ad ("5. dönem + alttan", "DEPAR")
Öneri 1/2/3 sekmelerinin yanında duruyordu. Neyi seçtiğini söyleyen tek yer
altındaki uzun not satırıydı; "DEPAR" aracın adı olduğu için kipin ne
yaptığını anlatmıyordu.

## Değişiklik

* Her kip düğmesinin altında düz sözle kapsamı: **"bu yarıyıl ve geride
  kalanlar"** / **"üst yarıyıllar dahil"**.
* Grubun erişilebilir adı "Hangi dersler" (`role="group"`).
* Telefonda iki kip yan yana iki sütun (alt alta düşmüyor).
* Kip adları değişmedi: "DEPAR" adı kullanıcı isteği (27.08.2026).

Ekran: `/mnt/project-files/redesign/f237-kip-anahtari-once-sonra.png`.

Test: `tests/test_faz237_kip_anahtari.py`.
