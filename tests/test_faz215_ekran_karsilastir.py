"""Faz 215 — PR'da ekran karşılaştırması (araç ve iş akışı)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
import ekran_karsilastir as E  # noqa: E402


def test_ozet_tablosu():
    m = E.ozet([
        {"ad": "masaustu-program", "durum": "ayni", "oran": 0.0},
        {"ad": "telefon-program", "durum": "degisti", "oran": 0.0123,
         "boyut": [[390, 1000], [390, 1100]]},
        {"ad": "masaustu-araclar", "durum": "yeni"},
    ])
    assert "**2 / 3 sahne değişti.**" in m and "ekran-farklari" in m
    assert "| `telefon-program` | **değişti** | %1.23 · boy 390×1000 → 390×1100 |" in m
    assert "| `masaustu-araclar` | yeni (main'de yok) | — |" in m
    assert "Değişen sahne yok (1 sahne)." in E.ozet([{"ad": "a", "durum": "ayni", "oran": 0}])


def test_sahneler_benzersiz_ve_iki_boyut():
    adlar = [s[0] for s in E.SAHNELER]
    assert len(adlar) == len(set(adlar))
    assert {s[1]["width"] for s in E.SAHNELER} == {1280, 390}
    assert {s[3] for s in E.SAHNELER} == {"light", "dark"}
    assert "en" in {s[4] for s in E.SAHNELER}


def test_is_akisi_tabani_ayni_koşucuda_ceker():
    wf = (KOK / ".github" / "workflows" / "ekran.yml").read_text(encoding="utf-8")
    assert "github.event.pull_request.base.sha" in wf
    assert "PYTHONPATH=../taban/src python tools/ekran_karsilastir.py cek --kok ../taban" in wf
    assert "--ozet \"$GITHUB_STEP_SUMMARY\"" in wf
    assert "name: ekran-farklari" in wf and "permissions:\n  contents: read" in wf
    assert "--kati" not in wf                        # yalnız rapor


def _png(pg, html):
    pg.set_content(f"<body style='margin:0;background:#fff'>{html}</body>")
    return pg.screenshot()


def test_tarayici_fark_hesabi(tmp_path):
    pytest.importorskip("playwright.sync_api")
    from playwright.sync_api import sync_playwright
    once, sonra = tmp_path / "once", tmp_path / "sonra"
    once.mkdir(); sonra.mkdir()
    with sync_playwright() as p:
        try:
            b = p.chromium.launch()
        except Exception as exc:                                   # pragma: no cover
            pytest.skip(f"playwright başlatılamadı: {exc}")
        pg = b.new_page(viewport={"width": 200, "height": 100})
        kutu = "<div style='width:40px;height:40px;background:{}'></div>"
        for d in (once, sonra):
            (d / "ayni.png").write_bytes(_png(pg, kutu.format("#123")))
        (once / "renk.png").write_bytes(_png(pg, kutu.format("#123")))
        (sonra / "renk.png").write_bytes(_png(pg, kutu.format("#e33")))
        (sonra / "yeni.png").write_bytes(_png(pg, ""))
        b.close()
    for d in (once, sonra):
        (d / "sahneler.json").write_text(json.dumps(
            [{"ad": p.stem, "durum": "cekildi"} for p in d.glob("*.png")]), encoding="utf-8")
    r = {s["ad"]: s for s in E.karsilastir(once, sonra, tmp_path / "fark")}
    assert r["ayni"]["durum"] == "ayni" and r["ayni"]["piksel"] == 0
    assert r["renk"]["durum"] == "degisti" and r["renk"]["piksel"] == 1600
    assert r["yeni"]["durum"] == "yeni"
    assert (tmp_path / "fark" / "renk.png").exists()
    assert not (tmp_path / "fark" / "ayni.png").exists()
