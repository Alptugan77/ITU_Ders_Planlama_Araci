# Faz 275 — Arı simgesi: petek gözünün çevresinde uçan arı

Kullanıcı (24.12.2026): *"can you also create arı themed logos too"*. Aynı gün
Arı görünümü sitenin varsayılanı seçildi (*"arı should be the default"*).

## Seçim süreci

Dört tur, yirmi çizim (proje dosyalarında `redesign/ari-logo/`):

1. Arılar ve petek gözü.
2. *"the name and main function is ders planlama aracı so design
   accordingly"* → ders programı ile arıyı birleştiren altı çizim.
3. *"more ideas"* → ajanda, saat, çiçek, tik, okul çantası, rota.
4. *"improve upon bee on a planned route"* → rotanın dört hali. Seçilen:
   *"bee circling a comb cell is good do it"*.

## Simge

Petrol zeminde (`#00707A`) bal rengi (`#FFBF1F`) arı. Yolu bir petek gözü:
uçulan kısım düz beyaz çizgi, kalanı dört nokta, yani mezuniyete ilerleme
(Faz 154'teki halkanın yerini tutuyor). İçinde haftanın üç ders bloğu:
anadal, ÇAP, beyaz. İTÜ'nün resmi amblemi kullanılmadı.

Zemin rengi: kullanıcı petrol ile koyu kahve arasında seçim yapmadı; ona
gösterilen büyük çizim petroldü. Koyu kahve için yalnız `renkler("ari")`
içindeki `zemin` değişir.

## Teknik

* Tek kaynak yine `src/itucap/simge_sekli.py`; artık iki simge tutuyor:
  `"ari"` (uygulama simgesi) ve `"bloklar"` (Faz 154). İkisi de aynı dört
  şekille çiziliyor. "bloklar"ın koordinatları değişmedi.
* Ana ekran, sekme, yükleme ekranı, paylaşım kartı ve program resminin köşesi:
  `"ari"`.
* Üst çubukta iki SVG de var, `stil.css` görünüme göre birini gösteriyor:
  `data-tasarim="ari"` ise arı, değilse bloklar. Bu nitelik Faz 271'in
  görünüm seçicisiyle geliyor; o birleşene kadar üst çubukta bloklar görünür.
* Paylaşım kartı simgeyi artık üreteçten alıyor; kendi çizimi çizgi köşelerini
  tırtıklı bırakıyordu.
* Eğriler onda bir birime yuvarlanıyor: gömülü SVG 4 KB.
* Android simgeyi daireye kırpıyor; maskable ölçeği 0,87 ile kanat ucu da
  güvenli bölgede.
* iPhone ana ekrana eklenmiş simgeyi kendiliğinden yenilemiyor; siteyi yeniden
  eklemek gerekiyor.
