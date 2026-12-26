# Faz 294: Önşart haritası telefonda da, anadalda da

## İstek

Kullanıcı 26.12.2026: *"can you visually show the connected course like in the computer in
the phone view also show the main major's courses in a connected way too"*.

## Sorun

- Telefonda (≤700px) Kademeler tek sütun karttı. Hatlar dinlenmede gizliydi, ancak bir
  derse basınca o dersin zinciri çiziliyordu.
- Anadalın dersleri haritada hiç yoktu; yalnız ÇAP/yandal vardı. Tek programlı öğrencide
  bölüm boştu.

İkisinin de nedeni yerleşimdi. Kartlar kademe kademe, plandaki sırasıyla diziliyordu; on
derslik bir ÇAP'ta bu yetiyor, Geomatik anadalının 38 bağlı dersinde 1440px'te bile yumak
oluyordu.

## Çözüm

`src/itucap/arayuz/js/10p-onsart-haritasi.js`, üçü de saf işlev:

1. **`onsartSadele`**: dolaylı bağ çizilmiyor. A→B→C varken A→C'yi zincir zaten söylüyor.
   Kartta ve ayrıntıda doğrudan önşartların hepsi yazılı duruyor.
2. **`haritaYerlesimi`**: birbirine bağlı dersler ayrı bantta, kısa zincirler yan yana.
   Bant içinde satır kademe; ders, önşartının altına gelene kadar aynı kademedeki yerlerle
   değiştiriliyor.
3. **`onsartHatlari`** (Faz 278'den taşındı): kademe atlayan hat kartların arasındaki
   oluktan ya da boş bir sütundan iniyor. Aynı boşluktan geçen hatlar ayrı şeritte; boşluk
   şerit sayısı kadar açılıyor.

Ekranda:

- **Telefon**: ekrana göre iki ya da üç sütun küçük kart (kod ve ad), hatlar hep görünür.
  Birden çok program varsa üstte "Anadal HTAE | ÇAP BLG" düğmesi; bir seferde bir harita.
  Basılan dersin ayrıntısı alt çubuğun üstünde açılıyor, ders arkasında kalmıyor.
- **Bilgisayar**: bütün programlar alt alta, en çok altı sütun.
- **Önşart bağı olmayan dersler** (anadalda on beş kadar) altta, açılır bir listede.
- **"En erken" tarihi** artık dersin kendi önşartlarından hesaplanıyor
  (`enErkenDonem`). Anadalda aynı kademede geçilmiş, alınabilir ve bekleyen ders bir arada
  olduğundan kademe başına tek sayaç yanlış yıl yazıyordu.
- **Anadalın "plan dışı önşart" listesi**: planın kendi dersleri koşulu sağlıyorsa boş.
  MAT 104E'nin metni MAT 103E'nin yanında eski kodları da sayıyor; öğrenciye yeni ders
  gerekmiyor.

## Ölçüm

Yayındaki katalogdaki 532 gerçek plan, altı genişlik, 6.886 hat:

| | 4–6 sütun (bilgisayar) | 3 sütun, 390px | 3 sütun, 360px | 2 sütun, 340px ve altı |
|---|---|---|---|---|
| Kart kesen hat | 0 | 0 | 0 | 0 |
| Birbirine 2px'ten yakın giden hat parçası | 0 | 4 | 53 | 136 |

Yerleşim ve çizim bir planda ortalama 1 ms, en kalabalığında 35 ms. Gerçek Geomatik ve
Bilgisayar ÇAP öğrencisinde telefon sayfası 2.641 px; tek sütunda 9.336 px olurdu.

## Sınırlar

- Makine planı (en kalabalık zincir) 360px ve daha dar telefonda sık; derse basınca yalnız
  zinciri kaldığından okunuyor.
- İki program arasındaki önşart hâlâ çizilmiyor; her harita kendi planının.

Yan düzeltme: tamamlanmış derste "Bu ders ertelenirse…" cümlesi artık çıkmıyor (durum adı
küçük harfle karşılaştırılıyordu, koşul hiç tutmuyordu).

Testler: `tests/test_faz294_onsart_haritasi.py`; 80, 131 ve 278'in eski telefon kuralını
bekleyen satırları güncellendi.
