# Faz 190 — arayüz JavaScript'ine ESLint ve tsc

Liste (09.12.2026), madde 2. Faz 187'den beri arayüz JS'i gerçek bir dosya
(`src/itucap/arayuz/uygulama.js`, ~16 000 satır) ama hiçbir denetçi ona
bakmıyordu. Bir hafta içinde ~40 özellik eklendi; bir kısmı doğrudan main'e.

## Ne yapıldı

* `tools/js/`: sabitlenmiş `eslint`, `globals`, `typescript` (`package.json` +
  `package-lock.json`; `node_modules` git'te değil).
* `tools/js/eslint.config.mjs`: yalnız hata sınıfları (tanımsız ad, yinelenen
  anahtar/case, `const`a atama, erişilemeyen kod, `NaN` karşılaştırması…).
  `uygulama.js`, `web/app.js`, `web/sw.js` → **sıfır hata**.
* `src/itucap/arayuz/tsconfig.json` + `tipler/genel.d.ts`: `tsc --checkJs`.
  `d.ts` şablon yer tutucularını (`__DATA__`…) ve statik site köprülerini
  bildiriyor, `EventTarget`/`Element` üyelerini gevşetiyor (kod
  `ev.target.closest(...)` kullanıyor; 100'den fazla gürültü hatası).
* Kalan 35 tsc uyarısı (çoğu `forEach` içinde `never`e daralan tür, sayı/dizge
  karışımı) **taban**da: `tools/js/tsc-taban.json`. Satır numarasından bağımsız
  imza (`TS kodu: ileti`) başına sayı tutuluyor; yeni imza ya da artan sayı
  denetimi kırıyor. Uyarı düzeltilince `python tools/js_denetimi.py --taban`.
* `tools/js_denetimi.py`, `make js`, CI'da `js` işi (Node 22, ~1 dk).

## Bulunan hata

`olasiProgramDialog` hatayı `say2(err.message, true)` ile bildiriyordu;
`say2` tek bağımsız değişken alıyor, yani bildirim "hata:" demiyordu. Artık
`hataBildir(null, err)`.

## Test

`tests/test_faz190_js_denetimi.py` (denetçiler kuruluysa denetimi de çalıştırır).
