"""★★ FAZ 197 — YAZ OKULU PLANLAYICI: İTÜ Yaz Öğretimi Yönetmeliği denetimi.

Kaynak: İTÜ Yaz Öğretimi Yönetmeliği, Resmî Gazete 14.06.2025 / 32926
(https://www.sis.itu.edu.tr/TR/mevzuat/yaz-ogretimi-yonetmelik.php, cihaz
tarayıcısıyla 09.12.2026'da okundu). 7/10/2000 tarihli eski yönetmeliği
kaldırdı; eski kurallarla karıştırılmamalı.

Denetlenen maddeler:

* 7/1  yalnız önşartsız ya da önşartı sağlanan dersler,
* 7/2  bitirme çalışması ve tasarım projesi dersleri yazın alınamaz,
* 7/3  bir yazda İTÜ içi + dışı en çok **12 kredi**,
* 7/4  öğrenim boyunca başka üniversiteden en çok **9 kredi**,
* 8/1  başka üniversitede: kredi eşit ya da fazla, içerik eşdeğer, bölüm
       kurulu görüşü + yönetim kurulu kararı; İTÜ'de İngilizce olan ders
       başka dilde alınamaz,
* 8/2  o üniversitenin programının YKS taban puanı (öğrencinin İTÜ'ye
       yerleştiği yıl) İTÜ'deki programınınkine eşit ya da yüksek olmalı,
* 8/3  4. sınıf: ders o yaz İTÜ'de açılmıyorsa YÖK araştırma üniversiteleri,
* 8/4  yurt dışı: anlaşmalı ya da QS sıralamasında İTÜ'ye eşit/üstün kurum,
* 8/5  karşılığı CC'nin altındaki notlar kabul edilmez.

Yönetmelik "kredi" diyor; İTÜ dersinde yerel kredi, başka üniversitede o
dersin kendi kredisi kullanılıyor (8/1 gereği İTÜ'dekine eşit ya da fazla).

Bu modül saf: veri tabanına dokunmuyor. Tarayıcıda da (Pyodide) çalışır.
"""
from __future__ import annotations

import re

KAYNAK = "İTÜ Yaz Öğretimi Yönetmeliği (RG 14.06.2025/32926)"
YAZ_AZAMI_KREDI = 12.0       # md. 7/3
DIS_TOPLAM_AZAMI = 9.0       # md. 7/4
DIS_ASGARI_NOT = "CC"        # md. 8/5

_PROJE = re.compile(r"bitirme|tasar[ıi]m projesi|graduation|design project|senior design",
                    re.IGNORECASE)


def proje_dersi_mi(ad: str) -> bool:
    """md. 7/2 — bitirme çalışması ya da tasarım projesi dersi mi (ada göre)."""
    return bool(_PROJE.search(ad or ""))


def _sayi(x) -> float:
    try:
        return float(x)
    except (TypeError, ValueError):
        return 0.0


def _bulgu(durum: str, madde: str, metin: str, ders: str = "") -> dict:
    return {"durum": durum, "madde": madde, "metin": metin, "ders": ders}


def denetle(dersler: list[dict], onceki_dis_kredi: float = 0.0,
            sinif: int | None = None) -> dict:
    """Yaz planını yönetmeliğe göre denetler.

    `dersler`: [{course, name, credits (İTÜ kredisi), yer: "itu"|"dis",
    onsart: "tamam"|"belirsiz"|"eksik", yazGecmisi: bool|None,
    dis: {uni, kod, kredi, dil, yurtdisi, tabanTamam, arastirma}}].
    Döner: {"dersler": [...her derse bulgular], "genel": [...], "toplam",
    "disBuYaz", "disToplam", "durum": "tamam"|"uyari"|"hata"}.
    """
    sonuc, genel = [], []
    toplam = dis_bu = 0.0
    for d in dersler or []:
        kod = str(d.get("course") or "").strip()
        if not kod:
            continue
        ad = str(d.get("name") or "")
        itu_kr = _sayi(d.get("credits"))
        dis = d.get("dis") or {}
        disarida = d.get("yer") == "dis"
        kr = _sayi(dis.get("kredi")) if disarida and _sayi(dis.get("kredi")) else itu_kr
        toplam += kr
        b: list[dict] = []
        if proje_dersi_mi(ad):
            b.append(_bulgu("hata", "7/2", "Bitirme çalışması ve tasarım projesi dersleri "
                                           "yaz öğretiminde alınamaz.", kod))
        onsart = d.get("onsart")
        if onsart == "eksik":
            b.append(_bulgu("hata", "7/1", "Önşartı yaza kadar sağlanmıyor; yaz öğretiminde "
                                           "yalnız önşartı sağlanan dersler alınabilir.", kod))
        elif onsart == "belirsiz":
            b.append(_bulgu("uyari", "7/1", "Önşartın yaza kadar sağlanacağı kesin değil "
                                            "(bahar notlarına bağlı).", kod))
        if disarida:
            dis_bu += kr
            if not dis.get("uni"):
                b.append(_bulgu("uyari", "8/1", "Dersi alacağınız üniversiteyi yazın.", kod))
            if _sayi(dis.get("kredi")) and _sayi(dis.get("kredi")) + 1e-9 < itu_kr:
                b.append(_bulgu("hata", "8/1", f"Diğer dersin kredisi ({_sayi(dis.get('kredi')):g}) "
                                               f"İTÜ'deki kredisinden ({itu_kr:g}) az; eşit ya da "
                                               "fazla olmalı.", kod))
            elif not _sayi(dis.get("kredi")):
                b.append(_bulgu("uyari", "8/1", "Diğer dersin kredisini yazın; İTÜ'deki "
                                                f"kredisine ({itu_kr:g}) eşit ya da fazla olmalı.", kod))
            if kod.upper().endswith("E") and dis.get("dil") and dis.get("dil") != "en":
                b.append(_bulgu("hata", "8/1", "Ders İTÜ'de İngilizce; başka dilde alınamaz.", kod))
            tur = dis.get("tur")
            if dis.get("yurtdisi") or tur == "yurtdisi":
                b.append(_bulgu("bilgi", "8/4", "Yurt dışı: kurum İTÜ ile anlaşmalı ya da QS "
                                                "sıralamasında İTÜ'ye eşit veya üstün olmalı.", kod))
            elif dis.get("arastirma") or tur == "arastirma":
                if sinif is not None and sinif < 4:
                    b.append(_bulgu("uyari", "8/3", "Araştırma üniversitesi istisnası yalnız "
                                                    "dördüncü sınıf öğrencileri içindir; "
                                                    "sınıfınızı kontrol edin.", kod))
                else:
                    b.append(_bulgu("bilgi", "8/3", "Araştırma üniversitesi istisnası: ders o yaz "
                                                    "İTÜ'de açılmıyorsa geçerlidir.", kod))
            elif dis.get("tabanTamam") is False:
                b.append(_bulgu("hata", "8/2", "Programın YKS taban puanı (İTÜ'ye yerleştiğiniz "
                                               "yıl) İTÜ'deki programınızınkinden düşük.", kod))
            elif dis.get("tabanTamam") is None:
                b.append(_bulgu("uyari", "8/2", "Programın YKS taban puanı (İTÜ'ye yerleştiğiniz "
                                                "yıl) İTÜ'deki programınızınkine eşit ya da "
                                                "yüksek olmalı; kontrol edin.", kod))
            b.append(_bulgu("bilgi", "8/1", "İçerik eşdeğer olmalı; bölüm kurulu görüşü ve "
                                            "yönetim kurulu kararı gerekir.", kod))
        elif d.get("yazGecmisi") is False:
            b.append(_bulgu("uyari", "", "Geçmiş not dağılımında yaz okulu kaydı yok; "
                                            "açılacağı kesin değil.", kod))
        sonuc.append({"course": kod, "name": ad, "credits": itu_kr, "sayilan": kr,
                      "yer": "dis" if disarida else "itu", "bulgular": b})

    if toplam > YAZ_AZAMI_KREDI + 1e-9:
        genel.append(_bulgu("hata", "7/3", f"Toplam {toplam:g} kredi; bir yaz döneminde İTÜ içi "
                                           f"ve dışından en çok {YAZ_AZAMI_KREDI:g} kredi alınabilir."))
    dis_toplam = _sayi(onceki_dis_kredi) + dis_bu
    if dis_bu and dis_toplam > DIS_TOPLAM_AZAMI + 1e-9:
        genel.append(_bulgu("hata", "7/4", f"Başka üniversiteden toplam {dis_toplam:g} kredi olur; "
                                           f"öğrenim boyunca en çok {DIS_TOPLAM_AZAMI:g} kredi "
                                           "alınabilir."))
    if dis_bu:
        genel.append(_bulgu("bilgi", "8/5", f"Başka üniversitede alınan derste İTÜ karşılığı "
                                            f"{DIS_ASGARI_NOT}'nin altındaki notlar kabul edilmez."))
    tum = genel + [x for s in sonuc for x in s["bulgular"]]
    durum = ("hata" if any(x["durum"] == "hata" for x in tum)
             else "uyari" if any(x["durum"] == "uyari" for x in tum) else "tamam")
    return {"dersler": sonuc, "genel": genel, "toplam": round(toplam, 2),
            "disBuYaz": round(dis_bu, 2), "disToplam": round(dis_toplam, 2),
            "azami": YAZ_AZAMI_KREDI, "disAzami": DIS_TOPLAM_AZAMI,
            "kaynak": KAYNAK, "durum": durum}


def dilekce(ogrenci: dict, dersler: list[dict], tarih: str) -> str:
    """md. 8/1 — başka üniversiteden ders alma dilekçesi (bölüm başkanlığına)."""
    satir = []
    for d in dersler:
        dis = d.get("dis") or {}
        if d.get("yer") != "dis":
            continue
        satir.append(f"- {dis.get('uni') or '…'} / {dis.get('kod') or '…'} "
                     f"({_sayi(dis.get('kredi')):g} kredi) → İTÜ {d.get('course')} "
                     f"{d.get('name') or ''} ({_sayi(d.get('credits')):g} kredi)")
    if not satir:
        return ""
    bolum = (ogrenci.get("bolum") or "Bölüm").replace("i", "İ").replace("ı", "I").upper()
    return (f"{bolum} BAŞKANLIĞINA\n"
            f"Tarih: {tarih}\n\n"
            "Konu: Yaz öğretiminde başka üniversiteden ders alma talebi Hk.\n\n"
            "Sayın Yetkili,\n\n"
            "İTÜ Yaz Öğretimi Yönetmeliği'nin 8. maddesi uyarınca, aşağıdaki dersleri "
            "yaz öğretiminde belirtilen üniversiteden almak istiyorum. Derslerin içerik "
            "bilgileri ektedir.\n\n" + "\n".join(satir) + "\n\n"
            "Gereğini saygılarımla arz ederim.\n\n"
            f"Adı Soyadı : {ogrenci.get('ad') or '…'}\n"
            f"Öğrenci No : {ogrenci.get('no') or '…'}\n"
            "İmza       : __________________\n\n"
            "Ek: Derslerin içerik ve kredi bilgileri; programın YKS taban puanı belgesi")
