"""Faz 261 — İngilizce arayüz örnek öğrencinin dışındakiler için de tam; bitişik ders adları.

Ölçüm (gerçek katalog, 8 öğrenci): İngilizce ekranda ~330 metin Türkçe kalıyordu;
katalogdaki 11 009 ders adının 715'inde "ve" (ya da "&") önceki sözcüğe yapışıktı."""
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri, normalize, policy, recommend

KOK = Path(__file__).resolve().parents[1]
JS = "".join(p.read_text(encoding="utf-8") for p in sorted((KOK / "src/itucap/arayuz/js").glob("*.js")))


@pytest.mark.parametrize("ad,beklenen", [
    ("Lineer Cebirve Uygulamaları", "Lineer Cebir ve Uygulamaları"),
    ("Bilg. Müh. Girişve Etik", "Bilg. Müh. Giriş ve Etik"),
    ("Çimento Hammad.ve Tekn.", "Çimento Hammad. ve Tekn."),
    ("Kent,Çevreve Toplum", "Kent,Çevre ve Toplum"),
    ("Mimarive Kentsel Mekan KimliğiveYeni Tasarımlar", "Mimari ve Kentsel Mekan Kimliği ve Yeni Tasarımlar"),
    ("Endüstri 4.0ve Dijital Dönüşüm", "Endüstri 4.0 ve Dijital Dönüşüm"),
    ("Sistem Düşüncesive Analizi", "Sistem Düşüncesi ve Analizi"),
    ("Rölöveve Restorasyon Stüdyosu", "Rölöve ve Restorasyon Stüdyosu"),
    # kaynakta İngilizce addaki "and" da "ve" olmuş
    ("Fashion Artve Design I", "Fashion Art and Design I"),
    ("The Theoryve Solfeggio of Basic Music I", "The Theory and Solfeggio of Basic Music I"),
    ("Structural Analysis& Design I", "Structural Analysis & Design I"),
    # "ve" ile biten gerçek sözcükler
    ("Microwave Engineering", "Microwave Engineering"),
    ("Accessibility&Inclusive Design", "Accessibility&Inclusive Design"),
    ("Non-Destructive Testing", "Non-Destructive Testing"),
    ("Otomotive Endüstrisinde Fonksiyonel Emniyetve Güç", "Otomotive Endüstrisinde Fonksiyonel Emniyet ve Güç"),
    ("Aletli Rölöve", "Aletli Rölöve"), ("Veri Yapıları ve Algoritmalar", "Veri Yapıları ve Algoritmalar"),
    ("Venture Capital", "Venture Capital"), ("", ""), (None, None)])
def test_ders_adi(ad, beklenen):
    assert normalize.ders_adi_duzelt(ad) == beklenen
    assert normalize.ders_adi_duzelt(beklenen) == beklenen, "ikinci kez uygulanınca değişmemeli"


def test_katalog_guncelleniyor_ve_yeniden_yuklemede_korunuyor(tmp_path):
    from itucap import db
    from itucap.sources import ituhelper
    con = db.connect(tmp_path / "r.sqlite3", "schema.sql")
    (tmp_path / "courses.psv").write_text("MAT 261|Lineer Cebirve Uyg.|Türkçe|3|5||Yok|\nEHB 401E|Microwave Eng.|İngilizce|3|5||Yok|\n",
                                          encoding="utf-8")
    ituhelper.load_courses(con, tmp_path)
    ad = lambda: dict(con.execute("SELECT code, name FROM course").fetchall())            # noqa: E731
    assert ad() == {"MAT 261": "Lineer Cebir ve Uyg.", "EHB 401E": "Microwave Eng."}
    con.execute("UPDATE course SET name='Lineer Cebirve Uyg.' WHERE code='MAT 261'")       # eski katalog
    assert normalize.ders_adlarini_duzelt(con) == 1 and normalize.ders_adlarini_duzelt(con) == 0
    assert ad()["MAT 261"] == "Lineer Cebir ve Uyg."


def test_site_katalogu_ve_yerel_sunucu_duzeltiyor():
    assert "ders_adlarini_duzelt(con)" in (KOK / "tools/site_kur.py").read_text(encoding="utf-8")
    assert "ders_adlarini_duzelt(state.con)" in (KOK / "src/itucap/server.py").read_text(encoding="utf-8")


def test_onsart_listesinde_dil_esi_TEK():
    """"MIM 304, MIM 304E, MIM 306, MIM 306E +24": yarısı tekrardı."""
    katalog = {"MIM 304", "MIM 304E", "MIM 306", "MIM 306E", "BIL 100E"}
    assert recommend._onsart_ayikla({"MIM 304", "MIM 304E", "MIM 306", "MIM 306E"}, katalog)[0] == "MIM 304, MIM 306"
    # Katalogda yalnız İngilizcesi varsa o kalıyor; olmayan kod öne geçmiyor.
    assert recommend._onsart_ayikla({"BIL 100", "BIL 100E"}, katalog)[0] == "BIL 100E"
    metin, _ = recommend._onsart_ayikla({"MIM 304", "ZZZ 101", "ZZZ 101E"}, katalog)
    assert metin == "MIM 304, ZZZ 101 (⚠ 1 kod katalogda yok; eski kod olabilir)"


def test_GNO_YOKKEN_gerekce_sifir_demiyor():
    var, yok = policy.load_limit(0.0, first_term=True), policy.load_limit(0.0, first_term=True, gno_var=False)
    assert var.maximum == yok.maximum and var.minimum == yok.minimum, "sayı değişmiyor, yalnız gerekçe"
    assert "GNO 0.00" in var.reasons[0] and not any("0.00" in r for r in yok.reasons)
    assert yok.reasons[0].startswith("GNO bilinmediğinden en fazla")
    assert "“GNO 0.00”" not in JS, "ekrandaki düzeltme notu gereksiz kaldı"


def test_ekranda_GELISTIRICI_notu_yok():
    for metin in ("bkz. Faz 23", "uydurmuyoruz", "[katalog_kredi_kosulu] kullan"):
        assert not re.search(r"[`\"'].*" + re.escape(metin) + r".*[`\"']", JS), metin


def test_bulunma_eki():
    assert "'de bitiyor" not in JS and "Güz'de\" : \"Bahar'da\"} da" not in JS
    assert "Güz'de de" in JS and "Bahar'da da" in JS


def test_kaliplar_kendi_metinlerini_ceviriyor():
    """Motorun ürettiği, yalnız belirli öğrencilerde çıkan cümleler."""
    from itucap.yolharitasi import ONCELIK_METNI
    metinler = [*ONCELIK_METNI.values(), *(r for g in (True, False) for f in (True, False)
                for r in policy.load_limit(1.5, first_term=f, final_year=not f, gno_var=g).reasons)]
    for s in metinler:
        assert s in ceviri.TAM or any(re.match(k, s) for k, _ in ceviri.KALIPLAR), s


def test_siradaki_ders_saati_GENEL_kaliba_takilmiyor():
    """"Sıradaki: 13:30", "Pzt 08:30" kalıbına uyup Türkçe kalıyordu; yalnız ders
    günü, dersten önce göründüğü için ölçüm hangi saatte koştuğuna bağlıydı."""
    ilk = next((k, v) for k, v in ceviri.KALIPLAR if re.match(k, "Sıradaki: 13:30"))
    assert ilk[1] == "Next: $1"
    assert "SAATLER" in (KOK / "tools/ceviri_olcumu.py").read_text(encoding="utf-8")


def test_ZORLUK_etiketi_olasilikla_KARISMIYOR():
    """Yatay geçişteki "zor" (= unlikely) zorluk rozetini de "unlikely 8.4" yapıyordu."""
    assert ceviri.TAM["zor"] == "hard" and ceviri.TAM["zayıf"] == "unlikely"
    assert 'zayif: ["zayıf"' in JS


def test_olcum_ASCII_turkceyi_de_goruyor():
    sys.path.insert(0, str(KOK / "tools"))
    import ceviri_olcumu
    s = set(ceviri_olcumu._yalniz_turkce())
    assert {"aday", "havuz", "kural", "zorunlu", "yerine"} <= s
    assert not {"plan", "program", "final", "course", "ders"} & (s - {"ders"})


# ------------------------------------------------------------------ tarayıcı
_OLC = """
import sys, json
sys.path[:0] = ["src", "tools"]
import ceviri_olcumu
print(json.dumps(ceviri_olcumu.olc(sys.argv[1]), ensure_ascii=False))
"""


@pytest.mark.parametrize("ogrenci", ["yeni", "dusuk"])
def test_CANLI_baska_ogrencide_de_turkce_KALMIYOR(ogrenci):
    pytest.importorskip("playwright")
    out = subprocess.run([sys.executable, "-c", _OLC, ogrenci], cwd=KOK, capture_output=True, text=True, timeout=300)
    if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
        pytest.skip("tarayıcı başlatılamadı")
    assert out.returncode == 0, out.stderr[-1500:]
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r.pop("_hata") == []
    assert len(r) > 40, "bütün görünümler ve pencereler gezilmeli"
    assert not {k: v for k, v in r.items() if v}, json.dumps({k: v for k, v in r.items() if v}, ensure_ascii=False, indent=1)[:3000]
