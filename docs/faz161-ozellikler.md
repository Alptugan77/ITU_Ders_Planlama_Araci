# Faz 161 — Yeni Özellikler (#2, #4, #5, #7, #9, #11)

Kullanıcı talebiyle öncelikli özellik listesinden 6 özellik sıfır dış bağımlılık ve sıfır sunucu veri çıkışı ilkesiyle eklendi (hem `make app` hem GitHub Pages Pyodide statik sitesinde çalışır):

## 1. İstemci Tarafı PDF Transkript İçe Aktarımı (#2)
- Yeni modül: `src/itucap/pdf_transkript.py` (yalnız standart kütüphane: `re`, `zlib`, `base64`; `/FlateDecode` akışları, `/ToUnicode` CMap Türkçe karakter haritaları ve `BT..ET` metin operatörleri; azami 8 MB; şifreli veya metin katmanı olmayan PDF'ler için açık hata mesajı).
- `tools/site_kur.py` `ENGINE` listesine eklendi (tarayıcıda Pyodide içinde tamamen cihazda çalışır).
- `src/itucap/server.py`: `POST /api/transcript/pdf` (salt-okunur yol; yalnız bu uçta 12 MB gövde sınırı) ayıklanan metni ve mevcut `preview_text` önizlemesini döner.
- `src/itucap/ui.py`: Transkript yapıştırma alanının yanına `#trPdfBtn` ("PDF transkript yükle (OBS / e-Devlet)") düğmesi eklendi.

## 2. Yol Haritasında Planlı Yaz Okulu Dönemleri (#4)
- `src/itucap/yolharitasi.py`: `kur()` fonksiyonuna `yaz_donemleri` ve `yaz_yuk` (varsayılan 9 kredi, İTÜ yaz okulu üst sınırı) parametreleri eklendi.
- Planlı yaz okulları ilgili Bahar döneminin hemen arkasına `summer=True, plannedSummer=True` olarak yerleşir; geçmiş OBS not dağılımında yaz okulu kaydı olan dersler önceliklendirilir, geçmiş yaz kaydı bulunmayan dersler `summerVerified=False` ile açıkça uyarılır.
- `src/itucap/ui.py` & `src/itucap/server.py`: Yol haritası senaryo çubuğuna yaklaşan yaz dönemleri için tek tıkla aç/kapa düğmeleri (`Planlı yaz okulu (≤9 kr):`), dönem kartlarına `planlı yaz okulu` rozeti ve geçmiş kaydı olmayan derslere `yaz okulu kaydı yok` uyarısı eklendi.

## 3. Etkileşimli Seçmeli Bulucu (#5)
- `src/itucap/ui.py`: Alınabilecek dersler görünümüne `#secmeliBul` ("Seçmeli bul") tek tık önayarı, `#candOnline` ("çevrimiçi") süzgeci ve mevcut seçmeli havuzlarından (`ITB`, `SNT`, `MT`, `TB` vb.) dinamik üretilen `#candPool` havuz çipleri eklendi.
- Seçmeli ders satırlarında geçmiş not dağılımından `AA %` oranı da gösterilir.

## 4. Kayıtlı Alternatif Planları Yan Yana Karşılaştırma (#7)
- `src/itucap/ui.py`: `#altKarsilastir` doğrudan kayıtlı/alternatif görünümünü açar (`karsilastirDialog("kayitli")`).
- Karşılaştırma penceresine `Tümü` / `Kayıtlı ve alternatifler` / `Öneriler` süzgeçleri, tıklanabilir `"taban yap"` baz sütun değiştirici ve yeni kıyas satırları (**AKTS**, **Finaller** aynı-gün uyarısıyla, **Az kontenjan (≤3 yer)**) eklendi.

## 5. Etkileşimli Önşart / Bağımlılık Grafı Kaşifi (#9)
- `src/itucap/ui.py`: Kademeler görünümüne `#tierAra` ders kodu/adı arama çubuğu ve `#tierDetay` yönlü bağımlılık kaşifi eklendi.
- Seçilen ders için **Önce gerekenler** (doğrudan + dolaylı atalar, plan dışı önşartlar) ve **Bu dersin açtıkları** (doğrudan + dolaylı torunlar + en uzun zincir derinliği) durum rengine göre tıklanabilir çiplerle listelenir; ilgili ders bu dönem adaysa tek tıkla ders/şube penceresi açılır.

## 6. Çok Dönemli Not Dağılımı Eğilimi (#11)
- `src/itucap/ui.py`: Ders ayrıntı penceresindeki `notDagilimi()` bloğuna 2+ dönem verisi olan dersler için kronolojik **Dönemler arası eğilim** bölümü, saf SVG geçme oranı çizgisi (sparkline) ve tıklanabilir dönem satırları (`n`, `%geçti`, `AA %`, `ort.`) eklendi.

## Doğrulama
- `tests/test_faz161_ozellikler.py`
- `tools/tasarim_envanteri.py --denetle` (0 ihlal), `tools/kontrast_olcumu.py`, `tools/gizlilik_denetimi.py`
- `src/itucap/ceviri.py`: Yeni etiketlerin İngilizce karşılıkları eklendi.
