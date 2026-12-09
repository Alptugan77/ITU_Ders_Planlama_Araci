# Faz 176–178 — kalite, sekiz İTÜ özelliği ve haftalık çalışma

> Geriye dönük not (Faz 183, 09.12.2026). PR #68 ile birleşti (06.12.2026);
> `docs/` notu yazılmamıştı. Kaynak: PR #68 açıklaması ve testler. Bu PR
> main'i kırmızı bıraktı; düzeltmesi Faz 179.

## Faz 176 — kalite ve dayanıklılık

* İstemci tercih/çalışma durumunun SQLite karşılığı: `user_kv`
  (`student.YEREL_ANAHTARLAR` izin listesi, `/api/kv`; snapshot çalıştırmıyor).
* CI: `ruff`, `tools/ceviri_olcumu.py --denetle`, sabitlenmiş sürümler.
* HTTPS / atomik yazım / güvenlik sertleştirmeleri (`http.py`, `pipeline.py`,
  `pdf_transkript.py`, `sources/*`), `http.prune_archive`.
* Yol haritasında seçmeli havuz AKTS'sinin ezilmesi düzeltildi.
* `site_kur`: 1200×630 `og-card.png`, soyulmuş `ceviri.py`, yükleme simgesi.
* Ctrl+K paleti İngilizce kipte iki dilde arıyor.

## Faz 177 — sekiz İTÜ'ye özgü özellik

1. %30 / %100 İngilizce kredi oranı (Lisans Yönetmeliği md. 14/4 ve 31/1; Faz 188 düzeltti).
2. Kepler kayıt sabahı hızlı sıra: kıtlığa göre CRN sırası, sekmeli kopya,
   aynı ders/havuzdan çakışmasız yedek CRN, tek tık Plan-B zinciri.
3. Bitirme (4901/4902) 95 kredi kapısı ve zorunlu staj takibi
   (`staj_bitirme_ozeti`, `itucap.stajKayit`).
4. Yerleşkeler arası ulaşım matrisi (`KAMPUS_ULASIM`).
5. Kurum içi yatay geçiş simülatörü (ÖSYM/İngilizce koşulları "doğrulanamaz").
6. Şube dolma hızı ipuçları ve `make watch` parçacıkları.
7. Danışman / FYK dilekçe taslakları (ad ve numara yalnız DOM'da, saklanmaz).
8. Sıfır bilgili şifreli QR ve `#sync=` bağlantı aktarımı (PBKDF2 + AES-256-GCM).

1, 3, 5 ve 7'nin yönetmelik dayanakları Faz 188'de güncel metinle
karşılaştırıldı (`docs/faz188-yonetmelik-dogrulama.md`).

## Faz 178 — haftalık çalışma

`#calismaSection`: kaydedilen dersler için Genel/İzlence, 1.–14. hafta
(`AKADEMIK_TAKVIM` tarihleri, tatil haftaları atlanıyor), vize ve final
hazırlığı. Çoklu dosya, sürükle-bırak, panodan görsel, büyük görsel sıkıştırma,
hafta başına konu/not/durum, arama, görsel önizleme, PDF önizleme, `.json`
arşiv. Dosyalar IndexedDB `itucap_materyal` ve yerelde SQLite `course_material`
(`/api/materyal/*`); `.svg` yalnız indirilebilir.

## Doğrulama

`tests/test_faz176_kalite_ve_iyilestirmeler.py`,
`tests/test_faz177_sekiz_yeni_ozellik.py`, `tests/test_faz178_haftalik_calisma.py`.
