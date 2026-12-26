# Faz 289 — Soru kutusuna yazılan iş yapılıyor

Kullanıcı 26.12.2026: *"continue developing and improving"*; ilk isteği *"all in
one easy to use assistant"*.

## Ölçüm

Kutuya soru değil iş yazıldı: "8 ocak 14:00 BLG 223E quiz ekle", "bugün derse
gitmedim", "vizeden 75 aldım", "yarın kitabı iade etmeyi hatırlat"… 20 cümlenin
hiçbiri yapılmıyordu: 9'u cevapsızdı, 11'i yanlış anlaşılıyordu ("quiz ekle"
yazana dersin saatleri geliyordu).

## Yapılan (`10o-is-cumleleri.js`)

| Yazılan | Yapılan |
| --- | --- |
| "8 ocak 14:00 BLG 223E quiz ekle", "cuma 17'de proje teslimi", "yarın doktora gitmem lazım" | Vize ve teslim takvimine kayıt |
| "quiz 11 ocağa ertelendi", "quizi sil", "ödevi bitirdim" | O kaydın tarihi, silinmesi, bitti işareti |
| "bugün derse gitmedim", "dün BLG 223E'ye geldim", "pazartesi dersi iptal oldu" | Yoklama; ardından kalan devamsızlık hakkı |
| "BLG 223E vizeden 75 aldım" | Dönem içi puan; finalde gereken |
| "GEO 315E'den AA aldım" | Harf notu; GNO'nun yeni değeri |
| "her salı 18-20 antrenmanım var" | Meşgul saat penceresi, dolu açılıyor |

* Önce ne yapılacağı yazılıyor. Öğrenci düğmeye ya da Enter'a basmadan kayıt
  yok; bastıktan sonra **Geri al** var.
* Ders ya da gün eksikse tahmin edilmiyor, düğmelerle soruluyor.
* Soru cümlesi ("quiz var mı", "nasıl eklerim", "alırsam") iş sayılmıyor.
  "Takvime nasıl sınav eklerim" sorusuna örnek cümleler geliyor.
* Aynı kayıt ikinci kez eklenmiyor; geçmiş gün eklenmiyor.
* Türkçe ve İngilizce. Cümle cihazdan çıkmıyor; kayıtlar aracın kendi kayıt
  yerlerine yazılıyor (yedeğe ve aktarıma zaten dâhil).
* "01/08" gün/ay okunur; beş aydan uzağa düşüyorsa ay/gün denenir. "5'te" 17:00
  sayılır. İkisi de onaydan önce açıkça yazılıyor.

Bugün sayfasındaki örnek sorular da mevsimine göre: finaller yakınsa
"Finallerim ne zaman?", dersten çekilme bitmediyse "… bırakılırsa ne olur?"
(eskiden çekilme bittikten sonra da bırakmayı öneriyordu).

## Sonuç

* Önceden yazılan 69 cümlenin 67'si doğru anlaşılıyor. Kod bittikten sonra
  yazılan 42 yeni cümlenin 27'si ilk denemede doğruydu; düzeltmelerden sonra 38.
* 291 eski sorunun cevabı değişmedi.
