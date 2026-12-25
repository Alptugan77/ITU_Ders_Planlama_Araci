"""Faz 284 — ders araması Türkçe harfte, bitişik kodda ve yazım hatasında da buluyor.

SQLite `lower` yalnız ASCII indiriyor: "istatistik" gerçek katalogda 15 dersten
birini, "çevre" ve "şehir" hiçbirini buluyordu. "Başarılan dersler"deki arama
ise statik sitede hiç çalışmıyordu (`fetch("/api/courses")` → 404)."""
import ast
import importlib.util
import re
from pathlib import Path

import pytest

from itucap import ders_arama as DA
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()
_spec = importlib.util.spec_from_file_location("site_kur", KOK / "tools/site_kur.py")
site_kur = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(site_kur)

DERSLER = [("BLG 223E", "Data Structures Veri Yapıları"), ("CEV 211", "Çevre Kimyası I"), ("FIZ 101", "Fizik I"),
           ("FIZ 101E", "Physics I Fizik I"), ("FIZ 102E", "Physics II Fizik II"), ("INS 305", "Olasılık ve İstatistik"),
           ("ISL 361", "İşletme Hukuku"), ("JEO 371", "Jeoistatistik"), ("KIM 101", "Genel Kimya I"),
           ("MAT 103", "Matematik I"), ("MAT 103E", "Mathematics I Matematik I"), ("SBP 232", "Şehir Tarihi"),
           ("TUR 121", "Türk Dili I")]


def _ara(q, **k):
    return [kod for kod, _ in DA.ara(q, DERSLER, lambda d: d[0], lambda d: d[1], **k)]


@pytest.mark.parametrize("yazilan", ["istatistik", "İstatistik", "ISTATISTIK", "istatıstık"])
def test_TURKCE_harf_fark_etmiyor(yazilan):
    assert _ara(yazilan) == ["INS 305", "JEO 371"], "aynı kelime, içinde geçenden önce"


@pytest.mark.parametrize("yazilan, beklenen", [
    ("çevre", ["CEV 211"]), ("cevre", ["CEV 211"]), ("ŞEHİR", ["SBP 232"]), ("isletme", ["ISL 361"]),
    ("mat103", ["MAT 103", "MAT 103E"]), ("MAT 103e", ["MAT 103E"]), ("mat-103", ["MAT 103", "MAT 103E"]),
    ("fizik 1", ["FIZ 101", "FIZ 101E"]), ("fizik1", ["FIZ 101", "FIZ 101E"]), ("fizik 2", ["FIZ 102E"]),
    ("fiz", ["FIZ 101", "FIZ 101E", "FIZ 102E"]), ("tur", ["TUR 121", "BLG 223E"]),
    ("yapıları veri", ["BLG 223E"]), ("blg veri", ["BLG 223E"]), ("structures", ["BLG 223E"]),
    ("kimya", ["KIM 101", "CEV 211"]),
    ("istatstik", ["INS 305"]), ("matamatik", ["MAT 103", "MAT 103E"]),
    ("zoroloji", []), ("fizik 9", []), ("???", [])])
def test_BULUYOR(yazilan, beklenen):
    assert _ara(yazilan) == beklenen


def test_yazim_hatasi_yalniz_TAM_ESLESME_yokken():
    """Doğru yazan, benzer adları sonuçların arasında görmüyor."""
    d = [("A 101", "Fizik"), ("B 101", "Fizyk")]
    assert [k for k, _ in DA.ara("fizik", d, lambda x: x[0], lambda x: x[1])] == ["A 101"]


def test_PLANDAKI_ders_esit_yakinlikta_once():
    assert _ara("fizik 1", once=lambda d: d[0] == "FIZ 101E") == ["FIZ 101E", "FIZ 101"]


def test_SITEDE_de_calisiyor():
    """Arayüz ağa kendisi çıkmıyor: statik sitede `/api/...` diye bir adres yok."""
    api = re.search(r"async function apiGonder\(.*?\n\}", K, re.S).group(0)
    assert re.findall(r"fetch\([\"'`]/api", K.replace(api, "")) == []
    assert 'api("/api/courses", {q})' in K
    from itucap import server
    assert "/api/courses" in server.READ_ONLY_PATHS


def test_MOTORUN_her_modulu_siteye_gidiyor():
    """`server` yeni bir modülü içeri alıp ENGINE'e yazılmayınca site açılmıyordu;
    yerelde ve testlerde görünmüyor."""
    for ad in site_kur.ENGINE:
        agac = ast.parse((KOK / "src/itucap" / f"{ad}.py").read_text(encoding="utf-8"))
        for d in agac.body:
            if isinstance(d, ast.ImportFrom) and d.level == 1:
                gereken = [d.module.split(".")[0]] if d.module else [a.name for a in d.names]
                eksik = [m for m in gereken if (KOK / f"src/itucap/{m}.py").is_file() and m not in site_kur.ENGINE]
                assert not eksik, f"{ad}.py → {eksik} siteye kopyalanmıyor"


def test_sayfadaki_suzgecler_de_katliyor():
    for parca in ("hosgorKatla(anadalQ.value)", "hosgorKatla(filtre)", "hosgorKatla(araInp.value)", "hosgorKatla(aranan)"):
        assert parca in K, parca
