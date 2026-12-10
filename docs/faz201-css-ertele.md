# Faz 201 — yükleyiciden önceki CSS bütçesi

Faz 52 yayınlanan sitede yükleyiciden (`#yukleniyor`) önce inen baytı 150 KB
ile sınırladı (`tests/test_faz52_yukleme.py`). 09.12.2026'da ana dal
**149,1 KB**'tı; 09.12.2026 listesinin açık PR'ları (Faz 189, 193, 194, 196,
197) birlikte ~3,8 KB stil ekliyor. Her biri tek başına geçiyordu, ikisi
birleşince ana dal kırmızıya dönecekti.

## Çözüm

`stil.css`'e bir sınır kuralı kondu (`#cssErteleSiniri{--ertele:1}`, Faz 175
stillerinin başı). `tools/site_kur.py` `kabuk()` sınırdan sonrasını
`<head>`'den çıkarıp yükleyicinin ve `app.js`in hemen arkasına
`<style id="ertelenmisStil">` olarak koyuyor.

- Gövdedeki `<style>` kendinden sonraki içerikten önce işleniyor; arayüzün
  bütün işaretlemesi yükleyiciden sonra geldiği için stilsiz görünme yok.
- Kuralların sırası aynı, yani öncelik değişmedi.
- Yalnız yayınlanan site etkileniyor; `make app` / `make ui` aynı.

Ölçüm: yükleyiciden önce 149,1 KB → **132,2 KB** (16,9 KB ertelendi).

## Kural

Yeni özellik stilleri sınırın **altına** eklenir. Sınırın üstü ilk boyamada
görünen kabuk içindir.
