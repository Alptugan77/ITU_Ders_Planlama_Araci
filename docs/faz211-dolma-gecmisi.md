# Faz 211 — Doluş geçmişi (kayıt haftası arşivinden)

Kullanıcı 10.12.2026: fikir listesinde madde 3, *"implement all"*.

Faz 198 kayıt penceresinde 30 dakikada bir kontenjan görüntüsü topluyor
(`kontenjan-arsivi` dalı) ama arayüz bunu kullanmıyordu.

## Ne değişti

* **Arşiv** (`kontenjan_arsivi.py`): her görüntüde `dersler.json` (CRN →
  ders kodu, öğretim üyesi) birikiyor; CRN'ler yıldan yıla değiştiği için
  geçen yılla eşleşme ders koduyla. `ozet.json`a arşivin ilk görüntüsü
  (`ilk`) eklendi.
* `dolma_gecmisi(dizin)`: şube başına `[dakika, bastaDolu, enAzBos]` (dakika:
  ilk görüntüden şubenin dolduğu görüntüye), ders başına `[şube, pencerede
  dolan, başta dolu, medyan dakika, en hızlı]`.
* `gecmis(kok, dönem)`: bu dönem ve geçen yılın aynı dönemi (dönem − 100).
* **Site:** `tools/kontenjan_gecmis_ac.py` dalı `data/kontenjan-arsivi`ye
  açıyor (pages akışında, düşerse yayın sürüyor); `site_kur`
  `kontenjan-gecmis.json` yazıyor (arşiv yoksa dosya yok). **Yerel:**
  `make kontenjan-gecmis` ve `/api/kontenjangecmis`.
* **Kayıt günü listesi:** her satırın altında
  "Bu dönem kayıt açıldıktan sonra 40 dakikada doldu" (ekle-bırakta işe
  yarar) ve "Geçen yıl 4 şubenin 3 tanesi doldu, en hızlısı 2 saatte".
  **Kepler hızlı sırası:** bir saat içinde dolan (ya da başta dolu olan)
  dersler öne alınıyor.

## Sınırlar

* Görüntüler 30 dakikada bir: "ilk 30 dakikada"dan daha kesin değil.
* İlk veri 26 Ocak 2027'de oluşacak. Bahar 2027 ekle-bırakında "bu dönem"
  satırı, Bahar 2028 kaydında "geçen yıl" satırı görünür. O zamana kadar
  arayüzde hiçbir şey değişmiyor.

Test: `tests/test_faz211_dolma_gecmisi.py`. Ekran (uydurma arşivle):
proje dosyalarında `redesign/f211-dolma-gecmisi.png`.
