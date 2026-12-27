"""Rate-limit'li HTTP istemcisi + ham yanıt arşivi (WP1.7).

OBS'yi yormamak için istekler arası bekleme ve exponential backoff vardır.
Her yanıt diske arşivlenir; sayfa yapısı değiştiğinde eski parse'ı debug
edebilmek için bu arşiv kritiktir.
"""
from __future__ import annotations

import hashlib
import re
import shutil
import time
from datetime import date, timedelta
from pathlib import Path

import httpx

from . import config

_ARCHIVE_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def prune_archive(keep_days: int = 14, archive_dir: Path | None = None) -> int:
    """`keep_days` günden eski günlük ham HTML arşiv klasörlerini siler."""
    kok = archive_dir if archive_dir is not None else config.ARCHIVE_DIR
    if keep_days < 0 or not kok.exists():
        return 0
    sinir = (date.today() - timedelta(days=keep_days)).isoformat()
    silinen = 0
    for d in kok.iterdir():
        if not d.is_dir() or not _ARCHIVE_DATE_RE.match(d.name):
            continue
        if d.name < sinir:
            shutil.rmtree(d, ignore_errors=True)
            silinen += 1
    return silinen


def ascii_header(value: str) -> str:
    """HTTP başlık değerlerini ASCII'ye indirger.

    httpx başlıkları ascii ile encode eder; 'kişisel' gibi bir User-Agent
    UnicodeEncodeError ile patlar. Türkçe harfleri ASCII karşılıklarına çevirip
    kalanı atıyoruz — başlık kozmetik, veri kaybı değil.
    """
    table = str.maketrans({
        "ç": "c", "Ç": "C", "ğ": "g", "Ğ": "G", "ı": "i", "İ": "I",
        "ö": "o", "Ö": "O", "ş": "s", "Ş": "S", "ü": "u", "Ü": "U",
    })
    return (value or "").translate(table).encode("ascii", "ignore").decode("ascii")


class ObsClient:
    def __init__(self, settings: config.Settings, archive: bool = True,
                 keep_days: int = 14):
        self.s = settings
        self.archive = archive
        self._last = 0.0
        if self.archive:
            prune_archive(keep_days=keep_days)
        self.client = httpx.Client(
            headers={
                "User-Agent": ascii_header(settings.user_agent),
                "Accept-Language": "tr,en;q=0.8",
            },
            timeout=30.0,
            follow_redirects=True,
        )

    # ------------------------------------------------------------------ util
    def _throttle(self) -> None:
        wait = self.s.request_delay_s - (time.monotonic() - self._last)
        if wait > 0:
            time.sleep(wait)
        self._last = time.monotonic()

    def _archive(self, url: str, params, text: str) -> None:
        if not self.archive:
            return
        key = hashlib.sha1(f"{url}{params}".encode()).hexdigest()[:16]
        d = config.ARCHIVE_DIR / date.today().isoformat()
        d.mkdir(parents=True, exist_ok=True)
        slug = url.rstrip("/").split("/")[-1][:40] or "root"
        (d / f"{slug}-{key}.html").write_text(text, encoding="utf-8")

    def _request(self, method: str, url: str, *, params=None, data=None, ajax=False) -> str:
        headers = {"X-Requested-With": "XMLHttpRequest"} if ajax else {}
        delay = 2.0
        last_exc: Exception | None = None
        for attempt in range(4):
            self._throttle()
            try:
                r = self.client.request(method, url, params=params, data=data, headers=headers)
                if r.status_code in (429, 502, 503, 504):
                    raise httpx.HTTPStatusError(f"HTTP {r.status_code}", request=r.request, response=r)
                r.raise_for_status()
                self._archive(url, params or data, r.text)
                return r.text
            except Exception as exc:  # noqa: BLE001 - ağ hataları için geniş yakalama
                last_exc = exc
                if attempt == 3:
                    break
                time.sleep(delay)
                delay *= 2
        raise RuntimeError(f"İstek başarısız: {method} {url} -> {last_exc}")

    # ------------------------------------------------------------------- api
    def get(self, url: str, params: dict | None = None) -> str:
        return self._request("GET", url, params=params)

    def post_json(self, url: str, data: dict) -> list | dict:
        """POST → JSON. Ayrıştırılamazsa HAM METNİ taşıyan bir sözlük döner.

        ★ Eskiden boş liste dönüyordu ve bu, "cevap boş" ile "cevabı
        anlayamadım" arasındaki farkı yok ediyordu (22.08.2026: yandal
        programları 23 fakültede de 0 göründü, oysa OBS veri döndürüyordu).
        Sessiz sıfır, bu projede tekrar tekrar canımızı yakan hata biçimi.
        """
        import json

        txt = self._request("POST", url, data=data, ajax=True)
        try:
            return json.loads(txt)
        except json.JSONDecodeError:
            return {"_ham": txt}

    def close(self) -> None:
        self.client.close()


INDIRME_BEKLEME = (5.0, 20.0, 60.0)       # sn: dört deneme, en çok bir buçuk dakika. Yalnız
#   onsuz işin durduğu birkaç dosya için; yüzlerce küçük dosyada saatler sürer (Faz 307).


def _gecici_mi(exc: Exception) -> bool:
    """Biraz sonra geçebilecek hata mı: bağlantı/kopma ya da sunucunun 429/5xx'i. 404 kalıcı."""
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code == 429 or exc.response.status_code >= 500
    return isinstance(exc, httpx.TransportError)


def download(url: str, dest: Path, user_agent: str, bekleme: tuple[float, ...] = ()) -> Path:
    """itu-helper gibi statik dosyalar için indirici.

    ★ Faz 306 — 27.12.2026'da günlük katalog akışı tek bir "503 Backend.max_conn
    reached" yüzünden durdu. `bekleme` verilirse geçici hatada o kadar bekleyip
    yeniden dener. Dosyayı yanına yazıp bitince yerine koyar, yarıda kopan
    indirme eskisini bozmaz.
    """
    dest.parent.mkdir(parents=True, exist_ok=True)
    parca = dest.with_name(dest.name + ".parca")
    for bekle in (*bekleme, None):
        try:
            with httpx.stream("GET", url, headers={"User-Agent": ascii_header(user_agent)},
                              timeout=120.0, follow_redirects=True) as r:
                r.raise_for_status()
                with parca.open("wb") as fh:
                    for chunk in r.iter_bytes():
                        fh.write(chunk)
            parca.replace(dest)
            return dest
        except Exception as exc:
            parca.unlink(missing_ok=True)
            if bekle is None or not _gecici_mi(exc):
                raise
            neden = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else exc.__class__.__name__
            print(f"  {url.rsplit('/', 1)[-1]}: {neden}, {bekle:g} sn sonra yeniden", flush=True)
            time.sleep(bekle)
    raise AssertionError("ulaşılmaz")
