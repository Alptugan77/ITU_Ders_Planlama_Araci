# Faz 220 — Telefonda hız bütçesi (PR'larda)

**Ne:** `.github/workflows/telefon-hizi.yml` her PR'da (src, web, site_kur
değişince) Faz 185'te elle ölçülen üç adımı ölçer ve main'den belirgin
yavaşlamada işi kırmızı yapar.

| Adım | Ne ölçülüyor |
|---|---|
| İlk açılış | Sayfa açılışından konsoldaki `[itucap] hazır` satırına |
| Anadal kaydı | `/api/programs` (HTAE; yoksa ilk lisans programı) + ekranın yeniden çizimi |
| Kayıtlı veriyle açılış | Yeniden yükleme, IndexedDB'den geri yükleme dahil, `hazır`a kadar |
| Dört yarıyılın notlarını kaydetme | `/api/transcript`, planı Türkçe kodlu bölümde (BLG; [Faz 324](faz324-hiz-notlu-ogrenci.md)) |

**Nasıl:** Gerçek katalog (pages.yml gibi en son `katalog-*` sürümü) ve
paketli Pyodide ile hem PR'ın tabanı (`base.sha`) hem PR için statik site
kurulur. `tools/telefon_hizi.py olc` iki siteyi aynı koşucuda, dönüşümlü,
üçer kez ölçer: Chromium, 390×844 telefon görünümü, CDP
`Emulation.setCPUThrottlingRate` 4x, servis işçisi kapalı, yerel olmayan
istekler kesik (ağ süresi dahil değil). Her adımın en iyisi alınır.

**Bütçe:** PR bir adımda main'den **hem %30 hem 2 sn'den** fazla yavaşsa
`rapor` 1 ile çıkar (iş kırmızı, `::error::` satırı). Tablo işin özet
sayfasında; ham ölçümler `telefon-hizi` yapıtında (`hiz.json`).

**Gürültü:** Aynı site iki kez ölçüldüğünde (bu makinede, 2 tur) fark
−1% ile +9% arasıydı (anadal 6,4 → 7,0 sn). Eşik bunun üç katından fazla.

**Yerelde:**

    npm install pyodide@$(python -c "import sys;sys.path.insert(0,'tools');import site_kur;print(site_kur.PYODIDE_VERSION)") --prefix /tmp/pyo
    PYTHONPATH=src python tools/site_kur.py /tmp/pyo/node_modules/pyodide
    python tools/telefon_hizi.py olc --pr site --tekrar 1 --cikti /tmp/hiz.json
    python tools/telefon_hizi.py rapor /tmp/hiz.json

Bir tur ~1 dakika. Bu makinede (4x): ilk açılış ~20 sn, anadal ~6,5 sn,
kayıtlı veriyle açılış ~21 sn.

**Test:** `tests/test_faz220_telefon_hizi.py` (bütçe kuralı, rapor, iş akışı).
