# Faz 216 — axe-core erişilebilirlik taraması

Kullanıcı 10.12.2026: fikir listesinde madde 9, *"implement all"*.

Faz 51/52/153 testleri tek tek kurallara bakıyordu (odak halkası,
`role="status"`, kontrast). axe-core WCAG 2.0/2.1/2.2 A ve AA kurallarının
tamamını sayfanın gerçek DOM'unda deniyor.

## Ne değişti

* `tools/js/package.json`: `axe-core` 4.14.1 (sabit, `npm ci`).
* `tools/axe_tarama.py`: vitrini açıp dokuz sahneyi tarıyor (masaüstü
  program, yol haritası, adaylar, araçlar, gece, İngilizce, açık ders
  penceresi; telefon program ve yol haritası). Yalnız `serious` ve
  `critical` etkiler sayılıyor. `tools/js/axe-taban.json` bilinen ihlaller
  için taban (bugün boş); `--taban-yaz` günceller.
* `tests/test_faz216_axe.py::test_tarayici_axe_yeni_ihlal_yok`: CI'ın
  tarayıcı işinde koşuyor (işe `npm ci --prefix tools/js` eklendi). CI'da
  axe yoksa test atlanmıyor, kırılıyor.

## İlk taramada bulunan ve düzeltilen ihlaller (3 kural, 5 yer)

| Kural | Nerede | Düzeltme |
|---|---|---|
| aria-required-parent (critical) | öneri sekmeleri `role="tab"` ama `tablist` yok | sekmeler `<span role="tablist" aria-label="Öneriler">` içinde (`display:contents`, düzen aynı); "Karşılaştır" pencere açtığı için listenin dışında |
| aria-allowed-attr (critical) | "Sade görünüm" bağlantısında `aria-pressed` | `role="button"` |
| label-content-name-mismatch (serious) | "Ara ⌘K" düğmesinin adı "Hızlı arama (Ctrl+K)" | açıklama `title`a; ad görünen yazı |
| aynı | "EN" düğmesinin adı "Arayüz dili: Türkçe…" | ad "EN: switch the interface to English" (düğmenin `lang`ı hedef dil), açıklama `title`da; İngilizcede "TR: arayüzü Türkçeye çevir" |
| aynı | telefonda gün şeridi "Pzt 2", ad "Pazartesi: 2 ders" | kısaltma ve sayı `aria-hidden`, tam cümle `.sr-only` metin (çeviri kalıpları aynen çalışıyor) |

Sonuç: dokuz sahnede `serious`/`critical` ihlal yok.

## Sınırlar

* `moderate`/`minor` etkiler (ör. bölge işaretleri) raporlanmıyor.
* Vitrin verisi: gerçek kataloğa özgü görünümler kapsanmıyor; diğer
  pencereler (kılavuz, ⌘K, yaz okulu…) ileride sahne olarak eklenebilir.
