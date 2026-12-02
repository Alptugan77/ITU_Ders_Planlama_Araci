# Faz 144 — Yeni dönem şubesi izleyicisi

**Tarih:** 02.12.2026
**İstek:** "continue to add improvements" — denetim listesinde N2 (bahar
verisi izleyicisi; W2'yi kapatır).

## Sorun

Yayındaki katalog 05.10.2026'da çekilmiş güz şubeleriyle duruyor. Bahar
şubeleri (İTÜ takvimine göre 04.01.2027'de ilan) siteye ancak biri kendi
makinesinde `make refresh` çalıştırıp sürüm yüklerse ulaşıyordu.

## Karar ölçüsü

itu-helper `lessons.psv` ile katalogtaki `lesson` tablosunun (CRN, ders
kodu) çiftlerinin Jaccard benzerliği. Aynı dönem içindeki güncellemeler
çiftleri korur (02.12.2026 ölçümü: 3739 / 3900 şube, benzerlik 0.893). Yeni
dönemde CRN'ler yeniden dağıtılır ve ders karması değişir. Eşik 0.5; 1000
şubeden az bir dosya yarım sayılır ve yayınlanmaz.

Dönem kodu tarihten değil katalogdan türetilir (`sonraki_donem`): Ocak bir
geçiş ayı ve `config.donem_kodu_tarihten` o ay için boş döner.

## Değişiklik

* `itucap/donem_izleyici.py`: saf karar fonksiyonları.
* `pipeline donem-izle [--offline]`: JSON karar; Actions'ta `GITHUB_OUTPUT`.
* `pipeline refresh --term KOD`: şubelere verilen dönem kodu tarihten önce
  gelir. Dönem değişirse eski final takvimi silinir (CRN'ler yeni dönemde
  başka derslere ait).
* `.github/workflows/donem-izle.yml`: her gün 08:17; yeni dönemse
  `refresh --skip-obs --offline --term` (OBS planları, denklikler, not
  dağılımları katalogdan aynen), kalite hatası yoksa `katalog-YYYYMMDD`
  sürümü ve `pages` akışı. Elle çalıştırmada `kuru` varsayılan açık.

## Doğrulama

* `tests/test_faz144_donem_izleyici.py`: dönem kodu, karar (aynı dönem,
  yeni dönem, yarım dosya, belirsiz dönem), CLI çıktısı ve `GITHUB_OUTPUT`,
  final silme, akış dosyasının izinleri ve `run:` içinde ifade olmaması.
* Yerelde gerçek katalogla: `donem-izle` → aynı dönem (0.893);
  `refresh --skip-obs --offline --term 202720` → 3739 şube 202720 olarak,
  plan sayısı korunuyor (1673 → 1676, itu-helper sentetikleri), kalite
  denetimi 0 hata.
