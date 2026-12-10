"""Faz 192 — veri kaynağı alarmı (canlı ağ YOK; sahte istemci ve sahte yanıtlar)."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

from itucap import kaynak_denetimi as KD

KOK = Path(__file__).resolve().parents[1]
FIX = KOK / "tests" / "fixtures"


class SahteIstemci:
    def __init__(self, sayfalar: dict[str, str]):
        self.sayfalar = sayfalar
        self.istek = []

    def get(self, url, params=None):
        self.istek.append((url, params))
        for parca, html in self.sayfalar.items():
            if parca in url:
                return html
        return "<html></html>"


def test_not_dagilimi_fixture_ile():
    c = SahteIstemci({"NotDagilimi": (FIX / "not_dagilimi_MAT103E_2026.html").read_text(encoding="utf-8")})
    y = KD.obs_not_dagilimi(c)
    assert y.ok, y
    assert y.ayrinti["donem"] >= 1


def test_ayristirici_bozulunca_kirmizi():
    """Sayfa yapısı değişince yoklama istisnayı YUTMUYOR: bulgu olarak dönüyor."""
    c = SahteIstemci({"NotDagilimi": "<html><body>yeni tasarım</body></html>"})
    y = KD._calistir(lambda: KD.obs_not_dagilimi(c), "obs_notdagilimi", "OBS not dağılımı")
    assert not y.ok
    assert y.hata or y.olcum


def test_plan_fixture_ile(monkeypatch):
    from itucap.sources import obs_plan as OP
    monkeypatch.setattr(OP, "list_plans", lambda client, t, p: [
        {"plan_id": 2295, "title": "BLG lisans", "iteration": "2021", "plan_type": "lisans",
         "obs_program_code": "BLG", "pair_code": None, "host_program_code": None,
         "target_program_code": "BLG"}])
    c = SahteIstemci({"DersPlanDetay": (FIX / "lisans_plan_2295.html").read_text(encoding="utf-8"),
                      "DersGrup": (FIX / "ders_grup_11676.html").read_text(encoding="utf-8")})
    y = KD.obs_plan(c)
    # Fixture kısaltılmış bir sayfa (9 satır): ayrıştırma çalışıyor, ama gerçek
    # bir planın eşiği (≥30 satır) tutmadığı için yoklama kırmızı.
    assert y.ayrinti["slot"] == 9 and y.ayrinti["havuz_kodu"] > 0, y
    assert not y.ok


def test_bos_plan_listesi_kirmizi(monkeypatch):
    from itucap.sources import obs_plan as OP
    monkeypatch.setattr(OP, "list_plans", lambda *a: [])
    y = KD.obs_plan(SahteIstemci({}))
    assert not y.ok and "boş" in y.olcum


def test_denetle_her_hatayi_topluyor(monkeypatch):
    def patlar(*a, **k):
        raise RuntimeError("403 Forbidden")
    for ad in ("ituhelper_dosyalari", "canli_kontenjan", "obs_plan", "obs_final",
               "obs_not_dagilimi", "obs_denklik", "akademik_takvim", "onceki_donem_arsivi"):
        monkeypatch.setattr(KD, ad, patlar)
    sonuc = KD.denetle(settings=object(), client=object())
    assert len(sonuc) == 8 and not any(y.ok for y in sonuc)
    md = KD.markdown(sonuc)
    assert md.startswith("❌ 8 veri kaynağı")
    assert "403 Forbidden" in md


def test_sadece_suzgeci(monkeypatch):
    monkeypatch.setattr(KD, "ituhelper_dosyalari", lambda s: KD.Yoklama("ituhelper", "x", ok=True))
    sonuc = KD.denetle(settings=object(), client=object(), sadece={"ituhelper"})
    assert [y.anahtar for y in sonuc] == ["ituhelper"]
    assert KD.markdown(sonuc).startswith("✅")


@pytest.mark.parametrize("rc,acik,beklenen", [
    (1, None, "ac"), (1, {"number": 5}, "yorum"), (0, {"number": 5}, "kapat"), (0, None, "yok")])
def test_issue_karari(rc, acik, beklenen):
    sys.path.insert(0, str(KOK / "tools"))
    import kaynak_alarmi
    assert kaynak_alarmi.karar(rc, acik) == beklenen


def test_akis_ve_komut():
    yml = (KOK / ".github/workflows/kaynak-denetimi.yml").read_text(encoding="utf-8")
    assert "kaynak-denetle" in yml and "issues: write" in yml
    assert "tools/kaynak_alarmi.py" in yml
    from itucap import pipeline
    assert hasattr(pipeline, "cmd_kaynak_denetle")
