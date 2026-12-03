"""Faz 162 — İngilizce kapsamı tamamlandı (denetim N4'ün kalanı).

Ölçüt `tools/ceviri_olcumu.py`: vitrin öğrencisinde İngilizce açıkken her
görünüm (masaüstü + telefon), her başlıca pencere ve takvim dosyası
gezilir; Türkçe kalan (özel ad olmayan) metin sayısı SIFIR olmalı.
Başlangıç (03.12.2026): 817 tekil metin.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys

import pytest

from itucap import ceviri as C
from itucap import ui as UI

KOK = pathlib.Path(__file__).resolve().parents[1]
KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


def test_kaliplar_gecerli_ve_bastan_sona():
    for desen, _ in C.KALIPLAR:
        assert desen.startswith("^") and desen.endswith("$"), desen
        re.compile(desen)


def test_kaliplar_javascriptte_derleniyor():
    """Python'da derlenen her desen JS'te derlenmez (ör. `\\"` kaçışı `u`
    bayrağında geçersiz; tek hatalı desen bütün sayfayı durdurur)."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    js = ("const C = JSON.parse(require('fs').readFileSync(0, 'utf8'));"
          "for (const [k] of C.kaliplar) new RegExp(k, 'u');"
          "for (const [k] of C.parca) new RegExp(k, 'gu');"
          "console.log('ok');")
    r = subprocess.run([node, "-e", js], input=C.paket_json(), capture_output=True,
                       text=True, timeout=60)
    assert r.returncode == 0 and r.stdout.strip() == "ok", r.stderr[-1500:]


def test_ingilizce_cikti_gun_ay_kisaltmasi_tasimiyor():
    """Kalıp sonucuna gün/ay sözcükleri uygulanıyor: İngilizce metindeki
    "Per" "Thu" olurdu (ölçüldü: "Per the ITU…" → "Thu the ITU…")."""
    anahtar = set(C.GUNLER) | set(C.AYLAR) | set(C.SOZCUK)
    for _, yerine in C.KALIPLAR:
        duz = re.sub(r"\$\d+", "", yerine)
        for k in anahtar:
            assert not re.search(rf"(?<![^\W\d_]){re.escape(k)}(?![^\W\d_])", duz), (k, yerine)


def test_bilesik_ceviri_ve_dom_disi_ciktilar_kaynakta():
    assert "function cevirBilesik(" in KAYNAK and "function turkceKaliyor(" in KAYNAK
    assert "function dilde(" in KAYNAK
    # takvim dosyası ve program resmi seçili dilde
    assert ".map(dilde)" in KAYNAK
    assert "let m = dilde(String(metin));" in KAYNAK


def test_olcum_araci_site_motorunda_degil():
    # ölçüm aracı yalnız geliştirme içindir; sözlük sitede
    assert '"ceviri"' in (KOK / "tools" / "site_kur.py").read_text(encoding="utf-8")


_CANLI = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import ceviri_olcumu
print(json.dumps(ceviri_olcumu.olc(), ensure_ascii=False))
"""

_CANLI_ORNEK = r"""
import sys, json
sys.path[:0] = ["src", "tools"]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
ORNEK = ["1 dersin önşartı; tek şube; ÇAP dersi — arzı kısıtlı",
         "BLG 223E · Data Structures · Doç. Dr. H. Çelik · CRN 22301 · çevrimiçi",
         "Kademe 2 · 15 kredi",
         "· 2 şube",
         "bu dönem · uydurma bir türkçe cümle",
         "Danışman görüşmesi · 2026-2027 Güz"]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(600)
    tr = pg.evaluate("(o) => o.map(dilde)", ORNEK)
    pg.click("#dilBtn"); pg.wait_for_timeout(300)
    en = pg.evaluate("(o) => o.map(dilde)", ORNEK)
    print(json.dumps({"tr": tr, "en": en}, ensure_ascii=False))
    b.close()
h.shutdown()
"""


def _kos(betik):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    out = subprocess.run([sys.executable, "-c", betik], cwd=KOK, capture_output=True,
                         text=True, timeout=600)
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2000:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_canli_bilesik_ceviri():
    r = _kos(_CANLI_ORNEK)
    assert r["tr"][0] == "1 dersin önşartı; tek şube; ÇAP dersi — arzı kısıtlı", "Türkçe kip dokunulmaz"
    en = r["en"]
    assert en[0] == "prerequisite for 1 course; single section; double major course — limited offering"
    assert en[1] == "BLG 223E · Data Structures · Doç. Dr. H. Çelik · CRN 22301 · online"
    assert en[2] == "Tier 2 · 15 credits"
    assert en[3] == "· 2 sections"
    # bir parçası çevrilemeyen metin yarım çevrilmiyor
    assert en[4] == "bu dönem · uydurma bir türkçe cümle"
    assert en[5] == "Advisor meeting · 2026-2027 Fall"


def test_UCTAN_UCA_ingilizce_ekranda_turkce_kalmiyor():
    r = _kos(_CANLI)
    assert r.pop("_hata") == []
    kalan = {k: v for k, v in r.items() if v}
    assert not kalan, json.dumps(kalan, ensure_ascii=False, indent=1)[:3000]
