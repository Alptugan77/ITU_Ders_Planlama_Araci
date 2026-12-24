"""★★ FAZ 245 — GÜNLÜK VERİ: site yayını beklemeden değişen bilgiler.

Site kataloğu yalnız yeniden yayınlanınca tazeleniyor (son yayın haftalar
önce olabilir). Final yerleri ise dönemin son haftalarında gün gün
açıklanıyor: 22.12.2026'da "İlgili Bölümce Açıklanacak" yazan sınavın yeri
OBS'de belli olsa da sitede görünmüyordu.

Akış (`.github/workflows/gunluk-veri.yml`) her sabah bu modülle küçük JSON
dosyaları üretip `gunluk-veri` dalına yazıyor; tarayıcı dosyayı
raw.githubusercontent.com'dan okuyor (canlı kontenjanla aynı yol, Faz 186).
Sitenin yeniden yayınlanması gerekmiyor.

Dosya `finaller.json`:
    {"term": "202710", "zaman": "…Z", "brans": 350,
     "finaller": {"12462": [["2027-01-08", 900, 1020, "final", "yer", 0]]}}

★ Faz 246 — ikinci dosya `gunluk.json` (birkaç KB): yemekhane menüsü ve
Öğrenci İşleri duyuruları.
    {"menu": {"zaman": "…Z", "gun": {"2026-12-23": {
        "ogle": {"yemek": ["Fırın Piliç", …], "alerjen": [["Süt…"], …], "kcal": 1240}, "aksam": {…}}}},
     "duyurular": {"zaman": "…Z", "liste": [{"tarih": "2026-12-17", "baslik": "…", "url": "https://…"}]}}

⚠️ **CRN dönemler arasında yeniden kullanılıyor.** Dosya dönemini taşıyor ve
yalnız o dönemin final aralığına düşen satırlar yazılıyor; tarayıcı da
dönemi tutmayan dosyayı yok sayıyor. Aksi hâlde Şubat'ta bahar şubesine güz
finali yazılırdı.
⚠️ **Eski veri yeninin üstüne yazılmıyor.** OBS kapalıysa katalogdaki eski
satırlar "bugünün verisi" gibi yayınlanmaz: çekim bugün yapılmamışsa ya da
branşların yarısından azı okunduysa dosya olduğu gibi kalıyor.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

from . import config, takvim_kapsami

# Finaller ilk sınavdan bu kadar gün önce çekilmeye başlanıyor; ek sınav ve
# ertelenenler için sonrasında da biraz pay var (`FINAL_PAY_GUN`).
FINAL_ONCE_GUN = 45
FINAL_PAY_GUN = takvim_kapsami.FINAL_PAY_GUN
final_araligi = takvim_kapsami.final_araligi


def _simdi() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def final_zamani(term: str, bugun: dt.date, takvim: dict[str, dict] | None = None) -> bool:
    """Bugün bu dönemin finallerini çekmeye değer mi?"""
    a = final_araligi(term, takvim)
    if not a:
        return False
    ilk = a[0] + dt.timedelta(days=FINAL_PAY_GUN)
    return ilk - dt.timedelta(days=FINAL_ONCE_GUN) <= bugun <= a[1]


def final_donemi(bugun: dt.date, takvim: dict[str, dict] | None = None) -> str:
    """★ Faz 253 — bugün finalleri çekilecek DÖNEM; yoksa boş.

    Kataloğun dönemi değil: bahar programı güz finallerinin ortasında (4 Ocak)
    yayınlanıyor ve katalog o gün bahara geçiyor. Kataloğa bakılsaydı sınav
    yerlerinin en çok açıklandığı haftada çekim dururdu. İki dönemin zamanı
    üst üste binerse finalleri henüz bitmemiş olan (ikisi de öyleyse ilki)."""
    ak = takvim_kapsami.yukle()[0] if takvim is None else takvim
    adaylar = [t for t in sorted(ak) if final_zamani(t, bugun, ak)]
    suren = [t for t in adaylar if bugun.isoformat() <= ak[t]["final"][1]]
    return (suren or adaylar[-1:] or [""])[0]


def finaller_json(con: sqlite3.Connection, term: str, bugun: dt.date,
                  takvim: dict[str, dict] | None = None) -> tuple[dict | None, str]:
    """`final_exam` tablosundan dosya içeriği; yayınlanmayacaksa (None, neden)."""
    aralik = final_araligi(term, takvim)
    if not aralik:
        return None, f"{term} akademik takvimde yok"
    try:
        kosu = con.execute(
            "SELECT status, COUNT(*) FROM final_exam_run WHERE fetched_at >= ? GROUP BY status",
            (bugun.isoformat(),)).fetchall()
        brans = con.execute(
            "SELECT COUNT(DISTINCT substr(course_code, 1, instr(course_code || ' ', ' ') - 1))"
            " FROM lesson WHERE course_code IS NOT NULL").fetchone()[0]
    except sqlite3.OperationalError as e:
        return None, f"tablo yok: {e}"
    okunan = sum(n for _, n in kosu)
    if not okunan or okunan * 2 < brans:
        return None, f"bugün yalnız {okunan}/{brans} branş okundu"
    out: dict[str, list] = {}
    disarida = 0
    for crn, d, s, e, k, p, t in con.execute(
            "SELECT crn, exam_date, start_min, end_min, kind, place, place_tba"
            " FROM final_exam ORDER BY crn, exam_date, start_min"):
        if not aralik[0].isoformat() <= d <= aralik[1].isoformat():
            disarida += 1
            continue
        out.setdefault(str(crn), []).append([d, s, e, k, p or "", int(bool(t))])
    if not out:
        return None, f"{term} aralığında final satırı yok ({disarida} satır başka dönemin)"
    return {"term": str(term), "zaman": _simdi(), "brans": okunan, "finaller": out}, ""


def yaz(yol: Path, veri: dict) -> None:
    """Dosyayı yaz. İçerik aynı kalsa da `zaman` yenileniyor: "bu sabah
    bakıldı, değişmemiş" ile "günlerdir bakılmadı" ayrı şeyler."""
    yol.parent.mkdir(parents=True, exist_ok=True)
    yol.write_text(json.dumps(veri, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


# ------------------------------------------------------- ★ Faz 246: menü
# İTÜ Mobil uygulamasının herkese açık ucu (girişsiz). `MenuTemplateKeyId`
# 0 öğle, 1 akşam. ⚠️ Belgelenmemiş bir uç: biçim değişirse parça düşer,
# dünkü menü kalır.
MENU_URL = "https://mobil.itu.edu.tr/v2/service/service.aspx"
OGUNLER = (("ogle", 0), ("aksam", 1))
MENU_GUN = 8
DUYURU_URL = config.DIS_BAGLANTILAR["duyurular"]["url"]
DUYURU_GUN, DUYURU_SAYI = 45, 8


def _metin(v, boy: int = 200) -> str:
    return re.sub(r"\s+", " ", str(v or "")).strip()[:boy]


def menu_oku(ham: dict) -> dict | None:
    """Tek öğünün cevabı → {"yemek", "alerjen", "kcal"}; menü yoksa None."""
    yemek, alerjen = [], []
    for f in ham.get("FoodList") or []:
        ad = _metin((f or {}).get("FoodName"), 80)
        if not ad or ad in yemek:
            continue
        yemek.append(ad)
        # Kaynak aynı alerjeni her malzeme için ayrı yazıyor (Faz 248).
        alerjen.append(list(dict.fromkeys(_metin(a, 80) for a in (f.get("FoodSideEffects") or []) if _metin(a))))
    if not yemek:
        return None
    # "1.240,56" ya da "1240.56"; makul aralığın dışındaki sayı yazılmıyor.
    k = str(ham.get("KaloriValue") or "0").strip()
    try:
        kcal = round(float(k.replace(".", "").replace(",", ".") if "," in k else k))
    except ValueError:
        kcal = 0
    return {"yemek": yemek, "alerjen": alerjen, "kcal": kcal if 200 <= kcal <= 4000 else 0}


def menu_topla(al, bugun: dt.date, eski: dict | None = None, bekle: float = 0.5) -> dict:
    """`al(params) -> dict` ile önümüzdeki günler. Boş gelen günde daha önce
    alınmış menü (varsa) korunuyor. Hiç menü yoksa ValueError."""
    gunler: dict[str, dict] = {}
    for i in range(MENU_GUN):
        g = (bugun + dt.timedelta(days=i)).isoformat()
        o = dict(((eski or {}).get("gun") or {}).get(g) or {})
        for ad, no in OGUNLER:
            m = menu_oku(al({"method": "GetDailyFoodMenuByDate", "MenuTemplateKeyId": no, "Day": g}) or {})
            if m:
                o[ad] = m
            time.sleep(bekle)
        if o:
            gunler[g] = o
    if not gunler:
        raise ValueError("hiçbir gün için menü yok")
    return {"zaman": _simdi(), "gun": gunler}


# --------------------------------------------------- ★ Faz 246: duyurular
_TARIH = re.compile(r"(?<!\d)(\d{2})\.(\d{2})\.(20\d\d)(?!\d)")


class _Duyuru(HTMLParser):
    """Sayfayı (bağlantı, metin) akışına çevirir: her tarih, kendisinden
    önceki (ya da içinde durduğu) son anlamlı bağlantıya ait."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out: list[tuple[str, str, str]] = []
        self._href = None
        self._metin: list[str] = []
        self._son: tuple[str, str] | None = None
        self._atla = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self._atla += 1
        elif tag == "a":
            self._href, self._metin = dict(attrs).get("href") or "", []

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self._atla = max(0, self._atla - 1)
        elif tag == "a" and self._href is not None:
            self._bitir()

    def _bitir(self):
        ham = " ".join(self._metin)
        t = _TARIH.search(ham)
        ad = _metin(_TARIH.sub(" ", ham).strip(" -–|·"))
        if len(ad) >= 12 and self._href and not self._href.startswith(("#", "javascript:", "mailto:")):
            self._son = (self._href, ad)
            if t:
                self._yaz(t)
        self._href = None

    def _yaz(self, t):
        if self._son:
            self.out.append((*self._son, f"{t[3]}-{t[2]}-{t[1]}"))
            self._son = None

    def handle_data(self, data):
        if self._atla:
            return
        if self._href is not None:
            self._metin.append(data)
        elif t := _TARIH.search(data):
            self._yaz(t)


def duyurular_oku(html: str, bugun: dt.date) -> list[dict]:
    """Öğrenci İşleri duyuru sayfası → son duyurular, en yeni önce.

    ⚠️ Yalnız `https` ve `itu.edu.tr` adresleri: bağlantı sitede
    gösteriliyor. Üçten az tarihli bağlantı bulunursa sayfa yapısı değişmiş
    demektir; boş liste yerine hata."""
    p = _Duyuru()
    p.feed(html)
    if len(p.out) < 3:
        raise ValueError(f"duyuru listesi okunamadı ({len(p.out)} satır)")
    sinir = (bugun - dt.timedelta(days=DUYURU_GUN)).isoformat()
    out, gorulen = [], set()
    for href, ad, tarih in p.out:
        url = urljoin(DUYURU_URL, href.strip())
        ev = urlparse(url)
        if ev.scheme != "https" or not re.search(r"(^|\.)itu\.edu\.tr$", ev.hostname or ""):
            continue
        if url in gorulen or not sinir <= tarih <= bugun.isoformat():
            continue
        gorulen.add(url)
        out.append({"tarih": tarih, "baslik": ad, "url": url})
    return sorted(out, key=lambda d: d["tarih"], reverse=True)[:DUYURU_SAYI]


def oku(yol: Path) -> dict:
    try:
        return json.loads(yol.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def parca_yaz(yol: Path, ad: str, veri: dict) -> None:
    """`gunluk.json`un tek parçasını yenile; öteki parça olduğu gibi kalsın."""
    yaz(yol, {**oku(yol), ad: veri})
