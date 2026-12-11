import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc, duz } from "./sayfa.mjs";

const { w } = sayfaAc();
after(() => w.close());

test("esc HTML'i kaçırıyor", () => {
  const esc = w.eval("esc");
  assert.equal(esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.equal(esc(null), "");
  assert.equal(esc(0), "0");
});

test("hhmm dakikayı saate çeviriyor", () => {
  const hhmm = w.eval("hhmm");
  assert.equal(hhmm(0), "00:00");
  assert.equal(hhmm(8 * 60 + 30), "08:30");
  assert.equal(hhmm(17 * 60 + 5), "17:05");
});

test("saat girişi: otomatik biçim ve doğrulama", () => {
  assert.equal(w.saatOtomatikBicim("0930"), "09:30");
  assert.equal(w.saatOtomatikBicim("9"), "9");
  assert.equal(w.saatOtomatikBicim("12a34b5"), "12:34");
  assert.equal(w.gecerliSaat("09:30"), "09:30");
  assert.equal(w.gecerliSaat(" 23:59 "), "23:59");
  assert.equal(w.gecerliSaat("24:00"), "");
  assert.equal(w.gecerliSaat("12:60"), "");
  assert.equal(w.gecerliSaat("9:30"), "");
});

test("kalan gün metni", () => {
  const bugun = new w.Date(2027, 0, 10);
  assert.equal(w.tkKalanGun("2027-01-09", bugun), "geçti");
  assert.equal(w.tkKalanGun("2027-01-10", bugun), "bugün");
  assert.equal(w.tkKalanGun("2027-01-11", bugun), "yarın");
  assert.equal(w.tkKalanGun("2027-01-20", bugun), "10 gün kaldı");
});

test("kısayol adresi yalnız bilinen eylemleri kabul ediyor", () => {
  assert.equal(w.kisayolDegeri("http://x/?ac=bugun"), "bugun");
  assert.equal(w.kisayolDegeri("http://x/?ac=ara#sync=1"), "ara");
  assert.equal(w.kisayolDegeri("http://x/?ac=sil"), "");
  assert.equal(w.kisayolDegeri("http://x/?ac=constructor"), "");
  assert.equal(w.kisayolDegeri("bozuk adres"), "");
});

test("konu araması: aksansız eşleşme ve puan sırası", () => {
  const dizin = [
    { k: "BLG 223E", c: "BLG", ad: ["Veri Yapıları", "Data Structures"], t: ["Ağaçlar"], h: [[1, "Öğrenme", "Learning"], [2, "Yığın", "Stack"]] },
    { k: "MAT 103E", c: "MAT", ad: ["Matematik I"], t: ["Öğrenme kuramı"], h: [] },
  ];
  const r = duz(w.konuAra(dizin, "ogrenme"));
  assert.deepEqual(r.map((x) => x.k), ["BLG 223E", "MAT 103E"]);
  assert.equal(r[0].puan, 3);
  assert.equal(r[1].puan, 2);
  assert.deepEqual(duz(w.konuAra(dizin, "veri yapi")).map((x) => x.k), ["BLG 223E"]);
  assert.deepEqual(duz(w.konuAra(dizin, "a")), []);
});
