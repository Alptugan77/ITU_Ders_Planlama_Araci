"""Faz 187 — arayüzün CSS'i ve JS'i gerçek dosyalar (`src/itucap/arayuz/`).

Üretilen HTML değişmedi; `UI.kaynak()` eski tek dosya metnini veriyor
(testler ve ölçüm araçları onu okuyor). Statik sitede şablon boş ve
dosyalar pakete girmiyor.
"""
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
CSS = (UI.ARAYUZ_DIZINI / "stil.css").read_text(encoding="utf-8")
JS = UI.uygulama_js()                 # Faz 200 — parçaların birleşimi


def test_SABLON_dosyalardan_kuruluyor():
    assert "__STIL_CSS__" not in UI._TEMPLATE and "__UYGULAMA_JS__" not in UI._TEMPLATE
    assert "<style>\n" + CSS + UI.tema_css() + "</style>" in UI._TEMPLATE   # Faz 271
    assert "<script>\n" + JS + "</script>" in UI._TEMPLATE
    py = Path(UI.__file__).read_bytes().decode("utf-8")   # bölünmüş ui.py'nin kendisi
    assert py.count("__STIL_CSS____TEMA_CSS__</style>") == 1 and py.count("__UYGULAMA_JS__</script>") == 1
    assert len(py.encode()) < 210_000            # 1,17 MB → yalnız Python + HTML iskeleti (Faz 271: tema penceresi)
    assert "function renderRoadmap(){" in JS and "function renderRoadmap(){" not in py


def test_KAYNAK_eski_duzende_tek_metin():
    k = UI.kaynak()
    assert "__UYGULAMA_JS__</script>" not in k and "__STIL_CSS__</style>" not in k
    assert k.index("<style>\n" + CSS[:200]) < k.index("<script>\n" + JS[:200])
    assert k.count(JS) == 1 and k.count(CSS) == 1


def test_PAKET_ve_SITE():
    assert '"arayuz/js/*.js"' in (KOK / "pyproject.toml").read_text(encoding="utf-8")
    sys.path.insert(0, str(KOK / "tools"))
    import site_kur
    soyulmus = site_kur._ui_sablonunu_soy(Path(UI.__file__).read_bytes().decode("utf-8"))
    assert '_TEMPLATE = ""' in soyulmus
    # Sitede `arayuz/` yok: modül yine de yükleniyor (yer tutucu yoksa dokunmuyor).
    assert 'if "__UYGULAMA_JS__" in _TEMPLATE and ARAYUZ_DIZINI.is_dir():' in soyulmus


def test_GOC_araci_tekrar_calisinca_bir_sey_yapmiyor():
    r = subprocess.run([sys.executable, str(KOK / "tools" / "arayuz_bol.py")],
                       capture_output=True, text=True, timeout=60, cwd=str(KOK))
    assert r.returncode == 0 and "zaten bölünmüş; 0 test" in r.stdout, r.stdout + r.stderr


def test_JS_sozdizimi(tmp_path):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    (tmp_path / "uygulama.js").write_text(JS, encoding="utf-8")
    r = subprocess.run([node, "--check", str(tmp_path / "uygulama.js")],
                       capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr[-2000:]
