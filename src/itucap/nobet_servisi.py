"""FAZ 53 / Faz 232 — Kontenjan nöbetini ARKA PLANDA çalıştır.

    make watch-kur                      # 10 dakikada bir, oturum açılınca kendiliğinden
    make watch-kur ARGS="--only-good"   # yalnız fırsatları bildir
    make watch-durum                    # çalışıyor mu, son satırlar
    make watch-kaldir                   # durdur ve kaldır

Platform desteği:
* **macOS:** `launchd` Kullanıcı Aracısı (`~/Library/LaunchAgents/tr.itucap.nobet.plist`)
* **Linux:** `systemd --user` zamanlayıcı + servis (`~/.config/systemd/user/itucap-nobet.{service,timer}`)
* **Windows:** Görev Zamanlayıcı (`schtasks`, görev adı `ITUCAP_Nobet`)

⚠️ Kayıt günü kipi (`--kayit`) arka planda BİLEREK yok: 1 dakikada bir
tarayıp 2 saatte durması gereken kip arka planda unutulup günlerce çalışmamalı.
"""
from __future__ import annotations

import os
import platform
import plistlib
import shlex
import subprocess
import sys
from pathlib import Path
from typing import Callable

from . import config

ETIKET = "tr.itucap.nobet"          # launchd adı — ASCII, ters alan adı biçimi
SYSTEMD_AD = "itucap-nobet"
WIN_GOREV = "ITUCAP_Nobet"
YENIDEN_BASLAMA_ARASI = 300         # sn — watch.MIN_INTERVAL ile aynı taban

Calistir = Callable[..., "subprocess.CompletedProcess"]


def plist_yolu(ev: Path | None = None) -> Path:
    return (ev or Path.home()) / "Library" / "LaunchAgents" / f"{ETIKET}.plist"


def systemd_service_yolu(ev: Path | None = None) -> Path:
    return (ev or Path.home()) / ".config" / "systemd" / "user" / f"{SYSTEMD_AD}.service"


def systemd_timer_yolu(ev: Path | None = None) -> Path:
    return (ev or Path.home()) / ".config" / "systemd" / "user" / f"{SYSTEMD_AD}.timer"


def gunluk_yolu() -> Path:
    return config.ROOT / "data" / "nobet.log"


def plist_uret(python: str, every: int, only_good: bool = False) -> bytes:
    """macOS launchd tanımı. `python` MUTLAK yol olmalı."""
    arg = [python, "-m", "itucap.pipeline", "watch", "--every", str(int(every))]
    if only_good:
        arg.append("--only-good")
    gunluk = str(gunluk_yolu())
    return plistlib.dumps({
        "Label": ETIKET,
        "ProgramArguments": arg,
        "WorkingDirectory": str(config.ROOT),
        "EnvironmentVariables": {"PYTHONUNBUFFERED": "1", "PYTHONIOENCODING": "utf-8"},
        "RunAtLoad": True,
        "KeepAlive": {"SuccessfulExit": False},
        "ThrottleInterval": YENIDEN_BASLAMA_ARASI,
        "ProcessType": "Background",
        "LowPriorityIO": True,
        "StandardOutPath": gunluk,
        "StandardErrorPath": gunluk,
    })


def systemd_birim_uret(python: str, every: int, only_good: bool = False) -> str:
    """Linux `systemd --user` tek atımlık servis birimi (`--once`)."""
    arg = [python, "-m", "itucap.pipeline", "watch", "--every", str(int(every)), "--once"]
    if only_good:
        arg.append("--only-good")
    komut = shlex.join(arg)
    gunluk = str(gunluk_yolu())
    return (
        "[Unit]\n"
        "Description=İTÜ DEPAR kontenjan nöbeti\n\n"
        "[Service]\n"
        "Type=oneshot\n"
        f"WorkingDirectory={config.ROOT}\n"
        "Environment=PYTHONUNBUFFERED=1\n"
        "Environment=PYTHONIOENCODING=utf-8\n"
        f"ExecStart={komut}\n"
        f"StandardOutput=append:{gunluk}\n"
        f"StandardError=append:{gunluk}\n"
    )


def systemd_zamanlayici_uret(every: int) -> str:
    """Linux `systemd --user` zamanlayıcı birimi."""
    sn = max(300, int(every))
    return (
        "[Unit]\n"
        "Description=İTÜ DEPAR kontenjan nöbeti zamanlayıcısı\n\n"
        "[Timer]\n"
        "OnBootSec=1min\n"
        f"OnUnitActiveSec={sn}s\n"
        "Persistent=true\n\n"
        "[Install]\n"
        "WantedBy=timers.target\n"
    )


def schtasks_kur_komutu(python: str, every: int, only_good: bool = False) -> list[str]:
    """Windows Görev Zamanlayıcı `schtasks /Create` komutu."""
    dk = max(5, round(int(every) / 60))
    arg = [python, "-m", "itucap.pipeline", "watch", "--every", str(max(300, int(every))), "--once"]
    if only_good:
        arg.append("--only-good")
    tr = subprocess.list2cmdline(arg)
    return [
        "schtasks", "/Create", "/F",
        "/TN", WIN_GOREV,
        "/SC", "MINUTE", "/MO", str(dk),
        "/TR", tr,
    ]


def schtasks_kaldir_komutu() -> list[str]:
    return ["schtasks", "/Delete", "/F", "/TN", WIN_GOREV]


def schtasks_durum_komutu() -> list[str]:
    return ["schtasks", "/Query", "/TN", WIN_GOREV, "/FO", "LIST"]


def _alan() -> str:
    return f"gui/{os.getuid()}"


def _sistem_adi(sistem: str | None) -> str:
    return (sistem or platform.system()).strip()


def _destekli_mi(sistem: str | None) -> str | None:
    ad = _sistem_adi(sistem)
    if ad in ("Darwin", "Linux", "Windows"):
        return ad
    print("⚠️  Arka plan nöbeti macOS (launchd), Linux (systemd --user) ve Windows "
          f"(Görev Zamanlayıcı) içindir; bu sistem {ad}. Hiçbir dosya yazılmadı.\n"
          "   Nöbeti yine de çalıştırabilirsin: `make watch` (terminal açık kalmalı).",
          file=sys.stderr)
    return None


def kur(every: int = 600, only_good: bool = False, *, ev: Path | None = None,
        sistem: str | None = None, calistir: Calistir = subprocess.run,
        python: str | None = None) -> int:
    from . import watch

    ad = _destekli_mi(sistem)
    if not ad:
        return 2
    every = max(watch.MIN_INTERVAL, int(every))
    py = python or sys.executable
    gunluk_yolu().parent.mkdir(parents=True, exist_ok=True)

    if ad == "Darwin":
        yol = plist_yolu(ev)
        yol.parent.mkdir(parents=True, exist_ok=True)
        calistir(["launchctl", "bootout", f"{_alan()}/{ETIKET}"],
                 capture_output=True, text=True)
        yol.write_bytes(plist_uret(py, every, only_good))
        r = calistir(["launchctl", "bootstrap", _alan(), str(yol)],
                     capture_output=True, text=True)
        if r.returncode != 0:
            print(f"❌ launchd nöbeti yükleyemedi: {(r.stderr or r.stdout).strip()}\n"
                  f"   Tanım dosyası: {yol}", file=sys.stderr)
            return 1
    elif ad == "Linux":
        srv, tmr = systemd_service_yolu(ev), systemd_timer_yolu(ev)
        srv.parent.mkdir(parents=True, exist_ok=True)
        srv.write_text(systemd_birim_uret(py, every, only_good), encoding="utf-8")
        tmr.write_text(systemd_zamanlayici_uret(every), encoding="utf-8")
        calistir(["systemctl", "--user", "daemon-reload"], capture_output=True, text=True)
        r = calistir(["systemctl", "--user", "enable", "--now", tmr.name],
                     capture_output=True, text=True)
        if r.returncode != 0:
            print(f"❌ systemd zamanlayıcısı başlatılamadı: {(r.stderr or r.stdout).strip()}\n"
                  f"   Birim dosyaları: {srv}, {tmr}", file=sys.stderr)
            return 1
    else:
        r = calistir(schtasks_kur_komutu(py, every, only_good),
                     capture_output=True, text=True)
        if r.returncode != 0:
            print(f"❌ Windows görevi kurulamadı: {(r.stderr or r.stdout).strip()}",
                  file=sys.stderr)
            return 1

    print(f"✅ Nöbet arka planda — {every // 60} dakikada bir"
          + (" · yalnız fırsatlar" if only_good else "") + ".\n"
          "   Oturum açılınca kendiliğinden başlar; terminal gerekmez.\n"
          f"   Günlük: {gunluk_yolu()}\n"
          "   Durum:  make watch-durum · Durdur: make watch-kaldir\n"
          "   ⚠️  OBS'ye düzenli istek atıyor — kayıt dönemi bitince kaldır.")
    return 0


def kaldir(*, ev: Path | None = None, sistem: str | None = None,
           calistir: Calistir = subprocess.run) -> int:
    ad = _destekli_mi(sistem)
    if not ad:
        return 2
    if ad == "Darwin":
        yol = plist_yolu(ev)
        calistir(["launchctl", "bootout", f"{_alan()}/{ETIKET}"],
                 capture_output=True, text=True)
        if yol.exists():
            yol.unlink()
            print(f"⏹  Nöbet durduruldu ve kaldırıldı ({yol}).")
        else:
            print("Kurulu bir arka plan nöbeti yok.")
        return 0
    if ad == "Linux":
        srv, tmr = systemd_service_yolu(ev), systemd_timer_yolu(ev)
        calistir(["systemctl", "--user", "disable", "--now", tmr.name],
                 capture_output=True, text=True)
        silindi = False
        for y in (tmr, srv):
            if y.exists():
                y.unlink()
                silindi = True
        calistir(["systemctl", "--user", "daemon-reload"], capture_output=True, text=True)
        print(f"⏹  Nöbet durduruldu ve kaldırıldı ({tmr})." if silindi
              else "Kurulu bir arka plan nöbeti yok.")
        return 0
    r = calistir(schtasks_kaldir_komutu(), capture_output=True, text=True)
    print(f"⏹  Windows nöbet görevi kaldırıldı ({WIN_GOREV})." if r.returncode == 0
          else "Kurulu bir arka plan nöbeti yok.")
    return 0


def durum(*, ev: Path | None = None, sistem: str | None = None,
          calistir: Calistir = subprocess.run, satir: int = 8) -> int:
    """Kurulu mu, yüklü mü, çalışıyor mu — ve son satırlar."""
    ad = _destekli_mi(sistem)
    if not ad:
        return 2
    if ad == "Darwin":
        yol = plist_yolu(ev)
        if not yol.exists():
            print("Kurulu bir arka plan nöbeti yok. Kurmak için: make watch-kur")
            return 1
        tanim = plistlib.loads(yol.read_bytes())
        arg = tanim.get("ProgramArguments", [])
        every = arg[arg.index("--every") + 1] if "--every" in arg else ""
        aralik = f"her {int(every) // 60} dk" if str(every).isdigit() else "aralık okunamadı"
        r = calistir(["launchctl", "print", f"{_alan()}/{ETIKET}"],
                     capture_output=True, text=True)
        if r.returncode != 0:
            print(f"⚠️  Tanım var ({yol}) ama launchd'ye YÜKLÜ DEĞİL. "
                  "Yeniden kur: make watch-kur")
            kod = 1
        else:
            cikti = r.stdout or ""
            pid = next((s.split("=", 1)[1].strip() for s in cikti.splitlines()
                        if s.strip().startswith("pid =")), "")
            if pid:
                print(f"✅ Nöbet çalışıyor (pid {pid}) — {aralik}"
                      + (" · yalnız fırsatlar" if "--only-good" in arg else "") + ".")
                kod = 0
            else:
                print("⚠️  Yüklü ama şu an ÇALIŞMIYOR — büyük olasılıkla hatayla "
                      f"düştü; launchd {YENIDEN_BASLAMA_ARASI // 60} dakika içinde "
                      "yeniden deneyecek. Nedeni aşağıdaki satırlarda.")
                kod = 1
    elif ad == "Linux":
        srv, tmr = systemd_service_yolu(ev), systemd_timer_yolu(ev)
        if not tmr.exists() or not srv.exists():
            print("Kurulu bir arka plan nöbeti yok. Kurmak için: make watch-kur")
            return 1
        r = calistir(["systemctl", "--user", "is-active", tmr.name],
                     capture_output=True, text=True)
        if r.returncode == 0 and "active" in (r.stdout or ""):
            print(f"✅ Nöbet etkin (systemd --user: {tmr.name}).")
            kod = 0
        else:
            print(f"⚠️  Birim var ({tmr}) ama etkin değil. Yeniden kur: make watch-kur")
            kod = 1
    else:
        r = calistir(schtasks_durum_komutu(), capture_output=True, text=True)
        if r.returncode == 0:
            print(f"✅ Windows nöbet görevi kurulu ({WIN_GOREV}).")
            kod = 0
        else:
            print("Kurulu bir arka plan nöbeti yok. Kurmak için: make watch-kur")
            return 1

    g = gunluk_yolu()
    if g.exists():
        son = g.read_text(encoding="utf-8", errors="replace").splitlines()[-satir:]
        print(f"\n— {g.name} (son {len(son)} satır) —")
        for s in son:
            print("  " + s)
    return kod
