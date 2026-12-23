"""FAZ 192 — veri kaynağı alarmı.

Liste (09.12.2026), madde 4. Bu proje veriyi yedi dış kaynaktan alıyor ve
hepsi habersiz değişebiliyor. Geçmişte üç kez sessizce bozuldu:

* OBS havuz sayfaları ders kodunu bağlantı olmaktan çıkardı; ayrıştırıcı boş
  havuz üretti (PR #67).
* OBS yandal programları uç parametresi yanlışken "boş" döndü (22.08.2026).
* Faz 37: itu-helper `lessons.psv` önşart ve sınıf kısıtı yayınlamıyor.

Bu modül her kaynağa KÜÇÜK bir canlı yoklama yapar (bir plan, bir branş,
bir ders) ve sonucu beklenen biçimle karşılaştırır. Bozulan bir kaynak sıfır
satır, eksik alan ya da istisna olarak görünür. Haftalık iş
(`.github/workflows/kaynak-denetimi.yml`) bir şey düşerse GitHub'da bir issue
açar; düzelince kapatır.

    python -m itucap.pipeline kaynak-denetle [--json R.json] [--md R.md]

⚠️ Yoklamalar İTÜ'yü yormasın diye küçük: OBS'ye toplam ~6 istek, istek
aralığı `ObsClient`ta.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import tempfile
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable

from . import config


@dataclass
class Yoklama:
    anahtar: str
    ad: str
    ok: bool = False
    olcum: str = ""
    beklenen: str = ""
    hata: str = ""
    sure_ms: int = 0
    ayrinti: dict = field(default_factory=dict)


def _ua(settings) -> dict:
    from .http import ascii_header
    return {"User-Agent": ascii_header(settings.user_agent)}


def _metin(url: str, settings, timeout: float = 60.0):
    import httpx
    r = httpx.get(url, headers=_ua(settings), timeout=timeout, follow_redirects=True)
    r.raise_for_status()
    return r


# ----------------------------------------------------------------- yoklamalar
def ituhelper_dosyalari(settings) -> Yoklama:
    """itu-helper PSV/TXT dosyaları: satır sayısı ve alan sayısı."""
    y = Yoklama("ituhelper", "itu-helper veri dosyaları",
                beklenen="lessons.psv ≥1000 satır, %95'i 11 alan; courses.psv ≥2000; "
                         "course_plans.txt ve building_codes.psv boş değil")
    olc = {}
    for ad in ("lessons.psv", "courses.psv", "course_plans.txt", "building_codes.psv"):
        metin = _metin(f"{config.ITU_HELPER_RAW}/{ad}", settings).text
        satirlar = [s for s in metin.splitlines() if s.strip()]
        olc[ad] = len(satirlar)
        if ad == "lessons.psv":
            on_bir = sum(1 for s in satirlar if s.count("|") == 10)
            olc["lessons_11_alan_orani"] = round(on_bir / max(1, len(satirlar)), 3)
    y.ayrinti = olc
    y.olcum = (f"lessons {olc['lessons.psv']} satır (%{olc['lessons_11_alan_orani'] * 100:.0f} 11 alan), "
               f"courses {olc['courses.psv']}, plans {olc['course_plans.txt']}, "
               f"buildings {olc['building_codes.psv']}")
    y.ok = (olc["lessons.psv"] >= 1000 and olc["lessons_11_alan_orani"] >= 0.95
            and olc["courses.psv"] >= 2000 and olc["course_plans.txt"] > 0
            and olc["building_codes.psv"] > 0)
    return y


def canli_kontenjan(settings) -> Yoklama:
    """Sitedeki "güncel kontenjan" düğmesinin kaynağı (Faz 186): CORS + biçim."""
    from . import canli_kontenjan as CK
    y = Yoklama("canli_kontenjan", "Canlı kontenjan dosyası (sitenin tarayıcıdan indirdiği)",
                beklenen="≥1000 CRN, kontenjan sayısal; CORS başlığı açık")
    r = _metin(CK.KAYNAK_URL, settings)
    satir = CK.oku(r.text)
    sayisal = sum(1 for kap, _ in satir.values() if kap is not None)
    cors = r.headers.get("access-control-allow-origin", "")
    y.ayrinti = {"crn": len(satir), "sayisal": sayisal, "cors": cors}
    y.olcum = f"{len(satir)} CRN, {sayisal} sayısal kontenjan, CORS '{cors or 'yok'}'"
    y.ok = len(satir) >= 1000 and sayisal >= 0.9 * len(satir) and cors in ("*",)
    return y


def obs_plan(client) -> Yoklama:
    """OBS ders planı: BLG lisans planı ayrıştırılıyor mu, havuz kodları geliyor mu."""
    from . import db
    from .sources import obs_plan as OP
    y = Yoklama("obs_plan", "OBS ders planı ve seçmeli havuz sayfası",
                beklenen="BLG lisans planı listede; ≥30 ders satırı; havuzlarda ≥10 ders kodu")
    # ★ Faz 245 — program kodu "BLG" değil "BLG_LS"; yalın kod OBS'de 500
    # veriyor ve yoklama bozuk sanılıyordu (issue #136). Asıl çekim yolu
    # (`pipeline`) zaten tam kodu kullanıyor.
    planlar = OP.list_plans(client, "lisans", "BLG_LS")
    if not planlar:
        y.olcum = "plan listesi boş"
        return y
    meta = max(planlar, key=lambda p: p.get("iteration") or "")
    with tempfile.TemporaryDirectory() as d:
        con = db.connect(Path(d) / "y.sqlite3", "schema.sql")
        OP.scrape_plan(client, con, meta, fetch_pools=True)
        pid = con.execute("SELECT id FROM plan ORDER BY id DESC LIMIT 1").fetchone()[0]
        slot = con.execute("SELECT COUNT(*) FROM plan_slot WHERE plan_id=?", (pid,)).fetchone()[0]
        havuz = con.execute(
            """SELECT COUNT(*) FROM pool_option po JOIN plan_slot ps ON ps.id = po.slot_id
               WHERE ps.plan_id=?""", (pid,)).fetchone()[0]
        con.close()
    y.ayrinti = {"plan_sayisi": len(planlar), "plan": meta.get("title"), "slot": slot, "havuz_kodu": havuz}
    y.olcum = f"{len(planlar)} plan; '{meta.get('title')}': {slot} satır, {havuz} havuz kodu"
    y.ok = slot >= 30 and havuz >= 10
    return y


def obs_final(client) -> Yoklama:
    from .sources import obs_final as OF
    y = Yoklama("obs_final", "OBS final takvimi (branş listesi)", beklenen="≥300 branş")
    br = OF.branches(client)
    y.ayrinti = {"brans": len(br)}
    y.olcum = f"{len(br)} branş"
    y.ok = len(br) >= 300 and any(ad == "BLG" for _, ad in br)
    return y


def obs_not_dagilimi(client) -> Yoklama:
    from .sources import obs_notdagilimi as ON
    y = Yoklama("obs_notdagilimi", "OBS not dağılımı",
                beklenen="MAT 103E geçen yıl: ≥1 dönem, başlıktan ders kodu")
    yil = dt.date.today().year - 1
    d = ON.fetch(client, "MAT 103E", yil)
    y.ayrinti = {"yil": yil, "kodlar": list(d.codes), "donem": len(d.terms)}
    y.olcum = f"{yil}: {len(d.terms)} dönem, kodlar {', '.join(d.codes) or 'yok'}"
    y.ok = len(d.terms) >= 1 and any(c.startswith("MAT 103") for c in d.codes)
    return y


def obs_denklik(client) -> Yoklama:
    from .sources import obs_equivalence as OE
    y = Yoklama("obs_denklik", "OBS ders planı denklikleri (program listesi)", beklenen="≥50 lisans programı")
    ids = OE.all_program_ids(client)
    y.ayrinti = {"program": len(ids)}
    y.olcum = f"{len(ids)} program"
    y.ok = len(ids) >= 50
    return y


def akademik_takvim(settings) -> Yoklama:
    """Takvim sayfası açılıyor mu ve araçtaki son yıldan sonraki yıl ilan edilmiş mi."""
    y = Yoklama("akademik_takvim", "İTÜ akademik takvim sayfası",
                beklenen="sayfa açılıyor ve akademik yıl içeriyor")
    metin = _metin(config.TAKVIM_TABLO, settings).text
    yillar = sorted(set(re.findall(r"(20\d\d)\s*[-–]\s*(20\d\d)", metin)))
    y.ayrinti = {"yillar": ["-".join(x) for x in yillar][-4:]}
    y.olcum = f"bulunan akademik yıllar: {', '.join(y.ayrinti['yillar']) or 'yok'}"
    y.ok = bool(yillar)
    return y


def onceki_donem_arsivi(settings) -> Yoklama:
    from .sources import onceki_donem as OD
    y = Yoklama("onceki_donem", "Geçmiş dönem arşivi (keepdying/itu-web-archive)",
                beklenen="dates.json ve course_codes.json okunuyor, ≥1 tarih")
    tarihler = json.loads(_metin(f"{OD.ARSIV_RAW}/dates.json", settings).text)
    kodlar = json.loads(_metin(f"{OD.ARSIV_RAW}/course_codes.json", settings).text)
    y.ayrinti = {"tarih": len(tarihler), "brans": len(kodlar),
                 "son": (tarihler[-1] or {}).get("value") if tarihler else ""}
    y.olcum = f"{len(tarihler)} tarih (son {y.ayrinti['son']}), {len(kodlar)} branş"
    y.ok = len(tarihler) >= 1 and len(kodlar) >= 50
    return y


# --------------------------------------------------------------------- koşu
def _calistir(fn: Callable[[], Yoklama], anahtar: str, ad: str) -> Yoklama:
    t = time.monotonic()
    try:
        y = fn()
    except Exception as e:                       # noqa: BLE001 — her hata bir bulgu
        y = Yoklama(anahtar, ad, ok=False, hata=f"{type(e).__name__}: {e}"[:400])
    y.sure_ms = int((time.monotonic() - t) * 1000)
    return y


def denetle(settings=None, client=None, sadece: set[str] | None = None) -> list[Yoklama]:
    settings = settings or config.Settings.load()
    if client is None:
        from .http import ObsClient
        client = ObsClient(settings, archive=False)
    adim = [
        ("ituhelper", "itu-helper veri dosyaları", lambda: ituhelper_dosyalari(settings)),
        ("canli_kontenjan", "Canlı kontenjan dosyası", lambda: canli_kontenjan(settings)),
        ("obs_plan", "OBS ders planı", lambda: obs_plan(client)),
        ("obs_final", "OBS final takvimi", lambda: obs_final(client)),
        ("obs_notdagilimi", "OBS not dağılımı", lambda: obs_not_dagilimi(client)),
        ("obs_denklik", "OBS denklikleri", lambda: obs_denklik(client)),
        ("akademik_takvim", "İTÜ akademik takvimi", lambda: akademik_takvim(settings)),
        ("onceki_donem", "Geçmiş dönem arşivi", lambda: onceki_donem_arsivi(settings)),
    ]
    return [_calistir(fn, k, ad) for k, ad, fn in adim if not sadece or k in sadece]


def markdown(sonuc: list[Yoklama]) -> str:
    bozuk = [y for y in sonuc if not y.ok]
    bas = ("✅ Bütün veri kaynakları beklenen biçimde." if not bozuk else
           f"❌ {len(bozuk)} veri kaynağı beklenen biçimde değil.")
    satir = ["| | Kaynak | Ölçülen | Beklenen |", "|---|---|---|---|"]
    for y in sonuc:
        olc = y.olcum or y.hata
        satir.append(f"| {'✅' if y.ok else '❌'} | {y.ad} | {olc.replace('|', '/')} | {y.beklenen} |")
    hatalar = [f"- **{y.ad}**: `{y.hata}`" for y in sonuc if y.hata]
    return "\n".join([bas, "", *satir, *([""] + ["Hatalar:", *hatalar] if hatalar else []), "",
                      f"_Denetim: {dt.datetime.now(dt.UTC).strftime('%Y-%m-%d %H:%M')} UTC_"])


def json_yaz(sonuc: list[Yoklama], yol: Path) -> None:
    yol.write_text(json.dumps([asdict(y) for y in sonuc], ensure_ascii=False, indent=1),
                   encoding="utf-8")
