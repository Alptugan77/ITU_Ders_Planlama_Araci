"""Faz 219 — site açıkken bildirimler (dersten 10 dk önce, şubede yer açılınca).

Sunucu/push yok: sayfa açık kaldıkça dakikada bir bakılıyor. Ayar ve gönderilen
bildirimler yalnız localStorage'da.
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

import pytest

from itucap import ceviri
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def _fn(ad: str) -> str:
    m = re.search(r"function " + ad + r"\(.*?\n\}", K, re.S)
    assert m, ad
    return m.group(0)


def test_baglanti_ve_gizlilik():
    assert "setInterval(bildirimTuru, 60000)" in K
    assert '"Bildirimler", ac: () => bildirimDialog()' in K
    assert 'ac: "bildirimDialog"' in K                     # Yenilikler
    # Kontenjan yalnız sitede ve itu-helper dosyasından (Faz 186 ile aynı yol).
    assert "async function canliKontenjanCek()" in K
    assert re.search(r"if\(!siteMi\(\) \|\| !DATA\.liveSeatsSource", K)
    sw = (KOK / "web" / "sw.js").read_text(encoding="utf-8")
    assert 'addEventListener("notificationclick"' in sw and "push" not in sw.split("Faz 219")[1].split("*/")[1]


def test_hatirlatma_ve_tekrar_yok_node():
    if not shutil.which("node"):
        pytest.skip("node yok")
    js = ("const depo = {}; const localStorage = {getItem: k => depo[k] ?? null,"
          " setItem: (k, v) => { depo[k] = String(v); }};\n"
          "const BILDIRIM_GIDEN = 'g';\n" + _fn("dersHatirlatmalari") + "\n" + _fn("bildirimGittiMi") + "\n"
          "const p = {cand: {course: 'BLG 223E'}};\n"
          "const d = [{p, m: {day: 3, start: 600}}, {p, m: {day: 3, start: 700}}, {p, m: {day: 4, start: 600}}];\n"
          "const r = n => dersHatirlatmalari(d, {gun: 3, dk: n}, 10).map(x => [x.m.start, x.fark]);\n"
          "console.log(JSON.stringify({a: r(589), b: r(590), c: r(595), d: r(600), e: r(690),"
          " g: [bildirimGittiMi('x', '2026-12-10'), bildirimGittiMi('x', '2026-12-10'),"
          " bildirimGittiMi('x', '2026-12-11')]}));")
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True,
                                    check=True).stdout)
    assert out == {"a": [], "b": [[600, 10]], "c": [[600, 5]], "d": [], "e": [[700, 10]],
                   "g": [False, True, False]}


def test_ceviriler():
    tam = ceviri.paket()["tam"]
    for tr in ("Bildirimler", "Ders yaklaşıyor", "Şubede yer açıldı", "Bildirimler açık",
               "Dersten 10 dakika önce (yer ve saatle)"):
        assert tam.get(tr), tr


_CANLI = r'''
import sys, os, json
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    hatalar = []
    c = b.new_context(viewport={"width": 1280, "height": 900})
    c.add_init_script("""window.__bild = []; window.Notification = class {
        constructor(t, o){ window.__bild.push([t, o.body]); } static get permission(){ return "granted"; }
        static requestPermission(){ return Promise.resolve("granted"); } };""")
    pg = c.new_page()
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => bildirimDialog()"); pg.wait_for_timeout(200)
    print("DIALOG:" + json.dumps([pg.locator("#bdlKont").count(), pg.locator("#bdlDers").count()]))
    pg.check("#bdlDers"); pg.click("#bdlKaydet"); pg.wait_for_timeout(300)
    print("AYAR:" + json.dumps(pg.evaluate("() => [localStorage.getItem('itucap.bildirim'), window.__bild.length]")))
    print("DERS:" + json.dumps(pg.evaluate("""async () => { takvimDurumu = () => null;
        const x = picks().flatMap(p => p.sec.meetings.map(m => ({p, m})))[0];
        if(!x) return null;
        const an = {gun: x.m.day, dk: x.m.start - 7, tarih: new Date()};
        window.__bild.length = 0;
        const n1 = bildirimDersTuru(an), n2 = bildirimDersTuru(an);
        await new Promise(r => setTimeout(r, 100));
        return [n1, n2, window.__bild.length ? window.__bild[0] : null, x.p.cand.course]; }"""), ensure_ascii=False))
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
    assert json.loads(c["DIALOG"]) == [0, 1]               # yerel sunucuda kontenjan seçeneği yok
    ayar, n = json.loads(c["AYAR"])
    assert json.loads(ayar) == {"ders": True, "kontenjan": False} and n == 1
    ders = json.loads(c["DERS"])
    assert ders, "vitrinde programda ders olmalı"
    n1, n2, bild, kod = ders
    assert n1 >= 1 and n2 == 0, ders                        # aynı gün ikinci kez yok
    assert bild[0] == "Ders yaklaşıyor" and bild[1].startswith(kod), bild
