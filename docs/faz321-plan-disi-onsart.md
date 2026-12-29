# Faz 321: Önşartı planda olmayan ders gizlenmiyor

Kaynak: 128 lisans programında planını harfiyen izleyen örnek öğrenci. Son sınıf BLGE öğrencisinde bitirme projesi BLG 4901E "önşart eksik: MAT 210" diye alınamayanlardaydı. MAT 210 planda yok (yerini MAT 271E aldı): plan, öğrenciye bu önşartı hiç vermiyor. Aynı durum CEN 4901E, KON 403E, GEM 407E, MUH 321E'de ve planı yalnız İTÜ dönemlerini yazan UOLP programlarında var.

Yol haritası aynı dersi "önşart varsayıldı: MAT 210(E)" diye yerleştiriyordu. İki ekran ayrı konuşuyordu; öneri bitirme projesini atlayınca harita mezuniyeti bir yıl geciktiriyordu.

## Kural

`yolharitasi.plan_disi_onsart`: dersin önünde **yalnız** öğrencinin hiçbir planında olmayan önşart kaldıysa ders öneriliyor ve yanında açıkça yazıyor.

- Yalnız anadalın zorunlu dersinde. Seçmelide ve ÇAP/yandalda eksik önşart gerçek bir engel olabilir, orada davranış aynı.
- Planın bir dersiyle sağlanabilen önşart plan dışı sayılmıyor: seçmeli havuz, dil eşi, kod göçü ve resmî denklik dahil. Plandaki önşartı da eksikse ders engelli kalıyor.
- Ders resmî denkliğiyle açılıyorsa (CEN 4901E yerine BLG 4901E), plandaki dersin kendi önşartı da tamam ya da plan dışı olmalı.

Aday satırında "önşartı bölüme sorun" rozeti ve "önşartı planınızda yok: MAT 210(E)" gerekçesi var. Soru kutusu "BLG 4901E alabilir miyim" sorusuna "açık, ama önce bölümünüze sorun" diyor ve kayıt sisteminin dersi kabul etmeyebileceğini yazıyor.

Test: `tests/test_faz321_plan_disi_onsart.py`.
