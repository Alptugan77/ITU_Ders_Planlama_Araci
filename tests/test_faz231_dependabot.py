"""Faz 231 — Dependabot: pip, tools/js npm ve Actions haftalık, gruplu."""

import json
import re
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
DB = KOK / ".github" / "dependabot.yml"


def _bloklar() -> list[str]:
    metin = DB.read_text(encoding="utf-8")
    assert metin.lstrip("#").find("version: 2") >= 0
    return metin.split("  - package-ecosystem:")[1:]


def test_uc_ekosistem_haftalik_ve_gruplu():
    bloklar = {b.split()[0]: b for b in _bloklar()}
    assert set(bloklar) == {"pip", "npm", "github-actions"}
    for ad, b in bloklar.items():
        assert "interval: weekly" in b, ad
        assert "groups:" in b and 'patterns: ["*"]' in b, ad
        assert "timezone: Europe/Istanbul" in b, ad
    assert "directory: /tools/js" in bloklar["npm"]
    assert "directory: /\n" in bloklar["pip"]


def test_dizinler_gercekten_var():
    assert (KOK / "tools" / "js" / "package.json").exists()
    assert (KOK / "tools" / "js" / "package-lock.json").exists()
    assert (KOK / "pyproject.toml").exists()
    assert any((KOK / ".github" / "workflows").glob("*.yml"))


def test_js_surumleri_sabit():
    """Dependabot aralığı değil sürümü yükseltir; `npm ci` kilitle aynı kalır."""
    paket = json.loads((KOK / "tools" / "js" / "package.json").read_text(encoding="utf-8"))
    for ad, surum in paket["devDependencies"].items():
        assert re.fullmatch(r"\d+\.\d+\.\d+", surum), (ad, surum)


def test_pyodide_elle_belgeli():
    assert "PYODIDE_VERSION" in DB.read_text(encoding="utf-8")
    assert "PYODIDE_VERSION" in (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")
