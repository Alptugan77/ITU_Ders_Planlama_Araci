# Faz 157 — İngilizce arayüz, ilk adım (denetim N4)

**Tarih:** 03.12.2026
**İstek:** "can you continue to develop and then merge everything" — denetim
listesinde N4 ("İngilizce arayüz; haftalık program ve kayıt günü
görünümleriyle başla").

## Yaklaşım

Arayüz metni `ui.py` içindeki JavaScript'e dağılmış Türkçe dizgeler. Her
birini bir çeviri anahtarına dönüştürmek, aynı dosyayı eşzamanlı düzenleyen
tasarım turlarıyla her satırda çakışırdı. Bunun yerine:

* Türkçe metin **kaynak** olarak kalıyor (varsayılan dil, testler).
* Üst çubukta **EN / TR** düğmesi. İngilizce seçiliyken bir DOM katmanı
  metin düğümlerini ve `title` / `aria-label` / `placeholder` niteliklerini
  `src/itucap/ceviri.py` sözlüğüyle çeviriyor; çizim değiştikçe
  (MutationObserver) yeni düğümleri de. `<html lang>` da değişiyor.
* Sözlükte olmayan metin **Türkçe kalıyor** — uydurma çeviri yok.
* Türkçeye dönünce saklanan özgün metin geri konuyor; sayfa yeniden
  yüklenmiyor. Seçim tarayıcıda (`itucap.dil`), sunucuya gitmiyor.

## Sözlük (`ceviri.py`)

* `TAM`: tam metin → İngilizce.
* `KALIPLAR`: sayılı/değişken metinler (`"8 ders"`, `"Pzt 08:00 boş — ders
  ekle"`, `"Kayıt listesi — 8 ders · 24 kredi"`); sonuçta gün, ay ve zorluk
  adları da çevriliyor.
* `PARCA`: her metinde güvenli parçalar (`"2026-2027 Güz"` → `Fall`,
  `"3. sınıf"` → `year 3`).

## Kapsam (bu adım)

Üst çubuk, sol menü, haftalık program (ızgara, özet, dönem zorluğu, final
sınavları, kayıt listesi, araç çubuğu), "sonraki adımlar" şeridi ve kayıt
günü penceresi. Bina/derslik adları (özel ad) ve OBS ekran adı
("Ders Kayıt İşlemleri") Türkçe bırakıldı. Sonraki adımlar: ders listeleri,
yol haritası, ilerleme, ayarlar.

## Doğrulama

* `tests/test_faz157_ingilizce.py` (5 test): kalıplar baştan sona ve
  derleniyor, paket, şablona güvenli gömme, site motoru listesi, tarayıcıda
  geçiş → İngilizce → yeniden açılışta korunma → Türkçeye dönüş.
* Ekran: `Claude outputs/f157-ingilizce.png`, `Claude outputs/f157-ingilizce-kayit.png`.
