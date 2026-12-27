"""Faz 315 — kontenjan arşivi kısa kesintide okumayı kaybetmez; akışlarda `| tee` hatayı yutmaz."""
import argparse
import re
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from itucap import canli_kontenjan, http, pipeline
from test_faz198_kontenjan_arsivi import _psv

KOK = Path(__file__).resolve().parents[1]
AKISLAR = sorted((KOK / ".github" / "workflows").glob("*.yml"))
PSV = _psv([(13604, 100, 93)])


@pytest.fixture
def sunucu(monkeypatch):
    cevap, uyku, govde = [], [], [PSV]

    class El(BaseHTTPRequestHandler):
        def do_GET(self):
            kod = cevap.pop(0) if cevap else 200
            veri = govde[0].encode() if kod == 200 else b"dolu"
            self.send_response(kod)
            self.send_header("Content-Length", str(len(veri)))
            self.end_headers()
            self.wfile.write(veri)

        def log_message(self, *a):
            pass

    s = HTTPServer(("127.0.0.1", 0), El)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setattr(http.time, "sleep", uyku.append)
    monkeypatch.setattr(canli_kontenjan, "KAYNAK_URL", f"http://127.0.0.1:{s.server_port}/lessons.psv")
    yield cevap, uyku, govde
    s.shutdown()


def _kos(kok):
    return pipeline.cmd_kontenjan_arsivle(argparse.Namespace(kok=str(kok), donem="999920", ozet=False))


def test_kisa_kesintide_okuma_alinir(sunucu, tmp_path, capsys):
    cevap, uyku, _ = sunucu
    cevap += [503, 503]
    assert _kos(tmp_path) == 0
    assert uyku == [15, 45]
    assert "13604,100,93" in next((tmp_path / "999920").glob("*.csv")).read_text(encoding="utf-8")
    assert "::warning" not in capsys.readouterr().out


def test_uzun_kesinti_uyariyla_biter_arsive_dokunmaz(sunucu, tmp_path, capsys):
    cevap, uyku, govde = sunucu
    cevap += [503] * 4
    assert _kos(tmp_path) == 0 and uyku == [15, 45, 90]
    assert not list(tmp_path.iterdir()) and "okuma alınamadı" in capsys.readouterr().out
    govde[0] = "\n"
    assert _kos(tmp_path) == 0
    assert not list(tmp_path.iterdir()) and "dosyada kontenjan yok" in capsys.readouterr().out


def test_tee_kullanan_her_akis_hatayi_gosterir(tmp_path):
    """GitHub `shell` yazılmayınca `bash -e` çalıştırır, pipefail kapalıdır:
    `python … | tee sonuc.txt` çöken komutu başarılı sayıyordu."""
    tee = [a for a in AKISLAR if "| tee" in a.read_text(encoding="utf-8")]
    assert len(tee) >= 4
    assert not [a.name for a in tee
                if not re.search(r"^defaults:\n  run:\n    shell: bash$", a.read_text(encoding="utf-8"), re.M)]
    b = tmp_path / "a.sh"
    b.write_text("false | tee /dev/null\n", encoding="utf-8")
    assert subprocess.run(["bash", "-e", str(b)]).returncode == 0
    assert subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", str(b)]).returncode == 1
