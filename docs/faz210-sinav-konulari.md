# Faz 210 — Vize ve final hazırlığında sınav konuları

Kullanıcı 10.12.2026: fikir listesinde madde 7, *"implement all"*.

## Sorun

Haftalık çalışmadaki (Faz 178) "Vize hazırlık" ve "Final hazırlık" kartları
boş kutulardı. Oysa gereken her şey araçta vardı:

* vize tarihi: Vize ve teslim takvimi (Faz 171, `itucap.kisiselTarihler`,
  `kind: "vize"`, `course`);
* haftaların tarihleri: akademik takvim (`calismaHaftaAraliklari`, tatil
  haftaları atlanıyor);
* konular: öğrencinin yazdığı konu ya da OBS ders katalog formu (Faz 196).

## Kural (`sinavKapsami`, saf işlev, node ile test)

* **Vize:** sıradaki vize (bugünden sonraki ilk; hepsi geçtiyse son vize).
  Kapsam, bir önceki vizenin haftasından sonraki haftadan sınav haftasından
  önceki haftaya kadar. Sınav haftasının konusu sayılmıyor.
* **Final:** 1–14. haftalar; son vizeden sonraki haftalar "vizeden sonra"
  diye işaretli.
* Konu: öğrencinin yazdığı konu önde, yoksa OBS'deki (kesik kenarlı değil,
  soluk yazılıyor ve çevrilmiyor: `data-cevirme`).
* Her satırda o haftanın çalışma durumu; başlıkta "N / M çalışıldı".
* Vize tarihi yoksa: "Vize tarihi ekle" takvim penceresini açar. Akademik
  takvim bilinmiyorsa bunu söyler.
* Kapsam bir tahmindir; kart bunu yazıyor.

Ekran görüntüsü: proje dosyalarında `redesign/f210-sinav-konulari.png`.
Test: `tests/test_faz210_sinav_konulari.py`.
