# Faz 215 — PR'da ekran karşılaştırması

Kullanıcı 10.12.2026: fikir listesinde madde 8, *"implement all"*.

Testler bir düğmenin VAR olduğunu söylüyor, nasıl GÖRÜNDÜĞÜNÜ söylemiyor.
Faz 201/203'te olduğu gibi bir CSS sırası telefonda bir kutuyu ekrandan
taşırabilir ve testler yeşil kalır.

## Ne değişti

* `tools/ekran_karsilastir.py`:
  * `cek --kok AĞAÇ --cikti DİZİN`: o ağacın vitrini (aynı demo verisi)
    açılıp dokuz sahne çekiliyor: masaüstü program, yol haritası, adaylar,
    araçlar, gece, İngilizce; telefon program, yol haritası, gece.
  * `karsilastir ÖNCE SONRA --fark DİZİN --ozet DOSYA`: piksel piksel
    karşılaştırma tarayıcıda (canvas; Pillow gerekmiyor). Değişen sahne için
    yan yana önce · sonra · fark (kırmızı) resmi. Markdown özet.
* `.github/workflows/ekran.yml`: arayüz dosyalarına dokunan her PR'da taban
  (PR'ın `base.sha`'sı, ayrı worktree) ve PR AYNI koşucuda çekiliyor. Özet
  işin sayfasında, resimler `ekran-farklari` yapıtında (14 gün). Yalnız
  rapor: iş kırmızıya dönmüyor (`--kati` elle kullanılabilir).

## Gürültü

Aynı ağaç iki kez çekilince fark **0 piksel** (bir dakika arayla ölçüldü):

* sabit saat (`page.clock`, Pazartesi 5 Ekim 2026 09:00), hareketler kapalı,
  "Yenilikler" şeridi görülmüş;
* vitrin verisinin damgası sunucunun gerçek saati: `mask` ile örtülüyor
  (metni değiştirmek yetmedi, İngilizce çevirici geri yazıyordu);
* rakamlar eş genişlikte (`tabular-nums`): "14:11" → "14:18" yanındaki
  "tazele" düğmesini kaydırıyordu.

Eşik 40 piksel. Deneme: Faz 213 dalı (sıradaki ders satırına "Haritada
aç" eklendi) main'e karşı iki telefon sahnesinde ~300 piksel "değişti"
olarak yakalandı; öbür yedi sahne "aynı". Örnek resim proje dosyalarında
`redesign/f215-ornek-fark.png`.

## Sınırlar

* Taban resimleri repoda tutulmuyor (yazı tipi/sürücü farkı); her koşu
  ~2 dk ek tarayıcı süresi.
* Vitrin verisi sabit: gerçek kataloğa özgü görünümler (ör. boş havuz)
  kapsanmıyor.
