"""Faz 217 — özellik başına çeviri dosyaları (itucap/ceviriler/)."""
from __future__ import annotations

import importlib
import sys
import textwrap

from itucap import ceviri


def test_ornek_yuklenmiyor_ve_cakisma_yok():
    adlar = [ad for ad, _ in ceviri._parca_modulleri()]
    assert "_ornek" not in adlar
    assert all(ad.startswith("f") for ad in adlar), adlar
    assert ceviri.parca_cakismalari() == []


def test_parca_yukleniyor_ve_kaliplar_onde(tmp_path, monkeypatch):
    from itucap import ceviriler
    d = tmp_path / "ceviriler"
    d.mkdir()
    (d / "f999_deneme.py").write_text(textwrap.dedent('''
        TAM = {"Deneme  metni": "Test text"}
        KALIPLAR = [(r"^(\\d+) deneme$", "$1 tests")]
    '''), encoding="utf-8")
    (d / "f998_cakisan.py").write_text('TAM = {"Deneme metni": "Other"}\n', encoding="utf-8")
    monkeypatch.setattr(ceviriler, "__path__", [str(d)])
    for m in ("itucap.ceviriler.f999_deneme", "itucap.ceviriler.f998_cakisan"):
        sys.modules.pop(m, None)
    tam, kal = dict(ceviri.TAM), list(ceviri.KALIPLAR)
    try:
        ceviri._parcalari_yukle()
        p = ceviri.paket()
        assert p["tam"]["Deneme metni"] == "Test text"           # boşluk tekleşti
        assert p["kaliplar"][0] == (r"^(\d+) deneme$", "$1 tests")
        hata = ceviri.parca_cakismalari()
        assert len(hata) == 1 and "f999_deneme" in hata[0] and "f998_cakisan" in hata[0]
    finally:
        ceviri.TAM.clear(); ceviri.TAM.update(tam)
        ceviri.KALIPLAR[:] = kal
        for m in ("itucap.ceviriler.f999_deneme", "itucap.ceviriler.f998_cakisan"):
            sys.modules.pop(m, None)


def test_site_taslagi_klasoru_istemiyor():
    sys.path.insert(0, str(__import__("pathlib").Path(ceviri.__file__).parents[2] / "tools"))
    site_kur = importlib.import_module("site_kur")
    assert "ceviriler" not in site_kur._ceviri_soy()
    assert "ceviriler" not in site_kur.ENGINE
