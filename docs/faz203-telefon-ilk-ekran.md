# Faz 203 — Telefonda ilk ekran

Kullanıcı 10.12.2026: *"can you look into ui and ux to make the features easily
accessible and easy to use"*; plan maddesi 2.

## Ölçüm (390×844, vitrin, Türkçe)

| | Önce | Sonra |
|---|---|---|
| Üst çubuğun altı | 206 px | 193 px |
| Program kartının tepesi | 502 px | 312 px |
| İlk dersin tepesi | 1081 px (ekran dışı) | 706 px (ilk ekranda) |

## Değişiklikler

1. **"Bugünün dersleri" ve yaklaşan tarihler şeridi programın altında.** İki
   şerit (Faz 170+) tek sütun düzeninde `order` almamıştı; 0 sayılıp ızgaranın
   üstüne çıkıyordu. Faz 152 kuralı (önce program) geri geldi: programın hemen
   altında, özetten önce.
2. **Bildirimler tek tek.** Programda "Program hazır" görünürken "Yenilikler"
   şeridi bekliyor; öbür görünümlerde (orada "Program hazır" yok) görünüyor.
3. **Yenilikler tek satır.** İlk maddenin metni yalnız ekran okuyucuda.
4. **Üst çubuk düğmeleri daha dar** (dolgu 12→8 px). Kılavuz yerinde kalıyor
   (Faz 96); ad tek satırda.
5. Üst çubuk, bildirim ve kart arası boşluk 24+14 px'ten 12 px'e.

Test: `tests/test_faz203_telefon_ilk_ekran.py`.
