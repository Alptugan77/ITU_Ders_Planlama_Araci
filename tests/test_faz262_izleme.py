"""Faz 262 — "Kontenjanı izle" sitede de çalışıyor.

Eskiden: düğme dersi yalnız listeye yazıp `make watch` çalıştırmayı söylüyordu;
"izlediğim derste yer açılınca" bildirimi olmayan `DATA.watch`ı okuduğundan hiç
gelmiyordu; kontenjan yenilenince ekrandaki kaydedilmemiş program siliniyordu."""
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from itucap import canli_kontenjan as CK
from itucap import ceviri
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
K = UI.kaynak()


def _satir(crn, kod, kap, yaz, prog="BLG_LS", yontem="Physical (Face to face)"):
    return f"{crn}|{kod}|{yontem}|Hoca|EEB|Monday|08:30/11:29|D1|{kap}|{yaz}|{prog}"


def _katalog():
    con = sqlite3.connect(":memory:")
    con.executescript("""CREATE TABLE lesson(crn TEXT PRIMARY KEY, course_code TEXT, capacity INT, enrolled INT, updated_at TEXT);
        CREATE TABLE lesson_allowed_program(crn TEXT, program_code TEXT);""")
    con.executemany("INSERT INTO lesson VALUES (?,?,?,?,'')", [
        ("1", "BLG 336E", 40, 40), ("2", "BLG 336E", 40, 40), ("3", "MAT 271E", 30, 30), ("4", "ISL 201", 20, 5)])
    con.executemany("INSERT INTO lesson_allowed_program VALUES (?,?)", [
        ("1", "BLG_LS"), ("2", "END_LS"), ("3", "BLG_LS"), ("4", "END_LS")])
    return con


def test_motor_izlenen_dersin_subelerini_ayiriyor():
    con = _katalog()
    r = CK.uygula(con, "\n".join([
        _satir("1", "BLG 336E", 40, 38), _satir("2", "BLG 336E", 40, 10, "END_LS"),
        _satir("3", "MAT 271E", 30, 29), _satir("4", "ISL 201", 20, 5, "BLG_LS, END_LS"),
        _satir("77", "BLG 336E", 25, 0), _satir("78", "BLG 336E", 25, 0, "-"),
        _satir("79", "BLG 336E", 25, 0, "BLG_LS", "Ek Sınav"), _satir("80", "FIZ 101E", 25, 0)]),
        crnler=["3"], dersler=["BLG 336E", "ISL 201"], programlar=["BLG"])
    s = {x["crn"]: (x["course"], x["once"], x["bos"], x["yeni"]) for x in r["izlenen"]}
    assert s == {
        "1": ("BLG 336E", 0, 2, False),              # yer açıldı
        "2": ("BLG 336E", 0, 0, False),              # başka programa açık: yer sayılmıyor
        "3": ("MAT 271E", 0, 1, False),              # programdaki şube
        "4": ("ISL 201", 0, 15, False),              # programınıza açıldı
        "77": ("BLG 336E", 0, 25, True),             # sonradan eklenen şube
        "78": ("BLG 336E", 0, 0, True)}              # programları ilan edilmemiş
    # Ek sınav (79) ders değil, izlenmeyen ders (80) listede yok.


def test_izleme_yokken_yanit_ayni():
    r = CK.uygula(_katalog(), "\n".join(_satir(str(i), "BLG 336E", 40, 40) for i in range(1, 5)))
    assert r["durum"] == "tamam" and "izlenen" not in r


def test_haber_yalniz_YENI_acilanda_node():
    if not shutil.which("node"):
        pytest.skip("node yok")
    fn = re.search(r"function yerHaberleri\(.*?\n\}", K, re.S).group(0)
    js = fn + """
    const x = (crn, once, bos) => ({crn, course: "A 1", once, bos, yeni: false});
    const a = yerHaberleri([x("1", 0, 3), x("2", 5, 4), x("3", 0, 0)], {});
    const b = yerHaberleri([x("1", 0, 2), x("2", 5, 0), x("3", 0, 1)], a.d);
    const c = yerHaberleri([x("2", 5, 1)], b.d);
    console.log(JSON.stringify([a, b, c].map(r => [r.haber.map(h => h.crn), r.ozet])));"""
    r = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    # 1: katalogda doluydu; ikinci bakışta aynı haber yok. 2: dolup yeniden açılınca haber.
    assert [h for h, _ in r] == [["1"], ["3"], ["2"]]
    assert r[0][1] == {"A 1": {"sube": 3, "bos": 7}}


def test_kaynakta_eski_hata_kalmadi():
    assert "(DATA.watch " not in K, "durumda böyle bir alan yok"
    govde = K[K.index("async function canliKontenjanCek()"):][:900]
    assert "applyState(r, {koru: true})" in govde


def test_ceviriler():
    from itucap.ceviriler import f262_izleme as F
    for k in F.TAM:
        assert ceviri.TAM[k] == F.TAM[k], k
    metin = {"İzlediğim dersler (2)": "Courses I watch (2)", "3 şubede 12 boş yer": "12 open seats in 3 sections",
             "BLG 336E izleniyor": "Watching BLG 336E"}
    for tr, en in metin.items():
        k, y = next((k, y) for k, y in ceviri.KALIPLAR if re.match(k, tr))
        assert re.sub(k, re.sub(r"\$(\d)", r"\\\1", y), tr) == en


_CANLI = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from itucap import db, config
con = db.connect(config.REF_DB, "schema.sql")
def psv(degis, ek=()):
    s = []
    for crn, kod, kap, yaz in con.execute("SELECT crn, course_code, capacity, enrolled FROM lesson"):
        yaz = degis.get(crn, yaz)
        prog = ", ".join(r[0] for r in con.execute("SELECT program_code FROM lesson_allowed_program WHERE crn=?", (crn,)))
        s.append(f"{crn}|{kod}|Physical (Face to face)|x|EEB|Monday|08:30/11:29|D1|{kap}|{yaz}|{prog}")
    return "\n".join([*s, *ek])
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    c = b.new_context(viewport={"width": 1280, "height": 900})
    c.add_init_script("""window.__bild = []; window.__izin = "default"; window.Notification = class {
        constructor(t, o){ window.__bild.push([t, o.body]); } static get permission(){ return window.__izin; }
        static requestPermission(){ window.__izin = "granted"; return Promise.resolve("granted"); } };""")
    pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
    govde = {"m": psv({})}
    pg.route("**/lessons.psv", lambda r: r.fulfill(status=200, body=govde["m"]))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(500)
    SITE = "DATA.canRefresh = false; DATA.liveSeatsSource = '/lessons.psv';"
    def y(ad, js, *a): print(ad + ":" + json.dumps(pg.evaluate("async (a) => { " + SITE + js + " }", *a), ensure_ascii=False))
    # Kaydedilmemiş program kontenjan yenilenince duruyor.
    y("KORU", """sel = sel.slice(0, 2); const k = await canliKontenjanCek();
        return [k.durum, picks().length];""")
    ders = pg.evaluate("M().candidates.find(c => !sel.some(x => x.course === c.course)).course")
    print("DERS:" + json.dumps(ders))
    pg.evaluate("d => { DATA.canRefresh = false; addDialog(d); }", ders); pg.wait_for_timeout(200)
    print("NOT:" + json.dumps(pg.locator("#detailBody").inner_text(), ensure_ascii=False))
    # Sunucu yanıtı canRefresh'i geri açıyor; sitedeki gibi kapalı tut.
    pg.evaluate("() => { const as = applyState; applyState = (n, s) => as({...n, canRefresh: false, liveSeatsSource: '/lessons.psv'}, s); }")
    pg.click("#watchBtn"); pg.wait_for_selector("#bdlKont", timeout=15000); pg.wait_for_timeout(150)
    y("PENCERE", "return [document.querySelector('#bdlKont').checked, document.querySelector('#izlemeListe').innerText];")
    pg.click("#bdlKaydet"); pg.wait_for_timeout(300)
    y("MESGUL", "window.__bild.length = 0; return await bildirimKontenjanTuru(Date.now());")
    pg.evaluate("document.querySelector('#detail').close()")
    y("BOS", "return await bildirimKontenjanTuru(Date.now());")
    prog = pg.evaluate("DATA.setup.anadalProgram") + "_LS"
    govde["m"] = psv({}, [f"99999|{ders}|Physical (Face to face)|x|EEB|Monday|08:30/11:29|D1|30|4|{prog}"])
    y("HABER", """BILDIRIM_KONTENJAN_SON = 0; const n = await bildirimKontenjanTuru(Date.now());
        await new Promise(r => setTimeout(r, 200));
        const k = document.querySelector('#kontenjanFark');
        return [n, window.__bild, k.hidden, k.textContent.replace(/\\s+/g, ' ').trim()];""")
    y("TEKRAR", "BILDIRIM_KONTENJAN_SON = 0; return await bildirimKontenjanTuru(Date.now());")
    pg.evaluate("bildirimDialog()"); pg.wait_for_timeout(150)
    y("LISTE", "return document.querySelector('#izlemeListe').innerText;")
    pg.click("[data-izleme-birak]"); pg.wait_for_function("() => !watching().size", timeout=15000); pg.wait_for_timeout(200)
    y("BIRAK", "return [document.querySelector('#izlemeListe').innerText, document.querySelector('#kontenjanFark').hidden];")
    pg.evaluate("document.querySelector('#detail').close()")
    # Kutu kayıt günü listesinde de var; düğmesi orada da çalışıyor.
    pg.evaluate("crnDialog()"); pg.wait_for_timeout(200); pg.click("#detail [data-izleme-ac]")
    pg.wait_for_selector("#izlemeListe", timeout=5000)
    print("KAYITGUNU:" + json.dumps(pg.locator("#detail h2").first.inner_text()))
    pg.evaluate("document.querySelector('#detail').close()")
    # Sitede terminal komutu ve ayar dosyası anlatılmıyor.
    y("KOMUT", """renderBlockers(); renderCredits(); const out = new Set();
        for(const [g] of acikGorunumler()){ gorunumAc(g); await new Promise(r => setTimeout(r, 120));
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
          while((n = w.nextNode())) if(!n.parentElement.closest("script,style,template")
            && /\\bmake [a-z]|\\.toml/.test(n.nodeValue)) out.add(g + ": " + n.nodeValue.trim().slice(0, 90)); }
        return [...out];""")
    print("HATA:" + json.dumps(hata)); b.close()
h.shutdown()
'''


def test_CANLI_izle_haber_birak(tmp_path):
    pytest.importorskip("playwright")
    betik = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, dir=str(tmp_path))
    betik.write(_CANLI)
    betik.close()
    r = subprocess.run([sys.executable, betik.name], capture_output=True, text=True, timeout=300, cwd=str(tmp_path),
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-2500:]
    c = {k: json.loads(v) for k, v in (s.split(":", 1) for s in r.stdout.splitlines() if re.match(r"[A-Z]+:", s))}
    ders = c["DERS"]
    assert c["HATA"] == []
    assert c["KORU"] == ["tamam", 2], "kontenjan yenilenince ekrandaki program silinmemeli"
    assert "Kontenjanı izle" in c["NOT"] and "haber verilir" in c["NOT"] and "make watch" not in c["NOT"]
    assert c["PENCERE"][0] is True and ders in c["PENCERE"][1]
    assert c["MESGUL"] == 0, "pencere açıkken ekran yeniden çizilmesin"
    assert c["BOS"] == 0
    n, bild, gizli, kutu = c["HABER"]
    assert n == 1 and bild == [["Yeni şube açıldı", f"{ders} · CRN 99999"]]
    assert gizli is False and "99999" in kutu and "yeni şube açıldı (26 boş)" in kutu
    assert c["TEKRAR"] == 0, "aynı haber ikinci kez gelmesin"
    assert ders in c["LISTE"] and "Son bakış" in c["LISTE"]
    assert "İzlediğiniz ders yok" in c["BIRAK"][0] and c["BIRAK"][1] is True
    assert c["KAYITGUNU"] == "Bildirimler"
    assert c["KOMUT"] == []


_SORU = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []; pg = b.new_page()
    pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(400)
    pg.evaluate("""() => { const as = applyState; applyState = (n, s) => as({...n, canRefresh: false}, s); DATA.canRefresh = false; }""")
    sor = lambda q: pg.evaluate("q => { const c = asistanCevapla(q); return c && [c.bas, c.git && c.git.ad]; }", q)
    print("ONCE:" + json.dumps([sor(q) for q in ("BLG 336E'de yer açılınca haber ver", "BLG 336E izle", "hangi dersleri izliyorum",
        "bildirimleri nasıl açarım", "BLG 223E izlencesi", "film izle", "am I on the watch list")], ensure_ascii=False))
    pg.evaluate("hizliAraDialog('BLG 336E izle')"); pg.wait_for_timeout(200)
    pg.click("[data-as-git]"); pg.wait_for_function("() => watching().size === 1", timeout=15000)
    print("SONRA:" + json.dumps([sor("hangi dersleri izliyorum"), sor("BLG 336E kontenjanını izle")], ensure_ascii=False))
    print("HATA:" + json.dumps(hata)); b.close()
h.shutdown()
'''


def test_CANLI_arama_kutusundan_izleme(tmp_path):
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _SORU], capture_output=True, text=True, timeout=300, cwd=str(tmp_path),
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-2500:]
    c = {k: json.loads(v) for k, v in (s.split(":", 1) for s in r.stdout.splitlines() if re.match(r"[A-Z]+:", s))}
    haber, izle, liste, bildirim, izlence, film, gozetim = c["ONCE"]
    assert haber[1] == izle[1] == "BLG 336E dersini izle"
    assert liste[0].startswith("İzlediğiniz ders yok") and "10 dakika önce" in bildirim[0]
    assert "gözetim" in gozetim[0].lower()                  # "watch list" gözetim listesi (MADDE 21)
    assert izlence is None and film is None                 # "izlence" (syllabus) izlemek değil
    assert c["SONRA"][0][0] == "1 dersi izliyorsunuz: BLG 336E." and "zaten izleniyor" in c["SONRA"][1][0]
    assert c["HATA"] == []
