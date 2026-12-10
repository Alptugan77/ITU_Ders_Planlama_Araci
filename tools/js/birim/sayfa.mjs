/* ★ Faz 226 — JS birim testleri için sayfa yükleyici.
 *
 * `python tools/js_birim.py` sayfayı (statik sitedeki gibi, veri SONRADAN
 * gelecek kabuk: `ui.render({}, deferred=True)`) `tools/js/.birlesik/
 * sayfa.html`e yazar ve `node --test` çalıştırır. Burada o HTML jsdom'da
 * açılıyor; sayfanın kendi <script>'leri koşuyor (boot() yok, Pyodide yok,
 * ağ yok). Sonra işlevler `w.adı(...)` ile, `const`lar `w.eval("AD")` ile
 * çağrılıyor. Bir dosya ~0.7 sn'de yükleniyor; tarayıcı testlerinden
 * (Playwright, dakikalar) çok hızlı.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const BURASI = path.dirname(fileURLToPath(import.meta.url));
export const SAYFA = path.join(BURASI, "..", ".birlesik", "sayfa.html");

/** Sayfayı açar. Dönen: {w, hatalar}. `hatalar` sayfa betiklerinin attığı
 *  yakalanmamış hatalar (boş olmalı). `once(w)` betiklerden ÖNCE koşar. */
export function sayfaAc({ once } = {}) {
  if (!fs.existsSync(SAYFA)) {
    throw new Error(`${SAYFA} yok: testleri \`python tools/js_birim.py\` ile çalıştırın.`);
  }
  const hatalar = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => hatalar.push(e.message || String(e)));
  const dom = new JSDOM(fs.readFileSync(SAYFA, "utf8"), {
    runScripts: "dangerously",
    url: "http://localhost/",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      /* Ağ yok: istekler hiç dönmez (testler saf işlevleri çağırıyor). */
      w.fetch = () => new Promise(() => {});
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      w.scrollTo = () => {};
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      if (once) once(w);
    },
  });
  return { w: dom.window, hatalar };
}

/** jsdom'un dizileri/nesneleri başka bir "realm"den; deepStrictEqual için düzle. */
export const duz = (x) => JSON.parse(JSON.stringify(x));
