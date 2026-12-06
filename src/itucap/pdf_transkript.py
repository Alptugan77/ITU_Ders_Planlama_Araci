"""Faz 161 — Tarayıcıda ve yerelde PDF transkript okuyucu (sıfır dış bağımlılık).

OBS ve e-Devlet not dökümleri standart PDF metin akışlarıyla (`FlateDecode`
ve isteğe bağlı `/ToUnicode` CMap) üretilir. Bu modül yalnız Python standart
kütüphanesiyle (`zlib`, `re`, `base64`) çalışır — böylece statik sitede
(Pyodide) de hiçbir veri sunucuya gönderilmeden, tarayıcının içinde çalışır.

Çıkarılan metin doğrudan `student.parse_report()` ayrıştırıcısına verilir;
kullanıcı bulunan dersleri her zamanki önizleme ekranında görüp onaylamadan
hiçbir kayıt yapılmaz.
"""
from __future__ import annotations

import base64
import re
import zlib

MAX_PDF_BYTES = 8 * 1024 * 1024          # 8 MB — bir transkript genelde 50–300 KB

_STREAM_RE = re.compile(rb"stream\r?\n(.*?)\r?\nendstream", re.S)
_BT_RE = re.compile(rb"\bBT\b(.*?)\bET\b", re.S)
_BFCHAR_RE = re.compile(rb"beginbfchar(.*?)endbfchar", re.S)
_BFRANGE_RE = re.compile(rb"beginbfrange(.*?)endbfrange", re.S)
_HEX_PAIR_RE = re.compile(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>")
_RANGE_RE = re.compile(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]+)\])")


def _hex_to_str(hx: bytes) -> str:
    raw = bytes.fromhex(hx.decode("ascii"))
    if len(raw) >= 2 and len(raw) % 2 == 0:
        try:
            return raw.decode("utf-16-be")
        except UnicodeDecodeError:
            pass
    return raw.decode("latin-1", errors="ignore")


def _parse_cmaps(streams: list[bytes]) -> dict[bytes, str]:
    """PDF içindeki `/ToUnicode` CMap tablolarından bayt → Unicode eşlemesi çıkar."""
    cmap: dict[bytes, str] = {}
    for s in streams:
        if b"beginbfchar" not in s and b"beginbfrange" not in s:
            continue
        for blok in _BFCHAR_RE.findall(s):
            for src_h, dst_h in _HEX_PAIR_RE.findall(blok):
                try:
                    cmap[bytes.fromhex(src_h.decode("ascii"))] = _hex_to_str(dst_h)
                except ValueError:
                    continue
        for blok in _BFRANGE_RE.findall(s):
            for a_h, b_h, dst_h, arr in _RANGE_RE.findall(blok):
                try:
                    a = int(a_h, 16)
                    b = int(b_h, 16)
                    width = max(1, len(a_h) // 2)
                except ValueError:
                    continue
                if b - a > 4096:
                    continue
                if dst_h:
                    try:
                        base = int(dst_h, 16)
                        dwidth = max(2, len(dst_h) // 2)
                    except ValueError:
                        continue
                    for i in range(b - a + 1):
                        key = (a + i).to_bytes(width, "big")
                        try:
                            val = (base + i).to_bytes(dwidth, "big").decode("utf-16-be")
                            cmap[key] = val
                        except (OverflowError, UnicodeDecodeError):
                            pass
                elif arr:
                    items = re.findall(rb"<([0-9A-Fa-f]+)>", arr)
                    for i, ih in enumerate(items):
                        if a + i > b:
                            break
                        try:
                            cmap[(a + i).to_bytes(width, "big")] = _hex_to_str(ih)
                        except ValueError:
                            continue
    return cmap


def _decode_bytes(raw: bytes, cmap: dict[bytes, str]) -> str:
    """Ham PDF metin baytlarını Unicode'a çevirir (BOM, CMap veya PDFDoc/UTF-8)."""
    if raw.startswith(b"\xfe\xff"):
        return raw[2:].decode("utf-16-be", errors="ignore")
    if cmap:
        out: list[str] = []
        i, n = 0, len(raw)
        # 2 baytlı CID eşlemesi önce, sonra 1 baytlı.
        matched = False
        while i < n:
            if i + 2 <= n and raw[i:i + 2] in cmap:
                out.append(cmap[raw[i:i + 2]])
                i += 2
                matched = True
            elif raw[i:i + 1] in cmap:
                out.append(cmap[raw[i:i + 1]])
                i += 1
                matched = True
            else:
                out.append(chr(raw[i]))
                i += 1
        if matched:
            return "".join(out)
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp1254", errors="ignore")


def _read_pdf_literal(data: bytes, pos: int) -> tuple[bytes, int]:
    """`(...)` PDF dizge sabitini kaçışlarıyla birlikte okur (`pos` açılış `(`)."""
    out = bytearray()
    depth = 1
    i = pos + 1
    n = len(data)
    while i < n and depth > 0:
        b = data[i]
        if b == 92:  # backslash
            i += 1
            if i >= n:
                break
            c = data[i]
            if c == ord("n"):
                out.append(10)
            elif c == ord("r"):
                out.append(13)
            elif c == ord("t"):
                out.append(9)
            elif c == ord("b"):
                out.append(8)
            elif c == ord("f"):
                out.append(12)
            elif c in (ord("\r"), ord("\n")):
                if c == ord("\r") and i + 1 < n and data[i + 1] == ord("\n"):
                    i += 1
            elif ord("0") <= c <= ord("7"):
                octal = bytes([c])
                for _ in range(2):
                    if i + 1 < n and ord("0") <= data[i + 1] <= ord("7"):
                        i += 1
                        octal += bytes([data[i]])
                    else:
                        break
                out.append(int(octal, 8) & 0xFF)
            else:
                out.append(c)
            i += 1
        elif b == ord("("):
            depth += 1
            out.append(b)
            i += 1
        elif b == ord(")"):
            depth -= 1
            if depth > 0:
                out.append(b)
            i += 1
        else:
            out.append(b)
            i += 1
    return bytes(out), i


def _tokenize_bt(block: bytes) -> list[tuple[str, object]]:
    """`BT ... ET` bloğunu belirteçlere ayırır."""
    tokens: list[tuple[str, object]] = []
    i, n = 0, len(block)
    while i < n:
        b = block[i]
        if b in b" \t\r\n\x0c\x00":
            i += 1
            continue
        if b == ord("%"):
            while i < n and block[i] not in b"\r\n":
                i += 1
            continue
        if b == ord("("):
            raw, i = _read_pdf_literal(block, i)
            tokens.append(("str", raw))
            continue
        if b == ord("<"):
            if i + 1 < n and block[i + 1] == ord("<"):
                i += 2
                continue
            end = block.find(b">", i + 1)
            if end == -1:
                break
            hx = re.sub(rb"\s+", b"", block[i + 1:end])
            if len(hx) % 2 == 1:
                hx += b"0"
            try:
                tokens.append(("hex", bytes.fromhex(hx.decode("ascii"))))
            except ValueError:
                pass
            i = end + 1
            continue
        if b == ord("["):
            arr: list[tuple[str, object]] = []
            i += 1
            while i < n and block[i] != ord("]"):
                c = block[i]
                if c in b" \t\r\n\x0c\x00":
                    i += 1
                elif c == ord("("):
                    raw, i = _read_pdf_literal(block, i)
                    arr.append(("str", raw))
                elif c == ord("<"):
                    end = block.find(b">", i + 1)
                    if end == -1:
                        break
                    hx = re.sub(rb"\s+", b"", block[i + 1:end])
                    if len(hx) % 2 == 1:
                        hx += b"0"
                    try:
                        arr.append(("hex", bytes.fromhex(hx.decode("ascii"))))
                    except ValueError:
                        pass
                    i = end + 1
                else:
                    j = i
                    while j < n and block[j] not in b" \t\r\n[]()<>/%":
                        j += 1
                    try:
                        arr.append(("num", float(block[i:j])))
                    except ValueError:
                        pass
                    i = max(j, i + 1)
            tokens.append(("arr", arr))
            if i < n and block[i] == ord("]"):
                i += 1
            continue
        if b == ord("/"):
            j = i + 1
            while j < n and block[j] not in b" \t\r\n[]()<>/%":
                j += 1
            tokens.append(("name", block[i + 1:j].decode("latin-1", errors="ignore")))
            i = j
            continue
        j = i
        while j < n and block[j] not in b" \t\r\n[]()<>/%":
            j += 1
        word = block[i:j]
        try:
            tokens.append(("num", float(word)))
        except ValueError:
            tokens.append(("op", word.decode("latin-1", errors="ignore")))
        i = max(j, i + 1)
    return tokens


def _extract_from_stream(stream: bytes, cmap: dict[bytes, str]) -> list[str]:
    """Tek bir PDF içerik akışından satırlar çıkarır."""
    lines: list[str] = []
    for bt in _BT_RE.findall(stream):
        tokens = _tokenize_bt(bt)
        cur: list[str] = []
        last_y: float | None = None
        nums: list[float] = []
        last_str: tuple[str, bytes] | None = None
        last_arr: list | None = None

        def flush(buf: list[str] = cur) -> None:
            if buf:
                satir = re.sub(r"[ \t]+", " ", "".join(buf)).strip()
                if satir:
                    lines.append(satir)
                buf.clear()

        for kind, val in tokens:
            if kind == "num":
                nums.append(val)  # type: ignore[arg-type]
                continue
            if kind in ("str", "hex"):
                last_str = (kind, val)  # type: ignore[assignment]
                continue
            if kind == "arr":
                last_arr = val  # type: ignore[assignment]
                continue
            if kind != "op":
                nums.clear()
                continue

            if val == "T*":
                flush()
            elif val in ("Td", "TD") and len(nums) >= 2:
                tx, ty = nums[-2], nums[-1]
                if abs(ty) > 0.5:
                    flush()
                elif abs(tx) > 10 and cur and not cur[-1].endswith(" "):
                    cur.append(" ")
            elif val == "Tm" and len(nums) >= 6:
                y = nums[-1]
                if last_y is not None and abs(y - last_y) > 1.5:
                    flush()
                elif cur and not cur[-1].endswith(" "):
                    cur.append(" ")
                last_y = y
            elif val in ("Tj", "'", '"'):
                if val in ("'", '"'):
                    flush()
                if last_str is not None:
                    cur.append(_decode_bytes(last_str[1], cmap))
                    last_str = None
            elif val == "TJ" and last_arr is not None:
                for ek, ev in last_arr:
                    if ek in ("str", "hex"):
                        cur.append(_decode_bytes(ev, cmap))
                    elif ek == "num" and ev <= -100 and cur and not cur[-1].endswith(" "):
                        cur.append(" ")
                last_arr = None
            nums.clear()
        flush()
    return lines


def extract_text(pdf_bytes: bytes) -> str:
    """Ham PDF baytlarından satır satır transkript metni çıkarır."""
    if not pdf_bytes or not pdf_bytes.lstrip()[:5].startswith(b"%PDF-"):
        raise ValueError("geçerli bir PDF dosyası değil")
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise ValueError("PDF dosyası çok büyük (en fazla 8 MB)")
    if b"/Encrypt" in pdf_bytes:
        raise ValueError("şifreli PDF okunamıyor; şifresiz sürümü yükleyiniz veya metni yapıştırınız")

    streams: list[bytes] = []
    for raw in _STREAM_RE.findall(pdf_bytes):
        data = raw
        # Zlib / FlateDecode akışlarını aç; ham metin akışlarını olduğu gibi tut.
        for wbits in (zlib.MAX_WBITS, -zlib.MAX_WBITS):
            try:
                data = zlib.decompress(raw, wbits)
                break
            except zlib.error:
                continue
        streams.append(data)

    cmap = _parse_cmaps(streams)
    lines: list[str] = []
    for s in streams:
        if b"BT" in s and b"ET" in s:
            lines.extend(_extract_from_stream(s, cmap))

    text = "\n".join(lines).strip()
    if not text:
        raise ValueError("PDF içinde okunabilir metin bulunamadı (taranmış görsel PDF olabilir); "
                         "OBS'den metni kopyalayıp yapıştırınız")
    return text


def extract_text_base64(pdf_b64: str) -> str:
    """Base64 kodlu PDF içeriğinden metin çıkarır (`/api/transcript/pdf`)."""
    ham = (pdf_b64 or "").strip()
    if "," in ham[:64]:
        ham = ham.split(",", 1)[1]
    if not ham:
        raise ValueError("PDF dosyası boş")
    try:
        veri = base64.b64decode(ham, validate=False)
    except Exception as exc:
        raise ValueError(f"PDF verisi çözümlenemedi: {exc}") from exc
    return extract_text(veri)
