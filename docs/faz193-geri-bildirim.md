# Faz 193 — hata bildir / öneri gönder

Liste (09.12.2026), madde 5. Bir hata ancak kullanıcı geliştiriciyi bulursa
duyuluyordu.

## Ne yapıldı

* Altbilgide **Hata bildir / öneri gönder** düğmesi ve Ctrl+K paletinde aynı ad.
* Pencere: tür (hata / öneri), açıklama, "Gönderilecek metin" önizlemesi,
  **GitHub'da bildir** (aracın deposunda önceden doldurulmuş yeni issue;
  adres `config.DIS_BAGLANTILAR["geriBildirim"]`) ve **Metni kopyala**.
* Teşhis (otomatik): kip (site / yerel), dönem, katalog tarihi, açık görünüm,
  dil, tema, ekran boyutu, tarayıcı ve **son 5 JavaScript hatası** (ileti +
  dosya adı + satır; adresin sorgu kısmı atılıyor). Hatalar yalnız bellekte,
  en çok 10 tane (`JS_HATALARI`).
* **Kişisel veri yok:** not, transkript, ders, CRN, plan, devam, takvim teşhise
  girmiyor (test bunu `geriBildirimTeshis` kaynağında arıyor). Pencere
  bildirimin herkese açık olduğunu ve ad/numara yazılmamasını söylüyor.
* GitHub adresi ~8 KB'ta kesildiği için gövde 6000 karakterde kırpılıyor;
  kopyalanan metin tam.

## Test

`tests/test_faz193_geri_bildirim.py`.
