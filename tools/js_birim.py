"""★ Faz 226 — arayüz JavaScript'inin hızlı birim testleri (node:test + jsdom).

    npm ci --prefix tools/js        # bir kez
    python tools/js_birim.py        # sayfayı kur, testleri koş (~3 sn)
    python tools/js_birim.py --yalniz-kur   # yalnız sayfa.html

Sayfa, statik sitedeki gibi verisiz kabuk olarak kuruluyor
(`ui.render({}, deferred=True)`), `tools/js/.birlesik/sayfa.html`e yazılıyor;
testler (`tools/js/birim/*.test.mjs`) onu jsdom'da açıp saf işlevleri
çağırıyor. Tarayıcı testleri (Playwright) yerini korur: bunlar arayüzü
değil, hesap yapan küçük işlevleri saniyeler içinde sınar.
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
JS = KOK / "tools" / "js"
BIRIM = JS / "birim"
SAYFA = JS / ".birlesik" / "sayfa.html"


def sayfa_kur() -> Path:
    sys.path.insert(0, str(KOK / "src"))
    from itucap import ui
    SAYFA.parent.mkdir(parents=True, exist_ok=True)
    SAYFA.write_text(ui.render({}, deferred=True), encoding="utf-8")
    return SAYFA


def test_dosyalari() -> list[Path]:
    return sorted(BIRIM.glob("*.test.mjs"))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--yalniz-kur", action="store_true", help="yalnız sayfa.html'i yaz")
    a = ap.parse_args(argv)
    sayfa_kur()
    if a.yalniz_kur:
        print(f"✓ {SAYFA.relative_to(KOK)}")
        return 0
    if not (JS / "node_modules" / "jsdom").is_dir():
        print("❌ jsdom yok: önce `npm ci --prefix tools/js`.", file=sys.stderr)
        return 2
    komut = ["node", "--test", *[str(p.relative_to(KOK)) for p in test_dosyalari()]]
    return subprocess.run(komut, cwd=KOK).returncode


if __name__ == "__main__":
    raise SystemExit(main())
