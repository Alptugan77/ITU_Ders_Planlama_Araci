"""Faz 141 — program özeti yan sütunu ve telefonda "Yararlı bağlantılar".

Denetim (02.12.2026) I1 ve I9:

* yan sütunda kredi toplamının altında ~40 satır küçük gri metin vardı;
  zorluk kırılımı dört satır sürüyor, "Dönemi hafifletmek için" her öneride
  aynı cümleyi tekrar ediyordu;
* telefonda "İTÜ Helper (önşart zinciri, program oluşturucu)" satır ortasında
  kırılıyordu: "(" bir satırda, bağlantılar ötekinde.
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def _fn(ad):
    i = K.index(f"function {ad}(")
    return K[i:K.index("\n}\n", i)]


def test_ZORLUK_kirilim_katli_metin_sirasi_ayni():
    f = _fn("zorlukOzeti")
    assert '<details class="zorlukay"><summary' in f
    # Başlık özet satırında, kırılım katlı bölümde; uyarı katın DIŞINDA.
    assert f.index("tahmini dönem zorluğu") < f.index("</summary>") < f.index("ders ortalaması")
    assert f.index("</details>") < f.index('class="yogun"')


def test_HAFIFLET_ortak_cumle_bir_kez():
    f = _fn("hafifletmeOnerisi")
    i = f.rindex('class="hafiflet"')
    blok = f[i:]
    assert blok.count("sonraki dönemlere kalır") == 1
    assert blok.index("sonraki dönemlere kalır") < blok.index("adaylar.map")
    assert 'class="hafifsatir"' in blok and 'data-hafiflet=' in blok


def test_BAGLANTILAR_parantezsiz_ve_telefonda_liste():
    i = K.index('<div class="yararli">')
    blok = K[i:K.index("</div>`;", i)]
    assert "(${disLink" not in blok and '"önşart zinciri"' not in blok
    assert '"İTÜ Helper önşart zinciri"' in blok and '"İTÜ Helper program oluşturucu"' in blok
    j = K.index(".kaynaklar .baglar{display:flex")
    assert K[K.rindex("@media", 0, j):].startswith("@media (max-width:700px){")
    assert ".kaynaklar .baglar .ayrac{display:none}" in K


def test_CSS_yeni_kurallar_yalniz_jeton():
    satirlar = [ln for ln in K.splitlines()
                if re.match(r"\s*\.(hafifsatir|hafiflet \.hafifnot|ozetzorluk \.zorlukay|kaynaklar \.(baglar|yararli))", ln)]
    assert len(satirlar) >= 6, satirlar
    assert not any(re.search(r"\d+px", ln) for ln in satirlar), satirlar


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    for ad, vp, mob in (("masa", {"width": 1440, "height": 900}, False),
                        ("tel", {"width": 390, "height": 844}, True)):
        c = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob); pg = c.new_page()
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        z = pg.evaluate("""() => { const d = document.querySelector('#schedSummary .zorlukay');
          const ozet = document.querySelector('#schedSummary .ozetzorluk');
          return {var: !!d, acik: d && d.open, h: d && d.getBoundingClientRect().height,
                  metin: ozet.textContent.replace(/\\s+/g, ' ').trim()}; }""")
        pg.click("#schedSummary .zorlukay>summary"); pg.wait_for_timeout(150)
        z["hAcik"] = pg.evaluate("() => document.querySelector('#schedSummary .zorlukay').getBoundingClientRect().height")
        bag = pg.evaluate("""() => [...document.querySelectorAll('#kaynaklar .yararli a.dislink')].map(a => {
          const r = a.getBoundingClientRect(); return {t: a.textContent.trim(), h: Math.round(r.height),
            sag: r.right <= document.documentElement.clientWidth + 1}; })""")
        print(ad.upper() + ":" + json.dumps({"z": z, "bag": bag}))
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
    for ad in ("MASA", "TEL"):
        o = json.loads(c[ad])
        z = o["z"]
        # Kapalı gelir, tek satır; açılınca büyür. Metin eskisiyle aynı başlıyor.
        assert z["var"] and not z["acik"] and z["hAcik"] > z["h"] * 1.5, z
        assert z["metin"].startswith("tahmini dönem zorluğu 6.4/10 (zor) · 8 ders, 40 AKTS · "), z
        adlar = [b["t"].rstrip("↗ ").strip() for b in o["bag"]]
        assert "İTÜ Helper önşart zinciri" in " ".join(adlar), adlar
        assert all(b["sag"] for b in o["bag"]), o["bag"]
    # Telefonda her bağlantı 44px dokunma hedefi (Faz 130 kuralı korunuyor).
    assert all(b["h"] >= 44 for b in json.loads(c["TEL"])["bag"]), c["TEL"]
