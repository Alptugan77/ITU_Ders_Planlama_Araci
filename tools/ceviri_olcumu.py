#!/usr/bin/env python3
"""İngilizce kapsam ölçümü (Faz 162).

Vitrin öğrencisiyle arayüzü açar, İngilizceye geçer, AÇIK OLAN her görünümü
ve başlıca pencereleri gezer; ekranda görünen ve hâlâ Türkçe olan metinleri
(metin düğümü + title/aria-label/placeholder) toplar.

"Türkçe" ölçütü sayfanın kendi ölçütü (`CEVIRI_TR`, `ozelAd` — ui.py):
Türkçe harf ya da sık Türkçe sözcük taşıyan VE özel ad olmayan metin.
Ders adları, öğretim üyesi ve bina adları özel ad sayılır.

Kullanım:
    python tools/ceviri_olcumu.py            # görünüm başına sayı
    python tools/ceviri_olcumu.py --liste    # metinlerin kendisi
    python tools/ceviri_olcumu.py --json     # makine için
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(KOK / "src"), str(KOK / "tools")]

# Bilerek iki dilli bırakılan metinler.
ISTISNA = {
    "Interface language: English. Türkçeye geçmek için tıklayınız",
}

TOPLA_KALIP = r"""(kok) => {
  const out = [];
  const root = kok ? document.querySelector(kok) : document.body;
  if(!root) return out;
  /* Faz 261 — ikinci ölçüt: çevrilmemiş düğümde yalnız Türkçede kullanılan
     sözcük ("8 aday", "Kural", "Havuz:"). Harfleri ASCII olduğundan birincisi
     görmüyordu. Küçük harfle başlayan sözcük ya da tek sözcüklük etiket
     sayılıyor; ders ve kişi adları (büyük harfle başlayan) sayılmıyor. */
  const SOZ = new Set(__SOZCUK__), AD = new Set(M().candidates.map(c => c.name));
  const kalan = t => {
    const s = t.replace(/…$/, "").match(/[\p{L}]+/gu) || [];
    if(AD.has(t) || s.some(x => OZEL_BAGLAC.has(x))) return false;
    return (s.length === 1 || s.some(x => /^\p{Ll}{2}/u.test(x) && SOZ.has(x)))
      && s.every(x => x.length > 1) && s.some(x => SOZ.has(x.toLocaleLowerCase("tr")));
  };
  const turkce = (t, cevrildi) => turkceKaliyor(t.replace(/^· | ·$/g, "")) || (!cevrildi && kalan(t));
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while((n = w.nextNode())){
    const t = n.nodeValue.replace(/\s+/g, " ").trim();
    if(!t || t.length < 2) continue;
    const el = n.parentElement;
    if(!el || el.closest("script,style,[data-cevirme],#dilBtn")) continue;
    if(!el.checkVisibility()) continue;
    if(turkce(t, DIL_OZGUN.has(n))) out.push(t);
  }
  root.querySelectorAll("[title],[aria-label],[placeholder]").forEach(e => {
    if(e.closest("#dilBtn,[data-cevirme]")) return;
    if(!e.checkVisibility() && e.tagName !== "DIALOG") return;
    for(const a of ["title", "aria-label", "placeholder"]){
      const v = (e.getAttribute(a) || "").replace(/\s+/g, " ").trim();
      if(v && turkce(v, (DIL_NITELIK.get(e) || {})[a])) out.push(v);
    }
  });
  return out;
}"""



def _yalniz_turkce() -> list[str]:
    """Sözlüğün Türkçe tarafında geçip İngilizce tarafında hiç geçmeyen sözcükler."""
    import re

    from itucap import ceviri
    def soz(s): return set(re.findall(r"[^\W\d_]{2,}", s.replace("İ", "i").replace("I", "ı").lower()))
    tr, en = set(), set()
    for k, v in ceviri.TAM.items():
        tr |= soz(k)
        en |= soz(v) | set(re.findall(r"[a-z]{2,}", v.lower()))
    return sorted(tr - en)


PENCERELER = [
    "programDialog()", "tercihDialog()", "termDialog()", "checklistDialog()",
    "altKaydetDialog()", "paylasDialog()", "derslerimDialog()", "katalogDialog()",
    "danismanDialog()", "resimDialog()", "crnDialog()", "karsilastirDialog()",
    "courseDialog(picks()[0].cand.course)", "courseDialog(picks()[2].cand.course)",
    "slotDialog(1, 480)", "addDialog(picks()[1].cand.course)",
]


SAATLER = ["2026-12-21T08:05", "2026-12-21T09:30", "2026-12-22T12:35", "2026-12-23T10:30",
           "2026-12-25T10:40", "2026-12-26T12:00", "2026-10-29T10:00", "2027-01-06T08:30"]


def olc(ogrenci: str = "") -> dict[str, list[str]]:
    """`ogrenci` (Faz 261): "" örnek öğrenci, "yeni" ya da "dusuk" (bkz. vitrin)."""
    import vitrin
    from playwright.sync_api import sync_playwright
    TOPLA = TOPLA_KALIP.replace("__SOZCUK__", json.dumps(_yalniz_turkce(), ensure_ascii=False))
    adres, h = vitrin.ac(ogrenci=ogrenci)
    sonuc: dict[str, list[str]] = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 1280, "height": 900})
            hata: list[str] = []
            pg.on("pageerror", lambda e: hata.append(str(e)))
            pg.goto(adres, wait_until="networkidle")
            pg.wait_for_timeout(800)
            if pg.evaluate("DIL") != "en":
                pg.click("#dilBtn")
                pg.wait_for_timeout(600)
            for g in pg.evaluate("acikGorunumler().map(x => x[0])"):
                pg.evaluate(f"gorunumAc({json.dumps(g)})")
                pg.wait_for_timeout(400)
                pg.evaluate("g => document.querySelectorAll('#' + g + ' details').forEach(d => { d.open = true; })", g)
                pg.wait_for_timeout(120)
                sonuc[g] = pg.evaluate(TOPLA, None)
            pg.evaluate("gorunumAc('schedSection')")
            for d in PENCERELER:
                pg.evaluate(d)
                pg.wait_for_timeout(700)
                pg.evaluate("document.querySelectorAll('dialog[open] details').forEach(d => { d.open = true; })")
                pg.wait_for_timeout(120)
                sonuc[d] = pg.evaluate(TOPLA, "dialog[open]")
                pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
                pg.wait_for_timeout(150)
            # Takvim dosyası (DOM dışı): satırlardaki SUMMARY/LOCATION/DESCRIPTION.
            ics = pg.evaluate("icsMetni().metin")
            sonuc["ics"] = pg.evaluate(
                """(m) => m.split(/\\r\\n/).filter(s => /^(SUMMARY|LOCATION|DESCRIPTION):/.test(s))
                   .flatMap(s => s.replace(/^[A-Z]+:/, "").split("\\\\n"))
                   .map(s => s.replace(/\\\\([,;\\\\])/g, "$1"))
                   .filter(s => turkceKaliyor(s))""", ics)
            # Telefon: gün listesi ve alt çubuk.
            tel = b.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                             timezone_id="Europe/Istanbul")
            tel.on("pageerror", lambda e: hata.append(str(e)))
            tel.goto(adres, wait_until="networkidle")
            tel.wait_for_timeout(800)
            if tel.evaluate("DIL") != "en":
                # Faz 238: telefonda dil düğmesi "⋯" menüsünde.
                if not tel.is_visible("#dilBtn"):
                    tel.click("#ustMenuBtn")
                tel.click("#dilBtn")
                tel.wait_for_timeout(500)
            for g in tel.evaluate("acikGorunumler().map(x => x[0])"):
                tel.evaluate(f"gorunumAc({json.dumps(g)})")
                tel.wait_for_timeout(300)
                sonuc["telefon:" + g] = tel.evaluate(TOPLA, None)
            # ★ Saate bağlı satırlar ("Sıradaki: 13:30", "Bugün başka ders yok…",
            #   ara tatil): ölçüm ne zaman koşarsa koşsun aynı anlar geziliyor.
            # Faz 285: "Sıradaki" yalnız kaydedilen programla geliyor; o yüzden kaydedilip geziliyor.
            # Kaydedilmeden önce de dönem içi hâli: "bu program aracın önerisidir".
            tel.clock.set_fixed_time("2026-12-16T10:00:00+03:00")
            for g in ("schedSection", "bugunSection", "devamSection", "calismaSection"):
                tel.evaluate("g => { renderSonraki(); renderBugun(); renderDevam(); gorunumAc(g); }", g)
                tel.wait_for_timeout(150)
                sonuc["kayitsiz:" + g] = tel.evaluate(TOPLA, None)
            tel.evaluate("""async () => { applyState(await api("/api/picks", {picks: sel}), {koru: true}); startFromSaved(); }""")
            for an in SAATLER:
                tel.clock.set_fixed_time(an + ":00+03:00")
                tel.evaluate("""() => { gorunumAc("schedSection"); renderBugun();
                  const s = document.querySelector("#daylist .siradaki"), y = siradakiHTML(SIMDI());
                  if(s && y) s.outerHTML = y; else if(y) document.querySelector("#daylist").insertAdjacentHTML("afterbegin", y); }""")
                tel.wait_for_timeout(150)
                sonuc["saat:" + an] = tel.evaluate(TOPLA, None)
            # Statik site (canRefresh=false + yedek kutusu + çevrimdışı notu) her zaman ölçülür.
            pg.evaluate("""() => {
              DATA.canRefresh = false;
              window.__ITUCAP_YEDEK__ = window.__ITUCAP_YEDEK__ || {};
              window.__ITUCAP_ONBELLEK__ = true;
              renderHeader(); renderVeriYasi(); cevrimdisiDurumu();
              wireRefresh(); setupBar();
            }""")
            statik_metinler = []
            for sg in ("changeSection", "setupbar"):
                pg.evaluate(f"gorunumAc({json.dumps(sg)})")
                pg.wait_for_timeout(250)
                statik_metinler.extend(pg.evaluate(TOPLA, None))
            sonuc["statikSite"] = statik_metinler
            sonuc["_hata"] = hata
            b.close()
    finally:
        h.shutdown()
    return {k: sorted(set(v) - ISTISNA) for k, v in sonuc.items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--liste", action="store_true")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--denetle", action="store_true",
                    help="çevrilmemiş metin ya da sayfa hatası varsa çıkış kodu 1 döner")
    a = ap.parse_args()
    s = olc()
    if a.json:
        print(json.dumps(s, ensure_ascii=False))
        return
    hepsi = sorted({t for k, v in s.items() if not k.startswith("_") for t in v})
    for k, v in s.items():
        if not k.startswith("_"):
            print(f"{len(v):4d}  {k}")
    print(f"{len(hepsi):4d}  TOPLAM (tekil)")
    if a.liste or (a.denetle and hepsi):
        print()
        print("\n".join(hepsi))
    if a.denetle and (hepsi or s.get("_hata")):
        if s.get("_hata"):
            print("\nHATA:", s["_hata"], file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
