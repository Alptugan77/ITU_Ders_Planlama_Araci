# Faz 305: Aday ders satırı telefonda üç kat

Kaynak: 27.12.2026, gerçek bahar kataloğuyla telefonda Aday dersler. Bir ders beş kattı (kod, ad, rozetler, gerekçe, kredi + kontenjan): ilk ekrana üç ders sığıyor, liste 6.142 px sürüyordu. Bahar programını kuran öğrencinin en çok baktığı sayfa bu.

| | Eskiden | Şimdi |
|---|---|---|
| Satır | 153 px | 92 px |
| İlk ekranda ders | 3 | 5 |
| 30 aday (BLG, 6. yarıyıl) | 6.142 px | 3.900 px |

- Kod, ad ve puan aynı satırda; uzun ad üç noktayla bitiyor, bütünü ders penceresinde.
- Kredi ve boş yer gerekçenin sağında. Seçmelinin geçmiş not satırı altında, tam genişlikte.
- Tek programlı öğrencide her satırda yazan "ANADAL" etiketi kalktı; ÇAP ve yandalda duruyor.
- Şube sayısı ve doluluk çubuğu telefonda yok: gerekçe zaten "tek şube" / "43 şube" diyor, ders penceresinde şubeler alt alta. Dersin açtıkları da orada; satırda yarım kalıyordu.
- İngilizcede satırda "puan" ve "kredi" yazıyordu: ikisi CSS'in `content` metni, çeviri katmanı oraya bakmıyor. Yüksek karşıtlık kipindeki dört rol yazısı da öyleydi.
- Masaüstü tablosu değişmedi.

Test: `tests/test_faz305_aday_satiri.py` (390 ve 320 px, masaüstü).
