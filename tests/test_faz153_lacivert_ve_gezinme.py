"""Faz 153 — İTÜ laciverti ve telefonda gezinme.

Kullanıcı (03.12.2026): *"can you look into the theme and colors also make it
easier to navigate in phones and improve ui and ux"*; karar kartında
"ITÜ navy accent"i seçti.

* Yapı rengi (`seal`) siyah/beyaz yerine lacivert (gündüz) ve açık mavi
  (gece). Veri renkleri değişmedi.
* Ray ve alt çubuk simgeli; sayılar simgenin köşesinde rozet.
* "Daha" yaprağı: arkada perde, perdeye dokununca ve Esc ile kapanıyor,
  satırlar yukarıdan aşağı doğal sırada, en çok 5 sütun.
* Bulunduğun bölüm "Daha" altındaysa "Daha" seçili görünüyor.
"""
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


def _renk(ad):
    return next((g, d) for t, g, d, _ in T.RENKLER if t == ad)


def test_YAPI_rengi_lacivert_veri_renkleri_ayni():
    gece, gunduz = _renk("seal")
    assert (gece, gunduz) == ("#9EBBF2", "#1D4A8C")
    # Seçili zemin aynı aileden; yazı rengiyle (ink) artık aynı değil.
    assert _renk("seal")[1] != _renk("ink")[1]
    # Veri renkleri Faz 133'teki gibi.
    assert _renk("anadal") == ("#6FCDB3", "#0A6B58")
    assert _renk("cap") == ("#E3AE6C", "#8A5210")
    # Faz 155: yandal maviden mora geçti (kullanıcı: program ailesi).
    assert _renk("yandal") == ("#C1ABED", "#634E87")


def test_KONTRAST_ve_MERDIVEN_tabanlari():
    for arac in ("kontrast_olcumu.py", "ton_merdiveni.py"):
        r = subprocess.run([sys.executable, str(KOK / "tools" / arac)],
                           capture_output=True, text=True, timeout=120)
        assert r.returncode == 0 and "✅" in r.stdout, (arac, r.stdout[-800:])


def test_SIMGE_laciverte_uretildi():
    svg = (KOK / "src" / "itucap" / "simge" / "favicon.svg").read_text()
    assert 'fill="#1D4A8C"' in svg and "#26262B" not in svg


def test_RAY_SIMGELERI_ve_LISANS():
    i = K.index("const RAY_SIMGE = {")
    blok = K[i:K.index("};", i)]
    for id_ in ("schedSection", "candSection", "blockSection", "panels",
                "roadmapSection", "setupbar", "yardimSection", "daha"):
        assert f"  {id_}: \"M" in blok, id_
    # MIT bildirimi simgelerle birlikte sayfada.
    onu = K[K.rindex("/*", 0, i):i]
    assert "Copyright (c) 2023 Phosphor Icons" in onu and "MIT License" in onu
    assert 'aria-hidden="true" focusable="false"' in K


def test_DAHA_perde_ve_esc():
    assert "function dahaKapat(odakla)" in K
    assert 'ev.key === "Escape" && dahaKapat(true)' in K
    assert 'perde.addEventListener("click", () => dahaKapat(true))' in K
    assert 'toggleAttribute("data-icinde"' in K


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
DURUM = """() => { const n = document.querySelector('#secnav'), p = document.querySelector('#rayPerde');
  const alt = [...n.querySelectorAll('a[data-alt]')].map(a => { const r = a.getBoundingClientRect();
    return [a.dataset.gorunum, Math.round(r.top), Math.round(r.left), r.width > 0]; });
  const s = n.querySelector('a .raysimge').getBoundingClientRect();
  return {acik: n.hasAttribute('data-acik'), perde: !!p && getComputedStyle(p).display !== 'none',
          alt, simge: [s.width, s.height],
          daha: document.querySelector('#rayDaha').hasAttribute('data-icinde'),
          tasma: document.documentElement.scrollWidth - innerWidth}; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("KAPALI:" + json.dumps(pg.evaluate(DURUM)))
    pg.click("#rayDaha"); pg.wait_for_timeout(200)
    print("ACIK:" + json.dumps(pg.evaluate(DURUM)))
    pg.mouse.click(195, 120); pg.wait_for_timeout(200)
    print("PERDE:" + json.dumps(pg.evaluate(DURUM)))
    pg.click("#rayDaha"); pg.wait_for_timeout(200)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    print("ESC:" + json.dumps(pg.evaluate(DURUM) | {"odak": pg.evaluate("() => document.activeElement.id")}))
    pg.click("#rayDaha"); pg.wait_for_timeout(200)
    pg.click(".ray a[data-gorunum='roadmapSection']"); pg.wait_for_timeout(300)
    print("ALTTA:" + json.dumps(pg.evaluate(DURUM)))
    c.close()
    c = b.new_context(viewport={"width": 1440, "height": 900})
    pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("MASA:" + json.dumps(pg.evaluate("""() => {
      const a = [...document.querySelectorAll('#secnav a[data-gorunum]')];
      return {sira: a.map(x => x.dataset.gorunum), ust: a.map(x => Math.round(x.getBoundingClientRect().top)),
              perde: !!document.querySelector('#rayPerde') && getComputedStyle(document.querySelector('#rayPerde')).display !== 'none'}; }""")))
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
    kapali, acik, perde, esc, altta, masa = (
        json.loads(c[k]) for k in ("KAPALI", "ACIK", "PERDE", "ESC", "ALTTA", "MASA"))
    # Kapalıyken perde yok, alt bölümler gizli; simge 24px.
    assert not kapali["acik"] and not kapali["perde"]
    assert not any(g for *_, g in kapali["alt"]) and kapali["simge"][1] >= 24
    # Açıkken perde var ve alt bölümler kaynaktaki sırada: satır satır
    # yukarıdan aşağı, satır içinde soldan sağa; en çok 5 sütun.
    assert acik["acik"] and acik["perde"]
    konum = [(ust, sol) for _, ust, sol, _ in acik["alt"]]
    assert konum == sorted(konum), acik["alt"]
    assert max(sum(1 for u, _ in konum if u == x) for x, _ in konum) <= 5
    assert acik["tasma"] <= 0
    # Perdeye dokunmak ve Esc kapatıyor; Esc odağı "Daha"ya döndürüyor.
    assert not perde["acik"] and not perde["perde"]
    assert not esc["acik"] and esc["odak"] == "rayDaha"
    # Alt bölümdeyken "Daha" seçili; programdayken değil.
    assert altta["daha"] and not kapali["daha"] and not altta["acik"]
    # Masaüstü rayı kaynaktaki sırada (telefon sırası oraya sızmıyor), perde yok.
    assert masa["ust"] == sorted(masa["ust"]) and not masa["perde"]
