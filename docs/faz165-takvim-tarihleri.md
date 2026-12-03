# Faz 165 — Takvim dosyasında kayıt ve akademik takvim günleri

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 5. maddesi.

## Önce ne oluyordu

Faz 143'ten beri `.ics` dosyasındaki haftalık dersler dönem tarihlerine
bağlı (dönem sonunda biter, tatiller `EXDATE`). Faz 150 finalleri gerçek
tarihleriyle ekliyor. Ama kayıt günleri, ekle-bırak ve dersten çekilmenin
son günleri yalnız "Kayıt günü" penceresinde yazıyordu; telefonun takviminde
yoktu.

## Değişiklik

* `icsTakvimOlaylari(bugun, sat)`: `AKADEMIK_TAKVIM` ve `KAYIT_TAKVIMI`'nden
  **bugünden sonraki** günler tüm gün olayı (`DTSTART;VALUE=DATE`,
  `TRANSP:TRANSPARENT`) olarak ekleniyor: derslerin ilk ve son günü,
  tatiller "(ders yok)", final dönemi, ders programı ilanı, kayıt günleri,
  ekle-bırak, dersten çekilme.
* Kayıt takvimi olaylarında `VALARM` (bir gün önce 09:00).
* UID'ler kararlı (`takvim-<tür>-<dönem>-<tarih>@itucap`): dosya yeniden
  içe aktarılınca takvim uygulaması olayı çoğaltmıyor, güncelliyor.
* Yeni metinlerin İngilizcesi `ceviri.py`'de; daha önce ekranda hiç
  görünmeyen üç kayıt satırı da (yeniden açık, ekle-bırak, çekilme).

## Test

`tests/test_faz165_takvim_tarihleri.py`: 2 Aralık 2026'da geçmiş tatil yok,
Güz son günü ve finaller, Bahar başı, ekle-bırak `DTEND` ertesi gün
(dahil değil), yalnız kayıt olaylarında alarm, İngilizce dosya.
