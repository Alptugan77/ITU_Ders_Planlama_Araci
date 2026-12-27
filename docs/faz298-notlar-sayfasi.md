# Faz 298: Notlar sayfası önce beklenen notlarla

## Sorun

Ölçüm: 5 Ocak'a kurulu saat, kayıtlı örnek öğrenci (8 ders).

| | Önce | Sonra |
|---|---|---|
| Telefonda sayfa boyu (390 px) | 4200 px | 2484 px |
| Bilgisayarda sayfa boyu (1280 px) | 2587 px | 1435 px |
| Telefonda beklenen notlar tablosunun yeri | 1150 px | 450 px |
| Bitirme koşulu (74 / 95 kredi) | iki ayrı çubuk | bir satır |

Sayfanın en çok işe yarayan kısmı ("bu notları alırsam GNO'm ne olur") GNO haplarının ve
eşik açıklamalarının altında kalıyordu. Kredi sınırı, akademik durum, ÇAP tabanı, bitirme,
İngilizce ve staj koşulları hep açık, uzun açıklamalarla alt altaydı; telefonda iki sütunlu
kutular sıkışıyordu. En altta geliştiriciye yazılmış bir not duruyordu.

## Çözüm

- **Sıra**: GNO, akademik durum, beklenen notlar, dönem içi puan, eşikler, sınırlar ve
  mezuniyet koşulları. Bilgisayarda iki sütun: notlar solda, eşikler ve koşullar sağda.
- **Bir kural tek satır** (`kuralSatiri`, `<details class="kural">`): adı, değeri, çubuğu.
  Açıklaması ve kaynağı basınca açılıyor. Tutmayan ya da bilgisi eksik olan satır açık
  geliyor; kullanıcının açıp kapattığı, sayfa yeniden çizilince de öyle kalıyor
  (`KURAL_ACIK`, yalnız o oturumda).
- **Eşikler tablo oldu**: her eşiğin karşısında bu dönem ve mezuniyete kadar gereken
  ortalama. Harf karşılığı ve açıklama satırın içinde; ulaşılamayan eşik açık geliyor.
- **Beklenen notlar**: dersin adı kodun altında, satırlar kısa. Hiç not seçilmemişse
  "Geçmişteki ortanca notlarla doldur" düğmesi tek dokunuşla sonucu gösteriyor.
- Bitirme koşulu kurallarda varsa ikinci kez yazılmıyor. Geliştirici notu ve sayfadaki
  ikinci "Mezuniyet denetimi" düğmesi kalktı (ilgili araçlarda duruyor).

## Sınırlar

Hesapların hiçbiri değişmedi. Ortanca not kişisel bir tahmin değildir; sayfa bunu yazıyor.

Testler: `tests/test_faz298_notlar_sayfasi.py`.
