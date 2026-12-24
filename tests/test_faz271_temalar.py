"""Faz 271 — tema seçimi (Arı varsayılan) ve temaların kuralları."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import student as ST
from itucap import tasarim as T
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
JS = UI.uygulama_js()
TEMA = UI.tema_css()


def test_JETONLAR_iki_duzende_ayni_ve_klasikte_tanimli():
    """Eksik jeton öteki düzenin rengini gösterir; tanımsız jeton hiçbir şeyi."""
    assert T.TASARIM_VARSAYILAN == "ari"                    # kullanıcı 24.12.2026
    assert not T.TASARIMLAR["klasik"]["gece"]
    for ad, t in T.TASARIMLAR.items():
        assert t["gece"].keys() == t["gunduz"].keys(), ad
        assert t["gece"].keys() <= T.palet("gece").keys(), ad
        assert T.palet("gece", ad).keys() == T.palet("gece").keys()


def test_KONTRAST_her_temada():
    import kontrast_olcumu as K
    import ton_merdiveni as M

    P = K.palet()
    assert len(P) == 2 * len(T.TASARIMLAR)
    kotu = K.olc(P)
    assert not kotu, "taban altında: " + " · ".join(f"{t} {fg}/{bg} {o:.2f}<{tb}" for t, fg, bg, o, tb, _ in kotu)
    yazi, zemin, _adim = M.olc(M.MERDIVEN)
    assert yazi >= M.YAZI_TABANI and zemin >= M.ZEMIN_TABANI


def test_KAGIT_ve_KLASIK_etkilenmiyor():
    """Tema kuralları yalnız ekranda ve yalnız kendi temasında."""
    css = re.sub(r"/\*.*?\*/", "", TEMA.replace("__TASARIM_JETONLARI__", T.css_tasarimlar()), flags=re.S)
    derinlik, bas, dis = 0, 0, []
    for i, c in enumerate(css):
        if c == "{":
            if derinlik == 0:
                dis.append(css[bas:i].strip())
            derinlik += 1
        elif c == "}":
            derinlik -= 1
            bas = i + 1
    assert derinlik == 0
    assert all(s == "@media screen" or s.startswith((".temakart", ".temaduzen", ".temanot")) for s in dis), dis
    # Ekran bloklarının içindeki her kural bir temaya bağlı.
    for s in re.findall(r"(?m)^(:root[^{]*)\{", css):
        assert re.match(r':root(\[data-tasarim="(?!klasik)\w+"\]|:not\(\[data-tasarim="klasik"\]\))', s), s


def test_SAYFA_varsayilanla_aciliyor_secim_boyamadan_once():
    h = UI.render({})
    assert '<html lang="tr" data-tasarim="ari">' in h
    betik = re.search(r"<script>try\{var k=.*?</script>", h).group(0)
    assert h.index(betik) < h.index("<style>")
    assert f"/^({'|'.join(T.TASARIMLAR)})$/.test(g)" in betik and '"itucap.tasarim"' in betik
    assert "__TASARIM" not in h


def test_SECIM_yedege_ve_sunucuya_giriyor():
    assert "tasarim" in ST.YEREL_ANAHTARLAR
    assert '"tasarim"' in re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[(.*?)\];", JS, re.S).group(1)
    assert "if(s.has(\"tasarim\")) tasarimUygula(" in JS


def test_SITEDE_yazi_tipleri_ayri_dosya():
    """Gömülü olsalardı herkes bütün temaların yüzünü indirirdi."""
    import site_kur
    h = site_kur.kabuk(UI)
    assert "data:font/woff2" not in h
    for dosya, *_ in UI._FONT_YUZLERI:
        assert f"url(fonts/{dosya})" in h
    yuz = site_kur.varsayilan_yuzler()
    assert yuz and yuz < {y[0] for y in UI._FONT_YUZLERI}
    assert not any(y.startswith("Geist") for y in yuz)
    # Yükleme ekranı seçili temanın renginde.
    once = h[:h.index('id="yukleniyor"')]
    assert T.TASARIMLAR["ari"]["gunduz"]["ink"] in once
    assert '"arayuz/tema/*.css"' in (KOK / "pyproject.toml").read_text(encoding="utf-8")


def test_CEVIRI():
    tam = ceviri.paket()["tam"]
    for t in T.TASARIMLAR.values():
        assert t["tanim"] in tam, t["tanim"]
    assert tam["Klasik"] == "Classic"


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
out = {}
OKU = '''() => { const k = document.documentElement, g = s => getComputedStyle(document.querySelector(s));
  return {tasarim: k.getAttribute('data-tasarim'), duzen: k.getAttribute('data-theme'), ust: g('header').backgroundColor,
    yazi: g('body').fontFamily.split(',')[0], cizim: document.querySelectorAll('#panels .cizim svg').length,
    renk: [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.content)}; }'''
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, color_scheme="light")
    t = c.new_page(); t.on("pageerror", lambda e: hata.append(str(e)))
    t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(600)
    out["ilk"] = t.evaluate(OKU)
    t.tap("#ustMenuBtn"); t.tap("#theme")
    out["kartlar"] = t.eval_on_selector_all("#temaKartlar .temakart", "l => l.map(e => [e.dataset.tema, e.getAttribute('aria-pressed')])")
    out["duzenBoy"] = t.eval_on_selector_all("#temaDuzen button", "l => Math.min(...l.map(e => e.getBoundingClientRect().height))")
    t.tap("#temaKartlar [data-tema='klasik']"); out["klasik"] = t.evaluate(OKU)
    out["odak"] = t.evaluate("document.activeElement.dataset.tema")
    out["olcek"] = t.evaluate("[document.querySelectorAll('#panels .meter').length, getComputedStyle(document.querySelector('#panels .meter')).display]")
    t.tap("#temaDuzen [data-duzen='dark']"); out["koyu"] = t.evaluate(OKU)
    t.wait_for_timeout(400)                                             # sunucuya kayıt
    # Yeni sekme: seçim boyamadan önce yerinde.
    y = c.new_page(); y.add_init_script("document.addEventListener('DOMContentLoaded', () => { window.ILK = document.documentElement.getAttribute('data-tasarim'); })")
    y.goto(adres, wait_until="networkidle"); out["yeniSekme"] = [y.evaluate("ILK"), y.evaluate(OKU)]
    y.evaluate("tasarimSec('ari'); duzenSec('')"); out["donus"] = y.evaluate(OKU); y.wait_for_timeout(300)
    # Bozuk kayıt varsayılana düşer.
    y.evaluate("localStorage.setItem('itucap.tasarim', 'yok')"); y.reload(wait_until="networkidle"); out["bozuk"] = y.evaluate(OKU)["tasarim"]
    # Kâğıt her temada aynı.
    y.evaluate("tasarimSec('ari')"); y.emulate_media(media="print")
    KAGIT = "(() => { const g = getComputedStyle(document.documentElement); return ['--ground', '--ink', '--seal', '--anadal', '--font-sans', '--fs-base', '--r'].map(a => g.getPropertyValue(a).trim()); })()"
    a = y.evaluate(KAGIT); y.evaluate("tasarimUygula('klasik')"); out["kagit"] = [a, y.evaluate(KAGIT)]
    y.emulate_media(media="screen")
    # Yan taşma yok, sayılar kartla aynı.
    y.evaluate("tasarimSec('ari'); gorunumAc('panels')"); y.wait_for_timeout(200)
    out["tasma"] = y.evaluate("document.documentElement.scrollWidth")
    out["sayilar"] = y.evaluate('''() => DATA.panels.map(p => { const k = document.querySelector('#panels .panel[data-role="' + p.role + '"] .cizim');
        const n = s => k.querySelectorAll('svg ' + s).length; return [n('.cz-tamam') === p.slotsDone, n('*') === p.slotsTotal]; })''')
    y.evaluate("DIL = 'en'; dilUygula()"); y.evaluate("temaPenceresi()"); y.wait_for_timeout(500)
    out["ingilizce"] = y.inner_text("#temaDlg")
    out["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(out, ensure_ascii=False))
"""


def test_CANLI_secim():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    o = json.loads(r.stdout.strip().splitlines()[-1])
    assert o["hata"] == []

    def rgb(h):
        return "rgb(" + ", ".join(str(int(h[i:i + 2], 16)) for i in (1, 3, 5)) + ")"
    ari, gun = T.TASARIMLAR["ari"]["gunduz"], T.palet("gunduz")
    assert o["ilk"]["tasarim"] == "ari" and o["ilk"]["ust"] == rgb(ari["ust"])
    assert o["ilk"]["yazi"].strip('"') == "Figtree" and o["ilk"]["cizim"] > 0
    assert o["ilk"]["renk"] == [ari["ust"], T.TASARIMLAR["ari"]["gece"]["ust"]]
    assert o["kartlar"] == [[k, str(k == "ari").lower()] for k in T.TASARIMLAR]
    assert o["duzenBoy"] >= 34
    assert o["klasik"]["tasarim"] == "klasik" and o["klasik"]["cizim"] == 0 and o["odak"] == "klasik"
    assert o["klasik"]["yazi"].strip('"') == "Geist" and o["klasik"]["renk"][0] == gun["ground"]
    assert o["olcek"][0] > 0 and o["olcek"][1] != "none"
    assert o["koyu"]["duzen"] == "dark" and set(o["koyu"]["renk"]) == {T.palet("gece")["ground"]}
    ilk, sonra = o["yeniSekme"]
    assert ilk == "klasik" and sonra["tasarim"] == "klasik" and sonra["duzen"] == "dark"
    assert o["donus"]["tasarim"] == "ari" and o["donus"]["duzen"] is None
    assert o["bozuk"] == "ari"
    assert o["kagit"][0] == o["kagit"][1]
    assert o["tasma"] <= 390
    assert all(all(s) for s in o["sayilar"]), o["sayilar"]
    for s in ("Theme", "Light or dark", "Automatic", "Classic", "Bee: honey and honeycomb", "Done"):
        assert s in o["ingilizce"], o["ingilizce"]
