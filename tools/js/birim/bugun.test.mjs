/* ★ Faz 243 — Bugün görünümünün tarih mantığı (saf işlevler). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { sayfaAc, duz } from "./sayfa.mjs";

const { w, hatalar } = sayfaAc();
w.eval('DATA.term = "202710"');
after(() => { w.close(); assert.deepEqual(hatalar, []); });

const an = (metin) => { const t = new w.Date(metin);
  return { gun: ((t.getDay() + 6) % 7) + 1, dk: t.getHours() * 60 + t.getMinutes(), tarih: t }; };
/* Pazartesi 11:30–13:29 ve perşembe 09:30–12:29. */
const liste = [{ cand: { course: "BLG 223E" }, sec: { meetings: [
  { day: 1, start: 690, end: 809 }, { day: 4, start: 570, end: 749 }],
  finals: [{ date: "2027-01-08", start: 900, end: 1020 }] } },
  { cand: { course: "MAT 210E" }, sec: { meetings: [], finals: [{ date: "2027-01-04", start: 600, end: 720 }] } }];
const ozet = (x) => x && { gun: x.gun, bas: x.m.start, suruyor: x.suruyor };

test("süren, bugünün sıradaki ve ertesi ders günü", () => {
  assert.deepEqual(ozet(w.siradakiDers(an("2026-12-21T12:00"), liste)), { gun: 0, bas: 690, suruyor: true });
  assert.deepEqual(ozet(w.siradakiDers(an("2026-12-21T09:00"), liste)), { gun: 0, bas: 690, suruyor: false });
  assert.deepEqual(ozet(w.siradakiDers(an("2026-12-21T13:29"), liste)), { gun: 3, bas: 570, suruyor: false });
});

test("ara tatil atlanıyor, dönem bitince ders yok", () => {
  /* 12 Kasım perşembe dersinden sonra 16–20 Kasım tatil: sıradaki 23 Kasım pazartesi. */
  assert.deepEqual(ozet(w.siradakiDers(an("2026-11-12T15:00"), liste)), { gun: 11, bas: 690, suruyor: false });
  /* 31 Aralık perşembe son ders günü; 4 Ocak pazartesi final dönemi. */
  assert.equal(w.siradakiDers(an("2026-12-31T15:00"), liste), null);
});

test("finaller tarih sırasıyla, bitenler düşüyor", () => {
  const kod = (l) => duz(l.map((x) => x.p.cand.course));
  assert.deepEqual(kod(w.finallerim(liste, "2026-12-22", 600)), ["MAT 210E", "BLG 223E"]);
  assert.deepEqual(kod(w.finallerim(liste, "2027-01-04", 700)), ["MAT 210E", "BLG 223E"]);
  assert.deepEqual(kod(w.finallerim(liste, "2027-01-04", 730)), ["BLG 223E"]);
});

test("kayıt günü öğrencinin sınıfına göre", () => {
  const ad = "Bahar kaydı: 4. sınıf, Double Degree ve DDP (10:00–13:00), 3. sınıf (14:00–17:00)";
  assert.equal(w.kayitSaati(ad, 4), "10:00–13:00");
  assert.equal(w.kayitSaati(ad, 3), "14:00–17:00");
  assert.equal(w.kayitSaati(ad, 2), "");
  const gun = (s) => { w.eval(`DATA.sinif = ${JSON.stringify(s)}`); const x = duz(w.kayitGunum("2026-12-22", an("2026-12-22T10:00"))); return x && [x.iso, x.saat, x.yazi]; };
  const s = { no: 1, kredi: 12, esik: [30, 60, 95], kayitNeden: "" };          // Faz 258: plan kredisi
  assert.deepEqual(gun(s), ["2027-01-27", "14:00'ten itibaren", "1. sınıf"]);
  assert.deepEqual(gun({ ...s, kayitNeden: "cap" }), ["2027-01-26", "10:00–13:00", "ÇAP: 4. sınıf saati"]);
  w.eval("DATA.sinif = null");
  assert.equal(w.kayitGunum("2026-12-22"), null);
});

test("yaklaşanlar: başkasının kayıt günü yazılmıyor, sınıf bilinmiyorsa hepsi", () => {
  const kayit = () => duz(w.bugunYaklasan(an("2027-01-20T10:00"), [], 20).filter((x) => x.tur === "kayit").map((x) => x.ad));
  w.eval('DATA.sinif = {no: 3, kredi: 70, esik: [30, 60, 95], kayitNeden: ""}');
  assert.deepEqual(kayit().slice(0, 2), ["Bahar katkı payı ve öğrenim ücreti ödemesi", "Ders kaydınız"]);        // Faz 286
  assert.equal(kayit().filter((x) => /sınıf/.test(x)).length, 0);
  w.eval("DATA.sinif = null");
  assert.equal(kayit().filter((x) => /sınıf/.test(x)).length, 2);
});
