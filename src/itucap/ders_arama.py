"""Faz 284 — katalogda ders arama: kod ve ad, aksansız ve yazım hatasına dayanıklı.

Arama SQL'in `lower(...) LIKE` karşılaştırmasıydı. SQLite `lower` yalnız ASCII
harfleri indiriyor: "İstatistik", "Çevre", "Şehir", "Ölçme" hiçbir aramada
çıkmıyordu; "mat103" ve "fizik 1" de. Burada iki taraf aynı biçime katlanıyor
(`katla`) ve sonuçlar yakınlığa göre sıralanıyor.

Sayfadaki aday araması (Faz 230, `hosgorKatla`) ile aynı katlama.
"""
from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Sequence
from difflib import SequenceMatcher
from functools import lru_cache
from typing import TypeVar

from .normalize import strip_accents

T = TypeVar("T")
_ROMA = {"1": "i", "2": "ii", "3": "iii", "4": "iv", "5": "v", "6": "vi"}
# Faz 288: dil derslerinin adı katalogda yalnız İngilizce ("German I").
_DIL = {"alm": "almanca", "cin": "cince", "fra": "fransizca", "isp": "ispanyolca", "spa": "ispanyolca",
        "ita": "italyanca", "jpn": "japonca", "kor": "korece", "rus": "rusca"}
_KOD = re.compile(r"[a-z]{2,4}\d{1,4}[a-z]{0,2}|[a-z]{2,4}")


@lru_cache(maxsize=49152)      # bütün katalog: 11 009 kod + adlar (Faz 288)
def katla(s: str) -> str:
    """Küçük harf, aksansız, tek boşluklu: "İstatistiğe Giriş" → "istatistige giris"."""
    return re.sub(r"[^a-z0-9+#]+", " ", strip_accents(s or "").lower().replace("ı", "i")).strip()


def _kelime_puani(w: str, kelimeler: Sequence[str]) -> int | None:
    """0 aynı kelime · 1 kelimenin başı · 2 içinde · None yok."""
    if w in kelimeler or _ROMA.get(w) in kelimeler:
        return 0
    if w.isdigit():
        return None
    if any(k.startswith(w) for k in kelimeler):
        return 1
    return 2 if len(w) >= 3 and any(w in k for k in kelimeler) else None


@lru_cache(maxsize=32768)
def _benzer(w: str, k: str) -> bool:
    return SequenceMatcher(None, w, k).ratio() >= .82


def _yakin(w: str, kelimeler: Sequence[str]) -> bool:
    """Bir iki harfi yanlış ya da eksik: "istatstik" ~ "istatistik"."""
    return len(w) >= 5 and any(
        abs(len(k) - len(w)) <= 2 and _benzer(w, k) for k in kelimeler if len(k) >= 4)


def _puan(q: str, kod: str, ad: str, hosgor: bool) -> tuple[int, ...] | None:
    bitisik, kod = q.replace(" ", ""), kod.replace(" ", "")
    if _KOD.fullmatch(bitisik) and kod.startswith(bitisik):
        return (0, len(kod) - len(bitisik)) if any(c.isdigit() for c in bitisik) else (0, 0)
    # "fizik1" → "fizik 1"
    kelimeler, toplam = ad.split(), 0
    for w in re.sub(r"([a-z]{3,})(\d)\b", r"\1 \2", q).split():
        p = _kelime_puani(w, kelimeler)
        if p is None and kod.startswith(w):
            p = 0
        if p is None and hosgor and _yakin(w, kelimeler):
            p = 3
        if p is None:
            return None
        toplam += p
    return (1, toplam)


def ara(q: str, satirlar: Iterable[T], kod: Callable[[T], str], ad: Callable[[T], str],
        once: Callable[[T], bool] = lambda _: False) -> list[T]:
    """Eşleşenler, en yakını önde. Eşit yakınlıkta `once` diyenler, sonra kod sırası.

    Hiçbiri tam tutmuyorsa bir iki harfi yanlış yazılmış sayılıp yeniden bakılıyor.
    """
    q, liste = katla(q), list(satirlar)
    if not q:
        return []
    def tam_ad(s: T) -> str:
        return f"{katla(ad(s))} {_DIL.get(katla(kod(s))[:3], '')}".strip()

    for hosgor in (False, True):
        bulunan = [(p, not once(s), kod(s), i) for i, s in enumerate(liste)
                   if (p := _puan(q, katla(kod(s)), tam_ad(s), hosgor)) is not None]
        if bulunan:
            return [liste[i] for *_, i in sorted(bulunan)]
    return []
