"""Faz 201 — stil.css'in sınırdan sonraki kısmı yükleyicinin arkasında."""
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))

import site_kur  # noqa: E402
from itucap import ui as UI  # noqa: E402


def _kabuk():
    return site_kur.kabuk(UI)


def test_sinir_stil_dosyasinda_tek():
    css = (KOK / "src" / "itucap" / "arayuz" / "stil.css").read_text(encoding="utf-8")
    assert css.count(site_kur.CSS_ERTELE_SINIRI) == 1


def test_ertelenen_stil_yukleyicinin_arkasinda_ve_icerikten_once():
    h = _kabuk()
    yuk, ert = h.index('id="yukleniyor"'), h.index('<style id="ertelenmisStil">')
    assert yuk < ert < h.index("</main>")
    assert site_kur.CSS_ERTELE_SINIRI not in h
    # Sınırın ilk kuralı yükleyiciden önce değil, sonra.
    assert h.index(".kgliste{") > ert


def test_butce_payi():
    """Bütçe 150 KB (Faz 52); erteleme sonrası en az 10 KB pay kalmalı."""
    h = _kabuk()
    once = h[:h.index('id="yukleniyor"')]
    assert len(once.encode("utf-8")) < 140_000


def test_sirasi_korunuyor():
    """Ertelenen kurallar özgün sırada ve eksiksiz."""
    import re
    css = (KOK / "src" / "itucap" / "arayuz" / "stil.css").read_text(encoding="utf-8")
    kuyruk = css[css.index(site_kur.CSS_ERTELE_SINIRI) + len(site_kur.CSS_ERTELE_SINIRI):]
    kuyruk = re.sub(r"/\*.*?\*/", "", kuyruk, flags=re.S)
    h = _kabuk()
    i = h.index('<style id="ertelenmisStil">')
    ertelenen = h[i:h.index("</style>", i)]
    sec = re.findall(r"^([.#][\w-]+)\{", kuyruk, re.M)[:60]
    assert len(sec) > 20
    konum = [ertelenen.find(s + "{") for s in sec]
    assert all(k >= 0 for k in konum) and konum == sorted(konum)


def test_sinirsiz_html_degismez():
    assert site_kur._css_ertele("<style>a{}</style>") == ("<style>a{}</style>", "")
