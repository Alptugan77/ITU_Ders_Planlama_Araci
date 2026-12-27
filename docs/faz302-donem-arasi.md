# Faz 302: İki dönemin arasında Bugün

## Sorun (Ocak provası, 27.12.2026)

Güz boyunca aracı kullanan öğrenci finaller bitince (18–31 Ocak) sıfırdan başlıyordu:

- Bugün "Programınızı kaydedin … Derslerimi gir" diyordu, sanki ilk kez gelmiş gibi; site
  Bugün'le değil haftalık programla açılıyordu.
- Kayda kaç gün kaldığı ancak son üç günde ilk satıra çıkıyordu.
- Örnek sorular "Yarın ne dersim var?", "Yarın BLG 223E ödevi ekle".
- Yazın ekranda "Dönem sona erdi"den başka bir şey yoktu.

## Çözüm

`donemArasi(an)`: önceki dönem bitti, yenisi başlamadı. `geldi`, katalogun yeni döneme
geçip geçmediği. Bugün'ün ilk satırı (`araKutuHTML`) sırayla:

| Durum | İlk satır |
|---|---|
| Önümüzde kayıt var | "8 gün sonra · Ders kaydınız · 26 Ocak Salı 10:00–13:00" ve program hazır mı; yoksa "Programı kur" |
| Aynı, katalog hâlâ eski dönemde | Aynı kart; "Bahar ders programı araca henüz gelmedi", OBS bağlantısı, "Gelecek dönemi planla" |
| Kayıt bitti, program kayıtlı | "Yeni dönemin ilk dersi · Pazartesi 13:30 GEO 341E" |
| Kayıt bitti, program kayıtlı değil | "Bahar derslerinizi girin" |
| Takvimde kayıt yok (yaz) | Sıradaki resmî tarih; o da yoksa "Yeni dönemin tarihleri ilan edilince burada görünür" |

- `donenOgrenci`: önceki dönemin programı kayıtlı. Bu öğrenci için site yeni programını
  kaydetmese de Bugün'le açılıyor.
- İlk satırda yazan kayıt, yapılacaklarda "Kayıt yaklaşıyor" diye yinelenmiyor.
- Örnek sorular: "Notlarım açıklandı" (not bekleniyorsa), "Gelecek dönem ne almalıyım?",
  "Kaç kredi alabilirim?".
- "Şimdi ne yapmalıyım?" sorusu kayıt gününü ve bekleyen notları da sayıyor.

Testler: `tests/test_faz302_donem_arasi.py`.
