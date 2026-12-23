"""★ FAZ 248 — sunucunun göndermediği ara sertifikayı tamamlamak.

www.sis.itu.edu.tr TLS el sıkışmasında yalnız kendi sertifikasını
gönderiyor, onu imzalayan ara sertifikayı göndermiyor. Tarayıcılar eksiği
sertifikanın içindeki adresten (AIA, "CA Issuers") kendileri indirip
tamamlıyor; Python tamamlamıyor ve bağlantı "unable to get local issuer
certificate" diye düşüyor.

⚠️ **Doğrulama KAPATILMIYOR.** Burada yalnız tarayıcının yaptığı yapılıyor:

1. sunucunun sertifikasından ara sertifikanın adresi okunuyor,
2. ara sertifika indiriliyor; o da köke bağlanmıyorsa ONUN içindeki adresle
   bir halka daha (★ Faz 249: yeni kökler eski köke çapraz imzayla
   bağlanıyor, zincir iki ara sertifikadan oluşabiliyor),
3. `openssl verify` ile certifi'deki kök sertifikalara bağlandığı
   DOĞRULANIYOR; bağlanmıyorsa hata,
4. ancak ondan sonra güven listesine ekleniyor.

Üçüncü adım şart: ilk iki adım doğrulanmamış bir bağlantıdan geliyor ve
`load_verify_locations`a verilen kök sertifika sorgusuz güvenilir sayılır.
Alan adı ve süre denetimi `ssl.create_default_context` ile aynı kalıyor.
"""
from __future__ import annotations

import re
import ssl
import subprocess
import tempfile
from pathlib import Path

# id-ad-caIssuers (1.3.6.1.5.5.7.48.2), DER biçiminde; ardından [6] URI geliyor.
_CA_ISSUERS = bytes.fromhex("06082b06010505073002")
EN_COK_BAYT = 64 * 1024
EN_COK_HALKA = 4
_PEM = re.compile(r"-----BEGIN CERTIFICATE-----.+?-----END CERTIFICATE-----\n?", re.S)


class ZincirHatasi(Exception):
    """Zincir güvenilir bir köke kadar tamamlanamadı."""


def ara_adresi(der: bytes) -> str | None:
    """Sertifikanın "CA Issuers" adresi; yoksa None."""
    i = der.find(_CA_ISSUERS)
    if i < 0:
        return None
    i += len(_CA_ISSUERS)
    if der[i:i + 1] != b"\x86":                         # [6] uniformResourceIdentifier
        return None
    boy, bas = der[i + 1], i + 2
    if boy == 0x81:                                     # 128–255 bayt: uzunluk sonraki baytta
        boy, bas = der[i + 2], i + 3
    elif boy > 0x7F:
        return None
    url = der[bas:bas + boy].decode("ascii", "replace")
    return url if url.startswith(("http://", "https://")) else None


def _openssl(*arg: str, girdi: bytes = b"") -> subprocess.CompletedProcess:
    return subprocess.run(["openssl", *arg], input=girdi, capture_output=True, timeout=30)


def sertifikalar(ham: bytes) -> list[str]:
    """İndirilen dosyadaki sertifikalar (PEM). Dosya PEM, DER ya da PKCS#7
    olabiliyor (RFC 5280, 4.2.2.1); hiçbiri değilse boş liste."""
    for metin in (ham, _openssl("x509", "-inform", "DER", girdi=ham).stdout,
                  _openssl("pkcs7", "-inform", "DER", "-print_certs", girdi=ham).stdout):
        if bulunan := _PEM.findall(metin.decode("latin-1")):
            return bulunan
    return []


def koke_bagli_mi(pem: str, kokler: str, aradakiler: list[str]) -> tuple[bool, str]:
    """Sertifika `kokler`deki bir köke bağlanıyor mu? `aradakiler` yalnız yol
    göstermek için: `-untrusted`, yani kendileri güvenilir sayılmıyor."""
    with tempfile.TemporaryDirectory() as d:
        yol, ara = Path(d) / "s.pem", Path(d) / "ara.pem"
        yol.write_text(pem, encoding="ascii")
        ara.write_text("\n".join(aradakiler), encoding="ascii")
        r = _openssl("verify", "-no-CApath", "-CAfile", kokler, "-untrusted", str(ara), str(yol))
    hata = [s for s in (r.stderr + r.stdout).decode("utf-8", "replace").splitlines() if s.startswith("error ")]
    return r.returncode == 0, hata[0] if hata else ""


def _adlar(pem: str) -> str:
    r = _openssl("x509", "-noout", "-subject", "-issuer", "-nameopt", "RFC2253", girdi=pem.encode("ascii"))
    return " ← ".join(s.split("=", 1)[-1].strip() for s in r.stdout.decode("utf-8", "replace").splitlines())


def zinciri_tamamla(yaprak: bytes, kokler: str, indir) -> list[str]:
    """Sunucunun sertifikasından köke kadar eksik halkalar (PEM). Dönen her
    sertifikanın köke bağlandığı doğrulanmış oluyor."""
    halkalar: list[str] = []
    der, neden = yaprak, "sertifikada ara sertifika adresi yok"
    for _ in range(EN_COK_HALKA):
        adres = ara_adresi(der)
        if not adres:
            break
        yeni = [p for p in sertifikalar(indir(adres)) if p not in halkalar]
        if not yeni:
            neden = f"{adres} yeni bir sertifika vermedi"
            break
        halkalar += yeni
        tamam, neden = koke_bagli_mi(halkalar[0], kokler, halkalar)
        if tamam:
            return [p for p in halkalar if koke_bagli_mi(p, kokler, halkalar)[0]]
        der = ssl.PEM_cert_to_DER_cert(yeni[-1])
    raise ZincirHatasi(f"ara sertifika güvenilir bir köke bağlanmıyor: {neden}"
                       + "".join(f" · {_adlar(p)}" for p in halkalar))


def tamamlanmis_baglam(sunucu: str, port: int = 443) -> ssl.SSLContext:
    """`sunucu` için eksik ara sertifikaları eklenmiş, doğrulaması açık bağlam."""
    import certifi
    import httpx

    def indir(adres: str) -> bytes:
        r = httpx.get(adres, timeout=30, follow_redirects=True)
        r.raise_for_status()
        if len(r.content) > EN_COK_BAYT:
            raise ZincirHatasi(f"{adres}: beklenenden büyük")
        return r.content
    yaprak = ssl.PEM_cert_to_DER_cert(ssl.get_server_certificate((sunucu, port), timeout=30))
    halkalar = zinciri_tamamla(yaprak, certifi.where(), indir)
    baglam = ssl.create_default_context(cafile=certifi.where())
    baglam.load_verify_locations(cadata="\n".join(halkalar))
    return baglam


def eksik_zincir_mi(e: BaseException) -> bool:
    """Hata "ara sertifika eksik" hatası mı? (süre, alan adı hataları değil)"""
    return "unable to get local issuer certificate" in str(e)
