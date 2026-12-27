# Faz 311: Kayıttan sonra hangi dersleri aldınız

Kaynak: 28.12.2026 kayıt sonrası provası (30 Ocak – 13 Şubat, 390 px, 12 dersli bahar programı, 4 CRN girilmiş).

| | Eskiden | Şimdi |
|---|---|---|
| Kayıt günleri bitince | kaydedilen 12 dersin hepsi alınmış sayılıyordu | Bugün'de tek soru: "Hangi dersleri aldınız?" |
| Alınamayan dersin dersi, finali, devamsızlığı | sizinmiş gibi görünüyordu | programdan çıkıyor (geri alınabilir) |
| Ekle-bırak haftaları | alınamayan dersten söz edilmiyordu | her biri için programa sığan açık şube, havuzdan ders ya da "yer açılınca haber ver" |
| 26 Ocak 18:30, "Yaklaşanlar" | "Ders kaydınız bugün 14:00–17:00" | geçen saat listede yok |

- Bütün dersler kayıt günü "girildi" işaretlendiyse soru hiç gelmiyor. Derslerini "Derslerimi gir" ile yazan öğrenciye de sorulmuyor.
- Dersler başlamadan soru ekranın ilk satırı; başladıktan sonra (1–12 Şubat) sıradaki ders ilk satırda kalıyor, soru yapılacaklar arasında.
- Öneri `dolanCozumu` ile (Faz 309): alınan dersler yerinden oynamıyor, alınamayanlar birbirine de çakışmayacak biçimde birlikte yerleşiyor.
- "Aldım" dersi programa ekliyor, "Vazgeçtim" listeden çıkarıyor; ikisi de geri alınabilir. Kaydı yine öğrenci yapıyor.
- Alınamayanlar `itucap.kayitEksik`te, dönem koduyla; yedekte ve aktarımda var.
- Kayıt günleri bitince "kontenjan dolu" uyarısı da susuyor: kendi yeriniz o dolulukta sayılı.

Test: `tests/test_faz311_kayit_sonucu.py`.
