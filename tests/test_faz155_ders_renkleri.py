"""Faz 155 — ders renkleri: her derse ayrı renk, programa ayrı aile.

Kullanıcı (03.12.2026): *"can you also change the course colors or add a
feature to change them and can you look into how to color them according to
which major or minor they are from"* ve *"can you use another system than
shading to show different courses maybe coloring them by hot or cold colors
to differentiate the majors"*.

* Varsayılan "ders" kipi: her ders kendi tonunda; anadal soğuk, ÇAP sıcak,
  yandal mor aileden.
* "Renkler" penceresi: eski görünüme (program başına tek renk) dönmek ve
  her programın ailesini seçmek; iki program aynı aileyi alamaz.
* Lejant program adıyla ("HTAE anadal").
"""
import colorsys
import itertools
import json
import pathlib
import subprocess
import sys
import tempfile

import pytest

from itucap import tasarim as T
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = pathlib.Path(UI.__file__).read_text(encoding="utf-8")
sys.path.insert(0, str(KOK / "tools"))
import ton_merdiveni as M  # noqa: E402


def test_AILELER_ayrik_ve_kirmizi_lacivert_yok():
    tonlar = {a: [h for h, *_ in t] for a, (_, t) in T.DERS_AILELERI.items()}
    assert set(tonlar) == {"soguk", "sicak", "mor"}
    assert all(140 <= h <= 250 for h in tonlar["soguk"])
    assert all(5 <= h <= 90 for h in tonlar["sicak"])
    # Kullanıcı (03.12.2026, "some colors look wierd" → "geo 351 blg 252"):
    # nane yeşili (≈170°) ve zeytin/hardal (≈105°) tuhaf duruyordu; çıkarıldı.
    assert not any(160 <= h <= 180 for h in tonlar["soguk"])
    assert not any(95 <= h <= 130 for h in tonlar["sicak"])
    assert all(280 <= h <= 350 for h in tonlar["mor"])      # lacivert (yapı) yok
    assert T.DERS_AILE_VARSAYILAN == {"ANADAL": "soguk", "CAP": "sicak", "YANDAL": "mor"}


@pytest.mark.parametrize("tema", ["gece", "gunduz"])
def test_HER_RENK_OLCULDU(tema):
    """Her ton: blok yazısı Faz 40 merdiveninin BÜTÜN basamaklarında ≥4.5,
    blok boş hücreden ayrılıyor, şerit/yazı kart üstünde ≥4.5."""
    P = T.palet(tema)
    c = M.hex2rgb
    for aile, (_, tonlar) in T.DERS_AILELERI.items():
        for n, _ in enumerate(tonlar):
            acc, soft, ink = (P[f"dr-{aile}-{n}{e}"] for e in ("", "-soft", "-ink"))
            hed = {"ground": P["ground"], "accent": acc, "soft": soft}
            for h, p in M.MERDIVEN:
                blok = M.karistir(soft, hed[h], p)
                assert M.kontrast(blok, c(ink)) >= 4.5, (tema, aile, n, h, p)
                assert M.dE(blok, c(P["ground"])) >= 0.035, (tema, aile, n, h, p)
            assert M.kontrast(c(ink), c(P["ground"])) >= 4.5      # çevrimiçi blok
            assert M.kontrast(c(acc), c(P["surface"])) >= 4.5
            assert M.kontrast(c(acc), c(soft)) >= 4.5
        # Aile içinde iki ders AYIRT EDİLEBİLİR. Kullanıcı ilk sürüme "colors
        # are too similar" dedi (en az ΔE 0.017 idi); zemin iki katta ve
        # atama sırasında: her çift ≥0.03, ilk iki ders ≥0.05.
        zem = [c(P[f"dr-{aile}-{n}-soft"]) for n in range(len(tonlar))]
        assert min(M.dE(a, b) for a, b in itertools.combinations(zem, 2)) >= 0.03, (tema, aile)
        assert min(M.dE(a, b) for a, b in itertools.combinations(zem[:2], 2)) >= 0.05, (tema, aile)


def test_JETONLAR_CSSte_ve_JSte():
    assert "--dr-soguk-0:" in T.css_jetonlari() and "--dr-mor-2-ink:" in T.css_jetonlari()
    assert "const DERS_AILELERI = __DERS_AILELERI__;" in K
    assert ":root[data-aile-anadal=\"sicak\"]{--anadal:var(--dr-sicak-1);" in K
    # Anadal başka aileye geçse de başarı rengi yeşilde kalıyor.
    assert "--ok:var(--dr-soguk-1)" in K
    assert 'id="renkDlg"' in K and "function renkPenceresi()" in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
BLOK = """() => { const cv = document.createElement('canvas').getContext('2d');
  const rgb = c => { cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
  return [...document.querySelectorAll('#grid .blk[data-course]')].map(b =>
    [b.dataset.course, b.dataset.role, rgb(getComputedStyle(b).getPropertyValue('--accent').trim()), b.dataset.dr || '', b.getAttribute('style') || '']); }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 1440, "height": 1000})
    pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("DERS:" + json.dumps(pg.evaluate(BLOK)))
    print("LEJANT:" + json.dumps(pg.evaluate("() => document.querySelector('.ozetlejant').innerText")))
    pg.click("#renkAyarBtn"); pg.wait_for_timeout(200)
    pg.click('#renkAileler button[data-rol="ANADAL"][data-aile="sicak"]'); pg.wait_for_timeout(300)
    print("TAKAS:" + json.dumps([pg.evaluate("() => localStorage.getItem('itucap.dersRenk')"), pg.evaluate(BLOK)]))
    pg.click('#renkKip button[data-kip="program"]'); pg.wait_for_timeout(300)
    pg.click('#renkDlg [data-close]'); pg.wait_for_timeout(200)
    print("PROGRAM:" + json.dumps(pg.evaluate(BLOK)))
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(800)
    print("KALICI:" + json.dumps(pg.evaluate("() => [document.documentElement.getAttribute('data-renk-kip'), document.documentElement.getAttribute('data-aile-anadal')]")))
    c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]

    def ton(rgb):
        r, g, b_ = (int(x) for x in rgb[rgb.index("(") + 1:rgb.index(")")].split(",")[:3])
        h, _, _ = colorsys.rgb_to_hls(r / 255, g / 255, b_ / 255)
        return h * 360

    ders = json.loads(c["DERS"])
    rol = {}
    for kod, r_, zemin, dr, ton_ in ders:
        rol.setdefault(r_, {})[kod] = (zemin, dr, ton_)
    anadal, cap = rol["ANADAL"], rol["CAP"]
    # Her ders kendi tonunda: aynı roldeki farklı dersler farklı renk (şerit;
    # çevrimiçi bloğun zemini bilerek saydam).
    # Ailedeki tonlar önce dolar (anadal 5 ton, ÇAP 4); fazlası bir açıklık
    # basamağıyla ayrılır — iki ders aynı renk + aynı açıklıkta olmaz.
    for grup, n in ((anadal, 5), (cap, 4)):
        assert len({d for _, d, _ in grup.values()}) == min(len(grup), n) >= 2, grup
        assert len({(d, t) for _, d, t in grup.values()}) == len(grup), grup
    # Aile: anadal soğuk (yeşil-mavi), ÇAP sıcak (gül-turuncu-altın).
    assert all(100 <= ton(z) <= 215 for z, _, _ in anadal.values()), anadal
    # Gül tonu (OKLCH 10°) HLS'de 350° civarına düşüyor: sıfırın iki yanı.
    assert all(ton(z) >= 330 or ton(z) <= 70 for z, _, _ in cap.values()), cap
    assert all(d.startswith("soguk-") for _, d, _ in anadal.values())
    # Lejant program adıyla.
    assert "HTAE anadal" in json.loads(c["LEJANT"]).replace("\n", " ")
    # Anadal'a sıcak seçilince ÇAP soğuğa geçiyor (aynı aile iki programda yok).
    kayit, takas = json.loads(c["TAKAS"])
    assert json.loads(kayit)["aile"] == {"ANADAL": "sicak", "CAP": "soguk", "YANDAL": "mor"}
    assert all(s.startswith("sicak-") for _, r_, _, s, _ in takas if r_ == "ANADAL")
    assert all(s.startswith("soguk-") for _, r_, _, s, _ in takas if r_ == "CAP")
    # Program kipi: satır içi renk yok, yalnız Faz 40 tonları.
    assert all(d == "" for _, _, _, d, _ in json.loads(c["PROGRAM"]))
    # Seçim yeniden yüklemede kalıyor.
    assert json.loads(c["KALICI"]) == ["program", "sicak"]


def test_SITE_CSS_yorumlari_atiliyor():
    """Faz 155 renk kuralları yükleyiciden önceki bayt bütçesini (Faz 52)
    aştırdı; sitede `<head>` CSS yorumları atılıyor (~55 KB). Kaynakta
    duruyorlar; CSS dizgelerinde `/*` olmadığı için kesim güvenli."""
    import re as _re
    import site_kur
    h = site_kur.kabuk(UI)
    css = h[h.index("<style>"):h.index("</style>")]
    assert "/*" not in css and "[data-dr=\"soguk-0\"]" in css
    kaynak_css = K[K.index("<style>", K.index('_TEMPLATE = r"""')):]
    kaynak_css = kaynak_css[:kaynak_css.index("</style>")]
    # Her yorum kapanıyor ve yorumsuz CSS'teki hiçbir dizgede yorum işareti
    # yok: en kısa eşleşme bir dizgeyi bölmüyor.
    assert kaynak_css.count("/*") == kaynak_css.count("*/")
    yorumsuz = _re.sub(r"/\*.*?\*/", "", kaynak_css, flags=_re.S)
    assert not [s for s in _re.findall(r'"[^"\n]*"', yorumsuz) if "/*" in s or "*/" in s]
