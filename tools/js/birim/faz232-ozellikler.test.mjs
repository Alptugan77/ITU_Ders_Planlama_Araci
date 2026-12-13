/* ★ Faz 232 — yeni saf JS işlevleri için birim testleri. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc, duz } from "./sayfa.mjs";

const { w, hatalar } = sayfaAc();
after(() => {
  w.close();
  assert.deepEqual(hatalar, []);
});

test("essartEksikleri: eksik ve tamamlanmış eşzamanlı dersler", () => {
  const adaylar = [
    { course: "FIZ 101E", coreqRequires: [] },
    { course: "FIZ 101EL", coreqRequires: ["FIZ 101E"] },
  ];
  const eksik = duz(w.essartEksikleri([{ cand: { course: "FIZ 101EL" } }], adaylar));
  assert.deepEqual(eksik, [{ course: "FIZ 101EL", missing: ["FIZ 101E"] }]);

  const tam = duz(
    w.essartEksikleri([{ cand: { course: "FIZ 101E" } }, { cand: { course: "FIZ 101EL" } }], adaylar),
  );
  assert.deepEqual(tam, []);
});

test("finalYogunlukHesapla & finalCalismaPlaniHesapla: çakışma ve bütçe paylaşımı", () => {
  const satirlar = [
    { p: { cand: { course: "MAT 103", ects: 6 } }, f: { date: "2026-06-15", start: 540, end: 660 } },
    { p: { cand: { course: "FIZ 101", ects: 5 } }, f: { date: "2026-06-15", start: 600, end: 720 } },
    { p: { cand: { course: "KIM 101", ects: 4 } }, f: { date: { }.toString ? "2026-06-16" : "" } },
  ];
  satirlar[2].f = { date: "2026-06-16", start: 540, end: 660 };
  const yog = duz(w.finalYogunlukHesapla(satirlar));
  assert.equal(yog.cakisan.length, 1);
  assert.equal(yog.ayniGun.length, 1);
  assert.equal(yog.sikisik.length, 1);
  assert.ok(yog.yogunlukPuani > 0);

  const plan = duz(w.finalCalismaPlaniHesapla(satirlar, "2026-06-12", 6));
  assert.equal(plan.dersOzet.length, 3);
  assert.ok(plan.gunler.length >= 2);
  assert.ok(plan.toplamSaat > 0 && plan.toplamSaat <= 24);
});

test("grupSubeBul & _grupOneriHTML: ortak çakışmasız şube önerisi", () => {
  const ps = [
    { cand: { course: "MAT 103" }, sec: { crn: "10001", meetings: [{ day: 1, start: 510, end: 629 }] } },
  ];
  const grup = [
    { ad: "Ali", bulunan: [{ course: "MAT 103", crn: "10002", meetings: [{ day: 2, start: 510, end: 629 }] }] },
  ];
  const adaylar = [
    {
      course: "MAT 103",
      sections: [
        { crn: "10001", capacity: 60, enrolled: 50, free: 10, meetings: [{ day: 1, start: 510, end: 629 }] },
        { crn: "10002", capacity: 60, enrolled: 40, free: 20, meetings: [{ day: 2, start: 510, end: 629 }] },
      ],
    },
  ];
  const html = w._grupOneriHTML(ps, grup, adaylar);
  assert.ok(html.includes("10002") || html.includes("10001"));
});

test("tierSenaryoHesapla: geçme açılımları ve kalma gecikmeleri", () => {
  const tiers = [
    {
      tier: 0,
      courses: [
        { course: "MAT 103", status: "READY", needs: [], opens: ["MAT 104"] },
        { course: "FIZ 101", status: "DONE", needs: [], opens: ["FIZ 102"] },
      ],
    },
    {
      tier: 1,
      courses: [
        { course: "MAT 104", status: "BLOCKED", needs: ["MAT 103"], opens: ["MAT 201"] },
        { course: "FIZ 102", status: "READY", needs: ["FIZ 101"], opens: [] },
      ],
    },
    {
      tier: 2,
      courses: [
        { course: "MAT 201", status: "BLOCKED", needs: ["MAT 104"], opens: [] },
      ],
    },
  ];
  const gecince = duz(w.tierSenaryoHesapla(tiers, ["MAT 103"], []));
  assert.equal(gecince.durum["MAT 103"], "SIM_PASS");
  assert.equal(gecince.durum["MAT 104"], "SIM_UNLOCK");
  assert.deepEqual(gecince.acilanlar, ["MAT 104"]);

  const kalinca = duz(w.tierSenaryoHesapla(tiers, [], ["MAT 103"]));
  assert.equal(kalinca.durum["MAT 103"], "SIM_FAIL");
  assert.equal(kalinca.durum["MAT 104"], "SIM_DELAY");
  assert.equal(kalinca.durum["MAT 201"], "SIM_DELAY");
  assert.deepEqual(kalinca.gecikenler, ["MAT 104", "MAT 201"]);
});

test("SM-2 kartSonrakiTekrar & kartVadesiGelen", () => {
  let k = { id: "k1", on: "Soru", arka: "Cevap", ef: 2.5, reps: 0, interval: 0, due: "" };
  k = duz(w.kartSonrakiTekrar(k, 4, "2026-10-01"));
  assert.equal(k.reps, 1);
  assert.equal(k.interval, 1);
  assert.equal(k.due, "2026-10-02");

  k = duz(w.kartSonrakiTekrar(k, 4, "2026-10-02"));
  assert.equal(k.reps, 2);
  assert.equal(k.interval, 6);
  assert.equal(k.due, "2026-10-08");

  k = duz(w.kartSonrakiTekrar(k, 0, "2026-10-08"));
  assert.equal(k.reps, 0);
  assert.equal(k.interval, 1);
  assert.equal(k.due, "2026-10-09");
  assert.ok(k.ef >= 1.3);

  const dusen = duz(w.kartVadesiGelen([k, { id: "k2", due: "2026-10-05" }, { id: "k3", due: "" }], "2026-10-08"));
  assert.deepEqual(dusen.map((x) => x.id), ["k2", "k3"]);
});

test("calismaDersPaketiOlustur & calismaDersPaketiUygula: sıfır PII ve zararsız birleştirme", () => {
  const meta = {
    student: "SECRET_NAME",
    gpa: 3.12,
    weeks: {
      "1": { durum: "calisildi", konu: "Vektörler", not: "Not 1", dosyalar: [{ id: "f1", name: "a.png", mime: "image/png", kind: "gorsel", size: 100, tag: "tahta" }] },
    },
  };
  const paket = duz(
    w.calismaDersPaketiOlustur(
      "MAT 103",
      meta,
      [{ id: "f1", course: "MAT 103", week: 1, name: "a.png", mime: "image/png", size: 100, dataB64: "QQ==", studentId: "040200001" }],
      [{ id: "c1", week: 1, on: "S", arka: "C", ef: 2.8, reps: 4, lastReview: "2026-10-01" }],
    ),
  );
  assert.equal(paket.tur, "itucap-ders-paketi");
  assert.equal(paket.weeks["1"].durum, "yok");
  assert.equal("student" in paket, false);
  assert.equal("studentId" in paket.dosyalar[0], false);
  assert.equal("lastReview" in paket.kartlar[0], false);

  const birles = duz(
    w.calismaDersPaketiUygula(
      paket,
      { "1": { durum: "calisildi", konu: "Kendi konumuz", not: "", dosyalar: [] } },
      [],
    ),
  );
  assert.equal(birles.weeks["1"].konu, "Kendi konumuz");
  assert.equal(birles.weeks["1"].not, "Not 1");
  assert.equal(birles.eklenenDosya, 1);
  assert.equal(birles.eklenenKart, 1);
});

test("calismaSureEkle & calismaHaftalikSure", () => {
  const s1 = duz(w.calismaSureEkle({}, "MAT 103", "2026-W42", 25));
  const s2 = duz(w.calismaSureEkle(s1, "MAT 103", "2026-W42", 50));
  const s3 = duz(w.calismaSureEkle(s2, "FIZ 101", "2026-W42", 30));
  assert.equal(s3["2026-W42"]["MAT 103"], 75);
  assert.equal(s3["2026-W42"]["FIZ 101"], 30);

  w.calismaSureYaz(s3);
  const oz = duz(w.calismaHaftalikSure("2026-W42"));
  assert.equal(oz.toplamDakika, 105);
});
