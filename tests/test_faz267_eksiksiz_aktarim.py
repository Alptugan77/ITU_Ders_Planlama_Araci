"""Faz 267 — yedek ve şifreli aktarım öğrencinin girdiği HER ŞEYİ taşıyor.

Aktarım paketi elde olan birkaç alandan toplanıyordu: kilitler, tercihler,
meşgul saatler, alternatifler, denklikler öbür cihaza hiç gitmiyor, bunu da
kimse söylemiyordu. 40 dersi olan öğrenciye QR kod da çıkmıyordu."""
from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import aktarim as AK
from itucap import ceviri, config
from itucap import student as ST
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()
APP = (KOK / "web/app.js").read_text(encoding="utf-8")
_spec = importlib.util.spec_from_file_location("faz266", KOK / "tests/test_faz266_iki_sekme.py")
F266 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F266)
sunucu, ortam = F266.sunucu, F266.ortam

# ---------------------------------------------------------------- tarayıcı kaydı
# Yedeğe bilerek girmeyen kayıtlar. Yeni bir kayıt ya yedeğe ya buraya yazılır.
GIRMEYEN = {
    "heroKapali", "sonrakiKapali", "derslerimKapali", "yenilikGoruldu", "yedekErtele", "aracSon",     # bir kez gösterilenler
    "sonYedek", "sonYedekDers",                                                    # bu cihazın yedeği
    "kontenjanAnlik", "hizliCebim", "sonFinal",                                    # veriden yeniden üretilenler
}


def _liste(kaynak: str) -> list[str]:
    return re.findall(r'"(\w+)"', re.search(r"const YEDEK_YEREL_ANAHTARLAR = \[(.*?)\];", kaynak, re.S).group(1))


def test_YAZILAN_her_kayit_yedekte_ya_da_bilerek_disarida():
    liste = _liste(K)
    assert liste == _liste(APP) == list(ST.YEREL_ANAHTARLAR)
    yazilan = set(re.findall(r'localStorage_set\("(\w+)"', K))
    yazilan |= {re.search(rf'const {ad} = "(\w+)"', K).group(1)
                for ad in re.findall(r"localStorage_set\(([A-Z_]+),", K)}
    assert {"intibak", "yatayTahmin", "yazPlan", "ringDurak", "bosDerslik"} <= yazilan
    assert yazilan - set(liste) == GIRMEYEN


# --------------------------------------------------------------------- QR tablosu
def _qr_tablosu(ad: str) -> list:
    metin = re.search(rf"const {ad} = (\[.*?\n\]);", K, re.S).group(1)
    return json.loads(re.sub(r",\s*\]", "]", re.sub(r"/\*.*?\*/", "", metin, flags=re.S)))


def test_QR_tablosu_40_surum_DOGRU():
    """Toplam kod sözcüğü ve hizalama kareleri standarttaki formülden sağlanıyor."""
    ec, hiza = _qr_tablosu("_QR_EC_L"), _qr_tablosu("_QR_HIZALA")
    assert len(ec) == len(hiza) == 41
    for v in range(1, 41):
        top, duz, b1, d1, b2, d2 = ec[v]
        modul = (16 * v + 128) * v + 64
        if v >= 2:
            n = v // 7 + 2
            modul -= (25 * n - 10) * n - 55 + (36 if v >= 7 else 0)
            adim = 26 if v == 32 else (v * 4 + n * 2 + 1) // (n * 2 - 2) * 2
            assert hiza[v] == [6] + sorted(v * 4 + 10 - i * adim for i in range(n - 1)), v
        assert top == b1 * d1 + b2 * d2 and top + duz * (b1 + b2) == modul // 8, v


@pytest.mark.skipif(not shutil.which("node"), reason="node yok")
def test_QR_kod_kalabalik_transkriptte_de_cikiyor():
    a, b = K.index("const _QR_EC_L = ["), K.index("function b64UrlKodla(")
    out = subprocess.run(["node", "-e", K[a:b] + """
      const g = (n, w) => { const s = qrSvgUret("x".repeat(n), w); return s && +/ width="(\\d+)"/.exec(s)[1]; };
      console.log(JSON.stringify([g(1450, 460), g(1450, 300), g(2953, 460), g(2954, 460)]))"""],
        capture_output=True, text=True, check=True).stdout
    # Kare tam sayı piksel: 133 karelik kod 460 px'e 3'er pikselle giriyor.
    assert json.loads(out) == [399, 266, 370, ""]


# --------------------------------------------------------------------------- motor
_MOTOR = r'''
import sys, json, shutil, tempfile
from pathlib import Path
sys.path[:0] = ["src", "tools"]
import vitrin
kok = vitrin.kur(Path(tempfile.mkdtemp(prefix="aktar-")))
from itucap import aktarim as AK, config, declared, server
def ac(k):
    config.ROOT, config.DATA_DIR = k, k / "data"
    config.REF_DB, config.USER_DB = k / "data" / config.REF_DB.name, k / "data" / config.USER_DB.name
    declared.DEFAULT_PATH = k / "config" / "denklikler.toml"
    return server.State(label="ben")
def bak(st):
    d = st.snapshot(); d.pop("token")
    d.pop("generatedAt")          # sayfanın üretildiği dakika; iki ölçüm arasında dakika dönebiliyor
    return json.loads(json.dumps(d, default=str))
st = ac(kok); D = lambda y, **k: st.dispatch(y, k)
crn = {r[0]: r[1] for r in st.con.execute("SELECT course_code, crn FROM lesson")}
P = lambda *d: [{"course": c, "crn": crn[c]} for c in d]
D("/api/picks", picks=P("GEO 315E", "GEO 331E", "BLG 223E"))
D("/api/alternatif", name="Plan B", picks=P("GEO 341E", "BLG 252E"))
D("/api/watch", course="GEO 351E"); D("/api/kilit", course="GEO 315E", crn=crn["GEO 315E"])
D("/api/mesgul", day=3, start=600, end=720, label="Kulüp")
D("/api/tercih", enErken=570, bosGunler=[5], kampus=True, istenenHocalar=["Ada Örnek"])
D("/api/equivalence", target="GEO 101E", sources=["GEO 102E"])
D("/api/yolsabit", sabit=["GEO 302E@202720"]); D("/api/bosdonem", kodlar=["202810"]); D("/api/yolyuk", kredi=18.5)
D("/api/degisim", dersler=[{"donem": "202810", "akts": 6, "hedef": "FIZ 101E", "ad": 'Physics "I"'}])
D("/api/transcript", items=[{"course": "MAT 210E"}])                       # notu bilinmiyor
ayar = kok / "config" / "settings.toml"
ayar.write_text(ayar.read_text() + '\n[watch]\nwebhook = "https://gizli.example/abc"\n')
once = bak(st); r = {}
yol = lambda st: AK.topla(st.ucon, st.student_id)
paket = json.loads(json.dumps(st.dispatch("/api/aktarim", {})["paket"]))
r["paket"] = paket
yeni = Path(tempfile.mkdtemp(prefix="bos-")); [(yeni / a).mkdir() for a in ("config", "data")]
shutil.copy(config.REF_DB, yeni / "data")
st = ac(yeni); r["bos"] = [st.setup()["anadalProgram"], len(st.setup()["transcript"])]
st.dispatch("/api/aktarim/uygula", {"paket": paket}); sonra = bak(st)
r["fark"] = [k for k in once if once[k] != sonra.get(k)]
r["bilinmeyen"] = [t["course"] for t in st.setup()["transcript"] if not t["known"]]
st = ac(yeni); r["yeniden"] = [k for k in once if once[k] != bak(st).get(k)]        # dosyadan açınca da aynı
# Dolu cihaz: karışmıyor, yerine geçiyor.
sade = {"surum": 2, "ayar": {"anadal_program": "BLG", "gelecek_ayar": 1}, "ders": [["MAT 103E", "AA", "", "P", "manual"]],
        "secim": [], "alt": [], "denk": ""}
st.dispatch("/api/aktarim/uygula", {"paket": sade}); p2 = yol(st)
r["yerine"] = {k: p2[k] for k in p2}; r["eskiDenk"] = declared.DEFAULT_PATH.with_suffix(".toml.onceki").exists()
def red(**k):
    try: st.dispatch("/api/aktarim/uygula", {"paket": {**sade, **k}}); return "KABUL"
    except ValueError as e: return str(e)
r["red"] = [red(surum=3), red(ayar=[]), red(ayar={"donem": "beş"}), red(ayar={"kilitli": "x"}), red(ayar={"anadal_program": "YOKKK"}),
            red(ayar={"anadal_program": "A\nmax_load = 99"}), red(ders=[["MAT 103E", "AA", ""]]), red(ders=[["MAT 103E", "AA", "", "X", ""]]),
            red(ders=[["MAT 103E", "AA", "", "P", ""]] * 501), red(secim=[["202710", "", [["", "1", ""]]]]), red(denk="[[denklik"),
            red(secim="x"), red(denk=None)]
r["dokunulmadi"] = yol(st) == p2
print(json.dumps(r))
'''


@pytest.fixture(scope="module")
def m():
    out = subprocess.run([sys.executable, "-c", _MOTOR], capture_output=True, text=True, timeout=120, cwd=KOK)
    assert out.returncode == 0, out.stderr[-2500:]
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_BOS_cihazda_her_sey_AYNI(m):
    assert m["bos"] == ["", 0]
    assert m["fark"] == m["yeniden"] == []
    assert "MAT 210E" in m["bilinmeyen"], "notu bilinmeyen ders öbür cihazda kesin DD oldu"


def test_PAKETTE_ne_var(m):
    p = m["paket"]
    assert {"kilitli", "mesgul", "watch_courses", "tercih_en_erken", "yol_sabit", "bos_donemler", "yol_yuk",
            "degisim_dersleri", "cap_program", "cap_baslangic_yariyili"} <= set(p["ayar"])
    assert [len(s[-1]) for s in p["secim"]] == [3] and [(a[1], len(a[-1])) for a in p["alt"]] == [("Plan B", 2)]
    assert "GEO 101E" in p["denk"]
    # Kullanıcının bildirim adresi düzenlenebilir ayar değil: cihazdan çıkmıyor.
    assert "gizli.example" not in json.dumps(p)


def test_DOLU_cihazda_KARISMIYOR(m):
    y = m["yerine"]
    assert [d[0] for d in y["ders"]] == ["MAT 103E"] and y["secim"] == y["alt"] == [] and y["denk"] == ""
    assert y["ayar"]["anadal_program"] == "BLG"
    assert not {"kilitli", "mesgul", "cap_program", "watch_courses", "yol_sabit"} & set(y["ayar"])
    assert m["eskiDenk"], "silinen denklik dosyasının kopyası yok"


def test_BOZUK_paket_hicbir_sey_yazmiyor(m):
    assert "KABUL" not in m["red"]
    assert "katalogda yok" in m["red"][4]
    assert m["dokunulmadi"]


def test_YENI_ayar_kendiliginden_tasiniyor():
    """Paket sayılan alanlardan değil, düzenlenebilir bütün ayarlardan kuruluyor."""
    bos = config.Settings()
    for k in config._EDITABLE:
        ornek = getattr(bos, k)
        v = {bool: True, str: "x", list: [1] if k == "tercih_bos_gunler" else ["x"], float: 1.5}.get(type(ornek), 7)
        assert AK._ayar_degeri(k, json.loads(json.dumps(v))) == v, k


# ------------------------------------------------------------------------- arayüz
SORULAR = {
    "verilerimi sil": 1, "verilerimi nasıl silerim": 1, "bilgilerimi temizle": 1, "her şeyi sıfırla": 1, "siteyi sıfırla": 1,
    "kayıtlarımı silebilir miyim": 1, "delete my data": 1, "clear all data": 1, "reset the app": 1,
    "verilerim silindi": 0, "ders sil": 0, "programı temizle": 0, "bilgisayar ağları": 0, "bilgi sistemleri": 0, "veri yapıları": 0,
    "reset my timetable": 0, "remove course": 0,
}

_CANLI = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
r = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []; c = b.new_context(viewport={"width": 1280, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: hata.append(str(e)))
    HAZIR = "() => typeof SETUP !== 'undefined' && !!SETUP && _acildi"
    def git(a=adres): pg.goto("about:blank"); pg.goto(a, wait_until="networkidle"); pg.wait_for_function(HAZIR)
    BAK = """() => ({kilit: DATA.locked, mesgul: DATA.busy, tercih: SETUP.prefs, izle: SETUP.watchCourses, ders: SETUP.transcript.map(t => t.course).sort(),
      kayit: DATA.savedPicks.picks, alt: DATA.alternatives.map(a => a.name), yerel: yerelVeriTopla()})"""
    API = "async l => { for(const [y, g] of l){ const d = await api(y, g); if(d.setup) applyState(d, {koru: true}); } }"
    def uret():
        pg.evaluate("sifreliAktarimDialog()"); pg.fill("#syncSifreUret", "parola123"); pg.click("#syncUretBtn"); pg.wait_for_selector(".qrsvg")
        return pg.input_value("#syncBaglantiMetin")
    def al(baglanti):
        git(baglanti); pg.wait_for_selector("#syncSifreCoz"); r["gelenGizli"] = pg.is_hidden("#syncGelenKod")
        pg.fill("#syncSifreCoz", "parola123"); pg.keyboard.press("Tab"); pg.click("#syncCozBtn"); pg.wait_for_selector("#syncUygulaBtn")
        r.setdefault("onizle", pg.inner_text("#syncOnizleme"))
        with pg.expect_navigation(): pg.click("#syncUygulaBtn")
        pg.wait_for_function(HAZIR); pg.wait_for_function("() => bildirimBolgesi().textContent")
    git(); sec = pg.evaluate("M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))")
    pg.evaluate(API, [["/api/picks", {"picks": sec}], ["/api/alternatif", {"name": "Plan B", "picks": sec[:2]}], ["/api/kilit", sec[0]],
                      ["/api/watch", {"course": sec[1]["course"]}], ["/api/tercih", {"enErken": 570, "bosGunler": [5]}]])
    pg.evaluate("""() => { localStorage_set('devam', '{"GEO 315E":{"2026-10-05":"yok"}}'); localStorage_set('tema', 'dark'); localStorage_set('yazPlan', '[1]');
      localStorage_set('haftalikCalisma', '{"GEO 315E":{"1":{"dosyalar":[{"id":"a1"}]}}}'); }""")
    pg.evaluate("startFromSaved()"); once = pg.evaluate(BAK); link = uret(); r["uretMetin"] = pg.inner_text("#detailBody")
    # "Öbür cihaz": aynı sunucunun kaydı bütünüyle değiştiriliyor, sonra paket uygulanıyor.
    pg.evaluate(API, [["/api/transcript", {"items": [{"course": "MAT 103E", "grade": "AA"}], "replace": True}], ["/api/picks/clear", {}],
                      ["/api/alternatif/sil", {"name": "Plan B"}], ["/api/kilit", {"course": sec[0]["course"]}], ["/api/tercih", {}]])
    pg.evaluate("() => { localStorage_set('devam', '{}'); localStorage_set('tema', 'light'); localStorage_set('planNotlari', '{\"x\":1}'); }"); pg.wait_for_timeout(400)
    al(link); sonra = pg.evaluate(BAK); r["fark"] = {k: [once[k], sonra[k]] for k in once if once[k] != sonra[k]}
    r["bildirim"] = pg.evaluate("bildirimBolgesi().textContent"); r["adres"] = pg.url[len(adres):]
    r["tema"] = pg.evaluate("document.documentElement.dataset.theme")
    # Kaydedilmemiş düzenleme: kayıtlının üstüne yazmadan, kaydedilmemiş olarak geliyor.
    pg.evaluate("() => { sel = sel.slice(1); render(); }"); ekran = pg.evaluate("sel.map(s => s.crn).sort()")
    al(uret()); r["ekran"] = [ekran, pg.evaluate("sel.map(s => s.crn).sort()"), len(pg.evaluate("DATA.savedPicks.picks")), len(sec)]
    # Önceki sürümün paketi hâlâ okunuyor.
    eski = pg.evaluate("""async s => sifreliPaketUret({tur: "itucap-sync", surum: 1, setup: {anadalProgram: "HTAE", secondKind: "yok", donem: 3},
      transcript: [{course: "FIZ 101E", grade: "BB", inProgress: false}], picks: s, local: {}}, "parola123")""", sec[:1])
    al(adres + "#sync=" + eski); r["eski"] = pg.evaluate("[SETUP.transcript.map(t => t.course), DATA.savedPicks.picks.length, SETUP.donem]")
    r["yabanci"] = pg.evaluate("aktifDurumPaketiUygula({tur: 'x'}).then(() => 'KABUL', e => e.message)")
    r["soru"] = {q: pg.evaluate("q => { siteMi = () => true; const c = asistanCevapla(q); return !!c && / sil…| silebilir/.test(c.bas); }", q) for q in json.loads(os.environ["SORULAR"])}
    # Silme: önce soruyor, vazgeçilebiliyor.
    r["sil"] = pg.evaluate("""async () => { window.__n = []; window.__ITUCAP_YEDEK__ = {indir: async () => { __n.push("yedek"); return 1; }, sil: async () => { __n.push("sil"); }};
      const d = document.createElement("div"); document.body.append(d); veriSilSor(d); const metin = d.textContent, bas = s => d.querySelector(`[data-sil=${s}]`).click();
      bas("once"); bas("vazgec"); const bos = d.innerHTML; veriSilSor(d); bas("evet"); await 0; return [metin, bos, __n]; }""")
    r["hata"] = hata; b.close()
h.shutdown()
print(json.dumps(r))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=180,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools"),
                              "SORULAR": json.dumps(list(SORULAR))})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_CANLI_aktarim_HER_SEYI_geri_getiriyor(r):
    assert r["hata"] == [] and r["fark"] == {}
    assert r["tema"] == "dark" and r["adres"] == "" and r["bildirim"] == "Aktarım tamamlandı"
    assert r["gelenGizli"], "bağlantıyla gelen kod ekranı dolduruyor"
    for ne in ("1 kilit", "1 izlenen ders", "1 alternatif program", "1 devam kaydı", "Bu cihazdaki kayıtlar silinir"):
        assert ne in r["onizle"], ne
    assert "1 çalışma dosyası" in r["uretMetin"], "sığmayan dosyalar söylenmiyor"


def test_CANLI_kaydedilmemis_program_kaydedilmemis_geliyor(r):
    ekran, gelen, kayitli, ilk = r["ekran"]
    assert ekran == gelen and len(gelen) == ilk - 1 and kayitli == ilk


def test_CANLI_eski_paket_okunuyor_yabanci_REDDEDILIYOR(r):
    assert r["eski"] == [["FIZ 101E"], 1, 3]
    assert r["yabanci"] == "Beklenen aktarım nesnesi değil"


def test_CANLI_sorular(r):
    assert {q: int(v) for q, v in r["soru"].items()} == SORULAR


def test_CANLI_silme_once_SORUYOR(r):
    metin, bos, yapilan = r["sil"]
    assert "silinecek" in metin and "Geri alınamaz" in metin and bos == "" and yapilan == ["yedek", "sil"]


# --------------------------------------------------------------------------- site
_MAT = """v => new Promise(ok => { const r = indexedDB.open("itucap_materyal", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("dosyalar", {keyPath: "id"});
  r.onsuccess = () => { const d = r.result.transaction("dosyalar", "readwrite").objectStore("dosyalar"); if(v) d.put(v);
    const q = d.count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; })"""


def test_SITEDE_sil_hicbir_iz_birakmiyor(ortam):
    a, b, url = F266._iki(ortam)
    a.evaluate("() => { localStorage.setItem('itucap.devam', '{}'); localStorage.setItem('itucap.sonEkran', '{}'); localStorage.setItem('baska', '1'); }")
    assert a.evaluate(_MAT, {"id": "m1"}) == 1
    b.evaluate(F266._GIZLE, True)
    with a.expect_navigation():
        a.evaluate("() => { window.__ITUCAP_YEDEK__.sil(); }")
    a.wait_for_function(F266.F251._BITTI, timeout=15000)
    assert a.evaluate("() => window.__uygulandi.ders") == "boş"          # ilk ziyaret durumu
    assert "itucap.devam" not in a.evaluate("() => Object.keys(localStorage)") and a.evaluate("localStorage.getItem('baska')") == "1"
    assert a.evaluate(_MAT, None) == 0
    # Açık kalan öbür sekme öne gelince eski kaydı göstermiyor.
    b.evaluate("() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); }")
    b.wait_for_function("() => window.__uygulandi && (window.__uygulandi.ders === 'boş' || !window.__uygulandi.ders.length)", timeout=15000)


def test_YENI_surumun_yedegi_de_yukleniyor():
    """Bilinmeyen alan yüklemeyi durdurmuyor; yazarken yalnız listedekiler alınıyor."""
    assert "beklenmeyen alan" not in APP and "beklenmeyen alan" not in K
    assert "for(const k of YEDEK_YEREL_ANAHTARLAR){" in APP[APP.index("async uygula(yedek)"):APP.index("async sil()")]


def test_ceviriler():
    t, desen = ceviri.paket()["tam"], [re.compile(k) for k, _ in ceviri.paket()["kaliplar"]]
    gov = K[K.index("function sifreliAktarimDialog("):K.index("function baglantidanYukle(")] \
        + K[K.index("function veriSilSor("):K.index("const YEDEK_DUGMESI")]
    for m in re.findall(r">([^<>${}`]*[a-zçğıöşü]{3}[^<>${}`]*)</", gov) + re.findall(r'"([A-ZÖÇŞİ][^"<$]{12,}[.…])"', gov):
        m = " ".join(m.split())
        assert t.get(m) or any(d.search(m) for d in desen), m
