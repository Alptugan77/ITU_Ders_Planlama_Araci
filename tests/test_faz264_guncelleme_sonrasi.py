"""Faz 264 — yayından sonraki ilk açılış: kayıtlı program hemen, yükleme ekranı temada."""
from __future__ import annotations

import importlib.util
import json
import os
import re
import subprocess
import sys

import pytest

from itucap import tasarim as T
from itucap import ui as UI

_yol = os.path.join(os.path.dirname(__file__), "test_faz251_hemen_ac.py")
_spec = importlib.util.spec_from_file_location("faz251", _yol)
F251 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F251)
sunucu, ortam, F52 = F251.sunucu, F251.ortam, F251.F52
KOK, site_kur = F251.KOK, F251.site_kur


def test_KOD_degisince_de_SON_DURUM_hemen_sonra_YENISI(ortam):
    """Kullanıcının iPhone'u: yeni sürümden sonraki açılış 12 sn yükleme ekranındaydı."""
    pg, url = ortam()
    pg.goto(url)
    pg.wait_for_function(F251._BITTI, timeout=15000)
    pg.evaluate("() => window.__ITUCAP_API__('/api/programs', {ders: 'BLG'})")
    pg.evaluate(F251._KAYIT, {**pg.evaluate(F251._KAYIT), "kod": "K0"})
    pg.reload(wait_until="commit")
    pg.wait_for_function("() => !!window.__uygulandi && !document.getElementById('yukleniyor')", timeout=5000)
    assert not pg.evaluate(F251._BITTI), "sayfa motoru bekledi"
    assert F251._gelen(pg) == [["BLG", None]]
    pg.wait_for_function("() => window.__gelen.length === 2", timeout=15000)
    assert F251._gelen(pg)[1] == ["motordan", {"koru": True}]
    k = pg.evaluate(F251._KAYIT)
    assert (k["kod"], json.loads(k["ham"])["ders"]) == ("K1", "motordan"), "eski kodun kaydı kaldı"


_EKSIK = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    pg = b.new_page(viewport={"width": 390, "height": 844}); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(400)
    r = pg.evaluate("""async () => { const temel = JSON.stringify(DATA), alan = Object.keys(DATA), out = {};
      const kotu = () => (document.body.innerText.match(/undefined|NaN|\\[object Object\\]/g) || []).length;
      const ilk = kotu();
      for(const a of alan){
        const d = JSON.parse(temel); delete d[a];
        Object.keys(DATA).forEach(k => delete DATA[k]);
        try{ applyState(d); }catch(e){ out[a] = "attı"; continue; }
        await new Promise(o => setTimeout(o, 5));
        if(kotu() > ilk) out[a] = "bozuk yazı";
      }
      return {n: alan.length, out}; }""")
    print("SONUC:" + json.dumps({**r, "hata": hata})); b.close()
h.shutdown()
'''


def test_CANLI_ESKI_kayitta_ALAN_eksikse_ya_ciziliyor_ya_HEMEN_atiyor():
    """Yeni arayüz eski motorun durumunu çizebilmeli. Atarsa `calistir` kaydı bırakıp
    motoru bekliyor; sonradan patlayan ya da "undefined" yazan alan olmamalı."""
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _EKSIK], capture_output=True, text=True, timeout=240,
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-2000:]
    s = json.loads(next(x for x in r.stdout.splitlines() if x.startswith("SONUC:"))[6:])
    assert s["n"] > 50 and s["hata"] == [], s
    assert set(s["out"].values()) <= {"attı"} and len(s["out"]) <= 4, s["out"]


# ------------------------------------------------------------ yükleme ekranı
def test_YUKLEYICI_ortalama_ustu_kesmiyor_ve_temanin_renklerinde():
    css = site_kur._LOADER_CSS
    kural = re.search(r"#yukleniyor\{[^}]*\}", css)[0]
    assert "align-items" not in kural and "safe-area-inset-top" in kural
    assert "max-width:560px;margin:auto" in css
    assert "border-left:3px" not in css
    kullanilan = set(re.findall(r"var\(--([a-z0-9-]+)\)", css))
    renk = {r[0] for r in T.RENKLER + T.TEMA_JETONLARI} | {"on-seal"}
    eksik = {k for k in kullanilan & renk if k not in T.YUKLEYICI_JETONLARI} - {"danger", "warn-ink"}
    assert not eksik, f"yükleme ekranı bu renkleri klasik temadan alır: {eksik}"


_DOLU = """(n) => {
  const s = document.getElementById('yukSonEkran'), k = document.getElementById('yukKabin');
  s.innerHTML = '<div class="sonBas"><strong>Bugün</strong><span>Son açılıştaki programınız</span></div><ol class="sonListe">'
    + '<li><span class="sonSaat">08:30–10:29</span><b>GEO 309E</b><span class="sonYer">INB D203</span></li>'.repeat(3) + '</ol>';
  k.innerHTML = '<div id="yukKabinBas"><strong>Kayıtlı CRN’ler (hızlı bakış)</strong><span>2026-2027 Güz · 13 ders</span></div>'
    + '<div id="yukKabinListe">' + '<span class="yukCip"><b>GEO 311E</b><code>13595</code></span>'.repeat(n) + '</div>'
    + '<button id="yukKabinKopya" type="button">Tüm CRN’leri kopyala</button>';
  s.hidden = k.hidden = false;
  const y = document.getElementById('yukleniyor'), ust = e => Math.round(e.getBoundingClientRect().top);
  const c = getComputedStyle(s);
  return {tasma: y.scrollWidth - y.clientWidth, kayar: y.scrollHeight > y.clientHeight,
          baslik: ust(document.querySelector('.yukBaslik')), durum: ust(document.getElementById('yukAdim')),
          zemin: c.backgroundColor, dolgu: parseFloat(c.paddingLeft), kopya: Math.round(document.getElementById('yukKabinKopya').getBoundingClientRect().height)}; }"""


@pytest.mark.parametrize("tema", list(T.TASARIMLAR))
def test_CANLI_yukleme_ekraninin_USTU_gorunuyor(tema, tmp_path):
    (tmp_path / "index.html").write_text(site_kur.kabuk(UI).replace('src="./app.js"', ''), encoding="utf-8")
    pw, b = F52._tarayici()
    try:
        c = b.new_context(viewport={"width": 390, "height": 760}, color_scheme="light")
        c.add_init_script(f"try{{ localStorage.setItem('itucap.tasarim', '{tema}'); }}catch(e){{}}")
        pg = c.new_page()
        pg.goto((tmp_path / "index.html").as_uri(), wait_until="load")
        r = pg.evaluate(_DOLU, 13)
        assert r["kayar"] and r["tasma"] <= 0, r
        assert r["baslik"] >= 16 and r["durum"] > r["baslik"], f"uygulamanın adı ekranın dışında: {r}"
        assert r["dolgu"] >= 12 and r["kopya"] >= 44, r
        levha = T.palet("gunduz", tema)["levha"].lstrip("#")
        assert r["zemin"] == "rgb({}, {}, {})".format(*(int(levha[i:i + 2], 16) for i in (0, 2, 4))), r
        pg.set_viewport_size({"width": 1280, "height": 1400})         # sığınca yine ortada
        k = pg.evaluate("() => { const r = document.querySelector('#yukleniyor .kutu').getBoundingClientRect();"
                        " return [r.top, innerHeight - r.bottom, r.left, innerWidth - r.right]; }")
        assert abs(k[0] - k[1]) <= 2 and abs(k[2] - k[3]) <= 20, k
    finally:
        b.close()
        pw.stop()


def test_YENILIK_ve_ceviri():
    from itucap import ceviri
    js = (KOK / "src/itucap/arayuz/js/08-kilitler-ve-ders-penceresi.js").read_text(encoding="utf-8")
    m = re.search(r'faz: 264, baslik: "([^"]+)",\s*metin: "([^"]+)"', js)
    paket = json.loads(ceviri.paket_json())
    assert m and all(x in json.dumps(paket, ensure_ascii=False) for x in m.groups())
