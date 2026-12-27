# Faz 309: Dolan şubenin yerine ne gelir

Kaynak: 28.12.2026 kayıt günü provası. BLG 6. yarıyıl programında üç şube doldu; liste yalnız "dolu" ve bir ders için "yedek (1)" diyordu, o yedek de doluydu.

- **Birlikte çözüm.** `dolanCozumu` (10t) dolan bütün şubelere tek seferde bakıyor ve programı en az değiştiren sonucu buluyor. Sıra: dersin aynı saatteki öbür şubesi, başka saatteki şubesi, bir başka dersin saatini değiştirerek açılan şube, aynı havuzdan ders. Hiçbiri yoksa ders bekliyor ve "Yer açılınca haber ver" çıkıyor. Yeri başka bir derse gerekiyorsa "programdan çıkar" deniyor.
- Girildi olarak işaretlenen CRN'ler oynamıyor. Kredi sınırı, havuz yuvaları, eşzamanlı dersler ve meşgul saatler gözetiliyor; kontenjanı ilan edilmemiş şube önerilmiyor.
- Öneri Bugün'de CRN'lerin üstünde ve kayıt günü listesinde. Tek düğme uyguluyor, kaydediyor; "Geri al" eskisini yeniden kaydediyor.

Düzeltilen iki hata:

| | Eskiden | Şimdi |
|---|---|---|
| Listeden şube değiştirince | yalnız ekranda; sayfa açılınca eski CRN'ler | kaydediliyor |
| Aynı havuzdan yedek ders | hiç çıkmıyordu (`slots` diye bir alan yok, adı `slotIds`) | çıkıyor |

"Plan B CRN" düğmeleri kalktı; işini öneri kutusu yapıyor.

Provada: BLG 312E 29563 → 29565 (Perşembe 10:30, 60 boş yer); açık şubesi kalmayan ve o saati tutan BBF 303E ile BBF 201E çıkıyor. Rastgele 60 programda en uzun hesap 24 ms.

Test: `tests/test_faz309_dolan_sube.py`.
