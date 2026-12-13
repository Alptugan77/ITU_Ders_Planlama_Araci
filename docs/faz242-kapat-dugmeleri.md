# Faz 242 — sakin kapatma düğmeleri

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 10).

## Sorun

Şeritlerdeki "Kapat" düğmeleri ("Program hazır", "Notlar işlendi",
"Kaydedilen programda N ders değişti") asıl eylemlerle ("Program
tercihleri", "Kayıt günü listesi", "N. döneme geç") aynı çerçeveli düğme
biçimindeydi; şeritte hangisinin asıl iş olduğu okunmuyordu.

## Değişiklik

* Üç kapatma düğmesi köşede küçük **×** (`.kapatx`): çerçevesiz, sönük
  renk, 44×44 dokunma hedefi; erişilebilir ad "Kapat" / "Uyarıyı kapat".
  Kimlikler ve işleyiciler aynı.
* Anlamı olan seçimler yazılı kalıyor: "Bu dönem için gösterme", "Sonra
  hatırlat". Yenilikler şeridi Faz 233'te düğmeye dönüştüğü için burada yok.

Ekran: `/mnt/project-files/redesign/f242-kapat-dugmeleri-once-sonra.png`.

Test: `tests/test_faz242_kapat_dugmeleri.py`. `tools/axe_tarama.py`: yeni
ihlal yok.
