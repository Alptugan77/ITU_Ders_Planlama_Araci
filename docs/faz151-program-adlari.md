# Faz 151 — Adı olmayan dört ÇAP programına katalogdaki ad

**Tarih:** 03.12.2026
**İstek:** "continue developing the site please" — denetim listesinde W7
(bilinen veri boşlukları: "4 program (ECN, SEC, VBA, YZV) planı var ama adı yok").

## Sorun

OBS bu dört bölümü program listesinde yalnız İngilizce programla yazıyor
(ECNE, SECE, VBAE, YZVE); ÇAP planları ise dilsiz kodla (ECN, SEC, VBA,
YZV) geliyor. `program` tablosunda dilsiz kodun satırı olmadığından:

* ayarlardaki ÇAP listesi "ECN — (adı katalogda yok)" yazıyordu,
* ÇAP/yandal taraması tablosunda ad hücresi boştu.

## Değişiklik

* `plans.program_adlari(con, seviye=None)`: `program` tablosundaki adlar;
  planı olup satırı olmayan kod için **dil eşinin** (sonuna E eklenmiş ya
  da E'si düşmüş kod) adı. Ad uydurulmuyor: eşi de yoksa kod sözlükte yok
  ve arayüz yine "adı katalogda yok" diyor. Dil eşinin aynı bölüm olduğu
  Faz 92'de ölçülmüştü (katalogdaki 37 X/XE çiftinin 37'si).
* Ayarların program listesi (`setup.programs`), ikinci program listesi
  (`secondPrograms`) ve başvuru taraması (`basvuru.survey`) adı bu tek
  kaynaktan alıyor.

Gerçek katalogda sonuç:

| Kod | Ad |
|---|---|
| ECN | Ekonomi (İngilizce) Lisans |
| SEC | Siber Güvenlik Mühendisliği (İngilizce) Lisans |
| VBA | Veri Bilimi ve Analitiği (İngilizce) Lisans |
| YZV | Yapay Zeka ve Veri Mühendisliği (İngilizce) Lisans |

Planı olan ve adı bilinmeyen kod kalmadı (önce 4).

## Ne yapılmadı (W7'nin geri kalanı)

* Havuz seçeneklerinin ~1.550'sinin ders kaydı yok, 13 seçmeli havuz boş:
  ikisi de OBS'den yeniden tarama gerektiriyor ve OBS bu ortamdan
  erişilemiyor. Bir sonraki katalog tazelemesinde yeniden ölçülmeli.

## Doğrulama

* `tests/test_faz151_program_adlari.py` (4 test): dil eşinin adı, eşi
  olmayana ad yok, seviye süzgeci, tablo yokken boş sözlük, tarama
  satırında ad, sunucunun iki listesinin aynı kaynağı kullanması.
* İlgili testler (ÇAP/yandal, ilk giriş, Faz 20, Faz 92, başvuru): geçti.
