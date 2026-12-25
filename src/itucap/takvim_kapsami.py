"""★ Faz 184 / Faz 232 — akademik takvim hangi dönemleri kapsıyor ve tek kaynak.

Faz 232 ile `AKADEMIK_TAKVIM` ve `KAYIT_TAKVIMI` verisi tek kaynak olarak
`config/akademik-takvim.toml` dosyasında tutulur; `ui.render()` ikisini JSON
olarak sayfaya gömer, bu modül de hem Python hem bakımcı uyarıları için
aynı TOML dosyasını okur.

⚠️ `ENGINE` listesinde (tarayıcıdaki Pyodide paketine girer): `sources/`
veya ağ bağımlılığı içermez, import anında dosya okumaz.
"""
from __future__ import annotations

import datetime as dt
import re
import tomllib
from pathlib import Path

from . import config

UI = Path(__file__).with_name("ui.py")
ARAYUZ = Path(__file__).with_name("arayuz")


def _sonraki_donem(kod: str) -> str:
    """`202710` → `202720` → `202730` → `202810`. Çözemezse boş."""
    k = str(kod or "")
    if len(k) != 6 or not k.isdigit():
        return ""
    yil, yari = int(k[:4]), k[4:]
    return {"10": f"{yil}20", "20": f"{yil}30", "30": f"{yil + 1}10"}.get(yari, "")


def takvim_dosyasi() -> Path:
    aday = config.ROOT / "config" / "akademik-takvim.toml"
    if aday.is_file():
        return aday
    return Path(__file__).resolve().parents[2] / "config" / "akademik-takvim.toml"


def yukle(yol: Path | None = None) -> tuple[dict[str, dict], list[list[str]]]:
    """`config/akademik-takvim.toml` dosyasından `(AKADEMIK_TAKVIM, KAYIT_TAKVIMI)` okur."""
    hedef = yol or takvim_dosyasi()
    if not hedef.is_file():
        return {}, []
    veri = tomllib.loads(hedef.read_text(encoding="utf-8"))
    ak: dict[str, dict] = {}
    for term, d in sorted((veri.get("donem") or {}).items()):
        ak[str(term)] = {
            "bas": str(d.get("bas") or ""),
            "son": str(d.get("son") or ""),
            "final": [str(x) for x in (d.get("final") or [])],
            "tatil": [[str(x) for x in t] for t in (d.get("tatil") or [])],
        }
    kayit = [
        [str(k.get("bas") or ""), str(k.get("son") or ""), str(k.get("aciklama") or "")]
        for k in (veri.get("kayit") or [])
    ]
    return ak, kayit


def diger_tarihler(yol: Path | None = None) -> list[list[str]]:
    """Faz 286: kayıt dışındaki resmî tarihler, `[baş, son, açıklama, tür]`."""
    hedef = yol or takvim_dosyasi()
    if not hedef.is_file():
        return []
    veri = tomllib.loads(hedef.read_text(encoding="utf-8"))
    return sorted([str(k.get(a) or "") for a in ("bas", "son", "aciklama", "tur")] for k in (veri.get("diger") or []))


# Final satırları takvimdeki aralığın biraz dışına da düşebiliyor (ek sınav,
# ertelenen sınav). Dönemlerin aralıkları birbirine değmiyor.
FINAL_PAY_GUN = 14


def final_araligi(term: str, takvim: dict[str, dict] | None = None) -> tuple[dt.date, dt.date] | None:
    """Dönemin final satırlarının düşebileceği tarih aralığı; takvim yoksa None."""
    ak = yukle()[0] if takvim is None else takvim
    f = (ak.get(str(term)) or {}).get("final") or []
    if len(f) != 2:
        return None
    pay = dt.timedelta(days=FINAL_PAY_GUN)
    return dt.date.fromisoformat(f[0]) - pay, dt.date.fromisoformat(f[1]) + pay


def _js_metni() -> str | None:
    dosyalar = sorted((ARAYUZ / "js").glob("*.js")) + \
        [p for p in [ARAYUZ / "uygulama.js"] if p.is_file()]
    return "".join(p.read_text(encoding="utf-8") for p in dosyalar) if dosyalar else None


def takvim_donemleri(kaynak: str | None = None) -> set[str]:
    if kaynak is None:
        ak, _ = yukle()
        if ak:
            return set(ak.keys())
        kaynak = _js_metni() or UI.read_text(encoding="utf-8")
    m = re.search(r"const AKADEMIK_TAKVIM = \{(.*?)\n\};", kaynak, re.S)
    return set(re.findall(r'"(\d{6})":', m.group(1))) if m else set()


def eksik_donemler(katalog_kodu: str, takvim: set[str] | None = None,
                   *, yaz_dahil: bool = False) -> list[str]:
    takvim = takvim_donemleri() if takvim is None else takvim
    adaylar = [katalog_kodu, _sonraki_donem(katalog_kodu)]
    if adaylar[1].endswith("30"):                     # bahardan sonra yaz → güzü de sor
        adaylar.append(_sonraki_donem(adaylar[1]))
    return [
        k for k in adaylar
        if k and (yaz_dahil or not k.endswith("30")) and k not in takvim
    ]
