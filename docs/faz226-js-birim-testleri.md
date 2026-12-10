# Faz 226 — JS birim testleri (node:test + jsdom)

Arayüzün hesap yapan küçük işlevleri (saat girişi, dönem puanı, ring
seferleri, ortak boş saat, konu araması…) artık **saniyeler içinde**
sınanıyor. Eskiden yalnız Playwright tarayıcı testleri vardı (CI'da
dakikalar); onlar yerinde, bunlar önlerinde ilk süzgeç.

    npm ci --prefix tools/js       # bir kez (jsdom 31.1.0 eklendi)
    python tools/js_birim.py       # ~3 sn

## Nasıl

* `tools/js_birim.py` sayfayı statik sitedeki gibi verisiz kabuk olarak
  kuruyor (`ui.render({}, deferred=True)`, `boot()` yok) ve
  `tools/js/.birlesik/sayfa.html`e yazıyor (gitignore'da).
* `tools/js/birim/sayfa.mjs` o HTML'i jsdom'da açıyor; sayfanın kendi
  `<script>`'leri koşuyor. Ağ, Pyodide, `matchMedia`, gözlemciler boş taklit.
* Testler işlevleri `w.ad(...)`, üst düzey `const`ları `w.eval("AD")` ile
  çağırıyor. jsdom'un nesneleri başka bir realm'den: karşılaştırmadan önce
  `duz()` (JSON gidiş-dönüş).
* **`yukleme.test.mjs`** sayfa betiğinin hatasız yüklendiğini de denetliyor:
  ESLint'in göremediği üst düzey çalışma zamanı hataları (TDZ, olmayan
  öğeye `addEventListener`) burada patlar.

## Dosyalar

| Dosya | Ne sınıyor |
|---|---|
| `yukleme.test.mjs` | betikler hatasız, temel işlevler tanımlı |
| `yardimcilar.test.mjs` | `esc`, `hhmm`, saat girişi, kalan gün, kısayol adresi, konu araması |
| `donem-puani.test.mjs` | Faz 172: finalden gereken, 100 üstü, baraj, tahmini harf |
| `ring-ve-bos-saat.test.mjs` | Faz 223 ring seferleri, Faz 142 ortak boş saatler |

Yeni bir saf işlev yazınca buraya bir test eklemek yeterli; CI'da `js`
işinde ESLint/tsc'den sonra koşuyor. `tests/test_faz226_js_birim.py`
jsdom kuruluysa (yerelde) aynı testleri pytest'ten de çalıştırıyor.
