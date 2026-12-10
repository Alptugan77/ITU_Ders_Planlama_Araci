#!/usr/bin/env python3
"""Ekran karşılaştırması: PR'ın arayüzü main'e göre nerede değişti (Faz 215).

Kullanıcı 10.12.2026: fikir listesinde madde 8, *"implement all"*.

Testler bir düğmenin VAR olduğunu söylüyor, nasıl GÖRÜNDÜĞÜNÜ söylemiyor:
CSS'teki bir sıra değişikliği telefonda bir kutuyu ekrandan taşırabilir ve
2 300 test yeşil kalır. Bu araç aynı vitrin verisiyle iki ağacın (main ve
PR) aynı sahnelerini çekip piksel piksel karşılaştırıyor.

    # iki ağaç: taban (main) ve bu dal
    PYTHONPATH=../taban/src python tools/ekran_karsilastir.py cek --kok ../taban --cikti ekran/once
    python tools/ekran_karsilastir.py cek --kok . --cikti ekran/sonra
    python tools/ekran_karsilastir.py karsilastir ekran/once ekran/sonra --fark ekran/fark

* Taban resimleri repoda TUTULMUYOR: yazı tipi ve sürücü farkı yüzünden bu
  makinede çekilen resim CI makinesindekiyle aynı olmuyor. İki taraf da aynı
  işte, aynı koşucuda çekiliyor.
* Sabit saat (Pazartesi 5 Ekim 2026, 09:00), hareketler kapalı, "Yenilikler"
  şeridi görülmüş sayılıyor, veri damgasının saati gizli: aynı ağaç
  iki kez çekilince fark sıfır.
* Karşılaştırma tarayıcının kendisinde (canvas): Pillow gerekmiyor. Her
  değişen sahne için yan yana önce | sonra | fark (kırmızı) resmi.
* Yalnız RAPOR: değişiklik çoğu zaman isteniyor. `--kati` ile değişen sahne
  çıkış kodu 1 verir.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import sys
from pathlib import Path

SAAT = "2026-10-05T09:00:00"
MASAUSTU = {"width": 1280, "height": 900}
TELEFON = {"width": 390, "height": 844}

# (ad, boyut, telefon mu, tema, dil, görünüm[, açılacak pencere JS'i]).
# Görünüm ya da pencere main'de yoksa sahne "yok" olarak raporlanıyor (yeni
# görünüm ekleyen PR'da beklenen durum).
SAHNELER = [
    ("masaustu-program", MASAUSTU, False, "light", "tr", "schedSection"),
    ("masaustu-yol-haritasi", MASAUSTU, False, "light", "tr", "roadmapSection"),
    ("masaustu-adaylar", MASAUSTU, False, "light", "tr", "candSection"),
    ("masaustu-araclar", MASAUSTU, False, "light", "tr", "araclarSection"),
    ("masaustu-gece-program", MASAUSTU, False, "dark", "tr", "schedSection"),
    ("masaustu-ingilizce-program", MASAUSTU, False, "light", "en", "schedSection"),
    ("telefon-program", TELEFON, True, "light", "tr", "schedSection"),
    ("telefon-yol-haritasi", TELEFON, True, "light", "tr", "roadmapSection"),
    ("telefon-gece-program", TELEFON, True, "dark", "tr", "schedSection"),
    # ★ Faz 224 — İngilizce telefon ve pencereler.
    ("telefon-ingilizce-program", TELEFON, True, "light", "en", "schedSection"),
    ("masaustu-kilavuz", MASAUSTU, False, "light", "tr", "yardimSection"),
    ("masaustu-ders-penceresi", MASAUSTU, False, "light", "tr", "schedSection",
     "courseDialog(picks()[0].cand.course)"),
    ("masaustu-ders-ekle", MASAUSTU, False, "light", "tr", "candSection",
     "addDialog(M().candidates[0].course)"),
    ("masaustu-hizli-arama", MASAUSTU, False, "light", "tr", "schedSection", "hizliAraDialog()"),
    ("telefon-ders-penceresi", TELEFON, True, "light", "tr", "schedSection",
     "courseDialog(picks()[0].cand.course)"),
    ("telefon-ingilizce-ders-penceresi", TELEFON, True, "light", "en", "schedSection",
     "courseDialog(picks()[0].cand.course)"),
]

_HAREKETSIZ = """*,*::before,*::after{animation:none!important;transition:none!important;
  caret-color:transparent!important;scroll-behavior:auto!important}
/* Maskelenen saatin rakam genişliği ("14:11" / "14:18") yanındaki düğmeyi
   kaydırmasın: rakamlar eş genişlikte. */
*{font-variant-numeric:tabular-nums!important}"""

# Vitrin verisinin damgası sunucunun GERÇEK saati ("10.12.2026 14:11"): iki
# çekim arasında dakika değişince fark çıkıyordu. Metni değiştirmek ya da
# öğeyi gizlemek yetmedi (İngilizce çevirici ve tazeleme onu yeniden
# yazıyor); Playwright'ın `mask` seçeneği çekim anında üstüne kutu çiziyor.
SAAT_DESENI = re.compile(r"\d{2}[./]\d{2}[./]\d{4}[ T,]+\d{2}:\d{2}")

ESIK_KANAL = 24          # kenar yumuşatma farkı sayılmasın
ESIK_PIKSEL = 40         # gürültü 0; tek bir yeni bağlantı ~800 piksel


def cek(kok: Path, cikti: Path, sahneler=None) -> list[dict]:
    kok = kok.resolve()
    sys.path.insert(0, str(kok / "tools"))
    sys.path.insert(0, str(kok / "src"))
    import itucap
    if not Path(itucap.__file__).resolve().is_relative_to(kok):
        raise SystemExit(f"❌ itucap {itucap.__file__} buradan yüklendi, {kok} değil: "
                         f"PYTHONPATH={kok / 'src'} ile çalıştırın.")
    import vitrin
    from playwright.sync_api import sync_playwright
    adres, sunucu = vitrin.ac()
    cikti.mkdir(parents=True, exist_ok=True)
    sonuc = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for ad, boyut, mobil, tema, dil, gorunum, *ek in (sahneler or SAHNELER):
                pencere = ek[0] if ek else ""
                ctx = b.new_context(viewport=boyut, is_mobile=mobil, has_touch=mobil,
                                    color_scheme=tema, reduced_motion="reduce",
                                    device_scale_factor=1, locale="tr-TR",
                                    timezone_id="Europe/Istanbul")
                ctx.add_init_script(
                    "try{ localStorage.setItem('itucap.yenilikGoruldu','9999');"
                    f" localStorage.setItem('itucap.dil', {json.dumps(dil)}); }}catch(e){{}}")
                pg = ctx.new_page()
                pg.clock.install(time=SAAT)
                pg.goto(adres, wait_until="networkidle", timeout=60000)
                pg.wait_for_timeout(900)
                var = pg.evaluate(
                    "(g) => typeof gorunumAc === 'function' && !!document.getElementById(g)", gorunum)
                if not var:
                    sonuc.append({"ad": ad, "durum": "yok"})
                    ctx.close()
                    continue
                pg.evaluate("(g) => gorunumAc(g)", gorunum)
                if pencere:
                    try:
                        pg.evaluate(f"() => {{ {pencere}; }}")
                    except Exception:                    # noqa: BLE001 — main'de yok
                        sonuc.append({"ad": ad, "durum": "yok"})
                        ctx.close()
                        continue
                pg.add_style_tag(content=_HAREKETSIZ)
                pg.wait_for_timeout(400)
                pg.evaluate("() => window.scrollTo(0, 0)")
                yol = cikti / f"{ad}.png"
                pg.screenshot(path=str(yol), full_page=True, animations="disabled",
                              mask=[pg.get_by_text(SAAT_DESENI)], mask_color="#808080")
                sonuc.append({"ad": ad, "durum": "cekildi"})
                ctx.close()
            b.close()
    finally:
        sunucu.shutdown()
    (cikti / "sahneler.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=1),
                                         encoding="utf-8")
    return sonuc


# Tarayıcıda: iki PNG → değişen piksel sayısı + yan yana birleşik resim.
_FARK_JS = r"""
async ([a, b, esik]) => {
  const yukle = (s) => new Promise((ok, red) => { const i = new Image();
    i.onload = () => ok(i); i.onerror = red; i.src = "data:image/png;base64," + s; });
  const [ia, ib] = await Promise.all([yukle(a), yukle(b)]);
  const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
  const oku = (img) => { const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); x.fillStyle = "#ff00ff"; x.fillRect(0, 0, w, h);
    x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h); };
  const da = oku(ia), db = oku(ib);
  const fark = new ImageData(w, h);
  let n = 0;
  for(let i = 0; i < da.data.length; i += 4){
    const d = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i+1] - db.data[i+1]),
                       Math.abs(da.data[i+2] - db.data[i+2]));
    if(d > esik){ n++; fark.data[i] = 230; fark.data[i+1] = 0; fark.data[i+2] = 0; fark.data[i+3] = 255; }
    else { const g = (db.data[i] + db.data[i+1] + db.data[i+2]) / 3;
      fark.data[i] = fark.data[i+1] = fark.data[i+2] = 255 - (255 - g) * 0.25; fark.data[i+3] = 255; }
  }
  const out = document.createElement("canvas"); const ara = 12;
  out.width = w * 3 + ara * 2; out.height = h;
  const x = out.getContext("2d"); x.fillStyle = "#888"; x.fillRect(0, 0, out.width, out.height);
  x.drawImage(ia, 0, 0); x.drawImage(ib, w + ara, 0); x.putImageData(fark, (w + ara) * 2, 0);
  return {w, h, n, boyutA: [ia.width, ia.height], boyutB: [ib.width, ib.height],
          png: n ? out.toDataURL("image/png").split(",")[1] : ""};
}
"""


def karsilastir(once: Path, sonra: Path, fark: Path | None = None) -> list[dict]:
    from playwright.sync_api import sync_playwright

    def sahne_listesi(d: Path) -> dict:
        f = d / "sahneler.json"
        return {s["ad"]: s["durum"] for s in json.loads(f.read_text(encoding="utf-8"))} \
            if f.exists() else {p.stem: "cekildi" for p in d.glob("*.png")}

    sa, sb = sahne_listesi(once), sahne_listesi(sonra)
    adlar = [s[0] for s in SAHNELER if s[0] in sa or s[0] in sb] + \
        sorted((set(sa) | set(sb)) - {s[0] for s in SAHNELER})
    sonuc = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        for ad in adlar:
            pa, pb = once / f"{ad}.png", sonra / f"{ad}.png"
            if not pa.exists() or not pb.exists():
                sonuc.append({"ad": ad, "durum": "yeni" if pb.exists() else
                              ("kalkti" if pa.exists() else "yok")})
                continue
            r = pg.evaluate(_FARK_JS, [base64.b64encode(pa.read_bytes()).decode(),
                                       base64.b64encode(pb.read_bytes()).decode(), ESIK_KANAL])
            oran = r["n"] / (r["w"] * r["h"])
            durum = "degisti" if r["n"] > ESIK_PIKSEL or r["boyutA"] != r["boyutB"] else "ayni"
            kayit = {"ad": ad, "durum": durum, "oran": round(oran, 5), "piksel": r["n"],
                     "boyut": [r["boyutA"], r["boyutB"]]}
            if durum == "degisti" and fark and r["png"]:
                fark.mkdir(parents=True, exist_ok=True)
                (fark / f"{ad}.png").write_bytes(base64.b64decode(r["png"]))
            sonuc.append(kayit)
        b.close()
    return sonuc


def ozet(sonuc: list[dict]) -> str:
    degisen = [s for s in sonuc if s["durum"] != "ayni"]
    bas = ("### Ekran karşılaştırması (main → bu PR)\n\n" +
           (f"**{len(degisen)} / {len(sonuc)} sahne değişti.** Yan yana resimler "
            "(önce · sonra · fark) `ekran-farklari` yapıtında.\n\n" if degisen
            else f"Değişen sahne yok ({len(sonuc)} sahne).\n\n"))
    satir = ["| Sahne | Durum | Değişen piksel |", "|---|---|---|"]
    ad = {"ayni": "aynı", "degisti": "**değişti**", "yeni": "yeni (main'de yok)",
          "kalkti": "**kalktı**", "yok": "iki tarafta da yok"}
    for s in sonuc:
        oran = f"%{s['oran'] * 100:.2f}" if "oran" in s else "—"
        if s.get("boyut") and s["boyut"][0] != s["boyut"][1]:
            oran += f" · boy {s['boyut'][0][0]}×{s['boyut'][0][1]} → {s['boyut'][1][0]}×{s['boyut'][1][1]}"
        satir.append(f"| `{s['ad']}` | {ad[s['durum']]} | {oran} |")
    return bas + "\n".join(satir) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    alt = ap.add_subparsers(dest="komut", required=True)
    c = alt.add_parser("cek", help="bir ağacın sahnelerini çek")
    c.add_argument("--kok", type=Path, default=Path("."), help="repo kökü (src/ ve tools/)")
    c.add_argument("--cikti", type=Path, required=True)
    k = alt.add_parser("karsilastir", help="iki çekimi karşılaştır")
    k.add_argument("once", type=Path)
    k.add_argument("sonra", type=Path)
    k.add_argument("--fark", type=Path, help="değişen sahnelerin yan yana resimleri")
    k.add_argument("--ozet", type=Path, help="Markdown özetin EKLENECEĞİ dosya "
                                             "(CI'da $GITHUB_STEP_SUMMARY)")
    k.add_argument("--kati", action="store_true", help="değişen sahne varsa çıkış kodu 1")
    a = ap.parse_args()
    if a.komut == "cek":
        for s in cek(a.kok, a.cikti):
            print(f"{s['durum']:8} {s['ad']}")
        return 0
    sonuc = karsilastir(a.once, a.sonra, a.fark)
    metin = ozet(sonuc)
    print(metin)
    if a.ozet:
        with open(a.ozet, "a", encoding="utf-8") as f:
            f.write(metin)
    return 1 if a.kati and any(s["durum"] != "ayni" for s in sonuc) else 0


if __name__ == "__main__":
    raise SystemExit(main())
