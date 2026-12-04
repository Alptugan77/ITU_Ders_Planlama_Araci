# Faz 169 — Değişim (Erasmus) dönemi öğrenim anlaşması

**Tarih:** 04.12.2026
**İstek:** "implement 1 to 8" — sıralı listenin 8. maddesi.

## Önce ne oluyordu

Faz 61 ve Faz 146 ile bir dönem boş bırakılıp kaydedilebiliyordu ama harita
o dönemi yalnız "İTÜ dersi yok" sayıyordu. Erasmus'ta alınacak derslerin
planda neyin yerine sayılacağı hiçbir yerde yoktu; tanınacak ders sonraki
dönemlere konuyor, bitiş olduğundan geç görünüyordu.

## Ne yapıldı

* Ayar `degisim_dersleri`: `"DÖNEM|AKTS|HEDEF|Karşı ders adı"` satırları
  (en çok 24). HEDEF bir plan dersi kodu ya da seçmeli havuz adı.
  `config.degisim_coz / degisim_metni / degisim_temizle`; ad tek satıra,
  ayraçsız ve kontrol karaktersiz indirgeniyor.
* `POST /api/degisim {dersler: [{donem, akts, hedef, ad}]}`: bir satır bile
  geçersizse hiçbiri yazılmıyor.
* `yolharitasi.degisim_siralari(term, girdiler, bos_kodlar)`: dönem kodu →
  harita sırası; kayıtlı boş dönemde olmayan girdi `t=None`.
* `YH.kur(..., degisim=...)`: girdiye karşılık gelen birim (ders ya da havuz
  yuvası) kuruluşun başında **ayrılıyor**: önceki dönemlere ve planlı yaz
  okullarına konmuyor; değişim döneminde yerleşip kazanılan krediye ve
  önşart görünümüne ekleniyor. Dönem kartı `exchange: true`, maddelerde
  `exchange: {name, ects}`; sonuçta `exchange` (her girdinin `placed`
  durumu). Senaryo kendi boş dönemleriyle aynı girdileri kullanıyor.
* Arayüz: yol haritasında "Değişim dönemi (Erasmus) öğrenim anlaşması"
  paneli (yalnız boş dönem ya da girdi varsa): dönem başına tablo, AKTS
  toplamı (30 AKTS tam dönem), satır durumu ve ekleme formu. Dönem kartında
  "değişimde: …" satırı. Tanıma kararının bölüm komisyonunda olduğu yazıyor.
* İngilizce karşılıklar `ceviri.py`'de.

## Ek düzeltmeler

* `veriYasiMetni` "dün" ve "N gün önce" de yazıyor; İngilizce kalıpları yalnız
  "bugün" içindi (Faz 162 testi tarih değişince düşüyordu).
* Faz 171 takviminde tanımsız iki CSS jetonu (`--sp-16`, `--danger-soft`)
  tanımlı olanlarla değiştirildi (`test_faz20` düşüyordu).
* Resim penceresindeki biçim düğmeleri tek satırda kalıyor.

## Test

`tests/test_faz169_degisim_donemi.py`: girdi çözümü ve temizlik, ayar
gidiş-dönüş, sunucu doğrulaması, haritanın dersi değişim döneminde tanıması
ve önceki döneme koymaması, vitrin öğrencisiyle uçtan uca (ekle, plana
işlendi, İngilizce, sil). Ekran: `redesign/f169-degisim-paneli.png`.
