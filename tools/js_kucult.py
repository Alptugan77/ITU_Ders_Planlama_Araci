"""Faz 251 — siteye inen JavaScript'ten yorumları ve girintiyi atar.

Arayüz betiğinin sıkıştırılmış hâlinin beşte biri yorumdu (gerekçeler kaynakta
kalıyor). Sayfanın açılması bu betiğin inmesini bekliyor: yavaş bağlantıda
doğrudan bekleme süresi. Ad kısaltma YOK: hata bildirimindeki işlev adları ve
`window.` üstünden bulunan işlevler aynı kalıyor.

Tam bir ayrıştırıcı değil, tek geçişli bir okuyucu: dizge, şablon dizgesi
(iç içe `${…}`), düzenli ifade ve yorum dışında hiçbir şeye dokunmuyor.
Doğruluğu varsayılmıyor: `tools/js_denetimi.py` küçültülmüş betiği acorn ile
ayrıştırıp söz dizim ağacını kaynağınkiyle karşılaştırıyor (CI'da her koşuda).
"""
from __future__ import annotations

import re

# `/` bunlardan sonra bölme değil, düzenli ifade başlatır.
_IFADE_ONCESI = {"return", "typeof", "case", "in", "of", "delete", "void", "throw", "new",
                 "else", "do", "instanceof", "yield", "await"}
_AD = re.compile(r"[\w$]+")
_BOSLUK = re.compile(r"[ \t\r\n]+")


def _dizge_sonu(s: str, i: int) -> int:
    """`s[i]` tırnağı: kapanan tırnağın bir sonrası."""
    q, i = s[i], i + 1
    while s[i] != q:
        i += 2 if s[i] == "\\" else 1
    return i + 1


def _ifade_sonu(s: str, i: int) -> int:
    """`s[i]` düzenli ifadeyi açan `/`: kapanan `/`nin bir sonrası (bayraklar ad gibi okunur)."""
    i, sinif = i + 1, False
    while sinif or s[i] != "/":
        if s[i] == "\\":
            i += 1
        elif s[i] == "[":
            sinif = True
        elif s[i] == "]":
            sinif = False
        elif s[i] == "\n":
            raise ValueError(f"düzenli ifade satır sonunda bitmedi: {s[max(0, i - 80):i]!r}")
        i += 1
    return i + 1


def yorumsuz(s: str) -> str:
    out: list[str] = []
    yigin: list[str] = []          # "{" ya da "`": `}` şablona mı dönüyor?
    son = ""                       # yorum/boşluk olmayan son parça (ad ya da tek karakter)
    i, n = 0, len(s)

    def sablon(j: int) -> int:
        """Şablon metnini `${`ye ya da kapanan ters tırnağa kadar olduğu gibi al."""
        nonlocal son
        bas = j
        while True:
            if s[j] == "\\":
                j += 2
            elif s[j] == "`":
                j += 1
                son = "`"
                break
            elif s.startswith("${", j):
                j += 2
                yigin.append("`")
                son = "{"
                break
            else:
                j += 1
        out.append(s[bas:j])
        return j

    def bosluk(satir: bool) -> None:
        """Ardışık boşluk ve yorumlar tek boşluğa ya da tek satır sonuna iner."""
        if out and out[-1] in (" ", "\n"):
            if satir:
                out[-1] = "\n"
        elif out or not satir:
            out.append("\n" if satir else " ")

    while i < n:
        c = s[i]
        if c in " \t\r\n":
            m = _BOSLUK.match(s, i)
            bosluk("\n" in m[0])
            i = m.end()
        elif s.startswith("//", i):
            j = s.find("\n", i)
            i = n if j < 0 else j
        elif s.startswith("/*", i):
            j = s.index("*/", i) + 2
            bosluk("\n" in s[i:j])          # satır atlayan yorum satır sonu sayılır (ASI)
            i = j
        elif c in "\"'":
            j = _dizge_sonu(s, i)
            out.append(s[i:j])
            son, i = c, j
        elif c == "`":
            out.append("`")
            i = sablon(i + 1)
        elif c == "/" and (not son or son in _IFADE_ONCESI
                           or (len(son) == 1 and son in "(,=:[!&|?{};+-*%<>~^")):
            j = _ifade_sonu(s, i)
            out.append(s[i:j])
            son, i = ")", j
        elif m := _AD.match(s, i):
            out.append(m[0])
            son, i = m[0], m.end()
        else:
            out.append(c)
            son, i = c, i + 1
            if c == "{":
                yigin.append("{")
            elif c == "}" and yigin and yigin.pop() == "`":
                i = sablon(i)
    return "".join(out)
