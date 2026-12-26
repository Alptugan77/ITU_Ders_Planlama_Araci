"""Faz 185 — telefonda hız.

Ölçüm (390 px, 4x CPU yavaşlatma, ÇAP + yandal kurulu): ikinci açılış
28,7 sn, ÇAP+yandal kaydı 18,8 sn. Sürenin çoğu yol haritasının "bu dönem
alırsan" ve yaz okulu soruları (18 harita kurulumu) idi; sonucu yalnız Yol
haritası görünümü okuyor. Statik site bu hesabı artık görünüm açılınca
yapıyor (`/api/yoletki`). Masaüstü sunucusunun çıktısı DEĞİŞMEDİ: ertelenmiş
anlık görüntü + `/api/yoletki` eskisiyle birebir aynı (gerçek katalogda da
denetlendi). Ayrıca: kod göçü grupları, kredi eşiği, önşart sonucu ve geçmiş
mevsimler istek boyunca bir kez; katalog Pyodide'yle aynı anda iniyor.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import ceviri, declared
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
_HTML = UI.kaynak()
_APP = (KOK / "web" / "app.js").read_text(encoding="utf-8")
_MOTOR = (KOK / "web" / "motor.js").read_text(encoding="utf-8")     # Faz 250


# vitrin `config` kökünü değiştiriyor: süreç içinde değil, ayrı süreçte.
_ESIT = r'''
import sys, os, json, tempfile
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="hz-")))
from itucap import declared, server
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
norm = lambda x: json.loads(json.dumps(x, sort_keys=True))
tam = norm(server.State(label="ben").snapshot()["roadmap"])
st = server.State(label="ben"); st.yol_etkisi_ertele = True
d = st.snapshot(); json.dumps(d)
h = d["roadmap"]
print("BEKLE:" + json.dumps([h.get("whatIfPending"), h["takeNow"], h["summerGains"], "_etkiler" in h]))
e = st.dispatch("/api/yoletki", {})["yolEtki"]
print("HATA:" + json.dumps(e.get("error")))
h = norm(h); h.pop("whatIfPending"); h.update(norm(e))
print("TAM:" + json.dumps([bool(tam["takeNow"]), bool(tam["summerGains"]),
                           "whatIfPending" in tam, h == tam]))
print("SALT:" + json.dumps("/api/yoletki" in server.READ_ONLY_PATHS))
'''


def _calistir(betik_metni, tmp_path, monkeypatch, tarayici=False):
    if tarayici:
        try:
            import playwright  # noqa: F401
        except ImportError:
            pytest.skip("playwright yok")
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(betik_metni); betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                       timeout=300, cwd=str(tmp_path))
    if r.returncode != 0:
        if tarayici and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    return dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
                if ":" in s and s.split(":", 1)[0].isupper())


def test_ERTELENEN_hesap_ayni_sonucu_veriyor(tmp_path, monkeypatch):
    c = _calistir(_ESIT, tmp_path, monkeypatch)
    assert json.loads(c["BEKLE"]) == [True, [], [], False]
    assert json.loads(c["HATA"]) is None
    # vitrin ikisini de üretiyor; masaüstünde bekleme yok; birleşim birebir aynı
    assert json.loads(c["TAM"]) == [True, True, False, True]
    assert json.loads(c["SALT"]) is True


def test_GOC_gruplari_onbellekli():
    a = declared.code_migration_groups()
    assert declared.code_migration_groups() is a
    declared._GRUP_ONBELLEK.clear()
    assert declared.code_migration_groups() == a


def test_KAYNAK_site_erteliyor_ve_katalog_paralel():
    assert "_state.yol_etkisi_ertele = True" in _MOTOR
    govde = _MOTOR[_MOTOR.index("async baslat("):]
    assert govde.index("katalogSozu = katalogBaytlari(") < govde.index('ad: "python"')
    assert 'writeFile("/app/data/reference.sqlite3", await katalogSozu)' in govde
    assert "JSON.stringify(IZ.sureler)" in _APP           # aşama süreleri konsolda
    for parca in ("function yolEtkiOto(){", 'api("/api/yoletki"', "whatIfPending",
                  "yhetkibekle", 'role="status"'):
        assert parca in _HTML, parca
    i = _HTML.index("function gorunumAc(id, odakla){")
    assert "yolEtkiOto()" in _HTML[i:i + 4000]
    assert "Bu dönem alınırsa bitişi değiştirecek dersler ve yaz okulu seçenekleri hesaplanıyor…" in ceviri.TAM
    assert any("hesaplanamadı" in k for k, _ in ceviri.KALIPLAR)


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac(ertele=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    pg.clock.set_fixed_time("2026-09-30T10:00:00+03:00")  # Faz 293: ekle-bırak sürerken
    hatalar = []; pg.on("pageerror", lambda e: hatalar.append(str(e)))
    istekler = []
    pg.on("request", lambda r: istekler.append(r.url.split("/")[-1]) if "/api/" in r.url else None)
    pg.add_init_script("localStorage.setItem('itucap.dil', 'tr')")
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    print("ONCE:" + json.dumps(istekler.count("yoletki")))
    pg.evaluate("() => gorunumAc('roadmapSection', true)")
    pg.wait_for_function("() => !document.querySelector('.yhetkibekle') && !!document.querySelector('#roadmapBody .yhsimdi')", timeout=60000)
    print("SONRA:" + json.dumps(istekler.count("yoletki")))
    print("SIMDI:" + json.dumps(pg.evaluate("() => document.querySelector('#roadmapBody .yhsimdi').innerText")))
    print("YAZ:" + json.dumps(pg.evaluate("() => !!document.querySelector('#roadmapBody .yhyaz')")))
    pg.evaluate("() => gorunumAc('schedSection')"); pg.evaluate("() => gorunumAc('roadmapSection')")
    pg.wait_for_timeout(300)
    print("TEKRAR:" + json.dumps(istekler.count("yoletki")))
    print("HATA:" + str(len(hatalar)) + " " + json.dumps(hatalar[:3]))
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_harita_acilinca_hesaplaniyor(tmp_path, monkeypatch):
    c = _calistir(_CANLI, tmp_path, monkeypatch, tarayici=True)
    assert c["HATA"].startswith("0"), c["HATA"]
    assert json.loads(c["ONCE"]) == 0             # açılışta hesap yok
    assert json.loads(c["SONRA"]) == 1            # görünüm açılınca bir kez
    assert "Bu dönem alınması bitişi değiştirecek" in json.loads(c["SIMDI"])
    assert json.loads(c["YAZ"]) is True
    assert json.loads(c["TEKRAR"]) == 1           # aynı harita için yeniden yok
