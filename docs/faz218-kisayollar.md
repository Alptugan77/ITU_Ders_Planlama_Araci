# Faz 218 — Ana ekran kısayolları ve ekleme ipucu

**Ne:** Site telefonda ana ekrana eklendiğinde simgeye basılı tutunca üç
kısayol çıkar (Web App Manifest `shortcuts`):

| Kısayol | Adres | Açılan |
|---|---|---|
| Bugünkü dersler | `./?ac=bugun` | Program görünümü, telefonda bugünün günü |
| Hızlı arama | `./?ac=ara` | Ctrl+K paleti (`hizliAraDialog`) |
| Kayıt günü CRN listesi | `./?ac=kayit` | CRN listesi (`crnDialog`) |

`kisayolAc()` açılışta (paylaşılan `#p=` bağlantısı yoksa) `?ac` değerini
`KISAYOL_EYLEM` tablosundan çalıştırır ve parametreyi `history.replaceState`
ile siler; yenileyince aynı pencere tekrar açılmaz. Bilinmeyen değerler yok
sayılır (`toString` gibi prototip adları dahil).

**İpucu:** Yalnız statik sitede, telefon genişliğinde (≤700px) ve site uygulama
olarak açık değilken; üçüncü açılışta bir kez alttan küçük bir şerit
("Siteyi ana ekrana ekleyin", **Nasıl?**, ×). `itucap.acilisSayisi` sayar,
`itucap.anaEkranIpucu` bir daha göstermez. "Nasıl?" `anaEkranDialog()`'u açar:
Chrome/Android `beforeinstallprompt` varsa doğrudan "Uygulamayı yükle" düğmesi,
iPhone'da Safari Paylaş → Ana Ekrana Ekle anlatımı, değilse menü anlatımı.

Araçlar sayfasında "Ana ekrana ekle" (yalnız sitede) ve Yenilikler'de bir giriş var.
Çeviriler `src/itucap/ceviriler/f218_kisayollar.py` içinde (Faz 217).

**Test:** `tests/test_faz218_kisayollar.py` — manifest, `kisayolDegeri` (node),
vitrinde `?ac=ara` paleti açıp adresi temizliyor, ipucu 3. açılışta bir kez.
