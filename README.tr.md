# İTÜ DEPAR — Ders Planlama Aracı

**Türkçe** · [English](README.md)

İTÜ DEPAR (**DE**rs **P**lanlama **AR**acı), İstanbul Teknik Üniversitesi
lisans öğrencilerinin **bu dönemin ders programını** ve **mezuniyete kadarki
planını** hazırlamalarına yardımcı olan bir araçtır. Anadal programıyla
birlikte **çift anadal (ÇAP)** ve **yandal** programlarını da destekler.

**Web sürümü:** <https://alptugan77.github.io/ITU_Ders_Planlama_Araci/>
(kurulum gerektirmez, telefonda da çalışır)

![Haftalık program görünümü: önerilen çakışmasız program, dönem özeti ve kayıt düğmeleri](docs/ekran/haftalik-program.png)

<sub>Ekran görüntüleri `make vitrin` ile kurulan <b>uydurma</b> bir örnek
öğrenciden alınmıştır; hiçbir gerçek kişiye ait değildir.</sub>

> [!IMPORTANT]
> Bu araç yalnızca **bilgilendirme amaçlıdır** ve İTÜ'nün resmî bir aracı
> değildir. Ders kaydına ilişkin kararlar için akademik danışmanınıza ve
> OBS'ye başvurunuz. Araç, kullanıcı adına ders kaydı yapmaz ve OBS
> şifresi istemez. Ders kaydı Kepler'de öğrencinin kendisi tarafından yapılır.

---

## İçindekiler

1. [Neden DEPAR?](#neden-depar)
2. [Hızlı başlangıç](#hızlı-başlangıç)
3. [Özellikler](#özellikler)
4. [Temel ilke: belirsizliğin açıkça gösterilmesi](#temel-ilke-belirsizliğin-açıkça-gösterilmesi)
5. [Kullanım seçenekleri](#kullanım-seçenekleri)
6. [Kurulum (yerel sürüm)](#kurulum-yerel-sürüm)
7. [Komutlar](#komutlar)
8. [Yapılandırma](#yapılandırma)
9. [Veri kaynakları ve güncelleme](#veri-kaynakları-ve-güncelleme)
10. [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)
11. [Mimari](#mimari)
12. [Test ve kalite güvencesi](#test-ve-kalite-güvencesi)
13. [Web sürümünün yayımlanması](#web-sürümünün-yayımlanması)
14. [Katkı](#katkı)
15. [Sorumluluk reddi ve lisans](#sorumluluk-reddi-ve-lisans)

---

## Neden DEPAR?

Birden fazla programın öğretim planını aynı anda izlemek, elle yürütülmesi
güç bir iştir. Öğrencinin şu sorulara aynı anda cevap vermesi gerekir:

* Hangi ders hangi programa sayılıyor, hangi önşart sağlanmış?
* Bu dönem açılan şubelerle çakışmasız bir program kurulabilir mi?
* Dönem kredi sınırı ya da ÇAP yarıyıl kredi tabanı aşılıyor mu?
* Mezuniyet hangi yarıyılda gerçekleşir; bir dersten kalınırsa ne olur?

İTÜ DEPAR bu soruları OBS'de yayımlanan öğretim planları, ders kataloğu,
şube bilgileri ve ilgili mevzuat üzerinden hesaplar. Hesabın dayandığı her
varsayım, sonucun yanında açıkça belirtilir. Kişisel veriler (transkript,
notlar, tercihler) kullanıcının tarayıcısında ya da bilgisayarında kalır.

## Hızlı başlangıç

Web sürümünde üç adım yeterlidir:

1. **Bölüm ve yarıyıl.** *Bölüm, yarıyıl, notlar* bölümünden anadalınızı ve
   bulunduğunuz yarıyılı seçiniz; varsa ÇAP ya da yandal programınızı ekleyiniz.
2. **Aldığınız dersler.** **Plandan işaretle** penceresi ders planınızı
   yarıyıl yarıyıl listeler; geçtiğiniz dersleri işaretleyiniz. Notlarınızın
   hesaba katılması için aynı pencereden OBS transkriptini
   **Transkript yapıştır** ile girebilirsiniz. Notu girilmeyen ders DD sayılır.
3. **Önerilen program.** Araç size uyan birkaç haftalık program önerir
   (Öneri 1, 2, 3). Beğendiğinizi kaydediniz; **Kayıt günü** listesindeki
   CRN'leri Kepler'e giriniz.

Uygulamanın içindeki **Kılavuz** düğmesi her özelliği, ilgili görünüme
götüren düğmelerle birlikte anlatır. Bütün araçlar (boş derslik, yaz okulu
planlayıcı, geçiş intibakı, yatay geçiş şansı ve diğerleri) **Araçlar**
görünümünde listelenir; `Ctrl+K` / `⌘K` ile her biri adıyla bulunabilir.
Yeni kullanıcılar sade bir menüyle başlar; menünün sonundaki **Tüm araçları
göster** düğmesi öbür görünümleri geri getirir.

## Özellikler

### Her gün: Bugün ve arama kutusu

* **Bugün.** Program kaydedildiyse site dönem içinde bu ekranla açılır:
  sıradaki ders ve yeri, yoklama düğmeleri, yapılacaklar, sınavlar ve
  teslimler, kayıt günü, yemekhane menüsü ve Öğrenci İşleri'nin son
  duyuruları.

  ![Bugün ekranı: sıradaki ders, soru kutusu, günün dersleri, yemekhane menüsü ve yaklaşan sınavlar](docs/ekran/bugun.png)

* **Soru sorma.** Arama kutusu (`Ctrl+K`) gündelik sorulara kendi
  verinizden cevap verir: "yarın ne dersim var", "MAT 210'u alabilir
  miyim", "GNO 3.00 için kaç ortalama gerekiyor", "finallerim çakışıyor mu",
  "gelecek dönem ne almalıyım", "EEB nerede". Cevaplar yapay zekâdan değil
  sabit kurallardan gelir; yazdığınız hiçbir şey cihazdan çıkmaz. Cevabı
  olmayan bir soruyu tek düğmeyle önerebilirsiniz.

### Bu dönemin programı

* **Çakışmasız program önerisi.** Açık şubeler, önşartlar, kontenjan,
  dönem kredi sınırı ve kritik yol birlikte değerlendirilerek haftalık
  program önerileri oluşturulur. Öneriler yan yana karşılaştırılabilir;
  her birinde küçük bir hafta görünümü ve görüntülenen programa göre satır
  satır fark (eklenen, çıkan ve saati değişen dersler) yer alır.
* **Program tercihleri.** En erken ders saati, boş gün, yerleşke değişimi,
  çevrimiçi şube ve öğretim üyesi tercihleri önerilerin sıralamasını
  etkiler; programları elemez. Tercihlerin etkisi kaydedilmeden önizlenebilir.
* **Saate kilitleme ve meşgul saatler.** Bir ders belirli bir şubeye ya da
  saat aralığına kilitlenebilir; iş, staj gibi nedenlerle kapalı tutulan
  saatlere ders yerleştirilmez.
* **Şube bilgisi programın üstünde.** Derslik ve bina, dolu ya da son birkaç
  yeri kalan şubeler, çevrimiçi dersler ve arka arkaya iki dersin farklı
  yerleşkede olması programda işaretlenir. Dolu şubeden boş şubeye tek
  dokunuşla geçilebilir.
* **Dönem zorluğu ve "Dönemi hafiflet".** Geçmiş not dağılımları, ders
  sayısı, kredi ve AKTS'den 10 üzerinden tahmini bir dönem zorluğu
  hesaplanır. Dönem ağır olduğunda, çıkarıldığında dönemi en çok
  hafifleten ve mezuniyeti geciktirmeyen dersler önerilir.
* **Dilekçesiz denk dersler.** Plandaki bir dersin resmî denkliği olan ve
  şubesi öğrencinin kendi programına (anadal, ÇAP veya yandal kodu) açık
  olan dersler aday olarak sunulur ve plandaki dersin yerine sayılır.
  Kodu değişmiş dersler (örneğin eski BLG kodlarının yeni BBF karşılıkları)
  takma adlarıyla birlikte tanınır.
* **Denklik önerileri, ders + laboratuvar ikilileri dahil.** Plandaki
  tamamlanmamış bir dersle aynı ad ve kredide geçilmiş dersler denklik
  olarak önerilir. Birlikte bir plan dersini tutan iki geçilmiş ders de
  önerilebilir (ör. Physics I + Physics I Laboratory = 5 kredilik Physics
  I): aynı ad, biri laboratuvar, toplam kredi ve AKTS eşit. Hiçbiri
  onaylanmadan uygulanmaz.
* **Ek sınav şubeleri.** Öğretim yöntemi "Ek Sınav" olan şubeler, ilgili
  mevzuata uygun biçimde ders saati olmayan sınav hakları olarak ayrıca
  gösterilir.
* **Final sınav takvimi.** Haftalık programın altında, seçili şubelerin
  final sınavları İTÜ'nün OBS'de yayımladığı takvimden gün, saat ve
  derslikle tarih sırasıyla listelenir. Sınav CRN'e bağlıdır; şube
  değişince liste de değişir. Yeri henüz ilan edilmemiş sınav öyle
  gösterilir; **Takvime aktar** sınavları gerçek tarihleriyle ekler.
  Telefonda liste kapalı başlar.
* **Güncel kontenjan.** Web sürümündeki **Güncel kontenjanı al** düğmesi,
  İTÜ Helper'ın OBS'den 5 dakikada bir tazelediği kontenjan dosyasını
  indirir ve şubelerin kontenjan ile kayıtlı sayısını günceller. Kayıt ve
  ekle-bırak günlerinde düğme öne çıkarılır. Yalnızca bu herkese açık dosya
  indirilir; sizinle ilgili hiçbir bilgi gönderilmez. Programınızda yer
  açılan ya da dolan şubeler adıyla bildirilir; dosya başka bir döneme
  aitse hiçbir şey değiştirilmez.
* **Boş derslik bulucu.** Bir bina, gün ve saat seçiniz (açılışta "şimdi"
  seçilidir); o saatte programlı dersi olmayan derslikler, ne kadar süre
  boş kalacakları ve sonraki ders listelenir. Katalog yalnızca ders
  programını bilir; sınav, etkinlik ve kilitli kapılar bilinmez. Az
  kullanılan derslikler (çoğunlukla laboratuvarlar) "kilitli olabilir"
  notuyla gösterilir.
* **OBS'den ders içeriği.** Ders penceresinde kapalı bir **Ders içeriği**
  bölümü bulunur: OBS ders katalog formundaki tanım, 14 haftalık konu,
  kitaplar ve ödevler (İngilizce arayüzde formun İngilizce alanları).
  Haftalık çalışma alanı, kendi konusunu yazmadığınız haftalarda OBS
  konusunu gösterir.
* **Kayıt ve paylaşım.** Program Plan A, B, C olarak kaydedilebilir.
  **Kayıt günü** listesi Kepler'e girilecek CRN'leri toplar ve çevrimdışı da
  açılır. Program takvim dosyası (`.ics`; yaklaşan akademik takvim günleri
  de içindedir: derslerin başı ve sonu, tatiller, finaller, kayıt,
  ekle-bırak ve dersten çekilme; kayıt tarihlerinden bir gün önce
  hatırlatma), görüntü (PNG; tema ve telefon
  biçimi seçilebilir), danışman özeti ya da paylaşılabilir bağlantı olarak
  dışa aktarılabilir. Kayıtlı olunan dersler tek pencereden
  (**Bu dönem aldığınız dersler**) kod, ad ya da CRN ile, ya da OBS'den
  kopyalanan liste yapıştırılarak girilir.
* **Arkadaşla karşılaştır.** **Bağlantı** penceresine arkadaşınızın
  paylaştığı bağlantı (ya da CRN'leri) yapıştırıldığında aynı şubede
  olduğunuz dersler, farklı şubede aldığınız ortak dersler (tek dokunuşla
  onun şubesine geçme seçeneğiyle) ve ikinizin de dersi olmayan gündüz
  saatleri gösterilir. Hiçbir şey kaydedilmez, programınız değişmez.
* **Telefonda sıradaki ders.** Telefonda programın üstünde günün sıradaki
  dersi ve dersliği gösterilir.
* **İTÜ akademik takvimi.** 2026-2027 için takvim dosyası dönem sonunda
  biter ve tatilleri atlar; sıradaki ders satırı ders olmayan günleri
  (tatil, finaller) söyler; **Kayıt günü** yaklaşan bahar kayıt günlerini
  listeler. Takvimi girilmemiş dönemde tarihler eskisi gibi tahminidir.
* **Yeni dönem kartı.** Yeni dönem başlayınca geçen dönem kaydedilen
  programdaki sonucu girilmemiş dersler listelenir; notları yerinde
  girilebilir ve bulunulan dönemin ilerletilmesi (örneğin 5'ten 6'ya)
  önerilir. Onay verilmeden hiçbir şey değişmez. Kaydedilen programlar
  dönemiyle saklanır; geçen dönemin CRN'leri bu dönemin programı olarak
  açılmaz. Dönem sonunda kart üç adımlı bir yola dönüşür: geçen dönemin
  notları (PDF ya da yapıştırılan transkript), yeni yarıyıl, ardından yeni
  dönemin programı. Finaller sürerken notların ne zaman bekleneceğini
  söyler.
* **Devam takibi.** Kaydedilen programın (yoksa haftalık programın) her
  dersi akademik takvimden, tatiller düşülerek tarih tarih listelenir. Her
  oturumu geldim, gelmedim ya da yapılmadı olarak işaretleyin (ya da "bugün"
  şeridini kullanın); her ders için devam oranı ve İTÜ sınırına (derslerde
  %70, laboratuvar ve atölyede %80; ders başına değiştirilebilir) kadar kalan
  devamsızlık hakkı gösterilir. Kayıtlar tarayıcınızda kalır.
* **Kişisel takvim ve sınav/ödev yoğunluk analizi.** Vize, ödev, laboratuvar
  ve proje teslim tarihleri eklenebilir ya da CSV/yapıştırma ile toplu içe
  aktarılabilir. Aynı güne veya yoğun haftalara denk gelen değerlendirmeler
  uyarılır; ağırlıklar tek tıkla not senaryosuna aktarılabilir.
* **Çekilme (W) simülasyonu ve Ayazağa bina geçişleri.** Bir dersten
  çekilmenin dönem yüküne, önşart zincirine ve mezuniyet yoluna etkisi
  denenebilir; arka arkaya derslerde Ayazağa binaları arasındaki tahmini
  yürüme süreleri kontrol edilir.
* **Plan etiketleri, istek listesi ve grup boş saatleri.** Kaydedilen
  programlara etiket ve not düşülebilir, seçmeliler yıldızlı istek
  listesinde toplanabilir, ders başına Ninova bağlantısı ve not saklanabilir
  ve birden fazla arkadaşın ortak boş saatleri bulunabilir.
* **İki dilli komut paleti (`Ctrl+K`), duvar kâğıdı ve hızlı CRN önizlemesi.**
  Türkçe veya İngilizce sorgularla tüm ders ve araçlara klavyeden ulaşılır;
  program `9:19.5` telefon duvar kâğıdı ya da A4 dönem özeti olarak dışa
  aktarılabilir ve web sürümünün yükleme ekranında kayıtlı CRN'ler motor
  açılırken anında görüntülenip kopyalanabilir.
* **%30 / %100 İngilizce kredi denetimi, Bitirme (95 kredi) ve Staj kapıları.**
  Geçilen, bu dönem seçilen ve yol haritasında planlanan İngilizce (`E`/`EL`)
  ders kredileri MADDE 14/4 ve 31/1 sınırlarına göre izlenir; `4901`/`4902` Bitirme
  Tasarımı kredi koşulu ile zorunlu staj iş günü takibi sunulur ve yaz okulu
  ile staj çakışmaları yol haritasında uyarılır.
* **Kepler kayıt sabahı hızlı sıra, kontenjan doluş hızı ve `make watch` özeti.**
  CRN'ler kıtlık sırasına dizilir, Kepler kutuları için sekmeli kopyalanır,
  dolu/riskli şubeler için çakışmasız aynı ders ve aynı havuz yedekleriyle
  Plan B CRN zinciri tek tıkla uygulanır; şube dolma hızı rozetleri ve
  kopyalanabilir `settings.toml` / `make watch ARGS="--kayit"` kodu üretilir.
* **Kampüsler arası ulaşım matrisi ve kurum içi yatay geçiş simülatörü.**
  Ayazağa, Maçka, Taşkışla, Gümüşsuyu ve Tuzla arasında M2 Metro / Marmaray /
  Teleferik süre eşikleri denetlenir; yatay geçiş sekmesinde hedef GNO için
  gereken dönem sonu not ortalaması ve sayılan dersler program bazında
  simüle edilir.
* **Yatay geçiş şansı.** ÖSYS (YKS) puanınızı girin; araç her İTÜ programı için
  yönergedeki değerlendirme puanınızı (0.40 × puan / hedef programın sınav
  yılınızdaki tabanı + 0.60 × yüzlük AGNO) hesaplar ve geçmiş yılların
  tabanlarıyla karşılaştırır.
* **FYK dilekçe taslağı üretici ve sıfır-bilgi şifreli QR cihaz aktarımı.**
  Danışman özeti penceresinde ad ve öğrenci numarasını yalnızca bellekte tutarak
  mevzuat maddeli dilekçe taslakları (denklik, taban muafiyeti, kredi artırımı,
  çakışma) hazırlanır ve A4 yazdırılır; tarayıcı içi WebCrypto (`AES-GCM`) ile
  şifreli `#sync=` bağlantısı ve saf JS QR kodu üretilerek cihazlar arasında
  aktarım yapılır.
* **Kaydedilen dersler için hafta bazlı çalışma alanı.** Kaydedilen her dersin
  `Genel / İzlence`, `1.–14. Hafta`, `Vize hazırlık` ve `Final hazırlık`
  kartlarına tahta fotoğrafı, ekran görüntüsü (`Ctrl+V` / sürükle-bırak), PDF,
  kod dosyası ve çalışma notları eklenebilir; tamamlanma durumu izlenip görsel
  ve metin dosyaları uygulama içinde önizlenerek v2 birleşik çalışma ve
  materyal yedeğiyle saklanabilir.
* **Eşzamanlı ders (ders + laboratuvar) koruması, final çalışma planı ve grup şube önerisi.**
  Açıkça eşzamanlı (`Eşzamanlı`) tanımlı ders-laboratuvar çiftleri program ve
  yol haritasında birlikte değerlendirilir, biri eksik kaldığında tek tıkla
  ekleme uyarısı verilir; final yoğunluğu tercihe ve günlük `.ics` çalışma
  planına dönüşür; arkadaş ve grup karşılaştırmasında çakışmasız ortak şube
  önerilir.
* **GNO kurtarma planı, mezuniyet denetimi, önşart senaryo kipi ve aralıklı tekrar kartları.**
  Hedef ortalamaya ulaşmak için en yüksek GNO artışı sağlayan ders tekrarları
  sıralanır; mezuniyet koşulları (plan yuvaları, İngilizce oranı, GNO eşiği,
  şartlı dersler ve staj) tek listede denetlenir; önşart kademelerinde
  geçti/kaldı senaryosu denenebilir; ders içi SM-2 çalışma kartları, Pomodoro
  süre sayacı ve kişisel veri içermeyen ders çalışma paketleri kullanılabilir.

### İlerleme ve mezuniyet planı

![Yol haritası görünümü (gece teması): tahmini bitiş, bitişi değiştirecek ders ve dönem planı](docs/ekran/yol-haritasi-gece.png)

* **İlerleme paneli.** Anadal ve ikinci program ayrı ayrı izlenir; dönem
  şeridi ve kalan yuvalar gösterilir. Bu dönemin dersleri tamamlandığında
  ulaşılacak durum ayrıca belirtilir.
* **Mezuniyet yol haritası.** Kalan dersler; önşart sırası, dönem kredi
  sınırı, dersin açıldığı yarıyıl, haftalık saat uygunluğu ve ÇAP yarıyıl
  kredi tabanı dikkate alınarak dönemlere yerleştirilir. Her programın
  tahmini bitiş yarıyılı, plandaki bitişle ve azami öğrenim süresiyle
  karşılaştırılır. En uzun önşart zinciri ayrıca gösterilir. Saat
  çakışması her dönemde denetlenir: aynı mevsimdeki dönemlerde bu dönemin
  şubeleri, öbür mevsimde geçen yılın arşivlenmiş şubeleri esas alınır
  (örneğin Bahar programı ilan edilmeden önce 2025-2026 Bahar şubeleri).
  Aynı şubeler, planlarda yarıyılı yazmayan dersin hangi yarıyılda
  açıldığını da gösterir.
* **Yol haritası önceliği.** İkinci program bulunan öğrenciler için iki
  ayar sunulur: *"Programları birlikte en kısa sürede bitir"* ve *"Anadala
  öncelik ver"*. Harita birkaç yerleştirme sırasıyla kurulur ve seçilen
  ölçüte göre en iyi yerleşim gösterilir; öbür ayarın sonucu da karşılaştırma
  için belirtilir. Ayar bu dönemin önerisini de etkiler.
* **Senaryolar ve planlama yükü.** Dönem başına en çok kredi (serbest
  değer), boş bırakılacak dönemler (Erasmus, staj) ve dönem başına zor ders
  sınırı değiştirilerek bitişin nasıl etkileneceği kaydedilmeden
  hesaplanabilir. Gerçekçi bulunan kredi değeri **planlama yükü** olarak
  kaydedilebilir; harita, kalma riski ve ÇAP seçenekleri aynı yükü kullanır.
  Mevcut sınırın üzerindeki bir kredi değeri için yönetmeliğin aradığı GNO
  belirtilir. Boş dönemler de kaydedilebilir; harita, "bu dönem alınırsa"
  hesabı ve ÇAP seçenekleri o dönemlere İTÜ dersi koymaz.
* **Değişim (Erasmus) dönemi.** Boş kaydedilen bir dönem için öğrenim
  anlaşmasının dersleri girilebilir: karşı üniversitedeki ders, AKTS'si ve
  İTÜ planında yerine sayılacağı ders ya da seçmeli havuz. Harita eşlenen
  dersi o dönemde tanınmış sayar, önceki dönemlere koymaz ve arkasından
  gelen dersleri sonrasında açar. Panel dönemin AKTS toplamını 30 AKTS'lik
  tam dönemle karşılaştırır, karşılığı geçilmiş ya da planda olmayan satırı
  belirtir. Tanıma kararı yine bölüm komisyonunundur.
* **Kaydedilen program denetimi.** Veri tazelenince (kayıt haftasında her
  gün ya da yeni dönemin şubeleri gelince) kaydedilen program yeni veriyle
  karşılaştırılır: kaldırılan şube, değişen saat, dolan kontenjan, yeni
  çakışma ve başka derse geçen CRN sayfanın üstünde listelenir; aynı dersin
  programa hâlâ sığan şubeleri tek dokunuşla CRN'i değiştirir.
* **Notlar gelince.** Notlar girilince (elle, yapıştırarak ya da PDF
  transkriptle) ne değiştiği tek notta görünür: yeni geçilen ve kalınan
  dersler, değişen notlar, tahmini GNO, tamamlanan kredi, dönem kredi sınırı
  ve her program için tahmini bitiş dönemi. Kalınan dersler önerilere geri
  döner, yol haritası yeniden kurulur.
* **İngilizce arayüz.** Üst çubuktaki EN / TR düğmesi bütün arayüzü
  İngilizceye çevirir: her görünüm (program, dersler, yol haritası, ilerleme,
  kredi, kademeler, başvuru, kılavuz), pencereler, danışman özeti ve indirilen
  takvim dosyası ile program resmi. Ders, öğretim üyesi ve bina adları olduğu
  gibi kalır. Seçim tarayıcıda saklanır.
* **Yol haritasında AKTS.** Her dersin kredisinin yanında AKTS'si, her
  dönemin başında AKTS toplamı yazılır. AKTS'si bilinmeyen ders tahmin
  edilmez; toplam o durumda "en az" diye yazılır.
* **İleriki dönem için olası haftalık program.** Yol haritasındaki ileriki
  bir dönemin "olası haftalık program" düğmesi, o dönemin derslerini bir
  hafta ızgarasına yerleştirir: dönem bu dönemle aynı mevsimdeyse bu dönemin
  şubeleri, değilse geçen yılın o mevsime ait arşiv şubeleri kullanılır.
  Meşgul saatlere uyulur; çakışmasız şubesi ya da bilinen saati olmayan
  dersler ayrıca listelenir. Bu bir tahmindir: şubeler ve CRN'ler değişir.
  Saati bilinmeyen dersin yerine, sığıyorsa saati bilinen resmî denki
  konur; ızgara ve not hangi dersin yerine geçtiğini gösterir.
* **Dersi döneme sabitleme.** Yol haritasındaki her ders, yanındaki
  menüden ileriki bir döneme taşınabilir. Sabit kaydedilir, planın geri
  kalanı ona göre yeniden kurulur; taşımanın bozduğu her şey (ders o
  mevsimde açılmıyor, önşart ya da kredi eşiği henüz sağlanmıyor, dönem
  kredi sınırını aşıyor, sabit dersler çakışıyor) dersin ve dönemin altında
  listelenir.
* **Karar desteği.** "Bu dönem alınırsa bitişi öne çekecek dersler" (gerekirse
  programdaki hangi dersle yer değiştireceğiyle), "yaz okulunda alınırsa"
  hesabı ve "bu dersten kalınırsa mezuniyet ne kadar gecikir" (kalma riski)
  analizleri sunulur.
* **Yaz okulu planlayıcı.** Adaylar yol haritasının sonraki dönemlerinden
  gelir ve İTÜ Yaz Öğretimi Yönetmeliği'ne (Resmî Gazete 14.06.2025) göre
  denetlenir: önşartı sağlanmış olmalı, bitirme ya da tasarım projesi
  olmamalı, bir yazda en çok 12 kredi, öğrenim boyunca başka
  üniversitelerden en çok 9 kredi alınabilir; kredi İTÜ'dekinden az
  olmamalı, öbür programın taban puanı sizinkinden düşük olmamalı ve CC
  karşılığının altındaki notlar kabul edilmez. Dersin geçmiş yazlarda açılıp
  açılmadığı gösterilir; başka üniversitede alınacak ders için kişisel
  bilgi doldurulmamış bir dilekçe taslağı hazırlanır.
* **GNO hedefi ve not senaryosu.** Eşiklerin (ÇAP'a devam, mezuniyet, bir
  üst kredi basamağı) korunması için bu dönem gereken en düşük ortalama ve
  dönem sonu notlarına göre tahmini GNO hesaplanır.

### Mevzuat ve başvuru

* **Mevzuat denetimleri.** Dönem kredi yükü (Lisans Yönetmeliği MADDE 17),
  akademik durum (MADDE 21 gözetim listesi: 1.–2. sınıfta 1.80, 3. sınıfta
  1.90, 4. sınıfta 2.00 altı GNO; listedeyken en çok 18 kredi), GNO
  eşikleri, bitirme çalışması kredi şartı ve ÇAP yarıyıl kredi tabanı
  denetlenir. Eşikler koda gömülü değildir; kaynaklarıyla birlikte
  `config/kurallar.toml` dosyasında tanımlıdır. İngilizce kredi oranı,
  bitirme tasarım projesi ve staj kuralları Aralık 2026'da yönetmeliğin
  güncel metniyle karşılaştırılmıştır (MADDE 14/4, 15/1-c, 15/5, 18/1 ve
  31/1); doğrulanamayan kural bunu belirtir ve ilgili maddeleri gösterir.
* **Başvuru uygunluğu.** Başvurulabilecek ÇAP ve yandal programları, her
  programda halihazırda sayılan dersler ve her ÇAP seçeneği için tahmini
  bitiş yarıyılı listelenir. **Bu dönem uyan** sütunu her programın bu
  dönem açılan, önşartı sağlanan ve şu anki programınızla çakışmayan bir
  şubesi bulunan ders sayısını gösterir; liste bu sütuna göre sıralanabilir.
* **Geçiş intibakı (yatay geçiş / DGS).** Yatay geçiş ya da DGS ile gelen
  öğrenciler önceki derslerini (kod, ad, kredi, not, yıl) yapıştırır. Her
  ders adı (Türkçe ya da İngilizce) ve koduyla anadal planındaki bir derse
  eşlenir; her eşleme elle değiştirilebilir. Denetimler İTÜ Muafiyet ve
  İntibak İşlemleri Yönergesi'ne göre yapılır: not dönüşüm tablosu, en az
  CC, İTÜ'dekinden az olmayan kredi, ATA/TUR istisnaları, önlisans
  derslerinin MAT/FİZ/KİM/İNG yerine sayılmaması, beş yıl sınırı ve muaf
  kredinin planın yarısını aşmaması. Sonuçta muaf kredi, yarıyıl başına
  karşılanan kredi ve tahmini başlangıç yarıyılı gösterilir. Girilenler
  tarayıcıda kalır.
* **Alınamayan dersler.** Bir dersin neden alınamadığı (önşart, kontenjan,
  programa kapalı şube, bu dönem açılmaması, kredi eşiği) dersin adıyla
  birlikte açıkça gösterilir.
* **Önşart haritası.** Anadalın ve ÇAP/yandalın dersleri kademe kademe;
  her dersten açtığı derslere hat çiziliyor, telefonda da. Bir derse
  basınca yalnız zinciri kalıyor. Kademelerin yanında en erken alınabileceği
  dönem yazıyor. *Dönemler* aynı dersleri dönem dönem diziyor: anadal
  planındaki yarıyıllara göre, seçmelilerle birlikte.
* **Danışman özeti.** Danışman görüşmesi için tek sayfalık, yazdırılabilir
  bir özet hazırlanır: bu dönemin programı ve CRN'leri, kredi ve GNO
  denetimleri, tahmini bitiş ve dilekçe gerektiren işlemler.

### Veri ve izleme

* **Geçmiş not dağılımları ve tahmini zorluk.** OBS'nin yayımladığı harf
  notu dağılımlarından dersin geçme oranı ve tahmini zorluğu hesaplanır.
  Bu bilgi yalnızca yol gösterici niteliktedir.
* **Kontenjan izleme.** Seçilen derslerde yer açıldığında bildirim
  gönderilir (`make watch`). macOS'ta izleme arka planda çalıştırılabilir.
* **Değişiklik raporu.** İki veri güncellemesi arasında eklenen dersler ve
  dolan kontenjanlar listelenir.
* **Dönem içinde taze veri.** Web sürümünün kataloğu İTÜ Helper'daki
  şubeler değiştikçe yeniden yayımlanır: kayıt döneminde her gün (kayıtlı
  sayıları dahil), öbür zamanlarda haftada bir. Yeni dönemin şubeleri
  (örneğin Ocak'ta bahar) kendiliğinden alınır.
* **Kontenjan arşivi.** Bahar kaydı ve ekle-bırak süresince (26 Ocak –
  12 Şubat 2027) kontenjanlar 30 dakikada bir ayrı `kontenjan-arsivi`
  dalına kaydedilir; sonraki dönemlerde bir şubenin ne kadar hızlı dolduğu
  gösterilebilir. Yalnızca CRN'ler ve sayılar saklanır.
* **Veri kaynağı alarmı.** Haftalık bir denetim bütün dış kaynakları (İTÜ
  Helper dosyaları, canlı kontenjan dosyası, OBS sayfaları, akademik
  takvim, arşiv) yoklar. Biri biçim değiştirir ya da yanıt vermezse bir
  GitHub kaydı (issue) açar, her şey düzelince kapatır.

### Arayüz

* Masaüstünde yan rayda, telefonda alt sekme çubuğunda gruplanmış
  görünümler: *Bu dönem* (haftalık program, alınabilecek ve alınamayan
  dersler, kaydedilen program, son değişiklikler, devam, haftalık çalışma,
  vize ve teslim takvimi), *Mezuniyet* (ilerleme, yol haritası, kredi ve
  not eşikleri, denklikler, başvuru, kademeler), *Araçlar*, *Ayar* ve
  *Yardım*. Devam, haftalık çalışma ve takvim, içlerinde kaydınız yoksa
  yalnızca işe yaradıkları haftalarda görünür.
* **Araçlar görünümü ve ilgili araçlar.** **Araçlar** görünümü bütün
  araçları, işe yaradıkları zamana göre gruplanmış olarak tek yerde
  listeler: kayıt haftası, dönem boyunca, mezuniyet ve başvurular, veri ve
  cihazlar. Her görünümün sonunda o görünüme ait araçlar gösterilir;
  örneğin Başvuru'nun sonunda yaz okulu, geçiş intibakı ve Erasmus.

  ![Araçlar görünümü: bütün araçlar, işe yaradıkları zamana göre gruplanmış](docs/ekran/araclar.png)

* **Yenilikler.** Geri dönen kullanıcılar, son ziyaretlerinden bu yana
  eklenen özellikleri tek satırlık bir şeritte görür; tam liste her araç
  için bir düğmeyle bir pencerede açılır.
* **Hata bildir / öneri gönder.** Alt bilgideki düğme, açık görünüm,
  tarayıcı ve son hatalar gibi teknik ayrıntılarla bir GitHub kaydı (ya da
  kopyalanacak metin) hazırlar. Notlar, dersler, CRN'ler ya da başka
  kişisel veri asla eklenmez.
* **Telefon.** Haftalık program ilk ekrandadır, aynı anda tek bir uyarı
  gösterilir ve final listesi kapalı başlar.
* **Hemen açılır.** Sayfa son kayıtlı durumunuzu hemen gösterir, hesaplayıcı
  arkada hazırlanır (küçük bir kart ilerlemeyi yazar). Bu sırada seçim ve
  değişiklik yapılabilir; hazır olunca işlenir. Hesaplar bir web worker'da
  çalıştığı için sayfa yanıt vermeye devam eder.
* Gündüz ve gece teması; sistem ayarı izlenir, **Tema** düğmesiyle
  değiştirilebilir. Renk kontrastı ölçülerek seçilmiştir.
* Klavye ile kullanım, ekran okuyucu etiketleri ve hareket azaltma
  tercihine uyum gözetilir.

## Temel ilke: belirsizliğin açıkça gösterilmesi

Araç, öğrencinin mezuniyet planı hakkında bilgi vermektedir; hatalı bir
olumlu sonuç gerçek bir zarara yol açabilir. Bu nedenle tüm bileşenlerde
aşağıdaki kural uygulanır: **bilinmeyen bir bilgi, biliniyormuş gibi
gösterilmez.**

| Durum | Uygulama |
|---|---|
| Mevzuattan doğrulanmamış eşik | ⚠ işaretiyle gösterilir, kesin bilgi olarak sunulmaz |
| Hesaplanamayan şart (örneğin başarı sıralaması) | "Buradan denetlenemez" olarak belirtilir; sağlanmış sayılmaz |
| Notu girilmemiş ders | En elverişsiz durum (DD) varsayılır |
| Ad benzerliğinden çıkarılan denklik | Yalnızca önerilir; kullanıcı onaylamadan uygulanmaz |
| Bir dersi eleyen kural | Gerekçesiyle birlikte gösterilir |
| Katalogda bulunmayan bir dersi isteyen önşart | Ayrı bir kategori olarak raporlanır |
| Gelecek dönemlere ilişkin varsayımlar | Yol haritasının üstünde açıkça listelenir |

Hesaplanan GNO bir **tahmindir**; resmî ortalama OBS'de yer alan değerdir.

## Kullanım seçenekleri

| | Çalıştığı ortam | Verinin saklandığı yer | Gereksinim |
|---|---|---|---|
| **Web sürümü** | Tarayıcı (Pyodide) | Kullanıcının tarayıcısı (IndexedDB) | Yok |
| **Yerel sürüm** | Kullanıcının bilgisayarı | `data/user.sqlite3` | Python 3.11 veya üzeri |

Web sürümü, yerel sürümle **aynı Python motorunu** WebAssembly üzerinde
çalıştırır; iki sürümün hesapları bu nedenle birbirinden ayrışmaz. Aradaki
tek fark veri güncellemesidir: OBS'den veri çekme yalnızca yerel sürümde
yapılır, web sürümü siteyle birlikte yayımlanan kataloğu kullanır.

<img src="docs/ekran/telefon.png" alt="Telefonda haftalık program: sıradaki ders ve alt sekme çubuğu" width="260" align="right">

**Ana ekrana ekleme.** Web sürümü telefona uygulama gibi eklenebilir:

* iPhone'da Safari'de **Paylaş → Ana Ekrana Ekle**;
* Android'de Chrome'da **⋮ → Ana ekrana ekle** (veya **Uygulamayı yükle**).

Eklenen kısayol kendi simgesiyle ve adres çubuğu olmadan açılır. Bir kez
açıldıktan sonra bağlantı olmadan da çalışır.

<br clear="right">

## Kurulum (yerel sürüm)

Python 3.11 veya üzeri bir sürüm gereklidir.

```bash
git clone https://github.com/Alptugan77/ITU_Ders_Planlama_Araci.git
cd ITU_Ders_Planlama_Araci
make setup            # sanal ortam, bağımlılıklar ve örnek yapılandırma dosyaları
```

Ardından program bilgileri tanımlanır ve veriler çekilir:

```bash
make programs                  # ÇAP/yandal planlarını ve kimlik numaralarını listeler
$EDITOR config/settings.toml   # anadal ve ikinci program bilgileri
make refresh                   # katalog, öğretim planları ve şubeler (OBS)
make app                       # arayüzü tarayıcıda açar
```

Transkript, arayüzdeki **Plandan işaretle** penceresinden dönem dönem
girilebilir ya da OBS'den kopyalanan metin yapıştırılarak yüklenebilir.

## Komutlar

| Komut | Açıklama |
|---|---|
| `make app` | Düzenlenebilir arayüzü yerel sunucuyla açar |
| `make ui` | Sunucu gerektirmeyen tek dosyalık statik rapor üretir |
| `make refresh` | Katalog, planlar ve şubeleri OBS'den günceller |
| `make offline` | Ağa çıkmadan, diskteki İTÜ Helper verisiyle veritabanını yeniden kurar |
| `make all-plans` | Bütün programların ÇAP/yandal planlarını ve resmî denklikleri çeker (uzun sürer; dönemde bir kez yeterlidir) |
| `make notdagilimi` | Geçmiş dönemlerin harf notu dağılımlarını çeker |
| `make finaller` | Final sınav takvimini çeker (`make refresh` de çeker) |
| `make havuz-dersleri` | Katalogda olmayan seçmeli havuz derslerinin adını, kredisini ve AKTS'sini OBS'den tamamlar |
| `make programs` | ÇAP/yandal planlarını ve kimlik numaralarını listeler (`T=yandal`) |
| `make basvuru` | Başvurulabilecek ÇAP/yandal programlarını listeler |
| `make suggest` | Aday denklikleri listeler (alınan ders = plandaki ders) |
| `make student` / `make transcript FILE=x` | Öğrenci kaydını ve transkript şablonunu kurar / geçilen dersleri yükler |
| `make recommend` | Komut satırında program önerisi üretir |
| `make progress` | İlerleme panelini komut satırında gösterir |
| `make changes` | Son iki güncelleme arasındaki değişiklikleri raporlar |
| `make watch` | Kontenjan izlemeyi başlatır |
| `make watch-kur` / `watch-durum` / `watch-kaldir` | İzlemeyi arka planda kurar, durumunu gösterir, kaldırır (macOS) |
| `make status` | Veritabanı özetini gösterir |
| `make site` | Statik web sürümünü üretir |
| `make vitrin` | Uydurma bir örnek öğrenciyle arayüzü açar (`ARGS="--ekran DIZIN"`: ekran görüntüleri) |
| `make gizlilik` | Depoya ya da siteye kişisel veri sızıp sızmadığını denetler |
| `make tasarim` | CSS envanterini çıkarır (`ARGS=--denetle`: ölçek dışı değer var mı) |
| `make lint` | Kod kalitesi denetimini çalıştırır (`ruff check src tools tests`) |
| `make js` | Arayüzün JavaScript'ini ESLint ve TypeScript denetleyicisiyle denetler |
| `make test` | Test takımını ve gizlilik denetimini çalıştırır |

Tüm komutların listesi için `make help` kullanılabilir. Daha seyrek işler
`python -m itucap.pipeline` ile çalıştırılır: `ders-icerik` (OBS ders katalog
formlarından ders içeriği), `kaynak-denetle` (veri kaynağı denetimi),
`donem-izle` (yeni dönem ve dönem içi güncelleme kararı), `takvim-denetle`
(akademik takvim dönemi kapsıyor mu) ve `kontenjan-arsivle` (kontenjan
arşivine anlık görüntü).

## Yapılandırma

`config/` dizinindeki dosyalar elle düzenlenebilir; arayüzden yapılan
değişiklikler dosyadaki açıklama satırlarını korur.

| Dosya | İçerik | Depoda |
|---|---|---|
| `settings.toml` | Program seçimi, bulunulan yarıyıl, kredi sınırı, tercihler | Hayır (kişisel; `settings.example.toml` örnektir) |
| `denklikler.toml` | Kullanıcının denklik ve muafiyet beyanları | Hayır (kişisel; örnek dosyası vardır) |
| `kurallar.toml` | Mevzuat eşikleri (GNO, kredi yükü, bitirme çalışması, ÇAP tabanı) | Evet |
| `katalog-duzeltmeleri.toml` | OBS kataloğundaki bilinen hataların düzeltmeleri | Evet |

`settings.toml` dosyasındaki başlıca ayarlar:

| Ayar | Açıklama |
|---|---|
| `anadal_program` | Anadal program kodu (örneğin `BLGE`) |
| `second_kind` | İkinci program türü: `cap`, `yandal`, `ikisi` veya `yok` |
| `cap_program`, `yandal_program` | İkinci program kodları |
| `donem` | Bulunulan yarıyıl (0: otomatik) |
| `cap_baslangic_yariyili` | ÇAP'a başlanan yarıyıl; yarıyıl kredi tabanı buna göre belirlenir |
| `max_load` | Dönem kredi sınırı |
| `yol_yuk` | Yol haritasının planlama yükü (0: yönetmelik sınırı) |
| `mesgul` | Ders konulmayacak saatler (örneğin `"PZT 12:30-14:30 iş"`) |
| `kilitli` | Belirli şubeye ya da saate kilitlenen dersler |
| `yol_onceligi` | Yol haritası önceliği: `birlikte` veya `anadal` |
| `yol_sabit` | Yol haritasında döneme sabitlenen dersler, `"DERS@DÖNEM"` biçiminde (ör. `"GEO 401E@202720"`) |

Mevzuatta bir değişiklik olduğunda yalnızca `kurallar.toml` güncellenir;
kodun değiştirilmesi gerekmez. Her eşik, dayandığı madde ve doğrulanma
durumuyla birlikte tanımlanır.

## Veri kaynakları ve güncelleme

| Kaynak | Kullanım |
|---|---|
| [İTÜ Helper veri seti](https://github.com/itu-helper/data) | Ders kataloğu ve önşart metinleri; şubeler (saat, derslik, kontenjan); program ve bina kodları |
| OBS öğretim planları | Lisans, ÇAP ve yandal öğretim planları |
| OBS resmî ders denklikleri | Dersler arası resmî denklikler |
| OBS not dağılımları | Geçme oranı ve tahmini zorluk |
| OBS final sınav takvimi | Şubelerin sınav günü, saati ve dersliği; finaller öncesinde ve sırasında günde iki kez tazelenir |
| İTÜ Mobil menü servisi, Öğrenci İşleri sitesi | Bugün ekranındaki yemekhane menüsü ve duyurular (her gün) |
| [İTÜ ders programı arşivi](https://github.com/keepdying/itu-web-archive) (MIT) | Öbür mevsimin geçen yılki şubeleri (yol haritasında saat çakışması) |
| İTÜ Helper kontenjan dosyası (OBS'den 5 dakikada bir tazelenir) | Web sürümünde güncel kontenjan ve kontenjan arşivi |
| OBS ders katalog formları | Ders tanımı, haftalık konular, kitaplar ve ödevler |
| İTÜ akademik takvimi | Dönem tarihleri, tatiller, finaller ve kayıt günleri |
| İTÜ kurum içi yatay geçiş sonuçları ve YÖK Atlas taban puanları | Yatay geçiş şansı için geçmiş taban puanlar (toplu, kişisel veri içermez) |

Veriler herkese açık kaynaklardan, istekler arasında bekleme süresi
bırakılarak çekilir. Kayıt döneminde `make refresh` komutunun gün içinde
birkaç kez çalıştırılması, değişiklik raporunu (`make changes`) anlamlı
kılar.

Tazelemenin bir adımı başarısız olursa öbür adımlar yine çalışır ve o
kaynağın eski verisi korunur. `make refresh` sonunda adım adım bir rapor
yazar; uygulamanın başlığında da alınamayan kaynak ve verisinin tarihi
gösterilir.

## Gizlilik ve güvenlik

* **Web sürümünde kişisel veriler tarayıcının dışına çıkmaz.** Tüm
  hesaplamalar cihazınızda (Pyodide üzerinde) yapılır; transkript, not ve
  tercihleriniz tarayıcıda saklanır ve hiçbir sunucuya gönderilmez. Pyodide
  ve yazı tipleri CDN yerine siteyle birlikte sunulur. Yalnız yayımlanan
  GitHub Pages sürümünde toplu ziyaretçi sayısını ölçmek için çerezsiz
  **Cloudflare Web Analytics** betiği yer alır (kayıtlı notlar ya da
  katalogla hiçbir veri paylaşmaz; yerel `make app` ve `make ui`
  çıktılarında bu betik bulunmaz).
* **Verinin yedeklenmesi.** Web sürümünde veriler yalnızca kullanılan
  tarayıcıda bulunur. Tarayıcı verileri silindiğinde ya da cihaz
  değiştirildiğinde kaybolur. Ayar bölümündeki **Yedek indir** düğmesiyle
  alınan dosya, yeni cihazda **Yedekten yükle** ile geri yüklenebilir.
* **Çevrimdışı kullanım.** Web sürümü bir kez açıldıktan sonra bağlantı
  olmadan da açılabilir; bu durumda verinin tarihi ekranda belirtilir.
* **Yerel sürüm.** Kişisel veriler yalnızca `data/user.sqlite3` dosyasında
  tutulur; tarayıcı tercihleri, devam takibi, kişisel takvim ve not
  senaryosu da aynı veritabanındaki `user_kv` tablosuna eşlenir, böylece
  yerel sunucu portu değişse bile veriler korunur. `data/` dizini sürüm
  denetimine dahil edilmez ve yerel sunucu yalnızca `127.0.0.1`
  adresinden erişilebilir.
* `make ui` ile üretilen `data/itucap.html` dosyası kişisel notları içerir;
  paylaşılmamalıdır.
* Araç OBS şifresi istemez, OBS'de oturum açmaz ve ders kaydı yapmaz.

## Mimari

```
src/itucap/
  sources/       OBS ve İTÜ Helper veri toplayıcıları
  http.py        bekleme süreli HTTP istemcisi ve ham yanıt arşivi
  pipeline.py    komut satırı ve veri güncelleme adımları
  config.py      ayar dosyaları ve yollar
  db.py          veritabanı bağlantısı (schema.sql, schema_user.sql)
  student.py     öğrenci kaydı ve transkript
  declared.py    kullanıcının denklik ve muafiyet beyanları
  normalize.py   ders kodu, havuz etiketi ve saat normalleştirme
  prereq.py      önşart ayrıştırıcı ve not ölçeği
  rules.py       plan yuvası doldurma, denklik kapanışı, plan ilerlemesi
  sequence.py    önşart kademeleri (kritik yol)
  recommend.py   aday puanlama ve çakışmasız program arama
  policy.py      mevzuat: kredi yükü, GNO eşikleri, kredi şartları
  yolharitasi.py çok dönemli mezuniyet planı
  notlar.py      not dağılımları ve tahmini zorluk
  finaller.py    final sınav takvimi (ayrıştırma ve okuma)
  canli_kontenjan.py  İTÜ Helper'dan güncel kontenjan
  bos_derslik.py      boş derslik bulucu
  ders_katalog.py     OBS ders katalog formlarından ders içeriği
  yaz_okulu.py        yaz okulu denetimleri ve dilekçe taslağı
  intibak.py          yatay geçiş / DGS ders intibakı
  yatay_tahmin.py     kurum içi yatay geçiş puanı ve geçmiş taban puanlar
  not_sonrasi.py      notlar girilince değişenler
  kayit_denetimi.py   veri tazelenince kaydedilen programın denetimi
  pdf_transkript.py   PDF transkript okuyucu
  ceviri.py           İngilizce arayüz metinleri
  donem_izleyici.py   yeni dönem ve dönem içi güncelleme kararı
  kaynak_denetimi.py  veri kaynağı yoklamaları
  kontenjan_arsivi.py kontenjan arşivi
  takvim_kapsami.py   akademik takvimin kapsadığı dönemler
  progress.py    ilerleme paneli
  basvuru.py     başvuru uygunluğu taraması
  discover.py    aday denklik keşfi
  changes.py     anlık görüntü ve değişiklik raporu
  watch.py       kontenjan izleme (nobet_servisi.py: macOS arka plan servisi)
  quality.py     veri kalite denetimleri (her güncellemenin sonunda)
  verify.py      OBS görüntüsüyle veritabanını karşılaştıran rapor
  plans.py       plan çözümleme (web sürümü için veri toplama bağımlılığı yoktur)
  istek.py       istek süresince önbellek
  server.py      uygulama durumu ve uç yönlendirmesi
  ui.py          HTML arayüz üreticisi (sayfa verisi + şablon)
  arayuz/        arayüzün CSS'i (stil.css) ve JavaScript'i (js/NN-konu.js, tek betik)
  tasarim.py     tasarım sistemi (renk, yazı, aralık ölçekleri)
  fonts/         siteye gömülen yazı tipleri
  simge/         uygulama simgesi (ana ekran, sekme; tools/simge_uret.py üretir)
tools/
  site_kur.py            statik site üreticisi
  gizlilik_denetimi.py   kişisel veri sızıntısı denetimi
  tasarim_envanteri.py   CSS envanteri ve ölçek denetimi
  kontrast_olcumu.py     renk kontrastı ölçümü
  vitrin.py              örnek öğrenciyle arayüz ve ekran görüntüsü
  simge_uret.py          uygulama simgesinin PNG/SVG dosyaları
  ton_merdiveni.py       ders tonu renk merdiveninin ölçümü
  hayalet_onsart.py      katalogda bulunmayan dersi isteyen önşartlar
  kod_gocu_taramasi.py   kodu değişmiş derslerin taranması
  js_denetimi.py         arayüz JavaScript'inin ESLint ve TypeScript denetimi
  ceviri_olcumu.py       İngilizce arayüz kapsamı
  kaynak_alarmi.py       veri kaynağı alarm kaydını açar ve kapatır
web/
  app.js, sw.js          tarayıcı çalıştırıcısı (Pyodide, IndexedDB, çevrimdışı önbellek)
```

Uygulama durumu (`server.State`) iki taşıyıcı tarafından ortak
kullanılır: yerel HTTP sunucusu ve tarayıcıdaki Pyodide. Uç yönlendirmesi
tek bir yerde (`State.dispatch`) tanımlıdır; böylece iki sürüm aynı
davranışı gösterir.

Veriler iki ayrı veritabanında tutulur: herkese açık katalog
(`reference.sqlite3`) ve kişisel veriler (`user.sqlite3`). Kullanıcının
denklik beyanları da kişisel veri kabul edilir ve yalnızca
`user.sqlite3` dosyasında saklanır.

Ölçüme dayalı tasarım ve kural kararlarının gerekçeleri `docs/` dizinindeki
faz belgelerinde (`docs/fazNNN-*.md`) yer almaktadır. Her belge, isteği,
ölçülen sorunu ve yapılan değişikliği anlatır; ilgili testler
`tests/test_fazNNN_*.py` dosyalarındadır.

## Test ve kalite güvencesi

```bash
make test
```

* Test takımı 2.490'ı aşkın test içerir: motor kuralları küçük, elle
  kurulmuş kataloglarla; uçtan uca davranış ise örnek öğrenciyle gerçek
  tarayıcıda (Playwright) sınanır. Playwright kurulu değilse tarayıcı
  testleri atlanır.
* Yeni kurallar, kod bilinçli olarak bozulduğunda testlerin başarısız
  olduğu doğrulanarak (mutasyon denetimi) eklenir.
* Gizlilik denetimi (`tools/gizlilik_denetimi.py`) üretilen sitenin
  içeriğini tarar; kişisel denklik beyanı, yerel dosya yolu ya da öğrenci
  verisi bulunursa yayımlama durdurulur.
* Tasarım denetimi, arayüzde tasarım ölçeği dışında bir değer
  kullanılmadığını doğrular.
* Kod kalitesi (`make lint`) tüm Python ve test dosyalarını `ruff` ile,
  `make js` arayüzün JavaScript'ini ESLint ve TypeScript denetleyicisiyle
  denetler; çeviri denetimi ise İngilizce arayüzde Türkçe metin kalmadığını
  doğrular.
* Her çekme isteğinde (pull request) test takımı Python 3.11, 3.12 ve
  3.13'te (testler paralel çalışır) ve gizlilik denetimiyle birlikte
  çalıştırılır.

## Web sürümünün yayımlanması

Web sürümü GitHub Pages üzerinden yayımlanır. GitHub Pages'in ücretsiz
planı yalnızca herkese açık depolarda çalışır.

```bash
make refresh
gh release create katalog-$(date +%Y%m%d) data/reference.sqlite3
```

Katalog (yaklaşık 15 MB) depoya eklenmez; yayımlama akışı
(`.github/workflows/pages.yml`) en son `katalog-*` sürümünden kataloğu
indirir, siteyi kurar ve yayımlamadan önce gizlilik denetimini çalıştırır.
Akış, `main` dalına kod gönderildiğinde, yeni bir sürüm yayımlandığında ya
da elle tetiklendiğinde çalışır. Yerel deneme için `make site` komutu
kullanılabilir.

**Yeni dönem izleyicisi.** Her gün çalışan bir akış
(`.github/workflows/donem-izle.yml`) İTÜ Helper'ın şube dosyasını yayındaki
katalogla karşılaştırır. Şubeler yeni bir döneme aitse (örneğin Ocak'ta
bahar şubeleri), bunları en son kataloğa bir sonraki dönem koduyla yükler;
OBS planları, denklikler ve not dağılımları olduğu gibi kalır. Kalite
denetiminde hata yoksa yeni bir `katalog-*` sürümü açar ve yayımlama akışını
başlatır. Elle çalıştırırken `kuru` seçeneği açık bırakılırsa yalnızca karar
gösterilir. Aynı denetim yerelde `python -m itucap.pipeline donem-izle`
komutuyla yapılabilir. Aynı akış dönem içinde de şubeler değişince kataloğu
yeniden yayımlar: kayıt döneminde her gün, öbür zamanlarda pazartesileri.

**Öbür akışlar.** `ders-icerik.yml` (elle) OBS'den ders içeriğini çeker ve
bir `katalog-*-icerik` sürümü yayımlar; `havuz-dersleri.yml` katalogda
eksik seçmeli havuz derslerini tamamlar; `kontenjan-arsivi.yml` kayıt
süresince kontenjanları arşivler; `kaynak-denetimi.yml` haftalık veri
kaynağı denetimini çalıştırır. Bir şey yayımlayan çalıştırma her zaman
elle, `kuru` (deneme) seçeneği kapatılarak başlatılır.

## Katkı

Hata bildirimleri ve değişiklik önerileri memnuniyetle karşılanır. En
kolay yol, uygulamanın altındaki **Hata bildir / öneri gönder** düğmesidir;
kişisel veri içermeyen bir GitHub kaydı hazırlar. Bu süreçte aşağıdaki hususlara dikkat edilmesi rica olunur:

1. **Kişisel veri paylaşılmamalıdır.** Hata bildirimlerinde transkript,
   not ya da `data/` dizinindeki dosyalar yerine hata mesajı ve hatayı
   yeniden oluşturma adımları yeterlidir.
2. **Mevzuat değişiklikleri kaynağıyla bildirilmelidir.** Hatalı bir eşik,
   ilgili madde numarasıyla birlikte bildirilmelidir; `kurallar.toml`
   dosyasında her eşik için `kaynak` ve `dogrulandi` alanları bulunur.
3. **Kural değişikliklerinden önce ilgili faz belgesi incelenmelidir.**
   Kuralların çoğu, gerçek veriyle yapılan ölçümler sonucunda
   düzeltilmiş varsayımlardır.

## Sorumluluk reddi ve lisans

Bu yazılım İstanbul Teknik Üniversitesi'nin resmî bir aracı değildir ve
üniversiteyle kurumsal bir bağı bulunmamaktadır. Veriler OBS ve İTÜ
Helper'dan alınmaktadır; hatalı ya da güncel olmayan bilgiler içerebilir.
Kayıt kararları danışman ve OBS ile doğrulanmalıdır.

Yazılım [MIT Lisansı](LICENSE) ile lisanslanmıştır.
