"""Faz 160 — üst çubuk logosu, güvenlik, hız ve İngilizce kapsamı."""
import ast
import http.client
import pathlib
import sys
import threading

from itucap import ceviri as C
from itucap import server
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
sys.path.insert(0, str(KOK / "tools"))
import site_kur  # noqa: E402


# ------------------------------------------------ 1. site/itucap/ui.py soyma
def test_site_ui_sablonu_soyuluyor_ve_gecerli_python():
    """Statik sitede Pyodide `UI.render()` çağırmıyor; ~728 KB şablon iki kez inmesin."""
    ham = UI.kaynak()
    soyulmus = site_kur._ui_sablonunu_soy(ham)
    assert len(ham.encode("utf-8")) > 700_000
    assert len(soyulmus.encode("utf-8")) < 200_000
    assert '_TEMPLATE = ""' in soyulmus
    assert "def collect(" in soyulmus
    ast.parse(soyulmus)


# -------------------------------------------- 2. güvenlik: CSP + Host denetimi
def test_yerel_sunucu_csp_ve_dns_rebinding_savunmasi():
    h = server.build(object(), host="127.0.0.1", port=0)
    port = h.server_address[1]
    threading.Thread(target=h.serve_forever, daemon=True).start()
    try:
        # Yerel Host kabul edilir ve CSP başlığı döner.
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        conn.request("GET", "/api/health", headers={"Host": f"127.0.0.1:{port}"})
        res = conn.getresponse()
        res.read()
        assert res.status == 200
        csp = res.getheader("Content-Security-Policy") or ""
        assert "default-src 'self'" in csp
        assert "object-src 'none'" in csp
        assert "frame-ancestors 'none'" in csp
        conn.close()

        # Yabancı Host başlığı (DNS rebinding) GET'te de 403 ile reddedilir.
        conn2 = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        conn2.request("GET", "/api/health", headers={"Host": f"evil.example:{port}"})
        res2 = conn2.getresponse()
        res2.read()
        assert res2.status == 403
        conn2.close()
    finally:
        h.shutdown()


# ----------------------------------------- 3. üst çubuk simgesi + sosyal meta
def test_ust_cubuk_simgesi_ve_sosyal_meta_etiketleri():
    html = UI.render({})
    assert "__SIMGE_SVG__" not in html
    assert '<span class="adsimge" aria-hidden="true"><svg viewBox="0 0 512 512"' in html
    assert '<h1 id="doctitle"><span class="kurum">İTÜ</span> DEPAR</h1>' in html
    bas = html[:html.index("</head>")]
    for parca in (
        '<meta name="description"',
        '<meta property="og:type" content="website">',
        '<meta property="og:title"',
        '<meta property="og:description"',
        '<meta property="og:image" content="icon-512.png">',
        '<meta name="twitter:card" content="summary">',
    ):
        assert parca in bas, parca


# --------------------------------- 4. app.js: salt-okunur IDB, EN yükleyici, SW
def test_app_js_iyilestirmeleri():
    js = (KOK / "web" / "app.js").read_text(encoding="utf-8")
    assert "DIL_EN" in js and "yukleyiciyiCevir()" in js
    motor = (KOK / "web" / "motor.js").read_text(encoding="utf-8")            # Faz 250
    assert "if(saltOkunur.has(yol)) return {ham, dosyalar: null, ekler: []};" in motor
    assert "_salt_okunur" in motor and "await kullaniciKaydet(dosyalar, tam" in js[js.index("    if(dosyalar){"):][:480]
    assert "updatefound" in js and "guncellemeBildir()" in js


# ------------------------------ 5. İngilizce sözlük genişlemesi + DIL_GOZCU
def test_ingilizce_ikincil_gorunumler_ve_gozcu_duraklatma():
    p = C.paket()["tam"]
    for tr, en in (
        ("Mezuniyet", "Graduation"),
        ("Yedek indir", "Download backup"),
        ("Plandan işaretle", "Tick from plan"),
        ("Saate kilitle", "Lock to time"),
        ("Not dağılımı", "Grade distribution"),
    ):
        assert p[tr] == en
    kaynak = UI.kaynak()
    i = kaynak.index("const DIL_GOZCU = new MutationObserver(")
    govde = kaynak[i:kaynak.index("function dilUygula()", i)]
    assert "new Set()" in govde and "DIL_GOZCU.disconnect();" in govde


# --------------------------------------------------- 6. CI ve depo temizliği
def test_ci_playwright_ve_tasarim_denetimi_iceriyor():
    yml = (KOK / ".github" / "workflows" / "test.yml").read_text(encoding="utf-8")
    assert "tasarim_envanteri.py --denetle" in yml
    assert "kontrast_olcumu.py" in yml
    assert "playwright:" in yml
    assert "Claude outputs/" in (KOK / ".gitignore").read_text(encoding="utf-8")
