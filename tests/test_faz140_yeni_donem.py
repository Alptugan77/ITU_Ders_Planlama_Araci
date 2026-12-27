"""Faz 140 — yeni dönem: kaydedilen programın dönemi, geçen dönemin notları,
bulunulan dönemin ilerlemesi.

Kullanıcı (02.12.2026): *"can you continue to improve the app"* — denetim
listesinde N1 (yeni dönem sihirbazı) ve W3/W4. Bahar'da her dönen öğrenci
şunlarla karşılaşacaktı:

* sitede `term` ayarı olmadığı için Güz'de kaydedilen program dönemsiz
  saklanıyordu ve Bahar'da "kaydedilen program" olarak açılacaktı (CRN'ler
  her dönem yeniden dağıtılıyor);
* notu girilmeyen Güz dersi yeniden öneriliyor, "devam ediyor" işaretli
  ders hiç sayılmıyordu;
* bulunulan dönem bir kez beyan ediliyor, kendiliğinden ilerlemiyordu.
"""
import json
import pathlib
import sqlite3
import subprocess
import sys
import tempfile

import pytest

from itucap import student as S
from itucap import ui as UI

KOK = pathlib.Path(UI.__file__).resolve().parents[2]
K = UI.kaynak()


def _ucon():
    c = sqlite3.connect(":memory:")
    c.executescript((KOK / "src" / "itucap" / "schema_user.sql").read_text(encoding="utf-8"))
    c.execute("INSERT INTO student(id,label) VALUES (1,'ben')")
    return c


def _fn(ad):
    i = K.index(f"function {ad}(")
    return K[i:K.index("\n}\n", i)]


# ------------------------------------------------------------ dönem anahtarı
def test_ESLESME_donemli_satir_yalniz_kendi_donemine_ait():
    assert S.kayit_eslesir("202710", "2026-10-01T10:00:00", "202710")
    assert not S.kayit_eslesir("202710", "2026-10-01T10:00:00", "202720")


def test_ESLESME_donemsiz_satir_kaydedildigi_gunden():
    # Ekim → 2026-2027 Güz; Mart → 2026-2027 Bahar.
    assert S.kayit_eslesir("", "2026-10-01T10:00:00", "202710")
    assert not S.kayit_eslesir("", "2026-10-01T10:00:00", "202720")
    assert S.kayit_eslesir("", "2027-03-01T10:00:00", "202720")
    # Geçiş ayı (Ocak): dönem bilinmiyor → eski davranış, her döneme açık.
    assert S.kayit_eslesir("", "2027-01-10T10:00:00", "202720")
    # Dönem bilinmiyorsa (katalog boş) her şey eskisi gibi.
    assert S.kayit_eslesir("", "2026-10-01T10:00:00", "")


def _eski_kayit(ucon, gun, dersler):
    for i, (kod, crn) in enumerate(dersler):
        ucon.execute("INSERT INTO saved_pick(student_id,term,course_code,crn,position,saved_at)"
                     " VALUES (1,'',?,?,?,?)", (kod, crn, i, gun))


def test_ESKI_SITE_KAYDI_Bahar_da_acilmiyor_onceki_donem_olarak_bulunuyor():
    u = _ucon()
    _eski_kayit(u, "2026-10-01T10:00:00", [("GEO 315E", "13601"), ("BLG 223E", "22301")])
    assert [p["course"] for p in S.load_picks(u, 1, "202710")["picks"]] == ["GEO 315E", "BLG 223E"]
    assert S.load_picks(u, 1, "202720")["picks"] == []
    onceki = S.onceki_program(u, 1, "202720")
    assert onceki["term"] == "202710" and onceki["courses"] == ["GEO 315E", "BLG 223E"]
    # Kendi döneminden ya da daha sonrasından "önceki" çıkmaz.
    assert S.onceki_program(u, 1, "202710") is None


def test_YENI_KAYIT_ayni_donemin_eski_satirlarinin_yerine_geciyor():
    u = _ucon()
    _eski_kayit(u, "2026-10-01T10:00:00", [("GEO 315E", "13601")])
    S.save_picks(u, 1, "202710", [("BLG 223E", "22301")])
    assert [p["course"] for p in S.load_picks(u, 1, "202710")["picks"]] == ["BLG 223E"]
    assert u.execute("SELECT COUNT(*) FROM saved_pick WHERE term=''").fetchone()[0] == 0
    # Başka dönemin kaydı (Bahar) Güz'ü silmez.
    S.save_picks(u, 1, "202720", [("BLG 311E", "30001")])
    assert [p["course"] for p in S.load_picks(u, 1, "202710")["picks"]] == ["BLG 223E"]
    assert S.onceki_program(u, 1, "202720")["courses"] == ["BLG 223E"]


def test_TEMIZLE_eski_satirlari_da_siliyor():
    u = _ucon()
    _eski_kayit(u, "2026-10-01T10:00:00", [("GEO 315E", "13601")])
    assert S.clear_picks(u, 1, "202710") == 1
    assert S.load_picks(u, 1, "202710")["picks"] == []


def test_ALTERNATIF_eski_satir_donemine_gore():
    u = _ucon()
    u.execute("INSERT INTO saved_alt(student_id,term,name,course_code,crn,position,saved_at)"
              " VALUES (1,'','Plan B','GEO 315E','13601',0,'2026-10-01T10:00:00')")
    assert [a["name"] for a in S.load_alts(u, 1, "202710")] == ["Plan B"]
    assert S.load_alts(u, 1, "202720") == []
    S.save_alt(u, 1, "202710", "Plan B", [("BLG 223E", "22301")])
    alts = S.load_alts(u, 1, "202710")
    assert len(alts) == 1 and alts[0]["picks"] == [{"course": "BLG 223E", "crn": "22301"}]
    assert S.delete_alt(u, 1, "202710", "Plan B") == 1


def test_SUNUCU_kaydi_ayar_yerine_bu_donemle_anahtarliyor():
    src = (KOK / "src" / "itucap" / "server.py").read_text(encoding="utf-8")
    assert "self.settings().term" not in src.split("def kayit_donemi")[1].split("def watch_codes")[0]
    for cagri in ("S.load_picks(self.ucon, self.student_id, self.kayit_donemi())",
                  "S.save_picks(self.ucon, self.student_id, self.kayit_donemi(), pairs",
                  "S.clear_picks(self.ucon, self.student_id, self.kayit_donemi())"):
        assert cagri in src
    assert "S.load_picks(ucon, student_id, kayit_donemi(con, settings))" in K


# ------------------------------------------------------------ dönem sırası
def test_DONEM_SIRASI_guz_bahar_ve_yaz():
    s = UI._donem_sirasi
    assert s("202720") - s("202710") == 1
    assert s("202810") - s("202710") == 2
    assert s("202730") == s("202720")      # yaz okulu dönemi ilerletmiyor
    assert s("") is None and s("2027") is None and s("202740") is None


# ------------------------------------------------------------ arayüz
def test_ARAYUZ_kart_boot_ta_ve_sonraki_adimlar_gizleniyor():
    assert 'id="yeniDonem"' in K
    boot = _fn("boot")
    assert boot.index("renderSonraki();") < boot.index("renderYeniDonem();")
    assert "DATA.yeniDonem" in _fn("renderSonraki")
    f = _fn("renderYeniDonem")
    for uc in ('"/api/donem"', '"/api/yenidonem/kapat"', "donemNotDialog()"):
        assert uc in f
    # Not kaydı ekleme: transkriptin geri kalanına dokunmuyor (Faz 301 penceresi).
    assert 'api("/api/transcript", {replace: false' in K


def test_CSS_yalniz_jeton():
    import re
    kurallar = [ln for ln in K.splitlines() if ln.startswith(".yenidonem") or
                ln.startswith(".note.yenidonem") or ln.startswith("  padding:var(--sp-6)")]
    assert kurallar
    assert not any(re.search(r"\d+px", ln) for ln in kurallar), kurallar


# ------------------------------------------------------------ uçtan uca
_ARKA = r'''
import sys, os, json, tempfile
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="yd-")))
from itucap import db, student as ST, config, declared, server
ucon = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(ucon)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
ST.save_picks(ucon, sid, "202710", [(k, crn[k]) for k in ("GEO 315E", "GEO 321E", "BLG 222E")])
ST.add_entries(ucon, sid, [ST.make_entry("BLG 222E", "--"), ST.make_entry("GEO 315E", "BB")])
ucon.close()
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
st = server.State(label="ben")
print("GUZ:" + json.dumps(st.snapshot().get("yeniDonem")))
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
print("BAHAR:" + json.dumps(st.snapshot().get("yeniDonem")))
print("KAYITLI:" + json.dumps(st.saved()))
r = st.dispatch("/api/transcript", {"items": [{"course": "BLG 222E", "grade": "CB"}], "replace": False})
print("NOT:" + json.dumps(r.get("yeniDonem")))
r = st.dispatch("/api/donem", {"donem": 6})
print("DONEM:" + json.dumps([r.get("yeniDonem"), r.get("donem")]))
r = st.dispatch("/api/yenidonem/kapat", {})
print("KAPAT:" + json.dumps(r.get("yeniDonem")))
print("AYAR:" + json.dumps(p.read_text()))
'''


def _kos(betik_metni, tmp_path, monkeypatch):
    monkeypatch.setenv("ITUCAP_SRC", str(KOK / "src"))
    monkeypatch.setenv("ITUCAP_TOOLS", str(KOK / "tools"))
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(betik_metni); betik.close()
    return subprocess.run([sys.executable, betik.name], capture_output=True, text=True,
                          timeout=300, cwd=str(tmp_path))


def _satirlar(r):
    return dict(s.split(":", 1) for s in r.stdout.strip().splitlines()
                if ":" in s and s.split(":", 1)[0].isupper())


def test_UCTAN_UCA_sunucu(tmp_path, monkeypatch):
    r = _kos(_ARKA, tmp_path, monkeypatch)
    assert r.returncode == 0, r.stderr[-2000:]
    c = _satirlar(r)
    # Güz'de (kayıt aynı dönemde) kart yok.
    assert json.loads(c["GUZ"]) is None
    bahar = json.loads(c["BAHAR"])
    assert bahar["termLabel"] == "2026-2027 Bahar"
    assert bahar["onceki"] == {"term": "202710", "label": "2026-2027 Güz", "courses": 3}
    # GEO 315E notlu → yok; devam eden BLG 222E işaretli olarak var.
    assert [(e["course"], e["inProgress"]) for e in bahar["eksik"]] == \
        [("GEO 321E", False), ("BLG 222E", True)]
    assert bahar["donem"]["simdi"] == 5 and bahar["donem"]["oneri"] == 6
    # Bahar'da Güz programı "kaydedilen program" olarak açılmıyor.
    assert json.loads(c["KAYITLI"])["picks"] == []
    assert [e["course"] for e in json.loads(c["NOT"])["eksik"]] == ["GEO 321E"]
    yd, donem = json.loads(c["DONEM"])
    assert donem == 6 and yd["donem"] is None and yd["eksik"]
    assert json.loads(c["KAPAT"]) is None
    ayar = json.loads(c["AYAR"])
    assert 'donem_donemi = "202720"' in ayar and 'yeni_donem_kapali = "202720"' in ayar


_CANLI = r'''
import sys, os, json, tempfile, threading, datetime as dt
from pathlib import Path
sys.path.insert(0, os.environ["ITUCAP_SRC"]); sys.path.insert(0, os.environ["ITUCAP_TOOLS"])
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="yd-")))
from itucap import db, student as ST, config, declared, server
ucon = db.connect(config.USER_DB, "schema_user.sql"); sid = ST.ensure_student(ucon)
con = db.connect(config.REF_DB, "schema.sql")
crn = {r[0]: r[1] for r in con.execute("SELECT course_code, crn FROM lesson")}
ST.save_picks(ucon, sid, "202710", [(k, crn[k]) for k in ("GEO 321E", "BLG 223E")])
ucon.close()
p = kok / "config" / "settings.toml"
p.write_text(p.read_text().replace('term = "202710"', 'term = "202720"'))
declared.DEFAULT_PATH = kok / "config" / "denklikler.toml"
h = server.build(server.State(label="ben"), host="127.0.0.1", port=0)
threading.Thread(target=h.serve_forever, daemon=True).start()
adres = f"http://127.0.0.1:{h.server_address[1]}/"
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch()
    hatalar = []
    # Telefon ÖNCE: masaüstü turu kartı kapatıyor.
    for ad, vp, mob in (("tel", {"width": 390, "height": 844}, True),
                        ("masa", {"width": 1440, "height": 900}, False)):
        c = b.new_context(viewport=vp, is_mobile=mob, has_touch=mob); pg = c.new_page()
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        pg.clock.set_fixed_time(dt.datetime(2027, 1, 20, 9, tzinfo=dt.timezone.utc))
        pg.goto(adres, wait_until="networkidle", timeout=30000); pg.wait_for_timeout(800)
        pg.evaluate("gorunumAc('schedSection')"); pg.wait_for_timeout(200)      # Faz 302: Bugün'le açılıyor
        olc = pg.evaluate("""() => { const k = document.querySelector('#yeniDonem');
          const r = k.getBoundingClientRect(), w = document.documentElement.clientWidth;
          return {gorunur: !k.hidden && r.height > 0, tasma: r.right > w + 1,
                  satir: DATA.yeniDonem.eksik.length,
                  sonraki: !document.querySelector('#sonraki').hidden,
                  dugmeler: [...k.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().height))}; }""")
        print(ad.upper() + ":" + json.dumps(olc))
        if ad == "masa":
            pg.click("#ydNotlar")                          # Faz 301: notlar kendi penceresinde
            pg.select_option('select[data-dn="GEO 321E"]', "BB"); pg.click("#dnKaydet")
            pg.wait_for_selector("#dnGeri", timeout=20000); pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            print("NOT:" + json.dumps(pg.evaluate("() => DATA.yeniDonem && DATA.yeniDonem.eksik.map(e => e.course)")))
            pg.click("#ydKapat"); pg.wait_for_timeout(2500)
            print("KAPAT:" + json.dumps(pg.evaluate("() => [DATA.yeniDonem, document.querySelector('#yeniDonem').hidden]")))
        c.close()
    print("HATA:" + str(len(hatalar)) + " " + " | ".join(hatalar)[:300])
    b.close()
h.shutdown()
'''


def test_UCTAN_UCA_tarayici(tmp_path, monkeypatch):
    try:
        import playwright  # noqa: F401
    except ImportError:
        pytest.skip("playwright yok")
    r = _kos(_CANLI, tmp_path, monkeypatch)
    if r.returncode != 0:
        if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(r.stderr[-2000:])
    c = _satirlar(r)
    assert c["HATA"].startswith("0"), c["HATA"]
    for ad in ("MASA", "TEL"):
        o = json.loads(c[ad])
        assert o["gorunur"] and not o["tasma"] and o["satir"] == 2 and not o["sonraki"], o
    # Telefonda dokunma tabanı (Faz 129): her düğme en az 44px.
    assert min(json.loads(c["TEL"])["dugmeler"]) >= 44, c["TEL"]
    assert json.loads(c["NOT"]) == ["BLG 223E"]
    yd, gizli = json.loads(c["KAPAT"])
    assert yd is None and gizli
