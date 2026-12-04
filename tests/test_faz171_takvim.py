"""Faz 171 — Site içi aylık vize, ödev, proje, lab, quiz ve sınav takvimi (GG/AA/YYYY).

Testler:
- `#takvimSection`, `SECTIONS`, `RAY_SIMGE`, `#yardimSection` ve `#yaklasanTarihler` bağlantıları
- `dd/mm/yyyy` dönüştürücüleri ve otomatik maske (`isoToDmy`, `dmyToIso`, `dmyOtomatikBicim`, `saatOtomatikBicim`, `gecerliSaat`) — Node.js ile artık yıl / geçersiz gün doğrulaması
- `.ics` dışa aktarımında `LOCATION` (yer) ve `DESCRIPTION` (ağırlık/not) alanları
- İngilizce çeviri kapsamı
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess

from itucap import ceviri
from itucap import ui as UI

KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def test_TAKVIM_bolumu_ve_gezinme_baglantisi():
    assert '<section class="card pad" id="takvimSection">' in KAYNAK
    assert '["takvimSection", "Vize ve teslim takvimi", "PLANLA", "Takvim", true]' in KAYNAK
    assert 'takvimSection: "M' in KAYNAK
    assert 'data-git="takvimSection"' in KAYNAK
    assert 'id="yaklasanTarihler"' in KAYNAK
    assert "function renderTakvim()" in KAYNAK
    assert "function renderYaklasanTarihler()" in KAYNAK
    assert 'placeholder="GG/AA/YYYY"' in KAYNAK
    # Native browser-locale date/time inputları yerine açık GG/AA/YYYY ve SS:DD kullanılıyor
    assert 'id="tkTarih"' in KAYNAK and 'id="ktTarih"' in KAYNAK
    assert '<input type="date" id="ktTarih"' not in KAYNAK


def test_DD_MM_YYYY_donusturucu_ve_maske_node():
    if not shutil.which("node"):
        return
    parcalar = []
    for ad in ("isoToDmy", "dmyToIso", "dmyOtomatikBicim", "saatOtomatikBicim", "gecerliSaat"):
        m = re.search(rf"function {ad}\([^)]*\)\{{.*?\n\}}", KAYNAK, re.S)
        assert m, f"{ad} bulunamadı"
        parcalar.append(m.group(0))
    js = "\n".join(parcalar) + "\n" + r"""
console.log(JSON.stringify({
  toDmy: isoToDmy("2026-11-05"),
  slash: dmyToIso("05/11/2026"),
  dot: dmyToIso("5.11.2026"),
  isoPass: dmyToIso("2026-11-05"),
  leapOk: dmyToIso("29/02/2028"),
  leapBad: dmyToIso("29/02/2027"),
  monthBad: dmyToIso("10/13/2026"),
  dayBad: dmyToIso("31/04/2026"),
  mask4: dmyOtomatikBicim("1504"),
  mask8: dmyOtomatikBicim("15042026"),
  timeMask: saatOtomatikBicim("1430"),
  timeOk: gecerliSaat("14:30"),
  timeBad: gecerliSaat("25:99"),
}));
"""
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    assert out["toDmy"] == "05/11/2026"
    assert out["slash"] == "2026-11-05"
    assert out["dot"] == "2026-11-05"
    assert out["isoPass"] == "2026-11-05"
    assert out["leapOk"] == "2028-02-29"
    assert out["leapBad"] is None
    assert out["monthBad"] is None
    assert out["dayBad"] is None
    assert out["mask4"] == "15/04"
    assert out["mask8"] == "15/04/2026"
    assert out["timeMask"] == "14:30"
    assert out["timeOk"] == "14:30"
    assert out["timeBad"] == ""


def test_ICS_yer_agirlik_not_ve_ceviri():
    assert "LOCATION:${icsKacis(k.place)}" in KAYNAK
    assert "Ağırlık: %${k.weight}" in KAYNAK

    pak = ceviri.paket()
    for tr in (
        "Vize ve teslim takvimi",
        "Tarih (GG/AA/YYYY)",
        "GG/AA/YYYY",
        "Tam takvimi aç",
        "Yaklaşan vize ve teslimler (14 gün)",
        "Quiz",
    ):
        assert tr in pak["tam"], f"ceviri.py eksik: {tr}"
