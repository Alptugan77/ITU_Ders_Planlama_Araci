# Faz 284 — Ders araması

Katalog araması ("Katalogda ara", Faz 283'teki pencere) SQL'in
`lower(ad) LIKE '%…%'` karşılaştırmasıydı. SQLite `lower` yalnız ASCII
harfleri indiriyor; adı Ç, İ, Ö, Ş, Ü ile başlayan ders hiç çıkmıyordu.
Gerçek katalogda (2333 açık ders) ölçüldü:

| yazılan | önce | şimdi |
|---|---|---|
| istatistik | 1 (Jeoistatistik) | 15 |
| çevre / cevre | 0 / 1 | 29 / 29 |
| şehir | 0 | 11 |
| ölçme | 0 | 13 |
| mat103 | 0 | MAT 103, MAT 103E |
| fizik 1 | 0 | FIZ 101E, FIZ 101 önde |
| istatstik (yazım hatası) | 0 | 14 |

`ders_arama.py`: iki taraf aynı biçime katlanıyor (aday aramasındaki
`hosgorKatla` ile aynı), her kelime aranıyor, rakam Roma rakamıyla eşleşiyor.
Sıra: kodu tutan, sonra aynı kelime, sonra kelimenin başı, sonra içinde geçen;
eşitlikte öğrencinin planındaki ders önde. Yazım hatasına yalnız hiçbir şey
tutmadığında bakılıyor.

**"Başarılan dersler" araması sitede çalışmıyordu.** Pencere motoru değil ağı
çağırıyordu (`fetch("/api/courses?q=")`); statik sitede bu adres yok, 404
dönüyordu ve kutu sessizce boş kalıyordu. Artık öbür uçlar gibi `api()` ile;
adres `dispatch`e taşındı, yalnız okuyan uçlar arasında.

Bölüm seçimi, geçiş tablosu, kademe ve çalışma aramaları da aynı katlamayı
kullanıyor: "insaat" yazınca İnşaat çıkıyor.

`tests/test_faz284_ders_arama.py` ayrıca motorun içeri aldığı her modülün
siteye kopyalandığını denetliyor (`site_kur.ENGINE`). Unutulan modül yerelde ve
testlerde görünmüyor, sitede açılışı durduruyor.
