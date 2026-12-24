# Faz 270 — Telefon düzeni

Kullanıcı 24.12.2026: *"continue developing and improving, if you want you can
propose a redesign with a new theme"*. Tema önerisi hazırlanırken telefonda
düzenin kendisi de ölçüldü; öneri onaylandı (*"can you implement all"*). Bu faz
düzen, sonraki üçü temalar (271–273). Düzen bütün görünüşlerde aynı.

## Ölçüm (390×844, örnek öğrenci, bildirim şeridi kapalı)

| | Önce | Sonra |
|---|---|---|
| Üst çubuğun alt kenarı | 126px | 91px |
| Haftalık program: ilk ders | 576px | 328px |
| Kaydırmadan tamamı görünen ders bloğu | 9 dersten 2'si | 9'u da |
| Aday dersler: ilk ders | 717px | 286px |
| Ekrana tam sığan aday ders | 0 | 3 |

## Yapılan

* **Hafta bir bakışta** (`miniHaftaHTML`): gün şeridinin altında her ders kendi
  saatinde bir blok; şu an kırmızı bir nokta. Aynı `byDay`'den çiziliyor (ızgara
  ve liste gibi). Çakışan dersler yan yana. Ekran okuyucuya kapalı: aynı dersler
  altındaki listede tam metinle.
* **Üst çubuk iki satır:** ad ve düğmeler; program ve veri tarihi.
* **Aday derslerde "Filtreler":** rol, sıralama, hoca, havuz ve katalog düğmesi
  telefonda bu düğmenin arkasında; kapalıyken etkin süzgeç sayısını yazıyor
  ("Filtreler (2)"), liste sessizce kısalmıyor. Üç hızlı süzgeç hep görünür.
* **Süren ders** (Bugün): başlangıç–bitiş çubuğu ve kalan süre.
* **Kart çerçevesi yok** (telefonda), öneri sekmeleri tek satır, kip notu
  programın altında.

## Sınırlar

* Haftalık bloklar 27px/saat: 1 saatlik dersin bloğu 26px. Dokunma hedefi olarak
  küçük; aynı ders altındaki listede 44px'ten büyük bir düğme.
* Akşam dersi ya da akşam meşgul saati olan haftada blok alanı uzuyor; o zaman
  hafta tek ekrana sığmayabilir.

Test: `tests/test_faz270_telefon_duzeni.py`. Ekran:
`/mnt/project-files/redesign/f270-telefon-duzeni.png`.
