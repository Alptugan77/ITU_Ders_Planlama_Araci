"""Faz 220 — telefonda hız bütçesi (tools/telefon_hizi.py + telefon-hizi.yml)."""
from __future__ import annotations

import json
import pathlib
import sys

KOK = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KOK / "tools"))
import telefon_hizi as T  # noqa: E402

YML = (KOK / ".github" / "workflows" / "telefon-hizi.yml").read_text(encoding="utf-8")


def _tur(ilk, anadal, ikinci, donma=600, notlu=5000):
    return {"ilkEkran": 1500, "ilk": ilk, "anadal": anadal, "ikinciEkran": 1500,
            "ikinci": ikinci, "notlu": notlu, "donma": donma, "hatalar": []}


def test_en_iyi_ve_butce():
    sonuc = {"taban": [_tur(20000, 6000, 20000), _tur(19000, 7000, 21000)],
             # En iyiler: ilk 19000→20900 (%10, bütçe içinde); anadal 6000→9000
             # (%50 ve 3 sn: aştı); ikinci 20000→26500 (%32,5 ve 6,5 sn: aştı).
             "pr": [_tur(21000, 9000, 26500), _tur(20900, 9500, 27000)]}
    s = {x["adim"]: x for x in T.degerlendir(sonuc)}
    assert s["ilk"]["taban"] == 19000 and s["ilk"]["pr"] == 20900 and not s["ilk"]["asti"]
    assert s["anadal"]["asti"] and s["ikinci"]["asti"]


def test_NOTLU_ogrencinin_kaydi_da_butcede():
    """Faz 324: notsuz öğrencide %13, notluda 30 kat yavaşlayan sürüm yeşil geçmişti."""
    sonuc = {"taban": [_tur(8000, 13000, 8000)], "pr": [_tur(8000, 14700, 8000, notlu=120000)]}
    assert [x["adim"] for x in T.degerlendir(sonuc) if x["asti"]] == ["notlu"]
    assert "Dört yarıyılın notlarını kaydetme" in T.rapor_metni(sonuc, T.degerlendir(sonuc))


def test_kucuk_adimda_yalniz_yuzde_yetmez():
    # 300 ms → 900 ms: %200 yavaş ama 2 sn'den az: gürültü sayılır.
    sonuc = {"taban": [_tur(20000, 300, 20000)], "pr": [_tur(20000, 900, 20000)]}
    assert not any(x["asti"] for x in T.degerlendir(sonuc))


def test_rapor_ve_cikis_kodu(tmp_path):
    g = tmp_path / "hiz.json"
    ozet = tmp_path / "ozet.md"
    g.write_text(json.dumps({"taban": [_tur(20000, 6000, 20000)],
                             "pr": [_tur(20500, 9000, 20000)]}), encoding="utf-8")
    assert T.main(["rapor", str(g), "--ozet", str(ozet)]) == 1
    m = ozet.read_text(encoding="utf-8")
    assert "| Açılıştan bölüm kaydına | 6.0 sn | 9.0 sn | +3.0 sn (+50%) ⚠️ bütçe aşıldı |" in m
    assert "| İlk açılış | 20.0 sn | 20.5 sn | +0.5 sn (+2%) |" in m
    g.write_text(json.dumps({"pr": [_tur(20500, 9000, 20000)]}), encoding="utf-8")
    assert T.main(["rapor", str(g)]) == 0                     # taban yoksa yalnız rapor


def test_is_akisi():
    for parca in ("pull_request:", '"web/**"',
                  "github.event.pull_request.base.sha", "telefon_hizi.py olc $taban --pr site --tekrar 3",
                  "telefon_hizi.py rapor hiz.json", "permissions:\n  contents: read"):
        assert parca in YML, parca
    # Katalog pages.yml ile aynı yerden; Pyodide sürümü site_kur'dan.
    assert "startswith(\"katalog-\")" in YML and "site_kur.PYODIDE_VERSION" in YML
    kaynak = (KOK / "tools" / "telefon_hizi.py").read_text(encoding="utf-8")
    # Faz 250: CDP yavaşlatması Web Worker'a ulaşmıyor; süreç yavaşlatılıyor.
    assert "signal.SIGSTOP" in kaynak and 'service_workers="block"' in kaynak
    assert 'c.route(re.compile(r"^(?!http://127' in kaynak     # dış istekler kesiliyor
