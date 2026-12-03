# Faz 163 — Kaydedilen programın denetimi

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 2. maddesi: yeni şubeler
gelince (Bahar ~Ocak 2027) ve kayıt haftasında veri her gün tazelenirken
kaydedilen programın bozulup bozulmadığını söylemek.

## Önce ne oluyordu

Kaydedilen program yalnız (ders, CRN) çiftleriydi. Şube kaldırılınca kart
"şube bu dönemin verisinde bulunmamaktadır" diyordu ve "Programa yükle" o
dersi SESSİZCE düşürüyordu. Saat ya da derslik değişimi, dolan kontenjan,
güncel saatlerle doğan çakışma ve başka derse geçen CRN hiç söylenmiyordu.

## Değişiklik

* **Kayıt anındaki saatler saklanıyor** (`saved_pick.slots`,
  `saved_alt.slots`; `db.ADDED_COLUMNS` ile göç, eski satırlar boş kalır).
* **`kayit_denetimi.denetle`** güncel katalogla karşılaştırıyor: `yok`,
  `baska_ders` (dil eşi sorun sayılmaz: BLG 223 ↔ BLG 223E), `saat` (yalnız
  saklı saat varsa — eski kayıtta iddia edilmez), `dolu`, `cakisma`.
  Sonuç `savedCheck` olarak her durum yanıtında.
* **Arayüz:** sorun varsa sayfanın üstünde "Kaydedilen programda N ders
  değişti" notu; her ders için sorun(lar) ve **programınıza sığan şube**
  düğmeleri (aynı dersin boş yeri olan, programın kalanıyla ve meşgul
  saatlerle çakışmayan şubesi; adaylardan, yani bölüm kısıtından geçmiş).
  Tek tık kaydedilen programda CRN'i değiştirir; öbür derslerin kayıt
  anındaki saatleri korunur (`saatleriKoru`), uyarıları silinmez. Kaydedilen
  program kartlarında da aynı satırlar; alternatif programların özetinde
  "saati değişen".
* İngilizce karşılıkları sözlükte.

## Doğrulama

`tests/test_faz163_kayitli_denetim.py`: beş sorun türü, çakışma, dil eşi,
saklı saat yokken sessizlik, göç ve site motoru; vitrinde uçtan uca (kayıt →
katalogda şube silme, saat kaydırma, kontenjan doldurma → `savedCheck`) ve
tarayıcıda not, değiştirme düğmesi, değişimden sonra öbür uyarının durması
ve İngilizce.
Görsel: `/mnt/project-files/redesign/f163-kayitli-denetim*.png`.
