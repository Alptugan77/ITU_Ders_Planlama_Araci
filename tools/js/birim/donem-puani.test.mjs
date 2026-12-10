/* Faz 172 dönem puanı hesabı: finalden kaç gerekiyor, baraj, tahmini harf. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc } from "./sayfa.mjs";

const { w } = sayfaAc();
after(() => w.close());
const hesap = (bilesenler, baraj = 0) => w.donemPuanHesapla({ bilesenler, baraj });
const yakin = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

test("vize 60 (%40), final boş (%60): CC (60) için final 60", () => {
  const h = hesap([{ agirlik: 40, puan: 60 }, { agirlik: 60, puan: "", final: true }]);
  yakin(h.kazanilan, 24);
  yakin(h.mevcutOrtalama, 60);
  const g = h.gereken(60);
  assert.equal(g.durum, "gerekli");
  yakin(g.deger, 60);
  yakin(h.gereken(80).deger, (80 - 24) * 100 / 60);
  assert.equal(h.gereken(85).durum, "imkansiz"); // 101.7 gerekir
});

test("100'ün üstü gerekiyorsa imkânsız", () => {
  const h = hesap([{ agirlik: 50, puan: 10 }, { agirlik: 50, puan: "", final: true }]);
  const g = h.gereken(85);
  assert.equal(g.durum, "imkansiz");
  assert.equal(g.neden, "ust");
});

test("final barajı: gereken düşükse baraj gösteriliyor, altında kalınca imkânsız", () => {
  const h = hesap([{ agirlik: 60, puan: 100 }, { agirlik: 40, puan: "", final: true }], 40);
  const g = h.gereken(60);
  assert.equal(g.durum, "baraj");
  assert.equal(g.deger, 40);
  const h2 = hesap([{ agirlik: 60, puan: 100 }, { agirlik: 40, puan: 30, final: true }], 40);
  assert.equal(h2.barajAlti, true);
  assert.equal(h2.tahminiHarf, "FF");
  assert.equal(h2.gereken(50).neden, "baraj");
});

test("hepsi girilince tahmini harf eşiklerden", () => {
  const harf = (p) => hesap([{ agirlik: 100, puan: p }]).tahminiHarf;
  assert.equal(harf(49.9), "FF");
  assert.equal(harf(50), "DD");
  assert.equal(harf(64.99), "CC");
  assert.equal(harf(70), "BB");
  assert.equal(harf(85), "AA");
  assert.equal(harf(120), "AA"); // 100'e kırpılır
});

test("eksik ağırlık ve negatif puan güvenli", () => {
  const h = hesap([{ agirlik: -5, puan: 80 }, { agirlik: "x", puan: 50 }]);
  assert.equal(h.toplamAgirlik, 0);
  assert.equal(h.tahminiHarf, "");
  assert.equal(hesap([]).mevcutOrtalama, null);
});
