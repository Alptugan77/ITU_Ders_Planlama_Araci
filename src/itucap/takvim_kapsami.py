"""★ Faz 184 — akademik takvim hangi dönemleri kapsıyor?

`AKADEMIK_TAKVIM` (`arayuz/js/`, JavaScript sabiti) elle giriliyor: İTÜ takvimi yılda
bir ilan ediyor. Eklenmeyen bir dönemde arayüz tahmine düşüyor (Faz 184 notu
kullanıcıya bunu söylüyor). Bu modül bakımcıya söylüyor: katalogun dönemi ya
da bir SONRAKİ dönem takvimde yoksa uyarı. Yaz (`..30`) bilerek izlenmiyor:
yaz okulu takvimi araçta yok.
"""
from __future__ import annotations

import re
from pathlib import Path

from .donem_izleyici import sonraki_donem

UI = Path(__file__).with_name("ui.py")
# Faz 187/200 — sayfanın JS'i `arayuz/js/*.js` parçalarında (eski dalda
# `arayuz/uygulama.js`); hiçbiri yoksa (statik site) `ui.py`'ye düşülüyor.
ARAYUZ = Path(__file__).with_name("arayuz")


def _js_metni() -> str | None:
    dosyalar = sorted((ARAYUZ / "js").glob("*.js")) + \
        [p for p in [ARAYUZ / "uygulama.js"] if p.is_file()]
    return "".join(p.read_text(encoding="utf-8") for p in dosyalar) if dosyalar else None


def takvim_donemleri(kaynak: str | None = None) -> set[str]:
    if kaynak is None:
        kaynak = _js_metni() or UI.read_text(encoding="utf-8")
    metin = kaynak
    m = re.search(r"const AKADEMIK_TAKVIM = \{(.*?)\n\};", metin, re.S)
    return set(re.findall(r'"(\d{6})":', m.group(1))) if m else set()


def eksik_donemler(katalog_kodu: str, takvim: set[str] | None = None) -> list[str]:
    takvim = takvim_donemleri() if takvim is None else takvim
    adaylar = [katalog_kodu, sonraki_donem(katalog_kodu)]
    if adaylar[1].endswith("30"):                     # bahardan sonra yaz → güzü de sor
        adaylar.append(sonraki_donem(adaylar[1]))
    return [k for k in adaylar if k and not k.endswith("30") and k not in takvim]
