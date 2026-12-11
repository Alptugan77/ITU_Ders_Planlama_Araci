# Faz 231 — Bağımlılık güncellemeleri (Dependabot)

`.github/dependabot.yml` her pazartesi 07:00'de (İstanbul) üç ekosisteme
bakıyor ve her biri için **tek, gruplu** bir PR açıyor:

| Ekosistem | Dizin | Ne |
|---|---|---|
| pip | `/` | `pyproject.toml` bağımlılıkları (httpx, selectolax, pytest…) |
| npm | `/tools/js` | ESLint, TypeScript, axe-core (yalnız CI/yerel denetim) |
| github-actions | `/` | `actions/checkout`, `setup-python`, `deploy-pages`… |

* PR'ları her zamanki CI sınıyor (test, playwright, js, ekran, hız). Yeşilse
  birleştirmek yeterli; ESLint/axe yükseltmesi yeni kural ihlali getirirse
  `tools/js/tsc-taban.json` / `axe-taban.json` tabanları yakalar.
* `test_faz216` artık axe-core'un tam sürümünü değil, **sabit** (aralıksız)
  olduğunu denetliyor; yoksa her yükseltme testi kırardı.
* **Pyodide elle:** sürüm `tools/site_kur.py` → `PYODIDE_VERSION`. Yeni sürüm
  sqlite3'ü vendor etmeyebilir (`_check_pyodide`), bu yüzden Dependabot'a
  bırakılmadı. Yükseltirken yerelde `site_kur.py` ile siteyi kurup açın.
* Güvenlik uyarıları (Dependabot alerts) depo ayarlarından ayrıca açılır:
  Settings → Code security → Dependabot alerts.
