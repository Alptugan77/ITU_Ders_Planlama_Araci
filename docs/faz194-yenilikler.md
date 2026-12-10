# Faz 194 — "Yenilikler"

Liste (09.12.2026), madde 6. Bir haftada ~40 özellik eklendi; geri dönen
öğrenci yeni araçları ancak rastlarsa buluyordu.

## Ne yapıldı

* `YENILIKLER` (arayüz JS'i): tarih, Faz, başlık, kısa açıklama ve `ac`
  (görünüm kimliği ya da pencere işlevinin adı). **En yeni üstte.**
* Programın üstünde şerit: "Yenilikler (N)", ilk üç başlık, **Göz at** ve
  **Tamam, gördüm**. Pencerede bütün girişler, yeni olanlar işaretli, her
  satırda **Aç**. Ctrl+K paletinde "Yenilikler".
* `itucap.yenilikGoruldu` = görülen en yeni tarih. Yeni kullanıcı (kurulum
  kartı) şeridi görmüyor; anahtarı olmayan eski kullanıcı son 30 günü görüyor.
  Yeni dönem kartı açıkken şerit yok (ikisi yarışmasın).

## Kural

Kullanıcının göreceği bir özellik ekleyen PR, `YENILIKLER`in başına bir giriş
ve `ceviri.py`ye İngilizce karşılığını ekler (test her girişin çevirisini
arıyor).

## Test

`tests/test_faz194_yenilikler.py`.
