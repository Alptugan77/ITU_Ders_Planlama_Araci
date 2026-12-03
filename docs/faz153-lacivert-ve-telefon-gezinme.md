# Faz 153 — İTÜ laciverti ve telefonda gezinme

Kullanıcı (03.12.2026): *"can you look into the theme and colors also make it
easier to navigate in phones and improve ui and ux"*. Karar kartında iki
seçenek vardı: siyah-beyaz yapıyı korumak ya da bir aksan rengi eklemek.
Kullanıcı **"ITÜ navy accent"**i seçti.

## Renk

Faz 133 "renk yalnız veride" demişti; yapı (bağlantı, seçili sekme, birincil
düğme, odak halkası, cetvel) mürekkep rengindeydi. Ölçülen sonuç: seçili
sekme ile gövde yazısı aynı renkti, birincil düğme sayfada sıradan bir siyah
kutuydu, ve araç kime ait olduğunu hiçbir yerde söylemiyordu.

Yalnız `seal` ailesi değişti (`tasarim.py`):

| jeton | gece (önce → sonra) | gündüz (önce → sonra) |
|---|---|---|
| `seal` | `#F2F2F4` → `#9EBBF2` | `#26262B` → `#1D4A8C` |
| `seal-soft` | `#38383F` → `#2A3350` | `#E7E7EA` → `#E3EBF7` |
| `seal-hover` | `#FFFFFF` → `#C2D5F8` | `#3A3A42` → `#2A5CA6` |

Veri renkleri (anadal, ÇAP, yandal), uyarı ve tehlike **değişmedi**.
`tools/kontrast_olcumu.py`: 80 çift, hepsi tabanın üstünde.
`tools/ton_merdiveni.py`: tabanlar tutuyor. Uygulama simgesi de lacivert
zemine geçti (`tools/simge_uret.py`), "İTÜ" yazısı da lacivert.

## Telefonda gezinme

Vitrinde 390px'te ölçülenler ve çözümleri:

1. **Alt çubuk yalnız yazıydı**, sayılar ikinci bir satırdı. Artık her
   sekmede bir simge (Phosphor Icons, MIT, satır içi yol verisi; ağ isteği
   yok), sayı simgenin köşesinde bir rozet. Seçili sekmede simgenin arkasında
   lacivert-soluk bir hap.
2. **"Daha" ızgarası ters sıradaydı.** `wrap-reverse` (birincil satır en
   altta kalsın diye) satırları da ters diziyordu; "Kılavuz" en üstte tek
   başına duruyordu. Her satıra ters `order` verildi; ızgara en çok 5 sütun,
   satırlar yukarıdan aşağı kaynaktaki sırada. Kısa son satıra üst satırın
   öğesi sızmasın diye her satırın sonunda bir kırıcı var.
3. **"Daha" kapanmıyordu**, tek yol düğmeye yeniden basmaktı ve sayfa arkada
   olduğu gibi duruyordu. Artık arkada bir perde var; perdeye dokunmak ya da
   Esc kapatıyor ve odak "Daha"ya dönüyor.
4. **"Daha" altındaki bir bölümdeyken alt çubukta hiçbir şey seçili
   değildi.** Artık "Daha" seçili görünüyor.

Masaüstü rayı da aynı simgeleri taşıyor (18px, sönük); seçili görünüm
lacivert.

## Test

`tests/test_faz153_lacivert_ve_gezinme.py`: jetonlar, kontrast ve merdiven
araçları, simge dosyası, lisans bildirimi; vitrinde perde, Esc, ızgara sırası,
"Daha" seçili durumu ve masaüstü rayının sırası.

Önce/sonra: `Claude outputs/f153-lacivert-once-sonra.png`,
`Claude outputs/f153-telefon-gezinme-once-sonra.png`.
