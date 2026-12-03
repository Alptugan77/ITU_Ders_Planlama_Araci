# Faz 164 — Notlar gelince

**Tarih:** 03.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 3. maddesi: dönem sonunda
notlar gelince ne değiştiğini göstermek.

## Önce ne oluyordu

Notlar girilince (elle, "Transkript yapıştır" ya da PDF) sayfa sessizce
yeniden kuruluyordu. Hangi dersin geçildiği, hangisinde kalındığı, GNO'nun,
tamamlanan kredinin ve yönetmelik kredi sınırının nasıl değiştiği, tahmini
mezuniyetin kayıp kaymadığı ayrı panellerde duruyordu; öğrenci eskisini
hatırlayıp karşılaştırmak zorundaydı.

## Değişiklik

* **`not_sonrasi.durum`** küçük bir özet alıyor (notlar, devam eden dersler,
  GNO, kazanılan kredi, `POL.load_limit` tavanı) — `collect` ile aynı
  kaynaklar. Tam rapor iki kez kurulmuyor.
* **`not_sonrasi.fark`**: yeni geçilen, kalınan, notu değişen, transkriptten
  çıkan dersler; GNO/kredi/tavan değişimi; sonucu hâlâ girilmeyen "devam
  ediyor" dersleri. Hiçbir şey değişmediyse `None`.
* **Sunucu:** transkript yazan dört uç (`/api/transcript`, `/paste`,
  `/remove`, `/restore`) `State.NOT_UCLARI`; yazmadan önce ve sonra özet
  alınıp yanıta `notFarki` ekleniyor. Pyodide aynı `dispatch`'i kullanıyor.
* **Arayüz:** `applyState` `notFarki`'yi DATA'ya koymuyor (sonraki durumlar
  taşımadığı için eski fark sonsuza kadar kalırdı); o anki yol haritasından
  program başına bitişi (`bitisOzeti`) saklıyor. "Notlar işlendi" notu
  yeni haritayla karşılaştırıp "Tahmini bitiş (anadal) A → B" ya da
  "değişmedi" yazıyor. Yeni dönem kartının dönem önerisi varsa "N. döneme
  geç" düğmesi de burada; "Yol haritasını aç", "Kapat".
* İngilizce karşılıklar `ceviri.py`'de.

## Test

`tests/test_faz164_not_sonrasi.py`: fark türleri, değişiklik yokken `None`,
uç listesi, tarayıcıda uçtan uca (üç not → not; aynı not → not kapanır;
ders silinince "Transkriptten çıkan"; İngilizce; Kapat).
