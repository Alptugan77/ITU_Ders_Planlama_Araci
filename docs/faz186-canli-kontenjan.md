# Faz 186 — Canlı kontenjan (statik site)

## Sorun

Site kataloğu dönem başında yayımlanıyor (Faz 180 ile kayıt mevsiminde
günde bir). Kayıt günü kontenjan dakikalar içinde değişiyor; sitenin
söyleyebildiği tek şey "güncel kontenjan OBS Ders Programı'ndadır" idi.

## Kaynak

itu-helper `lessons.psv`'yi OBS Ders Programı'ndan **5 dakikada bir**
tazeliyor (`itu-helper/data-updater`, `refresh_lessons.yml`, cron
`4/5 2/1 * * *`, UTC 02:00–23:59). Dosya
`https://raw.githubusercontent.com/itu-helper/data/main/lessons.psv`
adresinde, `Access-Control-Allow-Origin: *` ve `max-age=300` ile
sunuluyor (~860 KB). Tarayıcı dosyayı doğrudan alabiliyor: sunucu, GitHub
Actions işi ya da OBS'ye istek gerekmiyor.

## Ne yapıldı

- Şeritteki "Site dönem başında güncellenir" notunun yanına
  **"güncel kontenjanı al"** düğmesi (yalnız statik sitede). Kayıt
  haftasında (`KAYIT_TAKVIMI`'ndeki kayıt ve ekle-bırak günleri, bir gün
  öncesinden) düğme dolu ve "Kayıt haftası: güncel kontenjanı al" yazıyor.
- İstek yalnız düğmeye basınca gidiyor (`credentials: "omit"`,
  `referrerPolicy: "no-referrer"`). Yalnız dosya indiriliyor; notlar ve plan
  hiçbir yere gitmiyor.
- Motor (`canli_kontenjan.uygula`, `/api/kontenjan/canli`) YALNIZ
  kontenjan ve yazılan sayısını katalogdaki şubelere yazıyor ve damgayı
  yeniliyor; saat, derslik, hoca değişmiyor.
- **Başka dönem koruması**: katalogdaki CRN'lerin yarısından azı dosyada
  varsa hiçbir şey yazılmıyor ve "itu-helper verisi başka bir döneme
  aittir" deniyor (itu-helper yeni döneme geçtiğinde).
- Bildirim programdaki şubeleri adıyla söylüyor: "programınızda yer açıldı:
  BLG 223E", "programınızda dolan: …".
- Veri yaşı şeridi artık **Türkiye saatiyle** (UTC+3) yazıyor; tarayıcıdaki
  Python'un saat dilimi UTC olduğu için önce 3 saat geri görünüyordu.
- Katalog cihazda saklanmadığı için canlı sayı bir sonraki açılışta
  yayımlanan kataloğa döner; düğmeye yeniden basılır.

## Gerçek veriyle

Statik site (Pyodide) yerelde kuruldu, 202710 kataloğu (05.10.2026):
düğmeye basınca 0,6 sn'de 3604 ortak şubenin 2300'ünde sayı değişti
(184 şubede yer açıldı, 192 şube doldu; 65 günlük fark).

Test: `tests/test_faz186_canli_kontenjan.py`. Ekran:
`/mnt/project-files/redesign/f186-kontenjan-once.png`, `…-sonra.png`.
