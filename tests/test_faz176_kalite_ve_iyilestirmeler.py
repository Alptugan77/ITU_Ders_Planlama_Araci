"""Faz 176 — Kalite, KV kalıcılığı, yol haritası AKTS ve web açılış iyileştirmeleri."""

from __future__ import annotations

import json
import re
import shutil
import sqlite3
import subprocess
import sys
from collections import Counter
from pathlib import Path

import pytest

from itucap import config, db, declared, http, policy as POL, server, student as ST, ui as UI, yolharitasi as YH

ROOT = Path(__file__).resolve().parents[1]
_UI_KAYNAK = Path(UI.__file__).read_text(encoding="utf-8")


def _ref_db_olustur(path: Path) -> sqlite3.Connection:
    con = db.connect(path, "schema.sql")
    con.execute("INSERT INTO program(code, name) VALUES ('HTAE', 'Geomatics Engineering')")
    con.executemany(
        "INSERT INTO course(code, name, credits, ects, prereq_raw) VALUES (?, ?, ?, ?, ?)",
        [
            ("MAT 103E", "Mathematics I", 4.0, 6.0, None),
            ("ITB 201E", "Sociology", 3.0, 4.0, None),
            ("ITB 202E", "World History", 3.0, 4.0, None),
        ],
    )
    con.execute(
        "INSERT INTO plan(id, program_code, plan_type, title, source) "
        "VALUES (10, 'HTAE', 'lisans', '2026 Plan', 'obs')"
    )
    con.executemany(
        "INSERT INTO plan_slot(id, plan_id, term_no, slot_kind, course_code, pool_label_raw, "
        "credits, ects, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (11, 10, 1, "REQUIRED", "MAT 103E", None, 4.0, 6.0, 1),
            (20, 10, 2, "ELECTIVE_POOL", None, "ITB Seçmeli", 3.0, None, 2),
        ],
    )
    con.executemany(
        "INSERT INTO pool_option(slot_id, course_code) VALUES (?, ?)",
        [(20, "ITB 201E"), (20, "ITB 202E")],
    )
    con.commit()
    return con


def test_yolharitasi_secmeli_havuz_akts_korunur(tmp_path):
    """Tekdüze AKTS'li seçmeli havuz yuvalarının AKTS'si duplicate anahtar yüzünden ezilmemeli."""
    con = _ref_db_olustur(tmp_path / "ref.sqlite3")
    try:
        assert YH.havuz_aktsleri(con) == {20: 4.0}
        planlar = [{"planId": 10, "role": "ANADAL", "label": "Geomatics", "program": "HTAE"}]
        sonuc = YH.kur(
            con,
            grades={},
            planlar=planlar,
            term="202610",
            donem=1,
            max_load=22.0,
            bu_donem=[],
        )
        prog = sonuc["programs"][0]
        assert prog["remainingEcts"] == 10.0
        assert prog["remainingEctsUnknown"] == 0
        ogeler = [item for d in sonuc["terms"] for item in d["items"]]
        havuz_item = next(i for i in ogeler if i.get("pool") == "ITB Seçmeli")
        assert havuz_item["ects"] == 4.0
        mat_item = next(i for i in ogeler if i.get("course") == "MAT 103E")
        assert mat_item["ects"] == 6.0
    finally:
        con.close()


def test_user_kv_kayit_okuma_ve_hizli_dispatch(tmp_path, monkeypatch):
    """İstemci KV değerleri yalnız izinli anahtarlarla saklanmalı ve /api/kv snapshot çalıştırmamalı."""
    (tmp_path / "config").mkdir()
    (tmp_path / "config" / "settings.toml").write_text(
        '[student]\nanadal_program = "HTAE"\nsecond_kind = "yok"\nprogram_codes = ["HTAE"]\ndonem = 1\n',
        encoding="utf-8",
    )
    shutil.copy(ROOT / "config" / "kurallar.toml", tmp_path / "config" / "kurallar.toml")
    monkeypatch.setattr(config, "ROOT", tmp_path)
    monkeypatch.setattr(config, "REF_DB", tmp_path / "ref.sqlite3")
    monkeypatch.setattr(config, "USER_DB", tmp_path / "user.sqlite3")
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(POL, "DEFAULT_PATH", tmp_path / "config" / "kurallar.toml")
    monkeypatch.setattr(declared, "DEFAULT_PATH", tmp_path / "config" / "denklikler.toml")

    rcon = _ref_db_olustur(config.REF_DB)
    rcon.close()
    ucon = db.connect(config.USER_DB, "schema_user.sql")
    sid = ST.ensure_student(ucon, "ben")
    ST.enroll(ucon, sid, 10, "ANADAL", "HTAE")

    kayitli = ST.save_kv(ucon, sid, {
        "tema": "dark",
        "dil": "en",
        "devam": '{"MAT 103E":{}}',
        "dersRenk": "acik",
    })
    assert kayitli["tema"] == "dark"
    assert kayitli["dil"] == "en"
    assert kayitli["dersRenk"] == "acik"
    with pytest.raises(ValueError):
        ST.save_kv(ucon, sid, {"gizliAnahtar": "sızmamalı"})
    with pytest.raises(ValueError):
        ST.save_kv(ucon, sid, {"notSenaryo": "x" * (ST.KV_MAX_LEN + 50)})

    ST.save_kv(ucon, sid, {"tema": None, "dil": None})
    okunan = ST.load_kv(ucon, sid)
    assert "tema" not in okunan
    assert "dil" not in okunan
    assert okunan["dersRenk"] == "acik"
    ucon.close()

    st = server.State(label="ben")
    ozgun_snapshot = st.snapshot
    monkeypatch.setattr(st, "snapshot", lambda: (_ for _ in ()).throw(AssertionError("snapshot çağrılmamalı")))
    yanit = st.dispatch("/api/kv", {"items": {"tema": "dark", "dil": "en"}})
    assert set(yanit) == {"clientKv"}
    assert yanit["clientKv"]["tema"] == "dark"
    assert yanit["clientKv"]["dil"] == "en"
    assert yanit["clientKv"]["dersRenk"] == "acik"

    monkeypatch.setattr(st, "snapshot", ozgun_snapshot)
    anlik = st.snapshot()
    assert anlik["clientKv"]["tema"] == "dark"
    assert anlik["clientKv"]["dil"] == "en"


_PALET_CANLI = r"""
import json, sys
sys.path[:0] = ["src", "tools"]
import vitrin
from playwright.sync_api import sync_playwright

adres, h = vitrin.ac()
sonuc = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1280, "height": 900})
        pg.goto(adres, wait_until="networkidle")
        pg.wait_for_timeout(600)
        if pg.evaluate("DIL") != "en":
            pg.click("#dilBtn")
            pg.wait_for_timeout(400)
        for q in ("roadmap", "attendance", "wallpaper", "import", "yol haritası"):
            pg.evaluate("hizliAraDialog()")
            pg.fill("#paletAra", q)
            pg.wait_for_timeout(120)
            sonuc[q] = pg.locator("#paletSonuc .paletoge").count()
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(100)
        b.close()
finally:
    h.shutdown()
print(json.dumps(sonuc))
"""


def test_canli_iki_dilli_ctrl_k_palet_aramasi():
    """Ctrl+K komut paleti İngilizce modda hem İngilizce hem Türkçe sorgularla sonuç vermeli."""
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = subprocess.run([sys.executable, "-c", _PALET_CANLI], cwd=ROOT, capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    sayilar = json.loads(r.stdout.strip().splitlines()[-1])
    for q in ("roadmap", "attendance", "wallpaper", "import", "yol haritası"):
        assert sayilar[q] > 0, f"Ctrl+K sorgusu sonuç döndürmedi: {q}"


def test_site_kur_og_karti_ceviri_soy_ve_yukleyici(tmp_path):
    """site_kur: 1200x630 og-card.png, soyulmuş ceviri.py, yükleme simgesi ve güvenli #yukKabin."""
    sys.path.insert(0, str(ROOT / "tools"))
    import site_kur

    kart = site_kur.og_karti_uret(tmp_path / "og-card.png")
    assert kart.exists()
    PIL_Image = pytest.importorskip("PIL.Image")
    with PIL_Image.open(kart) as im:
        assert im.size == (1200, 630)

    soy_kod = site_kur._ceviri_soy()
    assert len(soy_kod.encode("utf-8")) < 1000
    ns: dict = {}
    exec(compile(soy_kod, "site_ceviri_soy.py", "exec"), ns)
    assert set(ns["paket"]().keys()) == {"tam", "kaliplar", "parca", "gunler", "aylar", "sozcuk"}
    assert ns["paket_json"]() == "{}"

    html = site_kur.kabuk(UI)
    assert '<meta property="og:image" content="https://alptugan77.github.io/ITU_Ders_Planlama_Araci/og-card.png">' in html
    assert '<meta property="og:image:width" content="1200">' in html
    assert '<meta property="og:image:height" content="630">' in html
    assert '<meta name="twitter:card" content="summary_large_image">' in html
    assert 'class="yukSimge"' in html
    assert "<svg " in html[:html.index('id="yukListe"')]
    assert 'id="yukKabin"' in html

    yerel = UI.render({})
    assert '<meta property="og:image" content="icon-512.png">' in yerel

    ext_srcs = re.findall(r'<script[^>]+src=["\']([^"\']+)["\']', html)
    assert set(ext_srcs) == {
        "./app.js",
        "https://static.cloudflareinsights.com/beacon.min.js",
    }

    # web/app.js hizliCebimGoster güvenli DOM kaçışı doğrulaması
    node = shutil.which("node")
    if node:
        app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")
        i = app_js.index("function hizliCebimGoster()")
        j = app_js.index("/* ------------------------------------------------------------------ boot */", i)
        fn = app_js[i:j]
        js = f"""
        let DIL_EN = false;
        const makeEl = (tag) => ({{
          tagName: tag.toUpperCase(),
          children: [],
          attrs: {{}},
          className: "",
          id: "",
          hidden: true,
          _text: "",
          style: {{}},
          set textContent(v) {{ this._text = String(v); }},
          get textContent() {{ return this._text + this.children.map(c => c.textContent).join(""); }},
          setAttribute(k, v) {{ this.attrs[k] = v; }},
          appendChild(c) {{ this.children.push(c); }},
          addEventListener() {{}},
          select() {{}},
          remove() {{}},
        }});
        const kap = makeEl("aside");
        const el = id => id === "yukKabin" ? kap : null;
        const document = {{ createElement: makeEl, body: makeEl("body") }};
        const navigator = {{}};
        const localStorage = {{
          getItem: k => k === "itucap.hizliCebim"
            ? JSON.stringify({{term: "202610", picks: [{{course: "<img src=x onerror=1>", crn: "12345"}}]}})
            : null
        }};
        {fn}
        hizliCebimGoster();
        const tags = [];
        const gez = n => {{ tags.push(n.tagName); (n.children || []).forEach(gez); }};
        gez(kap);
        console.log(JSON.stringify({{hidden: kap.hidden, tags, text: kap.textContent}}));
        """
        out = json.loads(subprocess.check_output([node, "-e", js], text=True))
        assert out["hidden"] is False
        assert "IMG" not in out["tags"]
        assert "<img src=x onerror=1>" in out["text"] and "12345" in out["text"]


def test_http_prune_archive(tmp_path):
    """prune_archive belirtilen günden eski tarihli arşiv klasörlerini silip yenilerini korumalı."""
    from datetime import date, timedelta

    eski = tmp_path / (date.today() - timedelta(days=20)).isoformat()
    yeni = tmp_path / date.today().isoformat()
    eski.mkdir()
    yeni.mkdir()
    (eski / "eski.html").write_text("<html>old</html>", encoding="utf-8")
    (yeni / "yeni.html").write_text("<html>new</html>", encoding="utf-8")

    silinen = http.prune_archive(keep_days=14, archive_dir=tmp_path)
    assert silinen == 1
    assert not eski.exists()
    assert yeni.exists()


def test_js_sozdizimi_ve_tekil_ust_duzey_islevler():
    """Üretilen tüm JS çıktıları Node ile geçmeli ve ui.py'de yinelenen üst-düzey işlev olmamalı."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")

    for etiket, html in (
        ("render", UI.render({})),
        ("deferred", UI.render({}, deferred=True)),
    ):
        scripts = re.findall(r"<script>([\s\S]*?)</script>", html)
        assert scripts, f"{etiket} içinde <script> yok"
        for idx, kod in enumerate(scripts):
            r = subprocess.run([node, "--check", "-"], input=kod, capture_output=True, text=True, timeout=30)
            assert r.returncode == 0, f"{etiket} script[{idx}] JS hatası: {r.stderr[:1000]}"

    r_app = subprocess.run([node, "--check", str(ROOT / "web" / "app.js")], capture_output=True, text=True, timeout=30)
    assert r_app.returncode == 0, f"web/app.js JS hatası: {r_app.stderr[:1000]}"

    sw_kod = (ROOT / "web" / "sw.js").read_text(encoding="utf-8").replace("__DOSYALAR__", "[]")
    r_sw = subprocess.run([node, "--check", "-"], input=sw_kod, capture_output=True, text=True, timeout=30)
    assert r_sw.returncode == 0, f"web/sw.js JS hatası: {r_sw.stderr[:1000]}"

    bas = _UI_KAYNAK.index("_TEMPLATE = r\"\"\"")
    sablon = _UI_KAYNAK[bas:]
    adlar = re.findall(r"^function\s+([A-Za-z0-9_$]+)\s*\(", sablon, flags=re.M)
    cift = [ad for ad, sayi in Counter(adlar).items() if sayi > 1]
    assert not cift, f"ui.py içinde yinelenen üst-düzey JS işlevleri: {cift}"
