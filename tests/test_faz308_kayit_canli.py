"""Faz 308 — kayıt gününde kontenjan kendiliğinden güncel.

26 Ocak 13:50 provası: Bugün'deki "30 boş yer" 22 gün önceki katalogdandı,
yanında tarihi yoktu; "Kontenjanı yenile" ile gelen sayı sayfa yeniden
açılınca eskisine dönüyordu.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz255_kayit_gunu import _CANLI as _KURULUM

from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]
JS = UI.uygulama_js()


def test_yapi():
    i = JS.index("async function bildirimKontenjanTuru(")
    tur = JS[i:JS.index("\n}\n", i)]
    # son görülenler yazılmadan önce bakılıyor; yoksa dolan şube hiç haber olmuyor
    assert tur.index("programdaDolan(") < tur.index("yerHaberIsle(")
    assert "document.hidden" in JS[JS.index("const kontenjanKendiliginden"):][:200]


_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
import sqlite3
con = sqlite3.connect(config.REF_DB)
satir = con.execute("SELECT crn, course_code, capacity, enrolled FROM lesson").fetchall()
crn = {k: c for c, k, *_ in satir}
D = {"n": 0, "dolu": [], "yanit": 200, "baska": False}
def psv(route):
    if "lessons.psv" not in route.request.url: route.fulfill(status=404); return
    D["n"] += 1
    if D["yanit"] != 200: route.fulfill(status=D["yanit"]); return
    l = [f"{('9' + c) if D['baska'] else c}|{k}|Yüz yüze|Hoca|EEB|Pazartesi|08:30/11:29|D1|{kap or 0}|{(kap or 0) if c in D['dolu'] else (yaz or 0) // 2}|X_LS" for c, k, kap, yaz in satir]
    route.fulfill(status=200, body="\n".join(l), headers={"Access-Control-Allow-Origin": "*"})
server.Handler._CSP = server.Handler._CSP.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com")
out, hata = {}, []
ANI = "() => { const e = document.querySelector('.bgkayit [data-kontenjan-ani]'); return e ? e.innerText : ''; }"
BITTI = "() => !KONTENJAN.aliniyor && (KONTENJAN.degisti || KONTENJAN.alinamadi || KONTENJAN.baskaDonem)"
TUR = "async () => { BILDIRIM_KONTENJAN_SON = 0; document.querySelector('#bildirim').textContent = ''; await bildirimKontenjanTuru(Date.now()); return document.querySelector('#bildirim').textContent; }"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ac(an, dil="tr"):
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", psv)
        pg.clock.set_fixed_time(dt.datetime.fromisoformat(an + ":00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); D["n0"] = D["n"]; return pg
    pg = ac("2027-01-25T20:00"); pg.wait_for_timeout(1600)          # kayıttan önceki akşam: istek yok, sayının tarihi yazıyor
    out["aksam"] = [D["n"], pg.evaluate(ANI)]
    pg = ac("2027-01-26T09:50"); pg.wait_for_function(BITTI)
    out["acilis"] = [D["n"], pg.evaluate("picks().every(p => p.sec.enrolled * 2 <= p.sec.capacity)"), pg.evaluate("(document.querySelector('#bildirim') || {}).textContent")]
    # Kayıt günü listesi açık, kaydırılmış: yerinde yenilenir; dolan şube bir kez haber olur.
    pg.evaluate("crnDialog()"); pg.set_viewport_size({"width": 390, "height": 420}); pg.evaluate("document.querySelector('#detail').scrollTop = 120")
    D["dolu"] = [crn["GEO 341E"]]
    out["dolan"] = [pg.evaluate(TUR), pg.evaluate(TUR), pg.evaluate("document.querySelector('#detail').open && document.querySelector('#detail').scrollTop"),
                    pg.inner_text(f"#detail [data-kg-crn='{crn['GEO 341E']}']")]
    # Girildi olarak işaretlenen şube dolunca haber yok.
    pg.click(f"#detail [data-kg-onay='{crn['BLG 317E']}']"); D["dolu"] += [crn["BLG 317E"]]
    out["girilen"] = pg.evaluate(TUR); pg.keyboard.press("Escape")
    out["duragan"] = pg.evaluate("() => { KONTENJAN.degisti = Date.now() - 16 * 6e4; const a = {...SIMDI(), dk: 11 * 60}; return [kontenjanAniYazi(a), kontenjanAniYazi()]; }")
    D["yanit"] = 503; pg.evaluate(TUR); out["alinamadi"] = pg.evaluate(ANI); D["yanit"] = 200
    pg = ac("2027-01-26T09:50", "en"); pg.wait_for_function(BITTI); D["yanit"] = 503; pg.evaluate(TUR); pg.wait_for_timeout(200)
    out["en"] = pg.evaluate(ANI); D["yanit"] = 200
    # Kaynak başka dönemde: bir kez bakılır, sonra kendiliğinden sorulmaz.
    D["baska"] = True; pg = ac("2027-02-03T10:00"); pg.wait_for_function(BITTI); n = D["n"]; pg.evaluate(TUR)
    out["baska"] = D["n"] - n
    D["baska"] = False; pg = ac("2027-02-15T10:00"); n = D["n0"]; pg.wait_for_timeout(1600); out["cekilme"] = D["n"] - n
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


def test_CANLI():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    o = v["o"]
    assert o["aksam"][0] == 0 and o["aksam"][1].startswith("Kontenjan ") and o["aksam"][1].endswith(" itibarıyla.")
    assert o["acilis"][:2] == [1, True] and "dolan" not in (o["acilis"][2] or "")
    ilk, ikinci, kaydirma, satir = o["dolan"]
    assert ilk == "Programınızda dolan: GEO 341E" and ikinci == "" and kaydirma == 120 and "dolu" in satir
    assert "BLG 317E" not in o["girilen"]
    assert "16 dakikadır değişmedi" in o["duragan"][0] and "obs.itu.edu.tr" in o["duragan"][0]
    assert "değişmedi" not in o["duragan"][1]                    # kayıt başlamadan kaynak durgun olabilir
    assert "Güncel kontenjan alınamadı." in o["alinamadi"] and "OBS" in o["alinamadi"]
    assert " ".join(o["en"].split()).startswith("Couldn't get the current seat numbers. Seats as of ")
    assert o["baska"] == 0 and o["cekilme"] == 0
