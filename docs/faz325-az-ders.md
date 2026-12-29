# Faz 325 — Yarıyılda açık ders azsa daha dolu hafta

## Bulgu

128 programda planını izleyen örnek öğrencilerin (459 öneri) 90'ında ilk ekrandaki haftalık program 9 kredinin altındaydı: "Olağan · 3 kredi", tek ders. Yeni açılan programların üst sınıfı henüz yok, bazı dersler yalnız Bahar'da açılıyor. Üst yarıyıl derslerini de içeren 15 kredilik öneri aynı sayfada, öbür kipte duruyordu; bunu söyleyen yoktu.

Faz 320 bunu üç programda görünür yaptı: PEM, TEK ve BIO'da yarıyılın hiç açık dersi yokken sayfa kendiliğinden dolu kipi açıyordu, İngilizce şubeler bulununca yarıyıl kipi bir iki dersle öne geçti.

## Karar

Varsayılan kip değişmedi (22.08.2026 isteği: "N. dönem + alttan"). Onun yerine tek satır: "Yarıyılınızdan ve alttan alınabilecek dersler bu dönem 3 kredi tutuyor." ve "Üst yarıyıllarla 15 kredilik öneriyi göster" düğmesi.

Çıkma koşulu (`doluKip`):

- yarıyıl kipinin en dolu önerisi 12 kredinin altında,
- öbür kipin önerisi en az 4 kredi fazla,
- ızgarada öneri var; kaydedilen ya da değiştirilen programa "az" denmiyor,
- birinci yarıyılda değil (üst yarıyıl dersine kaydolunmuyor, Faz 259).

Ders döneminde ve finallerde öneri düğmeleriyle birlikte gizli (Faz 296).

Test: `tests/test_faz325_az_ders.py` (tarayıcı).
