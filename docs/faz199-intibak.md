# Faz 199 — Geçiş intibakı (yatay geçiş / DGS)

Yatay geçiş ya da DGS ile gelen öğrenci, önceki üniversitede aldığı dersleri
yapıştırır; araç bunları anadal planındaki derslerle eşleştirir ve
**İTÜ Muafiyet ve İntibak İşlemleri Yönergesi** (Senato 26.05.2017/653,
değ. 25.06.2026/915) ile ekindeki Not Dönüşüm Tablosu'na göre denetler.
Metin 2026-12-09'da sis.itu.edu.tr/TR/mevzuat/muafiyet-intibak-yonerge.php
adresinden okundu.

## Nereden açılır

Ctrl+K → "Geçiş intibakı (yatay geçiş / DGS)". Girdi yalnız tarayıcıda
(`itucap.intibak`) saklanır.

## Girdi

Her satıra bir ders: `kod; ad; kredi; not; yıl` (kod ve yıl isteğe bağlı;
sekme, `;` ya da `|`). Not ölçeği: harf ya da 4'lük, 4'lük sayı, 5'lik sayı.
100'lük notlar YÖK tablosuna bağlı olduğu için çevrilmez; belgedeki 4'lük
karşılık girilir.

## Denetimler (`src/itucap/intibak.py`)

| Madde | Kural |
|---|---|
| 5/3 | Dönüşüm tablosunda karşılığı olmayan not çevrilmez |
| 5/6, 8/3 | Ön lisans (DGS) dersleri MAT/FIZ/KIM/ING havuz derslerine sayılmaz |
| 5/7 | ATA ve TUR dışında en çok 5 akademik yıl öncesi |
| 6/3 | Kredi İTÜ dersininkine eşit ya da yüksek |
| 6/4 | ATA ve TUR: kredi aranmaz |
| 6/7 | En az CC; Geçti/BL yalnız kredisiz derse |
| 6/8 | Birden çok ders bir derse: ağırlıklı ortalama (bilgi) |
| 6/11 | Muaf kredi planın en çok %50'si; yüksek nottan başlanır, eşitse kredi |

Eşleşme önerisi ad benzerliğinden (sözcük Dice katsayısı, kısaltma/ek için
önek eşleşmesi, Türkçe→İngilizce sözlük; sayılar I/II birebir tutmalı) ve
aynı koddan (+0.2) gelir. Kullanıcı her satırda karşılığı elle değiştirebilir.
İçerik uyumuna komisyon karar verir; araç bunu söyler.

Sonuçta yarıyıl başına karşılanan kredi ve "tahmini başlanacak yarıyıl"
(art arda en az yarısı karşılanan yarıyıl sayısı + 1) gösterilir.

## Uç

`POST /api/intibak` `{metin, olcek, tur: "yatay"|"dgs", secim: {sira: kod}}`
→ `{intibak: {dersler, genel, muafKredi, planKredi, kapsam, tahminiYariyil,
kaynak, planSecenek}}`. Salt okunur; statik sitede de çalışır
(`site_kur.ENGINE`'e `intibak` eklendi).
