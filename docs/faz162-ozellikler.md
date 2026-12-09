# Faz 162 — Yeni Özellikler (#1, #7, #8, #11, #12)

> Aynı numarayı taşıyan başka bir not var: `faz162-ingilizce-tamam.md` (iki ayrı iş).

Sıfır dış bağımlılık ve sıfır veri çıkışı ilkesiyle 5 yeni özellik eklendi (yerel `make app` ve GitHub Pages Pyodide statik sitesinde eksiksiz çalışır):

## 1. Etkileşimli GNO ve Tekrar Yükseltme Simülatörü (#1)
- `src/itucap/ui.py` (`_yukseltilebilir_notlar`, `gpa.improvable`): Transkriptteki AA altındaki tüm notlu dersler (en düşük not + en yüksek kredi sırasıyla) simülatöre aktarılır.
- `senaryoHesapla` & `renderNotSenaryo`: Öğrenci bu dönemki derslerin yanı sıra geçmişte düşük not aldığı herhangi bir dersi (`#nsTekrarEkle`) tekrar simülasyonuna ekleyip hedef harf notunu seçebilir; `Δ GNO` fark rozeti ve İTÜ başarı bantları (`1.80`, `2.00`, `3.00 Onur`, `3.50 Yüksek onur`) anında güncellenir.

## 2. Haftalık Efor ve Ders Dışı Zaman Bütçesi (#7)
- `src/itucap/ui.py` (`eforButcesi`): Program özetine açılır/kapanır haftalık efor bütçesi eklendi: programdan gelen gerçek ders saati, AKTS tabanlı tahmini bireysel çalışma saati (Bologna `1 AKTS ≈ 1.8 sa/hafta` eksi ders saati) ve meşgul saatler (iş/staj) üç parçalı çubukla gösterilir; toplam 55 saati aşarsa uyarı verir.

## 3. Kişisel Vize / Teslim Takvimi ve Gelişmiş `.ics` Aktarımı (#8)
- `src/itucap/ui.py` (`takvimDialog`, `kisiselTarihler`, `icsMetni`): `#icsBtn` artık hatırlatıcı (`VALARM`: 15/30/60 dk ders öncesi + sınav/teslimlerden 1 gün önce) ve içerik seçenekleri sunan pencereyi açar.
- Öğrenci ders bazlı vize, ödev, proje ve lab tarihlerini (yalnız bu cihazda `localStorage`'da) ekleyip geri sayımı görebilir ve tek `.ics` dosyasına aktarabilir (İTÜ akademik takvim tatilleri `EXDATE` ile otomatik hariç tutulur).

## 4. Hızlı Arama Komut Paleti (`Ctrl+K` / `⌘K`) (#11)
- `src/itucap/ui.py` (`#hizliAraBtn`, `paletVerisi`, `hizliAraDialog`): Üst çubuktan veya herhangi bir ekranda `Ctrl+K` / `⌘K` ile açılan komut paleti; programdaki ve alınabilecek dersleri (kod, ad, CRN, hoca, bina), alınamayan dersleri, önşart grafını, bölümleri ve hızlı işlemleri anında arayıp ok tuşları + `Enter` ile açar.

## 5. Kilit Ekranı Duvar Kâğıdı (`9:19.5`) ve Mürekkep Dostu A4 Yazdırma (#12)
- `src/itucap/ui.py` (`resimIndir`, `resimDialog`): PNG önizleme penceresine **Duvar kâğıdı (9:19.5)** biçimi (`1080×2340` @2x; üstte kilit ekranı saati için 250px boşluk, altta düğme payı) ve tek tık **Yazdır (A4)** düğmesi eklendi.
- `@media print`: `print-color-adjust: economy` ile mürekkep dostu çıktı güçlendirildi ve yeni etkileşimli bileşenler kâğıttan gizlendi.

## Doğrulama
- `tests/test_faz162_ozellikler.py`
- `src/itucap/ceviri.py`: Yeni etiketlerin İngilizce karşılıkları eklendi.
- `tools/tasarim_envanteri.py --denetle` (0 ihlal), `tools/kontrast_olcumu.py`, `tools/gizlilik_denetimi.py`.
