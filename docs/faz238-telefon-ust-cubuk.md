# Faz 238 — telefonda küçük üst çubuk

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 6).

## Sorun

390 px'te dört yazılı düğme (Ara, Kılavuz, EN, Tema) ad sütununu daraltıyor,
dönem satırı ("HTAE + BLG ÇAP · 2026-2027 Güz") iki satıra sarıyordu.

## Değişiklik (yalnız ≤700 px; masaüstü aynı)

* **Ara** ve **Kılavuz** simge (Phosphor büyüteç ve soru işareti, 44×44).
  Yazı ekran okuyucuda kalıyor: erişilebilir ad görünen adla aynı (Faz 216,
  WCAG 2.5.3). Kılavuz üst çubukta kalıyor (Faz 96).
* **Tema** ve **dil** "⋯" düğmesinin arkasında: açılınca altında iki
  düğmelik küçük bir menü. Seçince ya da dışarı tıklayınca kapanıyor.

| (390×844, vitrin) | Önce | Sonra |
|---|---|---|
| Görünen üst çubuk düğmesi | 4 yazılı | 3 simge |
| Dönem satırı | 2 satır | 1 satır |
| Program kartının tepesi | 312 px | 294 px |

Ekran: `/mnt/project-files/redesign/f238-telefon-ust-cubuk-once-sonra.png`
(sağda menü açık).

Test: `tests/test_faz238_telefon_ust_cubuk.py`. Telefonda dil düğmesine
basan Faz 170 testi ve `tools/ceviri_olcumu.py` önce "⋯"yı açıyor.
