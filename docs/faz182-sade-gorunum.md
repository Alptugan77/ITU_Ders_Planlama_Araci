# Faz 182 — sade görünüm ve mevsimlik araçlar

Faz 161–178 altı günde ~40 özellik ekledi; rayda 16 bölüm vardı. Yeni bir
öğrenci için ray "nereden başlamalıyım" sorusunu cevaplamıyordu; dönem dışında
da devam takibi ve haftalık çalışma boş bölümler olarak duruyordu.

## İki kural

1. **Mevsimlik araçlar** (`mevsimdeMi`, `AKADEMIK_TAKVIM`):
   * Devam takibi yalnız ders haftalarında (tatil dahil).
   * Haftalık çalışma ve vize/teslim takvimi dönem boyunca (finaller dahil).
   * İçinde kaydı olan kullanıcıda (`itucap.devam`, `haftalikCalisma`,
     `kisiselTarihler`) her zaman. Takvim bilinmiyorsa hiç gizlenmiyor.
2. **Sade görünüm** (`itucap.sade`, yedekte ve `user_kv`'de):
   * İlk açılışta kurulum kartı varsa (yeni kullanıcı) **açık**; mevcut
     kullanıcıda **kapalı**: kimsenin rayı habersiz değişmiyor.
   * Açıkken "Sayılabilecek dersler", "Denk dersler", "Son değişiklikler",
     "Başvuru" ve "Kademeler" rayda değil.
   * Rayın sonunda anahtar: "Tüm araçları göster (N)" / "Sade görünüm";
     telefonda "Daha" yaprağında.

Hiçbir bölüm kaybolmuyor: Ctrl+K paleti ve sayfa içi bağlantılar gizli
bölümü açar, açık bölüm rayda her zaman görünür (`gorunumAc` gerekirse rayı
yeniden çiziyor), tek tık hepsini geri getirir.

Ekran: `/mnt/project-files/redesign/f182-sade-ray.png`, `f182-sade-telefon.png`.

## Testler

* `tests/test_faz182_sade_gorunum.py`: kurallar, yedek anahtarı, İngilizce, gerçek
  tarayıcıda masaüstü ve telefon (10 Kasım 2026 ders haftası, 10 Temmuz 2027 tatil).
* İki eski test rayı `#secnav a` diye sayıyordu; anahtar bir bölüm olmadığı
  için artık `a[data-gorunum]` sayılıyor (`test_kullanim_kolayligi`, Faz 96).
