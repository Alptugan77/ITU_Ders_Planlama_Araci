# Faz 224 — Ekran ve erişilebilirlik denetimlerinde yeni sahneler

**Ekran karşılaştırması (Faz 215, `tools/ekran_karsilastir.py`):** 9 → 16
sahne. Yeni: İngilizce telefon programı, Kılavuz, ve açık pencereler (ders
penceresi masaüstü/telefon/İngilizce telefon, Programa ekle, ⌘K hızlı arama).
Sahne demetine isteğe bağlı 7. öğe eklendi: görünüm açıldıktan sonra
çalışan pencere JS'i; main'de o işlev yoksa sahne "yok" raporlanır. Aynı ağaç
iki kez çekildiğinde 16 sahnenin hepsinde fark %0.00.

**axe (Faz 216, `tools/axe_tarama.py`):**
- Etiketlere `best-practice` eklendi ve `moderate` etki de sayılıyor
  (yalnız WCAG etiketleriyle moderate ihlal çıkmıyordu).
- Sahneler 9 → 15: İngilizce telefon, telefonda ders penceresi, ⌘K, Programa
  ekle, Kılavuz, gece temasında ders penceresi.
- Bulunan tek ihlal: `region` (moderate) — "Programın hazır. Şimdi:" kutusu
  (`#sonraki`) hiçbir bölgenin içinde değildi; artık
  `<section aria-label="Sıradaki adımlar">`. Taban (`axe-taban.json`) boş kaldı.

**Yeni İngilizce sahnelerde görülen çevirisiz metinler** (Türkçe harf
taşımadıkları ya da dinamik oldukları için çeviri ölçümü yakalamıyordu):
"Sabah olsun", "Renkler", "Şimdi:". Çeviriler `ceviriler/f224_denetim.py`.

**Test:** `tests/test_faz224_denetim_sahneleri.py`; Faz 216'nın tarayıcı testi
artık bütün yeni sahneleri tarıyor.

Bu dal #106 (Faz 215) ve #107 (Faz 216) üstünde, #108'i (Faz 217) içeriyor:
önce onlar birleşmeli.
