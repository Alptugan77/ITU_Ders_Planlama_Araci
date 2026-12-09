# Faz 173–174 — toplu vize/teslim içe aktarma, plan etiketleri ve sadeleştirme

> Geriye dönük not (Faz 183, 09.12.2026). Bu fazlar doğrudan main'e itildi
> (commit `586e3ef`) ve `docs/` notu yazılmamıştı. Kaynak: commit iletisi,
> `tests/test_faz173_ozellikler.py` ve `ui.py`'deki kod.

## Ne eklendi

1. **Toplu vize/ödev içe aktarma (#9).** Vize ve teslim takviminde (Faz 171)
   yapıştırılan satırlar çözülüyor (`topluTakvimCoz`, `topluTakvimDialog`):
   virgül, noktalı virgül ve sekme ayraçları; `GG/AA/YYYY`, `GG.AA.YYYY` ve
   `YYYY-AA-GG` tarihleri; yüzde ağırlık, saat, yer; türü başlıktan tahmin
   (vize, ödev, lab, proje). Bozuk tarih ve eksik satırlar ayrı listeleniyor,
   `#` ile başlayan satır yorum.
2. **Plan etiketleri ve notları (#11).** Kaydedilen programa ve alternatiflere
   etiket + serbest not (`localStorage: itucap.planNotlari`); karşılaştırma
   penceresinde not satırı. HTML kaçırılıyor; boşaltılınca kayıt siliniyor.
   Yedeğe ve `user_kv`'ye dahil.
3. **Arayüz sadeleştirme.** Uzun açıklamalar katlanabilir bölümlere ve (i)
   bilgi düğmelerine taşındı (`bilgiKutuHTML`).
4. **Faz 174:** telefonda Playwright düzeltmeleri (dokunma hedefleri).

## Doğrulama

`tests/test_faz173_ozellikler.py`: çözücü (Node), plan notları, yedek izin
listesi, arayüz bağlantıları, İngilizce karşılıklar.
