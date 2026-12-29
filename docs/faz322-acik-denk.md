# Faz 322: "Yerine alınabilir" yalnız gerçekten alınabilen ders için

Kaynak: 128 lisans programında planını izleyen örnek öğrenci. FIZE birinci sınıf öğrencisine alınamayanlar listesi "MAT 101E açılmamış; resmî denkliği MAT 103E açılmıştır ve dilekçesiz alınabilir (önerilerde MAT 101E yerine)" diyordu. MAT 103E'nin şubesi yalnız FIZ'e açık; öneride hiç çıkmıyordu.

Neden: öneri iki süzgeç kullanıyor (şube öğrencinin kaydolduğu koda açık **ve** dilekçesiz sayılıyor), engel listesi yalnız ikincisine bakıyordu. "Kendi bölümüm" kümesi iki dil programını birlikte sayıyor (BLG ve BLGE); dilekçe sorusunda doğru, kayıt sorusunda değil. Gerçek katalogda 35 bölümde yalnız Türkçe programa açık şube var (MAK 395, JEO 321, KMM 296).

- `cap_blockers`: denk ders öneriyle aynı iki süzgeçten geçiyor. Geçmezse ders eski metniyle "bu dönem açılmamış" grubunda kalıyor.
- `yolharitasi.programa_acik` (Faz 319): yalnız programın kendi kodu. Kardeş programın Bahar şubesi seçmeliyi Bahar'a taşımıyor.

Test: `tests/test_faz322_acik_denk.py`.
