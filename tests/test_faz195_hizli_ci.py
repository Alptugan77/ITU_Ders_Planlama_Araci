"""Faz 195 — CI paralel koşuyor, önbellekler ve iptal grubu yerinde."""
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
YML = (KOK / ".github" / "workflows" / "test.yml").read_text(encoding="utf-8")


def test_xdist_bagimlilik():
    assert "pytest-xdist" in (KOK / "pyproject.toml").read_text(encoding="utf-8")


def test_iki_test_isi_de_paralel():
    assert "python -m pytest -q -n auto\n" in YML
    assert 'python -m pytest -q -n auto -k "UCTAN_UCA' in YML


def test_onbellekler():
    assert YML.count("cache: pip") == 2
    assert "~/.cache/ms-playwright" in YML and "PW_SURUM" in YML
    assert "install-deps chromium" in YML


def test_pr_kosusu_iptal_grubu():
    assert "concurrency:" in YML
    assert "cancel-in-progress: ${{ github.event_name == 'pull_request' }}" in YML


def test_make_test_paralel():
    assert "pytest -q -n auto" in (KOK / "Makefile").read_text(encoding="utf-8")
