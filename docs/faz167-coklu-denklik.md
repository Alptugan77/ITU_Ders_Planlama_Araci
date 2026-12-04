# Faz 167 — Çok kaynaklı denklik keşfi

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 6. maddesi
(`yapilacaklar.md` 1.2, "Çoklu kaynak denklikleri").

## Önce ne oluyordu

Motor `{A + B} → T` denkliğini Faz 2'den beri uyguluyor, arayüz de beyanı
çok kaynakla yazabiliyor; ama keşif (`discover.suggest`, Faz 10) yalnız
tek kaynak arıyordu. En sık durum ders + laboratuvar: bir planda "Physics I"
5 kredi tek ders, ötekinde "Physics I" 3 + "Physics I Laboratory" 2. İkisini
geçen öğrencinin hedef planı yine "eksik" diyordu.

Resmî OBS denklikleri katalogda (katalog-20261006) hep tek kaynaklı: 3183
satırın hepsi. Yani çok kaynaklı denklik ancak keşifle bulunabilir.

## Kural

Öğrencinin GEÇTİĞİ dersler arasında, planın dolmamış her yuvası için:

* kaynakların lab/uygulama sözcükleri atılmış adı hedefin adıyla aynı,
* kaynaklardan **tam biri** lab/uygulama dersi,
* kredi toplamı hedefin kredisine eşit; AKTS biliniyorsa toplam da eşit
  (tutmazsa aday yok),
* kaynaklardan biri zaten tek başına denkse aday yok.

Güven: AKTS de tutuyorsa **orta**, AKTS bilinmiyorsa ya da dil eki farklıysa
**düşük**. Asla yüksek değil: "yüksek güvenlilerin tümünü uygula" bunları
almıyor. Katalogdaki tüm ders çiftlerinde ölçüm (03.12.2026): 126 aday —
öğrenci başına yalnız geçilmiş derslerde aranınca birkaç tane kalıyor.

## Değişiklik

* `discover.Suggestion.sources` + `kaynaklar`; `discover._coklu`.
* `/api` önerilerinde `sources`; arayüzde "A + B → T", düğme kaynak
  listesini gönderiyor; "+ ile birleşen dersler BİRLİKTE denk sayılır" notu.
* `make suggest` çıktısı "A + B".
* Öneri gerekçelerinin İngilizcesi (önceden hiç çevrilmemişti).

## Test

`tests/test_faz167_coklu_denklik.py`.
