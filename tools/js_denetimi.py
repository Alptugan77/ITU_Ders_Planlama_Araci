"""Faz 190 — arayüz JavaScript'inin denetimi: ESLint + `tsc --checkJs`.

    npm ci --prefix tools/js          # bir kez (CI'da her koşuda)
    python tools/js_denetimi.py       # denetle
    python tools/js_denetimi.py --taban   # tsc tabanını yeniden yaz

* **ESLint** (`tools/js/eslint.config.mjs`): tanımsız ad, yinelenen anahtar,
  erişilemeyen kod gibi gerçek hata sınıfları. Sıfır hata ŞART.
* **tsc** (`src/itucap/arayuz/tsconfig.json`, `arayuz/js/*.js`): arayüz JS'inde
  çıkarımdan doğan ~35 eski uyarı var (çoğu `forEach` içinde daralan tür).
  Hepsini bir seferde düzeltmek yerine bir TABAN tutuluyor
  (`tools/js/tsc-taban.json`): satır numarasından bağımsız imza
  (`TS kodu + ileti`) başına sayı. Yeni bir imza ya da sayısı artan bir
  imza denetimi kırar; azalınca `--taban` ile taban küçültülür.
* **Küçültme** (Faz 251, `tools/js_kucult.py`): siteye inen yorumsuz betiklerin
  söz dizim ağacı kaynağınkiyle aynı olmalı.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
JS = KOK / "tools" / "js"
BIN = JS / "node_modules" / ".bin"
TABAN = JS / "tsc-taban.json"
BIRLESIK = JS / ".birlesik" / "uygulama.js"     # Faz 200 — parçaların birleşimi
ESLINT_DOSYALAR = [str(BIRLESIK.relative_to(KOK)), "web/app.js", "web/motor.js", "web/sw.js"]
_TSC_SATIR = re.compile(r"^(?P<dosya>[^(\s]+)\((?P<satir>\d+),(?P<sutun>\d+)\): error (?P<kod>TS\d+): (?P<ileti>.*)$")


def _calistir(komut: list[str]) -> subprocess.CompletedProcess:
    if not Path(komut[0]).exists():
        raise SystemExit(f"❌ {Path(komut[0]).name} yok: önce `npm ci --prefix tools/js`.")
    return subprocess.run(komut, cwd=KOK, capture_output=True, text=True)


def _birlesik_yaz() -> list[tuple[int, str]]:
    """Parçaları sayfadaki sırayla tek dosyaya yazar; (ilk satır, parça) döner."""
    parcalar = sorted((KOK / "src" / "itucap" / "arayuz" / "js").glob("*.js"))
    metin, baslar = "", []
    for p in parcalar:
        baslar.append((metin.count("\n") + 1, p.name))
        metin += p.read_text(encoding="utf-8")
    BIRLESIK.parent.mkdir(parents=True, exist_ok=True)
    BIRLESIK.write_text(metin, encoding="utf-8")
    return baslar


def eslint() -> int:
    baslar = _birlesik_yaz()
    r = _calistir([str(BIN / "eslint"), "-c", str(JS / "eslint.config.mjs"), *ESLINT_DOSYALAR])
    if r.returncode:
        print(r.stdout or r.stderr)
        print("❌ ESLint hata buldu. Birleşik dosyanın satırları → parça:")
        for satir, ad in baslar:
            print(f"   {satir:6d}  {ad}")
    else:
        print(f"✅ ESLint: {len(ESLINT_DOSYALAR)} dosya temiz.")
    return r.returncode


def tsc_hatalari() -> list[dict]:
    r = _calistir([str(BIN / "tsc"), "-p", "src/itucap/arayuz/tsconfig.json", "--pretty", "false"])
    out = []
    for satir in r.stdout.splitlines():
        m = _TSC_SATIR.match(satir.strip())
        if m:
            out.append(m.groupdict())
    if r.returncode and not out:
        print(r.stdout or r.stderr)
        raise SystemExit("❌ tsc çalışmadı.")
    return out


def imzalar(hatalar: list[dict]) -> Counter:
    return Counter(f"{h['kod']}: {h['ileti']}" for h in hatalar)


def tsc(taban_yaz: bool) -> int:
    hatalar = tsc_hatalari()
    simdi = imzalar(hatalar)
    if taban_yaz:
        TABAN.write_text(json.dumps(dict(sorted(simdi.items())), ensure_ascii=False, indent=1) + "\n",
                         encoding="utf-8")
        print(f"✍️  tsc tabanı yazıldı: {sum(simdi.values())} eski uyarı.")
        return 0
    taban = Counter(json.loads(TABAN.read_text(encoding="utf-8"))) if TABAN.exists() else Counter()
    yeni = simdi - taban
    if yeni:
        print("❌ tsc yeni hata buldu (tabanda yok):")
        for h in hatalar:
            if f"{h['kod']}: {h['ileti']}" in yeni:
                print(f"   {h['dosya']}:{h['satir']}:{h['sutun']} {h['kod']} {h['ileti']}")
        print("   Düzeltin; bilerek kabul ediyorsanız `python tools/js_denetimi.py --taban`.")
        return 1
    azalan = sum((taban - simdi).values())
    print(f"✅ tsc: yeni hata yok ({sum(simdi.values())} eski uyarı tabanda)."
          + (f" {azalan} uyarı düzeldi: `--taban` ile tabanı küçültün." if azalan else ""))
    return 0


# Ağaçlar konum bilgisi dışında aynı mı? (`regex` ve şablon `raw`'ı ağaçta.)
_AGAC = """const {parse} = require("acorn"), fs = require("fs");
const sil = (k, v) => k === "start" || k === "end" ? undefined : typeof v === "bigint" ? String(v) : v;
const [, a, b, sourceType] = process.argv;
const agac = (y) => JSON.stringify(parse(fs.readFileSync(y, "utf8"), {ecmaVersion: "latest", sourceType}), sil);
process.exit(agac(a) === agac(b) ? 0 : 3);"""


def kucultme() -> int:
    """Siteye inen her betik, yorumları atılınca da aynı program mı?"""
    sys.path[:0] = [str(KOK / "src"), str(KOK / "tools")]
    from js_kucult import yorumsuz
    from itucap import ui as UI
    sayfa = UI.render({}, deferred=True, fontlar_sonda=True)
    betikler = {f"sayfa betiği {i}": m for i, m in
                enumerate(re.findall(r"<script>(.*?)</script>", sayfa, re.S), 1)}
    for ad in ("app.js", "motor.js"):
        betikler[f"web/{ad}"] = (KOK / "web" / ad).read_text(encoding="utf-8")
    rc = 0
    for ad, kaynak in betikler.items():
        yollar = [BIRLESIK.parent / f"kucuk-{x}.js" for x in "ab"]
        yollar[0].write_text(kaynak, encoding="utf-8")
        yollar[1].write_text(yorumsuz(kaynak), encoding="utf-8")
        r = subprocess.run(["node", "-e", _AGAC, *map(str, yollar),
                            "module" if ad.endswith("motor.js") else "script"],
                           cwd=JS, capture_output=True, text=True)
        if r.returncode:
            print(f"❌ {ad}: yorumlar atılınca program değişti (tools/js_kucult.py).\n{r.stderr[-600:]}")
            rc = 1
    if not rc:
        print(f"✅ Küçültme: {len(betikler)} betik, söz dizim ağacı aynı.")
    return rc


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--taban", action="store_true", help="tsc tabanını şimdiki hâle göre yaz")
    a = ap.parse_args()
    rc = eslint()
    rc |= tsc(a.taban)
    rc |= kucultme()
    return rc


if __name__ == "__main__":
    sys.exit(main())
