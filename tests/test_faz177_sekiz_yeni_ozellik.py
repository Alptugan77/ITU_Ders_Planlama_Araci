"""Faz 177 — İTÜ'ye özgü sekiz yeni özelliğin doğrulaması.

1. %30 / %100 İngilizce kredi oranı (Lisans Yönetmeliği MADDE 14/4 ve 31/1; Faz 188)
2. Kepler kayıt sabahı hızlı sıra + Plan-B CRN zinciri
3. Bitirme (4901/4902) 95 kredi kapısı + zorunlu staj özeti
4. Yerleşkeler arası ulaşım matrisi
5. Kurum içi yatay geçiş simülatörü
6. Şube dolma hızı + `make watch` parçası
7. Danışman / FYK dilekçe taslakları (kişisel veri SAKLANMAZ)
8. Sıfır bilgili şifreli QR + `#sync=` bağlantı aktarımı
"""

from __future__ import annotations

import base64
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import basvuru as B
from itucap import changes as CH
from itucap import db
from itucap import policy as POL
from itucap import recommend as REC
from itucap import rules as R
from itucap import student as ST
from itucap import ui as UI

ROOT = Path(__file__).resolve().parents[1]
KURALLAR = ROOT / "config" / "kurallar.toml"
_HTML = UI.kaynak()


@pytest.fixture(autouse=True)
def no_real_waivers(monkeypatch, tmp_path):
    from itucap import declared
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")


def _blok(bas: str, son_fn: str) -> str:
    """`bas` işaretinden `son_fn` fonksiyonunun kapanışına (sütun 0'daki `}`) kadar."""
    i = _HTML.index(bas)
    j = _HTML.index("\n}\n", _HTML.index(son_fn, i)) + 3
    return _HTML[i:j]


def _node(kod: str) -> dict:
    out = subprocess.check_output(["node", "-e", kod], text=True, timeout=120)
    return json.loads(out.strip().splitlines()[-1])


# ------------------------------------------------------------------ veri
@pytest.fixture()
def dbs(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    con.executemany(
        "INSERT INTO course(code,name,language,credits,ects) VALUES (?,?,?,?,?)",
        [("MAT 103E", "Matematik I", "İngilizce", 4.0, 6.0),
         ("FIZ 101E", "Fizik I", "İngilizce", 3.0, 5.0),
         ("TUR 101", "Türk Dili I", "Türkçe", 2.0, 2.0),
         ("BLG 101", "Bilgisayara Giriş", "Türkçe", 3.0, 5.0),
         ("BLG 301E", "Seçmeli A", "İngilizce", 3.0, 5.0),
         ("BLG 302", "Seçmeli B", "Türkçe", 3.0, 5.0),
         ("BLG 112E", "Programlama", "İngilizce", 3.0, 5.0),
         ("END 201E", "Endüstri", "İngilizce", 3.0, 5.0),
         ("BLG 4901E", "Bitirme Tasarım Projesi I", "İngilizce", 3.0, 8.0),
         ("BLG 4902E", "Bitirme Tasarım Projesi II", "İngilizce", 3.0, 8.0)])
    con.executemany("INSERT INTO program(code,name,faculty,level) VALUES (?,?,?,?)",
                    [("BLG", "Bilgisayar Müh.", "BBF", "LS"),
                     ("BLGE", "Bilgisayar Müh. (%100 İng.)", "BBF", "LS"),
                     ("END", "Endüstri Müh.", "ISL", "LS"),
                     ("GEO", "Geomatik Müh.", "INS", "LS")])
    con.executemany("INSERT INTO plan(id,program_code,plan_type,title) VALUES (?,?,?,?)",
                    [(20, "BLG", "lisans", "BLG Lisans"),
                     (21, "BLGE", "lisans", "BLGE Lisans"),
                     (11, "END", "lisans", "END Lisans"),
                     (12, "GEO", "lisans", "GEO Lisans")])
    slots = [
        (20, 1, "REQUIRED", "MAT 103E", 4.0, 1),
        (20, 1, "REQUIRED", "FIZ 101E", 3.0, 2),
        (20, 1, "REQUIRED", "TUR 101", 2.0, 3),
        (20, 1, "REQUIRED", "BLG 101", 3.0, 4),
        (20, 7, "ELECTIVE_POOL", None, 3.0, 5),
        (20, 7, "REQUIRED", "BLG 4901E", 3.0, 6),
        (21, 1, "REQUIRED", "MAT 103E", 4.0, 1),
        (21, 1, "REQUIRED", "FIZ 101E", 3.0, 2),
        (11, 1, "REQUIRED", "END 201E", 3.0, 1),
        (11, 1, "REQUIRED", "MAT 103E", 4.0, 2),
        (12, 1, "REQUIRED", "MAT 103E", 4.0, 1),
    ]
    con.executemany(
        """INSERT INTO plan_slot(plan_id,term_no,slot_kind,course_code,credits,position)
           VALUES (?,?,?,?,?,?)""", slots)
    havuz = con.execute(
        "SELECT id FROM plan_slot WHERE plan_id=20 AND slot_kind='ELECTIVE_POOL'").fetchone()[0]
    con.executemany("INSERT INTO pool_option(slot_id,course_code) VALUES (?,?)",
                    [(havuz, "BLG 301E"), (havuz, "BLG 302")])
    con.commit()
    con.row_factory = sqlite3.Row
    ucon.execute("INSERT INTO student(id,label) VALUES (1,'ben')")
    ucon.commit()
    return con, ucon


def _grade(ucon, code, grade):
    ucon.execute(
        """INSERT INTO earned_course(student_id,course_code,grade,status,source)
           VALUES (1,?,?,'PASSED','test')""", (code, grade))
    ucon.commit()


# ============================================== #1 %30 / %100 İngilizce kredi
@pytest.mark.parametrize("kod,dil,beklenen", [
    ("MAT 103E", None, True),
    ("FIZ 101EL", None, True),
    ("MAT 103", None, False),
    ("MAT 103", "İngilizce", True),
    ("MAT 103E", "Türkçe", False),
    ("", None, False),
])
def test_1_ingilizce_ders_mi(kod, dil, beklenen):
    assert R.ingilizce_ders_mi(kod, dil) is beklenen


def test_1_yuzde30_oran_ve_hedef(dbs):
    con, _ = dbs
    d = POL.ingilizce_kredi_durumu(con, 20, "BLG", {"MAT 103E": "AA"},
                                   equivalences=[], path=KURALLAR)
    assert d["mode"] == "yuzde30" and d["minRatio"] == 0.30
    assert d["totalCredits"] == 18.0
    assert d["englishDone"] == 4.0
    assert d["currentRatio"] == round(100 * 4 / 18, 1)
    assert d["targetCredits"] == 5.4
    # Garanti: geçilen MAT 103E + kalan zorunlu FIZ 101E + BLG 4901E.
    assert d["guaranteedEnglish"] == 10.0
    assert d["electiveEnglishPoolCredits"] == 3.0     # BLG 301E | BLG 302 karışık havuz
    assert d["electiveEnglishNeeded"] == 0.0
    assert d["ok"] is False
    assert "MADDE 14/4" in d["source"] and "31/1" in d["source"]

    tamam = POL.ingilizce_kredi_durumu(con, 20, "BLG", {"MAT 103E": "AA", "FIZ 101E": "BB"},
                                       equivalences=[], path=KURALLAR)
    assert tamam["englishDone"] == 7.0 and tamam["ok"] is True


def test_1_yuzde100_program_ve_gecersiz_plan(dbs):
    con, _ = dbs
    d = POL.ingilizce_kredi_durumu(con, 21, "BLGE", {"MAT 103E": "AA"},
                                   equivalences=[], path=KURALLAR)
    assert d["mode"] == "yuzde100" and d["minRatio"] == 1.0
    assert d["targetCredits"] is None and d["electiveEnglishNeeded"] == 0.0
    assert d["ok"] is False
    assert POL.ingilizce_kredi_durumu(con, 21, "BLGE", {"MAT 103E": "AA", "FIZ 101E": "CC"},
                                      equivalences=[], path=KURALLAR)["ok"] is True
    assert POL.ingilizce_kredi_durumu(con, None, "BLG", {}) is None
    assert POL.ingilizce_kredi_durumu(con, 999, "BLG", {}) is None


def test_1_yol_haritasi_ve_arayuz_baglantilari():
    yh = (ROOT / "src" / "itucap" / "yolharitasi.py").read_text(encoding="utf-8")
    assert '"englishProjected"' in yh and '"summerInternshipNote"' in yh
    for isaret in ('"englishRatio": POL.ingilizce_kredi_durumu(', "ingilizceKrediEsikHTML",
                   "ingilizcePanelSatirHTML"):
        assert isaret in _HTML


# ================================================= #2 Kepler savaş modu (Node)
def test_2_kepler_kitlik_sirasi_sekme_ve_plan_b():
    mod = _blok("function subeHizEtiketi(sec){", "function keplerYedekZinciri(")
    senaryo = r"""
    const esc = s => String(s);
    const ust = (a, b) => (a.meetings || []).some(x => (b.meetings || []).some(y =>
      x.day === y.day && x.start < y.end && y.start < x.end));
    const clash = (a, b) => ust(a, b);
    const toplant = (day) => [{day, start: 510, end: 689}];
    const ADAYLAR = [{course: "ITB 202E", slots: ["S1"], sections: [
      {crn: "10020", free: 9, meetings: toplant(1)},     // BLG 223E ile çakışıyor
      {crn: "10021", free: 4, meetings: toplant(4)},
    ]}];
    const M = () => ({candidates: ADAYLAR});
    const list = [
      {cand: {course: "BLG 223E", role: "ANADAL", slots: []},
       sec: {crn: "10001", free: 20, velocity: {band: "rahat", snapshots: 3, delta: 1}, meetings: toplant(1)}},
      {cand: {course: "MAT 271E", role: "ANADAL", slots: []},
       sec: {crn: "10002", free: 0, velocity: {band: "tukendi"}, meetings: toplant(2)}},
      {cand: {course: "ITB 201E", role: "ANADAL", slots: ["S1"]},
       sec: {crn: "10003", free: 2, velocity: {band: "kritik", snapshots: 1, delta: 0}, meetings: toplant(3)}},
    ];
    const alt = new Map([["MAT 271E", [{s: {crn: "10012", free: 5}, carpisan: []}]]]);
    const z = keplerYedekZinciri(list, alt);
    console.log(JSON.stringify({
      sira: z.oncelikSirasi.map(p => p.sec.crn), sekme: z.sekmeSatiri, bosluk: z.oncelikSatiri,
      planB: z.planB, degisiklik: z.degisiklik,
      havuz: [...z.havuzYedek.entries()].map(([k, v]) => [k, v.map(x => x.sec.crn)]),
      etiketKritik: subeHizEtiketi(list[2].sec), etiketYok: subeHizEtiketi({}),
      rozetKritik: subeHizRozet(list[2].sec), rozetDengeli: subeHizRozet({velocity: {band: "dengeli"}}),
      rozetRahatTek: subeHizRozet({velocity: {band: "rahat", snapshots: 1}}),
      rozetHizli: subeHizRozet({velocity: {band: "hizli", snapshots: 3, delta: 7}}),
      watch: watchYapilandirmaHTML(["BLG 223E", "BLG 223E", "MAT 271E", null]),
      watchBos: watchYapilandirmaHTML([]),
    }));
    """
    r = _node(mod + "\n" + senaryo)
    assert r["sira"] == ["10002", "10003", "10001"]          # tükenen → kritik → rahat
    assert r["sekme"] == "10002\t10003\t10001"
    assert r["bosluk"] == "10002 10003 10001"
    assert r["havuz"] == [["ITB 201E", ["10021"]]]           # 10020 çakıştığı için elendi
    assert r["planB"] == "10012 10021 10001"
    assert [(d["kind"], d["crn"]) for d in r["degisiklik"]] == [("sube", "10012"), ("havuz", "10021")]
    assert r["degisiklik"][1]["toCourse"] == "ITB 202E"
    assert r["etiketKritik"]["band"] == "kritik" and r["etiketYok"] is None
    assert "hizkritik" in r["rozetKritik"] and r["rozetDengeli"] == "" and r["rozetRahatTek"] == ""
    assert "3 taramada +7 kayıt" in r["rozetHizli"]
    assert 'izleme = [&quot;BLG 223E&quot;' in r["watch"] or 'izleme = ["BLG 223E", "MAT 271E"]' in r["watch"]
    assert 'make watch ARGS="--kayit"' in r["watch"] or "make watch ARGS=&quot;--kayit&quot;" in r["watch"]
    assert r["watchBos"] == ""


# ========================================= #3 Bitirme kapısı + staj özeti
def test_3_bitirme_kapisi_ve_staj(dbs):
    con, _ = dbs
    plan = ["MAT 103E", "BLG 4901E", "BLG 4902E", "TUR 101"]
    az = POL.staj_bitirme_ozeti(con, {}, plan, 60.0, path=KURALLAR)
    assert az["bitirmeReady"] is False and az["bitirmeMissing"] == 35.0
    assert az["bitirmeCourses"] == ["BLG 4901E", "BLG 4902E"]
    assert az["bitirmeDone"] == []
    assert az["internshipEligibleNow"] is True and az["defaultDays"] == 45
    assert az["bitirmeMinCredits"] == 95.0 and az["internshipMinCredits"] == 30.0

    cok = POL.staj_bitirme_ozeti(con, {"BLG 4901E": "BA"}, plan, 96.0, path=KURALLAR)
    assert cok["bitirmeReady"] is True and cok["bitirmeMissing"] == 0.0
    assert cok["bitirmeDone"] == ["BLG 4901E"]
    assert POL.staj_bitirme_ozeti(con, {}, plan, 10.0, path=KURALLAR)["internshipEligibleNow"] is False


def test_3_staj_kaydi_yedek_anahtarlarinda_birebir():
    app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")
    k_ui = re.findall(r'"([^"]+)"', re.search(
        r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", _HTML).group(1))
    k_app = re.findall(r'"([^"]+)"', re.search(
        r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", app_js).group(1))
    assert k_ui == k_app and "stajKayit" in k_ui
    assert "stajKayit" in ST.YEREL_ANAHTARLAR
    for isaret in ("function stajKayitOku(", "function stajKalanGun(", "stajBitirmeHTML",
                   '"milestones": POL.staj_bitirme_ozeti('):
        assert isaret in _HTML


# ============================================ #4 Yerleşkeler arası ulaşım
@pytest.mark.parametrize("a,b,dk", [
    ("Gümüşsuyu Yerleşkesi", "Taşkışla Yerleşkesi", 20),
    ("Taşkışla", "Maçka", 25),
    ("Ayazağa Yerleşkesi", "Maçka Yerleşkesi", 60),
    ("Tuzla", "Ayazağa", 120),
    ("Maçka", "Tuzla", 110),
])
def test_4_kampus_gecis_bilgisi(a, b, dk):
    sure, yol = REC.kampus_gecis_bilgisi(a, b)
    assert sure == dk and yol
    assert REC.kampus_gecis_bilgisi(b, a)[0] == dk                   # simetrik


def test_4_ayni_veya_bilinmeyen_yerleske():
    assert REC.kampus_gecis_bilgisi("Ayazağa", "Ayazağa Yerleşkesi") is None
    assert REC.kampus_gecis_bilgisi(None, "Maçka") is None
    assert REC.kampus_gecis_bilgisi("Ayazağa", "Bilinmeyen")[0] == REC.YERLESKE_ESIK_DK


def _sec(crn, course, bas, bit, kampus):
    return REC.Section(crn, course, None, 40, 0,
                       (REC.Meeting(1, bas, bit, "D1", "X", kampus),), None)


def _prog(*secs):
    def cand(s):
        c = REC.Candidate(course=s.course, name=s.course, role="ANADAL", ects=5.0, credits=3.0,
                          unlocks=0, tier=0, critical=False, required=True, sections=[s])
        c.score = 50.0
        return c
    return REC.Schedule([REC.Pick(cand(s), s) for s in secs])


@pytest.mark.parametrize("ilk,ikinci,beklenen", [
    (("Gümüşsuyu", 510, 689), ("Taşkışla", 711, 809), 0),    # 22 dk ≥ 20 dk
    (("Gümüşsuyu", 510, 689), ("Taşkışla", 700, 809), 1),    # 11 dk < 20 dk
    (("Ayazağa", 510, 689), ("Tuzla", 769, 869), 1),         # 80 dk < 120 dk
    (("Ayazağa", 510, 689), ("Tuzla", 809, 869), 0),         # 120 dk
])
def test_4_sikisik_gecis_matrisi(ilk, ikinci, beklenen):
    a = _sec("1", "A", ilk[1], ilk[2], ilk[0])
    b = _sec("2", "B", ikinci[1], ikinci[2], ikinci[0])
    assert _prog(a, b).sikisik_gecisler() == beklenen


def test_4_js_tablosu_python_ile_ayni():
    mod = _blok("const KAMPUS_ULASIM_TABLOSU", "function kampusGecisAnalizi(")
    senaryo = r"""
    const g = kampusGecisAnalizi([
      {cand: {course: "A"}, sec: {online: false, meetings: [{day: 1, start: 510, end: 689, campus: "Ayazağa Yerleşkesi"}]}},
      {cand: {course: "B"}, sec: {online: false, meetings: [{day: 1, start: 769, end: 869, campus: "Tuzla Yerleşkesi"}]}},
      {cand: {course: "C"}, sec: {online: true, meetings: [{day: 1, start: 870, end: 929, campus: "Maçka"}]}},
    ]);
    console.log(JSON.stringify({tablo: KAMPUS_ULASIM_TABLOSU, g,
      ayni: kampusUlasimBilgisi("Maçka", "Maçka Yerleşkesi")}));
    """
    r = _node(mod + "\n" + senaryo)
    py = {"|".join(k): v[0] for k, v in REC.KAMPUS_ULASIM.items()}
    assert {k: v[0] for k, v in r["tablo"].items()} == py
    assert len(r["g"]) == 1 and r["g"][0]["ara"] == 80 and r["g"][0]["esik"] == 120
    assert r["g"][0]["nereden"] == "Ayazağa" and r["g"][0]["nereye"] == "Tuzla"
    assert r["ayni"] is None


# =============================================== #5 Kurum içi yatay geçiş
def test_5_yatay_survey(dbs):
    con, ucon = dbs
    _grade(ucon, "MAT 103E", "AA")
    _grade(ucon, "FIZ 101E", "BB")
    s = B.yatay_survey(con, ucon, 1, anadal="GEO", donem=2,
                       current_term_credits=18.0, rules_path=KURALLAR)
    assert s["kind"] == "yatay"
    assert s["gpa"] == pytest.approx(25 / 7, abs=0.01)
    checks = {c["key"]: c for c in s["checks"]}
    assert checks["yatay_gno"]["ok"] is True
    assert checks["kredi_penceresi"]["ok"] is False              # 7 kredi < 30
    assert checks["osym_taban"]["ok"] is None and checks["dil_yeterlilik"]["ok"] is None
    assert s["unknownCount"] == 2 and s["eligible"] is False
    hedef = {t["targetGpa"]: t for t in s["targetTermGpa"]}
    assert hedef[2.50]["neededTermGpa"] == round((2.5 * 25 - 25) / 18, 2)
    assert hedef[3.00]["neededTermGpa"] == round((3.0 * 25 - 25) / 18, 2)
    assert hedef[3.25]["neededTermGpa"] == round((3.25 * 25 - 25) / 18, 2)
    assert all(t["reachable"] for t in s["targetTermGpa"])
    kodlar = [o["code"] for o in s["options"]]
    assert "GEO" not in kodlar                                   # kendi anadalı hariç
    bilg = {o["code"]: o for o in s["options"]}
    assert bilg["BLGE"]["alreadyCount"] == 2 and bilg["BLGE"]["transferredCredits"] == 7.0
    assert bilg["END"]["alreadyCount"] == 1 and bilg["END"]["transferredCredits"] == 4.0
    assert kodlar.index("BLGE") < kodlar.index("END")


def test_5_transkriptsiz_yatay_bilinmiyor(dbs):
    con, ucon = dbs
    s = B.yatay_survey(con, ucon, 1, anadal="GEO", rules_path=KURALLAR)
    assert all(c["ok"] is None for c in s["checks"])
    assert s["targetTermGpa"] == [] and s["eligible"] is True


def test_5_js_hedef_donem_gno():
    mod = _blok("function yatayGerekenDonemGno(", "function yatayGerekenDonemGno(")
    r = _node(mod + r"""
    console.log(JSON.stringify({
      a: yatayGerekenDonemGno(3.0, 18, {gpa: 2.5, gpaCredits: 60, gpaPoints: 150}),
      b: yatayGerekenDonemGno(2.5, 18, {gpa: 3.2, gpaCredits: 60}),
      c: yatayGerekenDonemGno(3.5, 6, {gpa: 2.0, gpaCredits: 90}),
      d: yatayGerekenDonemGno(3.0, 18, {gpa: 2.5, gpaCredits: 0}),
    }));""")
    assert r["a"]["requiredTermGpa"] == round((3.0 * 78 - 150) / 18, 2) and not r["a"]["alreadyMet"]
    assert r["b"]["alreadyMet"] is True
    assert r["c"]["achievable"] is False
    assert r["d"] is None


# ======================================== #6 Dolma hızı + make watch
@pytest.fixture()
def lcon(tmp_path):
    con = db.connect(tmp_path / "ref2.sqlite3", "schema.sql")
    con.row_factory = sqlite3.Row
    return con


def _ders(con, crn, cap, enr):
    con.execute("INSERT OR REPLACE INTO lesson(crn,course_code,capacity,enrolled) VALUES (?,?,?,?)",
                (crn, "X " + crn, cap, enr))
    con.commit()


def test_6_tek_goruntu_kademeleri(lcon):
    for crn, cap, enr in [("1", 40, 40), ("2", 40, 38), ("3", 40, 5), ("4", 40, 20), ("5", 0, 0)]:
        _ders(lcon, crn, cap, enr)
    v = CH.fill_velocity(lcon)
    assert {k: x["band"] for k, x in v.items()} == {
        "1": "tukendi", "2": "kritik", "3": "rahat", "4": "dengeli"}
    assert all(x["delta"] == 0 and x["snapshots"] == 0 for x in v.values())


def test_6_coklu_goruntu_hiz(lcon):
    for crn, cap, enr in [("1", 40, 30), ("2", 40, 10), ("3", 40, 4), ("4", 40, 15)]:
        _ders(lcon, crn, cap, enr)
    CH.take(lcon, "2026-09-01T08:00:00")
    for crn, cap, enr in [("1", 40, 40), ("2", 40, 19), ("3", 40, 5), ("4", 40, 17)]:
        _ders(lcon, crn, cap, enr)
    CH.take(lcon, "2026-09-01T09:00:00")
    v = CH.fill_velocity(lcon)
    assert v["1"]["band"] == "tukendi" and v["1"]["delta"] == 10
    assert v["2"]["band"] == "hizli" and v["2"]["recentDelta"] == 9
    assert v["3"]["band"] == "rahat"
    assert v["4"]["band"] == "dengeli" and v["4"]["delta"] == 2
    assert v["2"]["snapshots"] == 2


def test_6_arayuz_baglantilari():
    assert '"velocity": _hiz.get(sec.crn)' in _HTML
    assert "watchYapilandirmaHTML(" in _HTML.split("function renderBlockers(", 1)[1][:20000]


# =========================================== #7 Dilekçe taslakları (Node)
def test_7_dilekce_dort_tur():
    mod = _blok("function dilekceMetniUret(", "function dilekceMetniUret(")
    r = _node(r"""
    const DATA = {anadal: "BLG", gpa: {value: 3.12}, donem: 5, maxLoad: 24,
      openEquivalents: [{course: "BLG 210E", replaces: ["BLG 210"]}], secondFloor: {min: 9},
      blockers: [{course: "MAT 281E"}]};
    const SETUP = {};
    const picks = () => [{cand: {course: "BLG 335E"}, sec: {crn: "21234", free: 0}}];
    const totals = () => ({credits: 27});
    const SECONDS = () => [{program: "END"}];
    """ + mod + r"""
    const meta = {ad: "Ada Lovelace", no: "150210001", gerekce: "Mezuniyet dönemi"};
    console.log(JSON.stringify({
      denklik: dilekceMetniUret("denklik", meta),
      taban: dilekceMetniUret("taban_indirim", meta),
      kredi: dilekceMetniUret("kredi_asim", meta),
      cakisma: dilekceMetniUret("cakisma", meta),
      bos: dilekceMetniUret("denklik", {}),
    }));""")
    assert "Ders Denklik" in r["denklik"] and "BLG 210E (BLG 210)" in r["denklik"]
    assert "Madde 11" in r["taban"] and "9 kredi" in r["taban"] and "END" in r["taban"]
    assert "Madde 17" in r["kredi"] and "27 kredi" in r["kredi"] and "3.12" in r["kredi"]
    assert "21234" in r["cakisma"] and "MAT 281E" in r["cakisma"]
    for metin in (r["denklik"], r["taban"], r["kredi"], r["cakisma"]):
        assert "Ada Lovelace" in metin and "150210001" in metin and "Mezuniyet dönemi" in metin
    assert "[AD SOYAD]" in r["bos"] and "[ÖĞRENCİ NO]" in r["bos"]


def test_7_dilekce_kisisel_veri_saklamaz():
    """Ad/numara yalnız DOM'da: `wireDilekce` hiçbir kalıcı depoya yazmaz."""
    wire = _blok("function wireDilekce(", "function wireDilekce(")
    for yasak in ("localStorage", "kvYaz", "/api/kv", "indexedDB", "history.", "location."):
        assert yasak not in wire, yasak
    assert 'id="dilAdSoyad" autocomplete="off"' in _HTML
    assert 'id="dilOgrNo" autocomplete="off"' in _HTML
    assert "dilAdSoyad" not in re.search(
        r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[([^\]]+)\]", _HTML).group(1)


# ================================ #8 Şifreli paket + QR (Node WebCrypto)
def test_8_sifreli_paket_ve_qr():
    mod = _blok("const _QR_EC_L = [", "async function sifreliPaketCoz(")
    r = _node(mod + r"""
    (async () => {
      const veri = {setup: {anadalProgram: "BLG"}, transcript: [["MAT 103E", "AA"]], gizli: "Ada Lovelace"};
      const kod = await sifreliPaketUret(veri, "parola123");
      const geri = await sifreliPaketCoz(kod, "parola123");
      const url = await sifreliPaketCoz("https://x.example/#sync=" + kod, "parola123");
      let yanlis = "";
      try { await sifreliPaketCoz(kod, "yanlis!!"); } catch(e) { yanlis = e.message; }
      let kisa = "";
      try { await sifreliPaketUret(veri, "abc"); } catch(e) { kisa = e.message; }
      let bicim = "";
      try { await sifreliPaketCoz("v2.xxx", "parola123"); } catch(e) { bicim = e.message; }
      const ikinci = await sifreliPaketUret(veri, "parola123");
      const m = qrMatrisUret("https://itu.example/#sync=" + kod.slice(0, 120));
      const n = m.length;
      const finder = (r0, c0) => {
        for(let r = 0; r < 7; r++) for(let c = 0; c < 7; c++){
          const kenar = r === 0 || r === 6 || c === 0 || c === 6;
          const ic = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          if(!!m[r0 + r][c0 + c] !== (kenar || ic)) return false;
        }
        return true;
      };
      console.log(JSON.stringify({kod, geri, url, yanlis, kisa, bicim, farkli: ikinci !== kod,
        n, kare: m.every(s => s.length === n), surum: (n - 17) / 4,
        finder: [finder(0, 0), finder(0, n - 7), finder(n - 7, 0)],
        svg: qrSvgUret("merhaba")}));
    })();""")
    assert r["kod"].startswith("v1.") and re.fullmatch(r"v1\.[A-Za-z0-9_-]+", r["kod"])
    # Düz metin sızmıyor. ⚠️ Üç harfli parça ("Ada", "BLG") aranmıyor: kod
    # rastgele tuz/IV ile base64url, üç harf ~%0.2 olasılıkla kendiliğinden
    # çıkıyordu (CI'da çıktı, PR #96). Uzun parçalar ve çözülmüş baytlar aranıyor.
    ham = base64.urlsafe_b64decode(r["kod"][3:] + "=" * (-len(r["kod"][3:]) % 4))
    for duz in ("Lovelace", "anadalProgram", "MAT 103E"):
        assert duz not in r["kod"] and duz.encode() not in ham
    assert r["geri"] == r["url"] == {"setup": {"anadalProgram": "BLG"},
                                     "transcript": [["MAT 103E", "AA"]], "gizli": "Ada Lovelace"}
    assert "Parola hatalı" in r["yanlis"]
    assert "en az 4" in r["kisa"]
    assert "Geçersiz" in r["bicim"]
    assert r["farkli"] is True                                   # rastgele tuz + IV
    assert r["kare"] and r["surum"] == int(r["surum"]) and 1 <= r["surum"] <= 40
    assert r["finder"] == [True, True, True]
    assert r["svg"].startswith("<svg") and 'class="qrsvg"' in r["svg"] and "<path d=\"M" in r["svg"]


def test_8_yerel_ve_ag_bagimsiz():
    blok = _blok("const _QR_EC_L = [", "function baglantidanYukle(")
    assert "fetch(" not in blok and "http://" not in blok.replace('xmlns="http://www.w3.org/2000/svg"', "")
    assert "AES-GCM" in blok and "PBKDF2" in blok and "CompressionStream" in blok
    assert "sifreliAktarimDialog(sm[1])" in _HTML


# ============================================== canlı vitrin (Playwright)
_CANLI = r'''
import json, os, sys
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1400, "height": 1000})
    hatalar, kv = [], []
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.on("request", lambda r: kv.append(r.post_data or "") if "/api/kv" in r.url else None)
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("VERI:" + json.dumps(pg.evaluate("""() => ({
        yatay: !!DATA.yatayGecis, ms: !!(DATA.credits && DATA.credits.milestones),
        opt: DATA.yatayGecis ? DATA.yatayGecis.optionCount : -1})""")))
    print("YATAYOZET:" + pg.evaluate("() => document.querySelector('#yataySummary').textContent.replace(/\\s+/g,' ').trim()"))
    pg.evaluate("() => openBasvuru('yatay')"); pg.wait_for_timeout(200)
    print("YATAYPENCERE:" + pg.evaluate("() => document.querySelector('#basvuruBody').textContent.replace(/\\s+/g,' ').slice(0, 400)"))
    pg.evaluate("() => document.querySelector('#basvuruDlg').close()")
    pg.evaluate("() => crnDialog()"); pg.wait_for_timeout(200)
    print("KEPLER:" + str(pg.evaluate("() => !!document.querySelector('#kgSavasKutu') || !!document.querySelector('.empty')")))
    pg.evaluate("() => document.querySelector('#detail').close()")
    pg.evaluate("() => danismanDialog()"); pg.wait_for_timeout(200)
    pg.fill("#dilAdSoyad", "Zeynep Gizlitest"); pg.fill("#dilOgrNo", "150299887")
    pg.wait_for_timeout(500)
    print("DILEKCE:" + str("Zeynep Gizlitest" in pg.evaluate("() => document.querySelector('#dilMetin').value")))
    depo = pg.evaluate("() => JSON.stringify(Object.assign({}, localStorage))")
    print("SIZINTI:" + str(("Gizlitest" in depo) or ("150299887" in depo) or any("Gizlitest" in k or "150299887" in k for k in kv)))
    pg.evaluate("() => document.querySelector('#detail').close()")
    kod = pg.evaluate("async () => await sifreliPaketUret(await aktifDurumPaketiTopla(), 'parola123')")
    pg.goto("about:blank")
    pg.goto(adres + "#sync=" + kod, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("SYNC:" + str(pg.evaluate("() => !!document.querySelector('#syncGelenKod') && document.querySelector('#detail').open")))
    pg.evaluate("() => document.querySelector('#detail').close()")
    pg.click("#dilBtn"); pg.wait_for_timeout(600)
    pg.evaluate("() => { openBasvuru('yatay'); }"); pg.wait_for_timeout(200)
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_canli_vitrin_sekiz_ozellik(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(ROOT / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(ROOT / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI)
    betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
             if ":" in s and s.split(":", 1)[0].isupper())
    assert c["HATA"].startswith("0"), c["HATA"]
    veri = json.loads(c["VERI"])
    # Vitrinde yalnız öğrencinin kendi lisans planı var → hedef seçenek 0 olabilir.
    assert veri["yatay"] and veri["ms"] and veri["opt"] >= 0, veri
    assert c["YATAYOZET"], "yatay geçiş özeti boş"
    assert c["YATAYPENCERE"].strip(), "yatay geçiş penceresi boş"
    assert c["KEPLER"] == "True"
    assert c["DILEKCE"] == "True"
    assert c["SIZINTI"] == "False"
    assert c["SYNC"] == "True"
