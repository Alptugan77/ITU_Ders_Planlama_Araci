"""Faz 250 — motor (Python) arka planda: hesap sürerken sayfa donmuyor."""
from __future__ import annotations

import importlib.util
import pathlib
import re
import shutil
import sqlite3
import sys

import pytest

from itucap import db
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
sys.path.insert(0, str(KOK / "tools"))
import site_kur  # noqa: E402

APP = (KOK / "web" / "app.js").read_text(encoding="utf-8")
MOTOR = (KOK / "web" / "motor.js").read_text(encoding="utf-8")
CSS = (KOK / "src/itucap/arayuz/stil.css").read_text(encoding="utf-8")

# test_faz52'nin sahte Pyodide'lı yerel sunucusu (gerçek yükleyici + app.js + motor.js).
_spec = importlib.util.spec_from_file_location("faz52", next((KOK / "tests").glob("test_faz52*.py")))
F52 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F52)
sunucu = F52.sunucu


# ------------------------------------------------------------------ statik
def test_KULLANICI_DOSYALARI_iki_dosyada_AYNI():
    """Liste iki yerde: motor.js döndürüyor, app.js saklıyor ve yedekliyor.
    Ayrışırsa bir dosya sessizce kaydedilmez."""
    def liste(js):
        return re.findall(r'"(/app/[^"]+)"', js[js.index("const KULLANICI_DOSYALARI"):].split("];")[0])
    assert liste(APP) == liste(MOTOR) and len(liste(APP)) == 3


def test_MOTOR_depoya_ve_kullanici_verisiyle_aga_DOKUNMUYOR():
    kod = re.sub(r"/\*.*?\*/", " ", MOTOR, flags=re.S)
    assert "indexedDB" not in kod and "localStorage" not in kod
    assert "method: \"POST\"" not in kod and "sendBeacon" not in kod
    assert re.findall(r"https?://[^/\"`]+", kod) == ["https://cdn.jsdelivr.net"]


def test_SITE_motoru_tasiyor():
    kur = (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")
    assert '("app.js", "motor.js")' in kur
    assert site_kur.PYODIDE_DOSYALARI[0] == "pyodide.mjs"     # modül Worker'ı `.js`i açamıyor
    assert "worker-src 'self'" in site_kur.STATIC_CSP


def test_SERIT_azaltilmis_harekette_durmali_ve_yazdirmada_yer_kaplamamali():
    blok = CSS[CSS.index("★ FAZ 250"):]
    assert "html.hesapliyor::before" in blok and "pointer-events:none" in blok
    m = re.search(r"@media \(prefers-reduced-motion:reduce\)\{(.*?)\n\}", blok, re.S)
    assert m and "animation:none" in m.group(1)
    api = UI.uygulama_js()
    assert "finally{ apiMesgul(-1); }" in api[api.index("async function api("):][:300]


# --------------------------------------------------------- tarayıcı veritabanı
def test_TARAYICI_kilidi_KALICILIGI_bozmuyor(tmp_path, monkeypatch):
    """EXCLUSIVE kilitte de her `commit` ANA DOSYAYA yazıyor: site yalnız o
    dosyayı IndexedDB'ye kopyalıyor (bkz. test_kalicilik, 23.08.2026)."""
    monkeypatch.setattr(db, "tarayicida", lambda: True)
    monkeypatch.setattr(db.config, "USER_DB", tmp_path / "user.sqlite3")
    con = db.user_db()
    assert con.execute("PRAGMA locking_mode").fetchone()[0] == "exclusive"
    for i in range(3):
        con.execute("INSERT INTO earned_course(course_code, grade) VALUES (?, 'BB')", (f"BLG {i}",))
        con.commit()
        kopya = tmp_path / f"kopya{i}.sqlite3"
        shutil.copy(tmp_path / "user.sqlite3", kopya)      # bağlantı AÇIKKEN, yalnız ana dosya
        k = sqlite3.connect(kopya)
        assert k.execute("SELECT COUNT(*) FROM earned_course").fetchone()[0] == i + 1
        k.close()
    con.close()


def test_YEREL_SUNUCU_kilidi_DEGISMEDI(tmp_path, monkeypatch):
    monkeypatch.setattr(db.config, "USER_DB", tmp_path / "user.sqlite3")
    con = db.user_db()
    assert con.execute("PRAGMA locking_mode").fetchone()[0] == "normal"
    con.close()


# ------------------------------------------------- tarayıcıda (sahte Pyodide)
# Kurulum 1,2 sn, her istek 0,8 sn İŞLEMCİYİ MEŞGUL EDİYOR (await değil):
# gerçek Python gibi. `/api/say` yalnız gövdesini geri veriyor; yazma isteği
# sayılır ve kullanıcı dosyasına işlenir.
_MESGUL = F52._SAHTE_PYODIDE.replace(
    "async runPythonAsync(){ await new Promise(ok => setTimeout(ok, 1500)); }",
    "async runPythonAsync(){ mesgul(1200); }").replace(
    'return ad === "_cagir" ? (() => "{}") : (() => \'{"hazir": true}\');',
    """return {
        _cagir: (yol, govde) => { mesgul(800);
          if(yol === "/api/hata") return JSON.stringify({error: "olmadı"});
          fs["/app/config/settings.toml"] = new TextEncoder().encode(govde);
          return JSON.stringify({yol, govde}); },
        _salt_okunur: () => '["/api/oku"]',
        _durum: () => '{"hazir": true}',
        _yedek_ozet: () => '{"ders": 3, "anadal": "", "hata": ""}'}[ad];""") + """
function mesgul(ms){ const s = performance.now() + ms; while(performance.now() < s){} }
"""

_OLC = """window.__bosluk = 0; (() => { let son = performance.now();
  const adim = () => { const t = performance.now(); window.__bosluk = Math.max(window.__bosluk, t - son);
    son = t; setTimeout(adim, 10); }; adim(); })();"""


@pytest.fixture
def sayfa(sunucu, tmp_path):
    acik = []

    def ac(hazirlik: str = "", yuklen: bool = True):
        url = sunucu()
        (tmp_path / "site" / "pyodide" / "pyodide.mjs").write_text(_MESGUL, encoding="utf-8")
        pw, b = F52._tarayici()
        acik.append((pw, b))
        pg = b.new_page()
        pg.add_init_script(_OLC + hazirlik)
        pg.goto(url, wait_until="commit")
        if yuklen:
            pg.wait_for_function("() => !!window.__uygulandi", timeout=30000)
        return pg
    yield ac
    for pw, b in acik:
        b.close()
        pw.stop()


_ISTE = """async (yollar) => { window.__bosluk = 0;
  const r = await Promise.all(yollar.map((y, i) => window.__ITUCAP_API__(y, {i})
    .then(c => c, e => "HATA " + e.message)));
  return {r, bosluk: Math.round(window.__bosluk)}; }"""
_AYAR = """async () => { const db = await new Promise(ok => { const r = indexedDB.open("itucap", 1);
    r.onsuccess = () => ok(r.result); });
  return await new Promise(ok => { const r = db.transaction("kullanici").objectStore("kullanici")
    .get("/app/config/settings.toml"); r.onsuccess = () => ok(r.result || null); }); }"""


def test_TARAYICIDA_hesap_surerken_sayfa_CANLI(sayfa):
    pg = sayfa()
    assert [w.url.rsplit("/", 1)[1] for w in pg.workers] == ["motor.js"]
    acilis = pg.evaluate("Math.round(window.__bosluk)")
    assert acilis < 600, f"açılışta sayfa {acilis} ms dondu (kurulum 1200 ms meşgul)"
    s = pg.evaluate(_ISTE, ["/api/say", "/api/oku", "/api/hata", "/api/say"])
    assert s["bosluk"] < 400, f"istek sürerken sayfa {s['bosluk']} ms dondu"
    # Cevaplar sırasıyla ve doğru istekle eşleşiyor; hata, hata olarak geliyor.
    assert [x if isinstance(x, str) else (x["yol"], x["govde"]) for x in s["r"]] == [
        ("/api/say", '{"i":0}'), ("/api/oku", '{"i":1}'), "HATA olmadı", ("/api/say", '{"i":3}')]
    # Son yazma kalıcı: önceki isteğin kaydı üstüne düşmedi.
    assert pg.evaluate(_AYAR) == '{"i":3}'


def test_TARAYICIDA_salt_okunur_istek_KAYDETMIYOR(sayfa):
    pg = sayfa()
    once = pg.evaluate(_AYAR)
    pg.evaluate(_ISTE, ["/api/oku"])
    assert pg.evaluate(_AYAR) == once


@pytest.mark.parametrize("neden, betik", [
    ("Worker yok", "delete window.Worker;"),
    ("Worker açılmıyor", "window.Worker = class { constructor(){ setTimeout(() => this.onerror({message: 'modül yok'}), 0); }"
                         " terminate(){} };"),
])
def test_TARAYICIDA_worker_olmazsa_SAYFADA_calisiyor(sayfa, neden, betik):
    pg = sayfa(betik)
    s = pg.evaluate(_ISTE, ["/api/say"])
    assert s["r"] == [{"yol": "/api/say", "govde": '{"i":0}'}], neden
    assert pg.evaluate(_AYAR) == '{"i":0}'
