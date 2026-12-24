# Faz 272 — Hat ve Defter

Faz 271'in tema penceresine iki tema daha (kullanıcı 24.12.2026: *"can you
implement all"*). Yapı ve "yeni tema nasıl eklenir": `docs/faz271-temalar.md`.

## Hat

İTÜ-Ayazağa M2 hattında bir durak. Üst çubuk ve "şimdi" kartı peron levhası;
sarı işaret her yerde "buradasınız".

* **Bugün:** ders, başlangıç ve bitiş durağı arasında ilerleyen sarı nokta.
  Günün dersleri ve yaklaşanlar duraklı liste.
* **Haftalık program (telefon):** gün bir hat, saatler durağın solunda.
  Satırdaki saat metni bu temada gizli (`.rsaat`), yerine `data-bas`/`data-bit`
  yazılıyor: aynı bilgi, bir kez. Çevrimiçi ders kesik hat.
* **Gezinme:** masaüstünde ray, telefonda alt çubuk hat haritası.
* **İlerleme:** sekiz dönem sekiz durak. Dönemleri belli olmayan planda (ÇAP,
  yandal) her yuva bir durak; ikisi birden çizilmiyor.
* **Program adları** üst çubukta hat rozeti (`#eyebrow` artık parça parça;
  metin aynı).

Overpass. "·" harfi bu dosyadan alınmıyor: çift aralığı iki yanındaki boşluğu
yutuyordu.

## Defter

Gündüz kareli defter, gece kara tahta. Başlıklar okul el yazısı, seçili olan
fosforlu kalemle işaretli, kenar çizgisi kırmızı; telefonda bugünün etrafı
kırmızı kalemle çevrili. İlerleme beşer beşer çetele. Ders renkleri de fosforlu
kalem tonları (`dr-soguk-*`, `dr-sicak-*`); anadal soğuk, ÇAP sıcak kuralı aynı.

Playwrite PL ("TR" sürümü yok; PL bütün Türkçe harfleri taşıyor) yalnız 400:
kalını olmadığı için başlıklar 400. Gövde Figtree.

## Ölçüm

* Kontrast: 8 palet (4 tema × gece/gündüz), hepsi tabanın üstünde; axe ile 17
  görünüm ve 30 pencere, gündüz ve gece, 0 bulgu.
* Yan taşma yok (390 ve 1440px).
* Site: yazı tipi yalnız seçili temanın. Hat 2 dosya, Defter 3 dosya.

## Yol üstünde

İngilizcede ilerleme kartında "slot (25 AKTS) dolarsa", "akts", "yuva" ve
"ZORUNLU" Türkçe kalıyordu.

Test: `tests/test_faz272_hat_ve_defter.py`.
