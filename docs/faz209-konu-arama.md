# Faz 209 — Konuya göre ders arama

Kullanıcı 10.12.2026: fikir listesinde madde 1, *"implement all"*.

## Sorun

Faz 196 OBS ders katalog formlarını (tanım ve 14 haftalık konu, TR ve EN)
getirdi ama yalnız bir dersin penceresinde gösteriyordu. Öğrencinin sorusu
çoğu zaman tersi: "makine öğrenmesi işleyen hangi seçmeli var?". Katalog
araması yalnız koda ve ada bakıyordu.

## Çözüm

* `konu_arama.py`: dolu formlardan bir dizin (`k`, kodlar, ad TR/EN, tanım
  TR/EN, haftalar). Gerçek katalogda (katalog-20261210-icerik) 1786 ders,
  4,7 MB JSON, gzip ile ~1,25 MB.
* Yayınlanan site: `site_kur` dizini `ders-icerik/dizin.json` olarak yazıyor;
  sayfa onu yalnız arama penceresi açılınca indiriyor (katalog her açılışta
  indiği için içerik oraya girmiyor, Faz 196). Çevrimdışı katman önceden
  önbelleğe almıyor (`ders-icerik/` dışarıda).
* Yerel sürüm: `/api/konudizin`.
* Arama tarayıcıda (`konuAra`): küçük harf, Türkçe İ/ı, aksansız; her kelime
  dersin bir yerinde geçmeli; puan ad 6, hafta 3, tanım 2. Katlanmış metin
  satır başına bir kez hesaplanıyor (ilk arama ~180 ms, sonrakiler ~5 ms).
* Sonuçlar için `/api/konubilgi`: bu dönem açık şube sayısı (ek sınav
  şubeleri hariç, Faz 111) ve planınızdaki rol (anadal/ÇAP/yandal, havuz
  seçenekleri dahil). Açık derste "Programa ekle" katalog akışını açar.
* Girişler: Araçlar ve ⌘K ("Konuya göre ders ara"), katalog penceresindeki
  "Konuya göre ara" düğmesi, Yenilikler.

Gerçek veriyle: "makine öğrenmesi" 21 ders (MYZ 307, VBA 315, BLG 454…),
"finite element" 15, "kriptografi" 5.

Ekran görüntüsü: proje dosyalarında `redesign/f209-konu-arama.png`.
Test: `tests/test_faz209_konu_arama.py`.
