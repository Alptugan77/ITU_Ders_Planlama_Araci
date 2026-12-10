# Faz 200 — `uygulama.js` parçalara bölündü

Faz 187'de sayfanın JS'i `ui.py`'den `src/itucap/arayuz/uygulama.js`'e
taşınmıştı; dosya 16 bin satıra ulaştı. Artık konuya göre 11 parça:

| Parça | İçerik |
|---|---|
| `01-cekirdek.js` | yardımcılar, ders renkleri, derslik, canlı kontenjan |
| `02-kurulum-ve-ayarlar.js` | program/dönem/geçilen dersler kurulumu, yedek, kampüs tercihi |
| `03-notlar-ve-riskler.js` | GNO hedefi, not senaryosu, dönem içi puan, kalma riski, kayıtlı program denetimi |
| `04-ozellikler-ve-alternatifler.js` | Faz 175 özellik çekirdeği, alternatif programlar, takvim kapsamı |
| `05-takvim-dilekce-paylasim.js` | site içi takvim, dilekçeler, resim, QR/bağlantı paylaşımı, ilerleme |
| `06-haftalik-program.js` | düzenlenebilir program, karşılaştırma, zorluk, telefonda gün |
| `07-devam-ve-calisma.js` | devam takibi, haftalık çalışma ve materyaller |
| `08-kilitler-ve-ders-penceresi.js` | saat kilitleri, puanlar, dönemi hafiflet, ders penceresi, yerleşke |
| `09-gorunumler-ve-yol-haritasi.js` | bölüm çubuğu, görünümler, yol haritası ve senaryolar |
| `10-cap-ve-kademeler.js` | "ya ÇAP'ı şu bölümde yapsaydım", kademeler |
| `11-kapanis-ve-dil.js` | pencere kapanışı, İngilizce arayüz, açılış |

## Nasıl birleşiyor

Sayfada yine **tek** `<script>` var: `ui.uygulama_js()` parçaları adlarının
sırasıyla birleştiriyor. İşlevler genel kapsamda kalıyor; üretilen HTML
bölmeden önceki ile baytı baytına aynı. Testler `UI.kaynak()`ı okumaya devam
ediyor. Her parça `node --check` ile tek başına da ayrıştırılabiliyor.

Yeni kod ilgili parçaya eklenir. Yeni bir parça gerekirse `tools/js_bol.py`
içindeki `BOLUMLER` listesine (dosya adı, ilk satırı) eklenir.

## Eski dallar

`tools/js_bol.py` her çalıştığında parçaları ve (varsa) `arayuz/uygulama.js`'i
birleştirip `BOLUMLER`e göre yeniden keser. `uygulama.js`'e ekleme yapan bir
dal birleştirildikten sonra:

```
python tools/js_bol.py
python tools/js_bol.py --denetle   # "parçalar güncel"
```

Daha kolayı: bu dalı en son birleştirip, önce main'den yeniden kurmak
(`git checkout origin/main -- src/itucap/arayuz/uygulama.js` ardından
`python tools/js_bol.py`).
