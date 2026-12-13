"""Faz 232 — denetim düzeltmeleri, CI, takvim, materyal kotası, webhook ve güvenlik testleri."""
from __future__ import annotations

import base64
import json
import pathlib
import re
import threading

import pytest

KOK = pathlib.Path(__file__).resolve().parents[1]


def test_workflow_concurrency_ve_pages_trigger():
    wf = KOK / ".github" / "workflows"
    for ad in ("ders-icerik.yml", "havuz-dersleri.yml", "donem-izle.yml", "yeni-veri.yml"):
        metin = (wf / ad).read_text(encoding="utf-8")
        assert "group: katalog-yaz" in metin, f"{ad} ortak concurrency grubuna sahip değil"

    pages = (wf / "pages.yml").read_text(encoding="utf-8")
    assert "config/akademik-takvim.toml" in pages
    assert "src/**" in pages
    assert "web/**" in pages


def test_requirements_lock_sabit_surumler():
    metin = (KOK / "requirements-lock.txt").read_text(encoding="utf-8")
    assert "execnet==" in metin
    assert "pytest-xdist==" in metin
    assert "pytest==" in metin
    assert "ruff==" in metin


def test_akademik_takvim_toml_ve_ui_yerine_koyma():
    from itucap import takvim_kapsami as TK
    from itucap import ui as UI

    ak, kayit = TK.yukle()
    assert len(ak) >= 1
    assert isinstance(kayit, list) and len(kayit) >= 1
    assert TK.takvim_donemleri() == set(ak.keys())

    kaynak = UI.kaynak()
    assert "__AKADEMIK_TAKVIM__" in kaynak
    assert "__KAYIT_TAKVIMI__" in kaynak

    sayfa = UI.render({"term": next(iter(ak))})
    assert "__AKADEMIK_TAKVIM__" not in sayfa
    assert "__KAYIT_TAKVIMI__" not in sayfa
    assert next(iter(ak)) in sayfa


def test_sw_precache_haric_ve_statik_csp():
    import sys

    sys.path[:0] = [str(KOK / "tools")]
    import site_kur

    sw = (KOK / "web" / "sw.js").read_text(encoding="utf-8")
    assert "gecmis-hoca/" in sw
    assert "kontenjan-gecmis.json" in sw
    assert "default-src" in site_kur.STATIC_CSP
    assert "'unsafe-eval'" in site_kur.STATIC_CSP or "wasm-unsafe-eval" in site_kur.STATIC_CSP


def test_materyal_kotasi_ve_yetim_temizligi(tmp_path):
    from itucap import db, student as S

    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    sid = S.ensure_student(ucon, "deneme")
    b64 = base64.b64encode(b"merhaba-calisma-notu").decode("ascii")

    S.save_material(
        ucon, sid,
        mat_id="mat-aktif-1", term="202610", course_code="MAT 103", week_no=1,
        file_name="not.txt", mime_type="text/plain", data_b64=b64,
    )
    S.save_material(
        ucon, sid,
        mat_id="mat-yetim-1", term="202610", course_code="MAT 103", week_no=2,
        file_name="eski.txt", mime_type="text/plain", data_b64=b64,
    )
    S.save_kv(ucon, sid, {
        "haftalikCalisma": json.dumps({
            "202610": {"MAT 103": {"weeks": {"1": {"dosyalar": [{"id": "mat-aktif-1"}]}}}},
        }),
    })

    oz = S.material_storage_stats(ucon, sid)
    assert oz["count"] == 2
    assert oz["orphanCount"] == 1
    assert oz["orphanIds"] == ["mat-yetim-1"]

    temiz = S.prune_orphan_materials(ucon, sid)
    assert temiz["deletedCount"] == 1
    assert temiz["deletedIds"] == ["mat-yetim-1"]
    assert [m["id"] for m in S.list_materials(ucon, sid)] == ["mat-aktif-1"]

    with pytest.raises(ValueError, match="sınırı aşıyor"):
        S.save_material(
            ucon, sid,
            mat_id="mat-dev-1", term="202610", course_code="MAT 103", week_no=3,
            file_name="dev.bin", mime_type="application/octet-stream",
            data_b64=base64.b64encode(b"x" * (S.MATERYAL_MAX_BAYT + 1)).decode("ascii"),
        )


def test_state_refresh_gecici_kopya_ve_mesgul_korumasi(tmp_path, monkeypatch):
    from itucap import db, pipeline, server, student as S

    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    ucon = db.connect(tmp_path / "user.sqlite3", "schema_user.sql")
    sid = S.ensure_student(ucon, "deneme")

    st = object.__new__(server.State)
    st.con = con
    st.ucon = ucon
    st.student_id = sid
    st.busy = True
    st._busy_lock = threading.Lock()
    st.lock = threading.Lock()
    st._esler_onbellek = None

    with pytest.raises(ValueError, match="devam etmektedir"):
        st.refresh(skip_obs=True)

    st.busy = False
    gozlem = {}

    def sahte_itu(c, settings, offline=False):
        gozlem["kilit_acik"] = not st.lock.locked()
        gozlem["baska_baglanti"] = c is not st.con

    monkeypatch.setattr(server, "can_refresh", lambda: True)
    monkeypatch.setattr(pipeline, "step_ituhelper", sahte_itu)
    monkeypatch.setattr(pipeline, "step_dedupe_plans", lambda c: 0)
    monkeypatch.setattr(pipeline, "step_prereq", lambda c: 0)
    monkeypatch.setattr(server.CH, "take", lambda c: None)
    monkeypatch.setattr(server.CH, "compare", lambda c, watch=(): server.CH.Diff())
    monkeypatch.setattr(server, "_apply_declared", lambda u: 0)
    monkeypatch.setattr(st, "watch_codes", lambda: [])

    out = st.refresh(skip_obs=True)
    assert out["obsError"] == ""
    assert "changes" in out
    assert gozlem["kilit_acik"] is True
    assert gozlem["baska_baglanti"] is True
    assert st.busy is False


def test_watch_webhook_guvenlik_ve_capraz_platform():
    from itucap import watch

    assert watch._gecerli_webhook_url("https://ntfy.sh/itucap-test") == "https://ntfy.sh/itucap-test"
    assert watch._gecerli_webhook_url("http://127.0.0.1:9000/hook") != ""
    assert watch._gecerli_webhook_url("http://evil.example.com/hook") == ""
    assert watch._gecerli_webhook_url("ftp://example.com/x") == ""
    assert watch._gecerli_webhook_url("javascript:alert(1)") == ""

    gonderilen = []

    class FakeResp:
        status_code = 204

    class FakeClient:
        def post(self, url, **kw):
            gonderilen.append((url, kw))
            return FakeResp()

    assert watch.webhook_gonder(
        "https://discord.com/api/webhooks/123/abc", "Yer açıldı", "BLG 223E", client=FakeClient()
    )
    assert "content" in gonderilen[-1][1]["json"]
    assert not watch.webhook_gonder("http://insecure.example.com/hook", "X", "Y", client=FakeClient())

    komutlar = []

    def sahte_calistir(cmd, **kw):
        komutlar.append(cmd)
        return type("P", (), {"returncode": 0})()

    for os_ad, beklenen in (("Darwin", "osascript"), ("Linux", "notify-send"), ("Windows", "powershell")):
        assert watch.notify("İTÜ DEPAR", "yer açıldı: MAT 103", sistem=os_ad, calistir=sahte_calistir)
        assert komutlar[-1][0] == beklenen


def test_nobet_servisi_linux_ve_windows():
    from itucap import nobet_servisi as NS

    unit = NS.systemd_birim_uret("/usr/bin/python3", 600, only_good=True)
    assert "--only-good" in unit and "--once" in unit
    timer = NS.systemd_zamanlayici_uret(120)
    assert "OnUnitActiveSec=300s" in timer

    win_cmd = NS.schtasks_kur_komutu("C:\\Python\\python.exe", 600, only_good=False)
    assert win_cmd[:4] == ["schtasks", "/Create", "/F", "/TN"]
    assert NS.WIN_GOREV in win_cmd
    assert NS.kur(sistem="Plan9") == 2


def test_yedek_yerel_anahtarlar_uc_tarafli_eslesme():
    from itucap import student as S

    js_ui = (KOK / "src" / "itucap" / "arayuz" / "js" / "02-kurulum-ve-ayarlar.js").read_text(encoding="utf-8")
    js_web = (KOK / "web" / "app.js").read_text(encoding="utf-8")

    m_ui = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[(.*?)\];", js_ui, re.S)
    m_web = re.search(r"const YEDEK_YEREL_ANAHTARLAR\s*=\s*\[(.*?)\];", js_web, re.S)
    assert m_ui and m_web
    ui_list = tuple(re.findall(r'"([^"]+)"', m_ui.group(1)))
    web_list = tuple(re.findall(r'"([^"]+)"', m_web.group(1)))
    assert ui_list == S.YEREL_ANAHTARLAR
    assert web_list == S.YEREL_ANAHTARLAR
    assert "calismaKartlar" in S.YEREL_ANAHTARLAR
    assert "calismaSure" in S.YEREL_ANAHTARLAR
    assert "itucap_materyal" in js_web and "matHepsiniOku" in js_web and "surum: 2" in js_web


def test_tsc_tabani_sifir_uyari():
    taban = json.loads((KOK / "tools" / "js" / "tsc-taban.json").read_text(encoding="utf-8"))
    assert taban == {}
