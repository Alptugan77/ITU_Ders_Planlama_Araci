# Faz 154 — yeni uygulama simgesi: bloklar + kep rozeti

Kullanıcı (03.12.2026): *"also can you change the icon show me different
options for me to chose from try to design simple but understandable
icon/logo"*.

## Seçim süreci

Dört turda seçenekler gösterildi (önce/sonra: `Claude outputs/f154-simge-once-sonra.png`; seçenekler proje
dosyalarında `redesign/f154-simge-*.png`):

1. Beş yeni fikir: takvim + tik, D harfi, mezuniyet kepi, mezuniyete giden
   yol, iki günlük program.
2. Kullanıcı: *"can you merge weekly blocks and grad cap"* → dört karışım.
3. Kep + beş gün ve "bloklar + kep rozeti" yeniden çalışıldı.
4. Seçilen: **bloklar + kep rozeti, ilerleme halkası (3A2)**.

## Simge

Lacivert zeminde (Faz 153 `seal`) üç gün sütunu: anadal (yeşil), beyaz, ÇAP
(amber) ve boş saat blokları — eski simgenin dili. Sağ üstte beyaz yuvarlak
rozette lacivert mezuniyet kepi; rozetin çevresinde dörtte üçü dolu yeşil bir
halka: mezuniyete doğru ilerleme. ITÜ'nün resmi logosu/amblemi kullanılmadı.

## Teknik

* **Tek kaynak**: `src/itucap/simge_sekli.py`. Eskiden geometri iki yerdeydi
  (`tools/simge_uret.py` BLOKLAR, `ui.py` SIMGE_BLOKLAR). Artık üreteç
  (SVG + PNG) ve program resminin köşesindeki küçük simge (tuval) aynı şekil
  listesini çiziyor. Dört şekil türü: `rect`, `poly`, `cizgi`, `daire`;
  eğriler nokta dizisine açılıyor.
* `favicon.svg`, `favicon-32.png`, `icon-192/512.png` yuvarlak kare (köşe
  %20, dışı saydam). `apple-touch-icon.png` ve `icon-maskable-512.png` tam
  kare — iOS ve Android kendi maskesini uyguluyor.
* Maskable ölçek 0,78: her nokta merkezdeki %80'lik dairenin içinde.
* `ui.py` değişikliği küçük: `SIMGE_SEKILLER = SIMGE.sekiller()`,
  `simge_renkleri()` artık `simge_sekli.renkler()`, tuvalde genel şekil
  çizici.

Yeniden üretmek için: `python tools/simge_uret.py`.
