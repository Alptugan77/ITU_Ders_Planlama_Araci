# Faz 197 — yaz okulu planlayıcı

09.12.2026 listesinin 9. maddesi. Yol haritası planlı yaz okulunu zaten
hesaba katıyordu (Faz 161, ≤9 kredi varsayımı); eksik olan, "bu yaz hangi
dersleri, nerede alabilirim, kurallara uyuyor mu" sorusuydu.

## Kaynak: yönetmelik

**İTÜ Yaz Öğretimi Yönetmeliği**, Resmî Gazete 14.06.2025 / 32926. 2000
tarihli eski yönetmeliği kaldırdı. Metin
<https://www.sis.itu.edu.tr/TR/mevzuat/yaz-ogretimi-yonetmelik.php>
adresinden 09.12.2026'da okundu (bulut ortamı siteye erişemiyor; kullanıcının
cihazındaki tarayıcıyla).

| Madde | Kural | Planlayıcıda |
|---|---|---|
| 7/1 | Önşartsız ya da önşartı sağlanan dersler | Yol haritasında sıradaki ilk döneme yerleşen ders "tamam", ondan sonraki güze yerleşen "bahara bağlı" (uyarı) |
| 7/2 | Bitirme çalışması, tasarım projesi alınamaz | Ada göre; kutu kapalı |
| 7/3 | Bir yazda İTÜ içi + dışı en çok 12 kredi | Çubuk + hata |
| 7/4 | Öğrenim boyunca başka üniversiteden en çok 9 kredi | Önceki kredi girilir; çubuk + hata |
| 8/1 | Kredi eşit/fazla, içerik eşdeğer, bölüm kurulu + yönetim kurulu; İTÜ'de İngilizce ders başka dilde alınamaz | Kredi ve dil denetimi; onay bilgisi |
| 8/2 | O programın YKS taban puanı (yerleştiğin yıl) İTÜ programınınkine eşit/yüksek | Öğrenci işaretler; işaretsizse uyarı |
| 8/3 | 4. sınıf: ders İTÜ'de açılmıyorsa YÖK araştırma üniversiteleri | Tür seçeneği; sınıf < 4 ise uyarı |
| 8/4 | Yurt dışı: anlaşmalı ya da QS'te İTÜ'ye eşit/üstün | Bilgi |
| 8/5 | İTÜ karşılığı CC altı not kabul edilmez | Bilgi |

Yönetmelik "kredi" diyor: İTÜ dersinde yerel kredi, başka üniversitede o
dersin kendi kredisi sayılıyor (8/1 gereği zaten eşit ya da fazla).

⚠️ Yol haritasının planlı yaz varsayılanı 9 kredi kalıyor (temkinli); sınır
12. Ücret, kontenjan ve açılan dersler her yıl Öğrenci İşleri'nce ilan
ediliyor; araç bunları bilmiyor ve öyle yazıyor.

## Kod

- `src/itucap/yaz_okulu.py`: saf denetim (`denetle`) ve başka üniversite
  dilekçesi (`dilekce`). Veri tabanına dokunmuyor; site motorunda.
- `/api/yazdenetle` (salt okunur).
- `uygulama.js`: `yazAdaylari` (yol haritasından adaylar, yaz geçmişi
  `summerCandidates` ve `past`tan), `yazPlanDialog`, `yazPlanDenetle`.
  Plan `localStorage itucap.yazPlan` (yalnız bu cihaz; yaz değişince sıfırlanır).
- Girişler: yol haritası senaryo çubuğunda **Yaz okulu planlayıcı** düğmesi
  ve Ctrl+K.
