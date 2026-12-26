#!/usr/bin/env python3
"""axe-core erişilebilirlik taraması (Faz 216).

Kullanıcı 10.12.2026: fikir listesinde madde 9, *"implement all"*.

Faz 51/52/153'teki erişilebilirlik testleri tek tek kurallara bakıyor
(odak halkası, `role="status"`, kontrast ölçümü). axe-core, WCAG 2.x A/AA
kurallarının tamamını (etiketsiz düğme, yinelenen id, yanlış ARIA, liste
yapısı…) sayfanın GERÇEK DOM'unda deniyor.

    python tools/axe_tarama.py              # vitrini açar, sahneleri tarar
    python tools/axe_tarama.py --json çıktı.json

* axe-core `tools/js` altında sabitlenmiş sürüm (`npm ci --prefix tools/js`).
* Sahneler: masaüstü/telefon görünümleri, gece teması, İngilizce, açık
  pencereler (ders penceresi, ⌘K, kılavuz). Her sahne sabit saatle.
* Yalnız `serious` ve `critical` etkiler sayılıyor; `tools/js/axe-taban.json`
  bugünkü bilinen ihlalleri (kural → sahne → öğe sayısı) tutuyor. Test, taban
  dışında YENİ ihlal ya da tabandakinden FAZLA öğe görürse kırılıyor;
  düzeltilen ihlal tabandan `--taban-yaz` ile silinir.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
AXE = KOK / "tools" / "js" / "node_modules" / "axe-core" / "axe.min.js"
TABAN = KOK / "tools" / "js" / "axe-taban.json"
SAAT = "2026-10-05T09:00:00"
ETKI = ("moderate", "serious", "critical")      # Faz 224: moderate de
ETIKETLER = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]

MASAUSTU = {"width": 1280, "height": 900}
TELEFON = {"width": 390, "height": 844}
# (ad, boyut, telefon, tema, dil, hazırlık JS'i)
SAHNELER = [
    ("program", MASAUSTU, False, "light", "tr", "gorunumAc('schedSection')"),
    ("yol-haritasi", MASAUSTU, False, "light", "tr", "gorunumAc('roadmapSection')"),
    ("adaylar", MASAUSTU, False, "light", "tr", "gorunumAc('candSection')"),
    ("araclar", MASAUSTU, False, "light", "tr",
     "document.getElementById('araclarSection') && gorunumAc('araclarSection')"),
    ("gece-program", MASAUSTU, False, "dark", "tr", "gorunumAc('schedSection')"),
    ("ingilizce-program", MASAUSTU, False, "light", "en", "gorunumAc('schedSection')"),
    ("ders-penceresi", MASAUSTU, False, "light", "tr",
     "gorunumAc('schedSection'); courseDialog(picks()[0].cand.course)"),
    ("telefon-program", TELEFON, True, "light", "tr", "gorunumAc('schedSection')"),
    ("telefon-yol-haritasi", TELEFON, True, "light", "tr", "gorunumAc('roadmapSection')"),
    # ★ Faz 224 — İngilizce telefon ve açık pencereler.
    ("telefon-ingilizce-program", TELEFON, True, "light", "en", "gorunumAc('schedSection')"),
    ("telefon-ders-penceresi", TELEFON, True, "light", "tr",
     "gorunumAc('schedSection'); courseDialog(picks()[0].cand.course)"),
    ("hizli-arama", MASAUSTU, False, "light", "tr", "hizliAraDialog()"),
    ("ders-ekle", MASAUSTU, False, "light", "tr",
     "gorunumAc('candSection'); addDialog(M().candidates[0].course)"),
    ("kilavuz", MASAUSTU, False, "light", "tr",
     "document.getElementById('yardimSection') && gorunumAc('yardimSection')"),
    ("gece-ders-penceresi", MASAUSTU, False, "dark", "tr",
     "gorunumAc('schedSection'); courseDialog(picks()[0].cand.course)"),
    # ★ Faz 294 — önşart haritası; telefonda altta açılan ayrıntıyla.
    ("kademeler", MASAUSTU, False, "light", "tr", "gorunumAc('tierSection')"),
    ("telefon-kademeler", TELEFON, True, "light", "en",
     "gorunumAc('tierSection'); tierFocusSec('BLG 223E', true)"),
    ("telefon-kademeler-donem", TELEFON, True, "light", "tr",       # Faz 295
     "gorunumAc('tierSection'); tierDiziSec('donem')"),
]


def tara(sahneler=None, adres: str | None = None) -> dict:
    """{sahne: {kural: {"etki", "yardim", "ogeler": [seçici…]}}}"""
    if not AXE.exists():
        raise FileNotFoundError(f"{AXE} yok: npm ci --prefix tools/js")
    sys.path.insert(0, str(KOK / "tools"))
    from playwright.sync_api import sync_playwright
    sunucu = None
    if adres is None:
        import vitrin
        adres, sunucu = vitrin.ac()
    axe = AXE.read_text(encoding="utf-8")
    sonuc = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for ad, boyut, mobil, tema, dil, hazirla in (sahneler or SAHNELER):
                ctx = b.new_context(viewport=boyut, is_mobile=mobil, has_touch=mobil,
                                    color_scheme=tema, reduced_motion="reduce")
                ctx.add_init_script(
                    "try{ localStorage.setItem('itucap.yenilikGoruldu','9999');"
                    f" localStorage.setItem('itucap.dil', {json.dumps(dil)}); }}catch(e){{}}")
                pg = ctx.new_page()
                pg.clock.install(time=SAAT)
                pg.goto(adres, wait_until="networkidle", timeout=60000)
                pg.wait_for_timeout(900)
                pg.evaluate(f"() => {{ {hazirla}; }}")
                pg.wait_for_timeout(500)
                pg.add_script_tag(content=axe)
                r = pg.evaluate(
                    """async (etiketler) => { const r = await axe.run(document,
                         {runOnly: {type: "tag", values: etiketler}, resultTypes: ["violations"]});
                       return r.violations.map(v => ({id: v.id, etki: v.impact, yardim: v.help,
                         ogeler: v.nodes.map(n => n.target.join(" ")).slice(0, 50),
                         sayi: v.nodes.length})); }""", ETIKETLER)
                sonuc[ad] = {v["id"]: v for v in r if v["etki"] in ETKI}
                ctx.close()
            b.close()
    finally:
        if sunucu:
            sunucu.shutdown()
    return sonuc


def sayilar(sonuc: dict) -> dict:
    """Taban biçimi: {kural: {sahne: öğe sayısı}}."""
    out: dict = {}
    for sahne, kurallar in sonuc.items():
        for k, v in kurallar.items():
            out.setdefault(k, {})[sahne] = v["sayi"]
    return {k: dict(sorted(v.items())) for k, v in sorted(out.items())}


def yeni_ihlaller(sonuc: dict, taban: dict) -> list[str]:
    """Tabanda olmayan kural/sahne ya da tabandakinden fazla öğe."""
    hata = []
    for sahne, kurallar in sonuc.items():
        for k, v in kurallar.items():
            izin = taban.get(k, {}).get(sahne, 0)
            if v["sayi"] > izin:
                hata.append(f"{sahne}: {k} ({v['etki']}) {v['sayi']} öğe (taban {izin}) — "
                            f"{v['yardim']} · ör. {', '.join(v['ogeler'][:3])}")
    return hata


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--json", type=Path, help="tam sonucu yaz")
    ap.add_argument("--taban-yaz", action="store_true", help="bugünkü durumu taban yap")
    a = ap.parse_args()
    sonuc = tara()
    if a.json:
        a.json.write_text(json.dumps(sonuc, ensure_ascii=False, indent=1), encoding="utf-8")
    for sahne, kurallar in sonuc.items():
        for k, v in kurallar.items():
            print(f"{sahne:22} {v['etki']:9} {k:28} {v['sayi']:3}  {v['ogeler'][:2]}")
    if a.taban_yaz:
        TABAN.write_text(json.dumps(sayilar(sonuc), ensure_ascii=False, indent=1) + "\n",
                         encoding="utf-8")
        print(f"taban yazıldı: {TABAN}")
        return 0
    taban = json.loads(TABAN.read_text(encoding="utf-8")) if TABAN.exists() else {}
    hata = yeni_ihlaller(sonuc, taban)
    for h in hata:
        print("❌", h)
    print("✅ yeni ihlal yok" if not hata else f"❌ {len(hata)} yeni ihlal")
    return 1 if hata else 0


if __name__ == "__main__":
    raise SystemExit(main())
