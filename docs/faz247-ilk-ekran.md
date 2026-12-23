# Faz 247 — İlk ekran ve kurulum

## Bulunan (390×844, gerçek site, ayarsız ilk ziyaret)

| | önce | sonra |
|---|---|---|
| "Bölümünüzü seçin" düğmesi | 636 px'te | 290 px'te |
| Karşılama sayfasının boyu | 2.101 px | 1.335 px |
| Bölüm seçildikten sonra program | 1.402 px'te (iki ekran aşağıda) | 472 px'te |

1. **Yeni gelen eski üst çubuğu görüyordu.** Faz 46/238'in kısa çubuğu
   `body:not(.kurulum)` koşuluyla yazılmıştı: dört yazılı düğme, araç
   tanımı, "8 gün önce tazelendi" uyarısı ve kontenjan düğmesi karşılama
   kartının önündeydi. Bölümü seçmemiş kişiye veri yaşı bir şey söylemiyor.
2. **Aynı adım iki kez**, kapalı adımlar da kart olarak duruyordu.
3. **"Program oluşturuldu" yazıyor ama program görünmüyordu.**
4. **İngilizce arayüzde kurulum Türkçeydi**: karşılama kartı, bölüm, yarıyıl
   ve başarılan dersler pencerelerinde 60'tan fazla metin. Uluslararası
   öğrencinin ilk dakikası tam burası.

## Değişen

* Üst çubuk kurulumda da kısa; veri satırları bölüm seçilince geliyor
  (alt bilgide her zaman duruyor). Başlıktaki dönem yazısının başındaki
  sahipsiz "·" kalktı.
* Karşılama: bir cümle, bir düğme, seçince ne geleceği (haftalık program,
  Bugün, mezuniyet yolu, sorular), isteğe bağlı adımların adı ve süresi.
* Bölüm seçildikten sonra kart kısa: her adım bir düğme ve bir cümle;
  "Bu adımları atla" köşedeki × oldu.
* Kurulum yolunun tamamı İngilizce (`ceviriler/f247_ilk_ekran.py`).

⚠️ `:root body header …` seçicileri eski `body:not(.kurulum) header …` ile
aynı özgüllükte; kısaltılırsa telefon kuralları sırayı kaybediyor.

Test: `tests/test_faz247_ilk_ekran.py`.
