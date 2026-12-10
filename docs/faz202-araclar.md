# Faz 202 — Araçlar görünümü

Kullanıcı 10.12.2026: *"can you look into ui and ux to make the features easily
accessible and easy to use"*.

## Ölçülen sorun

Son turlarda (Faz 162–201) eklenen araçların çoğu bir görünümün içindeki bir
düğmede, bir ders penceresinde ya da yalnız ⌘K paletinde duruyordu:

| Araç | Önceki tek giriş |
|---|---|
| Geçiş intibakı (yatay geçiş / DGS) | yalnız ⌘K paleti |
| Yaz okulu planlayıcı | yol haritası senaryo satırının sonu |
| Dersten çekilme (W) simülatörü | ders penceresi |
| Şifreli QR, tam yedek | ayarlar |
| Toplu vize / ödev içe aktar | takvim penceresi |
| Değişim öğrenim anlaşması | yol haritasının altı |

Yeni gelen öğrenci bunların var olduğunu bilmiyordu; ⌘K'yı bilmeyen hiç
bulamıyordu.

## Çözüm

* **Tek kayıt `ARACLAR`** (`arayuz/js/11-kapanis-ve-dil.js`): her aracın adı,
  bir cümlelik açıklaması, grubu, arama sözcükleri, açma işlevi ve (gerekirse)
  `kosul`u. Araç o an anlamsızsa (sunucu yok, görünüm kapalı) listede yok.
* **Araçlar görünümü** (`#araclarSection`): rayda "Yardım" altında, telefonda
  "Daha" yaprağında. Dört grup: Kayıt haftası, Dönem boyunca, Mezuniyet ve
  başvurular, Veri ve cihazlar. Her araç tek bir düğme: ad + ne işe yaradığı.
* **⌘K paleti aynı kaydı okuyor**: "Hızlı işlemler" elle yazılmış ikinci bir
  liste değil. Yeni araç bir kez eklenir, iki yerde birden görünür.
* Görünüm ya da pencere içindeki bir yere götüren araçlar (Erasmus anlaşması,
  dilekçe) `aracKaydir` ile oraya kaydırıyor (`scrollTo`; Faz 48 kuralı gereği
  `scrollIntoView` değil).

## Test

`tests/test_faz202_araclar.py`: kayıt, palet bağı, İngilizce karşılıklar ve
vitrinde canlı (düğme sayısı = palet sayısı, intibak penceresi açılıyor,
telefonda taşma yok, dokunma hedefi ≥ 44 px).
