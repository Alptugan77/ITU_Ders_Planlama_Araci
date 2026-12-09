# Açık işler (güncel liste)

> **09.12.2026 itibarıyla.** `yapilacaklar.md` ve `fikirler.md` Faz ~60'a
> kadar tutulmuş tarihî listeler; o günden beri kapanan kalemleri orada
> işaretlemek yerine güncel durum burada. Kapanan bir işi buradan silin,
> yenisini ekleyin. Faz numarası seçmeden önce açık PR'lara VE `docs/`a bakın.

## Sürüyor (Aralık 2026 turu, "1–10")

| # | İş | Durum |
|---|---|---|
| 1 | main'in kırmızı testleri (Faz 176–178 sonrası) | Faz 179, PR #69 |
| 2 | Faz 177'nin yönetmelik dayanakları (md. 16 İngilizce oranı, 95 kredi bitirme kapısı, staj, dilekçe madde numaraları, ulaşım süreleri) güncel metinle | kullanıcının tarayıcısı gerekiyor |
| 3 | Bahar geçişi provası; aynı dönemin değişiklikleri yayınlanmıyordu | Faz 180, PR #70 |
| 4 | Kayıt haftasında sitede güncel kontenjan | sırada |
| 5 | "Dönem bitti" yönlendirmeli akış | Faz 181, PR #71 |
| 6 | Sade görünüm ve mevsimlik araçlar | Faz 182 |
| 7 | `ui.py`'yi gerçek JS/CSS dosyalarına bölmek (22 010 satır) | sırada |
| 8 | Telefonda hız ölçümü | sırada |
| 9 | Bu dosya ve Faz 173–178 notları | Faz 183 |
| 10 | Akademik takvim bilinen yılın ötesinde | sırada |

## Takvime bağlı (her yıl / her dönem)

* **2027-28 akademik takvimi** (`AKADEMIK_TAKVIM`, `KAYIT_TAKVIMI` — `ui.py`):
  İTÜ yaz başında ilan eder; kaynak takvim.sis.itu.edu.tr
  `AkademikTakvimTablo.php`. Eklenmezse 202810'dan itibaren yoklama,
  haftalık çalışma ve `.ics` tarihleri tahmine düşer.
* **Güz 2026 not dağılımları:** notlar açıklandıktan sonra (Şubat 2027)
  `make notdagilimi` ve yeni katalog sürümü; izleyici bunu yapmıyor.
* **Final takvimi:** `pages` her yayında çekiyor; elle iş yok.

## Veri boşlukları (kaynakta yok)

* 13 boş seçmeli havuz: 11'inde OBS sayfası ders tablosu döndürmüyor, 2'si
  eski itu-helper planı. Kazıyarak doldurulamaz.
* Havuzdaki 25 ders kodu OBS'de yok (Faz 168 kuru çalıştırması).
* Kod göçü eşleme tablosu (`fikirler.md` F.4): OBS `equivalence` tablosu boş;
  kaynaksız eşleme uydurulmuyor.

## Bilerek yapılmayanlar

`yapilacaklar.md` → "Yapmamayı önerdiklerim" bölümü hâlâ geçerli (OBS girişi
yok, kişisel veri tutan sunucu yok, tahmin resmî gibi gösterilmez).
