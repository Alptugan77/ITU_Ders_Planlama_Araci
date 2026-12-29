"""Faz 323 — plandaki kod sorulunca soru kutusu bu dönem AÇIK olan kodu söylüyor.

BLG öğrencisi "BLG 351 alabilir miyim" diye sorunca "size önerilen dersler
arasında değil" cevabı geliyordu; açık şube BLG 351E. ARC 209E'de cevap ham
"DENK_ACIK:" etiketiyle başlıyordu (denkliği MIM 209E açık).
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from test_faz255_kayit_gunu import _CANLI as _KURULUM

KOK = Path(__file__).resolve().parents[1]

_CANLI = _KURULUM.split("PENCERE = ")[0] + r'''
out, hata = {}, []
SOR = "l => l.map(q => { const c = asistanCevapla(q); return [q, c ? [c.kod, c.bas, ...(c.satir || []).filter(Boolean)].join(' | ') : '']; })"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for dil in ("tr", "en"):
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul", locale="tr-TR")
        pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
        pg.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(status=404))
        pg.clock.set_fixed_time(dt.datetime.fromisoformat("2027-01-20T14:10:00+03:00"))
        pg.add_init_script(f"localStorage.setItem('itucap.dil','{dil}');localStorage.setItem('itucap.yenilikGoruldu','2099-01-01')")
        pg.goto(f"http://127.0.0.1:{h.server_address[1]}/", wait_until="networkidle"); pg.wait_for_timeout(300)
        out[dil + "-secim"] = pg.evaluate("""() => {
          const alinan = new Set(bugunDersleri().map(p => p.cand.course)), l = Object.values(TUM_CAND()).filter(c => !alinan.has(c.course) && c.sections.length);
          const [a, b2, c3] = l.map(c => c.course), koy = (k, o) => Object.assign(TUM_CAND()[k], o);
          koy(a, {esOf: "ZZZ 101"}); koy(b2, {denkOf: "ZZZ 202E"}); koy(c3, {planDisi: ["MAT 210(E) veya MAT 211"]});
          DATA.blockers.push({course: "ZZZ 202E", reason: "DENK_ACIK", detail: "x"}, {course: "ZZZ 101", reason: "ACILMAMIS", detail: "x"}, {course: "ZZZ 303", reason: "DENK_ACIK", detail: "bu dönem açılmamıştır"});
          DATA.setup.transcript.push({course: "ZZZ 404E", grade: "BB", status: "PASSED"});
          (DATA.tierGroups[0].tiers[0].courses).push({course: "ZZZ 404", name: "x"});
          return [a, b2, c3]; }""")
        k = out[dil + "-secim"][2]
        out[dil] = pg.evaluate(SOR, ["zzz 101 alabilir miyim", "ZZZ 101", "zzz 101 ne zaman", "zzz 202e alabilir miyim", "zzz 303 alabilir miyim", "zzz 404 alabilir miyim", k + " alabilir miyim"])
        out[dil + "-palet"] = pg.evaluate("() => paletVerisi().filter(x => x.grup === 'Alınamayan dersler').map(x => [x.baslik, x.alt])")
    b.close()
h.shutdown()
print(json.dumps({"o": out, "hata": hata}))
'''


@pytest.fixture(scope="module")
def o():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, cwd=KOK, timeout=300)
    if r.returncode != 0 and ("Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr):
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-3000:]
    v = json.loads(r.stdout.strip().splitlines()[-1])
    assert v["hata"] == []
    return v["o"]


def test_CANLI_acik_olan_kod(o):
    a, b, _ = o["tr-secim"]
    c = [x for _q, x in o["tr"]]
    for cevap in c[:3]:
        assert cevap.startswith(a + " | ") and f"Planınızdaki ZZZ 101 bu dönem İngilizce şubeyle açık: {a}." in cevap, cevap
    assert f"Evet, {a} bu dönem alınabilir." in c[0] and "şubede açık" in c[2]
    assert c[3].startswith(b + " | ") and "yerine resmî denkliği " + b in c[3]
    assert "DENK_ACIK" not in c[4] and "yerine resmî denkliği açık" in c[4]
    assert "ZZZ 404E dersini geçtiniz (BB)." in c[5]


def test_CANLI_aramada_alinamayan_SAYILMIYOR(o):
    # "DENK_ACIK" alınamama sebebi değil (Faz 120); aramada "Alınamayan dersler"
    # altında ham etiketiyle duruyordu.
    p = dict(o["tr-palet"])
    assert p["ZZZ 101"].endswith("bu dönem açılmamış") and not {"ZZZ 202E", "ZZZ 303"} & set(p)
    assert not any("DENK_ACIK" in alt for alt in p.values())


def test_CANLI_plan_disi_onsart(o):
    k = o["tr-secim"][2]
    al = o["tr"][6][1]
    assert f"{k} açık, ama önce bölümünüze sorun." in al and "MAT 210(E) veya MAT 211" in al
    en = o["en"][6][1]
    assert "ask your department first" in en and "MAT 210(E) or MAT 211" in en and " veya " not in en


def test_CANLI_ingilizce(o):
    a, b, _ = o["en-secim"]
    c = [x for _q, x in o["en"]]
    assert f"ZZZ 101 in your plan is offered this term as an English section: {a}." in c[0]
    assert f"Its official equivalent {b} counts instead" in c[3] and "You've already passed ZZZ 404E" in c[5]
