"""Faz 182 — sade görünüm ve mevsimlik araçlar (rayda neyin göründüğü).

Yeni kullanıcıda sade görünüm varsayılan açık: ileri bölümler "Tüm araçlar"
altında. Devam takibi, haftalık çalışma ve vize takvimi dönem dışında (kaydı
yoksa) rayda değil. Hiçbir bölüm kaybolmuyor: açılan bölüm rayda görünür,
tek tık hepsini geri getirir; mevcut kullanıcının rayı değişmiyor.
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import ceviri, student as ST
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
_HTML = Path(UI.__file__).read_text(encoding="utf-8")


def test_KAYNAK_kurallar():
    i = _HTML.index("const SADE_GIZLI")
    govde = _HTML[i:_HTML.index("function renderSecNav(", i)]
    assert 'DATA && DATA.onboarding ? "1" : "0"' in govde      # yalnız yeni kullanıcıda açık
    assert "if(id === GORUNUM) return false;" in govde           # açık bölüm her zaman rayda
    for gizli in ("suggestSection", "denklikSection", "changeSection", "basvuruSection", "tierSection"):
        assert gizli in govde
    for temel in ("schedSection", "candSection", "roadmapSection", "setupbar", "yardimSection"):
        assert f'"{temel}"' not in govde.split("const MEVSIM_ANAHTAR")[0], temel


def test_SADE_anahtari_yedekte_ve_sunucuda():
    app = (KOK / "web" / "app.js").read_text(encoding="utf-8")
    for metin in (_HTML, app):
        m = re.search(r"YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", metin)
        assert '"sade"' in m.group(1)
    assert "sade" in ST.YEREL_ANAHTARLAR


def test_CEVIRI():
    assert ceviri.TAM["Sade görünüm"] == "Simple view"
    assert any("Tüm araçları göster" in k for k, _ in ceviri.KALIPLAR)


_CANLI = r'''
import sys, os, json, tempfile, threading
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="sd-")))
from itucap import server, declared
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
adres = f"http://127.0.0.1:{h.server_address[1]}/"
from playwright.sync_api import sync_playwright
RAY = "() => [...document.querySelectorAll('#secnav a')].map(a => a.dataset.gorunum || 'SADE')"
with sync_playwright() as pw:
    b = pw.chromium.launch(); hata=[]
    for ad, vp, mob, tarih in (("masa", {"width":1440,"height":900}, False, "2026-11-10"),
                               ("masa_tatil", {"width":1440,"height":900}, False, "2027-07-10"),
                               ("tel", {"width":390,"height":844}, True, "2026-11-10")):
        c = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob); pg = c.new_page()
        pg.on("pageerror", lambda e: hata.append(str(e)))
        if tarih:
            y,m,d = map(int, tarih.split("-"))
            pg.add_init_script(f"""(() => {{ const T = new Date({y},{m-1},{d},12).getTime(); const O = Date;
              globalThis.Date = class extends O {{ constructor(...a){{ super(...(a.length ? a : [T])); }}
                static now(){{ return T; }} }}; }})();""")
        pg.add_init_script("localStorage.setItem('itucap.sade','1'); localStorage.setItem('itucap.dil','tr')")
        pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(1000)
        print(ad.upper()+"_SADE:"+json.dumps(pg.evaluate(RAY)))
        if mob:
            pg.click("#rayDaha"); pg.wait_for_timeout(300)
        pg.click("#secnav a[data-sade]"); pg.wait_for_timeout(500)
        print(ad.upper()+"_TUM:"+json.dumps(pg.evaluate(RAY)))
        pg.evaluate("() => gorunumAc('tierSection', true)"); pg.wait_for_timeout(300)
        pg.click("#secnav a[data-sade]") if pg.evaluate("() => !!document.querySelector('#secnav a[data-sade]') && !document.querySelector('#secnav a[data-sade]').closest('[hidden]')") and not mob else None
        pg.wait_for_timeout(300)
        print(ad.upper()+"_GIZLIDE_ACIK:"+json.dumps([pg.evaluate("() => GORUNUM"), pg.evaluate(RAY)]))
        c.close()
    print("HATA:"+json.dumps(hata)); b.close()
h.shutdown()
'''


def test_UCTAN_UCA_ray(tmp_path, monkeypatch):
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
    c = {k: json.loads(v) for k, v in (s.split(":", 1) for s in r.stdout.strip().splitlines()
         if ":" in s and s.split(":", 1)[0].isupper())}
    assert c["HATA"] == []
    ileri = {"changeSection", "basvuruSection", "tierSection"}
    for ad in ("MASA", "TEL"):
        assert not ileri & set(c[ad + "_SADE"]) and "SADE" in c[ad + "_SADE"], c[ad + "_SADE"]
        assert ileri <= set(c[ad + "_TUM"]), c[ad + "_TUM"]
        gorunum, ray = c[ad + "_GIZLIDE_ACIK"]
        assert gorunum == "tierSection" and "tierSection" in ray
    # Temmuzda (dönem dışı, kayıt yok) mevsimlik araçlar rayda değil; sade kapalıyken de.
    mevsim = {"devamSection", "calismaSection", "takvimSection"}
    assert not mevsim & set(c["MASA_TATIL_SADE"]) and not mevsim & set(c["MASA_TATIL_TUM"])
    assert mevsim <= set(c["MASA_SADE"])     # 10 Kasım 2026: ders haftası
