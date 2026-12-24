"""Faz 266 — site iki sekmede açıkken biri ötekinin kaydını silmiyor.

Her sekmenin motoru kendi belleğinde; her yazmada kullanıcı dosyalarının
TAMAMI depoya gidiyor. Açık kalmış eski sekmede yapılan küçük bir değişiklik,
öbüründe girilen transkripti ve devam kaydını siliyordu."""
from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys

import pytest

from itucap import ui as UI

_yol = os.path.join(os.path.dirname(__file__), "test_faz251_hemen_ac.py")
_spec = importlib.util.spec_from_file_location("faz251", _yol)
F251 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F251)
sunucu, ortam, F52, KOK = F251.sunucu, F251.ortam, F251.F52, F251.KOK
JS = UI.kaynak()

# Sahte motor gerçeği gibi: dosyayı AÇILIŞTA belleğe alıyor, her yazmada
# belleğin tamamını dosyaya yazıyor. `_kullanici(true)` yeniden okuyor.
_MOTOR = F52._SAHTE_PYODIDE.replace(
    "writeFile(p, v){ fs[p] = v; }",
    'unlink(p){ if(!(p in fs)) throw new Error("yok"); delete fs[p]; }, '
    'writeFile(p, v){ fs[p] = typeof v === "string" ? new TextEncoder().encode(v) : v; }').replace(
    "const fs = {};", """const fs = {}, AYAR = "/app/config/settings.toml";
  let bellek = null;
  const oku = () => { bellek = AYAR in fs ? JSON.parse(new TextDecoder().decode(fs[AYAR])) : {ders: [], kv: {}}; };
  const yaz = () => { fs[AYAR] = new TextEncoder().encode(JSON.stringify(bellek)); };
  const tam = () => ({setup: {}, modes: [], ders: bellek.ders.slice(), clientKv: bellek.kv});""").replace(
    'return ad === "_cagir" ? (() => "{}") : (() => \'{"hazir": true}\');',
    """return {
        _cagir: (yol, govde) => {
          if(!bellek) oku();
          const g = JSON.parse(govde);
          if(yol === "/api/oku") return JSON.stringify({ders: bellek.ders});
          if(yol === "/api/kv"){ Object.assign(bellek.kv, g.items); yaz(); return JSON.stringify({clientKv: bellek.kv}); }
          bellek.ders.push(g.ders); yaz();
          return JSON.stringify(tam()); },
        _kullanici: ac => { if(ac) oku(); else bellek = null; },
        _ekler: () => '[]',
        _salt_okunur: () => '["/api/oku"]',
        _durum: () => { if(!bellek) oku(); return JSON.stringify(tam()); },
        _yedek_ozet: () => "{}"}[ad];""")
_YAZ = "d => window.__ITUCAP_API__('/api/ders', {ders: d}).then(c => c.ders)"
_DEPO = """async () => { const db = await new Promise(ok => { const r = indexedDB.open("itucap", 1); r.onsuccess = () => ok(r.result); });
  const d = db.transaction("kullanici", "readonly").objectStore("kullanici"), al = k => new Promise(ok => { const r = d.get(k); r.onsuccess = () => ok(r.result); });
  const [a, k, n] = await Promise.all([al("/app/config/settings.toml"), al("durum"), al("nesil")]);
  return {dosya: JSON.parse(a), durum: k && JSON.parse(k.ham).ders, yama: k && k.yama, nesil: n}; }"""
_EKRAN = "() => (window.__uygulandi || {}).ders"
_GIZLE = """g => { Object.defineProperty(document, "visibilityState", {configurable: true, get: () => g ? "hidden" : "visible"});
  document.dispatchEvent(new Event("visibilitychange")); }"""


def _iki(ortam, bekle=True):
    a, url = ortam(motor=_MOTOR)
    b = a.context.new_page()
    a.goto(url); a.wait_for_function(F251._BITTI, timeout=15000)
    assert a.evaluate(_YAZ, "ilk") == ["ilk"]
    b.goto(url)
    if bekle:
        b.wait_for_function(F251._BITTI, timeout=15000)
    return a, b, url


def test_ESKI_SEKME_otekinin_kaydini_SILMIYOR(ortam):
    a, b, url = _iki(ortam)
    b.evaluate(_GIZLE, True)                                   # B arkada: haber gelse de çizmiyor
    assert a.evaluate(_YAZ, "transkript") == ["ilk", "transkript"]
    b.wait_for_timeout(300)
    assert b.evaluate(_EKRAN) == ["ilk"]
    # B hiç öne gelmeden yazsa bile (zamanlayıcı) öncekiler duruyor.
    assert b.evaluate(_YAZ, "izleme") == ["ilk", "transkript", "izleme"]
    a.wait_for_function("() => window.__uygulandi.ders.length === 3", timeout=5000)     # A'nın ekranı da
    assert a.evaluate("() => window.__gelen.at(-1).o") == {"koru": True, "baskaSekme": True}
    d = a.evaluate(_DEPO)
    assert d["dosya"]["ders"] == d["durum"] == ["ilk", "transkript", "izleme"]


def test_ARKADAKI_sekme_one_gelince_GUNCEL(ortam):
    a, b, url = _iki(ortam)
    b.evaluate(_GIZLE, True)
    a.evaluate(_YAZ, "x")
    b.evaluate(_GIZLE, False)
    b.wait_for_function("() => window.__uygulandi.ders.length === 2", timeout=5000)
    # Yazmayan istek de eskimiş motordan cevap vermiyor.
    assert b.evaluate("() => window.__ITUCAP_API__('/api/oku', {}).then(c => c.ders)") == ["ilk", "x"]


def test_KUCUK_kayit_ESKI_durumu_geri_getirmiyor(ortam):
    """/api/kv tam durum döndürmüyor; eski sekme kendi eski durumunu saklıyordu."""
    a, b, url = _iki(ortam)
    b.evaluate(_GIZLE, True)
    a.evaluate(_YAZ, "x")
    b.evaluate("() => window.__ITUCAP_API__('/api/kv', {items: {tema: 'dark'}})")
    d = a.evaluate(_DEPO)
    assert d["durum"] == d["dosya"]["ders"] == ["ilk", "x"]
    assert d["yama"]["clientKv"] == {"tema": "dark"} == d["dosya"]["kv"]
    a.wait_for_timeout(400)
    assert len(a.evaluate("() => window.__gelen")) == 1, "küçük kayıt öbür sekmeyi yeniden çizdirdi"


def test_ACILIRKEN_yazilan_kaybolmuyor(ortam):
    """Yeni sekme dosyaları açılışta okuyor, motor hazır olunca geri yazıyordu."""
    a, b, url = _iki(ortam, bekle=False)
    b.wait_for_function("() => !!window.__uygulandi", timeout=5000)
    assert not b.evaluate(F251._BITTI)
    a.evaluate(_YAZ, "arada")
    b.wait_for_function(F251._BITTI, timeout=15000)
    b.wait_for_function("() => window.__uygulandi.ders.length === 2", timeout=5000)
    assert a.evaluate(_DEPO)["dosya"]["ders"] == ["ilk", "arada"]


def test_AYNI_ANDA_yazmak(ortam):
    a, b, url = _iki(ortam)
    for pg, ad in ((a, "a"), (b, "b")):
        pg.evaluate("ad => { window.__is = Promise.all([1, 2, 3, 4].map(i => window.__ITUCAP_API__('/api/ders', {ders: ad + i}))); }", ad)
    for pg in (a, b):
        pg.evaluate("() => window.__is.then(() => 1)")
    d = a.evaluate(_DEPO)
    assert sorted(d["dosya"]["ders"]) == sorted(["ilk", *(k + str(i) for k in "ab" for i in range(1, 5))])
    assert d["durum"] == d["dosya"]["ders"]


def test_KILIT_yoksa_da_calisiyor(ortam):
    a, url = ortam(motor=_MOTOR)
    a.context.add_init_script("Object.defineProperty(navigator, 'locks', {value: undefined}); delete window.BroadcastChannel;")
    a.goto(url); a.wait_for_function(F251._BITTI, timeout=15000)
    b = a.context.new_page(); b.goto(url); b.wait_for_function(F251._BITTI, timeout=15000)
    a.evaluate(_YAZ, "1")
    assert b.evaluate(_YAZ, "2") == ["1", "2"]


def test_YEDEK_yuklenince_oteki_sekme_goruyor():
    app = F251.APP
    uyg = app[app.index("async uygula(yedek){"):app.index("async depoBilgisi(")]
    assert "yazKilidi(" in uyg and "NESIL_ANAHTARI" in uyg and "KANAL.postMessage(" in uyg
    assert uyg.index("KANAL.postMessage(") < uyg.index("location.reload()")


def test_MOTOR_kullanici_dosyasini_degistirip_yeniden_aciyor(tmp_path, monkeypatch):
    """Gerçek motor: `State.kullanici_ac` yeni dosyayı okuyor."""
    from itucap import config, db
    from itucap import server as SRV
    monkeypatch.setattr(config, "DATA_DIR", tmp_path); monkeypatch.setattr(config, "REF_DB", tmp_path / "r.sqlite3")
    monkeypatch.setattr(config, "USER_DB", tmp_path / "u.sqlite3")
    monkeypatch.setattr(SRV.declared, "DEFAULT_PATH", tmp_path / "yok.toml")
    s = SRV.State(label="ben", n_schedules=1)
    izle = "SELECT value FROM user_kv WHERE key='tema'"
    SRV.S.save_kv(s.ucon, s.student_id, {"tema": "light"}); db.checkpoint(s.ucon)
    baska = tmp_path / "baska.sqlite3"
    con = sqlite_kopya(s.ucon, baska)
    con.execute("UPDATE user_kv SET value='dark'"); con.commit(); con.close()
    s.ucon.close()
    for ek in ("-wal", "-shm"):
        (tmp_path / ("u.sqlite3" + ek)).unlink(missing_ok=True)
    shutil.copy(baska, tmp_path / "u.sqlite3")
    s.kullanici_ac()
    assert s.ucon.execute(izle).fetchone()[0] == "dark"
    assert s.student_id == s.ucon.execute("SELECT id FROM student WHERE label='ben'").fetchone()[0]


def sqlite_kopya(kaynak, hedef):
    import sqlite3
    con = sqlite3.connect(hedef)
    kaynak.backup(con)
    return con


# ------------------------------------------------- arayüz: tarayıcı kayıtları
def test_BELLEKTEKI_her_kopya_atiliyor():
    """Bir kez okunup tamamı geri yazılan HER kayıt; yenisi eklenince burası düşer."""
    f = JS[JS.index("function yerelDegisti("):JS.index("function yerelIzle(")]
    kopyalar = re.findall(r"function \w+\(\)\{\n  if\((\w+)\) return \1;(?:(?!\nfunction).){0,400}?localStorage_get\(\"(\w+)\"\)", JS, re.S)
    assert len(kopyalar) >= 9, kopyalar
    eksik = [(ad, k) for ad, k in kopyalar if f'if(s.has("{k}")) {ad} = null;' not in f]
    assert not eksik, eksik


_CANLI = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 800}); hata = []; s = []
    for _ in "ab":
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e))); pg.goto(adres, wait_until="networkidle")
        pg.wait_for_function("() => _acildi"); s.append(pg)
    a, b = s
    b.evaluate("() => { devamDersKaydi('BLG 223E'); donemPuanVerisi(); notSenaryo(); window.__say = 0; const x = applyState; applyState = (...y) => { window.__say++; return x(...y); }; }")
    a.evaluate("() => { devamDersKaydi('AAA 101', true).g = 3; devamKaydet(); donemPuanVerisi().A = donemPuanVarsayilan(); donemPuanKaydet(); notSenaryo().A = 'BB'; localStorage_set('notSenaryo', JSON.stringify(notSenaryo())); }")
    b.wait_for_function("() => window.__say > 0", timeout=5000)
    b.evaluate("() => { devamDersKaydi('BBB 101', true).g = 1; devamKaydet(); donemPuanVerisi().B = donemPuanVarsayilan(); donemPuanKaydet(); }")
    a.wait_for_timeout(900)
    r["devam"] = a.evaluate("() => { const t = JSON.parse(localStorage.getItem('itucap.devam'))[DATA.term || 'donemsiz']; return [t['AAA 101'].g, t['BBB 101'].g, DEVAM_KAYIT[DATA.term || 'donemsiz']['BBB 101'].g]; }")
    r["puan"] = a.evaluate("() => [JSON.parse(localStorage.getItem('itucap.donemPuan')), donemPuanVerisi()].map(x => [x.A.hedef, x.B.hedef])")
    r["senaryo"] = b.evaluate("() => notSenaryo().A")
    r["cizim"] = b.evaluate("window.__say"); b.wait_for_timeout(900); r["sakin"] = b.evaluate("window.__say")
    # yazarken ekran altından çekilmiyor
    b.evaluate("() => { const i = document.createElement('input'); i.id = 'x'; document.body.append(i); i.focus(); window.__say = 0; }")
    a.evaluate("() => localStorage_set('sade', '1')"); b.wait_for_timeout(1000); r["yazarken"] = b.evaluate("window.__say")
    b.evaluate("() => document.getElementById('x').blur()"); b.wait_for_function("() => window.__say === 1", timeout=5000)
    # ızgara: kaydedilen gösteriliyorsa yeni kaydedilene geçiyor, kaydedilmemiş değişiklik duruyor
    r["izgara"] = b.evaluate("""() => { const k = sel.map(x => ({course: x.course, crn: x.crn}));
      DATA.savedPicks = {picks: k, savedAt: "2026-12-24T10:00:00"};
      const kisa = {savedPicks: {...DATA.savedPicks, picks: k.slice(0, -1)}}, tum = {savedPicks: DATA.savedPicks};
      applyState(kisa, {koru: true, baskaSekme: true}); const izledi = sel.length;
      sel = sel.slice(0, 1); render(); applyState(tum, {koru: true, baskaSekme: true});
      return [k.length, izledi, sel.length, document.querySelector('.bildirim').textContent]; }""")
    r["hata"] = hata; br.close()
h.shutdown()
print(json.dumps(r))
'''


def test_CANLI_tarayici_kayitlari():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=180,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["hata"] == []
    assert r["devam"] == [3, 1, 1] and r["puan"] == [[70, 70], [70, 70]] and r["senaryo"] == "BB"
    assert 1 <= r["cizim"] <= 2 and r["sakin"] == r["cizim"], "sekmeler birbirini durmadan çizdiriyor"
    assert r["yazarken"] == 0
    n, izledi, kaldi, haber = r["izgara"]
    assert izledi == n - 1 and kaldi == 1 and haber == "Başka sekmedeki değişiklik alındı"
