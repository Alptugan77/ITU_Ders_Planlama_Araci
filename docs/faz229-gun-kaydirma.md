# Faz 229 — Telefonda günler arası kaydırma

Telefondaki gün listesinde (`#daylist`, Faz 157 gün şeridiyle) **sola
kaydırınca sonraki güne, sağa kaydırınca önceki güne** geçiliyor.

* Şeritteki gün düğmesine `click()` ile basılıyor: aynı kaydırma, aynı
  `aria-current`, aynı `prefers-reduced-motion` davranışı. Yeni bir kaydırma
  yolu yok (`scrollIntoView` yok, Faz 48).
* Yalnız belirgin yatay hareket (`kaydirmaYonu`): en az 60 px, yatay
  dikeyin en az iki katı, en çok 700 ms. Dikey kaydırma bozulmuyor;
  dinleyiciler `passive`.
* Pazartesiden geriye, cumadan ileriye gidilmiyor (`kaydirmaHedefGun`).
* Yatay kayan bir öğede başlayan hareket (`overflow-x:auto` ve taşan) o
  öğenin kendi kaydırması sayılıyor.
* `#daylist` her çizimde aynı öğe: dinleyiciler bir kez bağlanıyor
  (`data-kaydirma`).
* Şeridin `title`ı "Günler arasında kaydırın"; Yenilikler'de duyuruldu.

Test: `tests/test_faz229_gun_kaydirma.py` (eşikler node ile; uçtan uca
vitrinde CDP dokunma olaylarıyla sola/sağa/sınır/dikey).
