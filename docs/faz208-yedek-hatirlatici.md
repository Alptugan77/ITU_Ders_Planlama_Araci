# Faz 208 — Yedek hatırlatıcı

Kullanıcı 10.12.2026: fikir listesinde madde 4, *"implement all"*.

## Sorun

Web sürümünde transkript, bölüm, kaydedilen program, devam ve takvim yalnız
bu tarayıcının deposunda (Faz 54). Tarayıcı verisi silinince ya da Safari 7
gün girilmeyen sitenin deposunu temizleyince hepsi gidiyor. Yedek düğmesi
Ayar'da duruyordu ama hiçbir şey hatırlatmıyordu.

## Kural

`yedekHatirlatmaDurumu` (saf işlev, testi node ile):

| Durum | Şerit |
|---|---|
| Transkriptte ders yok | yok |
| Hiç yedek yok | "Verilerinizin yedeği yok" |
| Son yedekten sonra ders sayısı değişti | "Son yedekten sonra dersleriniz değişti" |
| Son yedek 30 günden eski | "Son yedek N gün önce" |
| "Sonra hatırlat" | 7 gün sessiz |

Kayıtlar `localStorage`: `itucap.sonYedek` (ISO), `itucap.sonYedekDers`,
`itucap.yedekErtele`. Üçü yedeğe girmiyor: yüklenen bir yedek "yedek alındı"
anlamına gelmemeli. `app.js` tam yedek indirilince `itucap-yedek-indi`
olayını yayıyor; arayüz zamanı ve ders sayısını kaydediyor. Böylece Ayar'daki
düğme, yedek yükleme penceresindeki "önce mevcut verileri indir" ve şeridin
kendi düğmesi aynı yoldan sayılıyor.

## Nerede, ne zaman

* Yalnız sitede (`siteMi()`); yerel sürümde veri `data/` altında.
* Kurulum kartı, yenilikler, yeni dönem, notlar işlendi ve kayıt denetimi
  şeritlerinden biri görünürken gösterilmiyor (Faz 203: tek bildirim).
  Telefonda programda "Program hazır" görünürken de bekliyor.
* Tek satır; telefonda açıklama yalnız ekran okuyucuda (yenilikler gibi).
* Vitrin (`make app`) site değil, bu yüzden Faz 137/203 ölçümleri değişmiyor.

Test: `tests/test_faz208_yedek_hatirlatici.py`.
