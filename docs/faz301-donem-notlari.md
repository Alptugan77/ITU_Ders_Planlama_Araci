# Faz 301: Notlarınız açıklandıkça tek pencerede

## Sorun

Ocak ayının provası yapıldı: gerçek katalogla site kuruldu, saat 27 Aralık'tan 1 Şubat'a
kadar yürütüldü, 4 Ocak'ta katalog bahara geçirildi. Notların açıklandığı hafta (18–20 Ocak):

- Bugün, katalog bahara geçtiyse "9 dersin notu girilmedi" deyip transkript PDF'i istiyordu;
  katalog henüz güzdeyse notlara dair hiçbir şey yazmıyordu.
- Elle girmek Program sayfasındaki kartın içinde katlı bir listeydi.
- Soru kutusu "notlarım açıklandı", "hangi notlarım eksik" sorularını tanımıyordu.
- Notlar teker teker açıklanıyor; her birinin GNO'ya etkisi ancak kaydedince görülüyordu.

## Çözüm: "Dönem notlarınız" (`10r-donem-notlari.js`)

- Dönemin dersleri alt alta, yanında not seçimi. Seçtikçe pencerenin altında dönem
  ortalaması, GNO (önce → sonra), varsa ÇAP ortalaması, geçilen eşikler ve kredi sınırı.
- Kaydedince ne değiştiği aynı pencerede (motorun `notFarki` özeti) ve sıradaki adım:
  kalan notlar, sonraki yarıyıla geçiş, yeni dönemin programı ya da yol haritası. "Geri al"
  önceki kayda dönüyor.
- Hangi dönem: önceki dönemin kayıtlı programı duruyorsa o, yoksa aktif dönem. Transkriptte
  "devam ediyor" görünen dersler de listede.
- Bugün'deki satır, öğrencinin son finali geçince ya da finaller bitince çıkıyor
  (`notZamani`); katalogun hangi dönemde olduğu fark etmiyor.
- Kapılar: Bugün, Program sayfasındaki yeni dönem kartı, not senaryosu, "geçilmiş sayılıyor"
  notu, araçlar ve soru kutusu ("notlarım açıklandı", "dönem ortalamam kaç",
  "BLG 223E notum kaç").

Önizleme `POL.gpa` ile aynı kuralı kullanıyor: kredisiz ders ve BL/BZ/M/T/E ortalamaya
girmez, tekrar edilen derste eski not düşülür, notu bilinmeyen ders varken GNO "bilinmiyor".

Testler: `tests/test_faz301_donem_notlari.py`.
