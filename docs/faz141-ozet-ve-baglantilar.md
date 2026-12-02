# Faz 141 — Program özeti sadeleşti, telefonda bağlantı listesi

**Tarih:** 02.12.2026
**İstek:** "Can you start implementing the improvements" — denetim
listesinde I1 (yan sütun metin duvarı) ve I9 (telefonda alt bilgi).

## Ölçülen sorunlar

* Haftalık programın yan sütununda kredi toplamının altında, Kaydet
  düğmesine gelene kadar ~40 satır küçük metin vardı (vitrin öğrencisi,
  1440px). Zorluk kırılımı dört satır sürüyordu.
* "Dönemi hafifletmek için" her öneri için üç satırlık bir cümleydi ve
  "ders sonraki dönemlere kalır" her satırda tekrar ediyordu.
* Telefonda "Yararlı bağlantılar" satırı "İTÜ Helper ↗ (" ile bitiyor,
  "önşart zinciri ↗, program oluşturucu ↗)" sonraki satıra kalıyordu.

## Değişiklik

* Zorluk: görünen tek satır "tahmini dönem zorluğu 6.4/10 (zor)"; kırılım
  ve eski ipucu (`DONEM_ZORLUK_IPUCU`) dokununca açılan bölümde. Ağır dönem
  uyarısı katın dışında, hep görünür. Metin ve sırası aynı; zorluk
  testlerinin hepsi değişmeden geçiyor.
* Hafiflet: ortak cümle başlığın altında bir kez. Her öneri iki satır:
  ders · yeni zorluk · "çıkar" düğmesi (sağda), altında öneri puanı.
* Bağlantılar: parantez kalktı; "İTÜ Helper önşart zinciri" ve "İTÜ Helper
  program oluşturucu" kendi adlarıyla. Telefonda başlık kendi satırında,
  ayraçlar gizli, bağlantılar 44px dokunma listesi (Faz 130 kuralı).

## Doğrulama

`tests/test_faz141_ozet_ve_baglantilar.py`: katlı kırılım ve metin sırası,
ortak cümlenin bir kez geçmesi, bağlantıların parantezsiz olması, yeni CSS
kurallarının yalnız jeton kullanması; vitrinle masaüstü ve telefonda kat
kapalı gelir ve açılınca büyür, bağlantılar taşmaz, telefonda 44px.

Görsel: `Claude outputs/f141-ozet-ve-baglantilar-once-sonra.png`.
