# Faz 221 — Seçmeli temaları

**Ne:** Aday listesinde bir seçmeli havuzu (ya da "Yalnız seçmeliler")
seçilince havuz satırının altında **Tema** süzgeci çıkar: "Yapay zekâ ve
makine öğrenmesi 3", "Enerji ve güç sistemleri 2"… Bir temaya basınca yalnız o
temadaki havuz dersleri kalır. Araçlar → "Seçmeli temaları" ve Yenilikler
listeyi doğrudan seçmelilere süzer.

**Temalar nereden:** Faz 209'un konu dizini (OBS ders katalog formlarının adı,
tanımı ve 14 haftalık konusu). `src/itucap/konu_tema.py`'de 30 tema ve her
birinin İngilizce anahtar kelime kökleri var (dizindeki her derste İngilizce
metin var). Kök sözcük başından eşleşir ("optimi" → optimization). Puan:
ders adında geçen her farklı kök 4, tanımda 2, haftalık konuda 1; en az 4
puan (adda bir kök ya da tanımda iki kök) ve ders başına en fazla 3 tema.
Kümeleme değil: kural açık, sınanabilir; eşleşen kökler dosyada duruyor.

Gerçek katalogda (10.12.2026, 1786 dolu form): 1236 derste en az bir tema.
Formu boş ya da hiç olmayan dersler süzgeçte görünmez ("Hepsi" ile görünür).

**Dosyalar:** sitede `ders-icerik/temalar.json` (~100 KB, `site_kur`
yazıyor; havuz ilk seçildiğinde bir kez iner), yerelde `/api/konutema`
(salt okunur). Ders içeriği yoksa (ör. vitrin) satır görünmez.

Çeviriler: `src/itucap/ceviriler/f221_secmeli_temalari.py`.
Bağımlılık: Faz 209 (#100) — bu dal onun üstünde; önce #100 ve #108 birleşmeli.

**Test:** `tests/test_faz221_secmeli_temalari.py` — puanlama ve eşik, sözcük
başı, dosya biçimi, site dosyası, `havuzTemaSayilari` (node), vitrinde süzgeç.
