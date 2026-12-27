# Faz 316: Telefonda ezilen ve kapanan düğmeler

Kaynak: turun önce/sonra görüntüleri. Kaydedilmiş programı olan öğrencide şeritte beş düğme var (Kaydedilen, üç öneri, Karşılaştır) ve sonuncusu 390 pikselde 13–27 piksele eziliyor, "rşılaş" okunuyordu. Yayımdaki sürümde de böyle.

- `#karsilastir` artık daralmıyor.
- Yer, seçili sekmenin ayırt edici sözünden ("tek kampüs", "en az bekleme") açıldı. Söz yalnız "Kaydedilen" sekmesi varken ve yalnız telefonda gizleniyor; sekmenin `title`ında ve Karşılaştır penceresinde duruyor.

Aynı görüntülerde kayıt günü listesindeki "kritik doluş" rozeti satırı boydan boya kaplıyordu; artık yazısı kadar. Tek seferlik "Siteyi ana ekrana ekleyin" şeridi (Faz 218) alt çubuğun beş düğmesini kapatıyordu; artık çubuğun üstünde duruyor.

İngilizce taramada denklik sayfasında Türkçe kalan üç metin de çevrildi (`f316_denklik.py`).

360, 390 ve 430 pikselde beş düğme de sığıyor (gerçek katalog, BLG 5. dönem).

Test: `tests/test_faz316_karsilastir_telefon.py`.
