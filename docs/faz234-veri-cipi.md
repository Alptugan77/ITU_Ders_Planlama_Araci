# Faz 234 — durum satırları tek çipte

Kullanıcı 13.12.2026: *"implement all"* (sadeleştirme listesi, madde 2).

## Sorun

Üst çubukta iki satır her ziyarette duruyordu: "21 açık şube · dönem yükü
sınırı 25 kredi (yönetmelik) · 5. dönem (beyan)" ve "şube/kontenjan verisi
bugün tazelendi (13.12.2026 10:59) tazele". Her ziyarette bakılan şey yalnız
verinin yaşı.

## Değişiklik

* Kurulumdan sonra iki satır `#veriOzet` kabında; görünen yalnız çip:
  **"Veri: bugün 10:59 ▾"** (dün, N gün önce). Tıklayınca iki satır açılıyor
  (masaüstünde açılır kutu, telefonda yerinde). Esc ve dışarı tıklama
  kapatıyor.
* Uyarı gizlenmiyor: veri bayatsa, bir kaynak alınamadıysa ya da dönem
  bitmiş görünüyorsa çip ⚠ ile ve uyarı renginde.
* Kayıt haftasında sitede satırlar açık başlıyor ("güncel kontenjanı al"
  o hafta en çok basılan düğme).
* Kurulumda kap ve panel `display:contents`: ilk giriş ekranı aynı.

## Ölçüm (vitrin)

| | Önce | Sonra |
|---|---|---|
| Telefonda program kartının tepesi (390×844) | 312 px | 263 px |
| Masaüstü üst çubukta metin satırı | 2 | 0 (çip) |

Ekran: `/mnt/project-files/redesign/f234-veri-cipi-once-sonra.png`,
`f234-veri-cipi-telefon.png`.

Test: `tests/test_faz234_veri_cipi.py` (Faz 186 testi düğmeye basmadan önce
çipi açıyor).
