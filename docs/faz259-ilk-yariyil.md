# Faz 259 — Birinci yarıyıl programı eksiksiz

Kullanıcı 24.12.2026: *"comtinue developing and improving"*. Yöntem Faz 256–258
ile aynı: gerçek katalog, 130 lisans programı, birinci yarıyıl öğrencisi.

## Bulunan hatalar

1. **Laboratuvar öneriye girmiyordu.** 19 bölümün planında ders Türkçe (FIZ 101),
   laboratuvar İngilizce (FIZ 101EL). `coreq_map` laboratuvarı "FIZ 101E" ile
   eşzamanlı istiyor; o kod öğrencinin planında olmadığından laboratuvar her
   öneride budanıyordu: BLG, CHZ, DUI, EHB, ELK, END, FIZ, GEM, GID, GMI, IBM,
   INS, ISL, KMM, KOM, MAK, MET, MTO, ROS.
2. **Notu yetmeyen önşart "eksik" görünüyordu.** INS 4902, INS 4901'den en az BB
   istiyor; dersi CB ile geçen öğrenciye "eksik: INS 4901" deniyordu.
3. **Devam dersleri öne çıkıyordu.** Yabancı dil dersleri 182 seçmeli havuzunda ve
   katalogda önşartları yok. Almanca hiç almamış öğrenciye "German IV" (tek şube,
   kontenjanı kritik) German I'den yüksek puanla öneriliyordu.
4. **Notu olmayan öğrenciye "GNO 0.00".** Bugün'ün "Durumunuz" kutuları ve soru
   önerisi (`GNO'm 3.00 olur mu?`) kredi sayılmış mı diye bakmıyordu.
5. **Birinci yarıyıl kuralı yazmıyordu.** MADDE 15/2: birinci yarıyıl derslerinin
   tamamı alınır. ÖİDB 2026-2027 kayıt rehberi: üst yarıyıl derslerine
   kaydolunmaz. DEPAR kipi ise 103 ders gösteriyor.

## Yapılan

* `Candidate.coreq_es` + `coreq_eksik`: eşzamanlı ders öbür dildeki koduyla da
  sayılıyor (`rules.dil_esi`: kod katalogda ve kredisi aynıysa). Ekranda planda
  olan kod yazıyor. JS `essartEksikleri` aynı.
* `cap_blockers`: "INS 4901 en az BB ile geçilmiş olmalıdır; notunuz CB"; başka
  eksik varsa ayrıca.
* Seçmeli ders bir serinin devamıysa ("… II", "… III"), katalogda önşartı yoksa
  ve önceki düzey ya da üstü geçilmemişse puanı 45 düşüyor, satırında "ALM 101
  German I dersinin devamı" yazıyor. Listeden çıkmıyor: dili bilen alabilir.
* Haftalık programın başlığında birinci yarıyıl notu (beyan edilen dönem 1 ise;
  UOLP hariç). DEPAR kipinde listenin ileriyi görmek için olduğu yazıyor.

Tarama, düzeltmeden sonra: laboratuvarı eksik bölüm kalmadı. Eksik kalan iki ders
gerçekten alınamıyor (SDU/SGM'de ULP 101 dolu, PHY 125L açılmamış).

Test: `tests/test_faz259_ilk_yariyil.py`. Ekran:
`/mnt/project-files/redesign/f259-ilk-yariyil.png`.
