# Faz 326 — İngilizce cümlede "\1"

Çeviri kalıplarının karşılığı JavaScript biçiminde yazılıyor: öbeğin yeri `$1`. Beş dosyada Python biçimi (`\1`) kullanılmıştı ve sayfa bunu olduğu gibi basıyordu.

| Metin | Eskiden (İngilizce) | Şimdi |
| --- | --- | --- |
| "5 ders, 12 kredi" (Derslerimi gir) | `\1 courses, \2 credits` | 5 courses, 12 credits |
| "BLG 223E eklendi." | `\1 added.` | BLG 223E added. |
| "saat ilan edilmemiş · …" (Denklik) | `time not announced · \1` | time not announced · … |

Faz 283'ten (25.12.2026) ve Faz 316'dan beri yayında; Faz 319–321'in yeni cümlelerinde de vardı. İngilizce taramalar Türkçe harf arıyordu, bunu görmedi. Yanında: "1 courses" yerine "1 course".

Test: `tests/test_faz326_ingilizce_yer_tutucu.py` bütün kalıpların karşılığında `\1` olmadığını ve her `$n`in kalıpta karşılığı olduğunu denetliyor.
