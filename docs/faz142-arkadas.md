# Faz 142 — Arkadaşla karşılaştır

**Tarih:** 02.12.2026
**İstek:** "continue improving" — denetim listesinde N5 (arkadaşla program
karşılaştırma).

## Sorun

Paylaşılan bağlantı tek yönlü çalışıyordu: arkadaşın bağlantısını açan kişi
onun programını görüyor ama kendi ızgarası eziliyordu. "Hangi derste
birlikteyiz, ne zaman ikimiz de boşuz" sorusunun cevabı için iki sekme
arasında gidip gelmek gerekiyordu.

## Değişiklik

* **Bağlantı** penceresinin altında "Arkadaşla karşılaştır" bölümü. Kutuya
  arkadaşın bağlantısı (yalnız `crn=` kısmı okunur) ya da düz CRN listesi
  yapıştırılır; CRN'ler mevcut `/api/crn` ucu ile çözülür.
* Sonuç dört satırlık bir özet ve listeler: aynı şube, aynı ders farklı şube,
  yalnız onda olanlar, ikinizin de boş olduğu saatler (hafta içi
  08:30–17:30, en az bir saat; bitişler "11:29" biçiminde olduğu için beşe
  yuvarlanır).
* "Onun şubesine geç" tek değişiklik: şubeyi havuza ekler (`injectSections`)
  ve seçer; geri alınabilir. Başka hiçbir şey ızgaraya dokunmaz.
* Gizlilik: bağlantı zaten yalnız CRN taşıyor; karşılaştırma hiçbir şey
  kaydetmiyor.
* Meşgul saatler (staj vb.) boş saat hesabına girmiyor; metin bunu "yalnız
  ders saatlerine göre" diye söylüyor.

## Doğrulama

* `tests/test_faz142_arkadas.py`: CRN ayrıştırma ve boş saat hesabı node ile,
  vitrin öğrencisiyle uçtan uca (masaüstü ve telefon, 44px düğmeler,
  "onun şubesine geç" seçimi değiştiriyor).
* Ekran: `Claude outputs/f142-arkadas.png`.
