# Faz 323: Soru kutusu bu dönem açık olan kodu söylüyor

Plandaki ders bu dönem başka bir kodla açık olabiliyor: İngilizce şubesi (BLG 351 yerine BLG 351E, Faz 320) ya da resmî denkliği (ARC 209E yerine MIM 209E, Faz 117). Öğrenci planındaki kodu yazıyordu, araç da yalnız o kodu arıyordu:

| Soru | Eskiden | Şimdi |
| --- | --- | --- |
| "blg 351 alabilir miyim" | "size önerilen dersler arasında değil" | "Evet, BLG 351E bu dönem alınabilir. Planınızdaki BLG 351 bu dönem İngilizce şubeyle açık." |
| "arc 209e saat kaçta" | cevap yok | MIM 209E'nin şubeleri ve saatleri |
| "arc 209e neden alamıyorum" | "Hayır… DENK_ACIK: …" (ham etiket) | "Evet, MIM 209E alınabilir; ARC 209E yerine sayılıyor, dilekçe gerekmiyor." |
| "blg 223 alabilir miyim" (BLG 223E geçilmiş) | "önerilen dersler arasında değil" | "BLG 223E dersini geçtiniz." |

Kredi, önşart ve "notum ne" soruları plandaki koda cevap vermeye devam ediyor. Önşartı planda olmayan derste (Faz 321) cevap "açık, ama önce bölümünüze sorun" diyor.

Test: `tests/test_faz323_soru_acik_kod.py` (tarayıcı).
