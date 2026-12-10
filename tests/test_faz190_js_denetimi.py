"""Faz 190 — arayüz JavaScript'i için ESLint + tsc denetimi."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]


def test_denetim_dosyalari_var():
    paket = json.loads((KOK / "tools/js/package.json").read_text(encoding="utf-8"))
    # Sürümler SABİT: CI'da her koşu aynı kurallarla çalışsın.
    for ad, surum in paket["devDependencies"].items():
        assert surum[0].isdigit(), (ad, surum)
    assert (KOK / "tools/js/package-lock.json").exists()
    assert (KOK / "tools/js/eslint.config.mjs").exists()
    ts = json.loads((KOK / "src/itucap/arayuz/tsconfig.json").read_text(encoding="utf-8"))
    assert ts["compilerOptions"]["checkJs"] is True
    taban = json.loads((KOK / "tools/js/tsc-taban.json").read_text(encoding="utf-8"))
    assert all(isinstance(v, int) and v > 0 for v in taban.values())


def test_ci_isi_var():
    yml = (KOK / ".github/workflows/test.yml").read_text(encoding="utf-8")
    assert "python tools/js_denetimi.py" in yml
    assert "npm ci --prefix tools/js" in yml


def test_yer_tutucular_eslintte_bildirilmis():
    """Şablonun JS'e ad olarak koyduğu yer tutucular (`const DATA = __DATA__`)
    ESLint'e de tsc'ye de bildirilmiş olmalı."""
    cfg = (KOK / "tools/js/eslint.config.mjs").read_text(encoding="utf-8")
    dts = (KOK / "src/itucap/arayuz/tipler/genel.d.ts").read_text(encoding="utf-8")
    for t in ("__DATA__", "__DERS_AILELERI__", "__DERS_AILE_VARSAYILAN__",
              "__SIMGE_BLOK__", "__SIMGE_RENK__", "__CEVIRI__"):
        assert t in UI.kaynak() and t in cfg and t in dts, t


def test_tsc_buldugu_hata_duzeldi():
    """`say2` tek bağımsız değişken alıyor; olası program penceresi hata
    bildirimini `say2(…, true)` ile yapıyordu."""
    assert "say2(err.message, true)" not in UI.kaynak()


@pytest.mark.skipif(not (KOK / "tools/js/node_modules/.bin/eslint").exists() or not shutil.which("node"),
                    reason="npm ci --prefix tools/js yapılmamış")
def test_denetim_temiz():
    r = subprocess.run([sys.executable, str(KOK / "tools/js_denetimi.py")],
                       capture_output=True, text=True, cwd=KOK)
    assert r.returncode == 0, r.stdout + r.stderr
