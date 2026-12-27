#!/usr/bin/env python3
"""Faz 200 — `arayuz/uygulama.js`'i (16 bin satır) konuya göre parçalara böler.

Sayfa tek bir `<script>`: parçalar `arayuz/js/` altında, ADLARININ SIRASIYLA
birleştirilip yine tek betik olarak yerine konuyor (`ui.uygulama_js()`).
Üretilen HTML baytı baytına aynı; işlevler hâlâ genel kapsamda, yani bir
parçadaki kod öbüründeki işlevi doğrudan çağırabiliyor.

Kesim yerleri satır başındaki bir yorum ya da işlev başlığı (`BOLUMLER`).
Araç her çalıştığında bütün metni birleştirip yeniden keser: başka dallar
`uygulama.js`'e ekleme yaptıysa (birleştirmeden sonra o dosya yeniden
belirirse) onu da alıp parçalara dağıtır.

Kullanım:  python tools/js_bol.py          (yazar; değişiklik yoksa söyler)
           python tools/js_bol.py --denetle (yalnız denetler, 1 ile çıkar)
"""
from __future__ import annotations

import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
ARAYUZ = KOK / "src" / "itucap" / "arayuz"
TEK = ARAYUZ / "uygulama.js"
PARCA_DIZINI = ARAYUZ / "js"

# (dosya adı, parçanın İLK satırı). İlk parça dosyanın başından başlar.
BOLUMLER: list[tuple[str, str | None]] = [
    ("01-cekirdek.js", None),
    ("02-kurulum-ve-ayarlar.js", "/* ================= KURULUM: program · dönem · geçilen dersler"),
    ("03-notlar-ve-riskler.js", '/* ★★ FAZ 57 — GNO HEDEFİ: "eşikte kalmak için bu dönem kaç ortalama?"'),
    ("04-ozellikler-ve-alternatifler.js", "   ★ FAZ 175 — 12 YENİ ÖZELLİK ÇEKİRDEĞİ"),
    ("05-takvim-dilekce-paylasim.js", "/* ★★ FAZ 171 — SİTE İÇİ AYLIK VİZE / ÖDEV / SINAV TAKVİMİ"),
    ("06-haftalik-program.js", "/* ================= DÜZENLENEBİLİR PROGRAM ================="),
    ("07-devam-ve-calisma.js", "/* ★★ FAZ 170 — DEVAM TAKİBİ."),
    ("08-kilitler-ve-ders-penceresi.js", "/* ★★ FAZ 53 — SAAT ARALIĞINA KİLİT."),
    ("09-gorunumler-ve-yol-haritasi.js", "/* ---------- bölüm çubuğu ----------"),
    ("10-cap-ve-kademeler.js", "/* ★★ FAZ 59 — \"YA ÇAP'I ŞU BÖLÜMDE YAPSAYDIM?\""),
    ("10b-bugun-ve-asistan.js", "/* ★★ FAZ 243 — BUGÜN (kullanıcı 22.12.2026:"),
    ("10c-gunluk-veri.js", "/* ★★ FAZ 245 — GÜNLÜK VERİ (22.12.2026)."),
    ("10d-asistan-kapsami.js", "/* ★★ FAZ 252 — SORULARIN KAPSAMI."),
    ("10e-donem-gecisi.js", "/* ★★ FAZ 253 — DÖNEM GEÇİŞİ."),
    ("10f-kayit-gunu.js", "/* ★★ FAZ 255 — KAYIT GÜNÜ BUGÜN'DE."),
    ("10g-tema.js", "/* ★★ FAZ 271 — TEMA SEÇİMİ"),
    ("10h-durum-sorulari.js", "/* ★★ FAZ 260 — DURUM SORULARI."),
    ("10i-izleme.js", '/* ★★ FAZ 262 — "KONTENJANI İZLE" SİTEDE DE ÇALIŞIYOR.'),
    ("10j-verim.js", "/* ★★ FAZ 265 — VERİNİZ NEREDE DURUYOR"),
    ("10k-teknik.js", "/* ★★ FAZ 277 — İŞARET DİLİ"),
    ("10l-derslerim.js", "/* ★★ FAZ 283 — BU DÖNEM ALDIĞINIZ DERSLER."),
    ("10m-gundelik-sorular.js", "/* ★★ FAZ 287 — GÜNDELİK SORULAR."),
    ("10n-katalog-aramasi.js", "/* ★★ FAZ 288 — ARAMA KUTUSU BÜTÜN KATALOĞU ARIYOR."),
    ("10o-is-cumleleri.js", "/* ★★ FAZ 289 — SORU KUTUSU İŞ DE YAPIYOR."),
    ("10p-onsart-haritasi.js", "/* ★★ FAZ 294 — ÖNŞART HARİTASI"),
    ("10q-sinav-sorulari.js", "/* ★★ FAZ 297 — SINAV SORULARI VE SORUNUN DEVAMI."),
    ("10r-donem-notlari.js", "/* ★★ FAZ 301 — DÖNEM NOTLARINIZ."),
    ("10s-kayit-canli.js", "/* ★★ FAZ 308 — KAYIT GÜNÜNDE KONTENJAN KENDİLİĞİNDEN GÜNCEL."),
    ("10t-dolan-sube.js", "/* ★★ FAZ 309 — DOLAN ŞUBENİN YERİNE NE GELİR."),
    ("10u-kayit-sonucu.js", "/* ★★ FAZ 311 — KAYITTAN SONRA: HANGİ DERSLERİ ALDINIZ."),
    ("10v-kayit-sorulari.js", "/* ★★ FAZ 314 — KAYIT GÜNÜNÜN SORULARI."),
    ("11-kapanis-ve-dil.js", "/* ★★ FAZ 55 — PENCERENİN DIŞINA TIKLAYINCA KAPANSIN"),
]


def parcalar() -> list[Path]:
    return sorted(PARCA_DIZINI.glob("*.js"))


def birlesik() -> str:
    """Bütün JS tek metin: önce parçalar, sonra (varsa) `uygulama.js`."""
    metin = "".join(p.read_text(encoding="utf-8") for p in parcalar())
    if TEK.is_file():
        metin += TEK.read_text(encoding="utf-8")
    return metin


def kes(metin: str) -> list[tuple[str, str]]:
    """Metni `BOLUMLER`e göre keser. Kesim satırı TAM BİR KEZ satır başında
    bulunmalı (yoksa ya da çoksa hata: sessizce yanlış yerden kesmesin)."""
    yerler = [0]
    for ad, bas in BOLUMLER[1:]:
        aday = [i for i in _satir_baslari(metin, bas)]
        if len(aday) != 1:
            raise SystemExit(f"{ad}: kesim satırı {len(aday)} kez bulundu: {bas!r}")
        # Kesim satırı yorumun İÇİNDEYSE (yorum ondan önce açılıyorsa) yorumun başına çek.
        i = aday[0]
        onceki = metin.rfind("\n", 0, i - 1) + 1
        if not bas.startswith(("/*", "function", "const", "let")) and metin.startswith("/*", onceki):
            i = onceki
        yerler.append(i)
    if yerler != sorted(yerler):
        raise SystemExit("kesim satırları sırasız: BOLUMLER'i dosyadaki sıraya göre dizin")
    yerler.append(len(metin))
    return [(BOLUMLER[k][0], metin[yerler[k]:yerler[k + 1]]) for k in range(len(BOLUMLER))]


def _satir_baslari(metin: str, bas: str):
    i = metin.find(bas)
    while i != -1:
        if i == 0 or metin[i - 1] == "\n":
            yield i
        i = metin.find(bas, i + 1)


def main(argv: list[str]) -> int:
    denetle = "--denetle" in argv
    metin = birlesik()
    yeni = kes(metin)
    eski = {p.name: p.read_text(encoding="utf-8") for p in parcalar()}
    ayni = not TEK.is_file() and eski == dict(yeni)
    if denetle:
        print("parçalar güncel" if ayni else "parçalar güncel değil: python tools/js_bol.py")
        return 0 if ayni else 1
    if ayni:
        print(f"zaten bölünmüş; {len(yeni)} parça")
        return 0
    PARCA_DIZINI.mkdir(exist_ok=True)
    for p in parcalar():
        if p.name not in dict(yeni):
            p.unlink()
    for ad, govde in yeni:
        (PARCA_DIZINI / ad).write_text(govde, encoding="utf-8")
    if TEK.is_file():
        TEK.unlink()
    for ad, govde in yeni:
        print(f"{govde.count(chr(10)):6d} satır  {ad}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
