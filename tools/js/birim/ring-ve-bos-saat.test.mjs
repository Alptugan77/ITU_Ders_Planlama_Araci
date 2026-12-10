import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc, duz } from "./sayfa.mjs";

const { w } = sayfaAc();
after(() => w.close());
const dk = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

test("ring: sabah sürekli aralığı ve sonraki seferler", () => {
  const s = duz(w.siradakiRing("golet", dk("08:00"), 3));
  assert.equal(s.surekli, dk("09:30"));
  assert.deepEqual(s.seferler, []);
  const s2 = duz(w.siradakiRing("golet", dk("06:10"), 2));
  assert.equal(s2.surekli, 0);
  assert.deepEqual(s2.seferler, [dk("07:00"), dk("09:30")]);
});

test("ring: gece yarısından sonra önceki günün gece seferleri", () => {
  const s = duz(w.siradakiRing("vadi", dk("00:30"), 2));
  assert.deepEqual(s.seferler, [24 * 60 + dk("00:45"), 24 * 60 + dk("01:45")]);
  assert.deepEqual(duz(w.siradakiRing("yok", dk("12:00"), 3)).seferler, []);
});

test("ders öncesi ring: 15 dk pay ile son kalkış", () => {
  assert.deepEqual(duz(w.dersOncesiRing("golet", dk("08:30"), 15)), { surekli: true, dk: dk("08:15") });
  assert.deepEqual(duz(w.dersOncesiRing("golet", dk("07:20"), 15)), { surekli: false, dk: dk("07:00") });
  assert.equal(w.dersOncesiRing("arikapi", dk("06:00"), 15), null);
});

test("ortak boş saatler: iki program, 60 dk'dan kısa boşluk yok", () => {
  const benim = [{ day: 1, start: dk("08:30"), end: dk("10:29") }];
  const onun = [{ day: 1, start: dk("11:00"), end: dk("12:29") }, { day: 1, start: dk("13:30"), end: dk("17:30") }];
  const r = duz(w.ortakBosSaatler(benim, onun));
  const pzt = r.find((x) => x.gun === 1);
  /* 10:30–11:00 (30 dk) sayılmıyor; 12:30–13:30 sayılıyor. */
  assert.deepEqual(pzt.bos, [[dk("12:30"), dk("13:30")]]);
  assert.equal(r.length, 5); // diğer dört gün tamamen boş
  assert.deepEqual(r.find((x) => x.gun === 2).bos, [[dk("08:30"), dk("17:30")]]);
});
