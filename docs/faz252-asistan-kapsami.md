# Faz 252 — Arama kutusu gündelik soruların çoğuna cevap veriyor

Kullanıcı 23.12.2026: *"continue developing and improving"*; hedef hâlâ
*"all in one easy to use assistant"*.

## Ölçüm

Faz 244'ün kuralları 45 soruyla sınanmıştı. Bu kez öğrencinin sorabileceği
**111 soru** (Türkçe ve İngilizce), kod yazılmadan önce ayrıca **72 soru**
daha hazırlandı; ikinci liste yalnız sınama için.

| | Önce | Sonra |
|---|---|---|
| 111 soruda cevapsız | 63 | 11 |
| Önceden ayrılan 72 soruda cevapsız | 38 | 0 |

Kalan 11 soru araçta olmayan bilgi: harç, öğrenci belgesi, kütüphane
saatleri, şifre, çıkmış sorular… Bunlara cevap uydurulmuyor.

⚠️ Cevapsızlıktan kötüsü **yanlış cevaptı**: genel desenler özel soruyu
yutuyordu.

| Soru | Eski cevap | Yeni cevap |
|---|---|---|
| gelecek dönem ne almalıyım | bu dönem alınabilecek 13 ders | yol haritasının sıradaki dönemi |
| yarıyıl tatili ne zaman | bahar tatili (mart) | finallerin bitişi ile bahar başı |
| EEB nerede | şu anki dersin yeri | bina adı, oradaki dersler, harita |
| finallerim çakışıyor mu | final listesi | çakışma, aynı gün, art arda günler |
| BLG 223E'den FF alırsam GNO'm | "BLG 223E zaten programınızda" | yeni GNO: 2.78 yerine 2.67 |
| yaz okulunda kaç kredi | tamamlanan kredi | 12 (Yaz Öğretimi Yön. 7) |
| ek sınav / mazeret ne zaman | final listesi | "araçta yok", varsa ilgili duyuru |
| cuma boş program | "BLG 252E zaten programınızda" | cuması boş hazır öneriler |

## Yapılan

* Yeni parça `10d-asistan-kapsami.js`: `DERS_SORULARI_ONCE` ve
  `GENEL_SORULAR_ONCE`, Faz 244 tablolarından **önce** bakılan özel sorular.
* Kurallar aynı: cihazda, ağ isteği ve kayıt yok, yeni tahmin yok. GNO
  `gnoTabani`, çakışma `clash`, çalışma planı `finalCalismaPlaniHesapla`,
  öneriler `M().schedules`, bina adları `DATA.buildings` üzerinden.
* Yönetmelik cümleleri yalnız metni okunmuş maddelerden ve maddesiyle: 17
  (kredi), 20 ve 31 (not), 21 (gözetim), 23 (devam), Yaz Öğretimi 7.
* Araçta olmayan şey açıkça söyleniyor: ek sınav ve başvuru tarihleri,
  mezuniyet töreni, yemek ücreti. İlgili Öğrenci İşleri duyurusu varsa
  başlığı yazıyor.
* Kolay ders önerisi **geçmiş geçme oranı**, yalnız yer olan ve programa
  sığan dersler. Not verisi yoksa sıralama yapılmıyor, bu yazıyor.
* `soruDersi`: "program" sözcüğü "Object Oriented **Program**ming"e
  uyuyordu; soru sözcükleri ders adı aramasından çıkarıldı.
* "kantin nerede" gibi tanınmayan yer sıradaki dersle cevaplanmıyor.
* Cevabı olmayan soruda **"Bu soruya cevap eklenmesini öner"**: Faz 193
  geri bildirim penceresi soruyla dolu açılıyor. Metni gören ve gönderen
  kullanıcı; kendiliğinden giden bir şey yok.

## Yeni soru eklemek

Özel bir soru genel bir desenle karışıyorsa `10d`'deki tabloya, değilse
`10b`'dekine. Soruyu ve beklenen parçayı `tests/test_faz252_*.py` içindeki
tabloya, cevap verilmemesi gerekenleri `CEVAPSIZ` listesine yazın.

Test: `tests/test_faz252_asistan_kapsami.py`, `tools/js/birim/asistan.test.mjs`.

Ekran: `/mnt/project-files/redesign/f252-asistan-kapsami.png`.
