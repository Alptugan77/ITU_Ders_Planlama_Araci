# Faz 300: Kaydedilen program, ders başına bir satır

## Sorun

390 px telefonda kayıtlı sekiz ders 2228 px tutuyordu: her kartta kod, ad, saat ve
"Haftalık çalışma" düğmesi alt altaydı (128 px). Karta basmak bir şey yapmıyordu, kayıt
anı "2026-12-27 01:49" diye yazılıyordu ve İngilizce görünümde bu satır Türkçe kalıyordu.
Izgarada zaten açık olan program için de "Programa yükle" deniyordu.

## Çözüm

| | Önce | Sonra |
|---|---|---|
| Sayfa (telefon, 8 ders) | 2228 px | 1578 px |
| Bir ders | 128 px | 58 px (uzun adda 80 px) |

- Satırın kendisi bir düğme: dersin penceresini açıyor (`addDialog`; ders programdaysa
  kendi penceresi). Çalışma düğmesi satırın sağında.
- `kayitAni`: "Kaydedildi: 27 Aralık 2026, 01:49". Alternatiflerde ve haftalık programın
  yanında da aynı yazı.
- Izgara ile kayıt aynıysa düğme "Programı aç", değilse "Programa yükle".

Testler: `tests/test_faz300_kayitli_program.py`.

## Birlikte denemede bulunanlar

- **Üst çubuk tek satır:** 1200–1366 px'te yeni giriş varken, 1024–1200 px'te her zaman
  "Tema" alt satıra iniyor, sayfa 40 px aşağı kayıyordu (sarma küçülmeden önce geliyor).
  1000 px'ten geniş ekranda artık arama kutusu daralıyor; 1200 px'in altında "Yenilikler"
  yalnız nokta ve sayı.
- **Hoca süzgeci:** Metalurji'de bir şubeye on hoca yazılı; seçim kutusu 1790 px'e açılıp
  sayfayı yana kaydırıyordu. En çok 240 px.
