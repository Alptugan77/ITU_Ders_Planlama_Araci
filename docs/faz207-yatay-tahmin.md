# Faz 207 — Kurum içi yatay geçiş şansı

Kullanıcı isteği (10.12.2026): "kurum içi yatay geçiş için önceki senelerdeki
puanlara göre hesaplama yap, hangilerine başvurulabileceğini tahmin ettir."

## Kaynak

* **İTÜ Lisans Programları Yatay Geçiş, ÇAP ve Yandal Programı Yönergesi**
  (Senato 07.08.2025/888, değ. 09.07.2026/916). Kullanıcının yüklediği PDF'ten
  okundu; formüller PDF'te resim.
* **2026-2027 İTÜ İçi Yatay Geçiş Başvuru Sonuçları** (ÖİDB, asil + yedek
  listesi, PDF). Kişisel veri alınmadı: yalnız program × yarıyıl başına asil
  sayısı, en düşük ve en yüksek değerlendirme puanı ile listede "Programın
  Taban Puanı" olarak geçen YKS tabanları.
* **2024-2025 Asil Listesi Taban Tavan Değerlendirme Puanları**
  (sis.itu.edu.tr, 202510).
* YKS taban puanlarının ÖİDB listesinde olmayan yılları YÖK Atlas
  derlemesinden; listedekilerle hepsi 0.01 içinde tutuyor.

## Hesap (`src/itucap/yatay_tahmin.py`)

Değerlendirme Puanı (md. 30/4, 30/6-c) =
0.40 × (ÖSYS puanı / geçilmek istenen programın adayın sınav yılındaki taban
puanı) + 0.60 × (yüzlük AGNO / 100), beş hane (30/6-e).

Yüzlük AGNO: YÖK 4'lük → 100'lük tablosu (1.00 = 30, 4.00 = 100, doğrusal,
iki haneye kesilmiş). Sonuç listesinin 281 satırının 281'i bu formülle beş
haneye kadar tutuyor.

Şartlar: 8/1-e kredi aralığı (30–59.99 → 3. yy, 60–94.99 → 5. yy), 8/1-f AGNO
≥ 2.50, 8/1-g ≥ 2.60, 8/1-i başarısız ders yok, 8/1-l %30 → %100 İngilizce
5. yarıyılda yok. 8/1-f (1–2. yarıyıl dersleri) ve 8/1-c (yurt içi eşdeğer en
düşük taban) "kontrol edin" olarak gösterilir.

Durum: geçmiş yılların (yerleşen olan) her birinde yeterdi → güçlü; bazılarında
→ olası; hiçbirinde → zor; kontenjan vardı, yerleşen yok → boş kaldı.
"Gereken AGNO" son yılın tabanına ulaşan en düşük AGNO.

## Arayüz

Araçlar → "Yatay geçiş şansı (geçmiş taban puanlar)", ⌘K, Başvuru ve Yol
haritası görünümlerinin "İlgili araçlar" satırı, ve yatay geçiş simülatöründeki
"Puanıma göre şansım" düğmesi. Puan yalnız tarayıcıda (`itucap.yatayTahmin`).

## Uç

`POST /api/yataytahmin` `{osys: {SAY, EA}, sinavYili, yariyil?}` →
`{yatayTahmin: {yariyil, gno, kredi, sartlar, programlar, …}}`. Salt okunur;
statik sitede de çalışır (`site_kur.ENGINE`).

## Yeni yıl gelince

ÖİDB yeni sonuç listesini yayımlayınca `SONUCLAR`a bir yıl, `PROGRAMLAR[].yks`'e
yeni sınav yılının tabanları eklenir.
