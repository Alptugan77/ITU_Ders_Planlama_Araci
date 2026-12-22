# Faz 248 — Kendi yapay zekânıza sorun

## Neden

Arama kutusu (Faz 244) hazır kurallarla ~75 tür soruya cevap veriyor. "Kalan
seçmelilerimi veri bilimine göre nasıl seçeyim" gibi açık uçlu bir soruya
veremez. Siteye bir yapay zekâ bağlamak elendi:

| Seçenek | Neden olmadı |
|---|---|
| Barındırılan model | notlar cihazdan çıkar; statik sitede API anahtarı saklanamaz; ücret |
| Tarayıcının yerleşik modeli | telefonda yok, Türkçe desteklenmiyor |

Öğrencilerin çoğunun kullandığı bir araç zaten var. Site ona yapıştırılacak
metni hazırlıyor.

## Nasıl

* Arama kutusunda cevabı olmayan (birden çok kelimeli) soruda "Bu soruyu
  kendi yapay zekânıza taşıyın"; ayrıca Araçlar'da ve ⌘K'de.
* Metin: soru, program ve yarıyıl, bu dönemki dersler ve finaller, kalan
  zorunlu dersler, mezuniyet tahmini. İsteğe bağlı: alınabilecek dersler,
  notlar ve GNO.
* Arayüz dili İngilizceyse metin de İngilizce.

## Koruma

* **Hiçbir istek yok.** Metin yalnız panoya; tamamı pencerede görünüyor.
* Notlar ve GNO kapalı geliyor; ad, öğrenci numarası, kişisel notlar yok.
* Metin modele "bilgide olmayanı uydurma, eksikse sor" diyor ve kararı
  danışman ile OBS'ye bırakıyor.

Test: `tests/test_faz248_yapay_zeka.py`.
