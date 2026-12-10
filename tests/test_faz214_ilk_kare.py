"""Faz 214 — sitede Python inmeden programın son hâli (ilk kare)."""
from __future__ import annotations

import importlib.util
import json
import pathlib
import shutil
import subprocess

import pytest

from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
APP_JS = (KOK / "web" / "app.js").read_text(encoding="utf-8")
K = UI.kaynak()

# test_faz52'nin sahte Pyodide'lı yerel sunucusu (gerçek yükleyici + app.js).
_spec = importlib.util.spec_from_file_location(
    "faz52", next((KOK / "tests").glob("test_faz52*.py")))
F52 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F52)
sunucu = F52.sunucu

VERI = {"v": 1, "donem": "2026-2027 Güz", "tarih": "2026-12-09", "dersler": [
    {"k": "BLG 223E", "a": "Veri Yapıları", "crn": "22301", "o": False,
     "m": [{"g": 1, "b": 690, "s": 809, "y": "EEB D01"}, {"g": 3, "b": 690, "s": 749, "y": "EEB D01"}]},
    {"k": "MAT 281E", "a": "", "crn": "21000", "o": False, "m": [{"g": 1, "b": 510, "s": 629, "y": "FEB 1101"}]},
    {"k": "ING 201", "a": "", "crn": "30001", "o": True, "m": [{"g": 4, "b": 810, "s": 929, "y": ""}]},
]}


def _node(betik: str):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def _sec(veri, gun):
    i = APP_JS.index("function sonEkranSec(")
    blok = APP_JS[i:APP_JS.index("function sonEkranGoster(", i)]
    return _node(blok + f"\nconsole.log(JSON.stringify(sonEkranSec("
                 f"{json.dumps(veri, ensure_ascii=False)}, {gun})));")


def test_bugun_ders_varsa_bugun_saat_sirasiyla():
    r = _sec(VERI, 1)
    assert r["bugun"] is True and r["gun"] == 1
    assert [(x["k"], x["b"], x["y"]) for x in r["satirlar"]] == \
        [("MAT 281E", 510, "FEB 1101"), ("BLG 223E", 690, "EEB D01")]


def test_bugun_ders_yoksa_siradaki_gun_haftayi_dolanir():
    r = _sec(VERI, 2)
    assert r["bugun"] is False and r["gun"] == 3
    r = _sec(VERI, 5)                                   # cuma → pazartesi
    assert r["gun"] == 1
    r = _sec(VERI, 4)
    assert r["satirlar"] == [{"b": 810, "s": 929, "k": "ING 201", "a": "", "y": "", "o": True}]


def test_bozuk_ya_da_eski_veri_cizilmiyor():
    assert _sec(None, 1) is None
    assert _sec({"v": 2, "dersler": []}, 1) is None
    assert _sec({"v": 1, "dersler": [{"k": "X", "m": [{"g": 9, "b": 1, "s": 2}]}]}, 1) is None
    assert _sec({"v": 1, "dersler": "x"}, 1) is None


def test_arayuz_veriyi_yaziyor():
    i = K.index("function sonEkranVerisi(")
    blok = K[i:K.index("let _sonEkranHam", i)]
    liste = [
        {"cand": {"course": "BLG 223E", "name": "Veri"}, "sec": {"crn": "1", "online": False,
         "meetings": [{"day": 1, "start": 690, "end": 809, "building": "EEB", "room": "D01"},
                      {"day": None, "start": None, "end": None}]}},
        {"cand": {"course": "ING 201"}, "sec": {"crn": "2", "online": True,
         "meetings": [{"day": 4, "start": 810, "end": 929, "building": "EEB", "room": "1"}]}},
        {"cand": {"course": "TEZ"}, "sec": {"crn": "3", "meetings": []}},
    ]
    r = _node(blok + f"\nconsole.log(JSON.stringify(sonEkranVerisi("
              f"{json.dumps(liste)}, 'Güz', '2026-12-10')));")
    assert r == {"v": 1, "donem": "Güz", "tarih": "2026-12-10", "dersler": [
        {"k": "BLG 223E", "a": "Veri", "crn": "1", "o": False,
         "m": [{"g": 1, "b": 690, "s": 809, "y": "EEB D01"}]},
        {"k": "ING 201", "a": "", "crn": "2", "o": True, "m": [{"g": 4, "b": 810, "s": 929, "y": ""}]}]}
    assert _node(blok + "\nconsole.log(JSON.stringify(sonEkranVerisi([], '', '')));") is None
    # Yalnız sitede, her gün listesi çiziminde; yedeğe giren localStorage_set değil.
    j = K.index("function sonEkranYaz(")
    yaz = K[j:K.index("function renderDayList(", j)]
    assert "if(!siteMi()) return;" in yaz and "localStorage_set" not in yaz
    assert "renderDayList(){\n  sonEkranYaz();" in K


def test_yukleyicide_yer_ve_sira():
    import sys
    sys.path.insert(0, str(KOK / "tools"))
    import site_kur
    h = site_kur._loader_html(UI)
    assert h.index('id="yukHata"') < h.index('id="yukSonEkran"') < h.index('id="yukListe"')
    assert "try{ sonEkranGoster(); }catch(e){" in APP_JS
    i = APP_JS.index("function sonEkranGoster(")
    fn = APP_JS[i:APP_JS.index("/* ---", i)]
    assert "innerHTML" not in fn


def test_TARAYICIDA_ilk_kare_python_beklemeden(sunucu):
    url = sunucu()
    pw, b = F52._tarayici()
    try:
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        ctx.add_init_script(
            f"localStorage.setItem('itucap.sonEkran', {json.dumps(json.dumps(VERI, ensure_ascii=False))});"
            # Pazartesi 10:00 — saat sabit, test her gün aynı.
            "const _D = Date; window.Date = class extends _D { constructor(...a){"
            " super(...(a.length ? a : [2026, 11, 7, 10, 0])); } static now(){ return new _D(2026, 11, 7, 10, 0).getTime(); } };")
        pg = ctx.new_page()
        pg.goto(url, wait_until="commit")
        pg.wait_for_selector("#yukSonEkran:not([hidden])", timeout=15000)
        r = pg.evaluate("""() => ({metin: document.getElementById('yukSonEkran').innerText,
            asama: IZ.asama, uygulandi: !!window.__uygulandi,
            ust: document.getElementById('yukSonEkran').getBoundingClientRect().top})""")
        assert not r["uygulandi"], "ilk kare ancak arayüz gelince çizildi"
        assert "Bugün" in r["metin"] and "08:30–10:29" in r["metin"]
        assert r["metin"].index("MAT 281E") < r["metin"].index("BLG 223E")
        assert "EEB D01" in r["metin"]
        assert r["ust"] < 844, "ilk kare telefonda ilk ekranın altında"
        pg.wait_for_function("() => !document.getElementById('yukleniyor')", timeout=60000)
    finally:
        b.close(); pw.stop()


def test_TARAYICIDA_veri_yoksa_gizli(sunucu):
    url = sunucu()
    pw, b = F52._tarayici()
    try:
        pg = b.new_page()
        pg.goto(url, wait_until="commit")
        pg.wait_for_selector("#yukCubuk", state="attached", timeout=30000)
        pg.wait_for_timeout(300)
        assert pg.evaluate("() => document.getElementById('yukSonEkran').hidden")
    finally:
        b.close(); pw.stop()
