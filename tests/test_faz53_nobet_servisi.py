"""Faz 53 / Faz 232 — kontenjan nöbeti ARKA PLANDA (macOS / Linux / Windows).

`make watch` bir terminal penceresini işgal ediyordu; pencere kapanınca ya da
bilgisayar yeniden başlayınca nöbet de bitiyordu. Artık:
* macOS → `launchd` (`~/Library/LaunchAgents/tr.itucap.nobet.plist`)
* Linux → `systemd --user` (`~/.config/systemd/user/itucap-nobet.{service,timer}`)
* Windows → `schtasks` (`ITUCAP_Nobet`)

⚠️ Bu kapsayıcıda `launchctl` ve masaüstü systemd kullanıcı oturumu yok;
testler üretilen birimleri/komutları ve sahte çalıştırıcıları doğrular.
"""
import plistlib
import subprocess
import sys

import pytest

from itucap import config as C
from itucap import nobet_servisi as NS
from itucap import watch as W


class _Sahte:
    """`subprocess.run` yerine: komutları kaydeder, istenen cevabı döner."""

    def __init__(self, cevap=None):
        self.komutlar, self.cevap = [], cevap or {}

    def __call__(self, komut, **kw):
        self.komutlar.append(komut)
        anahtar = komut[1] if len(komut) > 1 else komut[0]
        if anahtar == "--user" and len(komut) > 2:
            anahtar = komut[2]
        kod, cikti = self.cevap.get(anahtar, (0, ""))
        return subprocess.CompletedProcess(komut, kod, stdout=cikti, stderr="hata")


@pytest.fixture
def kok(tmp_path, monkeypatch):
    monkeypatch.setattr(C, "ROOT", tmp_path / "depo")
    (tmp_path / "depo").mkdir()
    return tmp_path


def test_TANIM_dogru(kok):
    t = plistlib.loads(NS.plist_uret("/v/bin/python", 600, only_good=True))
    assert t["Label"] == "tr.itucap.nobet"
    assert t["ProgramArguments"] == ["/v/bin/python", "-m", "itucap.pipeline",
                                     "watch", "--every", "600", "--only-good"]
    assert t["WorkingDirectory"] == str(kok / "depo")
    assert t["RunAtLoad"] is True
    assert t["KeepAlive"] == {"SuccessfulExit": False}
    assert t["ThrottleInterval"] >= W.MIN_INTERVAL
    assert t["StandardOutPath"] == t["StandardErrorPath"] == str(kok / "depo" / "data" / "nobet.log")
    assert t["EnvironmentVariables"]["PYTHONUNBUFFERED"] == "1"
    assert "--kayit" not in t["ProgramArguments"]


def test_KUR_yaziyor_ve_YUKLUYOR(kok, capsys):
    s = _Sahte()
    assert NS.kur(every=120, ev=kok, sistem="Darwin", calistir=s, python="/v/py") == 0
    yol = kok / "Library" / "LaunchAgents" / "tr.itucap.nobet.plist"
    t = plistlib.loads(yol.read_bytes())
    assert t["ProgramArguments"][-1] == str(W.MIN_INTERVAL)
    assert [k[1] for k in s.komutlar] == ["bootout", "bootstrap"]
    assert s.komutlar[1][2].startswith("gui/") and s.komutlar[1][3] == str(yol)
    assert "5 dakikada bir" in capsys.readouterr().out


def test_YUKLENEMEZSE_basari_DEMIYOR(kok, capsys):
    s = _Sahte({"bootstrap": (5, "")})
    assert NS.kur(ev=kok, sistem="Darwin", calistir=s, python="/v/py") == 1
    assert "yükleyemedi" in capsys.readouterr().err


def test_KALDIR(kok, capsys):
    s = _Sahte()
    NS.kur(ev=kok, sistem="Darwin", calistir=s, python="/v/py")
    assert NS.kaldir(ev=kok, sistem="Darwin", calistir=s) == 0
    assert not NS.plist_yolu(kok).exists()
    assert s.komutlar[-1][1] == "bootout"
    assert NS.kaldir(ev=kok, sistem="Darwin", calistir=s) == 0
    assert "Kurulu bir arka plan nöbeti yok" in capsys.readouterr().out


def test_DURUM_uc_ayri_cumle(kok, capsys):
    assert NS.durum(ev=kok, sistem="Darwin", calistir=_Sahte()) == 1
    assert "Kurulu bir arka plan nöbeti yok" in capsys.readouterr().out
    NS.kur(ev=kok, sistem="Darwin", calistir=_Sahte(), python="/v/py")
    capsys.readouterr()
    assert NS.durum(ev=kok, sistem="Darwin", calistir=_Sahte({"print": (113, "")})) == 1
    assert "YÜKLÜ DEĞİL" in capsys.readouterr().out
    assert NS.durum(ev=kok, sistem="Darwin",
                    calistir=_Sahte({"print": (0, "\tstate = not running\n")})) == 1
    assert "ÇALIŞMIYOR" in capsys.readouterr().out
    g = NS.gunluk_yolu()
    g.parent.mkdir(parents=True, exist_ok=True)
    g.write_text("[10:00] değişiklik yok (1. tur)\n", encoding="utf-8")
    assert NS.durum(ev=kok, sistem="Darwin",
                    calistir=_Sahte({"print": (0, "\tstate = running\n\tpid = 4242\n")})) == 0
    cikti = capsys.readouterr().out
    assert "pid 4242" in cikti and "her 10 dk" in cikti and "değişiklik yok" in cikti


def test_LINUX_systemd_kur_durum_kaldir(kok, capsys):
    s = _Sahte({"is-active": (0, "active\n")})
    assert NS.kur(every=120, only_good=True, ev=kok, sistem="Linux", calistir=s, python="/v/py") == 0
    srv = NS.systemd_service_yolu(kok)
    tmr = NS.systemd_timer_yolu(kok)
    assert srv.exists() and tmr.exists()
    srv_metin = srv.read_text(encoding="utf-8")
    tmr_metin = tmr.read_text(encoding="utf-8")
    assert "/v/py -m itucap.pipeline watch --every 300 --once --only-good" in srv_metin
    assert "OnUnitActiveSec=300s" in tmr_metin
    assert "--kayit" not in srv_metin
    assert NS.durum(ev=kok, sistem="Linux", calistir=s) == 0
    assert "systemd --user" in capsys.readouterr().out
    assert NS.kaldir(ev=kok, sistem="Linux", calistir=s) == 0
    assert not srv.exists() and not tmr.exists()


def test_WINDOWS_schtasks_kur_durum_kaldir(kok, capsys):
    s = _Sahte()
    assert NS.kur(every=600, only_good=False, ev=kok, sistem="Windows", calistir=s, python="C:\\py.exe") == 0
    assert s.komutlar[-1][:4] == ["schtasks", "/Create", "/F", "/TN"]
    assert NS.WIN_GOREV in s.komutlar[-1]
    assert NS.durum(ev=kok, sistem="Windows", calistir=s) == 0
    assert WIN_OUTPUT_OK(capsys.readouterr().out)
    assert NS.kaldir(ev=kok, sistem="Windows", calistir=s) == 0
    assert s.komutlar[-1] == ["schtasks", "/Delete", "/F", "/TN", NS.WIN_GOREV]


def WIN_OUTPUT_OK(cikti: str) -> bool:
    return NS.WIN_GOREV in cikti


def test_DESTEKLENMEYEN_SISTEMDE_hicbir_sey_YAZILMIYOR(kok, capsys):
    s = _Sahte()
    assert NS.kur(ev=kok, sistem="FreeBSD", calistir=s) == 2
    assert not (kok / "Library").exists() and not (kok / ".config").exists() and s.komutlar == []
    assert "Hiçbir dosya yazılmadı" in capsys.readouterr().err


def test_KOMUT_SATIRI_ve_MAKE(tmp_path, monkeypatch):
    r = subprocess.run([sys.executable, "-m", "itucap.pipeline", "nobet", "durum"],
                       capture_output=True, text=True, timeout=60,
                       env={"PATH": "/usr/bin:/bin", "HOME": str(tmp_path)})
    assert r.returncode == 1 and "Kurulu bir arka plan nöbeti yok" in r.stdout, r.stdout + r.stderr
    kaynak = (C.ROOT / "Makefile").read_text(encoding="utf-8")
    for hedef in ("watch-kur:", "watch-kaldir:", "watch-durum:"):
        assert hedef in kaynak, hedef
    assert "itucap.pipeline nobet kur $(ARGS)" in kaynak
    src = (C.ROOT / "src" / "itucap" / "pipeline.py").read_text(encoding="utf-8")
    assert 'nb.add_argument("eylem", choices=["kur", "kaldir", "durum"])' in src
    # Kayıt günü kipi arka plana BİLEREK taşınmadı.
    blok = src[src.index('sub.add_parser("nobet"'):src.index("set_defaults(func=cmd_nobet)")]
    assert "--kayit" not in blok
