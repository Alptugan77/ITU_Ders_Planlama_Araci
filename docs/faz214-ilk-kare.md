# Faz 214 — Telefonda ilk kare: programın son hâli, Python inmeden

Kullanıcı 10.12.2026: fikir listesinde madde 2, *"implement all"*.

Sitede Pyodide ve katalog açılana kadar (Faz 185 ölçümü: yavaş telefonda
10–30 sn) yalnız yükleme çubuğu ve adım listesi görünüyordu. Telefonu
derse giderken açan öğrencinin istediği tek şey "bugün hangi ders, nerede".

## Ne değişti

* **Arayüz** (`06-haftalik-program.js`): `sonEkranVerisi(picks, dönem, gün)`
  (saf) programı küçük bir JSON'a çeviriyor: ders, ad, CRN, çevrimiçi mi,
  buluşmalar (gün, başlangıç, bitiş, "EEB D01"). `sonEkranYaz` her gün
  listesi çiziminde, yalnız sitede, değiştiyse `itucap.sonEkran`a yazıyor.
  `localStorage_set` kullanılmıyor: yedek dosyasına ve eşlemeye girmesin.
* **Yükleyici** (`web/app.js`): `sonEkranSec(veri, gün)` (saf) bugünün
  derslerini, bugün ders yoksa haftayı dolanıp sıradaki günün derslerini
  saat sırasıyla seçiyor. `sonEkranGoster` bunu ilk iş olarak (manifest
  bile inmeden) `#yukSonEkran`a çiziyor: "Bugün · Son açılıştaki
  programınız · güncelleniyor", altında "08:30–10:29 MAT 281E FEB 1101".
  DOM yalnız `textContent` ile kuruluyor; bozuk ya da başka sürüm veri
  çizilmiyor.
* Kutu durum satırının hemen altında, adım listesinden önce: 390 px
  telefonda ilk ekranın içinde. Yükleyici CSS'i +0,7 KB (yükleyiciden önce
  133,6 → 134,3 KB; sınır 150 KB).

## Sınırlar

* İlk ziyarette (veri yokken) hiçbir şey değişmiyor.
* Gösterilen, son açılıştaki program; güncel hâli Python açılınca geliyor
  (başlık bunu söylüyor). Ders saatini sitede değiştirip kapatan biri bir
  sonraki açılışta o hâli görür.
* Ekran görüntüsü testteki sahte siteden (sayfa CSS'i ve yazı tipleri
  yok); gerçek sitede kutu yükleyicinin öbür kutularıyla aynı görünüyor.

Test: `tests/test_faz214_ilk_kare.py` (seçim ve yazma node ile, tarayıcıda
sahte Pyodide ile: kutu arayüz beslenmeden görünüyor). Ekran: proje
dosyalarında `redesign/f214-ilk-kare.png`.
