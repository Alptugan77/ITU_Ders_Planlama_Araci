"""Faz 167 — çok kaynaklı denklik keşfi: ders + laboratuvar → tek ders.

Örnek (katalogda gerçek): FIZ 111E "Physics I" 5 kredi; öbür planda
"Physics I" 3 kredi + "Physics I Laboratory" 2 kredi.
"""
import pathlib

import pytest

from itucap import config, db, declared, discover, prereq as P, rules as R, student as S
from itucap import ui as UI

KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


@pytest.fixture(autouse=True)
def no_real_waivers(monkeypatch, tmp_path):
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "yok.toml")


@pytest.fixture()
def dbs(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "REF_DB", tmp_path / "ref.sqlite3")
    monkeypatch.setattr(config, "USER_DB", tmp_path / "user.sqlite3")
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    con.executemany("INSERT INTO course(code,name,credits,ects) VALUES (?,?,?,?)", [
        ("FIZ 111E", "Physics I", 5.0, 7.0),             # hedef
        ("PHY 111E", "Physics I", 3.0, 5.0),              # ders
        ("PHY 105L", "Physics I Lab.", 2.0, 2.0),        # lab
        ("PHY 107L", "Physics I Laboratory", 1.0, 2.0),  # kredi tutmuyor
        ("KIM 206E", "Analytical Chemistry", 4.0, 6.0),  # hedef, AKTS tutmuyor
        ("KIM 211E", "Analytical Chemistry", 3.0, 4.0),
        ("KIM 211L", "Analytical Chemistry Laboratory", 1.0, 1.0),
        ("FIZ 101", "Fizik I", 3.0, 0.0),
        ("FIZ 101L", "Fizik I Laboratuvarı", 2.0, 0.0),
        ("FIZ 111", "Fizik I", 5.0, 7.0),                # AKTS bilinmeyen kaynak
    ])
    con.execute("""INSERT INTO plan(id,program_code,plan_type,title,source)
                   VALUES (10,'BLGE','lisans','anadal','obs')""")
    for i, code in enumerate(["FIZ 111E", "KIM 206E", "FIZ 111"]):
        con.execute("""INSERT INTO plan_slot(plan_id,slot_kind,course_code,ects,position,term_no)
                       VALUES (10,'REQUIRED',?,7.0,?,1)""", (code, i))
    con.commit()
    P.parse_all(con)
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    return con, ucon, S.ensure_student(ucon)


def _coklu(dbs):
    con, ucon, sid = dbs
    return [i for i in discover.suggest(con, ucon, sid, [(10, "ANADAL")]) if len(i.kaynaklar) > 1]


def test_ders_ve_lab_birlikte_hedefi_sagliyor(dbs):
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry(c, g) for c, g in
                              [("PHY 111E", "BB"), ("PHY 105L", "AA"), ("PHY 107L", "AA")]])
    items = _coklu(dbs)
    assert [(i.kaynaklar, i.target) for i in items] == [(["PHY 111E", "PHY 105L"], "FIZ 111E")]
    hit = items[0]
    assert hit.confidence == discover.MEDIUM            # asla yüksek güven değil
    assert hit.source_grade == "BB + AA"
    assert "toplam kredi 3 + 2 = 5" in hit.reasons and "toplam AKTS 5 + 2 = 7" in hit.reasons


def test_akts_tutmazsa_aday_yok(dbs):
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry("KIM 211E", "BB"), S.make_entry("KIM 211L", "BB")])
    assert _coklu(dbs) == []                            # 4 + 1 ≠ 6 AKTS


def test_akts_bilinmiyorsa_dusuk_guven(dbs):
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry("FIZ 101", "CC"), S.make_entry("FIZ 101L", "BA")])
    items = _coklu(dbs)
    assert [(i.kaynaklar, i.target, i.confidence) for i in items] == [
        (["FIZ 101", "FIZ 101L"], "FIZ 111", discover.LOW)]


def test_kalinan_ders_ve_iki_lab_aday_olmaz(dbs):
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry("PHY 111E", "FF"), S.make_entry("PHY 105L", "AA")])
    assert _coklu(dbs) == []


def test_uygulaninca_hedef_gecilmis_sayilir(dbs, tmp_path):
    con, ucon, sid = dbs
    S.add_entries(ucon, sid, [S.make_entry("PHY 111E", "BB"), S.make_entry("PHY 105L", "AA")])
    hit = _coklu(dbs)[0]
    path = tmp_path / "denklikler.toml"
    declared.append(hit.target, hit.kaynaklar, path=path)
    declared.apply(ucon, path)
    expanded, _ = R.expand_with_equivalences(S.grades(ucon, sid), R.load_equivalences(con, ucon=ucon))
    assert R.passed(expanded.get("FIZ 111E"))
    assert _coklu(dbs) == []                            # artık önerilmiyor


def test_format_ve_arayuz():
    assert "' + '.join(s.kaynaklar)" in pathlib.Path(discover.__file__).read_text(encoding="utf-8")
    assert 'sources: b.dataset.src.split(",")' in KAYNAK


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    hata = []; pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(500)
    pg.evaluate('''() => { DATA.suggestions = [{source: "PHY 111E", sources: ["PHY 111E", "PHY 105L"],
      sourceName: "Physics I + Physics I Lab.", sourceGrade: "BB + AA", target: "FIZ 111E",
      targetName: "Physics I", role: "ANADAL", confidence: "orta",
      reasons: ["ders + laboratuvar", "aynı ders adı", "toplam kredi 3 + 2 = 5", "toplam AKTS 5 + 2 = 7"]}];
      renderSuggestions(); }''')
    el = pg.locator("#suggestBody")
    r = {"tr": el.inner_text(), "src": el.locator("[data-eq]").get_attribute("data-src")}
    pg.click("#dilBtn"); pg.wait_for_timeout(400)
    r["en"] = el.inner_text(); r["hata"] = hata
    print(json.dumps(r, ensure_ascii=False))
    b.close()
h.shutdown()
"""


def test_UCTAN_UCA_arayuz():
    import json
    import subprocess
    import sys
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    kok = pathlib.Path(__file__).resolve().parents[1]
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=kok, capture_output=True,
                         text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["src"] == "PHY 111E,PHY 105L"
    assert "PHY 111E + PHY 105L" in r["tr"] and "BİRLİKTE denk sayılır" in r["tr"]
    en = r["en"]
    assert "count TOGETHER" in en and "total credits 3 + 2 = 5" in en, en
    assert "course + laboratory" in en and "notun" not in en, en
