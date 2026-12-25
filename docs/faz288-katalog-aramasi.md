# Faz 288 — Arama kutusu bütün kataloğu arıyor

Kullanıcı 25.12.2026: *"can you continue improving"*.

## Ölçüm

Gerçek katalog (11 009 ders), Bilgisayar Mühendisliği 3. yarıyıl öğrencisi,
arama kutusuna yazılan 20 söz: 14'ünde "eşleşen ders bulunamadı". Hepsi
katalogda olan dersler: "termodinamik", "almanca", "operating systems",
"BLG 312E", "KIM 101", "mimarlık tarihi"… Kutu yalnız öğrencinin kendi
listesine (alınabilecekler, engelliler, önşart grafı) bakıyordu.

## Yapılan

* Yazma 220 ms durunca katalog da aranıyor (`10n-katalog-aramasi.js`):
  * **Bu dönem açılan dersler**: tıklayınca bilinen şube seçme penceresi.
  * **Bu dönem açılmayan dersler**: tıklayınca dersin kartı (kredi, içerik,
    geçmişte kim verdi, OBS bağlantıları).
* CRN de aranıyor. Yanlış CRN'ye "yakın" CRN önerilmiyor (başka ders demek).
* Soru sözcükleri atılıyor: "termodinamik kaç kredi", "KIM 101 hocası kim"
  dersi buluyor.
* Kendi listesindeki ders kendi satırıyla ve önce geliyor. Tam eşleşme varken
  yazım hatasına yakın olanlar gösterilmiyor.
* Cevabı olan soruda katalog aranmıyor; yalnız konu cevabının altında.
* Dil derslerinin katalog adı yalnız İngilizce ("German I"); "almanca",
  "fransızca", "ispanyolca"… yazınca da bulunuyor (`ders_arama._DIL`).
* "Başarılan dersler" araması eş kodun adına da bakıyor
  ("işletim sistemleri" → BLG 312E).
* Hız: bütün katalogda arama 142 ms'den 48 ms'ye, yazım hatalı olan 424
  ms'den 129 ms'ye indi (`katla` belleği katalogdan küçüktü, her aramada
  boşa dönüyordu; benzerlik de artık sözcük çiftine göre saklanıyor).
* Bağlantı yoksa "bulunamadı" değil, hatanın kendisi yazıyor.

Aynı taramada: **Haftalık çalışma** sayfası 320 px'lik telefonda 33 px
taşıyordu (süzgeç satırı sarılmıyordu). Öteki 16 görünüm iki dilde, 320 ve
360 px'te temiz.
