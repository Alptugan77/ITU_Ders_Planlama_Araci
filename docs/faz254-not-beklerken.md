# Faz 254 — Güz notları açıklanmadan baharı planlama

Kullanıcı 24.12.2026: *"continue developing"*. Uygulama takvimin önemli
günlerine götürülüp öğrenci gibi kullanıldı (yöntem: Faz 253). İkinci büyük
boşluk **4–26 Ocak 2027**: bahar programı ilan edilmiş, güz notları henüz yok
ve öğrenci tam o günlerde kayıt programını kuruyor.

## Bulunan boşluk

Notu girilmeyen ders "alınmamış" sayılıyordu. Örnek öğrencide (HTAE + BLG ÇAP,
güzde 8 ders, 5 Ocak 2027):

| | Önce | Sonra |
|---|---|---|
| 1. öneri | güzde alınan 8 dersin **aynısı** | GEO 341E, BLG 317E, BLG 311E, MAT 210E |
| Aday listesi | 13 ders, 8'i güz dersi | 5 ders, güz dersi yok |
| BLG 311E, BLG 317E | "önşart eksik" | aday, "BLG 223E geçilirse" etiketiyle |
| Yol haritası | 2026-2027 Bahar'da güz dersleri | bahar dersleri |
| BLG 223E'den kalınca, bahar programında kayıtlı BLG 317E | ızgaradan sessizce düşüyor | "önşartı eksik: BLG 223E; bu dönem alınamaz" uyarısı |

## Yapılan

* **Varsayım.** `ui.varsayim_ozeti`: önceki dönemin kaydedilen programındaki,
  notu girilmemiş dersler geçilmiş sayılıyor (`recommend.varsayilan_notlar`,
  plandaki notu CC). Yalnız **planlamada**: aday, öneri, önşart, alınamayanlar,
  kademe, yol haritası, açık denklikler ve kredi eşiği. **GNO, tamamlanan
  kredi, ilerleme ve mezuniyet denetimi yalnız girilmiş notlardan.**
* **Görünür.** Haftalık program, aday dersler, alınamayanlar, kademeler ve yol
  haritasının üstünde tek satır: "Notu girilmeyen 8 ders (2026-2027 Güz)
  önerilerde geçilmiş sayılıyor. *Değiştir*". Aday satırında hangi derse
  dayandığı (`assumes`), kademede "geçilmiş sayılıyor".
* **Değiştirilebilir.** "Değiştir" dersleri işaret kutularıyla açıyor; işareti
  kaldırılan ders yeniden öneriliyor, ona bağlı dersler kapanıyor. Ayar:
  `gecmez_say = ["BLG 223E@202710"]`, uç: `/api/varsayim`.
* **Kendiliğinden kalkıyor.** Not girilen ders listeden düşüyor; hepsi girilince
  satır da gidiyor. "Yeni dönem" kartını kapatmak varsayımı kaldırmıyor.
* **Kayıtlı bahar programı.** Not gelince önşartı düşen ders kayıt denetiminde
  (Faz 163) yazıyor: `tur: "onsart"`, `recommend.onsart_dusenler`. Yalnız önceki
  dönemin dersi yüzünden düşenler; transkripti eksik öğrencinin bütün programı
  uyarıya dönmüyor.
* **Arama kutusu** "BLG 317E alabilir miyim", "gelecek dönem ne almalıyım" ve
  "hangi dersleri almalıyım" cevaplarında varsayımı söylüyor.

## Sınırlar

* Daha önce kalınıp güzde tekrar alınan ders: transkriptte eski FF durduğu için
  "sonucu girilmiş" görünüyor ve varsayıma girmiyor; yeni not girilene kadar
  önerilmeye devam ediyor. Eski notla yeniyi ayırt edecek dönem bilgisi yok.
* Önceki dönemin programı kaydedilmemişse varsayılacak liste de yok.

Test: `tests/test_faz254_not_beklerken.py`. Ekran:
`/mnt/project-files/redesign/f254-not-beklerken.png`.
