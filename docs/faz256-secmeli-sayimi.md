# Faz 256 — Geçilen her seçmeli bir kez sayılıyor

Kullanıcı 24.12.2026: *"comtinue developing and improving"*. Uygulama şimdiye
kadar örnek öğrenciyle (HTAE + BLG ÇAP) denendi. Bu tur gerçek katalogla
**130 lisans programının** 1., 3., 5. ve 7. yarıyılındaki öğrencilerle
çalıştırıldı.

## Bulunan hata

Seçmeli havuzlar örtüşüyor: 127 planın **112'sinde** aynı ders birden çok
seçmeli yuvasında seçenek (EHB'de 7, MTT ve EUTE'de 10 yuvada). Araç her yuvayı
tek başına soruyordu: "seçeneklerinden biri geçildi mi?" Bir MT seçmelisini geçen
EHB öğrencisinin **bütün** MT yuvaları tamam görünüyordu.

Altı yarıyılı eksiksiz bitirmiş öğrenci, 127 plan:

| | Önce | Sonra |
|---|---|---|
| Fazla sayılan seçmeli olan plan | 63 | 0 |
| Fazla sayılan yuva (o planlarda ortalama) | 2,9 | 0 |
| 6. yarıyılı bitiren öğrencinin 8. yarıyılda sanıldığı plan | 64 | 1 (DUIE: denklikle dolan zorunlu ders) |
| EHB, 7. yarıyıl: dönemlik aday | 2 (EHB 4901, ATA 121) | 32 |
| EHB, 7. yarıyıl: yol haritasında kalan ders | 5 | 12 |

Örnek öğrencinin planında havuzlar örtüşmediği için hata orada görünmüyordu.

## Yapılan

* **`rules.plan_yuvalari`**: planın bütün yuvaları birlikte. Zorunlu yuvalar
  eskisi gibi; onları dolduran ders seçmeliye ayrıca sayılmıyor. Seçmeli
  yuvalar en çok yuvayı dolduran eşleştirmeyle (Kuhn), erken yarıyıldan
  başlayarak doluyor. Kayıt önerisinde aynı kural Faz 81'den beri vardı
  (`recommend.yuva_ata`).
* **Dersin kimliği öğrencinin aldığı ders.** Denklikle birkaç koda sayılan ya da
  iki dilde de geçilen ders tek ders (`rules._genislet` hedefin kaynaklarını da
  döndürüyor).
* **`slot_satisfied` aynı imzayla bunu okuyor**: ilerleme, aday dersler, yol
  haritası, yarıyıl tahmini, mezuniyet denetimi, İngilizce kredi oranı, denklik
  keşfi ve yatay geçiş taraması birlikte düzeldi.
* **Fazla seçmeli yazıyor.** İlerleme kartında "Bu planda sayılmayan seçmeli
  (yuvası dolu): ITB 202" (`plan_progress.surplus`).

## Sınırlar

* Hangi dersin hangi yuvaya sayılacağını OBS'de danışman seçebiliyor; araç en çok
  yuvayı dolduran dağıtımı varsayıyor. Sayı aynı, eşleşme farklı olabilir.
* İki dersin birlikte karşıladığı kod (A + B → C) seçmeli yuvada ilk dersiyle
  temsil ediliyor.
* Kural plan içinde. ÇAP ile ortak ders iki planda da sayılıyor.

Test: `tests/test_faz256_secmeli_sayimi.py` (200 rastgele geçmişte kaba kuvvetle
aynı sonuç). Ekran: `/mnt/project-files/redesign/f256-secmeli-sayimi.png`.
