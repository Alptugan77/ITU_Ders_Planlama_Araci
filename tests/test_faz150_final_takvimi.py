"""Faz 150 — final sınav takvimi (OBS /public/FinalTakvimi).

Kullanıcı (02.12.2026): *"also the finals are announced publicly and they
never crash so just implement a finals schedule too"*.

Fixture'lar kaynağın GERÇEK biçiminde (02.12.2026'da ölçüldü: TR ve EN
cevap, çok derslikli yer, "İlgili Bölümce Açıklanacak", aynı CRN'in iki
oturumu, "yayınlanmadı" cevabı); hoca adları UYDURMA.
"""
import json
import pathlib
import sqlite3
import subprocess
import sys
import tempfile

import pytest

from itucap import finaller as FIN
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def _satir(crn, brans, no, ad, tur, yer, gun, saat, tarih):
    return f"""
                <tr>
                    <td>{crn}</td>
                    <td>{brans}</td>
                    <td>{no}</td>
                    <td>{ad}</td>
                    <td>Ay&#x15F;e Y&#x131;lmaz</td>
                    <td>{tur}</td>
                    <td>{yer}</td>
                    <td>{gun}</td>
                    <td>{saat}</td>
                    <td>{tarih}</td>
                </tr>"""


def _tablo(*satirlar):
    return ("""    <table class="table table-bordered table-striped table-hover table-responsive">
        <thead>
            <tr class="table-baslik">
                <th>CRN</th>
                <th>Ders Kodu</th>
            </tr>
        </thead>
        <tbody>
        <tbody>""" + "".join(satirlar) + """
        </tbody>
    </table>""")


TR = _tablo(
    _satir("12462", "BLG", "113E", "Intr.toComp.Eng.and Ethics", "Final S&#x131;nav&#x131;",
           "Ayazağa/Bilgisayar ve Bilişim Binası-Z-19<br />Ayazağa/Bilgisayar ve Bilişim Binası-Z-18",
           "Cuma", "09:00-11:00", "08 Ocak 2027"),
    _satir("12486", "BLG", "212E", "Microprocessor Systems", "Final S&#x131;nav&#x131;",
           "İlgili Bölümce Açıklanacak", "&#xC7;ar&#x15F;amba", "15:00-17:00", "06 Ocak 2027"),
)
EN = _tablo(
    _satir("15122", "ING", "105", "English I", "Final Exam",
           "Maçka/Konservatuvar Binası-İlgili Bölümce Açıklanacak<br />Maçka/Maçka Silahhane Binası-204",
           "Saturday", "12:00-14:00", "02 January 2027"),
    _satir("15122", "ING", "105", "English I", "Final Exam",
           "Maçka/Konservatuvar Binası-İlgili Bölümce Açıklanacak<br />Maçka/Maçka Silahhane Binası-204",
           "Sunday", "10:00-12:00", "03 January 2027"),
    _satir("10999", "MAT", "103", "Matematik I", "Additional Exam",
           "İlgili Bölümce Açıklanacak", "Tuesday", "09:00-12:30", "12 January 2027"),
)
YOK = """    <div>
        <span>
            <b>Final exam schedules for classes affiliated with this branch code have not been published.</b>
        </span>
    </div>
"""
SAYFA = """<form id="finalTakvimiSearchForm"><select class="form-control" name="DersBransKoduId">
<option value="">Select Course Code</option>
<option value="217">AAR</option>
<option value="3">BLG</option>
</select></form>"""


def test_TR_cevap():
    r = FIN.parse(TR)
    assert [x.crn for x in r] == ["12462", "12486"]
    a = r[0]
    assert (a.course_code, a.exam_date, a.start_min, a.end_min, a.kind) == (
        "BLG 113E", "2027-01-08", 540, 660, "final")
    # İki derslik ayrı ayrı, `<br />` ile ayrılmış — yapışık değil.
    assert a.place == ("Ayazağa/Bilgisayar ve Bilişim Binası-Z-19 · "
                       "Ayazağa/Bilgisayar ve Bilişim Binası-Z-18")
    assert not a.place_tba
    # "İlgili Bölümce Açıklanacak" bir yer adı DEĞİL.
    assert r[1].place is None and r[1].place_tba
    assert r[1].exam_date == "2027-01-06"


def test_EN_cevap_cift_oturum_ve_ek_sinav():
    r = FIN.parse(EN)
    ing = [x for x in r if x.crn == "15122"]
    assert [(x.exam_date, x.start_min) for x in ing] == [("2027-01-02", 720), ("2027-01-03", 600)]
    # İlan edilmemiş parça atılıyor, ilan edilen derslik kalıyor.
    assert ing[0].place == "Maçka/Maçka Silahhane Binası-204" and not ing[0].place_tba
    ek = next(x for x in r if x.crn == "10999")
    assert ek.kind == "ek" and ek.end_min == 12 * 60 + 30 and ek.place is None


def test_YAYINLANMADI_sessiz_sifir_degil():
    with pytest.raises(FIN.NotPublished):
        FIN.parse(YOK)


def test_OKUNAMAYAN_satir_hata_verir():
    bozuk = _tablo(_satir("1", "BLG", "1", "x", "Final Exam", "", "Friday", "sabah", "08 January 2027"))
    with pytest.raises(ValueError):
        FIN.parse(bozuk)
    with pytest.raises(ValueError):
        FIN.tarih("08 Brumaire 2027")


def test_BRANS_listesi():
    assert FIN.parse_branches(SAYFA) == [("217", "AAR"), ("3", "BLG")]
    with pytest.raises(ValueError):
        FIN.parse_branches("<html></html>")


def _db():
    con = sqlite3.connect(":memory:")
    con.executescript((KOK / "src" / "itucap" / "schema.sql").read_text(encoding="utf-8"))
    return con


def test_SAKLA_ve_OKU():
    con = _db()
    FIN.store(con, "ING", [x for x in FIN.parse(EN) if x.crn == "15122"])
    FIN.store(con, "BLG", FIN.parse(TR))
    m = FIN.by_crn(con)
    assert [o["date"] for o in m["15122"]] == ["2027-01-02", "2027-01-03"]
    assert m["12486"][0]["tba"] and m["12486"][0]["place"] == ""
    assert FIN.oturumlar(con, "12462")[0]["start"] == 540
    # Yeniden çekim branşı YENİLER (yer/saat değişebiliyor), ekleme yapmaz.
    FIN.store(con, "BLG", FIN.parse(TR)[:1])
    assert "12486" not in FIN.by_crn(con)
    FIN.store(con, "AAR", [], status="yayinlanmamis")
    assert con.execute("SELECT status FROM final_exam_run WHERE branch='AAR'").fetchone()[0] \
        == "yayinlanmamis"
    oz = FIN.ozet(con)
    assert oz["crns"] == 2 and oz["first"] == "2027-01-02" and oz["fetched"]


def test_ESKI_katalog_tablosuz_calisir():
    con = sqlite3.connect(":memory:")
    assert FIN.by_crn(con) == {} and FIN.oturumlar(con, "1") == [] and FIN.ozet(con) is None


def test_SITEYE_giriyor_ve_kazima_disarida():
    sys.path.insert(0, str(KOK / "tools"))
    import site_kur
    assert "finaller" in site_kur.ENGINE
    kaynak = (KOK / "src" / "itucap" / "finaller.py").read_text(encoding="utf-8")
    kod = kaynak.split('"""', 2)[2]                       # baş notundan sonrası
    for yasak in ("httpx", "selectolax", "sources"):
        assert yasak not in kod, yasak


def test_ARAYUZ_baglari():
    assert '"finals": _finaller.get(sec.crn, [])' in K
    assert '"finalOzet": FIN.ozet(con)' in K
    assert 'finals: x.finals || [],' in K                # CRN'den yükle yolu
    assert "renderFinaller();" in K
    assert 'id="finalBody"' in K
    srv = (KOK / "src" / "itucap" / "server.py").read_text(encoding="utf-8")
    assert '"finals": UI.FIN.oturumlar(self.con, crn)' in srv


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    hatalar = []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => gorunumAc('schedSection')"); pg.wait_for_timeout(300)
    print("OUT:" + json.dumps(pg.evaluate("""() => {
      const el = document.querySelector('#finalBody');
      const beklenen = picks().flatMap(p => (p.sec.finals || []).map(f => f.date + ' ' + f.start)).sort();
      return {gorunur: !el.hidden && el.offsetHeight > 0,
              satir: [...el.querySelectorAll('.finalsatir')].map(s => s.innerText.replace(/\\s+/g, ' ')),
              beklenen,
              eksik: (el.querySelector('.finaleksik') || {}).innerText || '',
              secilen: picks().map(p => p.cand.course),
              ics: icsMetni().metin.split('\\r\\n').filter(s => s.startsWith('DTSTART:2027') || s.startsWith('SUMMARY:Final'))};
    }"""), ensure_ascii=False))
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_vitrin(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    o = json.loads(c["OUT"])
    assert o["gorunur"]
    assert len(o["satir"]) == len(o["beklenen"]) >= 3
    # Tarih sırası: ilk satır en erken sınav (vitrinde GEO 315E, 4 Ocak).
    assert o["satir"][0].startswith("4 OCA") or "GEO 315E" in o["satir"][0]
    # Yer ilan edilmemişse yer adı gibi basılmıyor.
    assert any("yer bölümce duyurulacak" in s for s in o["satir"])
    assert not any("İlgili Bölümce" in s for s in o["satir"])
    # Vitrinde GEO 351E'nin finali yok — "finali yok" denmiyor, adı yazıyor.
    if "GEO 351E" in o["secilen"]:
        assert "GEO 351E" in o["eksik"]
    # Takvim dosyasında finaller GERÇEK tarihle.
    assert any(s.startswith("SUMMARY:Final:") for s in o["ics"])
    assert any(s.startswith("DTSTART:20270104T090000") for s in o["ics"]) or \
        len([s for s in o["ics"] if s.startswith("DTSTART:2027")]) == len(o["beklenen"])
