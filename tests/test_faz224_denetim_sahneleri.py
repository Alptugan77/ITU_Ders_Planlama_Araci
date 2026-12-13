"""Faz 224 — ekran ve axe denetimlerinde yeni sahneler; axe'de moderate etki."""
from __future__ import annotations

import sys
from pathlib import Path

from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
import axe_tarama as A  # noqa: E402
import ekran_karsilastir as E  # noqa: E402

K = UI.kaynak()


def test_axe_moderate_ve_best_practice():
    assert "moderate" in A.ETKI and "best-practice" in A.ETIKETLER
    adlar = {s[0] for s in A.SAHNELER}
    assert {"telefon-ingilizce-program", "telefon-ders-penceresi", "hizli-arama", "ders-ekle",
            "kilavuz", "gece-ders-penceresi"} <= adlar


def test_ekran_pencere_sahneleri():
    pencereli = {s[0]: s[6] for s in E.SAHNELER if len(s) > 6}
    assert pencereli["masaustu-hizli-arama"] == "hizliAraDialog()"
    assert "courseDialog(" in pencereli["telefon-ingilizce-ders-penceresi"]
    assert any(s[0] == "telefon-ingilizce-program" for s in E.SAHNELER)
    assert all(len(s) in (6, 7) for s in E.SAHNELER)
    kaynak = (KOK / "tools" / "ekran_karsilastir.py").read_text(encoding="utf-8")
    assert 'sonuc.append({"ad": ad, "durum": "yok"})' in kaynak.split("if pencere:")[1]


def test_region_duzeltmesi_ve_ceviriler():
    # axe `region` (moderate): "sıradaki adımlar" kutusu bir bölge.
    assert '<section class="note bildirimserit sonraki" id="sonraki" aria-label="Sıradaki adımlar" hidden></section>' in K
    tam = ceviri.paket()["tam"]
    # Yeni İngilizce sahnelerde Türkçe kalanlar.
    for tr, en in (("Sıradaki adımlar", "Next steps"), ("Sabah olsun", "Prefer morning"),
                   ("Renkler", "Colors"), ("Şimdi:", "Now:")):
        assert tam.get(tr) == en, tr
