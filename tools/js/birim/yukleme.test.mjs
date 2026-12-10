/* Faz 226 — sayfa betiği hatasız yükleniyor mu (ESLint'in göremediği
   üst düzey çalışma zamanı hataları: TDZ, null.addEventListener…). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc } from "./sayfa.mjs";

test("sayfa betikleri hatasız koşuyor", () => {
  const { w, hatalar } = sayfaAc();
  assert.deepEqual(hatalar, []);
  for (const ad of ["esc", "hhmm", "gecerliSaat", "donemPuanHesapla", "siradakiRing", "konuAra"]) {
    assert.equal(typeof w.eval(ad), "function", ad);
  }
  w.close();
});
