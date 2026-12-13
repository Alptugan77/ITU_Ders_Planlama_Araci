# Faz 233 — üstte tek bildirim

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 1).

## Sorun

Masaüstünde programın üstünde iki şerit birden duruyordu: "Program hazırdır.
Sonraki adımlar" ve "Yenilikler (26) … Göz at / Tamam, gördüm". Program
kartı 263 px'ten başlıyordu.

## Değişiklik

1. **Tek bildirim kuralı** (masaüstü ve telefon): şerit olan beş bildirim
   (`#sonraki`, `#notSonrasi`, `#yeniDonem`, `#kayitDenetim`, `#yedekHatir`)
   `bildirimserit` sınıfında. İş isteyen üçü (`isli`: notlar işlendi, yeni
   dönem, kayıt denetimi) her zaman görünür; bunlardan biri açıkken
   "Program hazır" ve yedek hatırlatıcı çekiliyor. Yedek hatırlatıcı
   "Program hazır" açıkken de bekliyor. Böylece günlük kullanımda üstte en
   çok bir şerit oluyor ve iş isteyen hiçbir bildirim gizlenmiyor.
2. **Yenilikler şerit değil, düğme.** Üst çubukta noktalı "Yenilikler 26"
   düğmesi (`#yenilikBtn`); yalnız görülmemiş giriş varken. Tıklayınca
   pencere açılıyor ve düğme kayboluyor ("Tamam, gördüm" adımı yok).
   Telefonda yalnız nokta ve sayı. Liste Araçlar'da ve ⌘K'da duruyor.

## Ölçüm (vitrin)

| | Önce | Sonra |
|---|---|---|
| Masaüstü program kartının tepesi (1440×900) | 263 px | 197 px |
| Aynı anda görünen şerit | 2 | 1 |

Telefonda üst çubuk bir düğme kazandığı için program ~17 px aşağıda; Faz 238
(telefonda küçük üst çubuk) bunu geri alıyor.

Ekran: `/mnt/project-files/redesign/f233-tek-bildirim-once-sonra.png`,
`f233-tek-bildirim-telefon.png`.

Test: `tests/test_faz233_tek_bildirim.py`.
