#!/usr/bin/env python3
"""Faz 187 — `ui.py` şablonundaki CSS ve JS'i `arayuz/` dosyalarına taşır.

Bir kerelik göç aracı, ama TEKRAR çalıştırılabilir: açık dallarda `ui.py`
şablonunu düzenleyen bir değişiklik birleşince (ya da bölünmeden önceki bir
dal yeniden tabanlanınca) aynı adımlar yeniden uygulanıyor:

1. `ui.py` içinde `<style>` / ana `<script>` gövdesi hâlâ şablondaysa
   `arayuz/stil.css` ve `arayuz/uygulama.js`'e yazılıp yer tutucuyla
   değiştiriliyor (dosyalar zaten varsa ÜZERİNE yazılıyor: kaynak şablon).
2. Testlerde `ui.py`'yi metin olarak okuyan kalıplar `UI.kaynak()`e
   çevriliyor.

Kullanım:  python tools/arayuz_bol.py      (değişiklik yoksa hiçbir şey yapmaz)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
UI = KOK / "src" / "itucap" / "ui.py"
DIZIN = UI.with_name("arayuz")
SABLON = '\n_TEMPLATE = r"' + '""'

TEST_KALIPLARI = [
    'pathlib.Path(UI.__file__).read_text(encoding="utf-8")',
    'Path(UI.__file__).read_text(encoding="utf-8")',
    'open(UI.__file__.replace(".pyc", ".py"), encoding="utf-8").read()',
    'open(UI.__file__, encoding="utf-8").read()',
    'inspect.getsource(UI)',
]
UI_YOLU = re.compile(
    r'\((?:KOK|ROOT) / "src/itucap/ui\.py"\)\.read_text\(encoding="utf-8"\)'
    r'|\(KOK / "src" / "itucap" / "ui\.py"\)\.read_text\(encoding="utf-8"\)')


def bol() -> bool:
    s = UI.read_text(encoding="utf-8")
    t0 = s.index(SABLON)
    if "__UYGULAMA_JS__</script>" in s[t0:]:
        return False
    st_a = s.index("<style>\n", t0) + len("<style>\n")
    st_b = s.index("</style>", st_a)
    sc_a = s.index("\n<script>\n", st_b) + len("\n<script>\n")
    sc_b = s.index("</script>", sc_a)
    DIZIN.mkdir(exist_ok=True)
    (DIZIN / "stil.css").write_text(s[st_a:st_b], encoding="utf-8")
    (DIZIN / "uygulama.js").write_text(s[sc_a:sc_b], encoding="utf-8")
    UI.write_text(s[:st_a] + "__STIL_CSS__" + s[st_b:sc_a] + "__UYGULAMA_JS__" + s[sc_b:],
                  encoding="utf-8")
    # Faz 200 — JS parçalara (`arayuz/js/`) dağıtılır.
    import js_bol
    js_bol.main([])
    return True


def testler() -> list[str]:
    degisen = []
    for f in sorted((KOK / "tests").glob("*.py")):
        s = f.read_text(encoding="utf-8")
        e = s
        for k in TEST_KALIPLARI:
            s = s.replace(k, "UI.kaynak()")
        s = UI_YOLU.sub('__import__("itucap.ui", fromlist=["kaynak"]).kaynak()', s)
        if s != e:
            f.write_text(s, encoding="utf-8")
            degisen.append(f.name)
    return degisen


def main() -> int:
    b = bol()
    t = testler()
    print(f"ui.py {'bölündü' if b else 'zaten bölünmüş'}; {len(t)} test dosyası güncellendi")
    for ad in t:
        print("  ", ad)
    if t:
        print("Sonra: ruff check --fix tests  (kullanılmayan pathlib/inspect içe aktarmaları)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
