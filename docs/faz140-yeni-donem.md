# Faz 140 — Yeni dönem kartı ve dönemiyle saklanan program

**Tarih:** 02.12.2026
**İstek:** "can you continue to improve the app. first find its weak areas…",
ardından "Can you start implementing the improvements". Denetim listesinde
N1 (yeni dönem sihirbazı), W3 (dönem numarası ilerlemiyor) ve W4 (Güz
notları taşınmıyor).

## Bahar'da ne olacaktı (ölçüldü)

* **Kaydedilen program dönemsizdi.** Program `settings.term` anahtarıyla
  saklanıyordu; sitede kimse `term` girmiyor, anahtar boş (`""`) kalıyordu.
  Güz'de kaydedilen program Bahar'da da "kaydedilen program" olarak
  açılacaktı. İTÜ CRN'leri her dönem yeniden dağıtılıyor (ör. `10001` her
  dönem var), yani eski CRN Bahar'da başka bir şubeye denk gelebilirdi.
* **Notu girilmeyen Güz dersi** "alınmamış" sayılıyor ve Bahar'da yeniden
  öneriliyordu. "Devam ediyor" işaretli ders ise hiç önerilmiyor ve hiç
  sayılmıyordu; ikisi de kullanıcı fark edene kadar.
* **Bulunulan dönem** (`donem`) bir kez beyan ediliyor ve kendiliğinden
  ilerlemiyordu. "Dönemlik + alttan" kipi ve ÇAP yarıyıl tabanı bir dönem
  geride kalıyordu.

## Değişiklik

* **Program dönemiyle saklanıyor.** Anahtar artık `ui.kayit_donemi`:
  ayardaki dönem, yoksa katalogun "bu dönem"i (Faz 64 ile aynı kaynak).
  Eski, dönemsiz satırlar silinmiyor; dönemleri **kaydedildikleri günden**
  çıkarılıyor (`config.donem_kodu_tarihten`). Tarih geçiş ayına düşüyorsa
  (Ocak, Haziran–Ağustos) dönem bilinmiyor ve satır eskisi gibi her döneme
  açık sayılıyor; tahmin uydurulmuyor. Aynı dönem için yeni kayıt eski
  satırların yerine geçiyor. Alternatif programlar (Faz 77) da aynı kuralla.
* **Yeni dönem kartı** (`yeni_donem_ozeti`, `renderYeniDonem`). İki girdiden
  biri varsa çıkıyor:
  * geçen dönem için **kaydedilmiş** programdaki dersler arasında notu
    girilmemiş ya da "devam ediyor" işaretli olanlar: her biri için not
    seçimi ve "Notları kaydet" (transkripte ekler, geri kalanına dokunmaz),
    ya da "Transkript yapıştır";
  * `donem` beyanı geçmiş bir dönemde yapıldıysa "N. döneme geç". Beyanın
    dönemi yeni ayar `donem_donemi`nde; eski ayarda yoksa geçen dönemin
    kaydedilen programının dönemi kullanılıyor. Yaz okulu dönemi
    ilerletmiyor.
  * "Bu dönem için gösterme" (`yeni_donem_kapali`).
  Kart hiçbir şeyi kendiliğinden değiştirmiyor; karar kullanıcının tıkı.
  Kart varken "Program hazırdır" şeridi gösterilmiyor.
* Yeni uç: `/api/yenidonem/kapat`. `/api/donem` artık beyanın dönemini de
  yazıyor.

## Bilerek yapılmayanlar

* Dönem numarasını kendiliğinden artırmak: beyan kullanıcınındır (Erasmus,
  izin, kayıt dondurma dönemi saymaz).
* Kaydedilmiş program olmadan "geçen dönem şunları alıyordun" demek: elimizde
  kanıt yok. Transkriptteki "devam ediyor" işaretleri yalnız geçen dönemin
  programındaysa listeleniyor; yoksa bu dönemin dersi olabilirler.

## Doğrulama

`tests/test_faz140_yeni_donem.py` (12 test): eşleşme kuralı, eski site
kaydının Bahar'da açılmaması ve önceki dönem olarak bulunması, yeni kaydın
eski satırların yerine geçmesi, alternatifler, dönem sırası, vitrin
öğrencisiyle sunucu üzerinden uçtan uca (Güz'de kart yok; Bahar'da iki ders
ve 5 → 6; not, dönem ve kapatma sonrası durum) ve tarayıcıda masaüstü ile
telefon (taşma yok, telefonda düğmeler 44px, hata yok).

Görsel: `Claude outputs/f140-yeni-donem.png`.
