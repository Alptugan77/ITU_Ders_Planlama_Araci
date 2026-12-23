"""Faz 251 — ilk ziyaretçinin durumunu KURULUM ANINDA hesapla.

Siteye ilk gelen herkes aynı ekranı görüyor: bölüm seçilmemiş, karşılama
kartı, 267 program. Bunu görmek için telefonda ~14 saniye Python'un inip
açılması bekleniyordu. O durum kişiye bağlı değil; site kurulurken bir kez
hesaplanıp `ilk-durum.json` olarak konuyor ve sayfa hemen açılıyor.

Kurulum kodu ayrıca yazılmıyor: `web/motor.js`teki `KURULUM_PY` alınıp
sitedeki motor dosyalarıyla, yalnız `/app` yerine geçici klasörde çalıştırılıyor.
Tarayıcının hesaplayacağıyla aynı sonuç (test_faz251 karşılaştırıyor).

    python -I tools/ilk_durum.py SITE HEDEF
"""
from __future__ import annotations

import gzip
import json
import re
import shutil
import sys
import tempfile
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent


def kurulum_kodu(app: Path) -> str:
    js = (KOK / "web" / "motor.js").read_text(encoding="utf-8")
    m = re.search(r"const KURULUM_PY = `\n(.*?)`;", js, re.S)
    if not m:
        raise SystemExit("❌ web/motor.js içinde KURULUM_PY bulunamadı")
    kod = m.group(1).replace("\\\\", "\\")            # JS şablon dizgesinin kaçışı
    if '"/app"' not in kod:
        raise SystemExit("❌ KURULUM_PY artık /app kullanmıyor")
    return kod.replace('"/app"', repr(str(app)))


def hesapla(site: Path) -> dict:
    with tempfile.TemporaryDirectory(prefix="itucap-ilk-") as g:
        app = Path(g)
        shutil.copytree(site / "itucap", app / "itucap")
        shutil.copytree(site / "config", app / "config")
        (app / "data").mkdir()
        (app / "data" / "reference.sqlite3").write_bytes(
            gzip.decompress((site / "katalog.sqlite3.gz").read_bytes()))
        alan: dict = {"__name__": "ilk_durum_kurulum"}
        exec(compile(kurulum_kodu(app), "motor.js:KURULUM_PY", "exec"), alan)  # noqa: S102
        durum = json.loads(alan["_durum"]())
        alan["_state"].con.close()
        alan["_state"].ucon.close()
    durum["canRefresh"] = False        # kurulumun makinesinde httpx var, tarayıcıda yok
    durum["token"] = ""                # yerel sunucunun anahtarı; sitede kullanılmıyor
    return durum


if __name__ == "__main__":
    site, hedef = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    hedef.write_text(json.dumps(hesapla(site), ensure_ascii=False, separators=(",", ":")),
                     encoding="utf-8")
