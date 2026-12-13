# Faz 239 — telefonda "Daha" yaprağı gruplu

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 7).

## Sorun

Telefonda "Daha" yaprağı 12 kutucuğu düz bir ızgarada diziyordu:
görünümler (Değişen, Harita, Başvuru) ayarlarla (Ayar, Sade) karışıktı ve
masaüstü rayındaki gruplar telefonda yoktu.

## Değişiklik

* Yaprakta raydaki başlıklar: **Bu dönem**, **Mezuniyet** ve son grup. Her
  başlık kendi satırında, her grup yeni satırdan başlıyor (4 sütun).
* Art arda gelen tek-iki öğelik gruplar ("Araçlar", "Ayar", "Yardım")
  tek satırda **"Diğer"** başlığıyla birleşiyor; Faz 235 birleşik grubu
  ("Araçlar ve ayarlar") varsa o adla duruyor.
* Satır sırası Faz 153'teki ters `order` yöntemiyle; her satırın sonunda
  kırıcı. Masaüstünde başlıklar görünmüyor (rayın kendi başlıkları var).

Ekran: `/mnt/project-files/redesign/f239-daha-gruplari-once-sonra.png`.

Test: `tests/test_faz239_daha_gruplari.py`.
