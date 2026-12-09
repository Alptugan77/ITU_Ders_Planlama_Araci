# Faz 184 — akademik takvim bilinen yılın ötesinde

`AKADEMIK_TAKVIM` ve `KAYIT_TAKVIMI` (`ui.py`) elle giriliyor; İTÜ takvimi
yılda bir ilan ediyor. Araçta 202710 ve 202720 var. 2027-28 eklenmezse Eylül
2027'den itibaren:

* devam takibi sayaca düşüyordu (bunu söyleyen tek yer burasıydı),
* haftalık çalışmanın 1.–14. haftaları tarihsiz kalıyordu,
* `.ics` "önümüzdeki pazartesiden 15 hafta" taslağına dönüyordu,
* kayıt günündeki "Yaklaşan tarihler" kutusu sessizce kayboluyordu.

## Ne değişti

* **Kullanıcıya:** `takvimEksikNotu()` aynı cümleyi ve aynı bağlantıyı dört
  yerde gösteriyor (haftalık çalışma, devam takibi, `.ics` penceresi; kayıt
  günü için "bir sonraki kayıt tarihleri araçta henüz yok"). İngilizcesi var.
* **Bakımcıya:** `pipeline takvim-denetle` (`takvim_kapsami.py`): katalogun
  dönemi ya da bir sonraki dönem takvimde yoksa uyarı; Actions'ta
  `::warning::`. `pages` akışında yayını durdurmayan bir adım. Bahar katalogu
  yayınlandığı gün (Ocak 2027) "2027-2028 Güz akademik takvimde yok" uyarısı
  başlar: İTÜ'nün ilanına kadar aylarca hatırlatır. Yaz okulu izlenmiyor.

## Yapılacak (her yıl)

takvim.sis.itu.edu.tr `AkademikTakvimTablo.php` tablosundan yeni yılın güz ve
bahar satırlarını `AKADEMIK_TAKVIM`'e, kayıt tarihlerini `KAYIT_TAKVIMI`'ne
ekleyin. Kapsayıcı sunucu bu siteye erişemiyor; kullanıcının tarayıcısıyla
okunmalı.

## Doğrulama

`tests/test_faz184_takvim_siniri.py`: takvim okuma, eksik dönem kuralı (yaz
hariç, bahardan sonra güz), CLI ve `::warning::`, `pages` adımı, gerçek
tarayıcıda 202810 döneminde üç yerde not.
