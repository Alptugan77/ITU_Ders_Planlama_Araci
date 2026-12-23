/* ★ Faz 244 — soru çözümleme (saf işlevler): gün, ders kodu, tanınmayan soru. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc } from "./sayfa.mjs";

const { w, hatalar } = sayfaAc();
w.eval(`DATA.term = "202710";
  DATA.candidates = [{course: "MAT 210E", name: "Engineering Mathematics", sections: []}, {course: "BLG 223E", name: "Data Structures", sections: []}];
  DATA.blockers = [{course: "BLG 311E", name: "Formal Languages", reason: "PREREQ"}];`);
after(() => { w.close(); assert.deepEqual(hatalar, []); });

const t = new w.Date("2026-12-22T10:20");                         // salı
const an = { gun: 2, dk: 620, tarih: t };
const gun = (s) => { const d = w.soruGunu(` ${w.hosgorKatla(s)} `, an); return d && w.eval("gunKodu")(d); };
const ders = (s) => { const d = w.soruDersi(` ${w.hosgorKatla(s)} `, []); return d && d.kod + (d.yok ? " ?" : ""); };

test("sorudaki gün", () => {
  assert.equal(gun("Yarın ne dersim var?"), "2026-12-23");
  assert.equal(gun("öbür gün"), "2026-12-24");
  assert.equal(gun("CUMARTESİ günü"), "2026-12-26");
  assert.equal(gun("cuma dersim var mı"), "2026-12-25");
  assert.equal(gun("pazartesi"), "2026-12-28");
  assert.equal(gun("salı"), "2026-12-22");
  assert.equal(gun("4 Ocak'ta sınav"), "2027-01-04");                // geçmiş ay gelecek yıla
  assert.equal(gun("exams on January 8"), "2027-01-08");
  assert.equal(gun("31 şubat"), null);
  assert.equal(gun("finallerim ne zaman"), null);
});

test("sorudaki ders kodu", () => {
  assert.equal(ders("MAT 210'u alabilir miyim"), "MAT 210E");         // E eksik
  assert.equal(ders("mat210e"), "MAT 210E");
  assert.equal(ders("BLG 311 neden kapalı"), "BLG 311E");
  assert.equal(ders("blg 999 zor mu"), "BLG 999 ?");                  // dal tanıdık, ders değil
  assert.equal(ders("gno 3.00 için"), null);
  assert.equal(ders("xyz 999"), null);
});

test("tanınmayan soruya cevap uydurulmuyor", () => {
  for (const s of ["hava nasıl", "en iyi hoca kim", "", "a", "MAT 210E", "yol haritası", "duvar kâğıdı"])
    assert.equal(w.asistanCevapla(s, an), null, s);
});
