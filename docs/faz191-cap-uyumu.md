# Faz 191 — ÇAP/yandal seçiminde "bu dönem uyan" dersler

Liste (09.12.2026), madde 3: "hangi ÇAP ya da yandal bana uyar". Başvuru
penceresi zaten programları **sayılan derse** (Faz 12) ve **tahmini ÇAP
bitişine** (Faz 59) göre sıralıyordu. Eksik olan bugünün sorusuydu: *bu
programın derslerinden bu dönem kaç tanesini, şimdiki haftamı bozmadan
alabilirdim?*

## Ne yapıldı

* `basvuru.bu_donem_uyumu(con, ucon, student_id, plan_ids, dolu, bu)` — plan
  başına: `acik` (bu dönem şubesi olan, henüz başarılmamış ders slotu),
  `uyan` (açık + önşartı sağlanıyor + en az bir şubesi `dolu` saatlerle
  çakışmıyor), `saatsiz`, `onsartEngelli`, `onsartBilinmiyor`, `ornek`.
  Tek sorgu; 202710 kataloğunda 24 ÇAP planı ~0,07 sn.
* Uç `/api/basvuruuyum` (salt okunur).
* Başvuru penceresinde ÇAP ve yandal tablosuna **Bu dönem uyan** sütunu
  (`uyan / açık`, örnek dersler, önşart notu) ve "Bu dönem uyana göre sırala".
  Sıralama düğmeleri artık üç seçenekli (sayılan ders / uyan / bitiş).
  Girdi: ızgaradaki programın buluşmaları + meşgul bloklar; programda zaten
  olan ders sayılmıyor.

## Bilerek dışarıda

* Havuz (seçmeli) slotları: hangi dersin sayılacağı programdan programa
  değişiyor (Faz 12'nin kalan kredi kararıyla aynı gerekçe).
* Kontenjan ve şube program kısıtı (`lesson_allowed_program`): ÇAP'a
  kabulden sonra değişebilir.
* Önşartı çözülemeyen ders "uyan" sayılmıyor, ayrıca sayılıyor.

Gerçek katalogda (BLG anadalı, 9 dersi geçmiş örnek öğrenci, pazartesi ve
çarşamba sabahı dolu): MAT ÇAP 11 açık dersten 6'sı uyuyor, 4'ünün önşartı
eksik; FIZ 12'den 3'ü.

## Test

`tests/test_faz191_cap_uyumu.py`.
