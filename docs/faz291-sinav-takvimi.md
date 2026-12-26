# Faz 291: Sınav takvimi tarihlerinizle açılıyor

## Sorun

Ölçüm: 26.12.2026, 390 px telefon, kayıtlı örnek öğrenci (9 gün sonra ilk final).

- İlk ekran yoğunluk uyarısı ve üç ayrı "Güne git / Haftaya git" düğmesiydi.
- Sekiz alanlı ekleme formu hep açıktı. Telefonda altta durduğu hâlde metin
  "sağdaki formu kullanınız" diyordu.
- Sayfanın en altındaki liste, yedi final varken "kayıt bulunmamaktadır" yazıyordu:
  finaller yalnız ızgarada, 46 px'lik hücrelerde "Güz fi…" diye kesiliyordu.
- Güne ya da süzgece basınca sayfa yeniden çiziliyor, klavye odağı düşüyordu.
- "×" kaydı geri dönüşsüz siliyordu ("Düzenle"nin yanında, telefonda kolay basılıyor).

## Çözüm

- **Önce "Yaklaşan tarihler"**: finaller ve öğrencinin yazdıkları gün gün, saat
  sırasıyla (`tkAjandaOgeleri`, `tkAjandaHTML`). Aynı güne düşenler, saati çakışan
  finaller ve yoğun haftalar yanında yazıyor.
- Tarihler Faz 171'deki gibi GG/AA/YYYY; yanına haftanın günü eklendi.
- **Form pencerede** (`tkFormDialog`): "+ Tarih ekle", "+ Bu güne ekle", "Düzenle".
- Süzgeçler kapalı "Süz" kutusunda; "Final" türü de seçilebiliyor.
- Telefonda ızgara hücresi yazı yerine renk çizgisi gösteriyor; güne basınca ayrıntı
  altında çıkıyor.
- Silme ve "tamamlandı" sonrasında bildirimde **"Geri al"** var (`say2(metin, geri)`).
  Bildirim telefonda alt çubuğun üstüne taşındı.
- Yeniden çizimde odak basılan düğmede kalıyor.

## Sınırlar

Final kayıtları OBS'den geliyor; düzenlenmiyor ve silinmiyor. Kayıt biçimi aynı:
yedekler, `.ics` ve soru kutusundan eklenenler etkilenmedi.

Testler: `tests/test_faz291_sinav_takvimi.py`.
