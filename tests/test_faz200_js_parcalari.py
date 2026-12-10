"""Faz 200 — sayfanın JS'i `arayuz/js/NN-konu.js` parçalarında.

Sayfada yine tek `<script>`; parçalar adlarının sırasıyla birleşiyor ve
üretilen HTML değişmiyor. `tools/js_bol.py` parçaları yeniden kesebiliyor
(başka bir dal `uygulama.js`'e ekleme yaptıysa birleştirmeden sonra).
"""
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
import js_bol  # noqa: E402

PARCALAR = UI.js_parcalari()


def test_PARCALAR_var_ve_tek_dosya_yok():
    assert [p.name for p in PARCALAR] == [ad for ad, _ in js_bol.BOLUMLER]
    assert not (UI.ARAYUZ_DIZINI / "uygulama.js").exists()
    # Hiçbir parça eski tek dosya gibi dev değil.
    for p in PARCALAR:
        assert p.read_text(encoding="utf-8").count("\n") < 3000, p.name


def test_SAYFADA_tek_betik_sirayla():
    js = UI.uygulama_js()
    assert js == "".join(p.read_text(encoding="utf-8") for p in PARCALAR)
    assert "<script>\n" + js + "</script>" in UI._TEMPLATE
    assert UI.kaynak().count(js) == 1


def test_ARAC_guncel_ve_kesim_satirlari_tek():
    r = subprocess.run([sys.executable, str(KOK / "tools" / "js_bol.py"), "--denetle"],
                       capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stdout + r.stderr
    # Yeniden kesmek aynı parçaları verir.
    assert dict(js_bol.kes(UI.uygulama_js())) == {
        p.name: p.read_text(encoding="utf-8") for p in PARCALAR}


def test_ARAC_eski_daldan_gelen_ekleri_dagitir(tmp_path, monkeypatch):
    """Birleştirmede başka bir dal `uygulama.js`'i geri getirirse araç onu okur."""
    js = UI.uygulama_js()
    monkeypatch.setattr(js_bol, "PARCA_DIZINI", tmp_path / "js")
    monkeypatch.setattr(js_bol, "TEK", tmp_path / "uygulama.js")
    (tmp_path / "uygulama.js").write_text(js + "function yeniOzellik(){}\n", encoding="utf-8")
    assert js_bol.main([]) == 0
    assert not (tmp_path / "uygulama.js").exists()
    yeni = "".join(p.read_text(encoding="utf-8") for p in sorted((tmp_path / "js").glob("*.js")))
    assert yeni == js + "function yeniOzellik(){}\n"
    assert yeni.endswith("function yeniOzellik(){}\n")


def test_HER_PARCA_tek_basina_ayristirilir():
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    for p in PARCALAR:
        r = subprocess.run([node, "--check", str(p)], capture_output=True, text=True, timeout=60)
        assert r.returncode == 0, p.name + r.stderr[-1000:]


def test_TAKVIM_kapsami_parcalardan_okur():
    from itucap import takvim_kapsami
    assert "202710" in takvim_kapsami.takvim_donemleri()
