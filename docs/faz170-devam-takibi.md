# Faz 170 — Devam takibi

Kullanıcı (03.12.2026): *"can you also add a section for manually keeping
course attendance and what their percentages are"*.

## Ne yapıyor

Yeni görünüm **Devam takibi** (rayda PLANLA altında, telefonda "Daha" →
"Yoklama"):

* **Dersler:** kaydedilen program (öğrencinin gerçekten kaydolduğu şubeler).
  Kaydedilmiş program yoksa haftalık programdaki dersler, bunu söyleyerek.
* **Oturumlar akademik takvimden** (Faz 143 `AKADEMIK_TAKVIM`): dönem başından
  sonuna her gün, tatiller düşülerek; şubenin her haftalık toplantısı bir
  oturum. Gelecek oturumlar kapalı.
* **İşaret:** tarihe dokundukça işaretsiz → geldim → gelmedim → yapılmadı →
  işaretsiz. Üstte **Bugün** şeridi: bugünkü derslerin her biri için
  Geldim / Gelmedim / Yapılmadı düğmeleri. "İşaretsizleri geldim say" geçmiş
  işaretsiz oturumları topluca "geldim" yapar.
* **Hesap (ders başına):**
  * devam oranı = geldim / (geldim + gelmedim) — işaretsiz oturum tahmin
    edilmez, sayısı ayrıca yazılır;
  * toplam = dönemin oturumları − yapılmayanlar;
  * hak = ⌊toplam × (1 − sınır)⌋, kalan = hak − gelmedim;
  * durum: yolunda / sınırda (≤1 hak) / sınır aşıldı (VF riski). Renk tek
    işaret değil, sözcük de yazıyor.
* **Sınır:** varsayılan %70; kodu `…L` ile biten (laboratuvar) derslerde
  %80. Öğretim üyesi farklı koşul ilan edebildiği için ders başına seçilebilir
  (%50–%100).
* **Takvimi bilinmeyen dönem:** sayaç kipi (Geldi/Gelmedi −/+), toplam
  14 hafta × haftalık toplantı.

## Kaynak: İTÜ lisans yönetmeliği

İTÜ Lisans Eğitim ve Öğretim Yönetmeliği (RG 28.09.2011/28068, 2016
değişiklikleriyle) madde 23(1): *"Derslere % 70, laboratuar ve atölye gibi
bağımsız uygulamalı derslere % 80 oranında devam zorunludur."* Devam koşulunu
sağlamayan öğrenci yarıyıl sonu sınavına giremez ve VF almış sayılır (23/3).
Metin Lexpera'dan okundu; sis.itu.edu.tr kapsayıcı vekilinden erişilemedi.
Lexpera metni "mülga" olarak işaretliyor; yürürlükteki metinde oran değiştiyse
`devamHesap` varsayılanı ve kılavuz notu güncellenmeli.

## Saklama

Yalnız tarayıcıda: `localStorage["itucap.devam"]` =
`{dönem: {ders kodu: {esik, d: {"YYYY-AA-GG#i": "g"|"y"|"i"}, g, y}}}`.
Anahtar ders KODU: şube değişse de kayıt kalır (tarih#toplantı sırası).
Sunucuya, kullanıcı veritabanına ya da paylaşım bağlantısına gitmez.

## İngilizce

`ceviri.py`'ye TAM/KALIP girdileri eklendi. "%80" harf içermediği için sözlük
katmanından geçmiyor; oran `DIL`'e göre çiziliyor ve dil düğmesi
`renderDevam()` çağırıyor.

## Doğrulama

* `tests/test_faz170_devam_takibi.py` — statik denetimler + vitrinde saat
  4 Kasım 2026'ya sabitlenmiş uçtan uca: işaretleme, %50 oran, hak hesabı,
  yeniden yüklemede kalıcılık, %80 sınırı, İngilizce.
* `tools/tasarim_envanteri.py --denetle` 0 bildirim.
