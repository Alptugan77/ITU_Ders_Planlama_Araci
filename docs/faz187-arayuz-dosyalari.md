# Faz 187 — Arayüz dosyaları (ui.py bölündü)

## Sorun

`src/itucap/ui.py` 22 bin satırdı (1,17 MB): ~2 700 satır Python, ~2 900
satır CSS ve ~15 800 satır JavaScript tek bir Python dizgesinin
(`_TEMPLATE = r"""…"""`) içindeydi. Editör renklendirmesi, JS/CSS
denetçileri ve okunur bir git farkı yoktu; her arayüz değişikliği dev bir
Python dosyasında yapılıyordu.

## Ne yapıldı

- `src/itucap/arayuz/stil.css` — şablonun `<style>` bloğu, olduğu gibi.
- `src/itucap/arayuz/uygulama.js` — ana `<script>` bloğu, olduğu gibi.
- `ui.py`'de şablon kaldı; içinde `__STIL_CSS__` ve `__UYGULAMA_JS__` yer
  tutucuları var. Modül yüklenirken dosyalar yerine konuyor. **Üretilen
  HTML baytı baytına aynı** (bölmeden önceki şablonla karşılaştırıldı).
- `ui.kaynak()`: `ui.py` + CSS + JS'i eski tek dosya düzeninde birleştiriyor.
  Sayfanın kaynağını tek metin olarak okuyan 120'den fazla test dosyası ve
  `tools/tasarim_envanteri.py` artık bunu okuyor (`Path(UI.__file__)
  .read_text()` yerine). Sıralama denetimleri ("işlev `</script>`ten önce",
  "kural katmanın içinde") olduğu gibi çalışıyor.
- `pyproject.toml` paket verisine `arayuz/*.css`, `arayuz/*.js` eklendi.
- Statik site: `tools/site_kur.py` Pyodide'a giden `ui.py`'den şablonu
  zaten söküyordu; `arayuz/` siteye kopyalanmıyor, modül yer tutucu yoksa
  dosyalara dokunmuyor.

## Çalışma kuralı

- Arayüz CSS'i → `arayuz/stil.css`, JS → `arayuz/uygulama.js`,
  HTML iskeleti ve sayfa verisi → `ui.py`.
- Kaynağı metin olarak denetleyen yeni testler `UI.kaynak()` okumalı.
- Faz 134 katman kuralları, `tasarim_envanteri.py --denetle`,
  `ceviri_olcumu.py --denetle` aynen geçerli.

Test: `tests/test_faz187_arayuz_dosyalari.py` (şablon dosyalardan kuruluyor,
`kaynak()` tek metin, site soyma, `node --check`).

## Açık dallar ve yeniden tabanlama

Bölünmeden önce açılmış bir dal `ui.py` şablonunu (CSS/JS) değiştiriyorsa
birleşmeden sonra çakışır. Bölme mekanik olduğu için yeniden yapılabilir:

1. Dalı bölünmeden önceki `main`'e göre birleştir (ya da bu dalı en son birleştir).
2. `python tools/arayuz_bol.py` — `ui.py`'deki şablon gövdesini yeniden
   `arayuz/`'a yazar, testlerdeki okuma kalıplarını `UI.kaynak()`e çevirir.
   Zaten bölünmüşse hiçbir şey yapmaz.
3. `ruff check --fix tests` (kullanılmayan `pathlib`/`inspect` içe aktarmaları).
