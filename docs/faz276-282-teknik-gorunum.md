# Faz 276–282 — Teknik görünüm

Kullanıcı 25.12.2026: *"stop treating it like a generic SaaS dashboard and lean into
engineering-grade visual metaphors"* (teknik resim, ölçü aletleri, raylı sistem
haritası) ve üç taslak resimle *"look into these and take what is looking good"*.

Yapıya ait fikirler BÜTÜN temalarda; çizim kâğıdının kendisi yeni bir tema.
Varsayılan Arı olarak kaldı.

| Faz | Ne |
| --- | --- |
| 276 | Kod, derslik, CRN, kredi ve saat gerçek bir eş aralıklı tipte |
| 277 | Takvimde dolu şube, sıkışık geçiş ve ikinci program işaretleri |
| 278 | Kademeler bir hat şeması |
| 279 | Üst çubuk antet, ortada geniş arama ve örnek soru |
| 280 | Açılış ekranı kontrol listesi |
| 281 | Program resmi pafta, danışman özetinin anteti |
| 282 | Beşinci tema: Teknik |

## 276 — Eş aralıklı veri

`--font-mono` Arı'da Red Hat Mono, Hat'ta Overpass Mono, Teknik'te JetBrains Mono
(Defter ve Klasik Geist Mono'da kaldı). Hepsi temanın gövde tipinin kendi ailesinden
ya da ona yakın; üçü de SIL OFL (`src/itucap/fonts/OFL-*.txt`). Düzyazı (gün adı,
"dolu", "çevrimiçi") mono kutunun İÇİNDE bile gövde tipinde: `.duz`, `.bsaat`.

Site yazı tiplerini tema seçilince indiriyor; seçilmeyen temanınki inmiyor.

## 277 — İşaretler

`dersIsaretleri(p, m)` bloğun sınıfını ve ipucu ekini, `isaretLejanti()` yalnız o
haftada GÖRÜNEN işaretleri veriyor.

* **Dolu şube** (`.idolu`): sağ üst köşede 45° tarama.
* **Sıkışık geçiş** (`.igecis`): bloğun üst kenarında uyarı şeridi. İki durağın
  arası gerçek hesaptan (`kampusGecisAnalizi`, `binaGecisAnalizi`).
* **İkinci program**: ÇAP ya da yandal dersinde küçük etiket. Önce geometrik
  işaret denendi; ne anlama geldiği ancak lejanttan okunuyordu.

Geçiş uyarısının kendisi iki duraklı bir hat (`gecisHattiHTML`).

## 278 — Kademeler

`onsartHatlari(kutu, bag, tekSutun)` saf bir işlev: kart ölçülerini alıyor, yolları
veriyor. Yalnız yatay ve dikey; kart kesmiyor. Bir önşartın bütün dersleri aynı
gövdeden dallanıyor, aynı boşluktaki hatlar ayrı şeritte, kademe atlayan hat
kartların arasındaki oluktan geçiyor. `tests/test_faz278_hat_semasi.py` 400
rastgele yerleşimle deniyor; ilk sürümde çok kaynaklı bir olukta hatların karta
taştığını bu test buldu.

Telefonda kartlar tek sütun: hatlar sağdaki olukta ve yalnız bir derse basınca.

Durak: tamamlanan işaretli, alınabilen dolu, dönemi kapalı kesik, bekleyen boş.
Lejant aynı `.durak` sınıfını kullanıyor.

## 279 — Üst çubuk

701px'ten geniş ekranda ad, program + dönem ve veri tarihi ince çizgiyle ayrılan
bölmelerde; arama ortada. `araSorusu(görünüm)` bulunulan sayfaya uygun bir soru
yazıyor. **Zamanla dönmüyor**, sayfa değişince değişiyor: kendiliğinden değişen
yazı durdurulabilir olmak zorunda (WCAG 2.2.2). Her soru `asistanCevapla`nın iki
dilde de yanıtladığı bir soru (test ediliyor).

## 280 — Açılış ekranı

`#yukListe` satırı: kutu, iş, noktalı çizgi, sağda ölçü. Beklerken işin boyu,
inerken inen / toplam, bitince süresi (`asamaBayt`, `listeYaz` — web/app.js).
Boyu bilinmeyen adımda sayı yok. Çubukta onda birlik bölmeler var. İşaretler yazı
değil çizim: eş aralıklı tiplerin bir kısmında "✓" yok.

## 281 — Pafta ve antet

`resimIndir`: çerçeve, ortada dört hizalama işareti, üç bölmeli antet (araç | dönem,
başlık, bölüm | ders sayısı ve yük), saatler kendi hattının hizasında, buçuklarda
noktalı kâğıt. Derslik blok altında kutuda, yer varsa ders adı alt satıra geçiyor.
Bölüm adı sığmazsa kısaltması yazılıyor. Duvar kâğıdında çerçeve yok.

⚠️ Resimde artık **bölüm adı** var; pencere bunu söylüyor. Not, transkript ve GNO
yine yok.

Yatay resimde bir saatlik blokta CRN satırı kenardan taşıyordu (dakika başına
1,1px → 1,2px).

`danismanOzeti` aynı künyeyle başlıyor (`.dantet`), ekranda ve kâğıtta.

## 282 — Teknik

Gündüz kareli çizim kâğıdı (krem zemin, lacivert mürekkep, kırmızı işaret), gece
ozalit. Archivo + JetBrains Mono. Damga biçimli ad, köşe işaretli arama, çerçeveli
kartlar, renkli çerçeveli kâğıt bloklar, ilerlemede taranmış halka göstergeler.
Dosyalar: `tasarim.py` "teknik", `tema/teknik.css`, `10g-tema.js`.

## Taslaklardan alınmayanlar

`depar.itu.edu.tr` (sitenin adresi değil), "v3.2.0" (sürüm numarası yok), "Ölçek 1:1",
üst çubukta GNO (ekranı gören herkes okur), iki dilli etiketler, TÜMÜ BÜYÜK HARF
yazılar, onay kutusuna benzeyen sekmeler.

## Yol üstünde

Arı'da aynı günün ikinci finalinin yanında boş bir altıgen duruyordu
(`.finaltarih:empty`).

Test: `tests/test_faz276_teknik_gorunum.py`, `tests/test_faz278_hat_semasi.py`.
