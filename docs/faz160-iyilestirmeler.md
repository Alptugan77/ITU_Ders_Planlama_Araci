# Faz 160 — üst çubuk logosu, güvenlik, hız, İngilizce kapsamı ve CI iyileştirmeleri

> Aynı numarayı taşıyan başka bir not var: `faz160-olasi-denk.md` (iki ayrı iş;
> numara çakışması 03.12.2026'da paralel çalışmadan). Bu dosya kullanıcının
> doğrudan main'e ittiği iyileştirmeler.

## Üst çubuk ve paylaşım
* **Üst çubuk logosu ([`src/itucap/ui.py`](../src/itucap/ui.py)):**
  `simge_svg_inline()` mevcut tek-kaynak geometriden (`simge_sekli.py`) gömülü
  SVG üretiyor; `make app`, `make ui` ve statik site dış dosya gerekmeden
  `İTÜ DEPAR` başlığının yanında simgeyi gösteriyor.
* **Sosyal paylaşım etiketleri:** `<head>` içine `description`, `og:type`,
  `og:title`, `og:description`, `og:image` (`icon-512.png`) ve `twitter:card`
  eklendi.

## Hız, çalışma zamanı ve İngilizce kapsamı
* **Statik sitede ~687 KB tasarruf ([`tools/site_kur.py`](../tools/site_kur.py)):**
  `_ui_sablonunu_soy()` Pyodide paketine giden `site/itucap/ui.py` dosyasından
  kullanılmayan `_TEMPLATE` gövdesini çıkarıyor (838 KB → 135 KB, %83,9
  küçülme).
* **Akıllı kalıcılık ve yükleyici ([`web/app.js`](../web/app.js)):**
  * Salt-okunur API uçlarında (`server.READ_ONLY_PATHS`) gereksiz IndexedDB
    yazımı atlanıyor.
  * Eşzamanlı Python çağrısından önce tarayıcıya bir kare boyama fırsatı
    veriliyor.
  * `itucap.dil === "en"` seçiliyse statik site açılış/yükleme ekranı da
    İngilizce açılıyor.
  * Service Worker `updatefound` dinleyicisi yeni sürüm/katalog hazır olunca
    yenileme bildirimi gösteriyor (`sw.js`'e `postMessage` eklenmeden).
* **İngilizce arayüz ([`src/itucap/ceviri.py`](../src/itucap/ceviri.py), `ui.py`):**
  Yol haritası, ilerleme, ayarlar, yedekleme ve ders penceresi için çeviri
  kapsamı genişletildi; `DIL_GOZCU` mutasyonları tekilleştirip kendi yazımı
  sırasında gözlemciyi duraklatıyor.

## Güvenlik, CI ve depo hijyeni
* **Yerel sunucu sertleştirme ([`src/itucap/server.py`](../src/itucap/server.py)):**
  * Tüm yanıtlara sıkı `Content-Security-Policy` başlığı eklendi.
  * Hem `GET` hem `POST` isteklerinde `Host` başlığı yalnız yerel makineye
    (`127.0.0.1`, `localhost`, `::1`) kısıtlandı (DNS rebinding savunması).
  * Başlangıçtaki denklik göçü hatası artık sessizce yutulmak yerine `stderr`e
    uyarı yazıyor.
* **CI ve paketleme ([`.github/workflows/test.yml`](../.github/workflows/test.yml), [`pyproject.toml`](../pyproject.toml)):**
  * Tasarım ölçeği (`tasarim_envanteri.py --denetle`) ve kontrast ölçümü
    (`kontrast_olcumu.py`) ile ayrı bir `playwright` tarayıcı testi işi eklendi.
  * `pyproject.toml` içine `icons`, `browser`, `lint` isteğe bağlı bağımlılıkları
    ve `[tool.ruff]` yapılandırması eklendi.
* **Depo temizliği:** 16 MB'lık eski `Claude outputs/` klasörü çıkarılıp
  `.gitignore`'a eklendi; `README.md` dil bilgisi güncellendi;
  `tests/test_faz110_all_plans.py` içindeki kaçak canlı ağ çağrıları (Faz
  147/150 adımları) testte sahtelendi.
