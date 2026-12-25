"""Faz 213 — derslik için harita ve sıkışık geçişler için yol tarifi bağlantısı."""
from __future__ import annotations

import json
import shutil
import subprocess
from urllib.parse import parse_qs, urlparse

import pytest

from itucap import ceviri, config
from itucap import ui as UI

K = UI.kaynak()
YOL = json.dumps(config.DIS_BAGLANTILAR["haritaYol"]["url"])
ADLAR = {"INB": "İnşaat Binası", "HVZ": "Olimpik Havuz", "BEB": "Bilişim Enstitüsü Binası"}


def _js(ifade: str):
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    i = K.index("const BINA_HARITA_ADI = {")
    blok = K[i:K.index("const haritaLinkHTML = ", i)]
    betik = "const DATA = {};\n" + blok + f"\nconsole.log(JSON.stringify({ifade}));"
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def _sorgu(bina, kampus=""):
    return _js(f"haritaSorgusu({json.dumps(bina)}, {json.dumps(kampus)}, "
               f"{json.dumps(ADLAR, ensure_ascii=False)})")


def test_bilinen_bina_haritadaki_adiyla():
    assert _sorgu("EEB", "Ayazağa Yerleşkesi") == "İTÜ Elektrik-Elektronik Fakültesi Ayazağa"
    # Yerleşke adı zaten içindeyse tekrar yazılmıyor.
    assert _sorgu("MKB", "Gümüşsuyu Prof. Dr. Necmettin ERBAKAN Yerleşkesi") == \
        "İTÜ Makina Fakültesi Gümüşsuyu"
    assert _sorgu("bbb") == "İTÜ Bilgisayar ve Bilişim Fakültesi"


def test_bilinmeyen_bina_katalog_adiyla_yoksa_hic():
    assert _sorgu("HVZ", "Ayazağa Yerleşkesi") == "İTÜ Olimpik Havuz Ayazağa"
    assert _sorgu("XYZ", "Ayazağa Yerleşkesi") is None       # kod tek başına aranmıyor
    assert _sorgu("undeclared") is None
    assert _sorgu("Online/Çevrimiçi") is None
    assert _sorgu("") is None


def test_yol_tarifi_ayni_yerleske_yuruyus_farkli_toplu_tasima():
    adl = json.dumps(ADLAR, ensure_ascii=False)
    u = _js('yolTarifiUrl({bina: "EEB", kampus: "Ayazağa Yerleşkesi"}, '
            f'{{bina: "INB", kampus: "Ayazağa Yerleşkesi"}}, {adl}, {YOL})')
    q = parse_qs(urlparse(u).query)
    assert urlparse(u).netloc == "www.google.com"
    assert q["travelmode"] == ["walking"]
    assert q["origin"] == ["İTÜ Elektrik-Elektronik Fakültesi Ayazağa"]
    assert q["destination"] == ["İTÜ İnşaat Fakültesi Ayazağa"]
    u = _js('yolTarifiUrl({bina: "MED", kampus: "Ayazağa Yerleşkesi"}, '
            f'{{bina: "MMB", kampus: "Taşkışla Yerleşkesi"}}, {adl}, {YOL})')
    assert parse_qs(urlparse(u).query)["travelmode"] == ["transit"]
    # Biri bilinmiyorsa ya da aynı yerse bağlantı yok.
    assert _js(f'yolTarifiUrl({{bina: "XYZ"}}, {{bina: "MED"}}, {adl}, {YOL})') == ""
    assert _js(f'yolTarifiUrl({{bina: "MED"}}, {{bina: "MED"}}, {adl}, {YOL})') == ""
    # Adres config'te yoksa bağlantı da yok.
    assert _js(f'yolTarifiUrl({{bina: "EEB"}}, {{bina: "MED"}}, {adl}, "")') == ""


def test_baglantilar_yerlerinde():
    # Ders penceresi (seçili şube), sıradaki ders satırı, iki geçiş kutusu.
    assert "${s.online ? \"\" : haritaLinkHTML(m)}" in K
    assert "const harita = s.p.sec.online ? \"\" : haritaLinkHTML(s.m);" in K
    assert "${metin}${harita}</div>" in K
    assert K.count("yolTarifiHTML(g.neredenYer, g.nereyeYer)") == 1 and K.count("gecisHattiHTML(g, ") == 3   # Faz 277
    assert "neredenYer: {bina: binaKoduCikar(once.building), kampus: once.campus}" in K
    assert "neredenYer: {bina: once.building, kampus: once.campus}" in K
    # Yeni sekmede, sayfa bilgisi sızdırmadan.
    assert K.count('target="_blank" rel="noopener noreferrer"\n    title=') >= 2
    assert config.DIS_BAGLANTILAR["haritaAra"]["url"].startswith("https://www.google.com/maps/search/")


def test_dugme_icinde_baglanti_yok():
    """Gün listesi satırı ve ızgara bloğu düğme: içine <a> konmuyor."""
    i = K.index("function gecisNotu(")
    assert "haritaLinkHTML" not in K[i:K.index("function yerDurumu(", i)]


def test_ceviri_ve_yenilik():
    tam = ceviri.paket()["tam"]
    assert tam["Haritada aç"] == "Open map"
    assert tam["Yol tarifi"] == "Directions"
    assert "faz: 213" in K
    kal = [k for k, _ in ceviri.KALIPLAR]
    assert r"^(.+) haritada \(yeni sekmede\)$" in kal
