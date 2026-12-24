# Faz 257 — Planda yazmayan seçmeli kredisi

Kullanıcı 24.12.2026: *"comtinue developing and improving"*. Yöntem Faz 256'daki
gibi: 130 lisans programı gerçek katalogla.

## Bulunan hata

Seçmeli yuvaların kredisi ve AKTS'si yalnız OBS'den çekilen planlarda var. 127
lisans planının **126'sı** İTÜ Helper'dan geliyor ve yazmıyor; yuvalar **0**
sayılıyordu. Örnek öğrencinin HTAE planı kalan tek plan.

| Altıncı yarıyılı bitiren öğrenci | Önce | Sonra |
|---|---|---|
| EHB toplam | 80 kredi, 154 AKTS | ≈128 kredi, ≈243 AKTS |
| EHB ilerleme | %84,1 | %75,9 |
| EHB, 7. yarıyılın beş dersi geçilirse | %100 | %87,7 |
| Toplam AKTS, 40+ yuvalı 105 planın ortalaması | 196 | 243 |
| Toplamı 230–250 AKTS olan plan (lisans 240 AKTS) | 3 / 105 | 81 / 105 |

Yüzde ortalama 5,9 puan (en çok 14,8) yüksek görünüyordu. **%30 İngilizce kredi**
denetiminin paydası da yalnız zorunlu derslerdi: şart erkenden "sağlandı"
yazabiliyordu. Yatay geçiş intibakında muaf oranı aynı sebeple yüksek çıkıyordu.

## Yapılan

* **`rules.havuz_yukleri`**: planda yazmayan değer havuzun seçeneklerinden. Hepsi
  aynıysa kesin; değilse **en sık** görülen değer, "≈" işaretli.
* **Dayanağı ölçüldü.** OBS'nin değeri açıkça yazdığı 2007 kredi ve 1196 AKTS
  yuvasının hepsinde en sık değer yazılanla aynı.
* **Geçilen dersin kendi yükü.** Dolu yuvada alınan dersin kredisi ve AKTS'si.
* Okuyan yerler: ilerleme yüzdesi ve toplamlar, mezuniyet denetimi, İngilizce kredi
  oranı, yol haritası (kredi eskiden her havuzda 3 varsayılıyordu; AKTS yalnız
  seçenekler aynıysa yazılıyordu), "kalan tüm dersler" ortalaması, intibak paydası.

## Sınırlar

* "≈" değerler resmî değil; kesin sayı OBS ders planında.
* Seçeneklerinin hiçbirinin yükü bilinmeyen havuz 0 sayılmaya devam ediyor
  (yol haritasında 3 kredi).

Test: `tests/test_faz257_secmeli_kredisi.py`. Ekran:
`/mnt/project-files/redesign/f257-secmeli-kredisi.png`.
