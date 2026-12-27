"""Faz 307 — arşiv sunucusu doluyken site beklemeden ve saatlerini yitirmeden yayınlanır.

Faz 306'nın yeniden denemesi yüzlerce küçük arşiv dosyasına da uygulanınca (27.12.2026)
site yayını 4 dakikadan yarım saate çıktı ve arşiv adımı süre sınırına takıldı."""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

from itucap import config, db, http
from itucap.sources import gecmis_hoca, ituhelper, onceki_donem

KOK = Path(__file__).resolve().parents[1]
CSV = ("CRN,Course Code,Course Title,Teaching Method,Instructor,Building,Day,Time,Room,Capacity,Enrolled,Reservation,Major Restriction\n"
       "20001,BLG 102E,X,Fiziksel,A B,BBB,Pazartesi,0830/1129,101,50,40,,BLG\n")


@pytest.fixture
def arsiv(monkeypatch):
    durum = {"dolu": False}
    istek, uyku = [], []

    class El(BaseHTTPRequestHandler):
        def do_GET(self):
            istek.append(self.path)
            ad = self.path.rsplit("/", 1)[-1]
            govde = {"dates.json": json.dumps([{"value": "2026-04-15"}]),
                     "course_codes.json": json.dumps([{"value": b} for b in ("BLG", "MAT", "YOK")]),
                     "BLG.csv": CSV, "MAT.csv": CSV.replace("20001", "20002").replace("BLG 102E", "MAT 104E")}.get(ad)
            kod = 503 if durum["dolu"] else 200 if govde else 404
            self.send_response(kod)
            self.end_headers()
            self.wfile.write((govde or "").encode() if kod == 200 else b"")

        def log_message(self, *a):
            pass

    s = ThreadingHTTPServer(("127.0.0.1", 0), El)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setattr(http.time, "sleep", uyku.append)
    for m in (onceki_donem, gecmis_hoca):
        monkeypatch.setattr(m, "ARSIV_RAW", f"http://127.0.0.1:{s.server_port}")
    yield durum, istek, uyku
    s.shutdown()


def test_arsiv_kapaliyken_son_inen_kullanilir(arsiv, tmp_path):
    durum, istek, uyku = arsiv
    ayar = config.Settings()
    ilk_con = db.connect(tmp_path / "a.sqlite3", "schema.sql")
    ilk = onceki_donem.fetch_and_store(ilk_con, ayar, "202710", tmp_path / "ars")
    assert ilk["brans"] == 2 and len(istek) == 5
    durum["dolu"] = True                             # temiz veritabanı, önbellekteki dosyalar
    con = db.connect(tmp_path / "b.sqlite3", "schema.sql")
    son = onceki_donem.fetch_and_store(con, ayar, "202710", tmp_path / "ars")
    assert son == ilk and con.execute("SELECT COUNT(*) FROM ref_lesson").fetchone()[0] == ilk["sube"]
    assert len(istek) == 5 + 3                       # iki liste + hiç inmemiş "YOK": ötekiler istenmedi
    gecmis_hoca.fetch_and_store(con, ayar, "202710", tmp_path / "ars")
    assert uyku == []                                # küçük dosyalarda bekleme yok


def test_onbelleksiz_ve_kapali_arsiv_hatadir(arsiv, tmp_path):
    arsiv[0]["dolu"] = True
    con = db.connect(tmp_path / "a.sqlite3", "schema.sql")
    with pytest.raises(Exception, match="503"):
        onceki_donem.fetch_and_store(con, config.Settings(), "202710", tmp_path / "ars")
    assert arsiv[2] == []


def test_yeniden_deneme_yalniz_gunluk_dosyalarda(monkeypatch, tmp_path):
    cagri = []
    monkeypatch.setattr(ituhelper, "download", lambda url, yol, ua, bekleme=(): cagri.append(bekleme))
    ituhelper.fetch_all(config.Settings(), tmp_path)
    assert cagri == [http.INDIRME_BEKLEME] * len(ituhelper.FILES)


def test_onbellek_iki_arsiv_adiminin_onunde():
    p = (KOK / ".github/workflows/pages.yml").read_text(encoding="utf-8")
    assert p.count("path: data/onceki_donem") == 1
    assert p.index("path: data/onceki_donem") < p.index("pipeline onceki-donem") < p.index("pipeline gecmis-hocalar")
