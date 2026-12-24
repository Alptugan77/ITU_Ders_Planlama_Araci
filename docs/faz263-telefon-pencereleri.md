# Faz 263 — Küçük telefonlarda pencereler

Bütün pencereler 320, 360 ve 390 px genişlikte açılıp ölçüldü (yana taşma ve
açılıştaki kaydırma).

* **Kayıt günü CRN listesi:** satır tek sırada kaldığından CRN, ders ve saat
  dar sütunlara bölünüyordu; pencere 360 px'te 30 px yana kayıyordu. Satır artık
  sarıyor: üstte CRN ve ders, altta saat ve boş yer.
* **Danışman özeti:** odak "Yazdır" düğmesine gittiğinden pencere en alttan
  açılıyordu (1023 px aşağıda). Artık başlıktan açılıyor. Yedi sütunlu tablo
  telefonda satır satır; baskıda yine tablo.

* **Saat:** danışman özeti ve program resmi hazırlanma saatini UTC yazıyordu
  (üç saat geri). Artık cihazın saati.

Test: `tests/test_faz263_telefon_pencereleri.py`, bütün araç pencerelerinde
360 px'te yana taşma olmadığını ve pencerenin baştan açıldığını denetliyor.
