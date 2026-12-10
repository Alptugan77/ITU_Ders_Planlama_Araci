"""Faz 212 — `yeni-veri` akışının takvim issue'su (yalnız REST, `gh api`).

İTÜ yeni bir akademik yılın takvimini ilan edince bir issue açar (etiket
`yeni-veri`). Aynı yıl için açık bir issue varsa hiçbir şey yapmaz: her sabah
yorum yağdırmasın.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys

ETIKET = "yeni-veri"
TAKVIM_URL = "https://www.takvim.sis.itu.edu.tr/AkademikTakvim/AkademikTakvimTablo.php"


def gh(*args: str, girdi: dict | None = None) -> object:
    komut = ["gh", "api", *args]
    if girdi is not None:
        komut += ["--input", "-"]
    r = subprocess.run(komut, input=json.dumps(girdi) if girdi is not None else None,
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout) if r.stdout.strip() else None


def baslik(yil: str) -> str:
    return f"Yeni akademik takvim: {yil}"


def govde(yil: str, kosu: str = "") -> str:
    return (f"İTÜ {yil} akademik takvimini ilan etti ({TAKVIM_URL}), araçta henüz yok.\n\n"
            "Yapılacaklar:\n"
            "- [ ] `AKADEMIK_TAKVIM`: güz ve bahar dönemlerinin başı, sonu, tatiller, finaller "
            "(`src/itucap/arayuz/js/`)\n"
            "- [ ] `KAYIT_TAKVIMI`: kayıt, ekle-bırak ve dersten çekilme günleri\n"
            "- [ ] `kontenjan_arsivi.PENCERELER` ve `kontenjan-arsivi.yml` cron satırları "
            "(kayıt penceresi)\n"
            "- [ ] `python -m itucap.pipeline takvim-denetle` temiz\n\n"
            "Elle giriliyor, çünkü tatiller ve kayıt saatleri tablodan okunup doğrulanmalı "
            "(Faz 143, 184, 212)." + (f"\n\nAkış: {kosu}" if kosu else ""))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--yillar", required=True, help="boşlukla ayrılmış, örn. '2027-2028'")
    ap.add_argument("--repo", required=True)
    ap.add_argument("--kosu", default="")
    a = ap.parse_args()
    acik = gh(f"repos/{a.repo}/issues?state=open&labels={ETIKET}&per_page=50") or []
    acik_basliklar = {i["title"] for i in acik if "pull_request" not in i}
    for yil in a.yillar.split():
        if baslik(yil) in acik_basliklar:
            print(f"{yil}: açık issue zaten var")
            continue
        try:
            gh(f"repos/{a.repo}/labels", girdi={"name": ETIKET, "color": "0e8a16",
                                                 "description": "Yılda bir gelen veri ilan edildi (Faz 212)"})
        except subprocess.CalledProcessError:
            pass                                 # etiket zaten var
        i = gh(f"repos/{a.repo}/issues", girdi={"title": baslik(yil), "labels": [ETIKET],
                                                 "body": govde(yil, a.kosu)})
        print(f"{yil}: issue açıldı #{i['number']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
