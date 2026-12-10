"""★ Faz 211 — kayıt haftası kontenjan arşivini `data/kontenjan-arsivi`ye açar.

Arşiv (Faz 198) ayrı bir dalda (`kontenjan-arsivi`): ana dal ve sürümler
kirlenmesin diye. Site (`tools/site_kur.py`) ve yerel uygulama doluş geçmişini
`data/kontenjan-arsivi/DÖNEM/` altından okuyor. Dal yoksa (henüz bir kayıt
penceresi olmadı) hiçbir şey yapmadan 0 ile çıkar.

    python tools/kontenjan_gecmis_ac.py        # make kontenjan-gecmis
"""
from __future__ import annotations

import io
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
DAL = "kontenjan-arsivi"
HEDEF = KOK / "data" / "kontenjan-arsivi"


def _git(*args: str, capture: bool = False) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=KOK, check=False,
                          capture_output=True, text=not capture)


def ac(tar_bayt: bytes, hedef: Path = HEDEF) -> int:
    """`git archive` çıktısını hedefe açar (önce eskisini kaldırır). Dönen:
    dönem dizini sayısı. Yalnız düz dosya ve dizin; yol dışına çıkan girdi
    atlanır."""
    if hedef.exists():
        shutil.rmtree(hedef)
    hedef.mkdir(parents=True)
    kok = hedef.resolve()
    with tarfile.open(fileobj=io.BytesIO(tar_bayt)) as t:
        for uye in t.getmembers():
            yol = (hedef / uye.name).resolve()
            if not str(yol).startswith(str(kok)) or not (uye.isfile() or uye.isdir()):
                continue
            if uye.isdir():
                yol.mkdir(parents=True, exist_ok=True)
                continue
            yol.parent.mkdir(parents=True, exist_ok=True)
            f = t.extractfile(uye)
            if f is not None:
                yol.write_bytes(f.read())
    return sum(1 for p in hedef.iterdir() if p.is_dir() and p.name.isdigit())


def main() -> int:
    if _git("ls-remote", "--exit-code", "--heads", "origin", DAL).returncode != 0:
        print(f"⏸  {DAL} dalı yok (arşiv henüz başlamadı)")
        return 0
    r = _git("fetch", "-q", "--depth", "1", "origin", DAL)
    if r.returncode != 0:
        print(f"❌ {DAL} indirilemedi: {r.stderr.strip()}")
        return 1
    a = _git("archive", "FETCH_HEAD", capture=True)
    if a.returncode != 0:
        print("❌ git archive başarısız")
        return 1
    n = ac(a.stdout)
    print(f"✅ {HEDEF.relative_to(KOK)}: {n} dönem")
    return 0


if __name__ == "__main__":
    sys.exit(main())
