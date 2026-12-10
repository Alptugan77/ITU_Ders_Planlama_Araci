"""★★ FAZ 196 — OBS Ders Katalog Formu: haftalık konular, tanım, kaynaklar.

    GET /public/DersKatalog/DersKatalogBilgiBransDersKodu?bransKodu=BLG&dersNo=223

`dersNo` sonundaki **E olmadan** veriliyor: Türkçe ve İngilizce şube aynı
formu paylaşıyor (sayfadaki kod hücresi "BLG223-BLG223E"). Bu yüzden anahtar
"BLG 223"; "BLG 223E" de aynı kayda düşüyor.

Formda olanlar (09.12.2026, cihaz tarayıcısıyla bakıldı):

* ad (TR/EN), bölüm, ders dili, kredi / AKTS / T-U-L saatleri,
* ders önşartı ve sınıf önşartı (metin olarak; önşartın asıl kaynağı yine
  Ders Planları — burada yalnız gösterim için),
* tanım, amaç, öğrenme çıktıları (TR ve EN),
* **DERS PLANI** ve **COURSE PLAN**: 14 haftanın konusu,
* ders kitabı, diğer kaynaklar, ödev ve projeler, lab, bilgisayar kullanımı.

⚠️ Değerlendirme ağırlıkları (vize/final yüzdesi) bu formda **yok**.
⚠️ Olmayan ders HTTP 200 döner, tablo yoktur → `Bulunamadi`.

Ağa dokunan kod `sources/obs_ders_katalog.py`'de; bu modül tarayıcıda da
(Pyodide) çalışabilsin diye yalnız standart kütüphane kullanıyor.
"""
from __future__ import annotations

import json
import re
import sqlite3
from html.parser import HTMLParser

from . import db


class Bulunamadi(Exception):
    """OBS bu ders için katalog formu döndürmedi."""


# ------------------------------------------------------------------ kod
_KOD = re.compile(r"^\s*([A-ZÇĞİÖŞÜ]{2,4})\s*(\d{3})([A-Z]?)\s*$")


def anahtar(kod: str) -> str | None:
    """'BLG 223E' / 'blg223' → 'BLG 223'. Tanınmayan kod → None."""
    m = _KOD.match((kod or "").upper())
    if not m:
        return None
    return f"{m.group(1)} {m.group(2)}"


def istek_parametreleri(kod: str) -> dict:
    a = anahtar(kod)
    if not a:
        raise ValueError(f"ders kodu tanınmadı: {kod!r}")
    brans, no = a.split()
    return {"bransKodu": brans, "dersNo": no}


# --------------------------------------------------------------- ayrıştır
class _Satirlar(HTMLParser):
    """Bütün tabloları satır → hücre listesine düzleştirir.

    Hücre: {"tag": "th"/"td", "text": düz metin, "rowspan": int,
            "li": [liste maddeleri]}. `<br>` satır sonu olur.
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.satirlar: list[list[dict]] = []
        self._satir: list[dict] | None = None
        self._hucre: dict | None = None
        self._li: list[str] | None = None
        self._derinlik = 0          # iç içe tablolarda dış hücreyi kapatma

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "tr":
            self._satir = []
            self.satirlar.append(self._satir)
        elif tag in ("td", "th") and self._satir is not None:
            try:
                rs = int(a.get("rowspan") or 1)
            except ValueError:
                rs = 1
            self._hucre = {"tag": tag, "parca": [], "rowspan": rs, "li": []}
            self._satir.append(self._hucre)
        elif tag == "br" and self._hucre is not None:
            self._hucre["parca"].append(_SATIR)
        elif tag == "li" and self._hucre is not None:
            self._li = []
        elif tag == "table":
            # İç tablo başlayınca dıştaki hücre artık metin toplamasın.
            self._derinlik += 1
            self._hucre = None

    def handle_endtag(self, tag):
        if tag == "li" and self._hucre is not None and self._li is not None:
            madde = _temiz("".join(self._li))
            if madde:
                self._hucre["li"].append(madde)
            self._li = None
            self._hucre["parca"].append(_SATIR)
        elif tag in ("td", "th"):
            self._hucre = None
        elif tag == "table":
            self._derinlik -= 1

    def handle_data(self, data):
        if self._hucre is None:
            return
        self._hucre["parca"].append(data)
        if self._li is not None:
            self._li.append(data)

    def bitir(self) -> list[list[dict]]:
        for satir in self.satirlar:
            for h in satir:
                h["text"] = _temiz("".join(h.pop("parca")), satir_sonu=True)
        return [s for s in self.satirlar if s]


_SATIR = "\x00"     # <br> ve </li>; kaynaktaki satır sonları sıradan boşluk


def _temiz(s: str, satir_sonu: bool = False) -> str:
    """Boşlukları tekleştir. `satir_sonu`: <br>/<li> sınırları "\n" kalır."""
    if satir_sonu:
        satirlar = [re.sub(r"\s+", " ", x.replace("\xa0", " ")).strip() for x in s.split(_SATIR)]
        return "\n".join(x for x in satirlar if x)
    return re.sub(r"\s+", " ", s.replace("\xa0", " ").replace(_SATIR, " ")).strip()


def _tek(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def _etiket_sonrasi(metin: str, etiket: str) -> str | None:
    """'Dersin Adı: Veri Yapıları' → 'Veri Yapıları'."""
    i = metin.find(etiket)
    if i < 0:
        return None
    kalan = metin[i + len(etiket):]
    return _tek(kalan.lstrip(" :\n"))


# th başlığının ilk satırı → (alan, EN satırı ayrı mı)
_IKILI = {
    "Dersin Tanımı": "tanim",
    "Dersin Amacı": "amac",
    "Dersin Öğrenme Çıktıları": "ciktilar",
    "Ödevler ve Projeler": "odevler",
    "Laboratuar Uygulamaları": "lab",
    "Bilgisayar Kullanımı": "bilgisayar",
    "Diğer Uygulamalar": "diger",
}
_TEK = {
    "Ders Kitabı": ("kitap", "tr"),
    "Textbook": ("kitap", "en"),
    "Diğer Kaynaklar": ("kaynaklar", "tr"),
    "Other References": ("kaynaklar", "en"),
}
_LISTELI = {"amac", "ciktilar"}


def parse(html: str, kod: str = "") -> dict:
    """Formu sözlüğe çevirir. Tablo yoksa `Bulunamadi`."""
    p = _Satirlar()
    p.feed(html or "")
    satirlar = p.bitir()
    if not any(h["tag"] in ("td", "th") for s in satirlar for h in s) or \
            not any(h["text"].startswith("DERS KATALOG FORMU") for s in satirlar for h in s):
        raise Bulunamadi(kod)

    v: dict = {"anahtar": anahtar(kod) or "", "kodlar": [], "ad": {}, "dil": "",
               "kredi": None, "akts": None, "saat": None,
               "onsart": "", "sinifOnsart": "",
               "haftalar": {"tr": [], "en": []}}
    bekleyen: str | None = None     # bir önceki satırdaki rowspan=2 başlığın alanı
    plan_dili: str | None = None
    for satir in satirlar:
        ilk = satir[0]
        bas = ilk["text"].split("\n")[0].strip() if ilk["tag"] == "th" else ""
        # --- haftalık plan
        if bas in ("DERS PLANI", "COURSE PLAN"):
            plan_dili = "tr" if bas == "DERS PLANI" else "en"
            continue
        if plan_dili and ilk["tag"] == "th" and ilk["text"].isdigit() and len(satir) >= 2:
            v["haftalar"][plan_dili].append({"hafta": int(ilk["text"]),
                                             "konu": _tek(satir[1]["text"])})
            continue
        if plan_dili and bas in ("Hafta", "Weeks"):
            continue
        # --- iki dilli alanların EN satırı (başlıksız tek hücre)
        if bekleyen and ilk["tag"] == "td":
            v[bekleyen]["en"] = _alan_deger(ilk, bekleyen)
            bekleyen = None
            continue
        bekleyen = None
        # --- üst bilgiler (td içinde <strong>Etiket</strong>: değer)
        for h in satir:
            t = h["text"]
            if (d := _etiket_sonrasi(t, "Dersin Adı")) is not None and "Course Name" not in t:
                v["ad"]["tr"] = d
            elif (d := _etiket_sonrasi(t, "Course Name")) is not None:
                v["ad"]["en"] = d
            elif (d := _etiket_sonrasi(t, "Dersin Dili (Course Language)")) is not None:
                v["dil"] = d
            elif (d := _etiket_sonrasi(t, "Ders önşartı (Course prerequisite)")) is not None:
                v["onsart"] = d
            elif (d := _etiket_sonrasi(t, "Sınıf önşartı (Class prerequisite)")) is not None:
                v["sinifOnsart"] = d
        # --- kod / kredi satırı: "BLG223-BLG223E", 3.5, 8, 3, 1, 0
        if len(satir) == 6 and all(h["tag"] == "td" for h in satir) and \
                re.match(r"^[A-ZÇĞİÖŞÜ]{2,4}\d{3}", satir[0]["text"]):
            v["kodlar"] = [re.sub(r"^([A-ZÇĞİÖŞÜ]+)(\d)", r"\1 \2", k.strip())
                           for k in satir[0]["text"].split("-") if k.strip()]
            v["kredi"] = _sayi(satir[1]["text"])
            v["akts"] = _sayi(satir[2]["text"])
            v["saat"] = [_sayi(h["text"]) for h in satir[3:6]]
            continue
        # --- başlıklı alanlar
        if bas in _IKILI and len(satir) >= 2:
            alan = _IKILI[bas]
            v[alan] = {"tr": _alan_deger(satir[1], alan), "en": [] if alan in _LISTELI else ""}
            if ilk["rowspan"] >= 2:
                bekleyen = alan
            continue
        if bas in _TEK and len(satir) >= 2:
            alan, dil = _TEK[bas]
            v.setdefault(alan, {"tr": "", "en": ""})[dil] = _bos_degil(satir[1]["text"])
    if not v["anahtar"] and v["kodlar"]:
        v["anahtar"] = anahtar(v["kodlar"][0]) or ""
    if not v["anahtar"]:
        raise Bulunamadi(kod)
    # Bazı derslerin formu iskelet: başlıklar var, içerik yok (ELK 211).
    v["dolu"] = bool(v["haftalar"]["tr"] or v["haftalar"]["en"]
                     or (v.get("tanim") or {}).get("tr") or (v.get("tanim") or {}).get("en"))
    return v


def _alan_deger(h: dict, alan: str):
    if alan in _LISTELI:
        return [m for m in h["li"] if _bos_degil(m)] or ([h["text"]] if _bos_degil(h["text"]) else [])
    return _bos_degil(h["text"])


def _bos_degil(s: str) -> str:
    """OBS boş alanlara "-" ya da "Yok" yazabiliyor."""
    return "" if s.strip() in ("", "-", "--", ".") else s


def _sayi(s: str):
    try:
        f = float(s.replace(",", "."))
    except (ValueError, AttributeError):
        return None
    return int(f) if f.is_integer() else f


# -------------------------------------------------------------------- DB
def tablo_kur(con: sqlite3.Connection) -> None:
    con.execute("""CREATE TABLE IF NOT EXISTS ders_icerik (
        anahtar    TEXT PRIMARY KEY,       -- 'BLG 223' (E'siz)
        durum      TEXT NOT NULL,          -- 'ok' | 'yok'
        veri       TEXT,                   -- parse() çıktısı, JSON
        cekildi    TEXT NOT NULL)""")


def kaydet(con: sqlite3.Connection, veri: dict) -> None:
    tablo_kur(con)
    con.execute("""INSERT INTO ders_icerik(anahtar, durum, veri, cekildi) VALUES (?,?,?,?)
                   ON CONFLICT(anahtar) DO UPDATE SET durum=excluded.durum,
                     veri=excluded.veri, cekildi=excluded.cekildi""",
                (veri["anahtar"], "ok", json.dumps(veri, ensure_ascii=False,
                                                    separators=(",", ":")), db.now()))
    con.commit()


def yok_kaydet(con: sqlite3.Connection, kod: str) -> None:
    """'Formu yok' da bilgi: her koşuda yeniden sorulmasın."""
    a = anahtar(kod)
    if not a:
        return
    tablo_kur(con)
    con.execute("""INSERT INTO ders_icerik(anahtar, durum, veri, cekildi) VALUES (?,?,NULL,?)
                   ON CONFLICT(anahtar) DO UPDATE SET durum='yok', veri=NULL,
                     cekildi=excluded.cekildi""", (a, "yok", db.now()))
    con.commit()


def getir(con: sqlite3.Connection, kod: str) -> dict | None:
    """Bir dersin formu; yoksa ya da hiç çekilmediyse None."""
    a = anahtar(kod)
    if not a:
        return None
    try:
        r = con.execute("SELECT veri FROM ders_icerik WHERE anahtar=? AND durum='ok'",
                        (a,)).fetchone()
    except sqlite3.OperationalError:          # tablo yok: hiç çekilmemiş
        return None
    return json.loads(r[0]) if r and r[0] else None


def cekilenler(con: sqlite3.Connection, en_yeni: str | None = None) -> set[str]:
    """Zaten bilinen anahtarlar (`en_yeni` verilirse o tarihten yeniler)."""
    try:
        if en_yeni:
            q = con.execute("SELECT anahtar FROM ders_icerik WHERE cekildi >= ?", (en_yeni,))
        else:
            q = con.execute("SELECT anahtar FROM ders_icerik")
        return {r[0] for r in q}
    except sqlite3.OperationalError:
        return set()


def kapsam(con: sqlite3.Connection) -> dict:
    try:
        r = dict(con.execute("SELECT durum, COUNT(*) FROM ders_icerik GROUP BY durum").fetchall())
    except sqlite3.OperationalError:
        r = {}
    return {"ok": r.get("ok", 0), "yok": r.get("yok", 0)}


def brans_dosyalari(con: sqlite3.Connection) -> dict[str, dict]:
    """Yayınlanan site için: branş → {anahtar: veri}. Site katalogu
    şişmesin diye içerik ayrı JSON dosyalarına çıkıyor (Faz 185 telefon hızı)."""
    out: dict[str, dict] = {}
    try:
        rows = con.execute("SELECT anahtar, veri FROM ders_icerik WHERE durum='ok'").fetchall()
    except sqlite3.OperationalError:
        return out
    for a, veri in rows:
        v = json.loads(veri)
        if v.get("dolu"):           # iskelet formlar sitede yer kaplamasın
            out.setdefault(a.split()[0], {})[a] = v
    return out
