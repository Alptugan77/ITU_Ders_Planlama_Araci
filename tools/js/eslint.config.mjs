// Faz 190 — arayüz JavaScript'i için ESLint. Yalnız gerçek hata sınıfları
// (tanımsız ad, yinelenen anahtar, erişilemeyen kod…); biçim kuralı yok.
import globals from "globals";

const hatalar = {
  "no-undef": "error",
  "no-dupe-keys": "error",
  "no-dupe-args": "error",
  "no-dupe-else-if": "error",
  "no-duplicate-case": "error",
  "no-redeclare": "error",
  "no-const-assign": "error",
  "no-func-assign": "error",
  "no-unreachable": "error",
  "no-self-assign": "error",
  "no-self-compare": "error",
  "no-unsafe-negation": "error",
  "no-cond-assign": ["error", "except-parens"],
  "use-isnan": "error",
  "valid-typeof": "error",
  "getter-return": "error",
  "no-setter-return": "error",
  "no-loss-of-precision": "error",
  "no-compare-neg-zero": "error",
  "no-unsafe-finally": "error",
};

export default [
  {
    // Faz 200 — arayüz JS'i parçalarda (`arayuz/js/`); ESLint dosya dosya
    // baktığı için parçalar arası çağrılar `no-undef` olurdu: `js_denetimi.py`
    // parçaların birleşimini bu dosyaya yazıp onu denetliyor.
    files: ["tools/js/.birlesik/uygulama.js"],
    languageOptions: {
      ecmaVersion: 2022, sourceType: "script",
      globals: {
        ...globals.browser,
        // `ui.py` şablonunun yerine koyduğu yer tutucular.
        __DATA__: "readonly", __DERS_AILELERI__: "readonly", __DERS_AILE_VARSAYILAN__: "readonly", __TASARIMLAR__: "readonly",
        __SIMGE_BLOK__: "readonly", __SIMGE_RENK__: "readonly", __CEVIRI__: "readonly",
        __AKADEMIK_TAKVIM__: "readonly", __KAYIT_TAKVIMI__: "readonly", __DIGER_TAKVIM__: "readonly",
      },
    },
    rules: hatalar,
  },
  {
    files: ["web/app.js"],
    languageOptions: {ecmaVersion: 2022, sourceType: "script",
                      globals: {...globals.browser}},
    rules: hatalar,
  },
  {
    // Faz 250 — motor: modül Worker'ı (ya da sayfanın `import()` ettiği modül).
    files: ["web/motor.js"],
    languageOptions: {ecmaVersion: 2022, sourceType: "module",
                      globals: {...globals.worker, WorkerGlobalScope: "readonly"}},
    rules: hatalar,
  },
  {
    files: ["web/sw.js"],
    languageOptions: {ecmaVersion: 2022, sourceType: "script",
                      globals: {...globals.serviceworker, __DOSYALAR__: "readonly", __OZETLER__: "readonly"}},
    rules: hatalar,
  },
];
