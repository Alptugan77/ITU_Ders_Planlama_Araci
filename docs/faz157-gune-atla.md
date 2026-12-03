# Faz 157 — Telefonda güne atla

Kullanıcı (03.12.2026): *"can you continue to develop and then merge everything"*.

## Sorun

Telefonda program ızgara değil, gün gün liste. Dolu bir haftada sayfa
~4000px; perşembeye inmek için uzun bir kaydırma gerekiyordu ve listede
nerede olduğunu gösteren bir şey yoktu (gün başlıkları küçük, ekrandan çıkınca
kayboluyor).

## Ne değişti

* Gün listesinin üstünde **yapışkan bir gün şeridi**: Pzt…Cum, altında o
  günkü ders sayısı (boş gün "–"; meşgul saat ders sayılmıyor).
* Bir güne dokununca liste o güne kayıyor; gün başlığı şeridin hemen altında
  kalıyor (şerit yüksekliği kadar yukarıya; `scrollIntoView` değil — Faz 48 sınıf testi).
* Kaydırdıkça bulunduğun gün seçili (IntersectionObserver). Gözcü yalnız
  durumu değişen bölümleri bildirdiği için görünen bölümler bir kümede
  tutuluyor; seçim en üsttekinden.
* Bugün lacivert yazılı; ekran okuyucu "Perşembe: 2 ders, bugün" duyuyor.
* Hareket azaltılmışsa kaydırma anlık.
* Masaüstünde değişiklik yok (orada ızgara var; gün listesi gizli).

Her hedef 44px, bütün değerler ölçek jetonu (`--denetle` temiz).

Resim: `Claude outputs/f157-gune-atla-once-sonra.png`.
