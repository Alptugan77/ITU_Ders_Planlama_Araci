"""Faz 218 — ana ekran kısayolları (manifest `shortcuts`) ve ana ekrana ekleme ipucu.

Telefonda simgeye basılı tutunca "Bugünkü dersler", "Hızlı arama" ve
"Kayıt günü CRN listesi" çıkar; her biri `./?ac=…` ile açılır ve sayfa açılınca
`kisayolAc()` ilgili ekranı açıp `?ac` parametresini adresten siler.
Statik sitede, telefonda ve uygulama olarak açılmamışken üçüncü açılışta bir
kez "ana ekrana ekleyin" ipucu gösterilir.
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def test_manifest_kisayollari():
    m = UI.web_manifest()
    ks = m["shortcuts"]
    assert [k["url"] for k in ks] == ["./?ac=bugun", "./?ac=ara", "./?ac=kayit"]
    for k in ks:
        assert k["name"] and k["short_name"] and len(k["short_name"]) <= 12
        assert k["icons"] and k["icons"][0]["src"].endswith("icon-192.png")
    json.dumps(m)  # JSON'a yazılabilir


def test_kisayol_eylemleri_ve_baglanti():
    assert "KISAYOL_EYLEM" in K and "function kisayolAc()" in K
    for ac in ("bugun", "ara", "kayit"):
        assert re.search(r"\b" + ac + r"\s*:", K), ac
    assert "history.replaceState" in K
    # Paylaşılan bağlantı (#p=…) önceliklidir; kısayol yalnızca onsuz açılır.
    assert "(sync|crn)=/.test(location.hash" in K and "typeof kisayolAc" in K
    # Araçlar sayfasında ve Yenilikler'de görünür.
    assert '"Ana ekrana ekle"' in K and 'ac: "anaEkranDialog"' in K


def test_kisayolDegeri_node():
    if not shutil.which("node"):
        pytest.skip("node yok")
    m = re.search(r"function kisayolDegeri\(adres\)\{.*?\n\}", K, re.S)
    assert m
    js = ("const KISAYOL_EYLEM = {bugun(){}, ara(){}, kayit(){}};\n" + m.group(0) + "\n"
          "console.log(JSON.stringify(['https://x/?ac=ara', 'https://x/?ac=kayit#p=1',"
          " 'https://x/?ac=toString', 'https://x/?ac=yok', 'https://x/', 'bozuk'].map(kisayolDegeri)));")
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                    check=True).stdout)
    assert out == ["ara", "kayit", "", "", "", ""]


def test_ceviriler():
    for tr in ("Ana ekrana ekle", "Ana ekran kısayolları",
               "Siteyi ana ekrana ekleyin: uygulama gibi açılır.", "Nasıl?"):
        assert ceviri.paket()["tam"].get(tr), tr


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 390, "height": 800}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres + "?ac=ara", wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("ARA:" + json.dumps(pg.evaluate("""() => [document.querySelector('#detail').open,
        document.querySelector('#detailBody').innerText.includes('Hızlı arama'), location.search]""")))
    print("IPUCU:" + json.dumps(pg.evaluate("""() => { siteMi = () => true;
        localStorage.removeItem('itucap.anaEkranIpucu'); localStorage.removeItem('itucap.acilisSayisi');
        document.getElementById('anaEkranIpucu')?.remove();
        const r = [anaEkranIpucuGoster('2026-12-10'), anaEkranIpucuGoster('2026-12-10'),
                   anaEkranIpucuGoster('2026-12-10'), anaEkranIpucuGoster('2026-12-10')];
        return [r, !!document.getElementById('anaEkranIpucu')]; }""")))
    pg.evaluate("() => document.querySelector('#detail').close()")
    pg.click("#anaEkranIpucu [data-ae=nasil]"); pg.wait_for_timeout(200)
    print("DIALOG:" + json.dumps(pg.evaluate("""() => [document.querySelector('#detail').open,
        !!document.getElementById('anaEkranIpucu')]""")))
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
    acik, ara, arama = json.loads(c["ARA"])
    assert acik and ara and arama == "", c["ARA"]
    r, bar = json.loads(c["IPUCU"])
    assert r == [False, False, True, False] and bar, c["IPUCU"]
    assert json.loads(c["DIALOG"]) == [True, False], c["DIALOG"]
