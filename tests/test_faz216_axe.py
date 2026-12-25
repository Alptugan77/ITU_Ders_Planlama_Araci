"""Faz 216 — axe-core erişilebilirlik taraması (WCAG 2.x A/AA)."""
from __future__ import annotations

import json
import re
import os
import sys
from pathlib import Path

import pytest

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
import axe_tarama as A  # noqa: E402

K = UI.kaynak()


def test_taban_ve_karsilastirma():
    taban = json.loads(A.TABAN.read_text(encoding="utf-8"))
    assert taban == {}, "taban boş tutuluyor: bugün serious/critical ihlal yok"
    s = {"program": {"aria-allowed-attr": {"etki": "critical", "yardim": "x",
                                           "ogeler": [".a"], "sayi": 2}}}
    assert A.sayilar(s) == {"aria-allowed-attr": {"program": 2}}
    assert A.yeni_ihlaller(s, {"aria-allowed-attr": {"program": 2}}) == []
    hata = A.yeni_ihlaller(s, {"aria-allowed-attr": {"program": 1}})
    assert len(hata) == 1 and "taban 1" in hata[0]
    assert len(A.yeni_ihlaller(s, {})) == 1


def test_surum_sabit_ve_ci_kuruyor():
    paket = json.loads((KOK / "tools" / "js" / "package.json").read_text(encoding="utf-8"))
    # Faz 231: sürümü Dependabot yükseltebilir; sabit (aralıksız) kalmalı.
    assert re.fullmatch(r"\d+\.\d+\.\d+", paket["devDependencies"]["axe-core"])
    wf = (KOK / ".github" / "workflows" / "test.yml").read_text(encoding="utf-8")
    i = wf.index("  playwright:")
    assert "npm ci --prefix tools/js" in wf[i:wf.index("  js:", i)]


def test_duzeltmeler_yerinde():
    # aria-required-parent: öneri sekmeleri tablist içinde, Karşılaştır dışında.
    assert '<span class="sekmeliste" role="tablist" aria-label="Öneriler">${sekmeler}</span>' in K
    assert ".sekmeliste{display:contents}" in K
    # aria-allowed-attr: aria-pressed bir bağlantıda değil, düğme rolünde.
    assert 'class="raysade" data-sade data-alt="1"\n      role="button" aria-pressed=' in K
    # label-content-name-mismatch: ad görünen yazıyla başlıyor.
    # Faz 238: simge önde (aria-hidden), ad yine görünen "Ara" yazısıyla başlıyor.
    assert '<span class="ustyazi">Ara</span> <span class="arasoru"' in K
    assert 'aria-label="EN: switch the interface to English"' in K
    assert '<small aria-hidden="true">${n || "–"}</small><b class="sr-only"' in K


def test_tarayici_axe_yeni_ihlal_yok(monkeypatch):
    pytest.importorskip("playwright.sync_api")
    # Faz 224: vitrin bu süreçte `config.ROOT`/`DATA_DIR`… ve denklik yolunu
    # geçici köke çeviriyor; test bitince geri alınsın (aynı xdist işçisindeki
    # sonraki testler, ör. test_mevzuat, gerçek kökü görmeli).
    from itucap import config, declared
    for ad in ("ROOT", "DATA_DIR", "REF_DB", "USER_DB"):
        monkeypatch.setattr(config, ad, getattr(config, ad))
    monkeypatch.setattr(declared, "DEFAULT_PATH", declared.DEFAULT_PATH)
    if not A.AXE.exists():
        if os.environ.get("CI"):
            pytest.fail("CI'da axe-core kurulmamış (npm ci --prefix tools/js)")
        pytest.skip("axe-core yok: npm ci --prefix tools/js")
    sonuc = A.tara()
    assert set(sonuc) == {s[0] for s in A.SAHNELER}
    taban = json.loads(A.TABAN.read_text(encoding="utf-8"))
    hata = A.yeni_ihlaller(sonuc, taban)
    assert not hata, "\n".join(hata)
