"""Faz 198 — kayıt penceresinde kontenjan arşivi."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from itucap import kontenjan_arsivi as KA

KOK = Path(__file__).resolve().parents[1]


def _psv(satirlar):
    return "\n".join(f"{crn}|BLG 101E|Yüz yüze|Hoca|EEB|Pazartesi|08:30/11:29|D1|{k}|{y}|X_LS"
                     for crn, k, y in satirlar)


def _an(s):
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def test_pencere_tr_saatiyle():
    assert KA.pencere(_an("2027-01-26T00:05+03:00")) == "202720"
    assert KA.pencere(_an("2027-01-25T23:55+03:00")) is None
    assert KA.pencere(_an("2027-02-12T23:30+03:00")) == "202720"
    assert KA.pencere(_an("2027-02-13T00:01+03:00")) is None


def test_pencere_arayuz_takvimiyle_ayni():
    from itucap import ui as UI
    js = UI.uygulama_js()                     # Faz 200 — JS parçalarda
    blok = js[js.index("const KAYIT_TAKVIMI = ["):]
    blok = blok[:blok.index("];")]
    satir = re.findall(r'\["(\d{4}-\d\d-\d\d)", "(\d{4}-\d\d-\d\d)", "([^"]+)"\]', blok)
    ilk_kayit = min(a for a, b, ad in satir if "kaydı" in ad)
    ekle_birak = max(b for a, b, ad in satir if "ekle-bırak" in ad)
    assert ("202720", ilk_kayit, ekle_birak) in KA.PENCERELER


def test_pencere_disinda_yazmaz(tmp_path):
    r = KA.arsivle(tmp_path, _psv([(1, 10, 5)]), an=_an("2026-12-09T12:00+03:00"))
    assert r["durum"] == "pencere_disi" and not any(tmp_path.iterdir())


def test_ilk_tam_sonra_fark(tmp_path):
    a1 = _an("2027-01-26T10:00+03:00")
    r = KA.arsivle(tmp_path, _psv([(1, 10, 5), (2, 20, 20), (3, 5, 0)]), an=a1)
    assert r == {"durum": "yazildi", "donem": "202720", "satir": 3, "dosya": "2027-01-26.csv"}
    # Aynı gün: yalnız değişen (1 doldu) ve kaybolan (3) şube.
    r = KA.arsivle(tmp_path, _psv([(1, 10, 10), (2, 20, 20)]), an=_an("2027-01-26T10:30+03:00"))
    assert r["satir"] == 2
    r = KA.arsivle(tmp_path, _psv([(1, 10, 10), (2, 20, 20)]), an=_an("2027-01-26T11:00+03:00"))
    assert r["durum"] == "degisiklik_yok"
    gun = (tmp_path / "202720" / "2027-01-26.csv").read_text(encoding="utf-8").splitlines()
    assert gun[0] == "zaman,crn,kontenjan,yazilan" and len(gun) == 6
    assert "2027-01-26T10:30+03:00,3,0,0" in gun
    # Ertesi gün yeniden tam görüntü.
    r = KA.arsivle(tmp_path, _psv([(1, 10, 9), (2, 20, 20)]), an=_an("2027-01-27T10:00+03:00"))
    assert r["satir"] == 2 and r["dosya"] == "2027-01-27.csv"


def test_ozet(tmp_path):
    KA.arsivle(tmp_path, _psv([(1, 10, 5), (2, 20, 20)]), an=_an("2027-01-26T10:00+03:00"))
    KA.arsivle(tmp_path, _psv([(1, 10, 10), (2, 20, 20)]), an=_an("2027-01-26T10:30+03:00"))
    KA.arsivle(tmp_path, _psv([(1, 12, 10), (2, 20, 20)]), an=_an("2027-01-27T09:00+03:00"))
    o = KA.ozetle(tmp_path / "202720")
    assert o["subeler"]["1"] == ["2027-01-26T10:30+03:00", False, 0, 12, 10]
    assert o["subeler"]["2"][1] is True                 # arşiv başlarken doluydu
    assert (o["dolan"], o["bastaDolu"], o["toplam"]) == (1, 1, 2)
    assert json.loads((tmp_path / "202720" / "ozet.json").read_text(encoding="utf-8"))["toplam"] == 2


def test_akis_ve_komut():
    yml = (KOK / ".github" / "workflows" / "kontenjan-arsivi.yml").read_text(encoding="utf-8")
    assert '*/30 * 25-31 1 *' in yml and '*/30 * 1-12 2 *' in yml
    assert "kontenjan-arsivi" in yml and "--donem 999920" in yml
    assert "contents: write" in yml
    src = (KOK / "src" / "itucap" / "pipeline.py").read_text(encoding="utf-8")
    assert '"kontenjan-arsivle"' in src and "def cmd_kontenjan_arsivle(" in src
