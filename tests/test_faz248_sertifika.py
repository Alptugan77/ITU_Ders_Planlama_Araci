"""★ FAZ 248 — ara sertifikasını göndermeyen sunucu: eksik tamamlanıyor,
doğrulama kapanmıyor. Gerçek TLS sunucusu ve gerçek sertifikalarla."""
import http.server
import shutil
import ssl
import subprocess
import threading

import httpx
import pytest

from itucap import gunluk_veri as GV
from itucap import sertifika as S

pytestmark = pytest.mark.skipif(not shutil.which("openssl"), reason="openssl yok")


def _ssl(d, *a):
    subprocess.run(["openssl", *a], cwd=d, check=True, capture_output=True)


def _sunucu(isleyici, baglam=None):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), isleyici)
    if baglam:
        s.socket = baglam.wrap_socket(s.socket, server_side=True)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


@pytest.fixture(scope="module")
def dunya(tmp_path_factory):
    """Kök → ara → yaprak; TLS sunucusu yalnız yaprağı gönderiyor, ara
    sertifika yaprağın içindeki http adresinde. `sahte`: güvenilmeyen kök."""
    d = tmp_path_factory.mktemp("ca")
    icerik = {}

    class Dosya(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            v = icerik.get(self.path, b"<p>tamam</p>")
            self.send_response(200)
            self.send_header("Content-Length", str(len(v)))
            self.end_headers()
            self.wfile.write(v)

        def log_message(self, *a):
            pass
    duz = _sunucu(Dosya)
    kok_ek = ["-addext", "keyUsage=critical,keyCertSign"]
    for ad in ("kok", "sahte"):
        _ssl(d, "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", f"{ad}.key", "-out", f"{ad}.pem",
             "-subj", f"/CN={ad}", "-days", "30", *kok_ek)
    sunucular = {}
    def imzala(ad, konu, veren, ek):
        _ssl(d, "req", "-newkey", "rsa:2048", "-nodes", "-keyout", f"{ad}.key", "-out", f"{ad}.csr", "-subj", f"/CN={konu}")
        (d / f"{ad}.ext").write_text(ek)
        _ssl(d, "x509", "-req", "-in", f"{ad}.csr", "-CA", f"{veren}.pem", "-CAkey", f"{veren}.key",
             "-CAcreateserial", "-out", f"{ad}.pem", "-days", "30", "-extfile", f"{ad}.ext")
        icerik[f"/{ad}.crt"] = ssl.PEM_cert_to_DER_cert((d / f"{ad}.pem").read_text())
    ca = "basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\n"
    aia = f"authorityInfoAccess=caIssuers;URI:http://127.0.0.1:{duz.server_port}/%s.crt\n"
    # "iyi": tek halka · "kotu": sahte kökten · "iki": kök → üst → ara (çapraz
    # imzalı yeni kök, Faz 249); üst sertifikanın adresi yalnız ARADA yazıyor.
    imzala("ara_iyi", "ara iyi", "kok", ca)
    imzala("ara_kotu", "ara kotu", "sahte", ca)
    imzala("ust", "ust", "kok", ca)
    imzala("ara_iki", "ara iki", "ust", ca + aia % "ust")
    for ad in ("iyi", "kotu", "iki"):
        imzala(ad, "localhost", f"ara_{ad}", "subjectAltName=DNS:localhost\n" + aia % f"ara_{ad}")
        b = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        b.load_cert_chain(d / f"{ad}.pem", d / f"{ad}.key")
        sunucular[ad] = _sunucu(Dosya, b)
    yield {"d": d, "icerik": icerik, **{k: v.server_port for k, v in sunucular.items()}}
    for s in (duz, *sunucular.values()):
        s.shutdown()


@pytest.fixture(autouse=True)
def _kok(dunya, monkeypatch):
    import certifi
    monkeypatch.setattr(certifi, "where", lambda: str(dunya["d"] / "kok.pem"))
    for k in ("SSL_CERT_FILE", "SSL_CERT_DIR", "HTTPS_PROXY", "HTTP_PROXY", "ALL_PROXY",
              "https_proxy", "http_proxy", "all_proxy"):
        monkeypatch.delenv(k, raising=False)


def test_eksik_ara_sertifika_tamamlaniyor(dunya):
    url = f"https://localhost:{dunya['iyi']}/"
    duz = ssl.create_default_context(cafile=str(dunya["d"] / "kok.pem"))
    with pytest.raises(httpx.ConnectError) as e:                 # bugünkü hatanın aynısı
        httpx.get(url, verify=duz)
    assert S.eksik_zincir_mi(e.value)
    b = S.tamamlanmis_baglam("localhost", dunya["iyi"])
    assert b.verify_mode == ssl.CERT_REQUIRED and b.check_hostname
    assert httpx.get(url, verify=b).text == "<p>tamam</p>"
    with pytest.raises(httpx.ConnectError):                      # alan adı denetimi sürüyor
        httpx.get(f"https://127.0.0.1:{dunya['iyi']}/", verify=b)


def test_iki_halkali_zincir(dunya):
    """★ Faz 249: ara sertifikayı da başka bir ara sertifika imzalamış."""
    b = S.tamamlanmis_baglam("localhost", dunya["iki"])
    assert httpx.get(f"https://localhost:{dunya['iki']}/", verify=b).text == "<p>tamam</p>"


def test_ust_halka_sahteyse_hata_zinciri_yaziyor(dunya, monkeypatch):
    sahte = ssl.PEM_cert_to_DER_cert((dunya["d"] / "sahte.pem").read_text())
    monkeypatch.setitem(dunya["icerik"], "/ust.crt", sahte)
    with pytest.raises(S.ZincirHatasi) as e:
        S.tamamlanmis_baglam("localhost", dunya["iki"])
    assert "error " in str(e.value) and "CN=ara iki ← CN=ust" in str(e.value)


def test_yanina_konan_sahte_kok_guven_listesine_girmiyor(dunya):
    d = dunya["d"]
    iyi, sahte = (d / "ara_iyi.pem").read_text(), (d / "sahte.pem").read_text()
    yaprak = ssl.PEM_cert_to_DER_cert((d / "iyi.pem").read_text())
    halkalar = S.zinciri_tamamla(yaprak, str(d / "kok.pem"), lambda adres: (iyi + sahte).encode())
    assert len(halkalar) == 1 and halkalar[0].strip() == iyi.strip()


def test_pkcs7_dosyasi(dunya):
    d = dunya["d"]
    _ssl(d, "crl2pkcs7", "-nocrl", "-certfile", "ara_iyi.pem", "-outform", "DER", "-out", "ara.p7c")
    assert [p.strip() for p in S.sertifikalar((d / "ara.p7c").read_bytes())] == [(d / "ara_iyi.pem").read_text().strip()]
    assert S.sertifikalar(b"<html>404</html>") == []


def test_guvenilmeyen_koke_baglanan_reddediliyor(dunya):
    with pytest.raises(S.ZincirHatasi, match="güvenilir bir köke"):
        S.tamamlanmis_baglam("localhost", dunya["kotu"])


def test_adresten_sahte_kok_gelirse_reddediliyor(dunya, monkeypatch):
    """Ara sertifika düz http'den iniyor: araya giren kendi kökünü verebilir."""
    sahte = ssl.PEM_cert_to_DER_cert((dunya["d"] / "sahte.pem").read_text())
    monkeypatch.setitem(dunya["icerik"], "/ara_kotu.crt", sahte)
    with pytest.raises(S.ZincirHatasi, match="güvenilir bir köke"):
        S.tamamlanmis_baglam("localhost", dunya["kotu"])


def test_akis_eksik_zincirde_duyurulari_aliyor(dunya, monkeypatch, tmp_path):
    import argparse
    import datetime as dt
    import json

    from itucap import pipeline
    bugun = dt.datetime.now(dt.timezone.utc).strftime("%d.%m.%Y")
    monkeypatch.setitem(dunya["icerik"], "/", "".join(
        f'<a href="https://www.sis.itu.edu.tr/d?id={i}">Duyuru başlığı numara {i}</a> {bugun}' for i in range(3)).encode())
    monkeypatch.setattr(GV, "DUYURU_URL", f"https://localhost:{dunya['iyi']}/")
    gercek = httpx.Client
    kokler = str(dunya["d"] / "kok.pem")
    monkeypatch.setattr(httpx, "Client", lambda **kw: gercek(
        **{"verify": ssl.create_default_context(cafile=kokler), **kw}))
    assert pipeline.cmd_gunluk_veri(argparse.Namespace(kok=str(tmp_path), sadece=["duyurular"])) == 0
    v = json.loads((tmp_path / "gunluk.json").read_text(encoding="utf-8"))
    assert len(v["duyurular"]["liste"]) == 3


def test_adres_okuma_ve_baska_hatalar():
    assert S.ara_adresi(b"\x30\x03abc") is None
    uzun = b"http://a/" + b"x" * 130
    assert S.ara_adresi(S._CA_ISSUERS + b"\x86\x81" + bytes([len(uzun)]) + uzun) == uzun.decode()
    assert S.ara_adresi(S._CA_ISSUERS + b"\x86\x08ldap://a") is None
    assert not S.eksik_zincir_mi(Exception("certificate has expired"))


def test_ayni_alerjen_bir_kez():
    m = GV.menu_oku({"FoodList": [{"FoodName": "Köfte", "FoodSideEffects": ["Süt", "Gluten", "Süt "]}]})
    assert m["alerjen"] == [["Süt", "Gluten"]]


_CANLI = r"""
import sys, json, datetime as dt
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
o = {"yemek": [f"Yemek adı {i}" for i in range(6)], "alerjen": [["Süt ve süt ürünleri"]] * 6, "kcal": 1100}
gun = {f"2026-12-{23 + i}": {"ogle": o, "aksam": o} for i in range(8)}
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(timezone_id="Europe/Istanbul", viewport={"width": 390, "height": 844}).new_page()
    pg.clock.set_fixed_time(dt.datetime.fromisoformat("2026-12-23T10:00:00+03:00"))
    pg.goto(adres, wait_until="networkidle", timeout=30000)
    pg.evaluate("g => { GUNLUK.bilgi = {menu: {gun: g}}; menuDialog(); }", gun); pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const d = document.querySelector('#detail'), h = d.querySelector('h2').getBoundingClientRect();"
                    " return {tasiyor: d.scrollHeight > d.clientHeight, ust: h.top, alt: h.bottom, odak: document.activeElement.tagName}; }")
    b.close()
h.shutdown()
print(json.dumps(r))
"""


def test_CANLI_menu_penceresi_bastan_aciliyor():
    pytest.importorskip("playwright")
    import json
    import sys
    from pathlib import Path
    out = subprocess.run([sys.executable, "-c", _CANLI], cwd=Path(__file__).resolve().parents[1],
                         capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["tasiyor"] and r["ust"] >= 0 and r["alt"] < 844 and r["odak"] == "H2"
