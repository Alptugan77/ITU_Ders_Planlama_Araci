# Faz 205 — Ray grupları ve "İlgili araçlar"

Kullanıcı 10.12.2026: *"can you look into ui and ux to make the features easily
accessible and easy to use"*; plan maddesi 4. Faz 202'nin (Araçlar) üstüne.

## Ray grupları

"PLANLA / DURUM" geliştiricinin sözlüğüydü (C5 ilkesi). Artık işin zamanı:

* **Bu dönem**: haftalık program, alınabilecek / alınamayan dersler, kaydedilen
  program, son değişiklikler, devam, haftalık çalışma, vize ve teslim takvimi.
  "Son değişiklikler" bu dönemin şube/kontenjan değişimi olduğu için buraya
  taşındı.
* **Mezuniyet**: ilerleme, yol haritası, kredi ve not eşikleri, sayılabilecek
  ve denk dersler, başvuru, kademeler.
* Araçlar, Ayar, Yardım aynı.

Telefonun alt çubuğu değişmedi (ilk dört birincil görünüm aynı).

## İlgili araçlar

Öğrenci bir aracı en çok o aracın konusundaki görünümdeyken arıyor. `ARACLAR`
kaydındaki her aracın `yer` listesi var; görünüm açılınca sonuna küçük bir
"İlgili araçlar" satırı ekleniyor (`ilgiliAraclar`), sonunda "Bütün araçlar".
Örnekler: Başvuru → yaz okulu, intibak, Erasmus; Yol haritası → yaz okulu,
W simülatörü, danışman özeti; Takvim → toplu içe aktarma, PDF özet.
Görünümün kendi düğmesini tekrar etmiyor (Başvuru'daki yatay geçiş
simülatörü gibi).

Test: `tests/test_faz205_menu_ve_ilgili_araclar.py`.
