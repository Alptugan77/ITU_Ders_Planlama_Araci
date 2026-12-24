# Faz 265 — iPhone'da ana ekran uygulaması ve verileriniz

Yeni simge (Faz 275) iPhone'da ancak siteyi ana ekrandan silip yeniden
ekleyince geliyor. Araç "Verileriniz yine yalnız bu tarayıcıda kalır; ana ekran
simgesi aynı siteyi açar" diyordu; iPhone'da doğru değil.

## Bilinenler

* Ana ekrandaki uygulama deposunu Safari'den ayrı tutuyor; bilerek böyle
  ([WebKit 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)). Safari'de
  girilenler uygulamada görünmüyor.
* Safari, 7 gün dokunulmayan sitenin deposunu siliyor; ana ekrandaki uygulama
  bunun dışında ([Tracking Prevention](https://webkit.org/tracking-prevention/)).
* Simge silinince verinin de silindiğini yazan resmî bir kaynak bulunamadı; bu
  yüzden metin "silinebilir" diyor.
* Uygulama kısayolları (simgeye basılı tutma) masaüstünde ve Android'de var,
  iOS sayılmıyor ([web.dev](https://web.dev/learn/pwa/enhancements)); iPhone
  metninden çıkarıldı.
* iPhone uygulamasında indirme bağlantısı kullanıcıyı dosya önizlemesinde
  bırakabiliyor (WebKit 236943, 290847).

## Değişen

* "Ana ekrana ekle" iPhone/iPad'de üç adım: yedeği kaydet, ekle, uygulamada
  yedekten devam et. Girilmiş veri yoksa yedek adımı yok. Uygulamadan açılınca
  yeni simge için silip ekleme yolu, yine önce yedek.
* Boş açılan uygulamanın ilk kartı Safari'deki yedeği seçtiriyor.
* Uygulamada bütün dosyalar (yedek, takvim, resim, çalışma paketi) paylaşım
  penceresinden: "Dosyalar'a Kaydet". Pencere kapatılırsa yedek alınmış
  sayılmıyor. Paylaşım açılamazsa eskisi gibi indirme.
* Ayar'daki veri kutusu ve yedek hatırlatıcı Safari'de 7 gün kuralını söylüyor.
* Arama kutusu veri ve uygulama sorularını yanıtlıyor: "verilerim nerede",
  "verilerim gitti", "yedek nasıl alırım", "telefon değiştirdim", "simge neden
  eski", "App Store'da var mı", "hesap gerekiyor mu" (`10j-verim.js`). 28
  soruluk listede önce 0, şimdi 24 yanıt.
* iPadOS kendini Mac diye tanıtıyor; `iosCihaz()` dokunma noktasına bakıyor.
