# Faz 175 — on iki küçük özellik

> Geriye dönük not (Faz 183, 09.12.2026). Doğrudan main'e itildi (commit
> `16d572c`, düzeltme `6fa5867`); `docs/` notu yazılmamıştı. Kaynak: commit
> iletisi, `tests/test_faz175_ozellikler.py`, `ui.py`'deki `/* --- #N` blokları.

| # | Özellik | Nerede / anahtar |
|---|---|---|
| 1 | Kayıt günü takip listesi (CRN'leri tek tek "girildi" işaretleme) | `itucap.kayitKontrol` |
| 2 | Sınav haftası yoğunluk ve aynı gün çakışma analizi | vize/teslim takvimi |
| 3 | Dersten çekilme (W) simülatörü: kredi yükü, ÇAP tabanı, önşart zinciri | Kredi ve not eşikleri |
| 4 | Önşart ve mezuniyet gecikme etki paneli | Kademeler |
| 5 | Devamsızlık risk uyarısı, bugünkü derslerde hızlı işaretleme | Program (`#devamRiskSerit`) |
| 6 | Ayazağa bina-bina yürüyüş süresi uyarısı | Program |
| 7 | Kontenjan açılma farkı ve izleme bildirimi | Aday dersler |
| 8 | Çok arkadaşlı ortak ızgara | Paylaş penceresi |
| 9 | Ders başına bağlantılar ve hızlı notlar (yalnız güvenli URL) | `itucap.dersNotlari` |
| 10 | Seçmeli istek listesi | `itucap.secmeliIstek` |
| 11 | Tek sayfa yazdırılabilir dönem özeti (PDF) | Kaydedilen program |
| 12 | Renkli kişisel / staj / kulüp / çalışma blokları | `itucap.mesgulTurleri` |

Ayrıca: statik sitede `__ITUCAP_APPLY__` çökmesi giderildi (`site_kur.py`),
dokunma hedefi CI düzeltmeleri.

## Doğrulama

`tests/test_faz175_ozellikler.py`: yoğunluk, bina geçişi, kontenjan farkı,
güvenli URL (Node); yedek anahtarlarının `ui.py` ile `web/app.js`'te birebir
aynı olması; İngilizce karşılıklar; statik kabukta ana `<script>` sağlam.
