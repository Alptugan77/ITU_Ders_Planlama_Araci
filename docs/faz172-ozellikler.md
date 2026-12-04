# Faz 172 — Hoca Tercihi/Süzgeci, Dönem İçi Puan Hesaplayıcı, Tam Yedek ve Izgara Yoğunluğu

Bu fazda dört yeni kullanıcı özelliği eklendi ve GitHub Actions CI'da yakalanan iki küçük stil/çeviri uyuşmazlığı giderildi:

1. **Hoca Tercihi ve Süzgeci (#2):**
   - `Alınabilecek dersler` süzgeç çubuğuna aktif dönemin öğretim üyelerini ders sayısıyla listeleyen `#candHoca` süzgeci eklendi (`Tüm hocalar`, `Tercih edilen hocalar`, `Kaçınılanları gizle` ve tekil hoca seçimi).
   - `Tercihler` penceresindeki `Öğretim üyesi` bölümüne aday derslerdeki aktif öğretim üyelerini arayıp tek tıkla `Tercih et` / `Kaçın` listelerine ekleyen `#hocaSecici` eklendi.
   - Ders penceresinde (`mevcutSube`), şube seçeneklerinde (`optionRow`) ve aday tablosunda `tercih edilen hoca` / `kaçınılan hoca` rozetleri ve tek tıkla hızlı tercih düğmeleri eklendi.

2. **Dönem İçi Puan & Final Hedefi Hesaplayıcı (#3):**
   - `Kredi ve not eşikleri` bölümüne ders bazlı `#donemPuanBody` hesaplayıcısı eklendi (`localStorage`: `itucap.donemPuan`).
   - Hazır İTÜ izlence şablonları (40/60, 25/25/50, 30/20/50, 25/15/20/40), serbest bileşen ekleme/silme, Faz 171 takviminden ağırlık aktarma (`#dpTakvimAktar`), İTÜ final barajı (`#dpBaraj`), özel hedef puan (`#dpHedef`) ve tek tıkla `Not senaryosuna aktar` (`#dpSenaryoAktar`) desteği.
   - Ders detay penceresinden (`#dpAcBtn`) ve `Ctrl+K` komut paletinden doğrudan erişim.

3. **Tam Yedek & Cihazlar Arası Aktarım (#4):**
   - Statik sitedeki `window.__ITUCAP_YEDEK__` (`web/app.js`) artık IndexedDB dosyalarına ek olarak tarayıcıdaki izinli `localStorage` kayıtlarını da (`devam`, `kisiselTarihler`, `donemPuan`, `notSenaryo`, `notSenaryoTekrar`, `dersRenk`, `tema`, `dil`, `izgaraYogunluk`, `kayitDenetimKapali`) tek JSON dosyasında dışa aktarır, doğrular, önizler ve geri yükler (eski v1 yedeklerle tam geriye dönük uyumlu).
   - Yerel `make app` kipinde `#setupbar` içine `yerelVeriKutusu` eklendi; tarayıcı kayıtları cihazlar arasında tek dosyayla taşınabilir.

4. **Sıkı / Rahat Izgara Görünümü (#12):**
   - Masaüstü haftalık ızgara altına `Rahat` / `Sıkı` (`#gridYogunluk`) yoğunluk anahtarı eklendi (`localStorage`: `itucap.izgaraYogunluk`).
   - `Sıkı` kip WCAG 2.2 AA 2.5.8 (`var(--hit-min)` = `24px`) hedef yüksekliği ve Tasarım Sistemi v2 (`var(--fs-xs)` ≥ `11px`) yazı tabanını koruyarak yoğun programları kaydırmadan tek ekrana sığdırır.
