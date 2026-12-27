"""Faz 306 — indirici geçici hatada yeniden dener, kalıcı hatada hemen bırakır, yarım dosya bırakmaz."""
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx
import pytest

from itucap import http


@pytest.fixture
def sunucu(monkeypatch):
    """Sırayla `cevap`taki işleri yapar: durum kodu ya da "kop" (yarıda kapat)."""
    cevap, sayac, uyku = [], [], []

    class El(BaseHTTPRequestHandler):
        def do_GET(self):
            sayac.append(self.path)
            is_ = cevap.pop(0) if cevap else 200
            self.send_response(200 if is_ == "kop" else is_)
            self.send_header("Content-Length", "10")
            self.end_headers()
            self.wfile.write(b"12345" if is_ == "kop" else b"0123456789")

        def log_message(self, *a):
            pass

    s = HTTPServer(("127.0.0.1", 0), El)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setattr(http.time, "sleep", uyku.append)
    yield f"http://127.0.0.1:{s.server_port}/lessons.psv", cevap, sayac, uyku
    s.shutdown()


def test_gecici_hatada_yeniden_dener(sunucu, tmp_path):
    url, cevap, sayac, uyku = sunucu
    cevap += [503, "kop", 429]
    yol = http.download(url, tmp_path / "ham" / "lessons.psv", "test", http.INDIRME_BEKLEME)
    assert yol.read_bytes() == b"0123456789"
    assert len(sayac) == 4 and uyku == list(http.INDIRME_BEKLEME)
    assert [p.name for p in yol.parent.iterdir()] == ["lessons.psv"]


def test_kalici_hatada_hemen_birakir_ve_eskiyi_bozmaz(sunucu, tmp_path):
    url, cevap, sayac, uyku = sunucu
    yol = tmp_path / "lessons.psv"
    yol.write_bytes(b"eski")
    cevap += [404]
    with pytest.raises(httpx.HTTPStatusError):
        http.download(url, yol, "test", http.INDIRME_BEKLEME)
    assert len(sayac) == 1 and uyku == []
    cevap += ["kop"] * 4                       # hiç düzelmiyor: dördüncüde hata, eski dosya duruyor
    with pytest.raises(httpx.TransportError):
        http.download(url, yol, "test", http.INDIRME_BEKLEME)
    assert len(sayac) == 5 and yol.read_bytes() == b"eski"
    assert [p.name for p in tmp_path.iterdir()] == ["lessons.psv"]
