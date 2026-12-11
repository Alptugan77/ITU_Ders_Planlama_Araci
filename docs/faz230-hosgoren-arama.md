# Faz 230 — Yazım hatasına hoşgörülü arama

Aday listesindeki arama kutusu ve Ctrl+K paleti aynı yardımcıyı kullanıyor
(`hosgorSuz`, `arayuz/js/01-cekirdek.js`):

1. **Katlama** (`hosgorKatla`): küçük harf, Türkçe İ/ı, aksan yok,
   noktalama boşluk. "isletme" → İşletme, "ogrenme" → Öğrenme.
2. **Tam eşleşme:** sorgunun her kelimesi metinde geçiyor (sıra önemsiz) ya
   da boşluksuz sorgu boşluksuz metinde geçiyor ("blg223" → BLG 223E).
3. **Yakın eşleşme**, yalnız hiç tam eşleşme yoksa: 4+ harfli her kelime
   metindeki bir kelimenin başına en çok 1 düzeltme (8+ harfte 2) uzakta
   (OSA: ekleme, silme, değiştirme, bitişik yer değiştirme). Önek
   karşılaştırıldığı için yarım yazılmış kelime de tutuyor.
   4 harften kısa kelimeler düzeltilmiyor ("blq" hiçbir şey bulmaz).

Yakın eşleşmeye düşülünce aday sayacında "Tam eşleşme yok; yazım hatasına
yakın dersler gösteriliyor", palette "… yakın sonuçlar" notu çıkıyor.

Eski arama tüm sorguyu tek parça arıyordu ("veri yapı" bitişik geçmeliydi);
artık kelimeler ayrı ayrı aranıyor. Katlanmış metinler `WeakMap`te önbellekte
(her tuşta yeniden katlanmıyor).

Testler: `tests/test_faz230_hosgoren_arama.py` (yardımcılar node ile).
