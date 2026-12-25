# Faz 283 — Bu dönem aldığınız dersler

Bugün, finaller, devam takibi ve soruların çoğu **kayıtlı programdan**
çalışıyor. Dönem ortasında gelen bir öğrenci için iki engel vardı.

## 1. Kaydedilen ders kayboluyordu

Sayfa kayıtlı şubeyi yalnız **öneri havuzunda** arıyordu (`kayitliPicks` →
`CAND`). Motorun önermediği ders orada yok: plan dışı seçmeli, transkript
girilmediği için önşartı eksik görünen ders, daha önce geçilip yeniden alınan
ders. Kaydeder kaydetmez programdan düşüyordu; hepsi böyleyse araç **kendi
önerisini** kayıtlı program yerine gösteriyordu.

| BLG 311E, GEO 401E, BLG 317E kaydedildi | önce | şimdi |
|---|---|---|
| ızgara | motorun önerisi | üç ders |
| sayfa yeniden açılınca | motorun önerisi | üç ders |
| devam takibinin kaynağı | "öneri" | "kayıtlı" |

* `server.kayitli_subeler`: kayıtlı ve alternatif programlardaki, hiçbir kipin
  havuzunda olmayan şubeler (`savedSections`). Yalnız bir kipte olmayan ders
  eskisi gibi "bu kipte yok" notuyla duruyor (Faz 49). CRN başka bir derse
  geçmişse verilmiyor; onu kayıt denetimi (Faz 163) söylüyor.
* `kayitliSubeleriKat` (04-…js): açılışta, kip seçilmeden **önce** havuza
  katıyor. Hiçbir slotu doldurmuyor (`slotId: 0`, `pool: ""`).

## 2. Aldığı dersleri girmenin yolu yoktu

Tek yer, programın altındaki "Diğer işlemler" menüsünde CRN isteyen bir
kutuydu (telefonda yaklaşık 1900 piksel aşağıda); ardından ayrıca "Programı
kaydet"e basmak gerekiyordu.

Yeni pencere (`10l-derslerim.js`, `derslerimDialog`):

* **Tek kutu**: ders kodu, adı ya da CRN. "MAT 103" yazana, yalnız İngilizcesi
  açıksa "MAT 103E" bulunuyor.
* **Yapıştırma**: OBS tablosu ya da düz liste. Tek satırlık kutu satır
  sonlarını sildiği için ("12486⏎13524" → "1248613524") metin panodan
  okunuyor. CRN'ler doğrudan ekleniyor, yalnız kodu olan derste şube
  soruluyor. Bulunamayan her CRN ve kod yazıyla söyleniyor; CRN'li listede
  derslik kodu ("EEB 5102") ders sanılmıyor.
* **Kısayollar**: planın bu yarıyıldaki dersleri, tek dokunuşla.
* **Şube seçimi** gün ve saat sırasıyla; tek şubeli ders sormadan ekleniyor.
* Saat çakışması yazılıyor, engellemiyor: gerçekten çakışan iki derse kayıtlı
  öğrenci var.
* **Kaydet** pencerenin altına yapışık. Tek dokunuşta kaydediyor ve Bugün'ü
  açıyor.
* Kayıtlı program varsa pencere onunla açılıyor: şube değiştirme ve çıkarma da
  burada.

Girişler: Bugün'deki boş kart, sorulara verilen "Önce programınızı kaydedin"
cevabı, "Diğer işlemler" → "Derslerimi gir", Kaydedilen program → "Dersleri
düzenle", Araçlar ve ⌘K. Eski CRN kutusu kaldırıldı.

`donemKaydiBitti`: ekle-bırak bittikten finallerin sonuna kadar doğru. O
aralıkta Bugün "Haftalık programa git" yerine "Derslerimi gir" diyor. Akademik
takvimi bilinmeyen dönemde yanlış; eski davranış sürüyor.
