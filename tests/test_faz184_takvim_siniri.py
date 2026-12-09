"""Faz 184 — akademik takvim bilinen yılın ötesinde.

`AKADEMIK_TAKVIM` elle giriliyor. Takvimde olmayan bir dönemde arayüz tahmine
düşüyordu ve (devam takibi dışında) bunu söylemiyordu. Burada: kullanıcıya
giden not (haftalık çalışma, devam, .ics, kayıt tarihleri) ve bakımcıya giden
uyarı (`pipeline takvim-denetle`, `pages` akışı).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import config, pipeline, takvim_kapsami as TK
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
_HTML = Path(UI.__file__).read_text(encoding="utf-8")


def test_TAKVIM_DONEMLERI_ui_dan_okunuyor():
    d = TK.takvim_donemleri()
    assert {"202710", "202720"} <= d
    assert TK.takvim_donemleri('const AKADEMIK_TAKVIM = {\n  "202810": {bas: "x"},\n};') == {"202810"}
    assert TK.takvim_donemleri("yok") == set()


@pytest.mark.parametrize("kod,takvim,beklenen", [
    ("202710", {"202710", "202720"}, []),
    ("202720", {"202710", "202720"}, ["202810"]),          # bahardan sonra güz eksik
    ("202810", {"202710", "202720"}, ["202810", "202820"]),
    ("202730", {"202810"}, []),                           # yaz izlenmiyor
    ("", set(), []),
])
def test_EKSIK_DONEMLER(kod, takvim, beklenen):
    assert TK.eksik_donemler(kod, takvim) == beklenen


def test_CLI_uyari_ve_actions(monkeypatch, capsys):
    assert pipeline.main(["takvim-denetle", "--donem", "202710"]) == 0
    assert "kapsıyor" in capsys.readouterr().out
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    assert pipeline.main(["takvim-denetle", "--donem", "202720"]) == 0
    out = capsys.readouterr().out
    assert out.startswith("::warning::") and "2027-2028 Güz" in out


def test_AKIS_pages_uyarisi():
    yaml = pytest.importorskip("yaml")
    adimlar = yaml.safe_load((config.ROOT / ".github" / "workflows" / "pages.yml")
                             .read_text(encoding="utf-8"))["jobs"]
    adim = [a for j in adimlar.values() for a in j.get("steps", [])
            if a.get("name") == "Akademik takvim kapsamı"]
    assert adim and adim[0]["continue-on-error"] is True
    assert "takvim-denetle" in adim[0]["run"]


def test_KAYNAK_not_dort_yerde():
    assert "function takvimEksikNotu(" in _HTML
    assert "takvimEksikNotu(calismaDonemAnahtari())" in _HTML     # haftalık çalışma
    assert "+ takvimEksikNotu());" in _HTML                        # devam takibi
    assert "${takvimEksikNotu()}" in _HTML                         # .ics penceresi
    assert "Bir sonraki kayıt tarihleri araçta henüz" in _HTML     # kayıt günü


_CANLI = r'''
import sys, os, json, tempfile, threading
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="tk-")))
from itucap import config, declared, server
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202810"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
adres = f"http://127.0.0.1:{h.server_address[1]}/"
from playwright.sync_api import sync_playwright
NOT = "(s) => [...document.querySelectorAll(s + ' .takvimeksik')].map(e => e.innerText.replace(/\\s+/g, ' '))"
with sync_playwright() as pw:
    b = pw.chromium.launch(); hata = []
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.add_init_script("localStorage.setItem('itucap.dil','tr')")
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(1000)
    print("TERM:" + json.dumps(pg.evaluate("() => DATA.term")))
    for sec in ("devamSection", "calismaSection"):
        pg.evaluate("(x) => gorunumAc(x, true)", sec); pg.wait_for_timeout(300)
        print(sec.upper() + ":" + json.dumps(pg.evaluate(NOT, "#" + sec)))
    pg.evaluate("() => takvimDialog()"); pg.wait_for_timeout(400)
    print("ICS:" + json.dumps(pg.evaluate(NOT, "dialog[open]")))
    print("HATA:" + json.dumps(hata)); b.close()
h.shutdown()
'''


def test_UCTAN_UCA_takvimsiz_donem(tmp_path, monkeypatch):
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
    c = {k: json.loads(v) for k, v in (s.split(":", 1) for s in r.stdout.strip().splitlines()
         if ":" in s and s.split(":", 1)[0].isupper())}
    assert c["HATA"] == [] and c["TERM"] == "202810"
    for k in ("DEVAMSECTION", "CALISMASECTION", "ICS"):
        assert c[k] and "2027-2028 Güz akademik takvimi araçta henüz yok" in c[k][0], (k, c[k])
