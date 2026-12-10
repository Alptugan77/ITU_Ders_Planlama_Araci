# Faz 223 — Ayazağa ring saatleri

**Ne:** Araçlar → **Ring saatleri** (Program görünümünün "İlgili araçlar"ında
ve Yenilikler'de). Durak seçilir (tarayıcıda hatırlanır,
`itucap.ringDurak`): sıradaki üç sefer ya da "şu an sürekli ring", bugün
Ayazağa'da dersiniz varsa "dersten en az 15 dk önceki son sefer", açılır
listede bütün seferler.

**Kaynak:** İTÜ Mobil → Ring → Service Hours; kullanıcının 10.12.2026'da
yüklediği ekran görüntüleri (döküm: proje dosyalarında
`data/itu-ring-ayazaga.md`). Hafta içi tablosu, yalnız yerleşke içi ring:

| Durak | Sabah | 07:30–09:30 | Gündüz | Akşam | Gece |
|---|---|---|---|---|---|
| İMKB (Vadi) | 06:30 | sürekli | 09:30, 09:50–13:10 / 20 dk · 14:10–17:50 / 20 dk | 18:50, 19:10, 19:40 … 23:10, 23:30 | 23:45, 00:45, 01:45* |
| Gölet (MED-B) | 06:00, 07:00 | sürekli | aynı | aynı | 00:10, 01:10, 02:07 |
| KYK Mühendishane | 06:00, 07:00 | sürekli | aynı† | aynı | — |
| Arı Kapı (metro) | 06:30 | sürekli | aynı† | aynı | — |

\* 01:45 seferi 02:00'de Kütüphane önündeki durakta.
† Bu iki durağın ekranları 09:30'dan sonra 17:50–23:30'u gösteriyor; aradaki
gündüz saatleri tablonun üst yarısıyla aynı kabul edildi.

**Bilinmeyenler (uydurulmadı):** duraklar arası yolculuk süresi, hafta sonu
tarifesi (hafta sonu pencere bunu söylüyor), yerleşkeler arası servis. 15 dk
pay bir kabul; pencere bunu ve İTÜ Mobil'in esas olduğunu yazıyor.

**Yerleşkeler arası süreler:** `KAMPUS_ULASIM_TABLOSU` (Ayazağa ↔
Gümüşsuyu ~50 dk …) doğrulanmamış tahmin; artık hem uyarı metninde
("Tahmini ulaşım (doğrulanmamış)") hem kampüs geçişi kutusunda öyle yazıyor.

Çeviriler: `src/itucap/ceviriler/f223_ring.py`. Test: `tests/test_faz223_ring.py`.
