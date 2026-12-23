# Faz 243 — Bugün

Kullanıcı 22.12.2026: *"can you go all out in the development of this app.
find the weak areas and analyze new features … this app should be all in one
easy to use assistant"*.

## Sorun

Uygulama bütün yıl kayıt aracı gibi açılıyordu: finallere 12 gün kala bile
ilk ekran "Öneri 1–3"tü. Sıradaki ders, sınavlar, teslimler, devamsızlık,
kayıt günü ve mezuniyet durumu 14 görünüme dağılmıştı; hiçbir ekran "şimdi ne
yapmalıyım" sorusuna cevap vermiyordu.

## Değişiklik

Yeni görünüm **Bugün** (`#bugunSection`, `arayuz/js/10b-bugun-ve-asistan.js`):

| Bölüm | Kaynak |
|---|---|
| İlk satır: süren ders, sıradaki ders, final, kayıt günü ya da tatil | program + akademik takvim |
| Bugünün dersleri (bittiyse yarının), yoklama düğmeleri | kayıtlı program, devam takibi |
| Yapılacaklar (en çok 4, her biri tek düğme) | devamsızlık, işaretlenmemiş yoklama, final planı, kayıt, çalışma kartları |
| Yaklaşanlar (en çok 6, 60 gün) | finaller, vize/teslimler, kayıt takvimi, tatiller |
| Durumunuz: GNO, ilerleme, tahmini mezuniyet | motorun mevcut sonuçları |

* **Yalnız kaydedilen program.** Kaydedilmemiş öneri "bugünkü dersleriniz"
  diye gösterilmiyor; yerine "Programınızı kaydedin".
* **Gerçek tarih.** `siradakiDers` 30 gün ileriye bakıyor; tatili ve dönem
  sonunu atlıyor (`siradaki` yalnız haftanın gününe bakıyordu).
* **Kayıt günü kişiye göre.** `kayitGunum`: takvim satırındaki "3. sınıf
  (14:00–17:00)" öğrencinin sınıfıyla eşleşiyor; sınıf bilinmiyorsa bütün
  satırlar yazılıyor.
* **Açılış** (`acilisGorunumu`): kayıtlı programı olana Bugün; programı
  olmayana ve kayıt haftasında herkese haftalık program.
* **Telefonda** alt çubuk: Bugün, Program, Dersler, İlerleme, Daha.
  "Engeller" Daha'nın içinde.
* **Tekrar yok:** kayıtlı programı olanda "Bugünün dersleri" ve "Yaklaşan
  vize ve teslimler" şeritleri haftalık programın altından kalktı.
* Ana ekran kısayolu `?ac=bugun` bu görünümü açıyor.

Yeni veri ya da istek yok; hepsi tarayıcıdaki mevcut veriden.

Ekran: `/mnt/project-files/redesign/f243-bugun-once-sonra.png`.

Test: `tests/test_faz243_bugun.py`, `tools/js/birim/bugun.test.mjs`.
