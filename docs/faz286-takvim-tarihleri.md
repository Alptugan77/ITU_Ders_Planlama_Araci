# Faz 286 — Akademik takvimin eksik tarihleri

Araçta dersler, finaller, tatiller ve kayıt tarihleri vardı. İTÜ'nün aynı
sayfasında yazan, öğrencinin sorduğu şu tarihler yoktu; soru kutusu "araçta
yok" diyordu:

| tarih | ne |
|---|---|
| 28–31 Aralık | finale giremeyecek öğrencilerin listesi |
| 1 Ocak | yılbaşı tatili |
| 18–20 Ocak | final mazeret sınavları, bitirme projesi sınavı |
| 21–25 Ocak | bahar katkı payı ve öğrenim ücreti ödemesi |
| 28 Haziran – 21 Ağustos | yaz okulu: kayıt, ekle-bırak, ödeme, dersler, sınavlar |

Baharın karşılıkları da eklendi.

## Nerede

* `config/akademik-takvim.toml`: `[[diger]]` satırları (`tur` alanı nerede
  görüneceğini belirliyor) ve `[donem."202730"]`. Kod: `takvim_kapsami.diger_tarihler`.
* **Yaklaşanlar:** ödeme günleri ve yaz okulu herkese; "finale giremeyecekler"
  yalnız dersleri girilmiş öğrenciye. Mazeret ve bitirme sınavı herkesi
  ilgilendirmediği için yalnız takvimde. Birden çok gün süren satırda aralık da
  yazıyor ("3 gün sonra · 28–31 Aralık").
* **Takvim sayfası** ve **telefona aktarılan `.ics`**: hepsi.
* **Kayıt günü listesi:** ödeme günleri (Yönetmelik madde 7: kayıt yenileme,
  derse kayıt ve katkı payının ödenmesidir).
* **Yaz okulu planlayıcı:** resmî tarihler.

## Yaz okulu herkesin "sıradaki dönemi" değil

`202730` takvime girince "okul ne zaman açılıyor" 5 Temmuz diyecekti. `ASIL_DONEMLER`
yalnız güz ve bahar; dönem başı, sonu, tatili ve süren dönem ona bakıyor.

## Kaynak

İTÜ Akademik Takvimi (lisans/önlisans ve yaz öğretimi tabloları), 25.12.2026'da
Türkçe ve İngilizce sayfadan satır satır karşılaştırıldı.
