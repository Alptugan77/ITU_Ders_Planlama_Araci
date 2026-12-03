"""Faz 161 — 6 yeni özellik:

1. (#2) İstemci tarafı PDF transkript içe aktarımı (`pdf_transkript.py` + `/api/transcript/pdf`)
2. (#4) Yol haritasında planlı yaz okulu dönemleri (`yolharitasi.kur(..., yaz_donemleri=...)`)
3. (#5) Etkileşimli seçmeli bulucu (`#secmeliBul`, `#candPool`, `#candOnline`, AA %)
4. (#7) Kayıtlı alternatif planları yan yana karşılaştırma (`karsilastirDialog`, taban seçimi, AKTS/final/az kontenjan)
5. (#9) Etkileşimli önşart / bağımlılık grafı kaşifi (`#tierAra`, `#tierDetay`, `tierYonluZincir`)
6. (#11) Çok dönemli not dağılımı eğilimi (`.ndtrend`, SVG sparkline, dönem satırları)
"""
from __future__ import annotations

import base64
import json
import pathlib
import re
import shutil
import subprocess
import zlib

import pytest

from itucap import ceviri
from itucap import config
from itucap import db
from itucap import pdf_transkript as PDF
from itucap import prereq as P
from itucap import server as SRV
from itucap import student as ST
from itucap import ui as UI
from itucap import yolharitasi as YH

KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


# ------------------------------------------------------------------ yardımcılar
def _sentetik_pdf(icerik: bytes, *, sikistir: bool = False, cmap: bytes | None = None,
                  sifreli: bool = False) -> bytes:
    """Minimal geçerli PDF baytları üretir (dış bağımlılıksız)."""
    parcalar = [b"%PDF-1.4\n"]
    if cmap is not None:
        parcalar.append(
            b"3 0 obj\n<< /Length " + str(len(cmap)).encode() + b" >>\nstream\n"
            + cmap + b"\nendstream\nendobj\n"
        )
    if sikistir:
        veri = zlib.compress(icerik)
        parcalar.append(
            b"4 0 obj\n<< /Filter /FlateDecode /Length " + str(len(veri)).encode() + b" >>\nstream\n"
            + veri + b"\nendstream\nendobj\n"
        )
    else:
        parcalar.append(
            b"4 0 obj\n<< /Length " + str(len(icerik)).encode() + b" >>\nstream\n"
            + icerik + b"\nendstream\nendobj\n"
        )
    if sifreli:
        parcalar.append(b"trailer << /Encrypt 5 0 R >>\n")
    parcalar.append(b"%%EOF\n")
    return b"".join(parcalar)


def _katalog(tmp_path, dersler, plan, *, gecmis=()):
    tmp_path.mkdir(parents=True, exist_ok=True)
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.execute("INSERT INTO program(code,name,level) VALUES ('AAA','A','LS')")
    for kod, kredi, onsart in dersler:
        con.execute("INSERT INTO course(code,name,credits,ects,prereq_raw)"
                    " VALUES (?,?,?,?,?)", (kod, "Ders " + kod, kredi, kredi + 2, onsart))
    con.execute("INSERT INTO plan(id,program_code,plan_type,title,source)"
                " VALUES (1,'AAA','lisans','x','obs')")
    for i, (kod, donem) in enumerate(plan):
        kredi = next(k for c, k, _ in dersler if c == kod)
        con.execute("INSERT INTO plan_slot(plan_id,slot_kind,course_code,credits,position,"
                    "term_no) VALUES (1,'REQUIRED',?,?,?,?)", (kod, kredi, i, donem))
    for kod, donem_kodu, toplam in gecmis:
        anahtar = kod.rstrip("E") if kod.endswith("E") else kod
        con.execute(
            "INSERT OR IGNORE INTO grade_distribution_alias(course_code,course_key) VALUES (?,?)",
            (kod, anahtar),
        )
        con.execute(
            "INSERT INTO grade_distribution(course_key,term,grade,students,announced,term_name,year_name)"
            " VALUES (?,?,?,?,?,?,?)",
            (anahtar, donem_kodu, "AA", toplam, toplam, "Summer School", "2024-2025"),
        )
    P.parse_all(con)
    con.commit()
    return con


ANADAL = [{"planId": 1, "role": "ANADAL", "label": "anadal", "program": "AAA"}]


# ------------------------------------------------------------------ #2 PDF transkript
def test_PDF_duz_ve_flatedecode_transkript_cikarir():
    stream = (
        b"BT\n/F1 10 Tf\n1 0 0 1 40 720 Tm\n"
        b"(MAT 103E  Mathematics I  4.0  AA) Tj\n"
        b"T*\n"
        b"[(FIZ 101E) -120 (Physics I) -120 (3.0) -120 (BA)] TJ\n"
        b"T*\n"
        b"(BLG 101E  Intro to Info Systems  3.0  CB) Tj\n"
        b"ET\n"
    )
    for sikistir in (False, True):
        ham = _sentetik_pdf(stream, sikistir=sikistir)
        metin = PDF.extract_text(ham)
        assert "MAT 103E" in metin
        assert "FIZ 101E" in metin
        assert "BLG 101E" in metin
        satirlar, _bad = ST.parse_text(metin)
        notlar = {e.course_code: e.grade for e in satirlar}
        assert notlar["MAT 103E"] == "AA"
        assert notlar["FIZ 101E"] == "BA"
        assert notlar["BLG 101E"] == "CB"


def test_PDF_tounicode_cmap_turkce_karakter_cozer():
    cmap = (
        b"/CIDInit /ProcSet findresource begin\n"
        b"2 beginbfchar\n"
        b"<01> <0130>\n"   # İ
        b"<02> <015E>\n"   # Ş
        b"endbfchar\n"
        b"1 beginbfrange\n"
        b"<41> <43> <0041>\n"   # A..C
        b"endbfrange\n"
        b"endcmap\n"
    )
    stream = b"BT\n<01024142> Tj\nET\n"
    ham = _sentetik_pdf(stream, cmap=cmap)
    metin = PDF.extract_text(ham)
    assert "İŞAB" in metin


def test_PDF_base64_ve_hata_durumlari():
    stream = b"BT\n(MAT 103E  Mathematics I  4.0  AA) Tj\nET\n"
    ham = _sentetik_pdf(stream, sikistir=True)
    b64 = "data:application/pdf;base64," + base64.b64encode(ham).decode("ascii")
    assert "MAT 103E" in PDF.extract_text_base64(b64)

    with pytest.raises(ValueError, match="PDF"):
        PDF.extract_text(b"not a pdf at all")
    with pytest.raises(ValueError, match="şifreli"):
        PDF.extract_text(_sentetik_pdf(b"", sifreli=True))
    with pytest.raises(ValueError, match="okunabilir metin"):
        PDF.extract_text(_sentetik_pdf(b"q 0 0 100 100 re f Q"))
    with pytest.raises(ValueError, match="büyük"):
        PDF.extract_text(b"%PDF-1.4\n" + b"0" * (PDF.MAX_PDF_BYTES + 1))


def test_PDF_sunucu_uc_noktasi_ve_ui(tmp_path, monkeypatch):
    assert "/api/transcript/pdf" in SRV.READ_ONLY_PATHS
    site_kur = (pathlib.Path(__file__).resolve().parent.parent / "tools" / "site_kur.py").read_text(encoding="utf-8")
    assert '"pdf_transkript"' in site_kur
    assert 'id="trPdfBtn"' in KAYNAK
    assert 'id="trPdf"' in KAYNAK
    assert '"/api/transcript/pdf"' in KAYNAK

    (tmp_path / "config").mkdir(exist_ok=True)
    (tmp_path / "config" / "settings.toml").write_text(
        '[student]\nanadal_program = "AAA"\nprogram_codes = ["AAA"]\ndonem = 1\n',
        encoding="utf-8",
    )
    con = _katalog(tmp_path, [("MAT 103E", 4, None), ("FIZ 101E", 3, None)],
                   [("MAT 103E", 1), ("FIZ 101E", 1)])
    con.close()
    monkeypatch.setattr(config, "ROOT", tmp_path)
    monkeypatch.setattr(config, "REF_DB", tmp_path / "ref.sqlite3")
    monkeypatch.setattr(config, "USER_DB", tmp_path / "user.sqlite3")

    st = SRV.State()
    try:
        stream = b"BT\n(MAT 103E  Mathematics I  4.0  AA) Tj\nT*\n(FIZ 101E  Physics I  3.0  BB) Tj\nET\n"
        b64 = base64.b64encode(_sentetik_pdf(stream, sikistir=True)).decode("ascii")
        body = st.dispatch("/api/transcript/pdf", {"pdfBase64": b64})
        assert body is not None
        assert "MAT 103E" in body["text"]
        kodlar = {e["course"]: e["grade"] for e in body["preview"]["items"]}
        assert kodlar["MAT 103E"] == "AA"
        assert kodlar["FIZ 101E"] == "BB"

        # Bozuk PDF ValueError fırlatmalı (HTTP katmanı 400'e çeviriyor)
        with pytest.raises(ValueError):
            st.dispatch("/api/transcript/pdf", {"pdfBase64": base64.b64encode(b"junk").decode()})
    finally:
        st.ucon.close()
        st.con.close()


# ------------------------------------------------------------------ #4 Planlı yaz okulu
def test_PLANLI_YAZ_OKULU_yerlestirir_ve_gecmisi_onceliklendirir(tmp_path):
    # Bu dönem 202620 (Bahar). 3 kalan ders var:
    # AAA 101 (4 kr, yaz geçmişi yok), AAA 102 (4 kr, yaz geçmişi VAR), AAA 103 (4 kr, yaz geçmişi VAR).
    # yaz_yuk=9.0 ile 202630 yaz okuluna önce yaz geçmişi olan AAA 102 ve AAA 103 yerleşmeli (8 kr <= 9).
    con = _katalog(
        tmp_path,
        [("AAA 101", 4, None), ("AAA 102", 4, None), ("AAA 103", 4, None)],
        [("AAA 101", 5), ("AAA 102", 5), ("AAA 103", 5)],
        gecmis=[("AAA 102", "202430", 80), ("AAA 103", "202530", 65)],
    )
    h = YH.kur(con, {}, ANADAL, term="202620", donem=4, max_load=21, bu_donem=[],
               yaz_donemleri=["202630"], yaz_yuk=9.0)
    assert [y["code"] for y in h["plannedSummers"]] == ["202630"]
    yaz = next((t for t in h["terms"] if t["code"] == "202630"), None)
    assert yaz is not None
    assert yaz["summer"] is True
    assert yaz["plannedSummer"] is True
    assert yaz["credits"] <= 9.0
    yaz_dersleri = {i["course"]: i for i in yaz["items"]}
    assert set(yaz_dersleri) == {"AAA 102", "AAA 103"}
    assert yaz_dersleri["AAA 102"]["summerVerified"] is True
    assert yaz_dersleri["AAA 103"]["summerVerified"] is True
    assert any("Planlı yaz okulu" in v for v in h["assumptions"])


def test_PLANLI_YAZ_OKULU_gecmissiz_dersi_isaretler_ve_zinciri_kisaltir(tmp_path):
    # AAA 201 (Güz, 3 kr) → AAA 202 (her dönem açılabilir, 3 kr). Bu dönem 202620 (Bahar).
    # Yaz okulu olmadan: 202620 boş → 202710 AAA 201 → 202720 AAA 202 (bitiş 202720).
    # 202630 planlı yaz okulu ile: 202630 AAA 201 (summerVerified=False) → 202710 AAA 202 (bitiş 202710)!
    con = _katalog(
        tmp_path,
        [("AAA 201", 3, None), ("AAA 202", 3, "AAA 201 MIN DD")],
        [("AAA 201", 5), ("AAA 202", None)],
    )
    h_normal = YH.kur(con, {}, ANADAL, term="202620", donem=4, max_load=21, bu_donem=[])
    h_yaz = YH.kur(con, {}, ANADAL, term="202620", donem=4, max_load=21, bu_donem=[],
                   yaz_donemleri=["202630"], yaz_yuk=9.0)
    assert h_normal["programs"][0]["finish"]["code"] == "202720"
    assert h_yaz["programs"][0]["finish"]["code"] == "202710"
    yaz = next(t for t in h_yaz["terms"] if t["code"] == "202630")
    assert yaz["items"][0]["course"] == "AAA 201"
    assert yaz["items"][0]["summerVerified"] is False


def test_PLANLI_YAZ_OKULU_ui_ve_api_baglantisi():
    assert "yazDonemleri" in KAYNAK
    assert "Planlı yaz okulu" in KAYNAK
    assert "data-yaz=" in KAYNAK
    assert "planlı yaz okulu" in KAYNAK
    assert "yaz okulu kaydı yok" in KAYNAK
    srv_src = pathlib.Path(SRV.__file__).read_text(encoding="utf-8")
    assert "yazDonemleri" in srv_src
    assert "yaz_donemleri" in srv_src


# ------------------------------------------------------------------ #5 Seçmeli bulucu
def test_SECMELI_BULUCU_kontrolleri_ve_aa_orani():
    for parca in ('id="candOnline"', 'id="secmeliBul"', 'id="candPool"',
                  "__SECMELI__", "Yalnız seçmeliler", "FILT.online", "FILT.pool", "AA %"):
        assert parca in KAYNAK


# ------------------------------------------------------------------ #7 Alternatif kıyas
def test_ALTERNATIF_KIYAS_filtre_taban_ve_olculer():
    for parca in ('karsilastirDialog("kayitli")', 'class="cmpsuz"', "Kayıtlı ve alternatifler",
                  "data-cmptaban", "taban yap", "Az kontenjan (≤3 yer)", "finaller.ayniGun"):
        assert parca in KAYNAK


# ------------------------------------------------------------------ #9 Önşart kaşifi
def test_ONSART_KASIFI_ui_ve_node_zincir_hesabi():
    for parca in ('id="tierAra"', 'id="tierListe"', 'id="tierTemizle"', 'id="tierDetay"',
                  "function tierYonluZincir", "function renderTierDetay",
                  "Önce gerekenler", "Bu dersin açtıkları", 'class="tierchip"'):
        assert parca in KAYNAK

    m_g = re.search(r"function tierGraph\(tiers\)\{.*?\n\}", KAYNAK, re.S)
    m_y = re.search(r"function tierYonluZincir\(tiers, code\)\{.*?\n\}", KAYNAK, re.S)
    assert m_g and m_y
    node_code = (
        m_g.group(0) + "\n" + m_y.group(0) + "\n"
        "const tiers = [\n"
        "  {tier: 0, courses: [{course:'A', name:'Ders A', credits:3, status:'DONE', needs:[], opens:['B','C']}]},\n"
        "  {tier: 1, courses: [\n"
        "    {course:'B', name:'Ders B', credits:3, status:'READY', needs:['A'], opens:['D']},\n"
        "    {course:'C', name:'Ders C', credits:3, status:'READY', needs:['A'], opens:['D']},\n"
        "  ]},\n"
        "  {tier: 2, courses: [{course:'D', name:'Ders D', credits:4, status:'BLOCKED', needs:['B','C'], opens:['E']}]},\n"
        "  {tier: 3, courses: [{course:'E', name:'Ders E', credits:4, status:'BLOCKED', needs:['D'], opens:[]}]},\n"
        "];\n"
        "const zB = tierYonluZincir(tiers, 'B');\n"
        "const zD = tierYonluZincir(tiers, 'D');\n"
        "const zA = tierYonluZincir(tiers, 'A');\n"
        "console.log(JSON.stringify({\n"
        "  bOnce: zB.once, bSonra: zB.sonra, bDer: zB.derinlik,\n"
        "  dOnce: zD.once, dDogrudanOnce: [...zD.dogrudanOnce], dSonra: zD.sonra,\n"
        "  aDer: zA.derinlik, aSonra: zA.sonra\n"
        "}));\n"
    )
    if shutil.which("node"):
        r = subprocess.run(["node", "-e", node_code], capture_output=True, text=True, check=True)
        out = json.loads(r.stdout)
        assert out["bOnce"] == ["A"]
        assert out["bSonra"] == ["D", "E"]
        assert out["bDer"] == 2
        assert set(out["dOnce"]) == {"A", "B", "C"}
        assert set(out["dDogrudanOnce"]) == {"B", "C"}
        assert out["dSonra"] == ["E"]
        assert out["aDer"] == 3
        assert set(out["aSonra"]) == {"B", "C", "D", "E"}


# ------------------------------------------------------------------ #11 Çok dönemli not eğilimi
def test_NOT_DAGILIMI_COK_DONEMLI_EGILIM_ve_ceviri():
    for parca in ('class="ndtrend"', 'class="ndtrendsvg"', 'class="ndtrendlist"',
                  'class="ndtsatir', "Dönemler arası eğilim", "data-ndterm="):
        assert parca in KAYNAK

    pak = ceviri.paket()
    for tr_metin in (
        "PDF transkript yükle (OBS / e-Devlet)",
        "Planlı yaz okulu (≤9 kr):",
        "Seçmeli bul",
        "Kayıtlı ve alternatifler",
        "Dönemler arası eğilim",
        "Seçimi temizle",
    ):
        assert tr_metin in pak["tam"], f"ceviri.py eksik: {tr_metin}"
