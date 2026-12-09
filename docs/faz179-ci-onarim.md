# Faz 179 — main'in kırmızı testleri

PR #68 (Faz 176–178) birleştikten sonra (06.12.2026) `test` iş akışı main'de
kırmızıydı. Beş kusur; ikisi CI'da görünmüyordu çünkü günün saatine bağlıydı:

| Test | Ne kırılmıştı | Düzeltme |
|---|---|---|
| `test_faz52_yukleme::test_YUKLEYICIDEN_ONCE_az_bayt` | Yükleyiciden önce 151 KB iniyordu (sınır 150 KB). | `site_kur._css_kucult`: `<head>` CSS'inde satır başı girintisi de atılıyor, yükleyicinin kendi `<style>`'ı da yorumsuz iniyor. 150,8 KB → 148,0 KB. |
| `test_faz50_telefon::test_UCTAN_UCA_telefon` | Haftalık çalışmanın (Faz 178) "materyal türü" seçicisi telefonda 28px'ti (taban 34px). | Telefonda `.calismaeklebar select, input` en az 44px. |
| `test_faz71_not_senaryosu::test_UCTAN_UCA_vitrin` | 390px'te Kredi ve not eşikleri sayfası yana taşıyordu (409px ve 416px): dönem içi puan tablosu (Faz 172) ve "staj kredisi (≥30 kr) sağlanıyor" çipi (Faz 177). | Telefonda `.dptablo` hücreleri ve sayı kutuları daraldı; `.ingdetay .chip` satır kırabiliyor. |
| `test_faz178_haftalik_calisma::test_canli_vitrin_haftalik_calisma` | **Saate bağlı**: dönem içinde yalnız bu haftanın kartı açık geliyor; test kapalı 1. haftaya tıklıyordu. CI'da da kırılacaktı. | Test 1. haftayı kendisi açıyor (davranış doğru, test takvime bağlıydı). |
| `test_faz162_ingilizce::test_UCTAN_UCA_ingilizce_ekranda_turkce_kalmiyor` | **Saate bağlı**: ders saatinde açılınca İngilizce ekranda "(1 sa 22 dk sonra)" ve "Devam durumu ve bugünkü dersler" Türkçe kalıyordu. CI gece koştuğunda görünmüyordu. | `ceviri.py`'ye üç kalıp ve bir sözcük. |

## Doğrulama

- Beş testin beşi yerelde yeşil; tam takım: 2112 geçti, yalnız Faz 178 testi kırmızıydı (main'de de), o da düzeltildi.
- `ruff check src tools tests`, `tools/tasarim_envanteri.py --denetle` (0).

## Not

Yükleyiciden önceki baytın ~140 KB'ı `<head>` CSS'i. Her yeni özellik buraya
CSS ekliyor; sınır yine yaklaşacak. Kalıcı çözüm `ui.py`'nin bölünmesi ve
görünüme özgü CSS'in yükleyiciden sonraya alınması (bkz. Faz 18x).
