# Faz 310: Kayıt günü listesi tek iş

Kaynak: 28.12.2026 kayıt günü provası, telefon (390 px), 11 dersli bahar programı.

| | Eskiden | Şimdi |
|---|---|---|
| Listenin boyu | 2.966 px | 1.653 px (dolu şube yoksa 1.390 px) |
| İlk girilecek CRN | 1.120 px aşağıda | dolu şube yoksa ilk ekranda |
| Aynı CRN'ler | üç kez (sıra, tek satır, ders satırı) | bir kez, girilecek sırayla |
| Yedek şubeler | satırda ve altta ayrı tabloda | dersin kendi satırında |

- Sıra: az yeri olan ve hızlı dolan şube önce (eskiden ayrı bir kutuda yazan sıra). Satırda CRN, ders, saat ve boş yer; sağda "Yedek (n)" ve "Kopyala".
- Yedekler: programa sığan şubeler, bir dersi çıkararak alınabilenler (hangisinin çıkacağı yazıyor) ve aynı havuzdan dersler. "Buna geç" CRN'yi kopyalıyor, programı değiştirip kaydediyor. Girilmiş dersi çıkaracak şube önerilmiyor. Dolu olanların yalnız sayısı var.
- Denetimden yalnız sorunlu satır üstte duruyor; bütünü ve kayıt tarihleri kapalı başlıkların altında.
- Kontenjan listenin içinden de yenileniyor; açık yedekler, kaydırma ve odak yerinde kalıyor.
- Tarayıcı panoya izin vermezse kopyalama eski yöntemle deneniyor; eskiden kopyalanmadığı hâlde "kopyalandı" diyordu.
- Kaydedilmiş alternatif programa geçiş de listeden çıkmadan ve kaydederek.

Test: `tests/test_faz310_kayit_listesi.py`.
