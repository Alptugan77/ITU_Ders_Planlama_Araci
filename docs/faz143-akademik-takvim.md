# Faz 143 — İTÜ akademik takvimi

**Tarih:** 02.12.2026
**İstek:** "continue improving" — denetim listesinde N3 (akademik takvim).

## Sorun

Araç dönem başını, tatilleri ve final haftasını bilmiyordu:

* takvim dosyası (`.ics`) "önümüzdeki pazartesi"den 15 hafta sayıyor,
  ara tatilde de ders yazıyordu;
* telefondaki "sıradaki ders" satırı tatilde ve final döneminde de ders
  gösteriyordu;
* bahar kayıt tarihleri hiçbir yerde yoktu.

## Kaynak

İTÜ akademik takvimi, 2026-2027 lisans/önlisans tablosu
(takvim.sis.itu.edu.tr, 02.12.2026'da okundu). Tabloda dini bayram satırı
yok; uydurulmadı (2027 Ramazan Bayramı zaten bahar tatiline denk geliyor).
Takvim dışından yalnız sabit resmî tatiller eklendi: 29 Ekim, 23 Nisan.

## Değişiklik

* `AKADEMIK_TAKVIM` (dönem kodu → başlangıç, bitiş, tatiller, final) ve
  `KAYIT_TAKVIMI` (bahar ilanı, sınıf sınıf kayıt günleri, ekle-bırak,
  çekilme). Yeni yıl ilan edilince bir satır eklenir; takvimi olmayan
  dönemde eski davranış ("tarihler tahminidir", 15 hafta) aynen sürer.
* `.ics`: tekrar dönem sonunda biter (`UNTIL`), tatil günleri `EXDATE`
  ile atlanır, başlangıç dönem başı ya da (dönem başladıysa) bu hafta.
* Sıradaki ders: dönem öncesi, tatil, ders sonrası ve final döneminde ders
  yerine takvim cümlesi ("Ara tatil (16–20 Kasım): ders yok").
* Kayıt günü penceresi: bugünden sonraki ilk üç kayıt tarihi, kaynağa
  bağlantıyla.
* Kılavuzdaki "akademik takvim yoktur" cümlesi, hangi dönemlerin bilindiğini
  söyleyen cümleyle değişti.

## Doğrulama

* `tests/test_faz143_akademik_takvim.py`: veri tutarlılığı, `takvimDurumu`
  ve kayıt tarihleri node ile; vitrin öğrencisiyle saat sabitlenerek
  (2 Aralık, 17 Kasım, 5 Ocak) uçtan uca.
* `test_faz25_bc`, `test_faz95_siradaki_ders`, `test_faz96_kilavuz`
  (kılavuz cümlesi güncellendi) geçiyor.
* Ekran: `Claude outputs/f143-akademik-takvim.png`.
