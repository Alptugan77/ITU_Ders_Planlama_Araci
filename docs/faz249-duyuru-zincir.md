# Faz 249 — Duyurular: iki halkalı sertifika zinciri

Faz 248'den sonraki koşu (23.12.2026) eksik ara sertifikayı indirdi ama
`openssl verify` onu certifi köklerine bağlayamadı; duyurular yine gelmedi.
Koşu özeti hangi sertifikanın takıldığını yazmıyordu.

* Zincir artık halka halka izleniyor (en çok dört): indirilen sertifika köke
  bağlanmıyorsa onun içindeki adresle bir üst sertifika da indiriliyor.
  2026'da yeni kökler eski köke çapraz imzayla bağlanıyor, bu yüzden arada
  iki sertifika olması olağan.
* İndirilen dosya PKCS#7 de olabiliyor.
* Doğrulama aynı sıkılıkta: indirilenler `openssl verify`e yalnız
  `-untrusted` olarak veriliyor, güven listesine yalnız köke bağlandığı
  doğrulananlar giriyor.
* Tamamlanamazsa uyarı openssl'in hatasını ve sertifika adlarını yazıyor.

⚠️ İki halkalı zincir en olası neden, kesin değil: sunucuya bu ortamdan
ulaşılamıyor. Yanlışsa bir sonraki koşunun uyarısı nedeni gösterecek.

Test: `tests/test_faz248_sertifika.py`.
