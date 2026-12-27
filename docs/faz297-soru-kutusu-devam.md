# Faz 297: Soru kutusu sorunun devamını ve sınav sorularını anlıyor

## Sorun

Ölçüm (27.12.2026): final haftasına (5 Ocak) kurulu saatle, kod yazılmadan önce
hazırlanan 72 + 30 soru.

| | Önce | Sonra |
|---|---|---|
| Cevapsız | 12 | 0 |
| Sorulan yerine bütün final listesi | 38 | 1 ("sınav yerim neresi": doğru cevap bu) |
| Başka bir sorunun cevabı | 22 | 0 |

"Bugün final var mı" → "Bugün dersiniz yok"; "sınava geç kalırsam ne olur" → final
listesi; "çekildiğim ders GNO'yu etkiler mi" → "GNO'nuz 2.78". "Peki yarın?" ise takvime
"Peki" adlı bir kayıt eklemeyi öneriyordu.

## Çözüm (`10q-sinav-sorulari.js`)

- **Sınav soruları** (`SINAV_SORULARI`): o gün ya da o hafta, kaç tane kaldığı, ilki ve
  sonuncusu, aradaki boş günler, geçmiş notlara göre en zoru. Dönem içinde takvime
  yazılmış vizeler de sayılıyor.
- **Sınav kuralları** (`SINAV_KURALLARI`): kimlik, geç kalma, erken çıkma, telefon, hesap
  makinesi, kaynak. Metin İTÜ Sınav Uygulama Yönergesi'nden (Senato, 04.02.2026, 904
  sayılı karar), madde numarası ve bağlantısıyla. Final programı sayfasında da tek satır.
- **"BLG 223E finalden kaç almalıyım"**: yalnız öğrencinin girdiği puanlardan; girilmemişse
  istiyor. İTÜ'de sabit geçme puanı olmadığını da söylüyor.
- **Not soruları**: çekilme ve muafiyet GNO'ya girmez (madde 20, 21), FF 0 puanla girer,
  tekrarda son not sayılır, eski not transkriptte kalır (madde 22).
- **Takvim**: ilan edilmiş ders programı geçmiş zamanla; "kaç gün tatil var" öğrencinin
  son finalinden sayıyor; yaz tatili; yurt ve burs için ilgili birimin sayfası.
- **Sorunun devamı** (`devamSorusu`): söz yalnız bir gün, ders kodu ya da harf notuysa önceki
  soruda onun yerine geçiyor ("peki cuma?"); "hocası kim", "kaç kredi" önceki sorudaki dersi
  alıyor. Kutu ne anladığını yazıyor. Parça cevabı değiştirmiyorsa birleştirilmiyor.
  Cevabın altında tek dokunuşluk devam düğmesi var.

## Sınırlar

- Önceki soru yalnız bellekte, on dakika; kaydedilmiyor, hiçbir yere gönderilmiyor.
- Yönerge değişirse metin elle güncellenir; her yıl bakılmalı.
- Yurt ve burs başvuru tarihleri araçta yok; öyle söyleniyor.

Testler: `tests/test_faz297_soru_kutusu.py`.
