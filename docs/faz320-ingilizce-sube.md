# Faz 320: Türkçe programda İngilizce şube planın dersini karşılıyor

Kaynak: 128 lisans programında planını harfiyen izleyen örnek öğrenci (Faz 318'deki ölçüm). Türkçe Bilgisayar Mühendisliği'nin planı "BLG 223" yazıyor. 2026-2027 Güz'de açılan ve "alabilecek programlar" listesinde BLG yazan tek şube ise BLG 223E. 40 Türkçe programda 115 plan dersi böyle.

Araç yalnız koda bakınca üç yanlış birden çıkıyordu:

- Ders "bu dönem şube açılmamıştır" diye alınamayanlar arasındaydı, öneride yoktu. BLG 5. yarıyıl önerisi 8–9 kredide kalıyordu.
- BLG 223E'yi geçen öğrencide yuva boş görünüyordu (7. yarıyıl BLG öğrencisi: 42 ders geçmiş, 37'si sayılıyordu; ISL: 44 ders, 32'si).
- Yol haritası geçilmiş dersi yeniden yazıyor, mezuniyeti geciktiriyordu.

## Kural

`rules.yuva_esi(con, plan_id, kod)`: Türkçe kodun yerine sayılan İngilizce eş.

- ÇAP/yandal planında katalogdaki eş (Faz 92, değişmedi).
- Anadalda eşin şubesi **tam olarak bu programa** açılmışsa. Kanıt, şubenin OBS'deki "alabilecek programlar" listesi: bu dönem ya da arşivdeki en son Güz/Bahar. Kardeş programa (BLGE) açık olmak yetmiyor.
- Kredisi farklı çift aynı ders sayılmıyor (`dil_esi`).
- Ters yön yok: İngilizce plan dersini Türkçe şube karşılamıyor.
- Seçmeli havuzlar değişmedi: OBS havuzda sayılan her kodu tek tek yazıyor.

Kullanan yerler: ilerleme ve yuvalar, kademeler, yol haritası, aday listesi, alınamayanlar, "Plandan işaretle", yapıştırılan CRN'ler. Planın kendi kodu da açıksa öneride o önce geliyor (-10 puan). Aynı dersin iki dili bir programa birlikte girmiyor (Faz 92).

Aday satırında "İngilizce şube" yazıyor, gerekçede "BLG 223 dersinin İngilizce şubesi". Haritada ders planın koduyla duruyor, yanında "BLG 312E koduyla açılıyor".

Alınamayanlar listesi anadalda planın ikinci kodunu da (EEF 110 / EEF 110E) artık sayıyor; eskiden yalnız ilk koda bakıyordu.

## Hız

İlk sürüm "programa açılan bütün dersler" sorgusunu kullanıyordu. İzin tabloları 60 bin satır ve dizinleri CRN'le başlıyor, sorgu 8 ms sürüyordu. Yatay geçiş listesi 122 programı, denklik önerileri her seçmeli dersi ayrı ayrı sorduğu için planı Türkçe kodlu öğrencide bir tıklama 1 saniyeden **30 saniyeye** çıkıyordu (BIO, 3. yarıyıl, gerçek katalog). Küçük örnek katalogla çalışan testler bunu görmedi.

- `_programa_acildi` dersin şubelerinden başlıyor: izin tablosu CRN dizininden okunuyor. Test sorgu planında tablo taraması olmadığını denetliyor.
- İstek önbelleği (Faz 91) artık anlık görüntünün tamamını kapsıyor; denklik önerileri ve kurulum listesi dışarıda kalıyordu.
- Ölçüm: BIO 3. yarıyıl 30,9 sn → 0,9 sn (bu fazdan önce 0,9 sn).

## Laboratuvar kodu

"KIM 104EL"de dil eki sonda değil. `ingilizce_esi` yalnız son harfe baktığı için İngilizce labı Türkçe kod sayıyor, yuvasını Türkçe lab (KIM 104L) kapatıyordu. Anadalda 6, ÇAP/yandalda 104 plan dersi düzeldi.

Test: `tests/test_faz320_ingilizce_sube.py`.
