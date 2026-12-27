"""Faz 276–282 — teknik görünüm: eş aralıklı veri, işaretler, antet, arama sorusu,
kontrol listesi, pafta, danışman anteti ve Teknik teması (`docs/faz276-…`)."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import ceviri
from itucap import tasarim as T
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()
APP = (KOK / "web" / "app.js").read_text(encoding="utf-8")


def _node(betik: str):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr[-2000:]
    return json.loads(r.stdout)


# ------------------------------------------------------------------ Faz 276 / 282
def test_VERI_es_aralikli_yazi():
    """Kod, derslik, CRN ve saat her temada GERÇEK bir eş aralıklı tipte; aralıklı
    rakamları olan tip lisansıyla birlikte dosyada."""
    yuz = {y[0]: y for y in UI._FONT_YUZLERI}
    for tema, aile in (("ari", "RedHatMono"), ("hat", "OverpassMono"), ("teknik", "JetBrainsMono")):
        mono = T.TASARIMLAR[tema]["ortak"]["font-mono"] if "ortak" in T.TASARIMLAR[tema] else json.dumps(T.TASARIMLAR[tema])
        assert aile.replace("Mono", " Mono").replace("RedHat", "Red Hat").replace("JetBrains", "JetBrains") in mono, tema
        for ek in ("latin", "latin-ext"):                         # ğ ş İ latin-ext'te
            assert f"{aile}-{ek}.woff2" in yuz
            assert (UI.font_dizini() / f"{aile}-{ek}.woff2").is_file()
    for ad in ("Red", "Archivo", "JetBrains"):
        assert "Open Font License" in (UI.font_dizini() / f"OFL-{ad}.txt").read_text(encoding="utf-8")


def test_TEKNIK_besinci_secenek_varsayilan_DEGIL():
    assert "teknik" in T.TASARIMLAR and T.TASARIM_VARSAYILAN == "ari"
    t = T.TASARIMLAR["teknik"]
    assert set(t["gece"]) == set(t["gunduz"]), "bir düzende eksik jeton sunucuyu düşürüyor"
    assert t["tanim"] in ceviri.paket()["tam"]


# ------------------------------------------------------------------ Faz 280
def test_LISTE_adim_basina_bayt():
    i, j = APP.index("function asamaBayt("), APP.index("function listeOgesi(")
    o = _node("""
      const PYODIDE_ADLARI = ["pyodide.asm.wasm", "python_stdlib.zip"], ASAMALAR = ["python", "motor", "katalog", "veri", "hesap"];
      const IZ = {beklenen: {"pyodide.asm.wasm": 8000000, "python_stdlib.zip": 2000000, "itucap/a.py": 900000, "config/k.toml": 100000,
        "katalog.sqlite3.gz": 3000000}, alinan: {"pyodide.asm.wasm": 4000000}};
      const mb = n => (n / 1e6).toFixed(1).replace(".", ","), li = {};
      ASAMALAR.forEach(a => { const s = {textContent: ""}; li[a] = {dataset: {durum: "bekliyor"}, querySelector: () => s, s}; });
      li.python.dataset.durum = "simdi";
      const listeOgesi = a => li[a];
    """ + APP[i:j] + """
      listeYaz(); const ilk = ASAMALAR.map(a => li[a].s.textContent);
      li.python.dataset.durum = "bitti"; li.python.s.textContent = "4,2 sn"; listeYaz();
      console.log(JSON.stringify({ilk, son: li.python.s.textContent, bayt: asamaBayt("motor")}));""")
    assert o["ilk"] == ["4,0 / 10,0 MB", "1,0 MB", "3,0 MB", "", ""]
    assert o["son"] == "4,2 sn", "biten adımın süresi ezildi"
    assert o["bayt"] == [0, 1000000]


def test_LISTE_isaretleri_CIZIM():
    """✓ eş aralıklı tiplerin bir kısmında yok; yedek tip onu "√" gibi çiziyordu."""
    sys.path.insert(0, str(KOK / "tools"))
    try:
        import site_kur
    finally:
        sys.path.pop(0)
    liste = "".join(re.findall(r"#yukleniyor \.yukListe li[^{]*::before\{[^}]*\}", site_kur._LOADER_CSS))
    assert liste.count("::before") >= 4
    assert not set("✓✕●○") & set(liste)


# ------------------------------------------------------------------ canlı
_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac(kayitli=True)
from playwright.sync_api import sync_playwright
YAZILAR = '''async o => { const y = [], asil = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(m, ...a){ y.push(m); return asil.call(this, m, ...a); };
  try{ const t = await resimIndir({...o, onizleme: true}); return {g: t.width, y: t.height, yazi: y}; }
  finally{ CanvasRenderingContext2D.prototype.fillText = asil; } }'''
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    def ac(tema, gen, ek="", an=None):
        c = b.new_context(viewport={"width": gen, "height": 844}, is_mobile=gen < 700, has_touch=gen < 700)
        t = c.new_page()
        if an: t.clock.set_fixed_time(an)          # Faz 296: doluluk işaretleri kayıt günlerinde
        t.on("pageerror", lambda e: hata.append(str(e)))
        t.add_init_script(f"localStorage.setItem('itucap.tasarim','{tema}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01');" + ek)
        t.goto(adres, wait_until="networkidle"); t.wait_for_timeout(500)
        return t
    for gen in (390, 1440):
        t = ac("teknik", gen); tasma = []
        for v in t.evaluate("acikGorunumler().map(x => x[0])"):
            t.evaluate("v => gorunumAc(v)", v); t.wait_for_timeout(60)
            if t.evaluate("document.documentElement.scrollWidth") > gen: tasma.append(v)
        out[f"tasma{gen}"] = tasma
        t.evaluate("gorunumAc('tierSection')"); t.wait_for_timeout(400)
        out[f"hat{gen}"] = t.evaluate('''() => { const s = document.querySelector('.tierlinks');
          const kart = [...document.querySelectorAll('.tierstage .tier li[data-c]')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
          let kesen = 0, n = 0;
          s.querySelectorAll('path').forEach(y => { n++; const L = y.getTotalLength(), m = y.getScreenCTM();
            for(let i = 6; i < L - 6; i += 4){ const q = y.getPointAtLength(i).matrixTransform(m);
              if(kart.some(k => q.x > k.left + 3 && q.x < k.right - 3 && q.y > k.top + 3 && q.y < k.bottom - 3)){ kesen++; break; } } });
          return {n, kesen, capraz: [...s.querySelectorAll('path')].filter(y => /[CSAc]/.test(y.getAttribute('d'))).length}; }''')
        t.context.close()
    t = ac("ari", 1440, an="2026-09-30T10:00:00+03:00")
    out["ara"] = t.evaluate('''() => acikGorunumler().map(([id]) => [id, araSorusu(id)[0], !!asistanCevapla(araSorusu(id)[0]), !!asistanCevapla(araSorusu(id)[1])])''')
    t.evaluate("gorunumAc('schedSection')"); t.wait_for_timeout(150)
    out["arakutu"] = t.evaluate("[Math.round(document.querySelector('#hizliAraBtn').getBoundingClientRect().width), document.querySelector('#araSoru').textContent]")
    out["isaret"] = t.evaluate('''() => ({dolu: [...document.querySelectorAll('#grid .blk.idolu')].map(e => [e.dataset.course, e.title.includes('kontenjan dolu')]),
      gecis: [...document.querySelectorAll('#grid .blk.igecis')].map(e => e.title.includes('önceki ders')),
      lejant: [...document.querySelectorAll('.isaret')].map(e => e.textContent), cap: document.querySelectorAll('#grid .blk .roletiket').length,
      anadal: [...document.querySelectorAll('#grid .blk')].filter(e => /^GEO/.test(e.dataset.course) && e.querySelector('.roletiket')).length})''')
    for bicim in ("yatay", "dikey", "duvar"): out[bicim] = t.evaluate(YAZILAR, {"tema": "light", "bicim": bicim})
    t.evaluate("danismanDialog()"); t.wait_for_timeout(100)
    out["antet"] = t.evaluate("[document.querySelector('#detail .dantet').innerText, document.querySelector('#detail').scrollWidth <= document.querySelector('#detail').clientWidth]")
    t.evaluate("document.querySelector('#detail').close(); gorunumAc('takvimSection')")
    out["bosGoz"] = t.evaluate("[...document.querySelectorAll('.finaltarih:empty')].map(e => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor)")
    t.context.close()
    t = ac("ari", 390, "localStorage.setItem('itucap.dil','en');")
    out["en"] = t.evaluate("() => { danismanDialog(); return document.querySelector('#detail .dantet').innerText; }")
    t.wait_for_timeout(200); out["en"] = t.evaluate("document.querySelector('#detail .dantet').innerText")
    out["enResim"] = t.evaluate(YAZILAR, {"tema": "light", "bicim": "yatay"})["yazi"]
    out["hata"] = hata
    b.close()
h.shutdown()
print(json.dumps(out, ensure_ascii=False))
"""


@pytest.fixture(scope="module")
def canli():
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _CANLI], cwd=KOK, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    return json.loads(r.stdout.strip().splitlines()[-1])


def test_CANLI_hatasiz_ve_tasmiyor(canli):
    assert canli["hata"] == []
    assert canli["tasma390"] == [] and canli["tasma1440"] == []


def test_CANLI_kademe_hatlari(canli):
    for gen in (390, 1440):
        o = canli[f"hat{gen}"]
        assert o["n"] and o["kesen"] == 0 and o["capraz"] == 0, (gen, o)


def test_CANLI_arama_sorusu_YANITLANIYOR(canli):
    """Öneri yanıtlanmayan bir soru olamaz, iki dilde de."""
    assert len(canli["ara"]) > 8
    assert [x for x in canli["ara"] if not (x[2] and x[3])] == []
    en, yazi = canli["arakutu"]
    assert en >= 400 and yazi.startswith("ya da sorun: ")


def test_CANLI_isaretler(canli):
    o = canli["isaret"]
    assert o["dolu"] and all(t for _, t in o["dolu"]), "dolu şubenin nedeni ipucunda da yazmalı"
    assert o["gecis"] and all(o["gecis"])
    assert {"dolu şube", "sıkışık geçiş"} <= set(o["lejant"])
    assert o["cap"] and not o["anadal"], "etiket yalnız ikinci programın dersinde"


def test_CANLI_pafta(canli):
    y, d, u = canli["yatay"], canli["dikey"], canli["duvar"]
    assert y["g"] > y["y"] and d["g"] < d["y"]
    assert "İTÜ DEPAR" in y["yazi"] and "Geomatik Mühendisliği · ÇAP Bilgisayar Mühendisliği" in y["yazi"]
    assert "24/25" in y["yazi"] and "24/25" in d["yazi"]
    # Geniş resimde hiçbir yazı kırpılmıyor; telefonda ders adı alt satıra geçiyor.
    assert [m for m in y["yazi"] if "…" in m] == []
    assert "Structures" in d["yazi"] and "HTAE · ÇAP BLG" in d["yazi"]
    # Kilit ekranında antet yok (saat üstüne biniyor), derslik yine var.
    assert "İTÜ DEPAR" not in u["yazi"] and "INB D01" in u["yazi"]
    assert not any("GNO" in m for r in (y, d, u) for m in r["yazi"])


def test_CANLI_danisman_anteti(canli):
    metin, sigiyor = canli["antet"]
    assert sigiyor
    for parca in ("Danışman özeti", "Geomatik Mühendisliği", "Bilgisayar Mühendisliği", "2026-2027 Güz", "Hazırlandı"):
        assert parca in metin, parca
    for parca in ("Major", "Semester", "Term", "Prepared"):
        assert parca in canli["en"], (parca, canli["en"])
    assert "Courses" in canli["enResim"] and "Weekly timetable" in canli["enResim"]


def test_CANLI_bos_tarih_gozu(canli):
    assert canli["bosGoz"] and all(x == "nonergba(0, 0, 0, 0)" for x in canli["bosGoz"]), canli["bosGoz"]


def test_YENILIKLER_cevrili():
    tam = ceviri.paket()["tam"]
    i = JS.index("const YENILIKLER = [")
    blok = JS[i:JS.index('tarih: "2026-12-24"', i)]
    for m in re.findall(r'(?:baslik|metin): "([^"]+)"', blok):
        assert m in tam, m
