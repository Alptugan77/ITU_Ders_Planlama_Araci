"""Faz 226 — JS birim testleri (node:test + jsdom): yerinde ve CI'da koşuyor."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
JS = KOK / "tools" / "js"
sys.path.insert(0, str(KOK / "tools"))
import js_birim as B  # noqa: E402


def test_test_dosyalari_ve_jsdom_sabit():
    adlar = {p.name for p in B.test_dosyalari()}
    assert {"yukleme.test.mjs", "yardimcilar.test.mjs", "donem-puani.test.mjs",
            "ring-ve-bos-saat.test.mjs"} <= adlar
    paket = json.loads((JS / "package.json").read_text(encoding="utf-8"))
    assert paket["devDependencies"]["jsdom"][0].isdigit()   # aralık değil, sabit
    kilit = json.loads((JS / "package-lock.json").read_text(encoding="utf-8"))
    assert "node_modules/jsdom" in kilit["packages"]


def test_ci_js_isinde_kosuyor():
    wf = (KOK / ".github" / "workflows" / "test.yml").read_text(encoding="utf-8")
    i = wf.index("  js:")
    js_isi = wf[i:wf.index("  gizlilik:", i)]
    assert "npm ci --prefix tools/js" in js_isi
    assert js_isi.index("python tools/js_denetimi.py") < js_isi.index("python tools/js_birim.py")


def test_sayfa_kurulur_ve_gitignore():
    yol = B.sayfa_kur()
    metin = yol.read_text(encoding="utf-8")
    assert "window.__ITUCAP_APPLY__ = applyState;" in metin   # boot() yok
    assert "tools/js/.birlesik/" in (KOK / ".gitignore").read_text(encoding="utf-8")


@pytest.mark.skipif(not (JS / "node_modules" / "jsdom").is_dir() or not shutil.which("node"),
                    reason="jsdom kurulu değil (npm ci --prefix tools/js)")
def test_node_testleri_geciyor():
    r = subprocess.run([sys.executable, str(KOK / "tools" / "js_birim.py")], cwd=KOK,
                       capture_output=True, text=True, timeout=180)
    assert r.returncode == 0, r.stdout[-3000:] + r.stderr[-2000:]
