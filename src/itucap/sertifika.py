"""★ FAZ 248 — sunucunun göndermediği ara sertifikayı tamamlamak.

www.sis.itu.edu.tr TLS el sıkışmasında yalnız kendi sertifikasını
gönderiyor, onu imzalayan ara sertifikayı göndermiyor. Tarayıcılar eksiği
sertifikanın içindeki adresten (AIA, "CA Issuers") kendileri indirip
tamamlıyor; Python tamamlamıyor ve bağlantı "unable to get local issuer
certificate" diye düşüyor.

⚠️ **Doğrulama KAPATILMIYOR.** Burada yalnız tarayıcının yaptığı yapılıyor:

1. sunucunun sertifikasından ara sertifikanın adresi okunuyor,
2. ara sertifika indiriliyor,
3. `openssl verify` ile certifi'deki kök sertifikalara bağlandığı
   DOĞRULANIYOR; bağlanmıyorsa hata,
4. ancak ondan sonra güven listesine ekleniyor.

Üçüncü adım şart: ilk iki adım doğrulanmamış bir bağlantıdan geliyor ve
`load_verify_locations`a verilen kök sertifika sorgusuz güvenilir sayılır.
Alan adı ve süre denetimi `ssl.create_default_context` ile aynı kalıyor.
"""
from __future__ import annotations

import ssl
import subprocess
import tempfile
from pathlib import Path

# id-ad-caIssuers (1.3.6.1.5.5.7.48.2), DER biçiminde; ardından [6] URI geliyor.
_CA_ISSUERS = bytes.fromhex("06082b06010505073002")
EN_COK_BAYT = 64 * 1024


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


def _pem(ham: bytes) -> str:
    if b"-----BEGIN CERTIFICATE-----" in ham:
        return ham.decode("ascii")
    return ssl.DER_cert_to_PEM_cert(ham)


def koke_bagli_mi(pem: str, kokler: str) -> bool:
    """Sertifika yalnız `kokler`deki köklerle doğrulanıyor mu?"""
    with tempfile.TemporaryDirectory() as d:
        yol = Path(d) / "ara.pem"
        yol.write_text(pem, encoding="ascii")
        r = subprocess.run(["openssl", "verify", "-no-CApath", "-CAfile", kokler, str(yol)],
                           capture_output=True, timeout=30)
    return r.returncode == 0


def tamamlanmis_baglam(sunucu: str, port: int = 443) -> ssl.SSLContext:
    """`sunucu` için eksik ara sertifikası eklenmiş, doğrulaması açık bağlam."""
    import certifi
    import httpx
    kokler = certifi.where()
    yaprak = ssl.PEM_cert_to_DER_cert(ssl.get_server_certificate((sunucu, port), timeout=30))
    adres = ara_adresi(yaprak)
    if not adres:
        raise ssl.SSLError(f"{sunucu}: sertifikada ara sertifika adresi yok")
    r = httpx.get(adres, timeout=30, follow_redirects=True)
    r.raise_for_status()
    if len(r.content) > EN_COK_BAYT:
        raise ssl.SSLError(f"{sunucu}: ara sertifika beklenenden büyük")
    pem = _pem(r.content)
    if pem.count("-----BEGIN CERTIFICATE-----") != 1 or not koke_bagli_mi(pem, kokler):
        raise ssl.SSLError(f"{sunucu}: ara sertifika güvenilir bir köke bağlanmıyor")
    baglam = ssl.create_default_context(cafile=kokler)
    baglam.load_verify_locations(cadata=pem)
    return baglam


def eksik_zincir_mi(e: BaseException) -> bool:
    """Hata "ara sertifika eksik" hatası mı? (süre, alan adı hataları değil)"""
    return "unable to get local issuer certificate" in str(e)
