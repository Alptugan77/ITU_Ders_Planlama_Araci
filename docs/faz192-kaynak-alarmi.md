# Faz 192 — veri kaynağı alarmı

Liste (09.12.2026), madde 4. Proje veriyi sekiz dış kaynaktan alıyor ve
hepsi habersiz değişebiliyor. Geçmişte kaynaklar sessizce bozuldu: OBS havuz
sayfaları ders kodunu bağlantıdan çıkardı (PR #67), yandal ucu yanlış
parametreyle "boş" döndü (22.08.2026). İkisi de ancak elle fark edildi.

## Ne yapıldı

* `src/itucap/kaynak_denetimi.py`: her kaynağa küçük bir canlı yoklama ve
  beklenen biçimle karşılaştırma.

  | Yoklama | Beklenen |
  |---|---|
  | itu-helper dosyaları | `lessons.psv` ≥1000 satır, %95'i 11 alan; `courses.psv` ≥2000 |
  | canlı kontenjan (Faz 186) | ≥1000 CRN, sayısal kontenjan, `Access-Control-Allow-Origin: *` |
  | OBS ders planı + havuz | BLG lisans planı: ≥30 satır, havuzlarda ≥10 kod |
  | OBS final takvimi | ≥300 branş, BLG listede |
  | OBS not dağılımı | MAT 103E geçen yıl: ≥1 dönem |
  | OBS denklikleri | ≥50 lisans programı |
  | akademik takvim | sayfa açılıyor, akademik yıl içeriyor |
  | geçmiş dönem arşivi | `dates.json`, `course_codes.json` okunuyor |

  OBS'ye toplam ~6 istek (istek aralığı `ObsClient`ta). Her istisna bir
  bulgu olarak raporlanıyor, yutulmuyor.
* `python -m itucap.pipeline kaynak-denetle [--md R.md] [--json R.json] [--sadece …]`;
  biri kırmızıysa çıkış kodu 1.
* `.github/workflows/kaynak-denetimi.yml`: pazartesi 07:41 ve elle.
  `tools/kaynak_alarmi.py` (yalnız REST): kırmızıysa `kaynak-alarmi` etiketli
  "Veri kaynağı alarmı" issue'su açar ya da açık olana yorum ekler; yeşile
  dönünce kapatır. Rapor akışın özetinde de.

09.12.2026'da kapsayıcıdan: itu-helper (3740 şube, %100 11 alan), canlı
kontenjan (CORS `*`) ve arşiv (21 tarih) yeşil. OBS ve takvim sitesi bu
kapsayıcıdan erişilemiyor; Actions'ta erişiliyor (`pages` akışı finalleri her
yayında OBS'den çekiyor).

## Test

`tests/test_faz192_kaynak_alarmi.py` (ağ yok: fixture ve sahte istemci).
