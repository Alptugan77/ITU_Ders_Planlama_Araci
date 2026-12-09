# Faz 160 — Olası programda saati bilinmeyen dersin yerine denki

> Aynı numarayı taşıyan başka bir not var: `faz160-iyilestirmeler.md` (iki ayrı iş).

**Tarih:** 03.12.2026
**İstek:** "ders saati bilinmeyenleri denk derslerden bul ve seç yol haritası için"

## Değişiklik

* Faz 158'deki olası haftalık programda, şube saati bilinmeyen bir dersin
  yerine **resmî, tek kaynaklı denklerinden** saati bilinenlerin şubeleri
  aday oluyor (öneri motorundaki "denk ders açık" ile aynı ölçüt; dil
  korunuyor, `rules._dil_yazimlari`). Şubeler yine öğrencinin programlarına
  açık olanlar; meşgul saatler sayılıyor.
* Hangi denkin seçileceğine arama karar veriyor: öbür derslerle çakışmayan.
  Eşit sayıda ders yerleşiyorsa **asıl ders denkten önce** gelir; denk, asıl
  bir dersi yerinden etmiyor.
* Dönemde zaten bulunan ders denk olarak kullanılmıyor.
* Dönüşte `substitutes` (`{course, with}`), seçilen şubede `for` (asıl ders),
  yerleşemeyen derste `triedEquivalents` (denenen denkler).
* Pencere: denk blok kesikli kenarlı ve "X yerine" yazıyor; ızgaranın altında
  "Şube saati bilinmeyen dersin yerine resmî denki yerleştirildi: X → Y" notu
  ve önşartların ayrıca kontrol edilmesi uyarısı; şube listesinde de
  "X yerine (resmî denk)". Çakışma uyarısı denenen denkleri söylüyor.

## Doğrulama

* `tests/test_faz160_olasi_denk.py` (5 test): denkle yerleşme, asıl dersin
  önceliği, dönemdeki dersin denk sayılmaması, denksiz çağrının değişmemesi,
  arayüz bağlantısı.
* Gerçek katalog (HTAE + BLG ÇAP + ECN yandal), 2027-2028 Güz: 8 → 10 ders
  yerleşti (BLG 317E → BBF 302E, BLG 335E → BBF 301E).
* Ekran: `Claude outputs/f160-olasi-denk.png`, `Claude outputs/f160-olasi-denk-telefon.png`
