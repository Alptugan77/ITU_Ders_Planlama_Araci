"""Tasarım sistemi v2 — jetonların TEK kaynağı (Faz 56).

Kullanıcı 23.09.2026: *"Extract the design system from this codebase and
make a new design system. improve every aspect of this site and make it
more usable and useful."*

★★ NEDEN AYRI BİR MODÜL. Faz 56'nın çıkarımı (`tools/tasarim_envanteri.py`)
v1 sisteminin söylediği ile kodun yaptığını karşılaştırdı:

| | v1 sistemi diyor | kodda ölçülen |
|---|---|---|
| yazı boyu | 9 basamak, taban 10.5px | **21** ayrı değer, 8.5px'e kadar |
| harf aralığı | 6 basamak | **14** |
| dolgu / boşluk | 2px ızgarası | **55** dolgu, **24** boşluk değeri |
| renk | jeton | **51** ayrı hex, **108** kullanım |
| yazı tipi yığını | 3 aile | **20** bildirim, mono'nun 3 ayrı yığını |

En pahalısı palet: **dört yerde elle kopyalanmıştı** (gece, medya-gündüz,
açık-gündüz, kâğıt) ve iki kez ayrıştı — Faz 38b'de `--yandal*` bir
blokta unutuldu, Faz 43'te iki yeni jeton üç bloğa tek tek eklendi. Bir
test "her blok her jetonu taşıyor" diye sayıyordu; yani hata sınıfı
yakalanıyordu ama kaynağı duruyordu. Artık palet BURADA bir kez yazılıyor,
dört blok da ondan ÜRETİLİYOR (`css_jetonlari`, `css_kagit`); ölçüm
araçları (`tools/kontrast_olcumu.py`, `tools/ton_merdiveni.py`) ve
tasarım sistemi dışa aktarımı (`jetonlar_json`) da aynı sözlüğü okuyor.

⚠️ Bu modül Pyodide paketine giriyor (`ui` onu içeri alıyor) — bu yüzden
standart kütüphane dışında hiçbir şeye dayanmıyor ve import anında dosya
okumuyor (Faz 38 ve 43'ün tuzağı).

★ RENK DEĞERLERİ v1'DEN DEVRALINDI, UYDURULMADI. Her biri ölçülerek
seçilmişti: kontrast tabanı (Faz 43, 52 çift), ders tonu merdiveni (Faz 40,
ΔE ve yazı kontrastı). Değiştirmek o iki ölçümü de geçersiz kılardı.
v2'nin renkte getirdiği şey değer değil ANLAM: rol (veri), yapı ve durum
jetonları artık ayrı adlar taşıyor — `ok` başarıyı, `anadal` programı
söylüyor, bugün aynı renkte olsalar bile. Tek yeni DEĞER `border-control`:
denetim kenarı artık cetvelden ayrı (aşağıda gerekçesi).
"""
from __future__ import annotations

# ---------------------------------------------------------------------------
# RENK — iki tema. Sıra, tasarım sistemi sayfasındaki sıradır.
#
# Her girdi: (jeton, gece, gündüz, ne için). "ne için" tasarım sistemi
# dışa aktarımına da giriyor; yazı jetonlarında HANGİ zeminde okunduğu
# yazılı ve o çiftler `tools/kontrast_olcumu.py`de ölçülüyor.
# ---------------------------------------------------------------------------
# ★★ Faz 70 — GECE PALETİ YENİDEN (kullanıcı 24.09.2026: "dark theme is
# less readable than light theme"). Kontrast oranları iki temada yakındı
# (gövde 14:1, açıklama 7:1) ama gece OKUNMUYORDU: zemin neredeyse siyah
# (OKLab L 0.19), kart zemini sayfadan ayrılmıyor (ΔE 0.031), ince çizgi
# 1.26:1 — kartların kenarı kayboluyordu; küçük boy ikincil yazı (ink-2/3)
# koyu zeminde gündüzdekinden soluk algılanıyor. Yeni gece "loş" bir koyu:
# zemin L 0.24; kart ayrımı ΔE 0.038; çizgi 1.46:1; ink-2 6.95→9.03,
# ink-3 5.23→6.91 (kart üstünde). Veri renkleri aynı aileden, açık zemine
# göre bir basamak açıldı. Ölçüm: tools/kontrast_olcumu.py (hepsi taban
# üstü), tools/ton_merdiveni.py (yazı ≥4.60, zemin ΔE ≥0.043).
RENKLER: list[tuple[str, str, str, str]] = [
    # --- zemin ve yüzey
    ("ground", "#1E1E22", "#FAFAFB",
     "Sayfa zemini. Seçili sekmede ve birincil düğmede yazı rengi (on-seal)."),
    ("surface", "#29292F", "#FFFFFF", "Kart, pencere, form alanı zemini."),
    ("surface-2", "#33333A", "#EFEFF1",
     "İkincil yüzey: not kutusu, satır üzerine gelme, kademe kutusu."),
    # --- çizgi
    ("border", "#44444C", "#E2E2E6",
     "İnce hat: kart kenarı, tablo satır çizgisi, yarım saat çizgisi. "
     "Anlam TAŞIMAZ — yalnız ayırır."),
    ("border-strong", "#878792", "#7E7E88",
     "Cetvel: tablo başlığı altı, ızgarada saat başı, bölüm cetveli. "
     "Izgarada saat başı, tablo başlığı altı."),
    ("border-control", "#878792", "#7E7E88",
     "★ v2. Düğme ve alan kenarı. v1'de cetvelle aynıydı; gündüzde her "
     "düğme siyah çerçeveli çıkıyordu ve beş düğmelik sütunda birincil "
     "eylem kalabalıkta kayboluyordu. Denetim kenarı tabanı 3:1 (ölçülü)."),
    # --- mürekkep
    ("ink", "#F2F2F4", "#18181B", "Gövde yazısı; ground, surface, surface-2 üstünde."),
    ("ink-2", "#CFCFD6", "#46464E",
     "Açıklama ve uzun ikincil metin; ground, surface, surface-2 üstünde."),
    ("ink-3", "#B5B5BF", "#5E5E68",
     "Meta, ipucu, CRN, saat sütunu — en fazla fs-md boyunda; ground, "
     "surface, surface-2 üstünde."),
    # --- yapı (tek aksan)
    ("seal", "#9EBBF2", "#1D4A8C",
     "YAPI: cetvel, eyebrow, bağlantı, seçili sekme zemini, odak halkası, "
     "önşart bağı. Veri taşımaz."),
    ("seal-soft", "#2A3350", "#E3EBF7",
     "Seçili kip/seçim zemini, üzerine gelme zemini; üstünde yazı seal."),
    ("seal-hover", "#C2D5F8", "#2A5CA6",
     "Birincil düğmenin üzerine gelme rengi (opaklık değil — zemini de soldururdu)."),
    # --- veri: program rolü
    ("anadal", "#6FCDB3", "#0A6B58", "VERİ: anadal dersi — şerit, panel üst çizgisi, ölçek."),
    ("anadal-soft", "#19382F", "#D6EBE5", "Anadal blok/rozet zemini."),
    ("anadal-ink", "#A3E3D0", "#074A3D", "anadal-soft üstünde yazı."),
    ("cap", "#E3AE6C", "#8A5210", "VERİ: ÇAP dersi."),
    ("cap-soft", "#3A2E1A", "#F6E7D2", "ÇAP blok/rozet zemini."),
    ("cap-ink", "#F4D2A4", "#633B08", "cap-soft üstünde yazı."),
    # ★ Faz 155: yandal maviden MORA. Kullanıcı (03.12.2026) programları
    # sıcak/soğuk aileyle ayırmak istedi; anadal soğuk (yeşil-mavi), ÇAP
    # sıcak, yandal mor. Mavi yandal anadalın soğuk ailesine karışıyordu.
    ("yandal", "#C1ABED", "#634E87",
     "VERİ: yandal dersi. ÇAP ile aynı anda olabildiği için ayrı renk."),
    ("yandal-soft", "#332C41", "#EAE4F7", "Yandal blok/rozet zemini."),
    ("yandal-ink", "#DCCDF9", "#46375F", "yandal-soft üstünde yazı."),
    # --- durum
    ("danger", "#F0957F", "#C02D18",
     "DURUM: kaybedilen/çelişen şey — dolu kontenjan, çakışma, kredi aşımı, "
     "kaldır. Her zaman bir sözcük ya da işaretle birlikte."),
    ("warn", "#E3BD6E", "#7A5709",
     "DURUM: eksik arz, belirsizlik, bayat veri, az yer kaldı."),
    ("warn-soft", "#3A321E", "#FCF1DB", "Uyarı kutusu zemini."),
    ("warn-ink", "#F0D6A2", "#6B4A05", "warn-soft üstünde yazı."),
]

# Anlamsal takma adlar: DEĞER değil ANLAM. Tema bloklarına girmiyorlar —
# `:root`ta bir kez `var()` ile tanımlanıyorlar ve temayla kendiliğinden
# dönüyorlar. Tasarım sistemi dışa aktarımında `{hedef}` olarak çıkıyorlar.
TAKMA_ADLAR: list[tuple[str, str, str]] = [
    ("on-seal", "ground",
     "seal dolgulu zeminde yazı (seçili sekme, birincil düğme, bildirim). "
     "Sabit #fff YAZMA — gece temasında periwinkle üstünde beyaz kalır."),
    ("focus", "seal", "Klavye odak halkası (≥3:1 her yüzeyde)."),
    ("ok", "anadal",
     "DURUM: sağlanıyor (✓), kaydedildi, tamamlandı. ★ v2: v1'de doğrudan "
     "`anadal` yazılıyordu — rol rengi durum anlamına kayıyordu. Bugün "
     "aynı ton; ayrışırsa tek satır değişir."),
    ("ok-soft", "anadal-soft", "Başarı zemini (tamamlanmış adım numarası)."),
]

# Tema başına renk olmayan değerler (gölge, perde).
TEMA_DIGER: list[tuple[str, str, str, str]] = [
    ("scrim", "rgba(8,16,26,.5)", "rgba(8,16,26,.5)", "Pencere perdesi."),
    ("shadow", "0 18px 44px -20px rgba(0,0,0,.85)",
     "0 18px 44px -26px rgba(10,15,30,.5)",
     "Yüzen katman: pencere. Gölge YALNIZ içeriğin üstünde yüzende."),
    ("shadow-toast", "0 6px 24px rgba(0,0,0,.22)", "0 6px 24px rgba(10,15,30,.22)",
     "Kısa bildirim."),
    ("shadow-sticky", "0 -6px 14px -8px rgba(0,0,0,.55)",
     "0 -6px 14px -8px rgba(10,15,30,.28)", "Telefonda alt sekme çubuğu."),
    ("shadow-card", "0 1px 2px rgba(0,0,0,.28)",
     "0 1px 2px rgba(24,24,27,.05),0 1px 3px rgba(24,24,27,.04)",
     "Faz 133 — kartın zeminden ayrılması (gündüzde zemin neredeyse beyaz)."),
    ("shadow-lift", "0 2px 10px -4px rgba(0,0,0,.5)",
     "0 2px 10px -4px rgba(10,15,30,.3)", "Kademe kutusunun üzerine gelme."),
]

# Kâğıt: her zaman gündüz paleti (Faz 48) + kâğıda özgü üç çizgi.
KAGIT_EK: list[tuple[str, str, str]] = [
    ("kagit-murekkep", "#000000", "Kâğıtta blok yazısı — renk yok, siyah."),
    ("kagit-cizgi", "#999999", "Kâğıtta ızgara ve CRN tablosu çizgisi."),
    ("kagit-blok", "#666666", "Kâğıtta ders bloğu kenarı."),
]


# ★★ FAZ 155 — DERS RENK AİLELERİ.
# Kullanıcı (03.12.2026): "use another system than shading to show different
# courses maybe coloring them by hot or cold colors to differentiate the
# majors". Her derse AYRI bir renk; programı rengin AİLESİ söylüyor: anadal
# soğuk (yeşil → mavi), ÇAP sıcak (gül → altın), yandal mor (çivit →
# eflatun).
#
# Renkler OKLCH'de üretildi: tema başına sabit renk/yazı açıklığı; ZEMİN iki
# katta (açık/koyu) ve liste ATAMA sırasında: ilk dersler hem uzak tonlara
# hem farklı kata düşüyor. Kullanıcı ilk sürüme "colors are too similar" dedi
# (aile içi zemin ΔE en az 0.017 idi), ikincisine "some colors look wierd"
# (GEO 351 nane yeşili, BLG 252 zeytin/hardal; ikinci kat da fazla doygundu).
# Şimdi nane (≈170°) ve zeytin (≈105°) yok, ikinci katın doygunluğu düşük
# (gündüzde camgöbeği zemini ayrıca kısık); aile içi en az ΔE 0.032, ilk
# iki derste 0.077+. ÇAP'ın ilk tonu gül (10°):
# tehlike rengi (≈33°, turuncu-kırmızı) ile karışmıyor. Lacivert (yapı) yok.
# Her biri `tools/ton_merdiveni.py`nin tabanlarıyla ölçüldü (yazı ≥4.5, zemin
# ΔE ≥0.035, Faz 40 merdiveninin bütün basamaklarında) ve şerit/yazı olarak
# kart üstünde ≥4.5; `tests/test_faz155_ders_renkleri.py` yeniden ölçüyor.
# (ton°, gece (renk, zemin, yazı), gündüz (renk, zemin, yazı))
DERS_AILELERI: dict[str, tuple[str, list[tuple[int, tuple[str, str, str], tuple[str, str, str]]]]] = {
    "soguk": ("Soğuk", [
        (155, ("#7AD59C", "#1A472D", "#D2F6DD"), ("#036639", "#B2E4C2", "#00381C")),
        (230, ("#60CCFC", "#012F40", "#D5F0FE"), ("#055E7C", "#D1EFFE", "#003346")),
        (185, ("#4CD7C8", "#00322D", "#C7F7EF"), ("#05635B", "#C9F4ED", "#013631")),
        (250, ("#89C3FE", "#1F3F5F", "#DEEDFE"), ("#0E5794", "#B8DAFE", "#042F54")),
        (210, ("#47D2E8", "#01464F", "#C5F5FE"), ("#07606C", "#B5DFE6", "#00353C")),
    ]),
    "sicak": ("Sıcak", [
        (10, ("#FE9EAD", "#5B2D35", "#FFE3E6"), ("#8A3346", "#FFC4CC", "#4E1924")),
        (65, ("#F3AD66", "#3E2303", "#FFE6D0"), ("#7A4702", "#FFE4CC", "#442601")),
        (45, ("#FEA47C", "#5A301D", "#FFE5DA"), ("#893A0E", "#FEC8B0", "#4D1E04")),
        (85, ("#E1B75C", "#4D3A09", "#FBE9C6"), ("#6D5001", "#EBD3A1", "#3C2B02")),
    ]),
    "mor": ("Mor", [
        (285, ("#B6B4FE", "#272546", "#E9E9FE"), ("#504994", "#E7E7FF", "#2B2654")),
        (325, ("#E5A3E8", "#4F3051", "#FDE0FE"), ("#753A79", "#EEC7F0", "#411D44")),
        (345, ("#F59ECF", "#3F1D31", "#FEE2F1"), ("#823564", "#FEDFF0", "#481A37")),
    ]),
}
# Program → varsayılan aile. Kullanıcı ayarlardan değiştirebiliyor.
DERS_AILE_VARSAYILAN = {"ANADAL": "soguk", "CAP": "sicak", "YANDAL": "mor"}


# ===========================================================================
# ★★ FAZ 271 — TEMALAR (kullanıcı 24.12.2026: "can you implement all and add
# the ability to select either one", ardından "arı should be the default").
#
# Bir tema üç şeydir: buradaki jetonlar, `arayuz/tema/<id>.css` (yalnız
# ekranda, `:root[data-tasarim="<id>"]` altında) ve `10g-tema.js`teki ilerleme
# çizimi. Gece/gündüz ondan BAĞIMSIZ: her temanın iki paleti de var.
#
# `klasik` 24.12.2026'ya kadarki görünüştür: `RENKLER`in kendisi, ek CSS'i yok.
# Kâğıt (`css_kagit`) her temada klasiktir; tema blokları `@media screen` içinde.
#
# Aşağıdaki adlar ANLAM taşır (üst çubuk, "şimdi" kartı, seçili düğme…): ortak
# kurallar bunları kullanır, temanın kendi dosyası yalnız imzasını ekler.
# ===========================================================================
TEMA_JETONLARI: list[tuple[str, str, str, str]] = [
    ("ust", "#1E1E22", "#FAFAFB", "Üst çubuğun zemini; tarayıcı çubuğu da bu renk."),
    ("ust-ink", "#F2F2F4", "#18181B", "Üst çubukta ad ve düğmeler."),
    ("ust-2", "#CFCFD6", "#46464E", "Üst çubukta program, dönem, veri tarihi."),
    ("levha", "#29292F", "#FFFFFF", "\"Şimdi\" kartının zemini."),
    ("levha-ink", "#F2F2F4", "#18181B", "\"Şimdi\" kartında yazı ve süre çubuğu."),
    ("vurgu", "#2A3350", "#E3EBF7", "Seçili sekme, kip ve bulunulan sayfa."),
    ("vurgu-ink", "#9EBBF2", "#1D4A8C", "vurgu üstünde yazı."),
    ("vurgu-koyu", "#33333A", "#EFEFF1", "Birincil düğmenin üzerine gelme zemini."),
    ("nokta", "#F0957F", "#C02D18", "Gezinmede sayı rozeti, \"yeni\" noktası."),
    ("nokta-ink", "#1E1E22", "#FFFFFF", "nokta üstünde rakam."),
    ("hucre", "#29292F", "#EFEFF1", "Çerçevesiz satır ve kutu zemini."),
    ("desen", "#29292F", "#EFEFF1", "Sayfa zemininin deseni (Defter'in kareleri); üstünde yazı var, soluk kalmalı."),
]
_SISTEM_YAZI = '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'
_ES_ARALIKLI = "ui-monospace,SFMono-Regular,Menlo,monospace"

TASARIM_VARSAYILAN = "ari"
# Üç yeni temanın ortak ölçeği: yazı bir basamak büyük, köşeler temanın kendi.
TASARIM_OLCEK = {"fs-xs": "12px", "fs-sm": "13px", "fs-md": "14px", "fs-lg": "15px",
                 "fs-base": "16px", "fs-xl": "20px", "fs-2xl": "26px"}


def _ders_tonlari(aile: str, *tonlar: str) -> dict[str, str]:
    """"kenar zemin yazı" üçlüleri → `dr-<aile>-<i>[-soft|-ink]`."""
    return {f"dr-{aile}-{i}{ek}": renk for i, t in enumerate(tonlar)
            for ek, renk in zip(("", "-soft", "-ink"), t.split(), strict=True)}


TASARIMLAR: dict[str, dict] = {
    # Arı İTÜ'nün simgesi. Bal rengi alan; her ders peteğin bir gözü.
    "ari": {
        "ad": "Arı", "tanim": "Bal rengi ve petek",
        "ortak": {
            "font-display": f'"Gabarito",{_SISTEM_YAZI}',
            "font-sans": f'"Figtree",{_SISTEM_YAZI}',
            "font-mono": f'"Red Hat Mono",{_ES_ARALIKLI}',
            "r": "12px", "r-lg": "22px", "r-sm": "8px",
            "fs-sayfa": "32px", "fs-genis": "38px", "fs-bolum": "21px", "fs-levha": "46px"},
        "gece": {
            "ground": "#211809", "surface": "#2F2410", "surface-2": "#3A2E17",
            "border": "#514224", "border-strong": "#A5936A", "border-control": "#A5936A",
            "ink": "#FFF6DF", "ink-2": "#E3D6B5", "ink-3": "#CBBC97",
            "seal": "#FFCB45", "seal-soft": "#4F3C11", "seal-hover": "#FFDA7A",
            "anadal": "#6CD3DA", "anadal-soft": "#0F4348", "anadal-ink": "#C9F3F6",
            "cap": "#FF9DBD", "cap-soft": "#5A2138", "cap-ink": "#FFE0EA",
            "ust": "#33270F", "ust-ink": "#FFCB45", "ust-2": "#E3D6B5",
            "levha": "#F2B01E", "levha-ink": "#241B08",
            "vurgu": "#F2B01E", "vurgu-ink": "#241B08", "vurgu-koyu": "#E09E0C",
            "nokta": "#FF9DBD", "nokta-ink": "#211809", "hucre": "#2F2410", "desen": "#4A3C1E"},
        "gunduz": {
            "ground": "#FFFFFF", "surface": "#FFFFFF", "surface-2": "#F4F1E8",
            "border": "#E6E1D2", "border-strong": "#857C66", "border-control": "#857C66",
            "ink": "#241B08", "ink-2": "#51472F", "ink-3": "#6A5F46",
            "seal": "#7A4B00", "seal-soft": "#FFEDB8", "seal-hover": "#935C00",
            "anadal": "#00707A", "anadal-soft": "#CDEEF0", "anadal-ink": "#00444B",
            "cap": "#A8285A", "cap-soft": "#FFDCE7", "cap-ink": "#6A1236",
            "ust": "#FFBF1F", "ust-ink": "#241B08", "ust-2": "#5B4100",
            "levha": "#FFBF1F", "levha-ink": "#241B08",
            "vurgu": "#FFBF1F", "vurgu-ink": "#241B08", "vurgu-koyu": "#F0A800",
            "nokta": "#A8285A", "nokta-ink": "#FFFFFF", "hucre": "#F4F1E8", "desen": "#DDD5BF"},
    },
    # İTÜ-Ayazağa M2'de bir durak. Gün, hafta ve mezuniyet duraklı bir hat.
    "hat": {
        "ad": "Hat", "tanim": "Metro hattı ve duraklar",
        "ortak": {
            "font-display": f'"Overpass",{_SISTEM_YAZI}',
            "font-sans": f'"Overpass",{_SISTEM_YAZI}',
            "font-mono": f'"Overpass Mono",{_ES_ARALIKLI}',
            "r": "6px", "r-lg": "10px", "r-sm": "4px",
            "fs-sayfa": "28px", "fs-genis": "36px", "fs-bolum": "19px", "fs-levha": "44px"},
        "gece": {
            "ground": "#0B1D3A", "surface": "#132A50", "surface-2": "#1A3460",
            "border": "#2B4675", "border-strong": "#8197BD", "border-control": "#8197BD",
            "ink": "#FFFFFF", "ink-2": "#CFDBF0", "ink-3": "#B0C1DF",
            "seal": "#9CC2FF", "seal-soft": "#23427A", "seal-hover": "#C0D9FF",
            "anadal": "#4FD18F", "anadal-soft": "#0F4632", "anadal-ink": "#BDF3D7",
            "cap": "#FFA95C", "cap-soft": "#5A3110", "cap-ink": "#FFE0C2",
            "ust": "#071328", "ust-ink": "#FFFFFF", "ust-2": "#AFC6EC",
            "levha": "#071328", "levha-ink": "#FFFFFF",
            "vurgu": "#9CC2FF", "vurgu-ink": "#0B1D3A", "vurgu-koyu": "#C0D9FF",
            "nokta": "#FFC800", "nokta-ink": "#1A1500", "hucre": "#1A3460"},
        "gunduz": {
            "ground": "#FFFFFF", "surface": "#FFFFFF", "surface-2": "#F0F1EE",
            "border": "#DCDDD8", "border-strong": "#7B7F83", "border-control": "#7B7F83",
            "ink": "#0A1B36", "ink-2": "#3A465B", "ink-3": "#566073",
            "seal": "#0B3A82", "seal-soft": "#DFE8F6", "seal-hover": "#0E4CAB",
            "anadal": "#006E3E", "anadal-soft": "#CFEFDD", "anadal-ink": "#00462A",
            "cap": "#A84A00", "cap-soft": "#FFE2C7", "cap-ink": "#5F2A00",
            "ust": "#0A2F6B", "ust-ink": "#FFFFFF", "ust-2": "#BFD2F2",
            "levha": "#0A2F6B", "levha-ink": "#FFFFFF",
            "vurgu": "#0B3A82", "vurgu-ink": "#FFFFFF", "vurgu-koyu": "#0E4CAB",
            "nokta": "#FFC800", "nokta-ink": "#1A1500", "hucre": "#F0F1EE"},
    },
    # Gündüz kareli defter, gece kara tahta. Dersler fosforlu kalem renginde.
    "defter": {
        "ad": "Defter", "tanim": "Kareli defter, gece kara tahta",
        "ortak": {
            "font-display": f'"Figtree",{_SISTEM_YAZI}',
            "font-sans": f'"Figtree",{_SISTEM_YAZI}',
            "font-mono": f'"Figtree",{_SISTEM_YAZI}',
            "r": "4px", "r-lg": "6px", "r-sm": "3px",
            "fs-sayfa": "28px", "fs-genis": "36px", "fs-bolum": "20px", "fs-levha": "46px"},
        "gece": {
            "ground": "#1F3A31", "surface": "#28463C", "surface-2": "#2E4F44",
            "border": "#46685C", "border-strong": "#9DB8AD", "border-control": "#9DB8AD",
            "ink": "#F6F7F0", "ink-2": "#DAE3DA", "ink-3": "#CDD9D1",
            "seal": "#FFF3A8", "seal-soft": "#3F5F4C", "seal-hover": "#FFFAD6",
            "danger": "#FFAA9C", "warn": "#F5CF7A", "warn-ink": "#FBE2AE", "warn-soft": "#4F4A2B",
            "anadal": "#92E2A4", "anadal-soft": "#1F5137", "anadal-ink": "#E9FFED",
            "cap": "#F7B677", "cap-soft": "#5A4122", "cap-ink": "#FFF1E0",
            **_ders_tonlari("soguk", "#A6F0B4 #2B6343 #E2FFE7", "#9EE3FF #255B6B #E0F7FF", "#94F0DF #1E6459 #DAFFF7",
                            "#BBCFFF #3A5480 #EAF0FF", "#E0F08A #54662B #F8FFD6"),
            **_ders_tonlari("sicak", "#FFB7D2 #744257 #FFEAF2", "#FFEE8C #665C22 #FFFAD9",
                            "#FFC48A #70492A #FFEEDD", "#FFD9A0 #665029 #FFF3E0"),
            "ust": "#6B4426", "ust-ink": "#FFF7EA", "ust-2": "#FFE4C4",
            "levha": "#1F3A31", "levha-ink": "#F6F7F0",
            "vurgu": "#FFEE58", "vurgu-ink": "#1B2348", "vurgu-koyu": "#F2DC2E",
            "nokta": "#FFEE58", "nokta-ink": "#1B2348", "hucre": "#28463C", "desen": "#28453B"},
        "gunduz": {
            "ground": "#FFFFFF", "surface": "#FFFFFF", "surface-2": "#EDF3FB",
            "border": "#CBDCF0", "border-strong": "#6F82A6", "border-control": "#6F82A6",
            "ink": "#1B2348", "ink-2": "#414A70", "ink-3": "#596287",
            "seal": "#2339A8", "seal-soft": "#DCE6FF", "seal-hover": "#3049C4",
            "danger": "#C21833", "warn": "#8A5A00", "warn-ink": "#6B4500", "warn-soft": "#FFF3C9",
            "anadal": "#197030", "anadal-soft": "#C8F5BE", "anadal-ink": "#0F4A1C",
            "cap": "#A84300", "cap-soft": "#FFDDA8", "cap-ink": "#5C2700",
            **_ders_tonlari("soguk", "#1F7A33 #BDF5B0 #0F4A1C", "#0A6A8F #B4ECFF #04405A", "#0B7266 #B2F5E4 #04453D",
                            "#2A55B8 #CBDCFF #14306F", "#5A6B00 #E9F78F #364000"),
            **_ders_tonlari("sicak", "#B0215E #FFC7DE #6B0F37", "#7A5A00 #FFF08A #4A3600",
                            "#A84300 #FFD3A6 #5C2700", "#8A3B00 #FFE3B0 #542400"),
            "ust": "#2B57D9", "ust-ink": "#FFFFFF", "ust-2": "#E3EBFF",
            "levha": "#FFFFFF", "levha-ink": "#1B2348",
            "vurgu": "#FFEE58", "vurgu-ink": "#1B2348", "vurgu-koyu": "#F2DC2E",
            "nokta": "#FFEE58", "nokta-ink": "#1B2348", "hucre": "#FFFFFF", "desen": "#DCE9F7"},
    },
    # ★ Faz 282 — çizim masası: krem kareli kâğıt, mürekkep çerçeve, antet.
    # Gece ozalit (blueprint). Kullanıcının 25.12.2026 örnek görsellerinden.
    "teknik": {
        "ad": "Teknik", "tanim": "Teknik resim kâğıdı, gece ozalit",
        "ortak": {
            "font-display": f'"Archivo",{_SISTEM_YAZI}',
            "font-sans": f'"Archivo",{_SISTEM_YAZI}',
            "font-mono": f'"JetBrains Mono",{_ES_ARALIKLI}',
            "r": "3px", "r-lg": "3px", "r-sm": "2px",
            "fs-sayfa": "27px", "fs-genis": "34px", "fs-bolum": "19px", "fs-levha": "42px"},
        "gece": {
            "ground": "#0F3157", "surface": "#143A64", "surface-2": "#1A4370",
            "border": "#2F5C8E", "border-strong": "#8FB4D9", "border-control": "#8FB4D9",
            "ink": "#F2F8FF", "ink-2": "#CFE1F3", "ink-3": "#B4CDE6",
            "seal": "#A9D3FF", "seal-soft": "#1F4D80", "seal-hover": "#CBE5FF",
            "danger": "#FFB3A3", "warn": "#F8D27E", "warn-ink": "#FCE3AE", "warn-soft": "#3F4A45",
            "anadal": "#8FE3D4", "anadal-soft": "#0F4440", "anadal-ink": "#D9FBF4",
            "cap": "#FFBE94", "cap-soft": "#4F3022", "cap-ink": "#FFE9DA", "yandal-soft": "#3C3359", "yandal-ink": "#EDE3FF",
            "ust": "#0F3157", "ust-ink": "#F2F8FF", "ust-2": "#CFE1F3",
            "levha": "#143A64", "levha-ink": "#F2F8FF",
            "vurgu": "#F2F8FF", "vurgu-ink": "#0F3157", "vurgu-koyu": "#D5E7F8",
            "nokta": "#FFB3A3", "nokta-ink": "#0F3157", "hucre": "#1A4370", "desen": "#1A4270"},
        "gunduz": {
            "ground": "#F8F5EA", "surface": "#FDFBF4", "surface-2": "#EEEADC",
            "border": "#D6D0BE", "border-strong": "#6F6B5E", "border-control": "#6F6B5E",
            "ink": "#131C26", "ink-2": "#3E4852", "ink-3": "#59626B",
            "seal": "#1D4F91", "seal-soft": "#DCE6F2", "seal-hover": "#2A63AE",
            "danger": "#BC2A14", "warn": "#8A5200", "warn-ink": "#6B4100", "warn-soft": "#F8E8C4",
            "anadal": "#1F6B64", "anadal-soft": "#CFE5DF", "anadal-ink": "#0C3F3A",
            "cap": "#A03F17", "cap-soft": "#F6DCCB", "cap-ink": "#5E2509", "yandal-soft": "#E1D9F4", "yandal-ink": "#46375F",
            "ust": "#F8F5EA", "ust-ink": "#131C26", "ust-2": "#3E4852",
            "levha": "#FDFBF4", "levha-ink": "#131C26",
            "vurgu": "#131C26", "vurgu-ink": "#F8F5EA", "vurgu-koyu": "#2C3947",
            "nokta": "#BC2A14", "nokta-ink": "#FFFFFF", "hucre": "#F1EDE0", "desen": "#E6E0CF"},
    },
    "klasik": {"ad": "Klasik", "tanim": "Sade kartlar, önceki görünüş",
               "ortak": {}, "gece": {}, "gunduz": {}},
}


def ders_renk_jetonlari(tema: str) -> dict[str, str]:
    """`dr-<aile>-<i>`, `dr-<aile>-<i>-soft`, `dr-<aile>-<i>-ink`."""
    i = {"gece": 1, "gunduz": 2}[tema]
    out = {}
    for aile, (_, tonlar) in DERS_AILELERI.items():
        for n, t in enumerate(tonlar):
            acc, soft, ink = t[i]
            out[f"dr-{aile}-{n}"] = acc
            out[f"dr-{aile}-{n}-soft"] = soft
            out[f"dr-{aile}-{n}-ink"] = ink
    return out


def palet(tema: str, tasarim: str = "klasik") -> dict[str, str]:
    """`{'ground': '#10141B', …}` — tema 'gece' ya da 'gunduz'.

    `tasarim` verilirse o temanın (Faz 271) üstüne yazdığı renklerle."""
    i = {"gece": 1, "gunduz": 2}[tema]
    out = {ad: r[i] for r in RENKLER for ad in [r[0]]}
    out.update({r[0]: r[i] for r in TEMA_DIGER + TEMA_JETONLARI})
    out.update(ders_renk_jetonlari(tema))
    out.update(TASARIMLAR[tasarim][tema])
    return out


# ---------------------------------------------------------------------------
# ÖLÇEKLER — temadan bağımsız.
# ---------------------------------------------------------------------------

# Yazı boyu. v1'de 21 ayrı değer vardı; eşlemesi `tools/tasarim_envanteri.py`de.
# ★ Taban 11px (v1 "10.5 taban" diyordu ama kodda 8.5/9/9.5/10 vardı). Tek
# istisna `fs-2xs` (10px): YALNIZ grafik ekseni ve dar sayaç — akan metin değil.
YAZI_BOYU: list[tuple[str, str, str]] = [
    ("fs-2xs", "10px", "Yalnız grafik ekseni/sayacı (not dağılımı). Akan metin DEĞİL."),
    ("fs-xs", "11px", "Eyebrow, rozet, tablo başlığı, alan etiketi, blok içi ad."),
    ("fs-sm", "12px", "Meta, ipucu, çip, küçük düğme, ızgara bloğu."),
    ("fs-md", "13px", "İkincil arayüz metni, düğme, not kutusu, liste satırı."),
    ("fs-lg", "14px", "Arayüz metni: alan, bildirim, bölüm açıklaması, büyük düğme."),
    ("fs-base", "15px", "Gövde."),
    ("fs-xl", "18px", "Bölüm başlığı (h2). ★ v2: v1'de gövdeyle aynı 15px'ti."),
    ("fs-2xl", "22px", "Karşılama başlığı; telefonda aracın adı."),
    ("fs-3xl", "25px", "Üst çubukta aracın adı; panel yüzdesi."),
    ("fs-4xl", "29px", "Kurulumda aracın adı (masthead)."),
]

SATIR_ARALIGI: list[tuple[str, str, str]] = [
    ("lh-none", "1", "Tek satırlık sayı ve rozet."),
    ("lh-tight", "1.15", "Büyük başlık."),
    ("lh-snug", "1.3", "Blok içi, kademe kutusu, sıkı liste."),
    ("lh-normal", "1.5", "Not kutusu, açıklama."),
    ("lh-body", "1.6", "Gövde."),
    ("lh-loose", "1.7", "Dipnot ve uzun açıklama."),
]

HARF_ARALIGI: list[tuple[str, str, str]] = [
    ("ls-tight", "-.02em", "Büyük ad ve büyük rakam."),
    ("ls-0", "0", "Gövde."),
    ("ls-wide", ".02em", "Küçük kalın yazı, düğme."),
    ("ls-caps", ".06em", "Kısa BÜYÜK HARF: sekme, rozet, çip."),
    ("ls-label", ".11em", "Alan etiketi, tablo başlığı."),
    ("ls-eyebrow", ".16em", "Eyebrow, gün başlığı."),
]

AILELER: list[tuple[str, str, str]] = [
    # ★★ Faz 133 — Chivo + IBM Plex → Geist + Geist Mono (kullanıcı
    # 12.10.2026, "yeni görsel dil"). İki DEĞİŞKEN yüz (100–900): her ağırlık
    # gerçek, taklit kalın imkânsız; gömülü yazı tipi ~400 KB → ~140 KB.
    ("font-display", '"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
     "Başlık, etiket, düğme, sekme — 500–700. Büyük harfe ZORLANMIYOR."),
    ("font-sans", '"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
     "Gövde — 400/500/600."),
    ("font-mono", '"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace',
     "Ders kodu, CRN, saat, kredi, yüzde — 400/500, tabular-nums."),
]

# Aralık — 2px ızgarası 16'ya kadar, sonra 4'ün katları. `tools/
# tasarim_envanteri.py --denetle` dolgu/boşluk/kenar boşluğunun bu kümede
# olduğunu denetliyor (1px optik ayar ve 0 hariç).
ARALIK: list[tuple[str, str, str]] = [
    ("sp-1", "2px", "Optik ayar, rozet içi."),
    ("sp-2", "4px", "Satır içi en küçük boşluk."),
    ("sp-3", "6px", "Çip/rozet arası."),
    ("sp-4", "8px", "Düğme grubu, sıkı liste."),
    ("sp-5", "10px", "Araç çubuğu."),
    ("sp-6", "12px", "Form alanı arası, not kutusu dolgusu."),
    ("sp-7", "14px", "Kart içi blok arası."),
    ("sp-8", "16px", "Alt blok arası."),
    ("sp-9", "20px", "Kart dolgusu (dikey)."),
    ("sp-10", "24px", "Kart dolgusu (yatay), sayfa kenarı."),
    ("sp-11", "32px", "Bölüm arası, sayfa üstü."),
    ("sp-12", "40px", "Kademe satırları arası."),
    ("sp-13", "56px", "Telefonda alt çubuk yüksekliği."),
    ("sp-14", "80px", "Sayfa sonu."),
]
ARALIK_KUMESI = {0, 1} | {int(v[:-2]) for _, v, _ in ARALIK}

CIZGI: list[tuple[str, str, str]] = [
    ("line-hair", "1px", "İnce hat, kenar."),
    ("line-rule", "2px", "Bölüm cetveli, gün başlığı altı."),
    ("line-accent", "3px", "Başlık altı cetvel, not kutusu sol çizgisi, seçili ray."),
    ("line-strip", "5px", "Izgara bloğunun rol şeridi."),
    ("line-head", "6px", "Panel ve pencere üst çizgisi."),
]

KOSE: list[tuple[str, str, str]] = [
    # ★★ Faz 133 — Şematik'in sıfır köşesi yerine TEK kural: denetim 8,
    # yüzey 12, küçük işaret 6. Karışık değil; her ölçek bir sınıfa ait.
    ("r", "8px", "Düğme, alan, sekme, ızgara bloğu, not kutusu."),
    ("r-lg", "12px", "Kart, pencere, panel."),
    ("r-sm", "6px", "Rozet, çip, ders kodu kutucuğu."),
    ("r-round", "50%", "Yalnız dönen halka."),
]

DENETIM: list[tuple[str, str, str]] = [
    ("hit-min", "24px", "WCAG 2.2 AA 2.5.8 tabanı — her hedef."),
    ("ctl-h", "34px", "Masaüstü düğme yüksekliği."),
    ("hit-touch", "44px", "Telefonda birincil denetim (Apple/Google kılavuzu)."),
    ("hit-touch-sm", "34px", "Telefonda satır içi küçük denetim (kaldır, izle)."),
]

KATMAN: list[tuple[str, str, str]] = [
    ("z-lift", "1", "Üzerine gelinen/vurgulanan blok."),
    ("z-links", "2", "Kademe bağ çizgileri (kutuların üstünde)."),
    ("z-perde", "39", "Telefonda \"Daha\" yaprağının arkasındaki perde (çubuğun hemen altında)."),
    ("z-nav", "40", "Telefonda alt sekme çubuğu."),
    ("z-toast", "60", "Kısa bildirim."),
    ("z-skip", "70", "İçeriğe atla bağlantısı (odakta)."),
]

HAREKET: list[tuple[str, str, str]] = [
    ("dur-fast", ".12s", "Renk/zemin geçişi."),
    ("dur-base", ".18s", "Bildirim girişi."),
    ("dur-spin", ".7s", "Dönen halka."),
    ("ease", "cubic-bezier(.2,.7,.3,1)", "Tek yumuşatma eğrisi."),
]

# Opaklık — bir DURUMU söyler, yazıyı taban altına indirmek için kullanılmaz
# (Faz 54: kapalı adımın açıklaması .5'te 2,0–3,5:1'e düşüyordu; Faz 56:
# blok adı .85'te 3.80:1). Değerler CSS'te yazılı; burada anlamları.
OPAKLIK: list[tuple[str, str, str]] = [
    ("op-disabled", ".45", "Devre dışı düğme (nedeni `title`'da)."),
    ("op-done", ".5", "Tamamlanmış kademe kutusu (üstü çizili + `ok` şerit)."),
    ("op-plan", ".72", "İlerleme ölçeğinde \"bu dönem\" taraması."),
    ("op-link", ".55", "Kademe bağ çizgisi, dinlenmede."),
    ("op-dim", ".22", "Kademe odağında zincir dışı kutular."),
    ("op-link-dim", ".08", "Kademe odağında zincir dışı bağlar."),
]

YERLESIM: list[tuple[str, str, str]] = [
    ("frame", "1720px", "Çerçeve genişliği — bütün görünümlerde aynı (Faz 52)."),
    ("measure", "80ch", "Okuma ölçüsü: düz yazı ~80 karakterde kırılır."),
    ("rail", "216px", "Sol ray genişliği."),
    ("aside", "240px", "Haftalık programın bağlam sütunu."),
]

OLCEKLER = {
    "type": YAZI_BOYU, "leading": SATIR_ARALIGI, "tracking": HARF_ARALIGI,
    "family": AILELER, "spacing": ARALIK, "line": CIZGI, "radius": KOSE,
    "control": DENETIM, "layer": KATMAN, "motion": HAREKET, "layout": YERLESIM,
    "opacity": OPAKLIK,
}


def deger(ad: str) -> str:
    """Temadan bağımsız bir ölçek jetonunun değeri: `deger("fs-xl") → "18px"`."""
    for grup in OLCEKLER.values():
        for a, d, _ in grup:
            if a == ad:
                return d
    raise KeyError(ad)


def coz(metin: str) -> str:
    """Metindeki `var(--ölçek)` başvurularını değerine çevirir.

    Testler için: bir kural `font-size:var(--fs-3xl)` diyorsa "en az 24px"
    iddiası hâlâ ölçülebilir olmalı. Renk jetonlarına DOKUNMUYOR (onlar
    temaya bağlı; tek bir değerleri yok).
    """
    import re

    def bir(m):
        try:
            return deger(m.group(1))
        except KeyError:
            return m.group(0)
    return re.sub(r"var\(--([a-z0-9-]+)\)", bir, metin)


# ---------------------------------------------------------------------------
# CSS üretimi
# ---------------------------------------------------------------------------
def _satirlar(ciftler, girinti="  ") -> str:
    """`--ad:değer;` satırları, satır başına en fazla ~4 bildirim."""
    parca, satir, uzun = [], [], 0
    for ad, deger in ciftler:
        b = f"--{ad}:{deger};"
        if satir and uzun + len(b) > 74:
            parca.append(girinti + " ".join(satir))
            satir, uzun = [], 0
        satir.append(b)
        uzun += len(b) + 1
    if satir:
        parca.append(girinti + " ".join(satir))
    return "\n".join(parca)


def _tema_ciftleri(tema: str) -> list[tuple[str, str]]:
    return list(palet(tema).items())


def css_jetonlari() -> str:
    """Şablondaki `__JETONLAR__` yerine giren dört blok.

    Yapı v1'le AYNI (gece doğar; sistem teması izlenir; `data-theme` iki
    yönde de ezer) — değişen tek şey blokların ELLE yazılmaması.

    ★ `color-scheme` v2'de eklendi. Ölçüldü: gece temasında onay kutusu,
    açılır liste ve kaydırma çubuğu tarayıcının AÇIK çiziminde kalıyordu
    ("yalnız yeri olanlar" kutusu koyu kartın ortasında bembeyaz bir kare).
    """
    olcek = [(ad, deger) for grup in OLCEKLER.values() for ad, deger, _ in grup]
    takma = [(ad, f"var(--{hedef})") for ad, hedef, _ in TAKMA_ADLAR]
    gece = _satirlar(_tema_ciftleri("gece"))
    gunduz4 = _satirlar(_tema_ciftleri("gunduz"), "    ")
    gunduz2 = _satirlar(_tema_ciftleri("gunduz"))
    return (
        "/* ⚙ ÜRETİLDİ — kaynak `src/itucap/tasarim.py`. Buraya elle yazma:\n"
        "   dört blok tek sözlükten geliyor (Faz 56). */\n"
        ":root{\n  color-scheme:dark;\n"
        + _satirlar(olcek) + "\n" + gece + "\n" + _satirlar(takma) + "\n}\n"
        ':root:not([data-theme="dark"]){\n'
        "  @media (prefers-color-scheme:light){\n    color-scheme:light;\n"
        + gunduz4 + "\n  }\n}\n"
        ':root[data-theme="light"]{\n  color-scheme:light;\n'
        + gunduz2 + "\n}"
    )


# Yükleme ekranının kullandığı renkler (site): temanın tamamı yükleyicinin
# arkasında iniyor (Faz 201), ekranın kendisi seçili temanın renginde açılsın.
YUKLEYICI_JETONLARI = ("ground", "surface", "surface-2", "border", "ink", "ink-2", "ink-3", "seal",
                       "on-seal", "levha", "levha-ink", "hucre", "anadal")


def css_tasarimlar(yalniz: tuple[str, ...] | None = None) -> str:
    """Temaların jetonları (Faz 271) — yapı `css_jetonlari` ile aynı: gece
    doğar, sistem teması izlenir, `data-theme` iki yönde de ezer.

    `yalniz`: yalnız bu renkler (yükleme ekranı), ölçek ve yazı tipi olmadan."""
    kok = ':root:not([data-tasarim="klasik"])'
    out = [] if yalniz else [f"{kok}{{\n{_satirlar(TASARIM_OLCEK.items())}\n}}"]
    for kimlik, t in TASARIMLAR.items():
        if not t["gece"]:
            continue
        assert t["gece"].keys() == t["gunduz"].keys(), kimlik
        gece, gunduz = ([(a, d) for a, d in t[k].items() if not yalniz or a in yalniz]
                        for k in ("gece", "gunduz"))
        kok = f':root[data-tasarim="{kimlik}"]'
        ortak = [] if yalniz else list(t["ortak"].items())
        out.append(
            f"{kok}{{\n{_satirlar(ortak + gece)}\n}}\n"
            f'{kok}:not([data-theme="dark"]){{\n  @media (prefers-color-scheme:light){{\n'
            f"{_satirlar(gunduz, '    ')}\n  }}\n}}\n"
            f'{kok}[data-theme="light"]{{\n{_satirlar(gunduz)}\n}}')
    return "@media screen{\n" + "\n".join(out) + "\n}"


def tasarim_ozeti() -> list[dict]:
    """Tema penceresinin ve tarayıcı çubuğunun bildiği: ad, tanım, örnek
    resmin renkleri (iki düzende)."""
    ornek = ("ground", "desen", "ust", "ust-ink", "levha", "levha-ink", "vurgu", "vurgu-ink",
             "nokta", "hucre", "ink", "border-strong", "anadal", "anadal-soft", "cap", "cap-soft")
    return [{"id": k, "ad": t["ad"], "tanim": t["tanim"],
             **{tema: {a: palet(tema, k)[a] for a in ornek} for tema in ("gece", "gunduz")}}
            for k, t in TASARIMLAR.items()]


def css_kagit() -> str:
    """`@media print` içindeki `:root{…}` — kâğıt HER ZAMAN gündüz paleti."""
    ciftler = _tema_ciftleri("gunduz")
    ciftler = [(a, "none" if a.startswith("shadow") else d) for a, d in ciftler]
    ciftler += [(a, d) for a, d, _ in KAGIT_EK]
    return ":root{\n  color-scheme:light;\n" + _satirlar(ciftler) + "}"


# ---------------------------------------------------------------------------
# Tasarım sistemi dışa aktarımı (Design System artifact'ının tokens.json'u)
# ---------------------------------------------------------------------------
def jetonlar_json() -> dict:
    """Design System artifact biçiminde jetonlar — `tools/tasarim_sistemi.py`."""
    renk = [{"name": ad, "value": {"dark": g, "light": lgt}, "usage": not_}
            for ad, g, lgt, not_ in RENKLER + TEMA_JETONLARI]
    renk += [{"name": ad, "value": f"{{{hedef}}}", "usage": not_}
             for ad, hedef, not_ in TAKMA_ADLAR]
    renk.append({"name": "scrim", "value": {"dark": TEMA_DIGER[0][1],
                                            "light": TEMA_DIGER[0][2]},
                 "usage": TEMA_DIGER[0][3]})
    renk += [{"name": a, "value": d, "usage": n} for a, d, n in KAGIT_EK]

    def grup(liste):
        return {"tokens": [{"name": a, "value": d, "usage": n} for a, d, n in liste]}

    rol = {
        # (ad, aile, boy, satır, ağırlık, harf aralığı, büyük harf)
        "Başlık": [
            ("t-display", "display", "fs-4xl", "lh-tight", 900, "ls-tight", True),
            ("t-appname", "display", "fs-3xl", "lh-tight", 900, "ls-tight", True),
            ("t-title", "display", "fs-2xl", "lh-tight", 800, "ls-0", True),
            ("t-heading", "display", "fs-xl", "lh-tight", 800, "ls-wide", True),
            ("t-eyebrow", "display", "fs-xs", "lh-none", 700, "ls-eyebrow", True),
            ("t-tab", "display", "fs-xs", "lh-none", 600, "ls-caps", True),
            ("t-button", "display", "fs-md", "lh-none", 600, "ls-wide", False),
            ("t-tag", "display", "fs-xs", "lh-none", 700, "ls-caps", True),
        ],
        "Metin": [
            ("t-body", "sans", "fs-base", "lh-body", 400, "ls-0", False),
            ("t-ui", "sans", "fs-lg", "lh-normal", 400, "ls-0", False),
            ("t-small", "sans", "fs-md", "lh-normal", 400, "ls-0", False),
            ("t-caption", "sans", "fs-sm", "lh-normal", 400, "ls-0", False),
            ("t-label", "sans", "fs-xs", "lh-none", 600, "ls-label", True),
        ],
        "Sayı": [
            ("t-figure", "mono", "fs-3xl", "lh-none", 600, "ls-tight", False),
            ("t-code", "mono", "fs-md", "lh-snug", 600, "ls-0", False),
            ("t-meta", "mono", "fs-sm", "lh-snug", 400, "ls-0", False),
        ],
    }
    deger = {a: d for grp in OLCEKLER.values() for a, d, _ in grp}
    gruplar = []
    for ad, stiller in rol.items():
        gruplar.append({"name": ad, "family": stiller[0][1], "styles": [{
            "name": s[0], "family": s[1], "fontSize": deger[s[2]],
            "lineHeight": deger[s[3]], "fontWeight": s[4],
            "letterSpacing": deger[s[5]],
            "usage": (f"--{s[2]} · --{s[3]} · --{s[5]}"
                      + (" · BÜYÜK HARF CSS'te (text-transform), metin cümle "
                         "düzeninde yazılır" if s[6] else "")),
        } for s in stiller]})
    return {
        "name": "İTÜ DEPAR v3", "version": 3,
        "color": {"themes": [{"id": "dark", "name": "Gece"},
                             {"id": "light", "name": "Gündüz"}],
                  "tokens": renk},
        "type": {
            "fonts": [
                {"family": "Geist", "file": "fonts/Geist-Variable.woff2", "weight": "100 900"},
                {"family": "Geist Mono", "file": "fonts/GeistMono-Variable.woff2",
                 "weight": "100 900"},
            ],
            "families": {"display": AILELER[0][1], "sans": AILELER[1][1],
                         "mono": AILELER[2][1]},
            "groups": gruplar,
        },
        "spacing": grup(ARALIK),
        "radius": grup(KOSE),
        "shadow": {"tokens": [
            {"name": a, "value": {"dark": g, "light": lgt}, "usage": n}
            for a, g, lgt, n in TEMA_DIGER[1:]]},
        "fontSize": grup(YAZI_BOYU),
        "lineHeight": grup(SATIR_ARALIGI),
        "letterSpacing": grup(HARF_ARALIGI),
        "border": grup(CIZGI),
        "size": grup(DENETIM + YERLESIM),
        "zIndex": grup(KATMAN),
        "opacity": grup(OPAKLIK),
    }
