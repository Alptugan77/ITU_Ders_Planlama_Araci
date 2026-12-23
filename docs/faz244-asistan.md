# Faz 244 — Arama kutusu sorulara cevap veriyor

Kullanıcı 22.12.2026: *"this app should be all in one easy to use assistant"*.

## Ölçüm

Ctrl+K kutusuna 16 gündelik soru yazıldı ("yarın ne dersim var", "GNO kaç",
"MAT 210 alabilir miyim", "kayıt ne zaman"…). **12'si "bulunamadı"** dedi;
cevapların hepsi araçta vardı ama başka başka görünümlerdeydi.

## Karar: yapay zekâ değil, sabit kurallar

| Seçenek | Neden olmadı |
|---|---|
| Barındırılan dil modeli | notlar ve transkript cihazdan çıkardı; anahtar ve ücret gerekir |
| Tarayıcının kendi modeli (Chrome) | Türkçe yok, telefonda yok |
| **Sabit kurallar** (`asistanCevapla`) | cihazda, bedava, çevrimdışı; cevap aracın zaten gösterdiği sayı |

* Soru `hosgorKatla` ile sadeleşiyor (aksan, büyük harf, noktalama), sonra
  ders kodu (`soruDersi`) ve gün (`soruGunu`) aranıyor. "MAT 210" ile
  "mat210e" aynı ders; "4 Ocak" geçmişse gelecek yıl.
* Kurallar iki tabloda, özelden genele: `DERS_SORULARI` (final, bırakma,
  devamsızlık, neyi açar, hoca, zorluk, alınabilir mi, saat) ve
  `GENEL_SORULAR` (gün, hafta, sıradaki ders, finaller, kayıt, GNO ve hedef,
  mezuniyet, kredi sınırı, staj, bitirme, İngilizce oranı, ring, tatil, ÇAP…).
* **Yeni hesap yok.** Her cevap mevcut işlevden (`cekilmeSimuleEt`,
  `gnoTabani`, `devamHesap`, `siradakiDers`…) ya da motorun verisinden.
* **Uydurma yok.** Tanınmayan soruda `null`; kutu eskisi gibi arıyor, sonuç
  da yoksa sorulabilecek örnekleri gösteriyor.
* Cevap cümleleri `iki(tr, en)` ile yan yana yazılı: parçalardan kurulan
  cümleyi sözlük kalıplarıyla çevirmek her birleşim için ayrı kalıp isterdi.

## Arayüz

* Cevap, sonuçların üstünde (`#paletCevap`, `role="status"`) ve ilgili
  görünüme ya da pencereye giden tek düğme taşıyor. Enter o düğmeye basıyor;
  tek kelimelik aramada ("final") eskisi gibi ilk sonucu açıyor.
* Ders kodu varsa sonuç listesi yalnız o dersi gösteriyor; cevap varken
  yazım hatasına yakın sonuçlar gizli.
* Bugün'de "Bir şey sorun ya da arayın" alanı ve üç örnek. Örnekler o
  ekranda yazmayan şeyleri soruyor.
* Pencere artık yazarken yukarı aşağı kaymıyor (üstten sabit).

## Yeni soru eklemek

İlgili tabloya `[/ desen/, (q, an, liste) => ({bas, satir, git})]` satırı
ekleyin; `tests/test_faz244_asistan.py` içindeki `SORULAR` tablosuna da
soruyu ve beklenen parçayı yazın.

Ekran: `/mnt/project-files/redesign/f244-asistan-once-sonra.png`.
Test: `tests/test_faz244_asistan.py`, `tools/js/birim/asistan.test.mjs`.
