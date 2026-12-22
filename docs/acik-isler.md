# Açık işler (güncel liste)

> **09.12.2026 itibarıyla.** `yapilacaklar.md` ve `fikirler.md` Faz ~60'a
> kadar tutulmuş tarihî listeler; o günden beri kapanan kalemleri orada
> işaretlemek yerine güncel durum burada. Kapanan bir işi buradan silin,
> yenisini ekleyin. Faz numarası seçmeden önce açık PR'lara VE `docs/`a bakın.

## Sürüyor (Aralık 2026 turu, "1–10")

| # | İş | Durum |
|---|---|---|
| 1 | main'in kırmızı testleri (Faz 176–178 sonrası) | ✅ Faz 179, PR #69 |
| 2 | Faz 177'nin yönetmelik dayanakları güncel metinle | ✅ Faz 188 (yüklenen PDF); ulaşım süreleri hâlâ tahmin, aşağıda |
| 3 | Bahar geçişi provası; aynı dönemin değişiklikleri yayınlanmıyordu | ✅ Faz 180, PR #70 |
| 4 | Kayıt haftasında sitede güncel kontenjan | ✅ Faz 186, PR #76 |
| 5 | "Dönem bitti" yönlendirmeli akış | ✅ Faz 181, PR #71 |
| 6 | Sade görünüm ve mevsimlik araçlar | ✅ Faz 182, PR #74 |
| 7 | `ui.py`'yi gerçek JS/CSS dosyalarına bölmek (22 010 satır) | ✅ Faz 187, PR #77 |
| 8 | Telefonda hız ölçümü | ✅ Faz 185, PR #75 |
| 9 | Bu dosya ve Faz 173–178 notları | ✅ Faz 183, PR #72 |
| 10 | Akademik takvim bilinen yılın ötesinde | ✅ Faz 184, PR #73 |

## Doğrulanamayan kurallar

* **Yerleşkeler arası ulaşım süreleri** (`KAMPUS_ULASIM`, Faz 177/4):
  yönetmelikte yok; tahmin. İTÜ ring saatleri ya da gerçek ölçümle düzeltin.
* **Staj iş günü** (varsayılan 45) ve **kurum içi yatay geçiş eşikleri**
  (GNO 2.50, 30–94.99 kredi): Lisans Yönetmeliği bunları fakülte staj
  esaslarına ve Senato/YÖK yatay geçiş esaslarına bırakıyor (MADDE 15/5, 12).
  `config/kurallar.toml`'da `dogrulandi = false`.

## Takvime bağlı (her yıl / her dönem)

* **2027-28 akademik takvimi** (`AKADEMIK_TAKVIM`, `KAYIT_TAKVIMI` — `ui.py`):
  İTÜ yaz başında ilan eder; kaynak takvim.sis.itu.edu.tr
  `AkademikTakvimTablo.php` (adres `config.TAKVIM_TABLO`). Eklenmezse
  202810'dan itibaren yoklama, haftalık çalışma ve `.ics` tarihleri tahmine düşer. ★ Faz 212: `yeni-veri`
  akışı her sabah sayfaya bakıyor, yeni yıl ilan edilince `yeni-veri`
  etiketli bir issue açıyor; tabloyu koda girmek hâlâ elle.
* **Not dağılımları:** ★ Faz 212 ile kendiliğinden. `yeni-veri` akışı
  önceki dönemin dağılımı OBS'de görününce hepsini çekiyor
  (`notdagilimi --guncelle`), yeni katalog sürümü açıyor ve siteyi yayınlıyor.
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
