# Faz 195 — daha hızlı CI

09.12.2026 listesinin 7. maddesi. Listede "PR CI'ı ~25 dk" yazıyordu; ölçünce
gerçek tablo farklı çıktı (koşu 48412036019, 09.12.2026):

| İş | Süre | Darboğaz |
|---|---|---|
| test (3.11 / 3.12 / 3.13) | ~1,5 dk | — |
| gizlilik | ~10 sn | — |
| **playwright** | **~11,7 dk** | tarayıcı testleri seri ~10,6 dk |

PR'ın yeşile dönmesi tamamen `playwright` işine bağlıydı.

## Yapılanlar

- **pytest-xdist** (`dev` ekstrası) ve `-n auto`: hem Python matrisi hem
  tarayıcı testleri koşucunun tüm çekirdeklerinde. Her tarayıcı testi kendi
  vitrin sunucusunu (boş port) ve kendi Chromium'unu açtığı için işçiler
  birbirini görmüyor; testlerde değişiklik gerekmedi.
- **pip önbelleği** (`setup-python` `cache: pip`, anahtar `pyproject.toml`).
- **Chromium önbelleği**: `~/.cache/ms-playwright`, anahtar Playwright
  sürümü. İsabet olunca yalnız sistem paketleri kuruluyor (`install-deps`).
- **Eski koşuyu iptal**: aynı PR'a yeni itme gelince önceki koşu duruyor.
  `main`'e itmeler sonuna kadar koşar.
- `make test` artık `-n auto`.

## Ölçüm (bu kapsayıcı, 4 çekirdek; GitHub koşucusu da 4 çekirdek)

| Koşu | Seri | `-n 4` |
|---|---|---|
| Tarayıcı alt kümesi (109 test) | ~10,6 dk (CI) | 2 dk 50 sn |
| Tam paket, tarayıcı testleri dahil | ~12,5 dk | 3 dk 40 sn |

Beklenen PR süresi: ~12 dk → ~4–5 dk. Kesin sayı bu PR'ın kendi CI
koşusunda görülecek.

## Not

Paralel koşuda bir test ancak ortak bir dosyaya yazıyorsa bozulur. Yeni bir
test `data/` ya da repo kökünde dosya üretecekse `tmp_path` kullanmalı.
