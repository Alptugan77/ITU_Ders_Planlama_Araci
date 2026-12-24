/* ★★ FAZ 253 — DÖNEM GEÇİŞİ. Bahar programı 4 Ocak'ta ilan ediliyor ve
   katalog o gün bahara geçiyor; güz finalleri ise 17 Ocak'a kadar sürüyor.
   Her görünüm yalnız aktif döneme baktığı için o gün sınav günleri, yerleri,
   geri sayım, çalışma planı ve haftalık çalışma notları ekrandan kalkıyordu.

   · Önceki dönemin KAYDEDİLEN dersleri sınavlarıyla motordan geliyor
     (`DATA.oncekiKayit`, `ui.onceki_kayit`); sınav yerlerini günlük dosya
     tazeliyor (`finalleriIsle`).
   · Şubeleri yeni katalogda yok: buluşma saati boş. Yalnız sınav ve çalışma
     yüzeylerine giriyor; programa, krediye, kayıt günü listesine GİRMİYOR.
   · Finaller (ve ilan edilmiş son sınav) bitince kendiliğinden çekiliyor. */

/** Takvime göre bugün hâlâ süren dönem. Katalog yeni döneme geçmiş olsa bile
    öncekinin finalleri bitene kadar önceki; yoksa aktif dönem. */
function surenDonem(tarih = SIMDI().tarih){
  const k = gunKodu(tarih), aktif = String(DATA.term || "");
  return Object.keys(AKADEMIK_TAKVIM).find(t => t < aktif
    && AKADEMIK_TAKVIM[t].bas <= k && k <= AKADEMIK_TAKVIM[t].final[1]) || aktif;
}
/** Dönemin neresindeyiz: aktif dönemin değil, süren dönemin takvimi. */
const donemEvresi = tarih => takvimDurumu(tarih, surenDonem(tarih));

/** Önceki dönemin finalleri sürerken o dönemin kaydedilen dersleri; yoksa []. */
function oncekiDersler(tarih = SIMDI().tarih){
  const o = DATA.oncekiKayit;
  if(!o || !o.picks || !(String(o.term) < String(DATA.term || ""))) return [];
  const k = gunKodu(tarih);
  if(surenDonem(tarih) !== String(o.term) && !o.picks.some(p => (p.finals || []).some(f => f.date >= k))) return [];
  return o.picks.map(p => ({onceki: true,
    cand: {course: p.course, name: p.name, credits: p.credits, ects: p.ects, role: "ANADAL"},
    sec: {crn: p.crn, meetings: [], finals: p.finals || []}}));
}
/** Sınavı olabilecek bütün dersler: aktif dönemin kaydı + süren önceki dönem. */
const sinavListesi = (liste, tarih) => [...liste, ...oncekiDersler(tarih)];
/** Bugün görünümünün konuşacağı bir şey var mı? */
const bugunHazir = () => bugunDersleri().length > 0 || oncekiDersler().length > 0;
