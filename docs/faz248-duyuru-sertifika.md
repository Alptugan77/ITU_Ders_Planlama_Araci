# Faz 248 — Duyurular: sunucunun eksik sertifika zinciri

Günlük akışın ilk canlı koşusunda (23.12.2026) menü (8 gün) ve finaller
(3147 şube) geldi, Öğrenci İşleri duyuruları gelmedi:

    ConnectError: certificate verify failed: unable to get local issuer certificate

www.sis.itu.edu.tr yalnız kendi sertifikasını gönderiyor, onu imzalayan ara
sertifikayı göndermiyor. Tarayıcılar eksiği sertifikadaki adresten kendileri
indiriyor; Python indirmiyor.

`src/itucap/sertifika.py` tarayıcının yaptığını yapıyor: adresi okuyor, ara
sertifikayı indiriyor, **certifi köklerine bağlandığını `openssl verify` ile
doğruluyor** ve ancak ondan sonra güven listesine ekliyor.

* Sertifika doğrulaması hiçbir yerde kapatılmıyor; alan adı ve süre denetimi
  sürüyor. Güvenilir köke bağlanmayan ya da adresten gelen sahte kök reddediliyor.
* Yalnız bu hatada devreye giriyor. İTÜ sunucuyu düzeltirse kod hiç çalışmaz.
* Tamamlanamazsa eski davranış: uyarı yazılıyor, önceki duyurular kalıyor.

Gerçek menüyle görülen iki şey daha düzeltildi:

* "Haftanın menüsü" penceresi sonundan açılıyordu (odak en alttaki
  bağlantıya gidiyordu); artık bugünden, baştan açılıyor.
* Kaynak aynı alerjeni her malzeme için ayrı yazıyor
  ("Gluten…, Gluten…"); artık bir kez.

Test: `tests/test_faz248_sertifika.py` (gerçek TLS sunucusu, gerçek
kök/ara/yaprak sertifikalar).
