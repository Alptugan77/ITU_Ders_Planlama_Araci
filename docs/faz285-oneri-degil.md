# Faz 285 — Öneri, öğrencinin programı gibi durmuyor

Araç program **kurmak** için yazıldı; kayıt haftası dışında gelen kişi de ilk
ekranda motorun önerisini görüyordu. 23 Aralık'ta bölümünü seçen bir öğrenci,
hiç almadığı derslerle karşılaşıyordu:

* "Şimdi: FIZ 101E · MED A32 · bitiş 11:29",
* "Bugünün dersleri — hızlı devam işareti" ve her birinde Geldim / Gelmedim,
* Devam sayfasında dokuz dersin yoklama çizelgesi,
* o derslerin final tarihleri.

Kendi derslerini girebileceği tek yer (Faz 283'e kadar) programın altındaki bir
menüydü.

## Kural

`dersleriBilinmiyor`: ekle-bırak bitti, finaller bitmedi (`donemKaydiBitti`,
Faz 283) **ve** kayıtlı program yok. O zaman:

| yer | önce | şimdi |
|---|---|---|
| karşılama kartı | "Program oluşturuldu" | "Bu dönem hangi dersleri alıyorsunuz?" · Derslerimi gir |
| programın üstündeki satır | "Program hazırdır. Sonraki adımlar" (tercihler, kayıt günü listesi) | "Bu program aracın önerisidir." · Derslerimi gir |
| Bugün | "Programınızı kaydedin" | "Bu dönem aldığınız dersleri girin" |
| devam takibi | önerinin yoklama çizelgesi | bir cümle ve düğme |
| "Şimdi / Sıradaki", hızlı devam işareti, finaller | önerinin dersleri | yok |

Son iki satır yalnız ızgarada **aracın kendi önerisi** duruyorsa
(`oneriDuruyor`, Faz 101'deki `izgaraKaynagi`): düzenlenmiş ya da bağlantıyla
gelmiş program öğrencinin olabilir. Daha önce bu derslere yoklama işareti
koymuş kişinin çizelgesi de yerinde duruyor.

Kayıt haftasında ve takvimi bilinmeyen dönemde hiçbir şey değişmedi: orada
öneri asıl iş.

"Dersleri girin" düğmesi (transkript) "Geçtiğiniz dersleri girin" oldu; yanına
gelen "Derslerimi gir" ile karışıyordu.
