"""Faz 192 — `kaynak-denetimi` akışının issue adımı (yalnız REST, `gh api`).

* Denetim kırmızı ve açık alarm yok → yeni issue (etiket `kaynak-alarmi`).
* Denetim kırmızı ve açık alarm var → rapor yorum olarak eklenir.
* Denetim yeşil ve açık alarm var → "düzeldi" yorumu, issue kapanır.
* Denetim yeşil ve alarm yok → hiçbir şey.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys

ETIKET = "kaynak-alarmi"
BASLIK = "Veri kaynağı alarmı"


def gh(*args: str, girdi: dict | None = None) -> object:
    komut = ["gh", "api", *args]
    if girdi is not None:
        komut += ["--input", "-"]
    r = subprocess.run(komut, input=json.dumps(girdi) if girdi is not None else None,
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout) if r.stdout.strip() else None


def acik_alarm(repo: str) -> dict | None:
    sonuc = gh(f"repos/{repo}/issues?state=open&labels={ETIKET}&per_page=10")
    return next((i for i in sonuc or [] if "pull_request" not in i), None)


def karar(rc: int, acik: dict | None) -> str:
    """'ac' | 'yorum' | 'kapat' | 'yok'."""
    if rc:
        return "yorum" if acik else "ac"
    return "kapat" if acik else "yok"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rc", type=int, required=True)
    ap.add_argument("--rapor", required=True)
    ap.add_argument("--repo", required=True)
    ap.add_argument("--kosu", default="")
    a = ap.parse_args()
    rapor = open(a.rapor, encoding="utf-8").read()
    kosu = f"\n\nAkış: {a.kosu}" if a.kosu else ""
    acik = acik_alarm(a.repo)
    k = karar(a.rc, acik)
    if k == "ac":
        try:
            gh(f"repos/{a.repo}/labels", girdi={"name": ETIKET, "color": "d93f0b",
                                                 "description": "Bir veri kaynağı beklenen biçimde değil (Faz 192)"})
        except subprocess.CalledProcessError:
            pass                                 # etiket zaten var
        i = gh(f"repos/{a.repo}/issues", girdi={
            "title": BASLIK, "labels": [ETIKET],
            "body": ("Haftalık kaynak denetimi bir veri kaynağını beklenen biçimde bulamadı. "
                     "Kaynak sayfa yapısını değiştirmiş, kapanmış ya da geçici olarak "
                     "erişilemiyor olabilir. Ayrıştırıcı sessizce boş veri üretmeden önce "
                     "bakılmalı.\n\n" + rapor + kosu)})
        print(f"issue açıldı: #{i['number']}")
    elif k == "yorum":
        gh(f"repos/{a.repo}/issues/{acik['number']}/comments", girdi={"body": rapor + kosu})
        print(f"issue #{acik['number']} güncellendi")
    elif k == "kapat":
        gh(f"repos/{a.repo}/issues/{acik['number']}/comments",
           girdi={"body": "Bütün kaynaklar yeniden beklenen biçimde; kapatılıyor.\n\n" + rapor + kosu})
        gh("-X", "PATCH", f"repos/{a.repo}/issues/{acik['number']}", girdi={"state": "closed"})
        print(f"issue #{acik['number']} kapatıldı")
    else:
        print("alarm yok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
